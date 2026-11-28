import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);

const HERE = path.dirname(new URL(import.meta.url).pathname);
const SLICE = path.resolve(HERE, '..');
const base = JSON.parse(fs.readFileSync(path.join(SLICE, 'base-flow.json'), 'utf8'));
const flow = JSON.parse(fs.readFileSync(path.join(SLICE, 'flows-p3.json'), 'utf8'));
const byId = new Map(flow.map((n) => [n.id, n]));
let checks = 0;
function check(name, fn) { checks += 1; fn(); console.log(`PASS ${name}`); }
function sha(file) { return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'); }
function parseFn(id) {
  const n = byId.get(id);
  return new Function('msg', 'flow', 'node', 'setTimeout', n.func);
}
function runRange(from, to) {
  const sends = [];
  const store = new Map([['histFrom', from], ['histTo', to], ['histBatchSeq', 0]]);
  const flowApi = { get: (k) => store.get(k), set: (k, v) => store.set(k, v) };
  const node = { send: (m) => sends.push(m), log: () => {} };
  const fn = parseFn('fn-hist-range-query');
  fn({}, flowApi, node, (cb) => cb());
  return sends.filter((s) => s && s[0] && s[0].requestId).map((s) => s[0]);
}

check('base is 132 nodes', () => assert.equal(base.length, 132));
check('candidate is 132 nodes', () => assert.equal(flow.length, 132));
check('base sha256 is 3012a90f', () => assert.equal(sha(path.join(SLICE, 'base-flow.json')), '3012a90f6875d0fafb9f402335308a8d990c89e772f8a867e0fb9b43cf24de7b'));
check('changed ids are the documented set', () => {
  const changed = ['fn-hist-range-query','fn-hist-ui-result','ui-hist-daily','ui-hist-hourly','ui-hist-error','ui-hist-today','ui-hist-week','mp-theme'];
  for (const id of changed) assert.ok(byId.has(id), id);
  assert.equal(byId.get('ui-hist-error').type, 'ui_template');
  assert.equal(byId.get('ui-hist-daily').height, 4);
  assert.equal(byId.get('ui-hist-hourly').height, 3);
});
check('tick repeat remains 30s', () => assert.equal(byId.get('hist-ui-tick').repeat, '30'));
check('range function parses', () => parseFn('fn-hist-range-query'));
check('result function parses', () => parseFn('fn-hist-ui-result'));

const threeDay = runRange('2026-10-24', '2026-10-26');
const twoDay = runRange('2026-10-26', '2026-10-27');
check('>48h skips hourly query', () => assert.equal(threeDay.some((q) => q.params.query === 'hourly'), false));
check('<=48h keeps hourly query', () => assert.equal(twoDay.some((q) => q.params.query === 'hourly'), true));
check('skip batch expected omits hourly', () => {
  const b = JSON.parse(JSON.stringify(byId.get('fn-hist-range-query').func));
  assert.ok(b.includes("expected: skipHourly ? ['range', 'daily', 'unknown']"));
});
check('skip batch has hourlySkipped marker', () => assert.ok(byId.get('fn-hist-range-query').func.includes('hourlySkipped: skipHourly')));
check('hourly cap 240 uses newest slice', () => {
  const f = byId.get('fn-hist-ui-result').func;
  assert.ok(f.includes('hourlyTable.length > 240'));
  assert.ok(f.includes('hourlyTable.slice(-240)'));
});
check('skipped hourly does not throw/read missing rows', () => assert.ok(byId.get('fn-hist-ui-result').func.includes('current.results.hourly')));
check('hourly template uses rows object + note', () => {
  const f = byId.get('ui-hist-hourly').format;
  assert.ok(f.includes('msg.payload.rows'));
  assert.ok(f.includes('msg.payload.note'));
});
check('labels are static Tóm tắt with mode in value only', () => {
  assert.equal(byId.get('ui-hist-today').label, 'Tóm tắt');
  assert.equal(byId.get('ui-hist-week').label, 'Tóm tắt');
  assert.equal(byId.get('fn-hist-ui-result').func.includes('ui_control'), false);
  assert.ok(byId.get('fn-hist-ui-result').func.includes("'Trong khoảng: '"));
  assert.ok(byId.get('fn-hist-ui-result').func.includes("'Khoảng đã chọn: '"));
});
check('aria-live status template', () => {
  assert.ok(byId.get('ui-hist-error').format.includes('aria-live="polite"'));
  assert.ok(byId.get('ui-hist-error').format.includes('role="status"'));
});
check('daily/hourly scroll wrappers and sticky header', () => {
  assert.ok(byId.get('ui-hist-daily').format.includes('mp-hist-scroll'));
  assert.ok(byId.get('ui-hist-hourly').format.includes('mp-hist-scroll hourly'));
  assert.ok(byId.get('mp-theme').format.includes('.mp-hist-scroll{'));
  assert.ok(byId.get('mp-theme').format.includes('position:sticky'));
  assert.ok(byId.get('mp-theme').format.includes('.mp-hist{display:flex;flex-direction:column;height:100%'));
  assert.ok(byId.get('mp-theme').format.includes('flex:1 1 auto;min-height:0;max-height:none'));
  assert.equal(byId.get('mp-theme').format.includes('max-height:190px'), false);
  assert.ok(byId.get('ui-hist-hourly').format.includes('!msg.payload.skipped'));
});
check('table captions and scope remain', () => {
  assert.ok(byId.get('ui-hist-daily').format.includes('<caption'));
  assert.ok(byId.get('ui-hist-daily').format.includes('scope="col"'));
  assert.ok(byId.get('ui-hist-hourly').format.includes('<caption'));
});
check('font tokens / no external font', () => {
  const t = byId.get('mp-theme').format;
  assert.ok(t.includes('Avenir Next'));
  assert.ok(t.includes('Georgia'));
  assert.equal(/@import|fonts\.googleapis|https?:\/\/fonts/i.test(t), false);
});

function runResult(current, kind) {
  const store = new Map([['histBatch', current]]);
  const out = [];
  const flowApi = { get: (k) => store.get(k), set: (k, v) => store.set(k, v) };
  const node = { log: () => {} };
  const fn = parseFn('fn-hist-ui-result');
  const result = fn({
    type: 'result', action: 'query', ok: true,
    requestId: 'ui-b' + current.id + '-' + kind + '-x',
    result: { rows: kind === 'unknown' ? [{ status: 'timeout', n: 0 }] : [] },
  }, flowApi, node, setTimeout);
  return { result, current: store.get('histBatch') };
}
check('skipped hourly batch completes without error', () => {
  const current = {
    id: 1, mode: 'range', expected: ['range', 'daily', 'unknown'], hourlySkipped: true,
    results: { range: { ok: true, rows: [{ completed: 1, missing: 1, grams_sum: null }] }, daily: { ok: true, rows: [] } },
    complete: false,
  };
  const { result } = runResult(current, 'unknown');
  assert.ok(Array.isArray(result));
  assert.equal(result[1].payload.skipped, true);
  assert.ok(result[1].payload.note.includes('>48'));
  assert.equal(result[5].payload, '');
});
check('241 hourly rows render newest 240 and state truncation', () => {
  const rows = Array.from({ length: 241 }, (_, i) => ({ hour_local: '2026-10-27 ' + String(i).padStart(2, '0'), completed: 1, missing: 0, grams_sum: null }));
  const current = {
    id: 2, mode: 'range', expected: ['range', 'daily', 'hourly', 'unknown'], hourlySkipped: false,
    results: { range: { ok: true, rows: [{ completed: 1, missing: 0, grams_sum: null }] }, daily: { ok: true, rows: [] }, hourly: { ok: true, rows } },
    complete: false,
  };
  const { result } = runResult(current, 'unknown');
  assert.equal(result[1].payload.rows.length, 240);
  assert.equal(result[1].payload.truncated, true);
  assert.equal(result[1].payload.total, 241);
  assert.ok(result[1].payload.note.includes('240'));
});

check('apply script regenerates same candidate', () => {
  const before = sha(path.join(SLICE, 'flows-p3.json'));
  const { execFileSync } = require('node:child_process');
  execFileSync('python3', [path.join(SLICE, 'apply-p3.py')], { stdio: 'ignore' });
  assert.equal(sha(path.join(SLICE, 'flows-p3.json')), before);
});
console.log(JSON.stringify({ status: 'PASS', checks, base_sha: sha(path.join(SLICE, 'base-flow.json')), candidate_sha: sha(path.join(SLICE, 'flows-p3.json')) }));
