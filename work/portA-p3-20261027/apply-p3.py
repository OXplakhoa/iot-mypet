#!/usr/bin/env python3
"""Idempotent P3 builder from the fixed Port A flow. No production write."""
import json, pathlib, sys
HERE = pathlib.Path(__file__).resolve().parent
BASE = HERE / 'base-flow.json'
OUT = HERE / 'flows-p3.json'
flow = json.loads(BASE.read_text())

def node(nid):
    return next(n for n in flow if n.get('id') == nid)

def replace(nid, old, new, field='func'):
    n = node(nid)
    if old not in n[field]:
        raise SystemExit(f'anchor missing in {nid}')
    n[field] = n[field].replace(old, new, 1)

# P3-1 range: skip hourly when window > 48h
rq = node('fn-hist-range-query')
old = "const days = Math.round((last - start) / 86400000) + 1;"
new = old + "\nconst skipHourly = days > 2;"
replace('fn-hist-range-query', old, new)
old = "  expected: ['range', 'daily', 'hourly', 'unknown'],"
new = "  expected: skipHourly ? ['range', 'daily', 'unknown'] : ['range', 'daily', 'hourly', 'unknown'],\n  hourlySkipped: skipHourly,"
replace('fn-hist-range-query', old, new)
old = """const qs = [
  { requestId: 'ui-b' + batchId + '-range-' + ts, action: 'query', params: { query: 'range', startUtc: start, endUtc: end } },
  { requestId: 'ui-b' + batchId + '-daily-' + ts, action: 'query', params: { query: 'daily', startUtc: start, endUtc: end } },
  { requestId: 'ui-b' + batchId + '-hourly-' + ts, action: 'query', params: { query: 'hourly', startUtc: start, endUtc: end } },
  { requestId: 'ui-b' + batchId + '-unknown-' + ts, action: 'query', params: { query: 'unknown', startUtc: start, endUtc: end } }
];"""
new = """const qs = [
  { requestId: 'ui-b' + batchId + '-range-' + ts, action: 'query', params: { query: 'range', startUtc: start, endUtc: end } },
  { requestId: 'ui-b' + batchId + '-daily-' + ts, action: 'query', params: { query: 'daily', startUtc: start, endUtc: end } }];
if (!skipHourly) qs.push({ requestId: 'ui-b' + batchId + '-hourly-' + ts, action: 'query', params: { query: 'hourly', startUtc: start, endUtc: end } });
qs.push({ requestId: 'ui-b' + batchId + '-unknown-' + ts, action: 'query', params: { query: 'unknown', startUtc: start, endUtc: end } });"""
replace('fn-hist-range-query', old, new)

