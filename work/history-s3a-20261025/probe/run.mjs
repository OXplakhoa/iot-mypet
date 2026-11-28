import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { createRed, resetNode, safeClone } from './red-shim.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SLICE = path.resolve(HERE, '..');
const require = createRequire(import.meta.url);
const startedAt = new Date().toISOString();
const tempRoots = new Set();
const groups = [];
const limitations = [];
let current = null;
let assertionCount = 0;
let failedAssertions = 0;
let blocked = null;
let seq = 0;

const args = process.argv.slice(2);
function argValue(flag) {
  const i = args.indexOf(flag);
  return i >= 0 ? args[i + 1] : null;
}
const outPath = argValue('--out');
const force = args.includes('--force');
const printSummary = args.includes('--stdout') || !outPath;

if (outPath) {
  const target = path.resolve(outPath);
  if (fs.existsSync(target) && !force) {
    process.stderr.write(`refusing to overwrite ${target}; pass --force or choose --out\n`);
    process.exit(2);
  }
}

const watchdog = setTimeout(() => {
  process.stderr.write('WATCHDOG: probe exceeded 110 s\n');
  process.exit(2);
}, 110000);

function nextId(prefix) {
  seq += 1;
  return `${prefix}-${seq}`;
}

function tempDb(label) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `mypet-s3a-${label}-`));
  const file = path.join(dir, 'probe.sqlite');
  tempRoots.add(dir);
  return {
    dir,
    file,
    cleanup() {
      for (const suffix of ['', '-wal', '-shm', '-journal']) {
        try { fs.unlinkSync(file + suffix); } catch { /* own files only */ }
      }
      try { fs.rmdirSync(dir); } catch { /* own dir only */ }
      tempRoots.delete(dir);
      return !fs.existsSync(dir);
    },
  };
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const { RED, registry, instances } = createRed();
require('node-red-node-sqlite/sqlite.js')(RED);

async function openDb(file, { mode = 'RWC', label = 'db' } = {}) {
  const id = nextId(label);
  const node = new registry.sqlitedb({ id, type: 'sqlitedb', db: file, mode });
  instances[id] = node;
  await new Promise((resolve, reject) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) { settled = true; reject(new Error('module DB open timeout')); }
    }, 5000);
    const done = (error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (error) reject(error); else resolve();
    };
    node.doConnect();
    if (!node.db) { done(new Error('module did not create a Database')); return; }
    if (node.db.open === true) { done(); return; }
    node.db.once('open', () => done());
    node.db.once('error', (error) => done(error));
  });
  return node;
}

function createSqliteNode(dbNode, { sqlquery = 'prepared', sql = null } = {}) {
  const id = nextId('node');
  const node = new registry.sqlite({
    id, type: 'sqlite', mydb: dbNode.id, sqlquery, sql,
  });
  instances[id] = node;
  return node;
}

async function run(node, msg, { timeoutMs = 5000, settleMs = 10 } = {}) {
  resetNode(node);
  const listeners = node.listeners('input');
  if (listeners.length === 0) throw new Error(`node ${node.id} has no input listener`);
  return new Promise((resolve) => {
    let finished = false;
    let settle = null;
    let timer = null;
    const onSend = () => {
      if (settle) return;
      settle = setTimeout(finish, settleMs);
    };
    const onError = () => {
      if (settle) return;
      settle = setTimeout(finish, settleMs);
    };
    const finish = () => {
      if (finished) return;
      finished = true;
      if (settle) clearTimeout(settle);
      if (timer) clearTimeout(timer);
      node.removeListener('shim:send', onSend);
      node.removeListener('shim:error', onError);
      resolve({
        sends: node.sent.slice(),
        errors: node.errors.slice(),
        statuses: node.statuses.slice(),
        logs: node.logs.slice(),
        timedOut: false,
        done: false,
        elapsedMs: Date.now() - start,
      });
    };
    const start = Date.now();
    node.once('shim:send', onSend);
    node.once('shim:error', onError);
    timer = setTimeout(() => {
      if (finished) return;
      finished = true;
      if (settle) clearTimeout(settle);
      node.removeListener('shim:send', onSend);
      node.removeListener('shim:error', onError);
      resolve({
        sends: node.sent.slice(),
        errors: node.errors.slice(),
        statuses: node.statuses.slice(),
        logs: node.logs.slice(),
        timedOut: true,
        done: false,
        elapsedMs: Date.now() - start,
      });
    }, timeoutMs);
    const sendFn = (m) => node.send(m);
    const doneFn = () => {
      if (settle) return;
      settle = setTimeout(finish, settleMs);
    };
    for (const listener of listeners) {
      try {
        listener(msg, sendFn, doneFn);
      } catch (error) {
        node.errors.push({ error: { message: error.message, name: error.name }, msg: null });
        node.emit('shim:error', node.errors[node.errors.length - 1]);
      }
    }
  });
}

function failedRunMessage(result) {
  if (result.timedOut) return 'operation timed out';
  if (result.errors.length) {
    const e = result.errors[0];
    return `${e.error?.code || e.error?.name || 'error'}: ${e.error?.message || 'unknown'}`;
  }
  return 'no normal send';
}

async function runOk(node, msg, opts) {
  const result = await run(node, msg, opts);
  if (result.timedOut || result.errors.length || result.sends.length === 0) {
    const error = new Error(failedRunMessage(result));
    error.probeResult = result;
    throw error;
  }
  return result;
}

async function query(dbNode, sql, params = {}) {
  const node = createSqliteNode(dbNode, { sqlquery: 'prepared', sql });
  const result = await runOk(node, { params, _msgid: nextId('msg') });
  return result.sends[result.sends.length - 1].payload;
}

async function execute(dbNode, sql, params = {}) {
  const rows = await query(dbNode, sql, params);
  return rows;
}

async function batch(dbNode, sql) {
  const node = createSqliteNode(dbNode, { sqlquery: 'batch' });
  const result = await runOk(node, { topic: sql, _msgid: nextId('msg') });
  return result.sends[result.sends.length - 1].payload;
}

