#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const HERE = path.dirname(new URL(import.meta.url).pathname);
const WORKSPACE = path.resolve(HERE, '..', '..', '..');
const SOURCE = path.join(WORKSPACE, 'work', 'hooks-stage-20261026', 'real-flows-range-ui-final.json');
const CANDIDATE = path.join(WORKSPACE, 'work', 'hooks-stage-20261026', 'real-flows-range-ui-fixed.json');
const OUT = path.join(HERE, 'test-result.json');
const SOURCE_SHA = 'd3bd502e036217a2e84970b73d42031b01ae4d074fb267d1743f9b55bba446b3';
const ALLOWED = new Set(['fn-hist-query', 'fn-hist-range-query', 'fn-hist-ui-result', 'fn-hist-setrange', 'ui-hist-today', 'ui-hist-week', 'ui-hist-daily', 'ui-hist-hourly', 'ui-hist-range-btn']);
const sha = (file) => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const source = JSON.parse(fs.readFileSync(SOURCE, 'utf8'));
const candidate = JSON.parse(fs.readFileSync(CANDIDATE, 'utf8'));
const byId = (nodes) => new Map(nodes.map((n) => [n.id, n]));
const src = byId(source);
const cand = byId(candidate);
const get = (id) => {
  const node = cand.get(id);
  if (!node) throw new Error(`missing candidate node ${id}`);
  return node;
};
const code = (id) => get(id).func;

let checks = 0;
const failures = [];
const names = [];
function check(name, condition, detail) {
  checks++;
  names.push(name);
  if (!condition) failures.push({ name, detail: detail === undefined ? null : detail });
}
function eq(name, actual, expected) {
  check(name, JSON.stringify(actual) === JSON.stringify(expected), { actual, expected });
}
function truthy(name, value) { check(name, Boolean(value), value); }
function falsy(name, value) { check(name, !value, value); }

let NOW = Date.UTC(2026, 9, 27, 2, 30); // 09:30 VN, 27 Oct 2026
class TestDate extends Date {
  static now() { return NOW; }
}
class Flow {
  constructor(init) {
    this.map = new Map(Object.entries(init || {}));
    this.sets = [];
  }
  get(key) { return this.map.get(key); }
  set(key, value) { this.map.set(key, value); this.sets.push([key, value]); }
}
function makeNode() {
  const sent = [];
  const logs = [];
  return { node: { send: (m) => sent.push(m), log: (s) => logs.push(String(s)) }, sent, logs };
}
function run(codeText, msg, flow, node) {
  const timers = [];
  const fn = new Function('msg', 'flow', 'node', 'setTimeout', 'Date', codeText);
  const result = fn(msg, flow, node, (cb, ms) => timers.push({ cb, ms }), TestDate);
  return { result, timers };
}
function fire(timers) { timers.splice(0, timers.length).forEach((t) => t.cb()); }
function queryMessages(node) {
  return node.sent.map((entry) => Array.isArray(entry) ? entry[0] : entry).filter(Boolean);
}
function queryMessagesFrom(node, start) {
  return node.sent.slice(start).map((entry) => Array.isArray(entry) ? entry[0] : entry).filter(Boolean);
}
const VN = (y, m, d) => Date.UTC(y, m - 1, d) - 7 * 3600000;
const DAY = 86400000;
function rangeCase(from, to, now = NOW) {
  NOW = now;
  const flow = new Flow({ histFrom: from, histTo: to });
  const n = makeNode();
  const { result, timers } = run(code('fn-hist-range-query'), {}, flow, n.node);
  fire(timers);
  return { result, flow, node: n, queries: queryMessages(n) };
}
function startRange(flow, node, now = NOW) {
  NOW = now;
  const before = node.sent.length;
  const { result, timers } = run(code('fn-hist-range-query'), {}, flow, node.node);
  fire(timers);
  return { result, queries: queryMessagesFrom(node, before) };
}
function startDefault(flow, node, now = NOW) {
  NOW = now;
  const before = node.sent.length;
  const { result, timers } = run(code('fn-hist-query'), {}, flow, node.node);
  fire(timers);
  return { result, queries: queryMessagesFrom(node, before) };
}
const byKind = (queries, kind) => queries.find((q) => String(q.requestId).includes('-' + kind + '-'));
function resultMsg(q, rows) { return { type: 'result', action: 'query', requestId: q.requestId, ok: true, result: { rows } }; }
function errorMsg(q, message) { return { type: 'result', action: 'query', requestId: q.requestId, ok: false, error: { message } }; }
function deliver(flow, node, msg) { return run(code('fn-hist-ui-result'), msg, flow, node.node).result; }

