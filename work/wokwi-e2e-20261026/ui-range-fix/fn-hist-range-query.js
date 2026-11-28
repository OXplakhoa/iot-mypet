function vnTodayStart(ms) {
  const vn = new Date(ms + 7 * 3600000);
  return Date.UTC(vn.getUTCFullYear(), vn.getUTCMonth(), vn.getUTCDate()) - 7 * 3600000;
}
function parseVn(value) {
  let ms = null;
  if (typeof value === 'number') ms = value;
  else if (value instanceof Date) ms = value.getTime();
  else if (typeof value === 'string') {
    const s = value.trim();
    const m = /^(\d{4})-(\d{2})-(\d{2})(?:$|[T\s])/.exec(s);
    if (m) {
      const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
      const dt = new Date(Date.UTC(y, mo - 1, d));
      if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return { invalid: true };
      ms = dt.getTime() - 7 * 3600000;
    } else {
      const n = Number(s);
      if (!Number.isFinite(n)) return { invalid: true };
      ms = n;
    }
  } else return { invalid: true };
  if (!Number.isFinite(ms) || ms <= 0) return { invalid: true };
  const vn = new Date(ms + 7 * 3600000);
  if (isNaN(vn.getTime())) return { invalid: true };
  const y = vn.getUTCFullYear(), mo = vn.getUTCMonth(), d = vn.getUTCDate();
  return { start: Date.UTC(y, mo, d) - 7 * 3600000 };
}
function fail(message) {
  const id = (Number(flow.get('histBatchSeq')) || 0) + 1;
  flow.set('histBatchSeq', id);
  flow.set('histBatch', { id: id, mode: 'range', expected: [], results: {}, complete: true, error: message });
  return [null, { type: 'hist-batch-error', batchId: id, message: message }];
}
const now = Date.now();
const todayStart = vnTodayStart(now);
const fromRaw = flow.get('histFrom');
const toRaw = flow.get('histTo');
const from = (fromRaw === undefined || fromRaw === null || fromRaw === '') ? { start: todayStart } : parseVn(fromRaw);
const to = (toRaw === undefined || toRaw === null || toRaw === '') ? { start: todayStart } : parseVn(toRaw);
if (from.invalid || to.invalid) return fail('Ngày không hợp lệ. Vui lòng chọn ngày dương lịch hợp lệ.');
const start = Math.min(from.start, to.start);
const last = Math.max(from.start, to.start);
const days = Math.round((last - start) / 86400000) + 1;
if (days > 366) return fail('Khoảng ngày tối đa 366 ngày. Vui lòng chọn khoảng ngắn hơn.');
const end = start + days * 86400000;
const batchId = (Number(flow.get('histBatchSeq')) || 0) + 1;
flow.set('histBatchSeq', batchId);
flow.set('histRangeActive', true);
flow.set('histBatch', {
  id: batchId,
  mode: 'range',
  expected: ['range', 'daily', 'hourly', 'unknown'],
  results: {},
  complete: false,
  startUtc: start,
  endUtc: end,
  label: 'Khoảng đã chọn'
});
const ts = now.toString(36);
const qs = [
  { requestId: 'ui-b' + batchId + '-range-' + ts, action: 'query', params: { query: 'range', startUtc: start, endUtc: end } },
  { requestId: 'ui-b' + batchId + '-daily-' + ts, action: 'query', params: { query: 'daily', startUtc: start, endUtc: end } },
  { requestId: 'ui-b' + batchId + '-hourly-' + ts, action: 'query', params: { query: 'hourly', startUtc: start, endUtc: end } },
  { requestId: 'ui-b' + batchId + '-unknown-' + ts, action: 'query', params: { query: 'unknown', startUtc: start, endUtc: end } }
];
qs.forEach(function (q, i) { setTimeout(function () { node.send([q, null]); }, i * 500); });
return [null, { type: 'hist-batch-start', batchId: batchId, mode: 'range' }];
