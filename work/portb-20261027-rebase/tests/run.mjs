import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { migrate } from '../history/migrate.mjs';

const HERE = path.dirname(new URL(import.meta.url).pathname);
const SLICE = path.resolve(HERE, '..');
let assertions = 0;
function check(name, fn) {
  assertions += 1;
  fn();
  console.log(`PASS ${name}`);
}
function sha256(file) {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}
function rangeSql() {
  const text = fs.readFileSync(path.join(SLICE, 'history', 'queries.sql'), 'utf8');
  return text.split('-- name: range-rows')[1].replace(/^\s*--.*$/gm, '').trim();
}
function plain(rows) { return rows.map((r) => ({ ...r })); }

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'mypet-portb-test-'));
const dbPath = path.join(root, 'history.sqlite');
const db = new DatabaseSync(dbPath);
try {
  db.exec(fs.readFileSync(path.join(SLICE, 'history', 'schema-before.sql'), 'utf8'));
  check('pre-migration commands has no source', () => {
    const cols = db.prepare('PRAGMA table_info(commands)').all().map((r) => r.name);
    assert.equal(cols.includes('source'), false);
  });
  // A legacy row inserted before migration must survive and fall back to unknown.
  db.prepare("INSERT INTO commands (request_id,status,reason,accepted_at_utc,ended_at_utc,created_at_utc) VALUES (?,?,?,?,?,?)")
    .run('legacy-before', 'completed', null, 1793078000000, 1793078000500, 1793078000000);
  db.prepare('INSERT INTO cycles (request_id,status,accepted_at_utc,dispensed_g,mass_status,event_at_utc,event_time_quality,late_ack,accepted_time_source) VALUES (?,?,?,?,?,?,?,?,?)')
    .run('legacy-before', 'completed', 1793078000000, null, 'not_reported', 1793078000500, 'receipt_exact', 0, 'receipt');
  const first = migrate(db);
  const second = migrate(db);
  check('first migration applied', () => assert.equal(first.changed, true));
  check('second migration is idempotent', () => assert.equal(second.changed, false));
  check('migration adds source column', () => {
    const cols = db.prepare('PRAGMA table_info(commands)').all().map((r) => r.name);
    assert.ok(cols.includes('source'));
  });
  check('migration preserves legacy row', () => {
    const row = db.prepare("SELECT request_id, source FROM commands WHERE request_id='legacy-before'").get();
    assert.equal(row.request_id, 'legacy-before');
    assert.equal(row.source, null);
  });

  const start = 1793078000000;
  const end = 1793078010000;
  function add(requestId, source, status, eventAt, grams = null, mass = 'not_reported') {
    db.prepare('INSERT INTO commands (request_id,status,reason,accepted_at_utc,ended_at_utc,created_at_utc,source) VALUES (?,?,?,?,?,?,?)')
      .run(requestId, status, null, eventAt - 500, eventAt, eventAt - 500, source);
    db.prepare('INSERT INTO cycles (request_id,status,accepted_at_utc,dispensed_g,mass_status,event_at_utc,event_time_quality,late_ack,accepted_time_source) VALUES (?,?,?,?,?,?,?,?,?)')
      .run(requestId, status, eventAt - 500, grams, mass, eventAt, 'receipt_exact', 0, 'receipt');
  }
  add('start-boundary', 'schedule', 'completed', start);
  add('manual-1', 'manual', 'completed', start + 1000);
  add('schedule-1', 'schedule', 'completed', start + 2000);
  add('empty-source', '', 'completed', start + 3000);
  add('bogus-source', 'bogus', 'rejected', start + 3500);
  add('end-boundary', 'manual', 'completed', end);
  add('before-start', 'schedule', 'completed', start - 1);
  add('null-event', 'manual', 'completed', start + 500);
  db.prepare("UPDATE cycles SET event_at_utc=NULL WHERE request_id='null-event'").run();

  const rows = plain(db.prepare(rangeSql()).all({ $start: start, $end: end }));
  check('range-rows returns 6 rows inside half-open range', () => assert.equal(rows.length, 6));
  check('range-rows includes start boundary', () => assert.ok(rows.some((r) => r.request_id === 'start-boundary')));
  check('range-rows excludes end boundary', () => assert.equal(rows.some((r) => r.request_id === 'end-boundary'), false));
  check('range-rows excludes before start', () => assert.equal(rows.some((r) => r.request_id === 'before-start'), false));
  check('range-rows excludes NULL event', () => assert.equal(rows.some((r) => r.request_id === 'null-event'), false));
  check('range-rows includes legacy before migration', () => assert.ok(rows.some((r) => r.request_id === 'legacy-before')));
  check('range-rows is one row per cycle, not aggregate', () => {
    assert.deepEqual(rows.map((r) => r.request_id), ['bogus-source', 'empty-source', 'schedule-1', 'manual-1', 'legacy-before', 'start-boundary']);
  });
  check('source manual preserved', () => assert.equal(rows.find((r) => r.request_id === 'manual-1').source, 'manual'));
  check('source schedule preserved', () => assert.equal(rows.find((r) => r.request_id === 'schedule-1').source, 'schedule'));
  check('empty source falls back unknown', () => assert.equal(rows.find((r) => r.request_id === 'empty-source').source, 'unknown'));
  check('invalid source falls back unknown', () => assert.equal(rows.find((r) => r.request_id === 'bogus-source').source, 'unknown'));
  check('legacy NULL source falls back unknown', () => assert.equal(rows.find((r) => r.request_id === 'legacy-before').source, 'unknown'));
  check('NULL grams stays NULL, not zero', () => {
    for (const row of rows) assert.equal(row.dispensed_g, null);
  });
  check('rejected cycle returned with status', () => {
    const rejected = rows.find((r) => r.request_id === 'bogus-source');
    assert.equal(rejected.cycle_status, 'rejected');
    assert.equal(rejected.command_status, 'rejected');
  });
  check('range-rows order newest first', () => {
    const times = rows.map((r) => r.event_at_utc);
    assert.deepEqual(times, [...times].sort((a, b) => b - a));
  });

  const flow = JSON.parse(fs.readFileSync(path.join(SLICE, 'flow', 'portb-flow.json'), 'utf8'));
  const router = flow.find((n) => n.id === 'hist-router');
  const queryNode = flow.find((n) => n.id === 'hist-sql-range-rows');
  const insertNode = flow.find((n) => n.id === 'hist-sql-insert-command');
  const builder = flow.find((n) => n.id === 'fn-build-cmd');
  const writer = fs.readFileSync(path.join(SLICE, 'history', 'history-writer.cjs'), 'utf8');
  check('candidate flow copied 132 nodes and adds SQL + ledger', () => assert.equal(flow.length, 134));
  check('candidate flow source hash is ce146205', () => assert.equal(
    sha256(path.join(SLICE, 'flow', 'source-flow.json')),
    'ce1462055f90cc34f7bd44fb35eec45cc00c04022a7c5addda4c90d748555421'));
  check('router carries range-rows', () => assert.ok(router.order.includes('range-rows')));
  check('router outputs matches 24 wires', () => assert.equal(router.outputs, router.wires.length));
  check('range-rows SQL has source fallback', () => assert.ok(queryNode.sql.includes("ELSE 'unknown'")));
  check('ledger card and 7th result output are wired', () => {
    const r = flow.find((n) => n.id === 'fn-hist-ui-result');
    const l = flow.find((n) => n.id === 'ui-hist-ledger');
    assert.equal(r.outputs, 7);
    assert.ok(r.wires[6].includes('ui-hist-ledger'));
    assert.ok(l && l.order === 6 && l.height === 5);
  });
  check('insert-command SQL binds source', () => assert.ok(insertNode.sql.includes('$source')));
  check('build-cmd emits source in pending history', () => assert.ok(builder.func.includes('source: src')));
  check('writer accepts pending source', () => assert.ok(writer.includes("pending: ['atUtc', 'source']")));
  check('writer requires source bind', () => assert.ok(writer.includes("$source")));

  console.log(JSON.stringify({ status: 'PASS', assertions, checks: assertions }));
} finally {
  try { db.close(); } catch {}
  fs.rmSync(root, { recursive: true, force: true });
  assert.equal(fs.existsSync(root), false);
}