# P3-1 result: tolerate skipped hourly, cap 240 newest, note states
old = "  return [{ payload: [] }, { payload: [] }, { payload: '\u0110ang t\u1ea3i\u2026' }, { payload: '\u0110ang t\u1ea3i\u2026' }, { payload: '\u2014' }, { payload: '\u0110ang \u0111\u1ecdc l\u1ecbch s\u1eed\u2026' }];"
new = "  return [{ payload: [] }, { payload: { rows: [], note: '\u0110ang t\u1ea3i\u2026' } }, { payload: '\u0110ang t\u1ea3i\u2026' }, { payload: '\u0110ang t\u1ea3i\u2026' }, { payload: '\u2014' }, { payload: '\u0110ang \u0111\u1ecdc l\u1ecbch s\u1eed\u2026' }];"
replace('fn-hist-ui-result', old, new)
old = "  return [{ payload: [] }, { payload: [] }, { payload: '\u2014' }, { payload: '\u2014' }, { payload: '\u2014' }, { payload: msg.message || 'L\u1ed7i \u0111\u1ecdc l\u1ecbch s\u1eed.' }];"
new = "  return [{ payload: [] }, { payload: { rows: [], note: msg.message || 'L\u1ed7i \u0111\u1ecdc l\u1ecbch s\u1eed.' } }, { payload: '\u2014' }, { payload: '\u2014' }, { payload: '\u2014' }, { payload: msg.message || 'L\u1ed7i \u0111\u1ecdc l\u1ecbch s\u1eed.' }];"
replace('fn-hist-ui-result', old, new)
old = "const hourly = current.results.hourly.rows || [];"
new = "const hourlyResult = current.results.hourly;\nconst hourly = (hourlyResult && Array.isArray(hourlyResult.rows)) ? hourlyResult.rows : [];\nconst hourlySkipped = current.hourlySkipped === true || !current.expected.includes('hourly');"
replace('fn-hist-ui-result', old, new)
old = """const hourlyTable = hourly.map(function (r) {
  const g = gramsOf(r.grams_sum);
  return { hour_local: r.hour_local, hour_label: vnHourLabel(r.hour_local), completed: num(r.completed), grams: g, grams_text: (g === null ? '\u2014' : g.toFixed(1).replace('.', ',')), missing: num(r.missing) };
});"""
new = """let hourlyTable = hourly.map(function (r) {
  const g = gramsOf(r.grams_sum);
  return { hour_local: r.hour_local, hour_label: vnHourLabel(r.hour_local), completed: num(r.completed), grams: g, grams_text: (g === null ? '\u2014' : g.toFixed(1).replace('.', ',')), missing: num(r.missing) };
});
const hourlyTotal = hourlyTable.length;
const hourlyTruncated = hourlyTable.length > 240;
if (hourlyTruncated) hourlyTable = hourlyTable.slice(-240);
const hourlyNote = hourlySkipped
  ? 'Theo gi\u1edd b\u1ecb \u1ea9n cho kho\u1ea3ng >48 gi\u1edd. Ch\u1ecdn kho\u1ea3ng \u226448 gi\u1edd \u0111\u1ec3 xem.'
  : (hourlyTruncated ? 'Ch\u1ec9 hi\u1ec3n th\u1ecb 240 gi\u1edd m\u1edbi nh\u1ea5t trong ' + hourlyTotal + ' gi\u1edd.' : '');"""
replace('fn-hist-ui-result', old, new)
old = "return [{ payload: dailyTable }, { payload: hourlyTable }, { payload: todayText }, { payload: weekText }, { payload: unknownText }, { payload: '' }];"
new = """return [{ payload: dailyTable }, { payload: { rows: hourlyTable, note: hourlyNote, skipped: hourlySkipped, truncated: hourlyTruncated, total: hourlyTotal } }, { payload: todayText }, { payload: weekText }, { payload: unknownText }, { payload: '' }];"""

replace('fn-hist-ui-result', old, new)

# P3-2 static labels; mode phrase remains in value (ui_control disproved by Control)
for nid in ('ui-hist-today', 'ui-hist-week'):
    node(nid)['label'] = 'T\u00f3m t\u1eaft'

# P3-4 heights + scroll wrapper; P3-3 aria-live status
for nid, height in (('ui-hist-daily', 4), ('ui-hist-hourly', 3)):
    node(nid)['height'] = height