async function batchRaw(dbNode, sql) {
  const node = createSqliteNode(dbNode, { sqlquery: 'batch' });
  return run(node, { topic: sql, _msgid: nextId('msg') });
}

async function closeDb(dbNode) {
  const started = Date.now();
  let doneAt = null;
  let doneCount = 0;
  dbNode.emit('close', () => {
    doneCount += 1;
    doneAt = Date.now();
  });
  await sleep(120);
  if (dbNode.db && dbNode.db.open === true) {
    await sleep(300);
  }
  let forcedClose = false;
  if (dbNode.db && dbNode.db.open === true) {
    forcedClose = true;
    try { dbNode.db.close(); } catch { /* instrumentation only */ }
    await sleep(100);
  }
  return {
    doneMs: doneAt === null ? null : doneAt - started,
    doneCount,
    openAfterMs: dbNode.db ? dbNode.db.open === true : null,
    tick: dbNode.tick == null ? null : 'present',
    forcedClose,
  };
}

function activeTimers() {
  if (typeof process.getActiveResourcesInfo !== 'function') return null;
  return process.getActiveResourcesInfo().filter((x) => /Timeout/.test(x)).length;
}

function check(name, fn) {
  assertionCount += 1;
  try {
    const value = fn();
    current.checks.push({ name, ok: true, value: value === undefined ? null : value });
  } catch (error) {
    failedAssertions += 1;
    current.failed += 1;
    current.checks.push({ name, ok: false, error: error.message });
  }
}

function limitation(text) {
  current.limitations.push(text);
  limitations.push({ group: current.id, text });
}

async function group(id, title, fn) {
  current = { id, title, checks: [], failed: 0, status: 'pass', limitations: [] };
  try {
    await fn();
  } catch (error) {
    current.failed += 1;
    failedAssertions += 1;
    assertionCount += 1;
    current.checks.push({ name: 'group', ok: false, error: error.message });
    current.status = 'fail';
  }
  current.status = current.failed === 0 ? 'pass' : 'fail';
  groups.push(current);
  process.stdout.write(`${id} ${current.title} ${current.status.toUpperCase()} `
    + `(${current.checks.filter((c) => c.ok).length}/${current.checks.length})\n`);
  current = null;
}

function fixtureRows(rows) {
  return rows.map((row) => ({ ...row }));
}

