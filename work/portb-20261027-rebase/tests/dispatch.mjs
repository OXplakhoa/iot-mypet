import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { EventEmitter } from 'node:events';
import { createRequire } from 'node:module';
import { DatabaseSync } from 'node:sqlite';
import { migrate } from '../history/migrate.mjs';

const HERE = path.dirname(new URL(import.meta.url).pathname);
const SLICE = path.resolve(HERE, '..');
const require = createRequire(import.meta.url);
const writerModule = require('../history/history-writer.cjs');
const routerModule = require('../history/sql-router.cjs');
let checks = 0;
function check(name, fn) { checks += 1; fn(); console.log(`PASS ${name}`); }
function sha256(file) { return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'); }
function sql() {
  return fs.readFileSync(path.join(SLICE, 'history', 'queries.sql'), 'utf8')
    .split('-- name: range-rows')[1].replace(/^\s*--.*$/gm, '').trim();
}

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'mypet-portb-dispatch-'));
const db = new DatabaseSync(path.join(root, 'history.sqlite'));
try {
  db.exec(fs.readFileSync(path.join(SLICE, 'history', 'schema-before.sql'), 'utf8'));
  migrate(db);
  const start = 1793078000000, end = 1793078010000;
  function add(id, source, eventAt, status = 'completed') {
    db.prepare('INSERT INTO commands (request_id,status,reason,accepted_at_utc,ended_at_utc,created_at_utc,source) VALUES (?,?,?,?,?,?,?)')
      .run(id, status, null, eventAt - 10, eventAt, eventAt - 10, source);
    db.prepare('INSERT INTO cycles (request_id,status,accepted_at_utc,dispensed_g,mass_status,event_at_utc,event_time_quality,late_ack,accepted_time_source) VALUES (?,?,?,?,?,?,?,?,?)')
      .run(id, status, eventAt - 10, null, 'not_reported', eventAt, 'receipt_exact', 0, 'receipt');
  }
  add('dispatch-manual', 'manual', start + 1000);
  add('dispatch-unknown', null, start + 2000);
  add('dispatch-schedule', 'schedule', start + 3000);

  const flow = JSON.parse(fs.readFileSync(path.join(SLICE, 'flow', 'portb-flow.json'), 'utf8'));
  const routerConfig = flow.find((n) => n.id === 'hist-router');
  check('candidate flow router outputs 24', () => assert.equal(routerConfig.outputs, 24));
  check('candidate flow router has 24 wires', () => assert.equal(routerConfig.wires.length, 24));
  check('range-rows is output index 23', () => assert.equal(routerConfig.order.indexOf('range-rows'), 23));

  const types = {};
  const RED = { nodes: {
    createNode(node) {
      const e = new EventEmitter();
      node.on = e.on.bind(e);
      node.emit = e.emit.bind(e);
      node.send = () => {};
      node.status = () => {};
      node.error = () => {};
      node.log = () => {};
    },
    registerType(type, ctor) { types[type] = ctor; },
  }};
  writerModule(RED);
  routerModule(RED);
  check('actual writer/router modules registered', () => {
    assert.equal(typeof types['mypet-history-writer'], 'function');
    assert.equal(typeof types['mypet-sql-router'], 'function');
  });

  const results = [];
  const sqlKeys = [];
  const router = new types['mypet-sql-router']({ order: routerConfig.order, outputs: routerConfig.outputs });
  const writer = new types['mypet-history-writer']({ queueCapacity: 2, maxAttempts: 3, backoffMs: 20, allowTestHooks: false });
  writer.send = (outputs) => {
    const [sqlMsg, result] = outputs;
    if (sqlMsg) router.emit('input', sqlMsg);
    if (result) results.push(result);
  };
  router.send = (outputs) => {
    const msg = outputs.find(Boolean);
    if (!msg) return;
    sqlKeys.push(msg.sqlKey);
    assert.equal(msg.sqlKey, 'range-rows');
    const rows = db.prepare(sql()).all({ $start: msg.params.$start, $end: msg.params.$end });
    writer.emit('input', Object.assign({}, msg, { payload: rows }), null, () => {});
  };
  writer.emit('input', {
    requestId: 'dispatch-1', action: 'query',
    params: { query: 'range-rows', startUtc: start, endUtc: end },
  }, null, () => {});

  check('dispatch produced one final result', () => assert.equal(results.length, 1));
  const result = results[0];
  check('dispatch result ok', () => assert.equal(result.ok, true));
  check('dispatch result is query', () => assert.equal(result.action, 'query'));
  check('dispatch went through range-rows SQL key', () => assert.deepEqual(sqlKeys, ['range-rows']));
  check('dispatch returned three cycles', () => assert.equal(result.result.rows.length, 3));
  check('dispatch preserved manual source', () => assert.equal(
    result.result.rows.find((r) => r.request_id === 'dispatch-manual').source, 'manual'));
  check('dispatch preserved schedule source', () => assert.equal(
    result.result.rows.find((r) => r.request_id === 'dispatch-schedule').source, 'schedule'));
  check('dispatch fallback unknown source', () => assert.equal(
    result.result.rows.find((r) => r.request_id === 'dispatch-unknown').source, 'unknown'));
  check('dispatch never turns NULL gram into zero', () => {
    for (const row of result.result.rows) assert.equal(row.dispensed_g, null);
  });
  check('dispatch order newest first', () => {
    const t = result.result.rows.map((r) => r.event_at_utc);
    assert.deepEqual(t, [...t].sort((a, b) => b - a));
  });
  console.log(JSON.stringify({ status: 'PASS', checks, requestId: result.requestId, rows: result.result.rows.length }));
} finally {
  db.close();
  fs.rmSync(root, { recursive: true, force: true });
  assert.equal(fs.existsSync(root), false);
}