// T1: deterministic VN midnights, reversed/single/default, invalid, non-midnight, boundary.
{
  const a = rangeCase(VN(2026, 10, 25), VN(2026, 10, 26));
  eq('T1 range start message', a.result[1], { type: 'hist-batch-start', batchId: 1, mode: 'range' });
  eq('T1 query count', a.queries.length, 4);
  eq('T1 query kinds', a.queries.map((q) => q.params.query).sort(), ['daily', 'hourly', 'range', 'unknown']);
  check('T1 start VN 25', a.queries.every((q) => q.params.startUtc === VN(2026, 10, 25)));
  check('T1 end VN 27 exclusive', a.queries.every((q) => q.params.endUtc === VN(2026, 10, 27)));
  eq('T1 batch mode', a.flow.get('histBatch').mode, 'range');
  const b = rangeCase(VN(2026, 10, 26), VN(2026, 10, 25));
  check('T1 reversed start', b.queries.every((q) => q.params.startUtc === VN(2026, 10, 25)));
  check('T1 reversed end', b.queries.every((q) => q.params.endUtc === VN(2026, 10, 27)));
  const c = rangeCase(VN(2026, 10, 26), VN(2026, 10, 26));
  check('T1 single start', c.queries.every((q) => q.params.startUtc === VN(2026, 10, 26)));
  check('T1 single end', c.queries.every((q) => q.params.endUtc === VN(2026, 10, 27)));
  const d = rangeCase(undefined, undefined);
  check('T1 default today start', d.queries.every((q) => q.params.startUtc === VN(2026, 10, 27)));
  check('T1 default today end', d.queries.every((q) => q.params.endUtc === VN(2026, 10, 28)));
  const e = rangeCase(VN(2026, 10, 25), undefined);
  check('T1 one unset defaults today', e.queries.every((q) => q.params.startUtc === VN(2026, 10, 25) && q.params.endUtc === VN(2026, 10, 28)));
  const f = rangeCase(0, VN(2026, 10, 26));
  eq('T1 epoch zero rejected type', f.result[1].type, 'hist-batch-error');
  check('T1 epoch zero message', f.result[1].message.includes('Ngày không hợp lệ'));
  eq('T1 epoch zero sends no query', f.queries.length, 0);
  const g = rangeCase('not-a-date', VN(2026, 10, 26));
  eq('T1 garbage rejected', g.result[1].type, 'hist-batch-error');
  const h = rangeCase(VN(2026, 10, 26) + 13 * 3600000 + 45 * 60000, VN(2026, 10, 26));
  check('T1 non-midnight floored', h.queries.every((q) => q.params.startUtc === VN(2026, 10, 26)));
  const i = rangeCase(Date.UTC(2026, 9, 25, 16, 59, 59), Date.UTC(2026, 9, 25, 16, 59, 59));
  check('T1 VN boundary 16:59 stays 25', i.queries.every((q) => q.params.startUtc === VN(2026, 10, 25)));
  const j = rangeCase(Date.UTC(2026, 9, 25, 17, 0, 0), Date.UTC(2026, 9, 25, 17, 0, 0));
  check('T1 VN boundary 17:00 rolls 26', j.queries.every((q) => q.params.startUtc === VN(2026, 10, 26)));
  const k = rangeCase('2026-10-26', '2026-10-26');
  check('T1 ISO date string', k.queries.every((q) => q.params.startUtc === VN(2026, 10, 26)));
  const l = rangeCase(new TestDate(VN(2026, 10, 26)), new TestDate(VN(2026, 10, 26)));
  check('T1 Date object', l.queries.every((q) => q.params.startUtc === VN(2026, 10, 26)));
  const m = rangeCase('2026-02-30', '2026-03-01');
  eq('T1 impossible date rejected', m.result[1].type, 'hist-batch-error');
}