try {
  await group('P1', 'provenance/load/open/close', async () => {
    const provenance = JSON.parse(fs.readFileSync(path.join(SLICE, 'provenance.json'), 'utf8'));
    check('module 2.0.1', () => assert.equal(provenance.module.version, '2.0.1'));
    check('driver 6.0.1', () => assert.equal(provenance.driver.version, '6.0.1'));
    check('module source hash', () => assert.equal(provenance.module.source_sha256,
      '5c2aba0e6c0595ee8bd22fc1546af3ea2726782ecf4abf36073068b202fd4b45'));
    check('native binding hash present', () => assert.match(provenance.driver.native_binding_sha256, /^[0-9a-f]{64}$/));
    check('registered sqlitedb', () => assert.equal(typeof registry.sqlitedb, 'function'));
    check('registered sqlite', () => assert.equal(typeof registry.sqlite, 'function'));

    const temp = tempDb('p1');
    const db = await openDb(temp.file, { mode: 'RWC' });
    check('db constructor ran', () => assert.equal(db.constructor.name, 'SqliteNodeDB'));
    check('db opened', () => assert.equal(db.db.open, true));
    const version = await query(db, 'SELECT sqlite_version() AS v');
    check('actual sqlite version via handler', () => assert.equal(version[0].v, provenance.sqlite_version));
    const journal = await query(db, 'PRAGMA journal_mode');
    check('journal mode observed', () => assert.ok(journal.length === 1 && typeof journal[0].journal_mode === 'string'));
    const input = createSqliteNode(db, { sqlquery: 'prepared', sql: 'SELECT 1 AS one' });
    check('sqlite constructor ran', () => assert.ok(input.constructor.name === 'SqliteNodeIn'));
    const one = await runOk(input, { params: {}, _msgid: nextId('p1msg') });
    check('handler returned row', () => assert.equal(one.sends[0].payload[0].one, 1));
    const timersBefore = activeTimers();

    const close = await closeDb(db);
    check('close lifecycle completed', () => assert.ok(close.doneCount >= 1));
    check('db closed after close', () => assert.equal(close.openAfterMs, false));
    check('no reconnect timer', () => assert.equal(close.tick, null));
    if (close.doneMs !== null && close.doneMs < 10) {
      limitation('module close calls done() immediately; db.open=false only after the async close '
        + `(observed done at ${close.doneMs} ms). The source is not patched.`);
    }
    if (close.forcedClose) limitation('forced direct db.close() instrumentation after module close did not settle');
    if (timersBefore !== null) check('timer count recorded', () => assert.ok(Number.isInteger(timersBefore)));
    check('temp dir cleaned', () => assert.equal(temp.cleanup(), true));
  });

  await group('P2', 'prepared binding and conditional update', async () => {
    const temp = tempDb('p2');
    const db = await openDb(temp.file, { mode: 'RWC' });
    await batch(db, 'CREATE TABLE events(id INTEGER PRIMARY KEY, status TEXT, grams REAL, note TEXT)');
    await execute(db, 'INSERT INTO events(id,status,grams,note) VALUES($id,$status,$grams,$note)',
      { $id: 1, $status: 'PENDING', $grams: null, $note: 'seed' });
    const nullRow = await query(db, 'SELECT grams, typeof(grams) AS t, (grams IS NULL) AS is_null FROM events WHERE id=$id', { $id: 1 });
    check('NULL round-trips as null', () => assert.equal(nullRow[0].grams, null));
    check('NULL sqlite typeof null', () => assert.equal(nullRow[0].t, 'null'));
    check('NULL IS NULL = 1', () => assert.equal(nullRow[0].is_null, 1));
    await execute(db, 'INSERT INTO events(id,status,grams,note) VALUES($id,$status,$grams,$note)',
      { $id: 2, $status: 'ZERO', $grams: 0, $note: "O'Brien; DROP TABLE events; --" });
    const zeroRow = await query(db, 'SELECT grams, typeof(grams) AS t FROM events WHERE id=$id', { $id: 2 });
    check('zero distinct from NULL', () => assert.equal(zeroRow[0].grams, 0));
    check('zero typeof real', () => assert.equal(zeroRow[0].t, 'real'));
    const quoted = await query(db, 'SELECT note FROM events WHERE id=$id', { $id: 2 });
    check('bound quote remains data', () => assert.equal(quoted[0].note, "O'Brien; DROP TABLE events; --"));
    const eventCount = (await query(db, 'SELECT COUNT(*) AS n FROM events'))[0].n;
    check('table still exists', () => assert.ok(eventCount >= 2));

    const sql = 'UPDATE events SET status=$next, grams=$grams WHERE id=$id AND status=$expected';
    const match = await execute(db, sql, { $next: 'COMPLETED', $grams: 24.7, $id: 1, $expected: 'PENDING' });
    check('matching UPDATE payload empty', () => assert.deepEqual(fixtureRows(match), []));
    const afterMatch = await query(db, 'SELECT status,grams FROM events WHERE id=$id', { $id: 1 });
    check('matching row transitioned', () => assert.equal(afterMatch[0].status, 'COMPLETED'));
    check('matching grams set', () => assert.equal(afterMatch[0].grams, 24.7));

    await execute(db, sql, { $next: 'COMPLETED', $grams: 99, $id: 1, $expected: 'PENDING' });
    const afterRepeat = await query(db, 'SELECT status,grams FROM events WHERE id=$id', { $id: 1 });
    check('repeat WHERE no match leaves row', () => assert.equal(afterRepeat[0].grams, 24.7));

    await execute(db, sql, { $next: 'COMPLETED', $grams: 99, $id: 999, $expected: 'PENDING' });
    const missingCount = (await query(db, 'SELECT COUNT(*) AS n FROM events WHERE id=$id', { $id: 999 }))[0].n;
    check('missing id no row', () => assert.equal(missingCount, 0));

    const retSql = 'UPDATE events SET status=$next WHERE id=$id AND status=$expected RETURNING id,status,grams';
    let ret = await run(createSqliteNode(db, { sqlquery: 'prepared', sql: retSql }),
      { params: { $next: 'RETURNED', $id: 1, $expected: 'COMPLETED' }, _msgid: nextId('ret') });
    if (ret.errors.length) {
      limitation(`prepared RETURNING errored: ${failedRunMessage(ret)}`);
      check('RETURNING error has no success send', () => assert.equal(ret.sends.length, 0));
    } else {
      const rows = ret.sends[0].payload;
      check('RETURNING returned rows', () => assert.ok(Array.isArray(rows) && rows.length === 1));
    }

    const beforeMissing = (await query(db, 'SELECT COUNT(*) AS n FROM events'))[0].n;
    const missing = await run(createSqliteNode(db, { sqlquery: 'prepared', sql:
      'INSERT INTO events(id,status,grams,note) VALUES($id,$status,$grams,$note)' }),
    { params: { $id: 10, $status: 'X', $note: 'missing gram' }, _msgid: 'p2-missing', requestId: 'req-p2' });
    const afterMissing = (await query(db, 'SELECT COUNT(*) AS n FROM events'))[0].n;
    if (missing.errors.length) {
      limitation(`missing binding errored: ${failedRunMessage(missing)}`);
      check('missing binding no success send', () => assert.equal(missing.sends.length, 0));
    } else {
      limitation('missing binding did not error: SQLite bound the absent $grams as NULL and inserted the row.');
      check('missing binding success observed', () => assert.equal(missing.sends.length, 1));
      check('missing binding row inserted', () => assert.equal(afterMissing, beforeMissing + 1));
      const missingRow = await query(db, 'SELECT grams FROM events WHERE id=$id', { $id: 10 });
      check('missing binding grams NULL', () => assert.equal(missingRow[0].grams, null));
    }

    const badSql = await run(createSqliteNode(db, { sqlquery: 'prepared', sql:
      'INSERT INTO events(nope) VALUES($x)' }),
    { params: { $x: 1 }, _msgid: 'p2-badsql', requestId: 'req-p2-bad' });
    check('SQL error observed', () => assert.ok(badSql.errors.length >= 1));
    check('SQL error no success send', () => assert.equal(badSql.sends.length, 0));
    check('SQL error correlates request identity', () => assert.equal(badSql.errors[0].msg?.requestId, 'req-p2-bad'));

    const extra = await run(createSqliteNode(db, { sqlquery: 'prepared', sql:
      'INSERT INTO events(id,status,grams,note) VALUES($id,$status,$grams,$note)' }),
    { params: { $id: 11, $status: 'X', $grams: 1, $note: 'extra', $extra: 2 }, _msgid: 'p2-extra' });
    if (extra.errors.length) {
      limitation(`extra bind key errored: ${failedRunMessage(extra)}`);
      check('extra key error no send', () => assert.equal(extra.sends.length, 0));
    } else {
      const extraRow = await query(db, 'SELECT status,grams FROM events WHERE id=$id', { $id: 11 });
      limitation(`extra bind key was ignored (observed row: ${JSON.stringify(extraRow)})`);
      check('extra key observation has row', () => assert.equal(extraRow.length, 1));
    }
    check('temp dir cleaned', () => assert.equal(temp.cleanup(), true));
  });

  await group('P3', 'SQL interface limits', async () => {
    const temp = tempDb('p3');
    const db = await openDb(temp.file, { mode: 'RWC' });
    await batch(db, 'CREATE TABLE multi(id INTEGER PRIMARY KEY, val TEXT);'
      + 'CREATE TABLE batch_t(id INTEGER PRIMARY KEY, val TEXT);'
      + 'CREATE TABLE partial(id INTEGER PRIMARY KEY, val TEXT);');

    const multi = await run(createSqliteNode(db, { sqlquery: 'prepared', sql:
      "INSERT INTO multi(id,val) VALUES(1,'A'); INSERT INTO multi(id,val) VALUES(2,'B')" }),
    { params: {}, _msgid: nextId('multi') });
    const multiRows = await query(db, 'SELECT id,val FROM multi ORDER BY id');
    if (multi.errors.length) limitation(`prepared multi-statement errored: ${failedRunMessage(multi)}`);
    else limitation(`prepared multi-statement sent ${multi.sends.length} message(s); only the first `
      + `statement executed (rows=${multiRows.length}).`);
    check('multi-statement executes only first', () => assert.equal(multiRows.length, 1));

    const sel = await run(createSqliteNode(db, { sqlquery: 'prepared', sql: 'SELECT 1 AS a; SELECT 2 AS b' }),
      { params: {}, _msgid: nextId('sel') });
    if (sel.errors.length) {
      limitation(`prepared multi SELECT errored: ${failedRunMessage(sel)}`);
      check('multi SELECT error no send', () => assert.equal(sel.sends.length, 0));
    } else {
      const selRows = sel.sends[0].payload;
      limitation(`prepared multi SELECT returned only the first result set (${JSON.stringify(selRows)}).`);
      check('multi SELECT first result only', () => assert.deepEqual(fixtureRows(selRows), [{ a: 1 }]));
    }

    const batchNode = createSqliteNode(db, { sqlquery: 'batch' });
    const batchParam = await run(batchNode,
      { topic: 'INSERT INTO batch_t(id,val) VALUES(1,$v)', params: { $v: 42 }, _msgid: nextId('bp') });
    check('batch sends empty payload', () => assert.deepEqual(batchParam.sends[0].payload, []));
    const batchValue = await query(db, 'SELECT val, typeof(val) AS t FROM batch_t WHERE id=1');
    check('batch ignores msg.params (NULL observed)', () => assert.equal(batchValue[0].val, null));
    limitation('batch uses db.exec(msg.topic) and does not pass msg.params; $v became NULL.');

    const partial = await batchRaw(db,
      "INSERT INTO partial(id,val) VALUES(1,'A'); INSERT INTO partial(id,val) VALUES(1,'DUP'); INSERT INTO partial(id,val) VALUES(2,'B')");
    check('batch partial errors', () => assert.ok(partial.errors.length >= 1));
    check('batch partial no success send', () => assert.equal(partial.sends.length, 0));
    const partialRows = await query(db, 'SELECT id,val FROM partial ORDER BY id');
    check('batch partial first write persists', () => assert.deepEqual(fixtureRows(partialRows), [{ id: 1, val: 'A' }]));
    limitation('batch with default ABORT stops at the duplicate; earlier write persists and later write is skipped.');

    const batchSelect = await run(createSqliteNode(db, { sqlquery: 'batch' }),
      { topic: 'SELECT * FROM partial', _msgid: nextId('bsel') });
    check('batch SELECT returns [] not rows', () => assert.deepEqual(batchSelect.sends[0].payload, []));
    const updatePayload = await execute(db, "UPDATE partial SET val='A2' WHERE id=1");
    check('prepared UPDATE payload is []', () => assert.deepEqual(updatePayload, []));
    check('temp dir cleaned', () => assert.equal(temp.cleanup(), true));
  });

  await group('P4', 'batch error/transaction', async () => {
    const temp = tempDb('p4');
    const dbA = await openDb(temp.file, { mode: 'RWC', label: 'p4a' });
    await batch(dbA, 'CREATE TABLE tx(id INTEGER PRIMARY KEY, val TEXT)');
    await execute(dbA, 'INSERT INTO tx(id,val) VALUES($id,$val)', { $id: 99, $val: 'SEED' });
    const dbB = await openDb(temp.file, { mode: 'RWC', label: 'p4b' });

    const sql = "BEGIN IMMEDIATE; INSERT INTO tx(id,val) VALUES(1,'A');"
      + " INSERT INTO tx(id,val) VALUES(1,'DUP'); INSERT INTO tx(id,val) VALUES(2,'B');"
      + ' COMMIT; ROLLBACK;';
    const failed = await batchRaw(dbA, sql);
    check('batch transaction error observed', () => assert.ok(failed.errors.length >= 1));
    check('batch transaction error no send', () => assert.equal(failed.sends.length, 0));
    const same = await query(dbA, 'SELECT id,val FROM tx ORDER BY id');
    const other = await query(dbB, 'SELECT id,val FROM tx ORDER BY id');
    check('same connection sees uncommitted A', () => assert.deepEqual(fixtureRows(same),
      [{ id: 1, val: 'A' }, { id: 99, val: 'SEED' }]));
    check('other connection does not see A', () => assert.deepEqual(fixtureRows(other),
      [{ id: 99, val: 'SEED' }]));
    check('later B did not execute', () => assert.equal(same.some((r) => r.id === 2), false));

    const rollback = await run(createSqliteNode(dbA, { sqlquery: 'prepared', sql: 'ROLLBACK' }),
      { params: {}, _msgid: nextId('rb') });
    check('explicit rollback succeeds (transaction was active)', () => assert.equal(rollback.errors.length, 0));
    const afterA = await query(dbA, 'SELECT id,val FROM tx ORDER BY id');
    const afterB = await query(dbB, 'SELECT id,val FROM tx ORDER BY id');
    check('rollback removes A on same connection', () => assert.deepEqual(fixtureRows(afterA), [{ id: 99, val: 'SEED' }]));
    check('rollback leaves other connection seed only', () => assert.deepEqual(fixtureRows(afterB), [{ id: 99, val: 'SEED' }]));
    limitation('batch has no automatic rollback; a failed multi-statement batch leaves prior writes pending '
      + 'until an explicit ROLLBACK.');

    await closeDb(dbA);
    await closeDb(dbB);
    check('temp dir cleaned', () => assert.equal(temp.cleanup(), true));
  });

  await group('P5', 'explicit safe transaction sequence', async () => {
    const temp = tempDb('p5');
    let db = await openDb(temp.file, { mode: 'RWC', label: 'p5' });
    await batch(db, 'CREATE TABLE commands(request_id TEXT PRIMARY KEY, status TEXT NOT NULL);'
      + 'CREATE TABLE cycles(request_id TEXT PRIMARY KEY, status TEXT NOT NULL, dispensed_g REAL);');
    const queue = new (class {
      constructor() { this.tail = Promise.resolve(); }
      run(fn) {
        const next = this.tail.then(fn, fn);
        this.tail = next.catch(() => {});
        return next;
      }
    })();

    await queue.run(async () => {
      await execute(db, 'BEGIN IMMEDIATE');
      await execute(db, 'INSERT INTO commands(request_id,status) VALUES($id,$status)',
        { $id: 'p5-ok', $status: 'accepted' });
      await execute(db, 'INSERT INTO cycles(request_id,status,dispensed_g) VALUES($id,$status,$g)',
        { $id: 'p5-ok', $status: 'accepted', $g: null });
      await execute(db, 'UPDATE commands SET status=$status WHERE request_id=$id',
        { $status: 'completed', $id: 'p5-ok' });
      await execute(db, 'UPDATE cycles SET status=$status, dispensed_g=$g WHERE request_id=$id',
        { $status: 'completed', $g: 24.7, $id: 'p5-ok' });
      await execute(db, 'COMMIT');
    });
    const committed = await query(db, 'SELECT c.request_id,c.status,cy.status AS cycle_status,cy.dispensed_g '
      + 'FROM commands c JOIN cycles cy ON cy.request_id=c.request_id WHERE c.request_id=$id', { $id: 'p5-ok' });
    check('explicit commit persists both tables', () => assert.deepEqual(fixtureRows(committed),
      [{ request_id: 'p5-ok', status: 'completed', cycle_status: 'completed', dispensed_g: 24.7 }]));

    await queue.run(async () => {
      await execute(db, 'BEGIN IMMEDIATE');
      await execute(db, 'INSERT INTO commands(request_id,status) VALUES($id,$status)',
        { $id: 'p5-fail', $status: 'accepted' });
      await execute(db, 'INSERT INTO cycles(request_id,status,dispensed_g) VALUES($id,$status,$g)',
        { $id: 'p5-fail', $status: 'accepted', $g: null });
      const bad = await run(createSqliteNode(db, { sqlquery: 'prepared', sql:
        'INSERT INTO missing_table(x) VALUES($x)' }), { params: { $x: 1 }, _msgid: nextId('bad') });
      if (bad.errors.length !== 1) throw new Error('expected one injected SQL error');
      await execute(db, 'ROLLBACK');
    });
    const failRows = await query(db, 'SELECT request_id FROM cycles WHERE request_id=$id', { $id: 'p5-fail' });
    check('failed transaction rolls back cycle', () => assert.deepEqual(fixtureRows(failRows), []));
    const failCmd = await query(db, 'SELECT request_id FROM commands WHERE request_id=$id', { $id: 'p5-fail' });
    check('failed transaction rolls back command', () => assert.deepEqual(fixtureRows(failCmd), []));
    const okCount = (await query(db, 'SELECT COUNT(*) AS n FROM cycles WHERE request_id=$id', { $id: 'p5-ok' }))[0].n;
    check('committed row survives failed transaction', () => assert.equal(okCount, 1));

    await closeDb(db);
    db = await openDb(temp.file, { mode: 'RWC', label: 'p5reopen' });
    const reopened = await query(db, 'SELECT request_id,status,dispensed_g FROM cycles ORDER BY request_id');
    check('durable reopen has only committed row', () => assert.deepEqual(fixtureRows(reopened),
      [{ request_id: 'p5-ok', status: 'completed', dispensed_g: 24.7 }]));
    limitation('explicit BEGIN/COMMIT/ROLLBACK through handlers works, but the harness queue is a proposed '
      + 'orchestration; the module supplies no transaction ownership.');
    await closeDb(db);
    check('temp dir cleaned', () => assert.equal(temp.cleanup(), true));
  });

  await group('P6', 'shared connection interleaving', async () => {
    const temp = tempDb('p6');
    const db = await openDb(temp.file, { mode: 'RWC', label: 'p6main' });
    await batch(db, 'CREATE TABLE shared(id INTEGER PRIMARY KEY, val TEXT)');
    const nodeA = createSqliteNode(db, { sqlquery: 'prepared', sql: 'INSERT INTO shared(id,val) VALUES($id,$val)' });
    const nodeB = createSqliteNode(db, { sqlquery: 'prepared', sql: 'INSERT INTO shared(id,val) VALUES($id,$val)' });
    const dbC = await openDb(temp.file, { mode: 'RWC', label: 'p6other' });

    await execute(db, 'BEGIN IMMEDIATE');
    await runOk(nodeA, { params: { $id: 1, $val: 'A' }, _msgid: nextId('p6a') });
    await runOk(nodeB, { params: { $id: 2, $val: 'B' }, _msgid: nextId('p6b') });
    const aSees = await query(db, 'SELECT id,val FROM shared ORDER BY id');
    const cSees = await query(dbC, 'SELECT id,val FROM shared ORDER BY id');
    check('B executes during A transaction', () => assert.deepEqual(fixtureRows(aSees), [{ id: 1, val: 'A' }, { id: 2, val: 'B' }]));
    check('other connection sees neither uncommitted row', () => assert.deepEqual(fixtureRows(cSees), []));
    await execute(db, 'ROLLBACK');
    const afterRollback = await query(db, 'SELECT id FROM shared');
    const cAfterRollback = await query(dbC, 'SELECT id FROM shared');
    check('B participates in A rollback', () => assert.deepEqual(fixtureRows(afterRollback), []));
    check('other connection sees rollback', () => assert.deepEqual(fixtureRows(cAfterRollback), []));
    limitation('two sqlite nodes share one Database; a second message participates in the open transaction.');

    await execute(db, 'BEGIN IMMEDIATE');
    await runOk(nodeA, { params: { $id: 3, $val: 'C' }, _msgid: nextId('p6c') });
    await runOk(nodeB, { params: { $id: 4, $val: 'D' }, _msgid: nextId('p6d') });
    await execute(db, 'COMMIT');
    const committed = await query(dbC, 'SELECT id,val FROM shared ORDER BY id');
    check('B participates in A commit', () => assert.deepEqual(fixtureRows(committed), [{ id: 3, val: 'C' }, { id: 4, val: 'D' }]));

    await execute(db, 'BEGIN IMMEDIATE');
    const nested = await run(createSqliteNode(db, { sqlquery: 'prepared', sql: 'BEGIN IMMEDIATE' }),
      { params: {}, _msgid: nextId('nested') });
    check('nested BEGIN errors', () => assert.ok(nested.errors.length >= 1));
    if (nested.errors.length) {
      const msg = nested.errors[0].error.message || '';
      limitation(`nested BEGIN error observed: ${msg}`);
    }
    await execute(db, 'ROLLBACK');

    const queue = new (class {
      constructor() { this.tail = Promise.resolve(); }
      run(fn) { const next = this.tail.then(fn, fn); this.tail = next.catch(() => {}); return next; }
    })();
    await queue.run(async () => {
      await execute(db, 'BEGIN IMMEDIATE');
      await runOk(nodeA, { params: { $id: 5, $val: 'E' }, _msgid: nextId('p6e') });
      await execute(db, 'COMMIT');
    });
    await queue.run(async () => {
      await runOk(nodeB, { params: { $id: 6, $val: 'F' }, _msgid: nextId('p6f') });
    });
    const queued = await query(dbC, 'SELECT id,val FROM shared ORDER BY id');
    check('queued whole-transaction sequence commits', () => assert.deepEqual(fixtureRows(queued),
      [{ id: 3, val: 'C' }, { id: 4, val: 'D' }, { id: 5, val: 'E' }, { id: 6, val: 'F' }]));
    limitation('the queue only serializes whole transactions; it is harness orchestration, not a module feature.');

    await closeDb(db);
    await closeDb(dbC);
    check('temp dir cleaned', () => assert.equal(temp.cleanup(), true));
  });

  await group('P7', 'failure paths', async () => {
    const temp = tempDb('p7');
    let db = await openDb(temp.file, { mode: 'RWC', label: 'p7' });
    await batch(db, 'CREATE TABLE ro(id INTEGER PRIMARY KEY, val TEXT)');
    await execute(db, 'INSERT INTO ro(id,val) VALUES($id,$val)', { $id: 1, $val: 'seed' });
    await closeDb(db);

    const ro = await openDb(temp.file, { mode: 'RO', label: 'p7ro' });
    const denied = await run(createSqliteNode(ro, { sqlquery: 'prepared', sql:
      'INSERT INTO ro(id,val) VALUES($id,$val)' }),
    { params: { $id: 2, $val: 'x' }, _msgid: 'p7-ro', requestId: 'req-p7-ro' });
    check('read-only write errors', () => assert.ok(denied.errors.length >= 1));
    check('read-only no success send', () => assert.equal(denied.sends.length, 0));
    check('read-only error request identity', () => assert.equal(denied.errors[0].msg?.requestId, 'req-p7-ro'));
    if (denied.errors.length) {
      limitation(`read-only driver code=${denied.errors[0].error.code} errno=${denied.errors[0].error.errno}`);
    }
    await closeDb(ro);

    db = await openDb(temp.file, { mode: 'RWC', label: 'p7rw' });
    await execute(db, 'INSERT INTO ro(id,val) VALUES($id,$val)', { $id: 3, $val: 'recovered' });
    const recoveredCount = (await query(db, 'SELECT COUNT(*) AS n FROM ro WHERE id=3'))[0].n;
    check('reopen RWC recovers write', () => assert.equal(recoveredCount, 1));

    const duplicate = await run(createSqliteNode(db, { sqlquery: 'prepared', sql:
      'INSERT INTO ro(id,val) VALUES($id,$val)' }), { params: { $id: 1, $val: 'dup' },
      _msgid: 'p7-dup', requestId: 'req-p7-dup' });
    check('constraint error observed', () => assert.ok(duplicate.errors.length >= 1));
    check('constraint no success send', () => assert.equal(duplicate.sends.length, 0));
    check('constraint error request identity', () => assert.equal(duplicate.errors[0].msg?.requestId, 'req-p7-dup'));
    if (duplicate.errors.length) {
      limitation(`constraint driver code=${duplicate.errors[0].error.code} errno=${duplicate.errors[0].error.errno}`);
    }

    const beforeMissing = (await query(db, 'SELECT COUNT(*) AS n FROM ro'))[0].n;
    const missing = await run(createSqliteNode(db, { sqlquery: 'prepared', sql:
      'INSERT INTO ro(id,val) VALUES($id,$val)' }), { params: {}, _msgid: 'p7-missing' });
    const afterMissing = (await query(db, 'SELECT COUNT(*) AS n FROM ro'))[0].n;
    if (missing.errors.length) {
      limitation(`missing params errored: ${failedRunMessage(missing)}`);
      check('missing params no success send', () => assert.equal(missing.sends.length, 0));
    } else {
      limitation('missing params did not error: SQLite bound absent keys as NULL and the insert/update '
        + `succeeded (rows ${beforeMissing} -> ${afterMissing}).`);
      check('missing params success observed', () => assert.equal(missing.sends.length, 1));
      check('missing params row count changed', () => assert.equal(afterMissing, beforeMissing + 1));
    }

    const malformed = await run(createSqliteNode(db, { sqlquery: 'prepared', sql:
      'INSERT INTO ro(id,val) VALUES($id,$val)' }), { params: 'not-an-object',
      _msgid: 'p7-malformed' });
    check('malformed params error observed', () => assert.ok(malformed.errors.length >= 1));
    check('malformed params no success send', () => assert.equal(malformed.sends.length, 0));
    if (malformed.errors.length) {
      limitation('malformed msg.params is rejected by the node but its error call has no msg argument '
        + '(no request identity on that setup error).');
    }

    const codes = [denied, duplicate, missing, malformed].flatMap((r) => r.errors).map((e) => e.error.code);
    check('driver codes observed', () => assert.ok(codes.some((c) => typeof c === 'string' && c.startsWith('SQLITE_'))));
    limitation('errors use sqlite3 driver codes (SQLITE_*), not the built-in node:sqlite ERR_SQLITE_ERROR label; '
      + 'S2 retry assumptions are not reused.');
    await closeDb(db);
    check('temp dir cleaned', () => assert.equal(temp.cleanup(), true));
  });

  await group('P8', 'fixture compatibility bridge', async () => {
    const temp = tempDb('p8');
    const db = await openDb(temp.file, { mode: 'RWC' });
    await batch(db, 'CREATE TABLE commands(request_id TEXT PRIMARY KEY, status TEXT NOT NULL, '
      + 'accepted_at_utc INTEGER, ended_at_utc INTEGER);'
      + 'CREATE TABLE cycles(request_id TEXT PRIMARY KEY, status TEXT NOT NULL, event_at_utc INTEGER, '
      + 'event_time_quality TEXT, dispensed_g REAL, mass_status TEXT, net_bowl_delta_g REAL, late_ack INTEGER);');
    const DAY24 = Date.parse('2026-10-23T17:00:00.000Z');
    const DAY25 = Date.parse('2026-10-24T17:00:00.000Z');

    await execute(db, 'INSERT INTO commands(request_id,status,accepted_at_utc) VALUES($id,$status,$at)',
      { $id: 'c1', $status: 'accepted', $at: DAY24 + 1000 });
    await execute(db, 'INSERT INTO cycles(request_id,status,dispensed_g,mass_status,event_at_utc,event_time_quality) '
      + 'VALUES($id,$status,$g,$m,$at,$q)',
      { $id: 'c1', $status: 'accepted', $g: null, $m: null, $at: null, $q: null });
    await execute(db, 'UPDATE commands SET status=$status, ended_at_utc=$at WHERE request_id=$id',
      { $status: 'completed', $at: DAY24 + 5000, $id: 'c1' });
    await execute(db, 'UPDATE cycles SET status=$status, dispensed_g=$g, mass_status=$m, event_at_utc=$at, '
      + 'event_time_quality=$q WHERE request_id=$id AND status=$expected',
      { $status: 'completed', $g: 24.7, $m: 'ok', $at: DAY24 + 5000, $q: 'receipt_exact',
        $id: 'c1', $expected: 'accepted' });
    const c1 = await query(db, 'SELECT status,dispensed_g,mass_status FROM cycles WHERE request_id=$id', { $id: 'c1' });
    check('accepted->completed fixture', () => assert.deepEqual(fixtureRows(c1),
      [{ status: 'completed', dispensed_g: 24.7, mass_status: 'ok' }]));

    await execute(db, 'INSERT INTO cycles(request_id,status,event_at_utc,event_time_quality,dispensed_g,mass_status) '
      + 'VALUES($id,$status,$at,$q,$g,$m)',
      { $id: 'c2', $status: 'timeout', $at: null, $q: 'unknown_outcome', $g: null, $m: null });
    const c2 = await query(db, 'SELECT event_at_utc,event_time_quality,dispensed_g FROM cycles WHERE request_id=$id', { $id: 'c2' });
    check('timeout NULL event', () => assert.equal(c2[0].event_at_utc, null));
    check('timeout unknown quality', () => assert.equal(c2[0].event_time_quality, 'unknown_outcome'));
    check('timeout no grams', () => assert.equal(c2[0].dispensed_g, null));

    await execute(db, 'INSERT INTO cycles(request_id,status,event_at_utc,event_time_quality,dispensed_g,late_ack) '
      + 'VALUES($id,$status,$at,$q,$g,$l)',
      { $id: 'c3', $status: 'timeout', $at: null, $q: 'unknown_outcome', $g: null, $l: 0 });
    await execute(db, 'UPDATE cycles SET status=$status, dispensed_g=$g, event_at_utc=$at, '
      + 'event_time_quality=$q, late_ack=1 WHERE request_id=$id AND status=$expected',
      { $status: 'completed_after_timeout', $g: 5, $at: DAY24 + 90000, $q: 'receipt_late_approx',
        $id: 'c3', $expected: 'timeout' });
    await execute(db, 'UPDATE cycles SET dispensed_g=$g WHERE request_id=$id AND status=$expected',
      { $g: 99, $id: 'c3', $expected: 'accepted' });
    const c3 = await query(db, 'SELECT status,dispensed_g,late_ack FROM cycles WHERE request_id=$id', { $id: 'c3' });
    check('late fixture same row', () => assert.deepEqual(fixtureRows(c3),
      [{ status: 'completed_after_timeout', dispensed_g: 5, late_ack: 1 }]));
    const duplicatePayload = await execute(db, 'UPDATE cycles SET dispensed_g=$g WHERE request_id=$id AND status=$expected',
      { $g: 99, $id: 'c3', $expected: 'accepted' });
    const afterDuplicate = await query(db, 'SELECT dispensed_g FROM cycles WHERE request_id=$id', { $id: 'c3' });
    check('duplicate conditional UPDATE payload []', () => assert.deepEqual(duplicatePayload, []));
    check('duplicate leaves grams unchanged', () => assert.equal(afterDuplicate[0].dispensed_g, 5));

    await execute(db, 'INSERT INTO cycles(request_id,status,dispensed_g,mass_status,net_bowl_delta_g) '
      + 'VALUES($id,$status,$g,$m,$n)',
      { $id: 'c4', $status: 'completed', $g: null, $m: 'unverified_access', $n: 10 });
    const c4 = await query(db, 'SELECT dispensed_g,mass_status,net_bowl_delta_g FROM cycles WHERE request_id=$id', { $id: 'c4' });
    check('M3 NULL with raw delta', () => assert.deepEqual(fixtureRows(c4),
      [{ dispensed_g: null, mass_status: 'unverified_access', net_bowl_delta_g: 10 }]));

    const nullSum = await query(db, 'SELECT SUM(dispensed_g) AS s, COUNT(dispensed_g) AS m, '
      + 'SUM(CASE WHEN dispensed_g IS NULL THEN 1 ELSE 0 END) AS n FROM cycles WHERE status=$status', { $status: 'timeout' });
    check('all-NULL SUM is NULL', () => assert.equal(nullSum[0].s, null));
    check('all-NULL measured count 0', () => assert.equal(nullSum[0].m, 0));
    check('all-NULL missing count 1', () => assert.equal(nullSum[0].n, 1));

    await execute(db, 'INSERT INTO cycles(request_id,status,event_at_utc,event_time_quality,dispensed_g) '
      + 'VALUES($id,$status,$at,$q,$g)',
      { $id: 'b1', $status: 'completed', $at: DAY24 - 1, $q: 'receipt_exact', $g: 10 });
    await execute(db, 'INSERT INTO cycles(request_id,status,event_at_utc,event_time_quality,dispensed_g) '
      + 'VALUES($id,$status,$at,$q,$g)',
      { $id: 'b2', $status: 'completed', $at: DAY24, $q: 'receipt_exact', $g: 20 });
    const days = await query(db, "SELECT strftime('%Y-%m-%d', CAST(event_at_utc/1000 AS INTEGER)+25200, 'unixepoch') AS day, "
      + 'SUM(dispensed_g) AS grams, COUNT(*) AS n FROM cycles WHERE event_at_utc IS NOT NULL '
      + 'AND event_at_utc >= $start AND event_at_utc < $end AND request_id IN ($b1,$b2) '
      + 'GROUP BY day ORDER BY day',
      { $start: DAY24 - 86400000, $end: DAY25, $b1: 'b1', $b2: 'b2' });
    check('VN boundary two day buckets', () => assert.deepEqual(fixtureRows(days),
      [{ day: '2026-10-23', grams: 10, n: 1 }, { day: '2026-10-24', grams: 20, n: 1 }]));
    check('timeout excluded from boundary query', () => assert.equal(days.reduce((s, r) => s + r.n, 0), 2));

    limitation('P8 is a representative bridge (accepted, timeout, late, duplicate, M3, NULL sum, VN boundary), '
      + 'not the full 182-assertion S2 suite and not a migrated production flow.');
    await closeDb(db);
    check('temp dir cleaned', () => assert.equal(temp.cleanup(), true));
  });
} catch (error) {
  blocked = `probe aborted: ${error.message}`;
  process.stderr.write(`${blocked}\n`);
} finally {
  clearTimeout(watchdog);
  for (const dir of [...tempRoots]) {
    const file = path.join(dir, 'probe.sqlite');
    for (const suffix of ['', '-wal', '-shm', '-journal']) {
      try { fs.unlinkSync(file + suffix); } catch { /* own files only */ }
    }
    try { fs.rmdirSync(dir); } catch { /* own dir only */ }
    tempRoots.delete(dir);
  }
}

