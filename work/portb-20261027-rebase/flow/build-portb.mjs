import fs from 'node:fs';
import path from 'node:path';

const HERE = path.dirname(new URL(import.meta.url).pathname);
const sourcePath = path.join(HERE, 'source-flow.json');
const source = JSON.parse(fs.readFileSync(sourcePath, 'utf8'));
const query = fs.readFileSync(path.join(HERE, '..', 'history', 'queries.sql'), 'utf8')
  .split('-- name: range-rows')[1].replace(/^\s*--.*$/gm, '').trim();
const flow = JSON.parse(JSON.stringify(source));
const byId = new Map(flow.map((n) => [n.id, n]));

function must(text, needle, label) { if (!text.includes(needle)) throw new Error(`anchor missing: ${label}`); }

const builder = byId.get('fn-build-cmd');
must(builder.func, "params: { atUtc: Date.now() }", 'pending source');
builder.func = builder.func.replace(
  "params: { atUtc: Date.now() }",
  "params: { atUtc: Date.now(), source: src }",
);
const insert = byId.get('hist-sql-insert-command');
const insertOld = 'INSERT OR IGNORE INTO commands\n      (request_id, status, reason, accepted_at_utc, ended_at_utc, created_at_utc)\n    VALUES ($id, $status, $reason, $accepted, $ended, $created)';
must(insert.sql, insertOld, 'insert command SQL');
insert.sql = insertOld.replace('created_at_utc)', 'created_at_utc, source)').replace('$created)', '$created, $source)');

const router = byId.get('hist-router');
if (!router.order.includes('range-rows')) { router.order.push('range-rows'); router.wires.push(['hist-sql-range-rows']); }
router.outputs = router.order.length;
const sqlNode = {
  id: 'hist-sql-range-rows', type: 'sqlite', z: 'hist-tab', name: 'history range rows',
  mydb: 'hist-db', sqlquery: 'prepared', sql: query, x: 520, y: 2400, wires: [['hist-writer']],
};
if (byId.has('hist-sql-range-rows')) Object.assign(byId.get('hist-sql-range-rows'), sqlNode); else flow.push(sqlNode);

const qDefault = byId.get('fn-hist-query');
qDefault.func = qDefault.func.replace("expected: ['daily', 'range', 'hourly', 'unknown']", "expected: ['daily', 'range', 'hourly', 'unknown', 'rows']");
const qNeedle = "  { requestId: 'ui-b' + batchId + '-unknown-' + ts, action: 'query', params: { query: 'unknown', startUtc: weekStart, endUtc: now + 1 } }";
must(qDefault.func, qNeedle, 'default unknown q');
qDefault.func = qDefault.func.replace(qNeedle, qNeedle + ",\n  { requestId: 'ui-b' + batchId + '-rows-' + ts, action: 'query', params: { query: 'range-rows', startUtc: weekStart, endUtc: now + 1 } }");

const qRange = byId.get('fn-hist-range-query');
qRange.func = qRange.func.replace("expected: skipHourly ? ['range', 'daily', 'unknown'] : ['range', 'daily', 'hourly', 'unknown']", "expected: skipHourly ? ['range', 'daily', 'unknown', 'rows'] : ['range', 'daily', 'hourly', 'unknown', 'rows']");
const qRangeNeedle = "qs.push({ requestId: 'ui-b' + batchId + '-unknown-' + ts, action: 'query', params: { query: 'unknown', startUtc: start, endUtc: end } });";
must(qRange.func, qRangeNeedle, 'range unknown q');
qRange.func = qRange.func.replace(qRangeNeedle, "qs.push({ requestId: 'ui-b' + batchId + '-rows-' + ts, action: 'query', params: { query: 'range-rows', startUtc: start, endUtc: end } });\n" + qRangeNeedle);

