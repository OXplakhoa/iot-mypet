import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
const HERE = path.dirname(new URL(import.meta.url).pathname);
const SLICE = path.resolve(HERE, '..');
const flow = JSON.parse(fs.readFileSync(path.join(SLICE, 'flow', 'portb-flow.json'), 'utf8'));
const byId = new Map(flow.map((n) => [n.id, n]));
let checks = 0;
function check(name, fn) { checks += 1; fn(); console.log(`PASS ${name}`); }
function parse(id) { return new Function('msg', 'flow', 'node', 'setTimeout', byId.get(id).func); }
function runQuery(id, extra = {}) {
  const store = new Map([['histFrom', '2026-10-24'], ['histTo', '2026-10-26'], ['histBatchSeq', 0], ...Object.entries(extra)]);
  const sends = [];
  const flowApi = { get: (k) => store.get(k), set: (k, v) => store.set(k, v) };
  const node = { send: (m) => sends.push(m), log: () => {} };
  parse(id)({}, flowApi, node, (cb) => cb());
  return { sends, store };
}
function result(current, kind, rows, ok = true) {
  const store = new Map([['histBatch', current], ['histLedgerLast', { rows: [], note: '' }]]);
  const flowApi = { get: (k) => store.get(k), set: (k, v) => store.set(k, v) };
  const out = parse('fn-hist-ui-result')({
    type: 'result', action: 'query', ok, requestId: `ui-b${current.id}-${kind}-x`,
    result: { rows },
  }, flowApi, { log: () => {} }, setTimeout);
  return { out, store };
}
check('default query includes range-rows in expected and qs', () => {
  const { sends } = runQuery('fn-hist-query');
  const qs = sends.filter((s) => s && s[0]).map((s) => s[0]);
  check('default ledger expected', () => assert.ok(qs.every((q) => q.requestId)));
  assert.ok(qs.some((q) => q.params.query === 'range-rows'));
});
// runQuery doesn't expose batch; inspect function source instead
check('default expected includes rows', () => assert.ok(byId.get('fn-hist-query').func.includes("'unknown', 'rows'")));
check('range >48h keeps rows and skips hourly', () => {
  const { sends } = runQuery('fn-hist-range-query');
  const qs = sends.filter((s) => s && s[0]).map((s) => s[0]);
  assert.ok(qs.some((q) => q.params.query === 'range-rows'));
  assert.equal(qs.some((q) => q.params.query === 'hourly'), false);
  assert.ok(byId.get('fn-hist-range-query').func.includes("skipHourly ? ['range', 'daily', 'unknown', 'rows']"));
});
const rows = Array.from({ length: 121 }, (_, i) => ({
  request_id: 'r' + i, event_at_utc: 1793078000000 + i, source: i === 0 ? 'manual' : (i === 1 ? 'schedule' : null),
  command_status: 'completed', cycle_status: 'completed', dispensed_g: null, mass_status: 'not_reported', late_ack: i === 0 ? 1 : 0,
}));
check('ledger maps source/NULL/notes', () => {
  const current = { id: 1, mode: 'default', expected: ['daily', 'range', 'hourly', 'unknown', 'rows'], results: {
    daily: { ok: true, rows: [] }, range: { ok: true, rows: [{ completed: 1, missing: 1, grams_sum: null }] },
    hourly: { ok: true, rows: [] }, unknown: { ok: true, rows: [] } }, complete: false };
  const { out } = result(current, 'rows', rows);
  assert.equal(out.length, 7);
  const p = out[6].payload;
  assert.equal(p.rows.length, 120);
  assert.equal(p.truncated, true);
  assert.equal(p.rows[0].source_label, 'Thủ công');
  assert.equal(p.rows[1].source_label, 'Theo lịch');
  assert.equal(p.rows[2].source_label, 'Không rõ');
  assert.equal(p.rows[0].grams_text, '—');
  assert.equal(p.rows[0].grams_missing, true);
  assert.ok(p.rows[0].note.includes('ACK muộn'));
  assert.ok(p.note.includes('120'));
});
check('ledger failure keeps last-known rows and error', () => {
  const current = { id: 2, mode: 'range', expected: ['rows'], results: {}, complete: false };
  const { out } = result(current, 'rows', [], false);
  assert.equal(out.length, 7);
  assert.ok(out[6].payload.error);
  assert.ok(Array.isArray(out[6].payload.rows));
});
console.log(JSON.stringify({ status: 'PASS', checks }));
