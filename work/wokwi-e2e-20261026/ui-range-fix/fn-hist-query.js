flow.set('histRangeActive', false);
function vnTodayStart(ms) {
  const vn = new Date(ms + 7 * 3600000);
  return Date.UTC(vn.getUTCFullYear(), vn.getUTCMonth(), vn.getUTCDate()) - 7 * 3600000;
}
const now = Date.now();
const todayStart = vnTodayStart(now);
const weekStart = todayStart - 6 * 86400000;
const batchId = (Number(flow.get('histBatchSeq')) || 0) + 1;
flow.set('histBatchSeq', batchId);
flow.set('histBatch', {
  id: batchId,
  mode: 'default',
  expected: ['daily', 'range', 'hourly', 'unknown'],
  results: {},
  complete: false,
  startUtc: weekStart,
  endUtc: now + 1,
  label: '7 ngày'
});
const ts = now.toString(36);
const qs = [
  { requestId: 'ui-b' + batchId + '-daily-' + ts, action: 'query', params: { query: 'daily', startUtc: weekStart, endUtc: now + 1 } },
  { requestId: 'ui-b' + batchId + '-range-' + ts, action: 'query', params: { query: 'range', startUtc: weekStart, endUtc: now + 1 } },
  { requestId: 'ui-b' + batchId + '-hourly-' + ts, action: 'query', params: { query: 'hourly', startUtc: todayStart, endUtc: now + 1 } },
  { requestId: 'ui-b' + batchId + '-unknown-' + ts, action: 'query', params: { query: 'unknown', startUtc: weekStart, endUtc: now + 1 } }
];
qs.forEach(function (q, i) { setTimeout(function () { node.send([q, null]); }, i * 500); });
return [null, { type: 'hist-batch-start', batchId: batchId, mode: 'default' }];