const RESULT_FUNC = String.raw`
function num(v) { const n = Number(v); return Number.isFinite(n) ? n : 0; }
function gramsOf(value) { if (value === null || value === undefined || value === '') return null; const n = Number(value); return Number.isFinite(n) ? n : null; }
function vnDayLabel(value) {
  const s = String(value || ''); const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return s;
  try { return new Intl.DateTimeFormat('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date(m[1] + '-' + m[2] + '-' + m[3] + 'T00:00:00+07:00')); }
  catch (e) { return m[3] + '/' + m[2] + '/' + m[1]; }
}
function vnHourLabel(value) {
  const s = String(value || ''); const m = /^(\d{4})-(\d{2})-(\d{2}) (\d{2})$/.exec(s);
  return m ? (m[3] + '/' + m[2] + ' · ' + m[4] + 'h') : s;
}
function vnDateTime(ms) {
  if (!Number.isFinite(Number(ms))) return '—';
  try { return new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(Number(ms))); }
  catch (e) { return '—'; }
}
function displayGrams(grams, missing, completed) {
  const g = gramsOf(grams);
  if (g === null || g === 0) return (num(missing) > 0 || num(completed) === 0) ? '—' : '0,0 g';
  return g.toFixed(1).replace('.', ',') + ' g';
}
function sourceLabel(value) { return value === 'manual' ? 'Thủ công' : (value === 'schedule' ? 'Theo lịch' : 'Không rõ'); }
function statusLabel(r) {
  const s = String(r.cycle_status || r.command_status || '');
  if (s === 'completed') return 'Hoàn tất';
  if (s === 'completed_after_timeout') return 'Hoàn tất · ACK muộn';
  if (s === 'rejected') return r.reason ? 'Từ chối · ' + r.reason : 'Từ chối';
  if (s === 'timeout') return 'Chưa rõ kết quả';
  if (s === 'resolved_unknown') return 'Đã kiểm tra · chưa rõ';
  return s || '—';
}
function ledgerDisplay(rows) {
  return (Array.isArray(rows) ? rows : []).map(function (r) {
    const g = gramsOf(r.dispensed_g);
    const notes = [];
    if (r.mass_status) notes.push(String(r.mass_status));
    if (num(r.late_ack) === 1) notes.push('ACK muộn');
    return {
      time_label: vnDateTime(r.event_at_utc),
      source_label: sourceLabel(r.source),
      status_label: statusLabel(r),
      grams_text: (g === null ? '—' : g.toFixed(1).replace('.', ',') + ' g'),
      grams_missing: (g === null),
      note: notes.join(' · ') || '—',
      request_id: r.request_id || '',
    };
  });
}
const lastLedger = flow.get('histLedgerLast') || { rows: [], note: '' };
if (msg && msg.type === 'hist-batch-start') {
  const current = flow.get('histBatch');
  if (!current || Number(current.id) !== Number(msg.batchId)) return null;
  return [{ payload: [] }, { payload: { rows: [], note: 'Đang tải…' } }, { payload: 'Đang tải…' }, { payload: 'Đang tải…' }, { payload: '—' }, { payload: 'Đang đọc lịch sử…' }, { payload: Object.assign({}, lastLedger, { note: 'Đang tải…' }) }];
}
if (msg && msg.type === 'hist-batch-error') {
  const current = flow.get('histBatch');
  if (!current || Number(current.id) !== Number(msg.batchId)) return null;
  return [{ payload: [] }, { payload: { rows: [], note: msg.message || 'Lỗi đọc lịch sử.' } }, { payload: '—' }, { payload: '—' }, { payload: '—' }, { payload: msg.message || 'Lỗi đọc lịch sử.' }, { payload: Object.assign({}, lastLedger, { error: msg.message || 'Lỗi đọc lịch sử.' }) }];
}
if (!msg || msg.type !== 'result' || msg.action !== 'query') return null;
const rid = String(msg.requestId || '');
const match = /^ui-b(\d+)-(daily|range|hourly|unknown|rows)-/.exec(rid);
if (!match) return null;
const batchId = Number(match[1]), kind = match[2];
const current = flow.get('histBatch');
if (!current || Number(current.id) !== batchId || current.complete === true) return null;
if (!Array.isArray(current.expected) || current.expected.indexOf(kind) < 0) return null;
if (current.results && current.results[kind]) return null;
const e = msg.error || {};
const errorText = (typeof e === 'string') ? e : (e.message || msg.code || 'unknown');
const ok = msg.ok === true && msg.result && Array.isArray(msg.result.rows);
current.results = current.results || {};
current.results[kind] = { ok: ok, rows: ok ? msg.result.rows : [], error: ok ? null : String(errorText) };
flow.set('histBatch', current);
node.log('history UI batch ' + batchId + ' ' + kind + ' ' + (ok ? 'ok' : 'error') + ' rows=' + (ok ? msg.result.rows.length : 0));
const missing = current.expected.filter(function (k) { return !current.results[k]; });
if (missing.length) return null;
const failed = current.expected.map(function (k) { return current.results[k]; }).find(function (r) { return !r.ok; });
if (failed) {
  current.complete = true; current.error = failed.error; flow.set('histBatch', current);
  return [{ payload: [] }, { payload: { rows: [], note: failed.error } }, { payload: '—' }, { payload: '—' }, { payload: '—' }, { payload: 'Lỗi đọc lịch sử: ' + failed.error }, { payload: Object.assign({}, lastLedger, { error: failed.error }) }];
}
const daily = current.results.daily.rows || [];
const hourlyResult = current.results.hourly;
const hourly = (hourlyResult && Array.isArray(hourlyResult.rows)) ? hourlyResult.rows : [];
const hourlySkipped = current.hourlySkipped === true || !current.expected.includes('hourly');
const range = (current.results.range.rows || [])[0] || {};
const dailyTable = daily.map(function (r) {
  const g = gramsOf(r.grams_sum);
  return { day_local: r.day_local, day_label: vnDayLabel(r.day_local), completed: num(r.completed), grams: g, grams_text: (g === null ? '—' : g.toFixed(1).replace('.', ',')), missing: num(r.missing), approx: num(r.approx_time) };
});
let hourlyTable = hourly.map(function (r) {
  const g = gramsOf(r.grams_sum);
  return { hour_local: r.hour_local, hour_label: vnHourLabel(r.hour_local), completed: num(r.completed), grams: g, grams_text: (g === null ? '—' : g.toFixed(1).replace('.', ',')), missing: num(r.missing) };
});
const hourlyTotal = hourlyTable.length;
const hourlyTruncated = hourlyTable.length > 240;
if (hourlyTruncated) hourlyTable = hourlyTable.slice(-240);
const hourlyNote = hourlySkipped
  ? 'Theo giờ bị ẩn cho khoảng >48 giờ. Chọn khoảng ≤48 giờ để xem.'
  : (hourlyTruncated ? 'Chỉ hiển thị 240 giờ mới nhất trong ' + hourlyTotal + ' giờ.' : '');
const prefix = current.mode === 'range' ? 'Khoảng đã chọn: ' : '7 ngày: ';
const todayPrefix = current.mode === 'range' ? 'Trong khoảng: ' : 'Hôm nay: ';
const todayKey = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const todayRow = daily.find(function (r) { return r.day_local === todayKey; }) || {};
const todayCompleted = num(todayRow.completed);
const todayMissing = num(todayRow.missing);
const todayText = todayPrefix + todayCompleted + ' cữ · ' + displayGrams(todayRow.grams_sum, todayMissing, todayCompleted) + ' · thiếu ' + todayMissing;
const weekText = prefix + num(range.completed) + ' cữ · ' + displayGrams(range.grams_sum, range.missing, range.completed) + ' · thiếu ' + num(range.missing) + ' · trễ ' + num(range.approx_time);
const unknown = {};
(current.results.unknown.rows || []).forEach(function (r) { unknown[r.status] = r.n; });
const unknownText = 'UNKNOWN: timeout ' + num(unknown.timeout) + ' · resolved ' + num(unknown.resolved_unknown);
const ledgerAll = ledgerDisplay(current.results.rows.rows || []);
const ledgerTotal = ledgerAll.length;
const ledgerTruncated = ledgerTotal > 120;
const ledgerRows = ledgerTruncated ? ledgerAll.slice(0, 120) : ledgerAll;
const ledgerNote = ledgerTruncated ? 'Chỉ hiển thị 120 cữ mới nhất trong ' + ledgerTotal + ' cữ.' : '';
flow.set('histLedgerLast', { rows: ledgerRows, note: ledgerNote });
current.complete = true; current.error = null; flow.set('histBatch', current);
node.log('history UI batch ' + batchId + ' mode=' + current.mode + ' complete');
return [{ payload: dailyTable }, { payload: { rows: hourlyTable, note: hourlyNote, skipped: hourlySkipped, truncated: hourlyTruncated, total: hourlyTotal } }, { payload: todayText }, { payload: weekText }, { payload: unknownText }, { payload: '' }, { payload: { rows: ledgerRows, note: ledgerNote, truncated: ledgerTruncated, total: ledgerTotal } }];
`;
const result = byId.get('fn-hist-ui-result');
result.func = RESULT_FUNC.trim();
result.outputs = 7;
result.wires.push(['ui-hist-ledger']);

