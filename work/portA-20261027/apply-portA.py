#!/usr/bin/env python3
"""Build the Port A UI candidate and deploy it to the existing test stage.

No production files, no schema change. The stage flow is /tmp/stage-flows.json
from the currently held testbed stage; the source candidate is the reviewed
132-node flow with only the history templates, theme CSS and history result
mapping changed.
"""
from __future__ import annotations

import json
import pathlib
import sys
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parents[2]
SOURCE = ROOT / "work/hooks-stage-20261026/real-flows-range-ui-fixed.json"
STAGE = pathlib.Path("/tmp/stage-flows.json")
CANDIDATE = ROOT / "work/hooks-stage-20261026/real-flows-range-ui-fixed-portA.json"
STAGE_OUT = pathlib.Path("/tmp/stage-flows-portA.json")
CREDS = ROOT / "mosquitto/private/demo-credentials.txt"

HISTORY_CSS = """
/* === Port A: Lịch sử cân ledger === */
.mp-hist{--mh-ink:#22201C;--mh-muted:#6F685C;--mh-line:#DED3BF;--mh-line-strong:#C9BBA3;--mh-pine:#23584C;--mh-pine-soft:#E2EEE7;--mh-pine-ink:#1B463D;--mh-ember:#8F3F24;--mh-ember-soft:#F5E2D8;--mh-paper:#FBF7EF;--mh-white:#FFFDF8;--mh-brass:#C9A227;color:var(--mh-ink);font-family:var(--mp-font-ui);padding:2px 2px 0}
.mp-hist *{box-sizing:border-box}
.mp-hist-note{font-size:11px;line-height:1.55;color:var(--mh-muted);margin:0 0 8px}
.mp-sr-only{position:absolute!important;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0}
.mp-hist-empty{padding:28px 16px;text-align:center;background:var(--mh-white);border:1px dashed var(--mh-line-strong);border-radius:10px;color:var(--mh-muted)}
.mp-hist-empty strong{display:block;color:var(--mh-ink);font:700 17px/1.3 var(--mp-font-display);margin-bottom:4px}
.mp-hist-empty span{display:block;font-size:12px;line-height:1.5}
.mp-hist-table{width:100%;border-collapse:separate;border-spacing:0;font-size:13px;color:var(--mh-ink);background:transparent}
.mp-hist-table thead th{font:700 10.5px/1.3 var(--mp-font-ui);color:var(--mh-muted);text-align:left;padding:9px 10px;border-bottom:1px solid var(--mh-brass);background:var(--mh-paper);position:sticky;top:0;z-index:1;white-space:nowrap}
.mp-hist-table thead th.num{text-align:right}
.mp-hist-table tbody th{font:600 13px/1.35 var(--mp-font-display);color:var(--mh-ink);text-align:left;padding:12px 10px;border-bottom:1px solid var(--mh-line);background:var(--mh-white);white-space:nowrap}
.mp-hist-table tbody td{padding:12px 10px;border-bottom:1px solid var(--mh-line);background:var(--mh-white);vertical-align:middle;color:var(--mh-ink)}
.mp-hist-table tbody td.num{text-align:right;font-variant-numeric:tabular-nums}
.mp-hist-table tbody tr:hover th,.mp-hist-table tbody tr:hover td{background:#F8F1E4}
.mp-hist-date{font-family:var(--mp-font-display);letter-spacing:0}
.mp-gram{font:700 20px/1 var(--mp-font-ui);font-variant-numeric:tabular-nums;color:var(--mh-ink)}
.mp-gram small{font-size:10.5px;font-weight:600;color:var(--mh-muted);margin-left:2px}
.mp-gram.missing{color:var(--mh-ember);font-weight:700}
.mp-count{display:inline-flex;min-width:24px;justify-content:center;padding:2px 6px;border-radius:6px;font:600 12px/1.3 var(--mp-font-ui);background:var(--mh-paper);color:var(--mh-muted)}
.mp-count.warn{background:var(--mh-ember-soft);color:var(--mh-ember)}
.mp-hist-foot{font-size:10.5px;color:var(--mh-muted);margin:10px 2px 0;line-height:1.5}
@media(max-width:650px){
.mp-hist{padding:0}
.mp-hist-table thead{display:none}
.mp-hist-table,.mp-hist-table tbody,.mp-hist-table tr,.mp-hist-table th,.mp-hist-table td{display:block}
.mp-hist-table tbody tr{display:grid;grid-template-columns:1fr 1fr;gap:6px 12px;padding:12px 0;border-bottom:1px solid var(--mh-line)}
.mp-hist-table tbody th{grid-column:1/-1;padding:0 0 2px;border:0;background:transparent;font-size:13.5px}
.mp-hist-table tbody td{border:0;padding:0;background:transparent;text-align:left!important}
.mp-hist-table tbody td.num{text-align:left}
.mp-hist-table tbody td::before{content:attr(data-label);display:block;font:600 9.5px/1.3 var(--mp-font-ui);color:var(--mh-muted);margin-bottom:2px}
.mp-hist-table tbody td:nth-child(3){text-align:right!important}
.mp-hist-table tbody td:nth-child(5){text-align:right!important}
.mp-gram{font-size:22px}
.mp-hist-note{font-size:10.5px}
}
"""