const finishedAt = new Date().toISOString();
const provenance = JSON.parse(fs.readFileSync(path.join(SLICE, 'provenance.json'), 'utf8'));
const record = {
  suite: 'S3A actual node-red-node-sqlite 2.0.1 isolated probe',
  command: process.argv.join(' '),
  started_at_utc: startedAt,
  run_finished_at_utc: finishedAt,
  blocked,
  environment: {
    node: process.version,
    npm: provenance.npm,
    platform: process.platform,
    arch: process.arch,
    napi: process.versions.napi,
    modules: process.versions.modules,
    sqlite3_driver: provenance.driver.version,
    sqlite3_native: provenance.driver.native_binding_sha256,
    sqlite_version: provenance.sqlite_version,
  },
  provenance,
  groups: groups.map((g) => ({
    id: g.id,
    title: g.title,
    status: g.status,
    assertions: g.checks.length,
    failed: g.failed,
    limitations: g.limitations,
    checks: g.checks,
  })),
  totals: {
    groups: groups.length,
    passed: groups.filter((g) => g.status === 'pass').length,
    failed: groups.filter((g) => g.status === 'fail').length,
    assertions: assertionCount,
    assertions_failed: failedAssertions,
  },
  limitations,
  cleanup: {
    temp_dirs_left: tempRoots.size,
    db_files_in_slice: fs.readdirSync(SLICE).filter((f) => /\.sqlite/.test(f)),
  },
  scope: {
    module_level_shim: true,
    node_red_server_routing: 'not_tested',
    catch_node: 'not_tested',
    message_cloning_context: 'not_tested',
    user_runtime_integration: 'not_tested',
    firmware_mqtt_wokwi: 'not_tested',
    physical_grams: 'not_tested',
  },
};
if (record.cleanup.temp_dirs_left !== 0) {
  record.totals.failed += 1;
}

if (outPath) {
  const target = path.resolve(outPath);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, `${JSON.stringify(record, null, 2)}\n`);
  if (printSummary) {
    process.stdout.write(`wrote ${target}\n`);
  }
}
if (printSummary) {
  process.stdout.write(
    `TOTAL groups ${record.totals.passed}/${record.totals.groups}, `
    + `assertions ${record.totals.assertions - record.totals.assertions_failed}/${record.totals.assertions}, `
    + `failed ${record.totals.failed}, blocked ${record.blocked ? 'yes' : 'no'}\n`,
  );
  for (const g of record.groups) {
    process.stdout.write(`  ${g.id} ${g.status} (${g.assertions - g.failed}/${g.assertions})\n`);
  }
  if (!outPath) process.stdout.write(`${JSON.stringify(record, null, 2)}\n`);
}
if (record.blocked || record.totals.failed > 0 || record.totals.assertions_failed > 0) {
  process.exitCode = 1;
}