d = node('ui-hist-daily')
old = '<table class="mp-hist-table" ng-if="msg.payload.length">'
new = '<div class="mp-hist-scroll"><table class="mp-hist-table" ng-if="msg.payload.length">'
if old not in d['format']: raise SystemExit('daily table anchor missing')
d['format'] = d['format'].replace(old, new, 1)
old = '</table>\n<p class="mp-hist-foot"'
new = '</table></div>\n<p class="mp-hist-foot"'
if old not in d['format']: raise SystemExit('daily close anchor missing')
d['format'] = d['format'].replace(old, new, 1)
h = node('ui-hist-hourly')
h['format'] = '<div class="mp-root mp-hist mp-hist-hourly">\n<p class="mp-hist-note" ng-if="msg.payload.note">{{msg.payload.note}}</p>\n<div class="mp-hist-empty" ng-if="!msg.payload.rows.length && !msg.payload.skipped"><strong>Kh\u00f4ng c\u00f3 d\u1eef li\u1ec7u theo gi\u1edd</strong><span>Kho\u1ea3ng >48 gi\u1edd \u1ea9n t\u1ed5ng h\u1ee3p gi\u1edd; ch\u1ecdn kho\u1ea3ng ng\u1eafn h\u01a1n.</span></div>\n<div class="mp-hist-scroll hourly" ng-if="msg.payload.rows.length"><table class="mp-hist-table">\n<caption class="mp-sr-only">L\u1ecbch s\u1eed theo gi\u1edd Vi\u1ec7t Nam; gram ch\u1ec9 c\u1ed9ng c\u00e1c c\u1eef \u0111o \u0111\u01b0\u1ee3c.</caption>\n<thead><tr><th scope="col">Gi\u1edd VN</th><th scope="col" class="num">C\u1eef</th><th scope="col" class="num">Gram \u0111o</th><th scope="col" class="num">Thi\u1ebfu</th></tr></thead>\n<tbody><tr ng-repeat="r in msg.payload.rows"><th scope="row"><span class="mp-hist-date">{{r.hour_label || r.hour_local}}</span></th><td class="num" data-label="C\u1eef">{{r.completed}}</td><td class="num" data-label="Gram \u0111o"><span class="mp-gram" ng-class="{missing: r.grams === null}">{{r.grams_text}}<small ng-if="r.grams !== null"> g</small></span></td><td class="num" data-label="Thi\u1ebfu"><span class="mp-count" ng-class="{warn: r.missing > 0}">{{r.missing}}</span></td></tr></tbody>\n</table></div>\n<p class="mp-hist-foot">Gram \u0111o ch\u1ec9 c\u1ed9ng c\u1eef c\u00f3 s\u1ed1 \u0111o h\u1ee3p l\u1ec7; c\u1eef thi\u1ebfu s\u1ed1 \u0111o hi\u1ec3n th\u1ecb \u201c\u2014\u201d.</p>\n</div>'
err = node('ui-hist-error')
err['type'] = 'ui_template'
err['format'] = '<p class="mp-status" role="status" aria-live="polite" ng-class="{error: msg.payload}">{{msg.payload}}</p>'
err['storeOutMessages'] = True
err['fwdInMessages'] = False
err['resendOnRefresh'] = True
err['templateScope'] = 'local'
err['className'] = ''
# CSS additions for scroll/aria/status; keep tokens/fonts
t = node('mp-theme')
css = """.mp-hist{display:flex;flex-direction:column;height:100%;min-height:0}
.mp-hist-scroll{flex:1 1 auto;min-height:0;max-height:none;overflow:auto;border:1px solid var(--mh-line);border-radius:9px;background:var(--mh-white)}
.mp-hist-scroll.hourly{flex:1 1 auto;min-height:0;max-height:none}
.mp-hist-scroll .mp-hist-table{min-width:0}
.mp-hist-foot{flex:0 0 auto}
.mp-status{flex:0 0 auto;margin:8px 0 0;padding:8px 10px;border-radius:8px;background:var(--mh-paper);color:var(--mh-ink);font-size:12px;line-height:1.45}
.mp-status.error{background:var(--mh-ember-soft);color:var(--mh-ember)}
@media(max-width:650px){.mp-hist{height:auto;min-height:0}.mp-hist-scroll,.mp-hist-scroll.hourly{max-height:260px;overflow:auto;border:0}.mp-hist-foot{flex:0 0 auto}}
"""
if '.mp-hist-scroll{' not in t['format']:
    t['format'] = t['format'].replace('</style>', css + '</style>', 1)

OUT.write_text(json.dumps(flow, indent=2, ensure_ascii=False) + '\n')
changed = ['fn-hist-range-query','fn-hist-ui-result','ui-hist-daily','ui-hist-hourly','ui-hist-error','ui-hist-today','ui-hist-week','mp-theme']
meta = {'base': str(BASE), 'out': str(OUT), 'nodes': len(flow), 'changed_ids': changed}
(HERE / 'apply-meta.json').write_text(json.dumps(meta, indent=2) + '\n')
print(json.dumps(meta))