// T2: 366 included allowed, 367 rejected.
{
  const ok = rangeCase(VN(2023, 1, 1), VN(2024, 1, 1));
  eq('T2 366 days allowed', ok.result[1].type, 'hist-batch-start');
  check('T2 366 end', ok.queries.every((q) => q.params.endUtc - q.params.startUtc === 366 * DAY));
  const too = rangeCase(VN(2024, 1, 1), VN(2025, 1, 1));
  eq('T2 367 days rejected', too.result[1].type, 'hist-batch-error');
  check('T2 367 message', too.result[1].message.includes('366'));
  eq('T2 367 sends no query', too.queries.length, 0);
}

// T3: default batch shape and labels.
{
  const flow = new Flow({ histBatchSeq: 5 });
  const n = makeNode();
  const q = startDefault(flow, n);
  eq('T3 default start', q.result[1], { type: 'hist-batch-start', batchId: 6, mode: 'default' });
  eq('T3 default batch mode', flow.get('histBatch').mode, 'default');
  check('T3 default weekly starts Monday window', q.queries.find((x) => x.params.query === 'daily').params.startUtc === VN(2026, 10, 21));
  check('T3 default hourly is today', q.queries.find((x) => x.params.query === 'hourly').params.startUtc === VN(2026, 10, 27));
  eq('T3 default request prefixes', q.queries.map((x) => x.requestId.split('-')[1]), ['b6', 'b6', 'b6', 'b6']);
}

// T4: overlapping batches, stale rejection, atomic out-of-order render, range hourly included.
{
  const flow = new Flow({ histFrom: VN(2026, 10, 25), histTo: VN(2026, 10, 26) });
  const n = makeNode();
  const first = startDefault(flow, n);
  const second = startRange(flow, n);
  const firstQ = first.queries, secondQ = second.queries;
  eq('T4 first batch id 1', first.result[1].batchId, 1);
  eq('T4 second batch id 2', second.result[1].batchId, 2);
  eq('T4 stale default daily rejected', deliver(flow, n, resultMsg(byKind(firstQ, 'daily'), [])), null);
  const start = deliver(flow, n, second.result[1]);
  eq('T4 batch-start output count', start.length, 6);
  eq('T4 batch-start daily empty', start[0].payload, []);
  eq('T4 batch-start hourly empty', start[1].payload, []);
  eq('T4 batch-start today loading', start[2].payload, 'Đang tải…');
  eq('T4 batch-start week loading', start[3].payload, 'Đang tải…');
  eq('T4 batch-start error loading', start[5].payload, 'Đang đọc lịch sử…');
  const rangeRows = [{ completed: 2, grams_sum: 9.5, missing: 1, approx_time: 1 }];
  const dailyRows = [{ day_local: '2026-10-25', completed: 2, grams_sum: 9.5, missing: 1, approx_time: 1 }];
  const hourlyRows = [{ hour_local: '2026-10-25 23', completed: 1, grams_sum: 4.5, missing: 0 }];
  const unknownRows = [{ status: 'timeout', n: 1 }, { status: 'resolved_unknown', n: 2 }];
  const order = ['unknown', 'daily', 'range', 'hourly'];
  const outputs = [];
  order.forEach((kind, index) => {
    const rows = kind === 'range' ? rangeRows : kind === 'daily' ? dailyRows : kind === 'hourly' ? hourlyRows : unknownRows;
    const out = deliver(flow, n, resultMsg(byKind(secondQ, kind), rows));
    outputs.push(out);
    if (index < 3) check('T4 no partial render ' + kind, out === null);
  });
  const full = outputs[3];
  eq('T4 full output count', full.length, 6);
  eq('T4 range daily table mapped', full[0].payload, [{ day_local: '2026-10-25', completed: 2, grams: 9.5, missing: 1, approx: 1 }]);
  eq('T4 range hourly table mapped', full[1].payload, [{ hour_local: '2026-10-25 23', completed: 1, grams: 4.5, missing: 0 }]);
  eq('T4 range hourly summary', full[2].payload, 'Trong khoảng: 1 cữ · 4.5 g · thiếu 0');
  eq('T4 range summary label', full[3].payload, 'Khoảng đã chọn: 2 cữ · 9.5 g · thiếu 1 · late 1');
  eq('T4 unknown summary', full[4].payload, 'UNKNOWN: timeout 1 · resolved 2');
  eq('T4 success clears banner', full[5].payload, '');
  eq('T4 duplicate after complete rejected', deliver(flow, n, resultMsg(byKind(secondQ, 'daily'), dailyRows)), null);
  eq('T4 stale batch after complete rejected', deliver(flow, n, resultMsg(byKind(firstQ, 'daily'), dailyRows)), null);
  const third = startDefault(flow, n);
  const tq = third.queries;
  deliver(flow, n, resultMsg(byKind(tq, 'daily'), dailyRows));
  deliver(flow, n, resultMsg(byKind(tq, 'range'), rangeRows));
  deliver(flow, n, resultMsg(byKind(tq, 'unknown'), unknownRows));
  const def = deliver(flow, n, resultMsg(byKind(tq, 'hourly'), hourlyRows));
  check('T4 default today label', def[2].payload.startsWith('Hôm nay: '));
  check('T4 default week label', def[3].payload.startsWith('7 ngày: '));
}