DAILY = """<div class="mp-root mp-hist">
<p class="mp-hist-note" ng-if="msg.payload.length">Gram chỉ cộng các cữ đo được; “—” là thiếu số đo.</p>
<div class="mp-hist-empty" ng-if="!msg.payload.length"><strong>Chưa có cữ trong khoảng này</strong><span>Thử xem 7 ngày hoặc chọn khoảng khác. Cữ mới sẽ xuất hiện sau khi máy ghi xong.</span></div>
<table class="mp-hist-table" ng-if="msg.payload.length">
<caption class="mp-sr-only">Lịch sử cân theo ngày; gram chỉ cộng các cữ có số đo hợp lệ.</caption>
<thead><tr><th scope="col">Ngày</th><th scope="col" class="num">Cữ</th><th scope="col" class="num">Gram đo</th><th scope="col" class="num">Thiếu</th><th scope="col" class="num">Trễ</th></tr></thead>
<tbody><tr ng-repeat="r in msg.payload"><th scope="row"><span class="mp-hist-date">{{r.day_label || r.day_local}}</span></th><td class="num" data-label="Cữ">{{r.completed}}</td><td class="num" data-label="Gram đo"><span class="mp-gram" ng-class="{missing: r.grams === null}">{{r.grams_text}}<small ng-if="r.grams !== null"> g</small></span></td><td class="num" data-label="Thiếu"><span class="mp-count" ng-class="{warn: r.missing > 0}">{{r.missing}}</span></td><td class="num" data-label="Trễ"><span class="mp-count" ng-class="{warn: r.approx > 0}">{{r.approx}}</span></td></tr></tbody>
</table>
<p class="mp-hist-foot" ng-if="msg.payload.length">Gram đo chỉ cộng cữ có số đo hợp lệ. Cữ thiếu số đo không bị tính là 0 g.</p>
</div>"""

