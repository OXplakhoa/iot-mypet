import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const HERE = path.dirname(fileURLToPath(import.meta.url));
const SLICE = path.resolve(HERE, '..');
const helper = require('node-red-node-test-helper');
const sqliteModule = require('node-red-node-sqlite/sqlite.js');
const writerModule = require('../nodes/history-writer.cjs');
const sinkModule = require('../nodes/test-sink.cjs');
const routerModule = require('../nodes/sql-router.cjs');
const sqlite3 = require('sqlite3');
const nodeRedPkg = require('node-red/package.json');
const modulePkg = require('node-red-node-sqlite/package.json');
const sqlite3Pkg = require('sqlite3/package.json');
const helperPkg = require('node-red-node-test-helper/package.json');

const cliOutIndex = process.argv.indexOf('--out');
const cliOut = cliOutIndex >= 0 ? process.argv[cliOutIndex + 1] : null;
if (cliOut && fs.existsSync(path.resolve(cliOut)) && !process.argv.includes('--force')) {
  process.stderr.write(`refusing to overwrite ${path.resolve(cliOut)}; pass --force or a new --out path\n`);
  process.exit(2);
}

const MODULES = [sqliteModule, writerModule, sinkModule, routerModule];
const FLOW_TEMPLATE = JSON.parse(fs.readFileSync(path.join(SLICE, 'flow', 'test-flow.json'), 'utf8'));
const SCHEMA_SQL = fs.readFileSync(path.join(SLICE, 'flow', 'schema.sql'), 'utf8');
const T0 = Date.parse('2026-10-24T00:00:00.000Z');
const DAY24_START = Date.parse('2026-10-23T17:00:00.000Z');
const DAY24_END = Date.parse('2026-10-24T17:00:00.000Z');
const DAY23_START = Date.parse('2026-10-22T17:00:00.000Z');
const HOUR = 3600000;
const MIN = 60000;

const suiteStartedAt = new Date().toISOString();
const groups = [];
const limitations = [];
const tempRoots = new Set();
const portAudit = [];
let current = null;
let assertions = 0;
let failedAssertions = 0;
let seq = 0;

function nextId(prefix) {
  seq += 1;
  return `${prefix}-${seq}`;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function check(name, fn) {
  assertions += 1;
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
    assertions += 1;
    current.checks.push({ name: 'group', ok: false, error: `${error.name}: ${error.message}` });
  }
  current.status = current.failed === 0 ? 'pass' : 'fail';
  groups.push(current);
  process.stdout.write(`${id} ${title} ${current.status.toUpperCase()} `
    + `(${current.checks.filter((c) => c.ok).length}/${current.checks.length})\n`);
  current = null;
}

function makeSchema(file) {
  return new Promise((resolve, reject) => {
    const db = new sqlite3.Database(file);
    db.exec(SCHEMA_SQL, (error) => {
      db.close(() => (error ? reject(error) : resolve()));
    });
  });
}

function directQuery(file, sql, params = []) {
  return new Promise((resolve, reject) => {
    const db = new sqlite3.Database(file);
    db.all(sql, params, (error, rows) => {
      db.close(() => (error ? reject(error) : resolve(rows)));
    });
  });
}

function waitFor(predicate, timeoutMs, label) {
  return new Promise((resolve, reject) => {
    const started = Date.now();
    const tick = () => {
      let value;
      try { value = predicate(); } catch (error) { reject(error); return; }
      if (value) { resolve(value); return; }
      if (Date.now() - started > timeoutMs) { reject(new Error(`timeout: ${label}`)); return; }
      setTimeout(tick, 20);
    };
    tick();
  });
}

function waitSink(sink, predicate, { timeoutMs = 5000, start = 0 } = {}) {
  return new Promise((resolve, reject) => {
    const existing = sink.records.slice(start).find(predicate);
    if (existing) { resolve(existing); return; }
    const timer = setTimeout(() => {
      sink.removeListener('record', handler);
      reject(new Error('sink timeout'));
    }, timeoutMs);
    const handler = (msg) => {
      if (!predicate(msg)) return;
      clearTimeout(timer);
      sink.removeListener('record', handler);
      resolve(msg);
    };
    sink.on('record', handler);
  });
}

function waitLog(writer, predicate, { timeoutMs = 3000, start = 0 } = {}) {
  return waitFor(() => writer.resultLog.slice(start).find(predicate), timeoutMs, 'writer result log');
}

async function loadFlow(session) {
  const flow = JSON.parse(JSON.stringify(FLOW_TEMPLATE).replaceAll('__MYPET_DB__', session.dbFile));
  await helper.load(MODULES, flow);
  const dbNode = helper.getNode('db1');
  if (!dbNode || !dbNode.db) throw new Error('sqlitedb config node did not load');
  if (dbNode.db.open !== true) {
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('DB open timeout')), 4000);
      dbNode.db.once('open', () => { clearTimeout(timer); resolve(); });
      dbNode.db.once('error', (error) => { clearTimeout(timer); reject(error); });
    });
  }
  session.dbNode = dbNode;
  session.writer = helper.getNode('writer');
  session.sink = helper.getNode('sink');
  session.catchNode = helper.getNode('catch');
  session.loaded = true;
  return session;
}

async function unloadFlows(session) {
  if (!session.loaded) return;
  const dbNode = session.dbNode;
  await helper.unload();
  session.loaded = false;
  await waitFor(() => !dbNode.db || dbNode.db.open !== true, 4000, 'DB close after unload');
}

async function startSession(label) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), `mypet-s3b-${label}-`));
  tempRoots.add(root);
  const userDir = path.join(root, 'user');
  fs.mkdirSync(userDir, { recursive: true });
  const dbFile = path.join(root, 'history.sqlite');
  await makeSchema(dbFile);

  helper.init(require.resolve('node-red'), {
    userDir,
    flowFile: path.join(userDir, 'flows.json'),
    httpAdminRoot: false,
    httpNodeRoot: false,
  });
  await helper.startServer();
  const server = helper._server;
  const address = server.address();
  const audit = { label, address: address.address, port: address.port, closed: false };
  portAudit.push(audit);
  const session = {
    label, root, userDir, dbFile, server, address,
    loaded: false, stopped: false, dbNode: null, writer: null, sink: null, catchNode: null,
    load: () => loadFlow(session),
    unload: () => unloadFlows(session),
    async stop() {
      if (session.stopped) return;
      session.stopped = true;
      if (session.loaded) await unloadFlows(session);
      await helper.stopServer();
      await waitFor(() => !server.listening, 4000, 'server stop');
      if (server.address() !== null) throw new Error('server still has an address');
      audit.closed = !server.listening && server.address() === null;
      fs.rmSync(root, { recursive: true, force: true });
      tempRoots.delete(root);
    },
  };
  await session.load();
  return session;
}

async function withSession(label, fn) {
  const session = await startSession(label);
  try {
    return await fn(session);
  } finally {
    await session.stop();
  }
}

function receive(session, msg) {
  const start = session.sink.records.length;
  session.writer.receive(msg);
  return start;
}

async function resultFor(session, requestId, start, timeoutMs = 5000) {
  return waitSink(session.sink, (r) => r.type === 'result' && r.requestId === requestId,
    { start, timeoutMs });
}