// T5: a failed subquery invalidates the whole round; a success cannot clear it.
{
  const flow = new Flow({ histFrom: VN(2026, 10, 25), histTo: VN(2026, 10, 26) });
  const n = makeNode();
  const q = startRange(flow, n).queries;
  const dailyRows = [{ day_local: '2026-10-25', completed: 2, grams_sum: 9.5, missing: 1, approx_time: 1 }];
  const hourlyRows = [{ hour_local: '2026-10-25 23', completed: 1, grams_sum: 4.5, missing: 0 }];
  const rangeRows = [{ completed: 2, grams_sum: 9.5, missing: 1, approx_time: 1 }];
  const unknownRows = [{ status: 'timeout', n: 0 }];
  check('T5 no render after success only', deliver(flow, n, resultMsg(byKind(q, 'daily'), dailyRows)) === null);
  check('T5 no render after two successes', deliver(flow, n, resultMsg(byKind(q, 'range'), rangeRows)) === null);
  const failed = deliver(flow, n, errorMsg(byKind(q, 'hourly'), 'boom'));
  check('T5 no render until all replies', failed === null);
  const final = deliver(flow, n, resultMsg(byKind(q, 'unknown'), unknownRows));
  eq('T5 error banner', final[5].payload, 'Lỗi đọc lịch sử: boom');
  eq('T5 error clears daily', final[0].payload, []);
  eq('T5 error clears hourly', final[1].payload, []);
  eq('T5 error clears today', final[2].payload, '—');
  eq('T5 error clears week', final[3].payload, '—');
  eq('T5 error clears unknown', final[4].payload, '—');
  const flow2 = new Flow();
  const n2 = makeNode();
  const q2 = startDefault(flow2, n2).queries;
  for (const [kind, rows] of [['daily', dailyRows], ['range', rangeRows], ['hourly', hourlyRows], ['unknown', unknownRows]]) deliver(flow2, n2, resultMsg(byKind(q2, kind), rows));
  const ok = deliver(flow2, n2, resultMsg(byKind(q2, 'daily'), dailyRows));
  eq('T5 duplicate success ignored', ok, null);
  const q3 = startRange(flow2, n2).queries;
  deliver(flow2, n2, errorMsg(byKind(q3, 'daily'), 'still-bad'));
  deliver(flow2, n2, resultMsg(byKind(q3, 'range'), rangeRows));
  deliver(flow2, n2, resultMsg(byKind(q3, 'hourly'), hourlyRows));
  const bad = deliver(flow2, n2, resultMsg(byKind(q3, 'unknown'), unknownRows));
  eq('T5 later success cannot clear error', bad[5].payload, 'Lỗi đọc lịch sử: still-bad');
  eq('T5 late old success rejected', deliver(flow2, n2, resultMsg(byKind(q2, 'daily'), dailyRows)), null);
}