HOURLY = """<div class="mp-root mp-hist mp-hist-hourly">
<p class="mp-hist-note" ng-if="msg.payload.length">Tổng hợp theo giờ Việt Nam; gram chỉ cộng các cữ đo được.</p>
<div class="mp-hist-empty" ng-if="!msg.payload.length"><strong>Chưa có cữ trong khoảng này</strong><span>Thử xem 7 ngày hoặc chọn khoảng khác.</span></div>
<table class="mp-hist-table" ng-if="msg.payload.length">
<caption class="mp-sr-only">Lịch sử cân theo giờ Việt Nam; gram chỉ cộng các cữ có số đo hợp lệ.</caption>
<thead><tr><th scope="col">Giờ VN</th><th scope="col" class="num">Cữ</th><th scope="col" class="num">Gram đo</th><th scope="col" class="num">Thiếu</th></tr></thead>
<tbody><tr ng-repeat="r in msg.payload"><th scope="row"><span class="mp-hist-date">{{r.hour_label || r.hour_local}}</span></th><td class="num" data-label="Cữ">{{r.completed}}</td><td class="num" data-label="Gram đo"><span class="mp-gram" ng-class="{missing: r.grams === null}">{{r.grams_text}}<small ng-if="r.grams !== null"> g</small></span></td><td class="num" data-label="Thiếu"><span class="mp-count" ng-class="{warn: r.missing > 0}">{{r.missing}}</span></td></tr></tbody>
</table>
<p class="mp-hist-foot" ng-if="msg.payload.length">Gram đo chỉ cộng cữ có số đo hợp lệ; cữ thiếu số đo hiển thị “—”.</p>
</div>"""


def load(path):
    data = json.loads(path.read_text())
    if isinstance(data, dict) and isinstance(data.get("flows"), list):
        data = data["flows"]
    if not isinstance(data, list):
        raise SystemExit(f"not a node array: {path}")
    return data


def by_id(nodes, node_id):
    for node in nodes:
        if node.get("id") == node_id:
            return node
    raise SystemExit(f"missing node {node_id}")


def update_theme(value):
    value = value.replace(
        ":root{--mp-ink:",
        ':root{--mp-font-ui:"Avenir Next","SF Pro Text","Segoe UI","Helvetica Neue",Arial,sans-serif;--mp-font-display:Georgia,"Times New Roman",serif;--mp-ink:',
        1,
    )
    value = value.replace("font-family:'Avenir Next','Segoe UI',sans-serif", "font-family:var(--mp-font-ui)")
    value = value.replace("font-weight:650", "font-weight:700")
    value = value.replace("font-weight:750", "font-weight:700")
    value = value.replace("font-weight:720", "font-weight:700")
    if "</style>" not in value:
        raise SystemExit("theme has no </style>")
    return value.replace("</style>", HISTORY_CSS + "</style>", 1)


