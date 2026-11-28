function num(v) { const n = Number(v); return Number.isFinite(n) ? n : 0; }
function sum(rows, key) { return rows.reduce(function (s, r) { return s + num(r[key]); }, 0); }
if (msg && msg.type === 'hist-batch-start') {
  const current = flow.get('histBatch');
  if (!current || Number(current.id) !== Number(msg.batchId)) return null;
  return [{ payload: [] }, { payload: [] }, { payload: 'Đang tải…' }, { payload: 'Đang tải…' }, { payload: '—' }, { payload: 'Đang đọc lịch sử…' }];
}
if (msg && msg.type === 'hist-batch-error') {
  const current = flow.get('histBatch');
  if (!current || Number(current.id) !== Number(msg.batchId)) return null;
  return [{ payload: [] }, { payload: [] }, { payload: '—' }, { payload: '—' }, { payload: '—' }, { payload: msg.message || 'Lỗi đọc lịch sử.' }];
}
if (!msg || msg.type !== 'result' || msg.action !== 'query') return null;
const rid = String(msg.requestId || '');
const match = /^ui-b(\d+)-(daily|range|hourly|unknown)-/.exec(rid);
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
  current.complete = true;
  current.error = failed.error;
  flow.set('histBatch', current);
  return [{ payload: [] }, { payload: [] }, { payload: '—' }, { payload: '—' }, { payload: '—' }, { payload: 'Lỗi đọc lịch sử: ' + failed.error }];
}
const daily = current.results.daily.rows || [];
const hourly = current.results.hourly.rows || [];
const range = (current.results.range.rows || [])[0] || {};
const dailyTable = daily.map(function (r) {
  return { day_local: r.day_local, completed: r.completed || 0, grams: r.grams_sum || 0, missing: r.missing || 0, approx: r.approx_time || 0 };
});
const hourlyTable = hourly.map(function (r) {
  return { hour_local: r.hour_local, completed: r.completed || 0, grams: r.grams_sum || 0, missing: r.missing || 0 };
});
const prefix = current.mode === 'range' ? 'Khoảng đã chọn: ' : '7 ngày: ';
const todayPrefix = current.mode === 'range' ? 'Trong khoảng: ' : 'Hôm nay: ';
const todayText = todayPrefix + sum(hourly, 'completed') + ' cữ · ' + sum(hourly, 'grams_sum').toFixed(1) + ' g · thiếu ' + sum(hourly, 'missing');
const weekText = prefix + num(range.completed) + ' cữ · ' + num(range.grams_sum).toFixed(1) + ' g · thiếu ' + num(range.missing) + ' · late ' + num(range.approx_time);
const unknown = {};
(current.results.unknown.rows || []).forEach(function (r) { unknown[r.status] = r.n; });
const unknownText = 'UNKNOWN: timeout ' + num(unknown.timeout) + ' · resolved ' + num(unknown.resolved_unknown);
current.complete = true;
current.error = null;
flow.set('histBatch', current);
node.log('history UI batch ' + batchId + ' mode=' + current.mode + ' complete');
return [{ payload: dailyTable }, { payload: hourlyTable }, { payload: todayText }, { payload: weekText }, { payload: unknownText }, { payload: '' }];