async function request(session, msg) {
  const start = receive(session, msg);
  return resultFor(session, msg.requestId, start);
}

async function query(session, params, id = nextId('query')) {
  const res = await request(session, { requestId: id, action: 'query', params });
  if (!res.ok) throw new Error(`query failed: ${res.code}`);
  return res.result.rows;
}

function acceptedParams(atUtc) {
  return { atUtc };
}

function completedParams(atUtc, netDeltaG, accessMode = 'supervised', extra = {}) {
  return {
    atUtc,
    eventAtUtc: extra.eventAtUtc ?? atUtc,
    mass: {
      status: 'ok',
      netDeltaG,
      beforeG: 100,
      afterG: 100 + netDeltaG,
      calVersion: 1,
      ...(extra.mass || {}),
    },
    accessMode,
    ...(extra.reason !== undefined ? { reason: extra.reason } : {}),
  };
}

async function seedAccepted(session, id, atUtc) {
  const res = await request(session, { requestId: id, action: 'accepted', params: acceptedParams(atUtc) });
  if (!res.ok) throw new Error(`accepted ${id} failed: ${res.code}`);
  return res;
}

async function seedCompleted(session, id, atUtc, netDeltaG, accessMode = 'supervised', extra = {}) {
  await seedAccepted(session, id, atUtc - 1000);
  const res = await request(session, {
    requestId: id,
    action: 'completed',
    params: completedParams(atUtc, netDeltaG, accessMode, extra),
  });
  if (!res.ok) throw new Error(`completed ${id} failed: ${res.code}`);
  return res;
}

async function getRow(session, id) {
  const rows = await query(session, { query: 'request', id });
  return rows[0] || null;
}

const watchdog = setTimeout(() => {
  process.stderr.write('WATCHDOG: S3B suite exceeded 180 s\n');
  process.exit(2);
}, 180000);