def update_history_function(func):
    old_sum = "function sum(rows, key) { return rows.reduce(function (s, r) { return s + num(r[key]); }, 0); }"
    if old_sum not in func:
        raise SystemExit("sum helper not found")
    helpers = """
function gramsOf(value) { if (value === null || value === undefined || value === '') return null; const n = Number(value); return Number.isFinite(n) ? n : null; }
function vnDayLabel(value) {
  const s = String(value || '');
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return s;
  try {
    return new Intl.DateTimeFormat('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date(m[1] + '-' + m[2] + '-' + m[3] + 'T00:00:00+07:00'));
  } catch (e) { return m[3] + '/' + m[2] + '/' + m[1]; }
}
function vnHourLabel(value) {
  const s = String(value || '');
  const m = /^(\d{4})-(\d{2})-(\d{2}) (\d{2})$/.exec(s);
  return m ? (m[3] + '/' + m[2] + ' · ' + m[4] + 'h') : s;
}
function displayGrams(grams, missing, completed) {
  const g = gramsOf(grams);
  if (g === null || g === 0) return (num(missing) > 0 || num(completed) === 0) ? '—' : '0,0 g';
  return g.toFixed(1).replace('.', ',') + ' g';
}
"""
    func = func.replace(old_sum, old_sum + helpers, 1)
    old_daily = """const dailyTable = daily.map(function (r) {
  return { day_local: r.day_local, completed: r.completed || 0, grams: r.grams_sum || 0, missing: r.missing || 0, approx: r.approx_time || 0 };
});"""
    new_daily = """const dailyTable = daily.map(function (r) {
  const g = gramsOf(r.grams_sum);
  return { day_local: r.day_local, day_label: vnDayLabel(r.day_local), completed: num(r.completed), grams: g, grams_text: (g === null ? '—' : g.toFixed(1).replace('.', ',')), missing: num(r.missing), approx: num(r.approx_time) };
});"""
    if old_daily not in func:
        raise SystemExit("dailyTable block not found")
    func = func.replace(old_daily, new_daily, 1)
    old_hourly = """const hourlyTable = hourly.map(function (r) {
  return { hour_local: r.hour_local, completed: r.completed || 0, grams: r.grams_sum || 0, missing: r.missing || 0 };
});"""
    new_hourly = """const hourlyTable = hourly.map(function (r) {
  const g = gramsOf(r.grams_sum);
  return { hour_local: r.hour_local, hour_label: vnHourLabel(r.hour_local), completed: num(r.completed), grams: g, grams_text: (g === null ? '—' : g.toFixed(1).replace('.', ',')), missing: num(r.missing) };
});"""
    if old_hourly not in func:
        raise SystemExit("hourlyTable block not found")
    func = func.replace(old_hourly, new_hourly, 1)
    old_summary = """const todayText = todayPrefix + sum(hourly, 'completed') + ' cữ · ' + sum(hourly, 'grams_sum').toFixed(1) + ' g · thiếu ' + sum(hourly, 'missing');
const weekText = prefix + num(range.completed) + ' cữ · ' + num(range.grams_sum).toFixed(1) + ' g · thiếu ' + num(range.missing) + ' · late ' + num(range.approx_time);"""
    new_summary = """const todayKey = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const todayRow = daily.find(function (r) { return r.day_local === todayKey; }) || {};
const todayCompleted = num(todayRow.completed);
const todayMissing = num(todayRow.missing);
const todayText = todayPrefix + todayCompleted + ' cữ · ' + displayGrams(todayRow.grams_sum, todayMissing, todayCompleted) + ' · thiếu ' + todayMissing;
const weekText = prefix + num(range.completed) + ' cữ · ' + displayGrams(range.grams_sum, range.missing, range.completed) + ' · thiếu ' + num(range.missing) + ' · trễ ' + num(range.approx_time);"""
    if old_summary not in func:
        raise SystemExit("summary block not found")
    return func.replace(old_summary, new_summary, 1)


def transform(nodes):
    theme = by_id(nodes, "mp-theme")
    theme["format"] = update_theme(theme.get("format", ""))
    by_id(nodes, "ui-hist-daily")["format"] = DAILY
    by_id(nodes, "ui-hist-hourly")["format"] = HOURLY
    tick = by_id(nodes, "hist-ui-tick")
    tick["repeat"] = "30"
    tick["name"] = "history UI refresh 30s"
    by_id(nodes, "fn-hist-ui-result")["func"] = update_history_function(by_id(nodes, "fn-hist-ui-result").get("func", ""))
    return nodes


def deploy(flows):
    creds = {}
    if CREDS.exists():
        for line in CREDS.read_text().splitlines():
            if line.startswith("testcmd="):
                creds = {"stage-broker": {"user": "testcmd", "password": line.split("=", 1)[1]}}
                break
    body = json.dumps({"flows": flows, "credentials": creds}).encode()
    req = urllib.request.Request(
        "http://127.0.0.1:55537/flows",
        data=body,
        method="POST",
        headers={
            "Content-Type": "application/json",
            "Node-RED-API-Version": "v2",
            "Node-RED-Deployment-Type": "full",
        },
    )
    with urllib.request.urlopen(req, timeout=30) as response:
        print("deploy status", response.status)


def main():
    source = transform(load(SOURCE))
    CANDIDATE.write_text(json.dumps(source, ensure_ascii=False, indent=2) + "\n")
    stage = transform(load(STAGE))
    STAGE_OUT.write_text(json.dumps(stage, ensure_ascii=False, indent=2) + "\n")
    print("source nodes", len(source), "candidate", CANDIDATE)
    print("stage nodes", len(stage), "stage_out", STAGE_OUT)
    if "--no-deploy" not in sys.argv:
        deploy(stage)


if __name__ == "__main__":
    main()