// T6: setrange stores exact values; empty clears; unrelated topics ignored.
{
  const flow = new Flow({ histFrom: 1, histTo: 2 });
  const n = makeNode();
  run(code('fn-hist-setrange'), { topic: 'hist-from', payload: 123.5 }, flow, n.node);
  eq('T6 from stored', flow.get('histFrom'), 123.5);
  run(code('fn-hist-setrange'), { topic: 'hist-to', payload: '2026-10-26' }, flow, n.node);
  eq('T6 to string stored', flow.get('histTo'), '2026-10-26');
  run(code('fn-hist-setrange'), { topic: 'hist-to', payload: '' }, flow, n.node);
  eq('T6 empty clears to null', flow.get('histTo'), null);
  run(code('fn-hist-setrange'), { topic: 'other', payload: 999 }, flow, n.node);
  eq('T6 unrelated ignored', flow.get('histFrom'), 123.5);
  eq('T6 no outputs', run(code('fn-hist-setrange'), { topic: 'hist-from', payload: 7 }, flow, n.node).result, null);
}

// T7: candidate wiring/source pins and untouched SQL/writer/feed/schedule.
{
  eq('T7 source pin', sha(SOURCE), SOURCE_SHA);
  eq('T7 node count', candidate.length, source.length);
  eq('T7 fn-hist-query outputs', get('fn-hist-query').outputs, 2);
  eq('T7 fn-hist-query wires', get('fn-hist-query').wires, [['hist-writer'], ['fn-hist-ui-result']]);
  eq('T7 fn-hist-range-query wires', get('fn-hist-range-query').wires, [['hist-writer'], ['fn-hist-ui-result']]);
  eq('T7 parser outputs', get('fn-hist-ui-result').outputs, 6);
  eq('T7 parser output nodes', get('fn-hist-ui-result').wires, [['ui-hist-daily'], ['ui-hist-hourly'], ['ui-hist-today'], ['ui-hist-week'], ['ui-hist-unknown'], ['ui-hist-error']]);
  for (const node of candidate) {
    if (ALLOWED.has(node.id)) continue;
    eq('T7 untouched ' + node.id, node, src.get(node.id));
  }
  for (const id of ['hist-writer', 'hist-sql-range', 'hist-sql-daily', 'hist-sql-hourly', 'hist-sql-unknown', 'in-telemetry', 'out-cmd', 'fn-build-cmd', 'fn-ack', 'fn-telemetry', 'btn-feed', 'sched-morning', 'sched-evening']) {
    eq('T7 sensitive untouched ' + id, get(id), src.get(id));
  }
  eq('T7 today label', get('ui-hist-today').label, 'Hôm nay / khoảng');
  eq('T7 week label', get('ui-hist-week').label, '7 ngày / khoảng');
  check('T7 daily empty text', get('ui-hist-daily').format.includes('Chưa có dữ liệu trong phạm vi đã chọn.'));
  check('T7 hourly empty text', get('ui-hist-hourly').format.includes('Chưa có dữ liệu trong phạm vi đã chọn.'));
  check('T7 range tooltip', get('ui-hist-range-btn').tooltip.includes('366'));
  falsy('T7 parser no histRangeActive label', code('fn-hist-ui-result').includes('histRangeActive'));
  truthy('T7 parser uses recorded mode', code('fn-hist-ui-result').includes("current.mode === 'range'"));
  truthy('T7 range includes hourly', code('fn-hist-range-query').includes('-hourly-'));
}

const out = {
  status: failures.length === 0 ? 'PASS' : 'FAIL',
  checks,
  failures,
  candidate: CANDIDATE,
  candidate_sha256: sha(CANDIDATE),
  source: SOURCE,
  source_sha256: sha(SOURCE),
  test_names: names,
};
fs.writeFileSync(OUT, JSON.stringify(out, null, 2) + '\n');
process.stdout.write(JSON.stringify({ status: out.status, checks, failures: failures.length, candidate_sha256: out.candidate_sha256, output: OUT }, null, 2) + '\n');
process.exitCode = failures.length === 0 ? 0 : 1;