try {
  await group('I1', 'runtime/flow load and real routing', async () => {
    await withSession('i1', async (s) => {
      check('Node-RED version 5.0.8', () => assert.equal(nodeRedPkg.version, '5.0.8'));
      check('helper version 0.3.6', () => assert.equal(helperPkg.version, '0.3.6'));
      check('module 2.0.1', () => assert.equal(modulePkg.version, '2.0.1'));
      check('sqlite3 6.0.1', () => assert.equal(sqlite3Pkg.version, '6.0.1'));
      check('real Node-RED module loaded', () => assert.equal(typeof helper._RED.version, 'function'));
      check('loopback address', () => assert.equal(s.address.address, '127.0.0.1'));
      check('ephemeral nonzero port', () => assert.ok(s.address.port > 0));
      check('not port 1880', () => assert.notEqual(s.address.port, 1880));
      check('sqlitedb constructor', () => assert.equal(s.dbNode.constructor.name, 'SqliteNodeDB'));
      check('sqlite node constructor', () => assert.equal(helper.getNode('sql-begin').constructor.name, 'SqliteNodeIn'));
      check('writer is custom runtime node', () => assert.equal(helper.getNode('writer').type, 'mypet-history-writer'));
      check('catch is actual core node', () => assert.equal(s.catchNode.constructor.name, 'CatchNode'));
      check('db is real sqlite3 Database', () => assert.equal(s.dbNode.db.constructor.name, 'Database'));
      check('temp userDir under owned root', () => assert.ok(s.userDir.startsWith(s.root)));
      check('temp DB under owned root', () => assert.ok(s.dbFile.startsWith(s.root)));
      const schema = await query(s, { query: 'schema' });
      const names = schema.map((r) => r.name);
      check('schema has commands', () => assert.ok(names.includes('commands')));
      check('schema has cycles', () => assert.ok(names.includes('cycles')));
      const counts = (await query(s, { query: 'counts' }))[0];
      check('baseline commands empty', () => assert.equal(counts.commands, 0));
      check('baseline cycles empty', () => assert.equal(counts.cycles, 0));
      check('runtime address still loopback', () => assert.equal(s.server.address().address, '127.0.0.1'));
      limitation('The helper sink is an assertion instrument, not a dashboard/device; this is not the S3A RED shim or a production runtime.');
    });
  });

  await group('I2', 'normal lifecycle and NULL mass', async () => {
    await withSession('i2', async (s) => {
      await seedCompleted(s, 'i2-ok', T0, 24.7, 'supervised');
      let row = await getRow(s, 'i2-ok');
      check('accepted->completed status', () => assert.equal(row.command_status, 'completed'));
      check('cycle completed', () => assert.equal(row.cycle_status, 'completed'));
      check('grams 24.7', () => assert.equal(row.dispensed_g, 24.7));
      check('mass ok', () => assert.equal(row.mass_status, 'ok'));
      check('event exact', () => assert.equal(row.event_time_quality, 'receipt_exact'));
      check('normal command accepted time', () => assert.equal(row.command_accepted_at_utc, T0 - 1000));
      check('normal cycle accepted time', () => assert.equal(row.cycle_accepted_at_utc, T0 - 1000));
      check('normal accepted times agree', () => assert.equal(row.command_accepted_at_utc, row.cycle_accepted_at_utc));

      await seedCompleted(s, 'i2-m3', T0 + HOUR, 10, 'unattended');
      row = await getRow(s, 'i2-m3');
      check('M3 dispensed NULL', () => assert.equal(row.dispensed_g, null));
      check('M3 unverified', () => assert.equal(row.mass_status, 'unverified_access'));
      check('M3 raw retained', () => assert.equal(row.net_bowl_delta_g, 10));

      await seedAccepted(s, 'i2-legacy', T0 + 2 * HOUR);
      const legacy = await request(s, { requestId: 'i2-legacy', action: 'completed', params: { atUtc: T0 + 2 * HOUR + 1000 } });
      check('legacy completed', () => assert.equal(legacy.ok, true));
      row = await getRow(s, 'i2-legacy');
      check('legacy NULL', () => assert.equal(row.dispensed_g, null));
      check('legacy not_reported', () => assert.equal(row.mass_status, 'not_reported'));

      await seedCompleted(s, 'i2-interf', T0 + 3 * HOUR, 8, 'supervised', {
        mass: { status: 'interference_suspected' },
      });
      row = await getRow(s, 'i2-interf');
      check('interference NULL', () => assert.equal(row.dispensed_g, null));
      check('interference status', () => assert.equal(row.mass_status, 'interference_suspected'));

      await seedCompleted(s, 'i2-unknownmode', T0 + 4 * HOUR, 10, 'mystery');
      row = await getRow(s, 'i2-unknownmode');
      check('unknown mode NULL', () => assert.equal(row.dispensed_g, null));
      check('unknown mode unverified', () => assert.equal(row.mass_status, 'unverified_access'));

      await seedAccepted(s, 'i2-default', T0 + 5 * HOUR);
      await request(s, {
        requestId: 'i2-default', action: 'completed',
        params: { atUtc: T0 + 5 * HOUR + 1000, eventAtUtc: T0 + 5 * HOUR + 1000, mass: { status: 'ok', netDeltaG: 10 } },
      });
      row = await getRow(s, 'i2-default');
      check('missing access mode NULL', () => assert.equal(row.dispensed_g, null));
      check('missing access mode unverified', () => assert.equal(row.mass_status, 'unverified_access'));

      await s.unload();
      await s.load();
      row = await getRow(s, 'i2-ok');
      check('durable after reopen', () => assert.equal(row.dispensed_g, 24.7));
      check('durable command after reopen', () => assert.equal(row.command_status, 'completed'));
      check('durable command accepted after reopen', () => assert.equal(row.command_accepted_at_utc, T0 - 1000));
      check('durable cycle accepted after reopen', () => assert.equal(row.cycle_accepted_at_utc, T0 - 1000));
    });
  });

  await group('I3', 'parameter allowlist and conditional read-back', async () => {
    await withSession('i3', async (s) => {
      const before = (await query(s, { query: 'counts' }))[0];
      const cases = [
        ['missing', { requestId: 'i3-missing', action: 'accepted', params: {} }],
        ['extra', { requestId: 'i3-extra', action: 'accepted', params: { atUtc: T0, extra: 1 } }],
        ['undefined', { requestId: 'i3-undef', action: 'accepted', params: { atUtc: undefined } }],
        ['nonfinite', { requestId: 'i3-nan', action: 'accepted', params: { atUtc: NaN } }],
        ['bad mass', { requestId: 'i3-mass', action: 'completed', params: { atUtc: T0, mass: { status: 'ok', netDeltaG: Infinity } } }],
      ];
      for (const [label, msg] of cases) {
        const res = await request(s, msg);
        check(`${label} validation code`, () => assert.equal(res.code, 'VALIDATION'));
        check(`${label} no success`, () => assert.equal(res.ok, false));
      }
      const after = (await query(s, { query: 'counts' }))[0];
      check('validation wrote no commands', () => assert.equal(after.commands, before.commands));
      check('validation wrote no cycles', () => assert.equal(after.cycles, before.cycles));

      const quote = "O'Brien; DROP TABLE commands; --";
      await seedCompleted(s, 'i3-quote', T0 + HOUR, 24.7, 'supervised', { reason: quote });
      let row = await getRow(s, 'i3-quote');
      check('quote bound as data', () => assert.equal(row.reason, quote));
      const schemaAfterQuote = await query(s, { query: 'schema' });
      check('table survived quote', () => assert.ok(schemaAfterQuote.some((r) => r.name === 'commands')));

      const duplicate = await request(s, {
        requestId: 'i3-quote', action: 'completed',
        params: completedParams(T0 + 2 * HOUR, 99),
      });
      row = await getRow(s, 'i3-quote');
      check('duplicate conditional no false success', () => assert.equal(duplicate.ok, false));
      check('duplicate code conflict', () => assert.equal(duplicate.code, 'TERMINAL_CONFLICT'));
      check('duplicate leaves grams', () => assert.equal(row.dispensed_g, 24.7));

      const timeoutAfter = await request(s, {
        requestId: 'i3-quote', action: 'timeout', params: { atUtc: T0 + 3 * HOUR },
      });
      row = await getRow(s, 'i3-quote');
      check('timeout-after-completed conflict', () => assert.equal(timeoutAfter.code, 'STATE_CONFLICT'));
      check('timeout-after-completed UPDATE observed', () => assert.ok(timeoutAfter.trace.some((t) => t.step === 'timeout-command')));
      check('timeout-after-completed leaves grams', () => assert.equal(row.dispensed_g, 24.7));
    });
  });

  await group('I4', 'true overlapping dispatch and queue', async () => {
    await withSession('i4', async (s) => {
      const aStart = receive(s, {
        requestId: 'i4-a', action: 'completed',
        params: { atUtc: T0, mass: { status: 'ok', netDeltaG: 5 }, accessMode: 'supervised', testHold: 'after-begin' },
      });
      const held = await waitSink(s.sink, (r) => r.type === 'held' && r.requestId === 'i4-a', { start: aStart });
      const stateHeld = s.writer.getQueueState();
      check('A active and held', () => assert.equal(stateHeld.active.held, true));
      check('A transaction open', () => assert.equal(stateHeld.active.txOpen, true));
      check('held exposes job id', () => assert.equal(typeof held.jobId, 'string'));

      const bStart = receive(s, {
        requestId: 'i4-b', action: 'completed',
        params: { atUtc: T0 + 1000, mass: { status: 'ok', netDeltaG: 6 }, accessMode: 'supervised' },
      });
      const cStart = receive(s, {
        requestId: 'i4-c', action: 'completed',
        params: { atUtc: T0 + 2000, mass: { status: 'ok', netDeltaG: 7 }, accessMode: 'supervised' },
      });
      const stateQueued = s.writer.getQueueState();
      check('B and C queued', () => assert.equal(stateQueued.queued.length, 2));
      check('queue FIFO B first', () => assert.equal(stateQueued.queued[0].requestId, 'i4-b'));

      const dRes = await request(s, {
        requestId: 'i4-d', action: 'completed',
        params: { atUtc: T0 + 3000, mass: { status: 'ok', netDeltaG: 8 }, accessMode: 'supervised' },
      });
      check('overflow result', () => assert.equal(dRes.code, 'QUEUE_FULL'));
      check('B not executed while A held', () => assert.equal(
        s.sink.records.slice(bStart).some((r) => r.type === 'result' && r.requestId === 'i4-b'), false));
      check('C not executed while A held', () => assert.equal(
        s.sink.records.slice(cStart).some((r) => r.type === 'result' && r.requestId === 'i4-c'), false));

      s.writer.receive({ action: 'release', params: { jobId: held.jobId } });
      const aRes = await resultFor(s, 'i4-a', aStart);
      const bRes = await resultFor(s, 'i4-b', bStart);
      const cRes = await resultFor(s, 'i4-c', cStart);
      check('A succeeds', () => assert.equal(aRes.ok, true));
      check('B succeeds', () => assert.equal(bRes.ok, true));
      check('C succeeds', () => assert.equal(cRes.ok, true));
      check('B result after A', () => assert.ok(s.sink.records.indexOf(bRes) > s.sink.records.indexOf(aRes)));
      check('C result after B', () => assert.ok(s.sink.records.indexOf(cRes) > s.sink.records.indexOf(bRes)));

      const aCommit = aRes.trace.find((t) => t.step === 'commit');
      const bFirst = bRes.trace[0];
      const cFirst = cRes.trace[0];
      check('B starts after A commit', () => assert.ok(bFirst.startedAt >= aCommit.endedAt));
      const bCommit = bRes.trace.find((t) => t.step === 'commit');
      check('C starts after B commit', () => assert.ok(cFirst.startedAt >= bCommit.endedAt));
      check('A trace has single begin/commit', () => assert.equal(
        aRes.trace.filter((t) => t.step === 'begin').length, 1));
      check('A trace has no B request step', () => assert.equal(
        aRes.trace.some((t) => t.requestId === 'i4-b'), false));

      const rowA = await getRow(s, 'i4-a');
      const rowB = await getRow(s, 'i4-b');
      const rowC = await getRow(s, 'i4-c');
      const rowD = await getRow(s, 'i4-d');
      check('A grams', () => assert.equal(rowA.dispensed_g, 5));
      check('B grams', () => assert.equal(rowB.dispensed_g, 6));
      check('C grams', () => assert.equal(rowC.dispensed_g, 7));
      check('B fallback accepted command', () => assert.equal(rowB.command_accepted_at_utc, T0 + 1000));
      check('B fallback accepted cycle', () => assert.equal(rowB.cycle_accepted_at_utc, T0 + 1000));
      check('C fallback accepted command', () => assert.equal(rowC.command_accepted_at_utc, T0 + 2000));
      check('C fallback accepted cycle', () => assert.equal(rowC.cycle_accepted_at_utc, T0 + 2000));
      check('B/C accepted sources fallback', () => {
        assert.equal(rowB.accepted_time_source, 'fallback_terminal');
        assert.equal(rowC.accepted_time_source, 'fallback_terminal');
      });
      check('overflow not persisted', () => assert.equal(rowD, null));
      limitation('Queue capacity 2 and whole-transaction ownership are harness policies, not features of node-red-node-sqlite or the reviewed production flow.');
    });
  });

  await group('I5', 'actual Catch, rollback and concurrent B', async () => {
    await withSession('i5', async (s) => {
      await seedAccepted(s, 'i5-a', T0);
      const aStart = receive(s, {
        requestId: 'i5-a', action: 'completed',
        params: {
          atUtc: T0 + 1000, mass: { status: 'ok', netDeltaG: 9 }, accessMode: 'supervised',
          testHold: 'after-begin', failAfter: 'after-command',
        },
      });
      const held = await waitSink(s.sink, (r) => r.type === 'held' && r.requestId === 'i5-a', { start: aStart });
      const bStart = receive(s, {
        requestId: 'i5-b', action: 'completed',
        params: { atUtc: T0 + 2000, mass: { status: 'ok', netDeltaG: 4 }, accessMode: 'supervised' },
      });
      s.writer.receive({ action: 'release', params: { jobId: held.jobId } });
      const aRes = await resultFor(s, 'i5-a', aStart);
      const bRes = await resultFor(s, 'i5-b', bStart);
      check('A fails', () => assert.equal(aRes.ok, false));
      check('A error code from SQLite', () => assert.equal(aRes.code, 'SQLITE_ERROR'));
      check('A failure includes fail step', () => assert.ok(aRes.trace.some((t) => t.step === 'fail')));
      check('A rollback in trace', () => assert.ok(aRes.trace.some((t) => t.step === 'rollback')));
      check('A no blind retry', () => assert.equal(aRes.attempts, 1));
      check('B succeeds after A rollback', () => assert.equal(bRes.ok, true));
      const rowA = await getRow(s, 'i5-a');
      const rowB = await getRow(s, 'i5-b');
      check('A command accepted', () => assert.equal(rowA.command_status, 'accepted'));
      check('A cycle accepted', () => assert.equal(rowA.cycle_status, 'accepted'));
      check('A no grams', () => assert.equal(rowA.dispensed_g, null));
      check('B completed independently', () => assert.equal(rowB.cycle_status, 'completed'));
      check('B grams independent', () => assert.equal(rowB.dispensed_g, 4));
      const aRollback = aRes.trace.find((t) => t.step === 'rollback');
      const bFirst = bRes.trace[0];
      check('B starts after A rollback', () => assert.ok(bFirst.startedAt >= aRollback.endedAt));

      const lockDb = new sqlite3.Database(s.dbFile);
      let lockHeld = false;
      try {
        await new Promise((resolve, reject) => lockDb.exec('BEGIN IMMEDIATE', (e) => (e ? reject(e) : resolve())));
        lockHeld = true;
        const busyLogStart = s.writer.resultLog.length;
        const busySinkStart = receive(s, { requestId: 'i5-busy', action: 'accepted', params: { atUtc: T0 + 6000 } });
        const retryEvent = await waitLog(s.writer, (r) => r.type === 'retry' && r.requestId === 'i5-busy',
          { start: busyLogStart, timeoutMs: 2000 });
        check('SQLITE_BUSY retry observed', () => assert.equal(retryEvent.code, 'SQLITE_BUSY'));

        const bStart = receive(s, {
          requestId: 'i5-busy-b', action: 'accepted', params: { atUtc: T0 + 7000 },
        });
        const queuedState = s.writer.getQueueState();
        check('B queued while A retries', () => assert.equal(
          queuedState.queued.some((j) => j.requestId === 'i5-busy-b'), true));
        await new Promise((resolve, reject) => lockDb.exec('ROLLBACK', (e) => (e ? reject(e) : resolve())));
        lockHeld = false;
        const busyRes = await resultFor(s, 'i5-busy', busySinkStart);
        const bRes = await resultFor(s, 'i5-busy-b', bStart);
        check('busy retry succeeds', () => assert.equal(busyRes.ok, true));
        check('busy attempts at least 2', () => assert.ok(busyRes.attempts >= 2));
        check('B proceeds after A retry succeeds', () => assert.equal(bRes.ok, true));
        const busyCommit = busyRes.trace.find((t) => t.step === 'commit');
        check('B starts after A retry commit', () => assert.ok(bRes.trace[0].startedAt >= busyCommit.endedAt));
        const busyRow = await getRow(s, 'i5-busy');
        const bRow = await getRow(s, 'i5-busy-b');
        check('busy retry persists accepted', () => assert.equal(busyRow.command_status, 'accepted'));
        check('B accepted after waiting', () => assert.equal(bRow.command_status, 'accepted'));
        check('one final result for A retry', () => assert.equal(
          s.writer.resultLog.filter((r) => r.type === 'result' && r.requestId === 'i5-busy').length, 1));

        await new Promise((resolve, reject) => lockDb.exec('BEGIN IMMEDIATE', (e) => (e ? reject(e) : resolve())));
        lockHeld = true;
        const exLogStart = s.writer.resultLog.length;
        const exSinkStart = receive(s, { requestId: 'i5-exhaust', action: 'accepted', params: { atUtc: T0 + 8000 } });
        const activeBeforeWaiter = await waitFor(() => {
          const state = s.writer.getQueueState();
          return state.active && state.active.requestId === 'i5-exhaust' ? state : null;
        }, 2000, 'A active before waiter');
        check('A active before waiter joins', () => assert.equal(
          activeBeforeWaiter.active.requestId, 'i5-exhaust'));

        const exWaiterStart = receive(s, {
          requestId: 'i5-exhaust-b', action: 'accepted', params: { atUtc: T0 + 8500 },
        });
        const queuedBeforeFinal = s.writer.getQueueState();
        check('B queued before A exhausts', () => assert.equal(
          queuedBeforeFinal.queued.some((j) => j.requestId === 'i5-exhaust-b'), true));

        const secondRetry = await waitLog(s.writer, (r) => r.type === 'retry'
          && r.requestId === 'i5-exhaust' && r.attempts === 2, { start: exLogStart, timeoutMs: 5000 });
        check('A second retry observed', () => assert.equal(secondRetry.attempts, 2));
        const queuedAtSecondRetry = s.writer.getQueueState();
        check('B queued while A retries final', () => assert.equal(
          queuedAtSecondRetry.queued.some((j) => j.requestId === 'i5-exhaust-b'), true));

        const exResult = await waitLog(s.writer, (r) => r.type === 'result' && r.requestId === 'i5-exhaust'
          && r.ok === false && r.attempts === 3, { start: exLogStart, timeoutMs: 6000 });
        check('exhausted retry result', () => assert.equal(exResult.code, 'SQLITE_BUSY'));
        check('exhausted attempts exactly 3', () => assert.equal(exResult.attempts, 3));
        check('exhausted no commit', () => assert.equal(
          exResult.trace.some((t) => t.step === 'commit'), false));
        const retryEvents = s.writer.resultLog.slice(exLogStart)
          .filter((r) => r.type === 'retry' && r.requestId === 'i5-exhaust');
        check('two retry events before exhaustion', () => assert.equal(retryEvents.length, 2));
        const exSettlement = exResult.trace[exResult.trace.length - 1];

        await new Promise((resolve, reject) => lockDb.exec('ROLLBACK', (e) => (e ? reject(e) : resolve())));
        lockHeld = false;
        const exhaustedRow = await getRow(s, 'i5-exhaust');
        check('exhausted request not committed', () => assert.equal(exhaustedRow, null));
        const exhaustedCounts = (await directQuery(s.dbFile,
          'SELECT (SELECT COUNT(*) FROM commands WHERE request_id=?) AS commands, '
          + '(SELECT COUNT(*) FROM cycles WHERE request_id=?) AS cycles',
          ['i5-exhaust', 'i5-exhaust']))[0];
        check('exhausted no command row', () => assert.equal(exhaustedCounts.commands, 0));
        check('exhausted no cycle row or grams', () => assert.equal(exhaustedCounts.cycles, 0));

        const exWaiterResult = await resultFor(s, 'i5-exhaust-b', exWaiterStart, 8000);
        const exWaiterRow = await getRow(s, 'i5-exhaust-b');
        check('B proceeds after A exhaustion', () => assert.equal(exWaiterResult.ok, true));
        check('B starts after A final failure settlement', () => assert.ok(
          exWaiterResult.trace[0].startedAt >= exSettlement.endedAt));
        check('B commits accepted', () => assert.ok(
          exWaiterResult.trace.some((t) => t.step === 'commit')));
        check('B accepted after waiting', () => assert.equal(exWaiterRow.command_status, 'accepted'));
        check('B cycle accepted after waiting', () => assert.equal(exWaiterRow.cycle_status, 'accepted'));
        check('B has no grams', () => assert.equal(exWaiterRow.dispensed_g, null));
        check('B has exactly one final result', () => assert.equal(
          s.writer.resultLog.filter((r) => r.type === 'result' && r.requestId === 'i5-exhaust-b').length, 1));
        const waiterCounts = (await directQuery(s.dbFile,
          'SELECT (SELECT COUNT(*) FROM commands WHERE request_id=?) AS commands, '
          + '(SELECT COUNT(*) FROM cycles WHERE request_id=?) AS cycles',
          ['i5-exhaust-b', 'i5-exhaust-b']))[0];
        check('B not duplicated or resent', () => {
          assert.equal(waiterCounts.commands, 1);
          assert.equal(waiterCounts.cycles, 1);
        });
        check('exhausted request settles exactly once', () => assert.equal(
          s.writer.resultLog.filter((r) => r.type === 'result' && r.requestId === 'i5-exhaust').length, 1));

        const afterStart = receive(s, { requestId: 'i5-after', action: 'accepted', params: { atUtc: T0 + 9000 } });
        const afterRes = await resultFor(s, 'i5-after', afterStart);
        const afterRow = await getRow(s, 'i5-after');
        check('next request after exhaustion succeeds', () => assert.equal(afterRes.ok, true));
        check('next request after exhaustion persists', () => assert.equal(afterRow.command_status, 'accepted'));
      } finally {
        if (lockHeld) {
          try { lockDb.exec('ROLLBACK'); } catch { /* instrument lock cleanup */ }
        }
        lockDb.close();
      }
      limitation('A read-only failure on the same connection was not reproducible; the forced failure is a real SQLite error via the actual Catch path. The retry path was exercised only for a real SQLITE_BUSY lock; constraint/validation errors are not retried.');
    });
  });


  await group('I6', 'duplicate, conflict, late and pending fallback', async () => {
    await withSession('i6', async (s) => {
      await seedAccepted(s, 'i6-acc', T0);
      const dupAccepted = await request(s, {
        requestId: 'i6-acc', action: 'accepted', params: { atUtc: T0 + 5000 },
      });
      const accRow = await getRow(s, 'i6-acc');
      check('duplicate accepted succeeds', () => assert.equal(dupAccepted.ok, true));
      check('duplicate accepted keeps command time', () => assert.equal(accRow.command_accepted_at_utc, T0));
      check('duplicate accepted keeps cycle time', () => assert.equal(accRow.cycle_accepted_at_utc, T0));

      await seedCompleted(s, 'i6-dup', T0, 24.7);
      const dup = await request(s, {
        requestId: 'i6-dup', action: 'completed',
        params: completedParams(T0 + 1000, 99),
      });
      let row = await getRow(s, 'i6-dup');
      check('duplicate completed conflict', () => assert.equal(dup.code, 'TERMINAL_CONFLICT'));
      check('duplicate completed grams unchanged', () => assert.equal(row.dispensed_g, 24.7));
      const rejected = await request(s, {
        requestId: 'i6-dup', action: 'rejected', params: { atUtc: T0 + 2000, reason: 'late reject' },
      });
      row = await getRow(s, 'i6-dup');
      check('conflicting rejected conflict', () => assert.equal(rejected.code, 'TERMINAL_CONFLICT'));
      check('conflicting rejected leaves completed', () => assert.equal(row.command_status, 'completed'));

      await seedAccepted(s, 'i6-late', T0 + HOUR);
      await request(s, { requestId: 'i6-late', action: 'timeout', params: { atUtc: T0 + HOUR + 1000 } });
      row = await getRow(s, 'i6-late');
      check('timeout event NULL', () => assert.equal(row.event_at_utc, null));
      check('timeout quality unknown', () => assert.equal(row.event_time_quality, 'unknown_outcome'));
      check('timeout no grams', () => assert.equal(row.dispensed_g, null));
      check('timeout command accepted preserved', () => assert.equal(row.command_accepted_at_utc, T0 + HOUR));
      check('timeout cycle accepted preserved', () => assert.equal(row.cycle_accepted_at_utc, T0 + HOUR));
      await request(s, {
        requestId: 'i6-late', action: 'completed',
        params: completedParams(T0 + HOUR + 2000, 6),
      });
      row = await getRow(s, 'i6-late');
      check('late completed status', () => assert.equal(row.cycle_status, 'completed_after_timeout'));
      check('late completed grams', () => assert.equal(row.dispensed_g, 6));
      check('late quality approximate', () => assert.equal(row.event_time_quality, 'receipt_late_approx'));
      check('late flag', () => assert.equal(row.late_ack, 1));
      check('late command accepted preserved', () => assert.equal(row.command_accepted_at_utc, T0 + HOUR));
      check('late cycle accepted preserved', () => assert.equal(row.cycle_accepted_at_utc, T0 + HOUR));

      await seedAccepted(s, 'i6-resolve', T0 + 2 * HOUR);
      await request(s, { requestId: 'i6-resolve', action: 'timeout', params: { atUtc: T0 + 2 * HOUR + 1000 } });
      await request(s, { requestId: 'i6-resolve', action: 'resolve', params: { atUtc: T0 + 2 * HOUR + 2000 } });
      row = await getRow(s, 'i6-resolve');
      check('resolve no event', () => assert.equal(row.event_at_utc, null));
      check('resolve no grams', () => assert.equal(row.dispensed_g, null));
      check('resolve status', () => assert.equal(row.command_status, 'resolved_unknown'));
      check('resolve command accepted preserved', () => assert.equal(row.command_accepted_at_utc, T0 + 2 * HOUR));
      check('resolve cycle accepted preserved', () => assert.equal(row.cycle_accepted_at_utc, T0 + 2 * HOUR));
      await request(s, {
        requestId: 'i6-resolve', action: 'completed',
        params: completedParams(T0 + 2 * HOUR + 3000, 7),
      });
      row = await getRow(s, 'i6-resolve');
      check('resolve late completed status', () => assert.equal(row.cycle_status, 'completed_after_timeout'));
      check('resolve late grams', () => assert.equal(row.dispensed_g, 7));

      await request(s, { requestId: 'i6-pending', action: 'pending', params: { atUtc: T0 + 3 * HOUR } });
      await request(s, {
        requestId: 'i6-pending', action: 'completed',
        params: completedParams(T0 + 3 * HOUR + 1000, 3),
      });
      row = await getRow(s, 'i6-pending');
      check('pending fallback status', () => assert.equal(row.cycle_status, 'completed'));
      check('pending fallback provenance', () => assert.equal(row.accepted_time_source, 'fallback_terminal'));
      check('pending fallback grams', () => assert.equal(row.dispensed_g, 3));
      check('pending fallback command accepted at terminal', () => assert.equal(row.command_accepted_at_utc, T0 + 3 * HOUR + 1000));
      check('pending fallback cycle accepted at terminal', () => assert.equal(row.cycle_accepted_at_utc, T0 + 3 * HOUR + 1000));
      limitation('Duplicate/conflict/late rules are integration fixtures; they do not prove MQTT duplicate delivery or user-runtime behavior.');
    });
  });

  await group('I7', 'message cloning/context isolation and retained telemetry', async () => {
    await withSession('i7', async (s) => {
      const aMsg = {
        requestId: 'i7-a', action: 'completed',
        params: { atUtc: T0, mass: { status: 'ok', netDeltaG: 5 }, accessMode: 'supervised', testHold: 'after-begin' },
      };
      const aStart = receive(s, aMsg);
      const held = await waitSink(s.sink, (r) => r.type === 'held' && r.requestId === 'i7-a', { start: aStart });
      const bMsg = {
        requestId: 'i7-b', action: 'completed',
        params: { atUtc: T0 + 1000, mass: { status: 'ok', netDeltaG: 7 }, accessMode: 'supervised' },
      };
      const bStart = receive(s, bMsg);
      s.writer.receive({ action: 'release', params: { jobId: held.jobId } });
      const aRes = await resultFor(s, 'i7-a', aStart);
      const bRes = await resultFor(s, 'i7-b', bStart);
      check('A result success', () => assert.equal(aRes.ok, true));
      check('B result success', () => assert.equal(bRes.ok, true));
      check('A input object not mutated', () => assert.equal(aMsg.params.mass.netDeltaG, 5));
      check('B input object not mutated', () => assert.equal(bMsg.params.mass.netDeltaG, 7));
      const rowA = await getRow(s, 'i7-a');
      const rowB = await getRow(s, 'i7-b');
      check('A stored grams', () => assert.equal(rowA.dispensed_g, 5));
      check('B stored grams', () => assert.equal(rowB.dispensed_g, 7));
      check('A/B separate job ids', () => assert.notEqual(aRes.jobId, bRes.jobId));

      const before = (await query(s, { query: 'counts' }))[0];
      const tel = await request(s, {
        requestId: 'i7-telemetry', action: 'telemetry',
        params: { retain: true, levelPct: 62.5, state: 'IDLE' },
      });
      const after = (await query(s, { query: 'counts' }))[0];
      check('retained telemetry result', () => assert.equal(tel.result.fresh, false));
      check('retained last known', () => assert.equal(tel.result.lastKnown, true));
      check('retained not device evidence', () => assert.equal(tel.result.deviceEvidence, false));
      check('retained no commands', () => assert.equal(after.commands, before.commands));
      check('retained no cycles', () => assert.equal(after.cycles, before.cycles));
      limitation('ACKs/results are synthetic flow fixtures; no MQTT or device evidence. Retained telemetry is presentation metadata only.');
    });
  });

  await group('I8', 'managed shutdown, close and reload', async () => {
    const s = await startSession('i8');
    try {
      await seedCompleted(s, 'i8-done', T0 + 1000, 9);
      const doneBefore = await getRow(s, 'i8-done');
      check('committed before shutdown status', () => assert.equal(doneBefore.cycle_status, 'completed'));
      check('committed before shutdown grams', () => assert.equal(doneBefore.dispensed_g, 9));
      check('committed before shutdown accepted', () => assert.equal(doneBefore.cycle_accepted_at_utc, T0));
      check('committed before shutdown event', () => assert.equal(doneBefore.event_at_utc, T0 + 1000));

      await seedAccepted(s, 'i8-a', T0 - 1000);
      const aLogStart = s.writer.resultLog.length;
      const aStart = receive(s, {
        requestId: 'i8-a', action: 'completed',
        params: { atUtc: T0, mass: { status: 'ok', netDeltaG: 5 }, accessMode: 'supervised', testHold: 'after-command' },
      });
      const held = await waitSink(s.sink, (r) => r.type === 'held' && r.requestId === 'i8-a', { start: aStart });
      const bLogStart = s.writer.resultLog.length;
      const bStart = receive(s, {
        requestId: 'i8-b', action: 'completed',
        params: { atUtc: T0 + 1000, mass: { status: 'ok', netDeltaG: 6 }, accessMode: 'supervised' },
      });
      const state = s.writer.getQueueState();
      check('A held at shutdown setup', () => assert.equal(state.active.held, true));
      check('B queued at shutdown setup', () => assert.equal(state.queued.length, 1));

      const cLogStart = s.writer.resultLog.length;
      const cStart = receive(s, {
        requestId: 'i8-c', action: 'accepted', params: { atUtc: T0 + 2000 },
      });
      const unloadPromise = s.unload();
      s.writer.receive({ requestId: 'i8-during', action: 'accepted', params: { atUtc: T0 + 3000 } });
      await unloadPromise;

      const shutdownA = await waitLog(s.writer, (r) => r.type === 'result' && r.requestId === 'i8-a'
        && (r.code === 'SHUTDOWN' || r.code === 'STEP_TIMEOUT'), { start: aLogStart, timeoutMs: 3000 });
      const shutdownB = await waitLog(s.writer, (r) => r.type === 'result' && r.requestId === 'i8-b' && r.code === 'SHUTDOWN', { start: bLogStart, timeoutMs: 2500 });
      check('A shutdown/cancel result', () => assert.ok(['SHUTDOWN', 'STEP_TIMEOUT'].includes(shutdownA.code)));
      check('B shutdown result', () => assert.equal(shutdownB.code, 'SHUTDOWN'));
      if (shutdownA.code === 'STEP_TIMEOUT') {
        limitation('Runtime shutdown ordering closed the SQL nodes before the writer-issued ROLLBACK could return; the writer result is STEP_TIMEOUT and the DB close is the rollback mechanism. No partial rows were observed.');
      }
      const during = await waitLog(s.writer, (r) => r.type === 'result' && r.requestId === 'i8-during', { start: cLogStart, timeoutMs: 1000 }).catch(() => null);
      if (during) check('during-shutdown input rejected', () => assert.equal(during.code, 'SHUTDOWN'));
      if (!during) limitation('Input submitted while unload was starting did not produce an observable result before stop.');
      const aRow = (await directQuery(s.dbFile, 'SELECT c.status AS command_status, cy.status AS cycle_status, cy.dispensed_g FROM commands c LEFT JOIN cycles cy ON cy.request_id=c.request_id WHERE c.request_id=?', ['i8-a']))[0];
      check('A command rolled back to accepted', () => assert.equal(aRow.command_status, 'accepted'));
      check('A cycle rolled back to accepted', () => assert.equal(aRow.cycle_status, 'accepted'));
      check('A no partial grams', () => assert.equal(aRow.dispensed_g, null));
      const doneAfterDb = await directQuery(s.dbFile, 'SELECT c.status AS command_status, c.accepted_at_utc AS command_accepted_at_utc, '
        + 'cy.status AS cycle_status, cy.accepted_at_utc AS cycle_accepted_at_utc, '
        + 'cy.dispensed_g, cy.event_at_utc, cy.event_time_quality, cy.accepted_time_source '
        + 'FROM commands c LEFT JOIN cycles cy ON cy.request_id=c.request_id WHERE c.request_id=?', ['i8-done']);
      check('committed row exactly once', () => assert.equal(doneAfterDb.length, 1));
      check('committed completed after shutdown', () => assert.equal(doneAfterDb[0].cycle_status, 'completed'));
      check('committed grams after shutdown', () => assert.equal(doneAfterDb[0].dispensed_g, 9));
      check('committed command accepted after shutdown', () => assert.equal(doneAfterDb[0].command_accepted_at_utc, T0));
      check('committed cycle accepted after shutdown', () => assert.equal(doneAfterDb[0].cycle_accepted_at_utc, T0));
      check('committed event after shutdown', () => assert.equal(doneAfterDb[0].event_at_utc, T0 + 1000));
      check('committed quality after shutdown', () => assert.equal(doneAfterDb[0].event_time_quality, 'receipt_exact'));
      const counts = (await directQuery(s.dbFile, 'SELECT (SELECT COUNT(*) FROM commands) AS commands, (SELECT COUNT(*) FROM cycles) AS cycles'))[0];
      check('only committed and accepted A remain', () => assert.equal(counts.commands, 2));
      check('only committed and accepted cycles remain', () => assert.equal(counts.cycles, 2));
      const bRow = await directQuery(s.dbFile, 'SELECT COUNT(*) AS n FROM commands WHERE request_id=?', ['i8-b']);
      check('B never persisted', () => assert.equal(bRow[0].n, 0));
      const duringRows = await directQuery(s.dbFile, 'SELECT COUNT(*) AS n FROM commands WHERE request_id = ?', ['i8-during']);
      check('during-shutdown request not persisted', () => assert.equal(duringRows[0].n, 0));
      check('DB closed after unload', () => assert.equal(!s.dbNode.db || s.dbNode.db.open !== true, true));

      await s.load();
      const afterReload = await getRow(s, 'i8-a');
      check('reload keeps accepted A', () => assert.equal(afterReload.command_status, 'accepted'));
      check('reload keeps accepted cycle', () => assert.equal(afterReload.cycle_status, 'accepted'));
      const doneAfter = await getRow(s, 'i8-done');
      check('reload keeps committed completed', () => assert.equal(doneAfter.cycle_status, 'completed'));
      check('reload keeps committed grams', () => assert.equal(doneAfter.dispensed_g, 9));
      check('reload keeps committed accepted times', () => {
        assert.equal(doneAfter.command_accepted_at_utc, T0);
        assert.equal(doneAfter.cycle_accepted_at_utc, T0);
      });
      check('reload keeps committed event', () => assert.equal(doneAfter.event_at_utc, T0 + 1000));
      const reloadCounts = (await query(s, { query: 'counts' }))[0];
      check('reload counts committed and accepted only', () => {
        assert.equal(reloadCounts.commands, 2);
        assert.equal(reloadCounts.cycles, 2);
      });
      await seedAccepted(s, 'i8-reload', T0 + 4000);
      const reloadDone = await request(s, {
        requestId: 'i8-reload', action: 'completed',
        params: completedParams(T0 + 5000, 2),
      });
      check('reload accepts next valid request', () => assert.equal(reloadDone.ok, true));
      const reloadRow = await getRow(s, 'i8-reload');
      check('reload persisted', () => assert.equal(reloadRow.dispensed_g, 2));
      await s.stop();
      check('server stopped', () => assert.equal(s.server.listening, false));
      check('server address cleared', () => assert.equal(s.server.address(), null));
      limitation('Module close calls done() before the underlying DB close; this suite waits by polling db.open, not by trusting the callback. Runtime shutdown-only guarantees are limited to this path.');
    } finally {
      await s.stop();
    }
  });

  await group('I9', 'hour/day/range and UNKNOWN queries', async () => {
    await withSession('i9', async (s) => {
      await seedCompleted(s, 'i9-r1', DAY24_START + HOUR, 10);
      await seedCompleted(s, 'i9-r2', DAY24_START + 2 * HOUR, 20);
      await seedCompleted(s, 'i9-r3', DAY24_START + 3 * HOUR, 10, 'unattended');
      await seedAccepted(s, 'i9-r4', DAY24_START + 4 * HOUR);
      await request(s, { requestId: 'i9-r4', action: 'timeout', params: { atUtc: DAY24_START + 4 * HOUR + 1000 } });
      await seedAccepted(s, 'i9-r5', DAY24_START + 5 * HOUR);
      await request(s, { requestId: 'i9-r5', action: 'timeout', params: { atUtc: DAY24_START + 5 * HOUR + 1000 } });
      await request(s, {
        requestId: 'i9-r5', action: 'completed',
        params: completedParams(DAY24_START + 5 * HOUR + 2000, 5),
      });
      await seedCompleted(s, 'i9-r6', DAY24_START - 1, 3);
      await seedCompleted(s, 'i9-r7', DAY24_START, 2);
      await seedCompleted(s, 'i9-r8', DAY24_END, 3);

      const daily = await query(s, { query: 'daily', startUtc: DAY24_START, endUtc: DAY24_END });
      check('day24 one bucket', () => assert.equal(daily.length, 1));
      check('day24 completed 5', () => assert.equal(daily[0].completed, 5));
      check('day24 measured 4', () => assert.equal(daily[0].measured, 4));
      check('day24 missing 1', () => assert.equal(daily[0].missing, 1));
      check('day24 unverified 1', () => assert.equal(daily[0].unverified, 1));
      check('day24 approx 1', () => assert.equal(daily[0].approx_time, 1));
      check('day24 grams 37', () => assert.equal(daily[0].grams_sum, 37));

      const day23 = await query(s, { query: 'daily', startUtc: DAY23_START, endUtc: DAY24_START });
      check('day23 one row', () => assert.equal(day23[0].completed, 1));
      check('day23 grams 3', () => assert.equal(day23[0].grams_sum, 3));
      const day25 = await query(s, { query: 'daily', startUtc: DAY24_END, endUtc: DAY24_END + 24 * HOUR });
      check('day25 exact boundary included', () => assert.equal(day25[0].completed, 1));
      check('day25 grams 3', () => assert.equal(day25[0].grams_sum, 3));

      const hour1 = await query(s, { query: 'hourly', startUtc: DAY24_START + HOUR, endUtc: DAY24_START + 2 * HOUR });
      check('hour r1 completed 1', () => assert.equal(hour1[0].completed, 1));
      check('hour r1 grams 10', () => assert.equal(hour1[0].grams_sum, 10));
      const hour5 = await query(s, { query: 'hourly', startUtc: DAY24_START + 5 * HOUR, endUtc: DAY24_START + 6 * HOUR });
      check('late ACK excluded from hour', () => assert.equal(hour5.length, 0));

      const m3Range = await query(s, { query: 'range', startUtc: DAY24_START + 2.5 * HOUR, endUtc: DAY24_START + 3.5 * HOUR });
      check('M3 range completed 1', () => assert.equal(m3Range[0].completed, 1));
      check('M3 range measured 0', () => assert.equal(m3Range[0].measured, 0));
      check('M3 range missing 1', () => assert.equal(m3Range[0].missing, 1));
      check('M3 range unverified 1', () => assert.equal(m3Range[0].unverified, 1));
      check('all-NULL SUM is NULL', () => assert.equal(m3Range[0].grams_sum, null));

      const unknown = await query(s, { query: 'unknown', startUtc: DAY24_START, endUtc: DAY24_END });
      check('UNKNOWN separate timeout 1', () => assert.equal(unknown.find((r) => r.status === 'timeout').n, 1));
      await request(s, { requestId: 'i9-r4', action: 'resolve', params: { atUtc: DAY24_START + 4 * HOUR + 2000 } });
      const unknownAfter = await query(s, { query: 'unknown', startUtc: DAY24_START, endUtc: DAY24_END });
      check('UNKNOWN resolved counted', () => assert.equal(unknownAfter.find((r) => r.status === 'resolved_unknown').n, 1));
      const rowR5 = await getRow(s, 'i9-r5');
      check('late timestamp approximate', () => assert.equal(rowR5.event_time_quality, 'receipt_late_approx'));
      limitation('Late-ACK hour exclusion is the provisional test policy, not a user-selected display rule. Query results are isolated SQLite projections, not UI.');
    });
  });

  await group('I10', 'history failure branch and recovery', async () => {
    await withSession('i10', async (s) => {
      await seedAccepted(s, 'i10-a', T0);
      const fail = await request(s, {
        requestId: 'i10-a', action: 'completed',
        params: {
          atUtc: T0 + 1000, mass: { status: 'ok', netDeltaG: 9 }, accessMode: 'supervised',
          failAfter: 'after-command',
        },
      });
      const rowA = await getRow(s, 'i10-a');
      check('history failure result', () => assert.equal(fail.ok, false));
      check('history failure code', () => assert.equal(fail.code, 'SQLITE_ERROR'));
      check('failure no false completion', () => assert.equal(rowA.command_status, 'accepted'));
      check('failure no grams', () => assert.equal(rowA.dispensed_g, null));
      check('failure trace visible', () => assert.ok(fail.trace.some((t) => t.step === 'fail')));
      const b = await request(s, {
        requestId: 'i10-b', action: 'completed',
        params: completedParams(T0 + 2000, 4),
      });
      const rowB = await getRow(s, 'i10-b');
      check('next valid request succeeds', () => assert.equal(b.ok, true));
      check('next valid request persisted', () => assert.equal(rowB.dispensed_g, 4));
      const countA = (await query(s, { query: 'counts' }))[0];
      check('no command resend/duplicate', () => assert.equal(countA.commands, 2));
      limitation('The failure branch proves the test-flow result path, not Node-RED Catch UI, MQTT or device recovery.');
    });
  });

} catch (error) {
  process.stderr.write(`SUITE ERROR: ${error.message}\n`);
} finally {
  clearTimeout(watchdog);
}