const ledger = {
  id: 'ui-hist-ledger', type: 'ui_template', z: '7f3a1b2c9d4e5f61', group: 'hist-db-group',
  name: 'Từng cữ', order: 6, width: 24, height: 5,
  format: `<div class="mp-root mp-hist">\n<p class="mp-hist-note" ng-if="msg.payload.note">{{msg.payload.note}}</p>\n<p class="mp-status error" role="status" aria-live="polite" ng-if="msg.payload.error">Lỗi đọc từng cữ: {{msg.payload.error}} — đang giữ bảng cũ.</p>\n<div class="mp-hist-empty" ng-if="!msg.payload.rows.length && !msg.payload.error"><strong>Chưa có cữ trong khoảng này</strong><span>Bảng sẽ xuất hiện sau khi máy ghi xong một chu kỳ.</span></div>\n<div class="mp-hist-scroll" ng-if="msg.payload.rows.length"><table class="mp-hist-table">\n<caption class="mp-sr-only">Từng cữ; thời gian Việt Nam; gram thiếu hiển thị —</caption>\n<thead><tr><th scope="col">Thời gian</th><th scope="col">Nguồn</th><th scope="col">Trạng thái</th><th scope="col" class="num">Gram đo</th><th scope="col">Ghi chú</th></tr></thead>\n<tbody><tr ng-repeat="r in msg.payload.rows"><td data-label="Thời gian" class="mp-hist-date">{{r.time_label}}</td><td data-label="Nguồn">{{r.source_label}}</td><td data-label="Trạng thái">{{r.status_label}}</td><td data-label="Gram đo" class="num"><span class="mp-gram" ng-class="{missing: r.grams_missing}">{{r.grams_text}}<small ng-if="!r.grams_missing"> g</small></span><small ng-if="r.grams_missing"> Thiếu số đo</small></td><td data-label="Ghi chú">{{r.note}}</td></tr></tbody>\n</table></div>\n<p class="mp-hist-foot">Mỗi dòng là một chu kỳ; NULL gram là “—”, không phải 0 g. Tối đa 120 cữ mới nhất.</p>\n</div>`,
  storeOutMessages: true, fwdInMessages: false, resendOnRefresh: true, templateScope: 'local', className: '',
  x: 900, y: 2230, wires: [[]],
};
if (byId.has('ui-hist-ledger')) Object.assign(byId.get('ui-hist-ledger'), ledger); else flow.push(ledger);

const ids = new Set(); for (const n of flow) { if (ids.has(n.id)) throw new Error('duplicate id ' + n.id); ids.add(n.id); }
if (flow.length !== 134) throw new Error('unexpected candidate node count ' + flow.length);
fs.writeFileSync(path.join(HERE, 'portb-flow.json'), JSON.stringify(flow, null, 2) + '\n');
console.log(JSON.stringify({ source_nodes: source.length, candidate_nodes: flow.length, range_rows_index: router.order.indexOf('range-rows'), router_outputs: router.outputs }));