const provenancePath = path.join(SLICE, 'provenance.json');
const provenance = fs.existsSync(provenancePath) ? JSON.parse(fs.readFileSync(provenancePath, 'utf8')) : null;
const record = {
  suite: 'S3B.2 isolated Node-RED runtime integration',
  command: process.argv.join(' '),
  started_at_utc: suiteStartedAt,
  run_finished_at_utc: new Date().toISOString(),
  groups: groups.map((g) => ({
    id: g.id, title: g.title, status: g.status, assertions: g.checks.length,
    failed: g.failed, limitations: g.limitations, checks: g.checks,
  })),
  totals: {
    groups: groups.length,
    passed: groups.filter((g) => g.status === 'pass').length,
    failed: groups.filter((g) => g.status === 'fail').length,
    assertions,
    assertions_failed: failedAssertions,
  },
  limitations,
  environment: {
    node: process.version,
    node_red: nodeRedPkg.version,
    helper: helperPkg.version,
    module: modulePkg.version,
    sqlite3: sqlite3Pkg.version,
    module_source_sha256: provenance ? provenance.module.source_sha256 : null,
    native_binding_sha256: provenance ? provenance.sqlite3.native_binding_sha256 : null,
    sqlite_version: provenance ? provenance.sqlite3.embedded_sqlite_version : null,
    platform: process.platform,
    arch: process.arch,
    napi: process.versions.napi,
  },
  runtime: {
    kind: 'actual Node-RED runtime through node-red-node-test-helper',
    embedded_red_module: typeof helper._RED?.version === 'function',
    helper_address: '127.0.0.1',
    port_audit: portAudit,
    user_runtime_imported: false,
  },
  provenance,
  cleanup: {
    temp_dirs_left: tempRoots.size,
    db_files_in_slice: fs.readdirSync(SLICE).filter((f) => /\.sqlite/.test(f)),
  },
};
const outIndex = process.argv.indexOf('--out');
const outPath = outIndex >= 0 ? process.argv[outIndex + 1] : null;
if (outPath) fs.writeFileSync(path.resolve(outPath), `${JSON.stringify(record, null, 2)}\n`);
if (!outPath) process.stdout.write(`${JSON.stringify(record, null, 2)}\n`);
if (record.totals.failed > 0 || record.totals.assertions_failed > 0) process.exitCode = 1;
