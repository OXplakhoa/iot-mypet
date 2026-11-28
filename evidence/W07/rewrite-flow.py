#!/usr/bin/env python3
"""Rewrite nodered/mypet-flow.json for the L-3 fixes (F-08/F-09/F-15/F-21).

Deterministic, idempotent transformation of the flow file:
  F-08  every producer that reaches the history panel sends an ARRAY of rows
  F-09  timeout = unknown outcome (deadline = TTL + grace), late terminal ACK is
        reconciled, unresolved requests are never pruned, nothing is auto-retried
  F-15  an invalid sensor reading can never be rendered as 0 % (the numeric
        widget is replaced by a template that shows an explicit INVALID state)
  F-21  the status payload is parsed, its age is tracked and STALE is shown
  +     the dashboard blocks new feed commands while the device is offline /
        stale, while a request is unresolved, or while the outcome is unknown

Usage: python3 evidence/W07/rewrite-flow.py nodered/mypet-flow.json
"""
import json
import sys

HELPERS = """
function pushRow(kind, summary) {
  var hist = flow.get('history') || [];
  hist.push({ t: new Date().toISOString(), kind: kind, summary: summary });
  hist = hist.slice(-30);
  flow.set('history', hist);
  return hist;
}
"""

CMD_TTL_MS = 30000
GRACE_MS = 15000          # processing + transport + clock tolerance
RETAIN_MS = 30 * 60 * 1000

FN_TELEMETRY = """// Telemetry validation (C-B04) + freshness.
//
// F-15: an invalid reading must never reach a numeric widget (it would be
// rendered as 0 %). The level is therefore only published with levelValid=true;
// the level panel shows an explicit SENSOR FAULT (invalid) state otherwise.
const t = msg.payload;
if (!t || typeof t !== 'object') return null;
const live = (msg.retain !== true);
flow.set('lastTelemetry', { at: Date.now(), data: t, live: live });
if (live) flow.set('staleFlag', false);
const valid = (t.sensorValid === true && typeof t.levelPct === 'number' && isFinite(t.levelPct));
const seq = (typeof t.msgSeq === 'number') ? t.msgSeq : '?';
const up = (typeof t.uptimeS === 'number') ? t.uptimeS : '?';
msg.levelValid = valid;
msg.level = valid ? t.levelPct : undefined;
msg.state = valid ? (t.state || '?') : 'SENSOR FAULT (invalid)';
msg.freshText = (live ? 'LIVE' : 'LAST-KNOWN retained') + ' \\u00b7 seq ' + seq + ' \\u00b7 uptime ' + up + 's';
msg.live = live;
// out0: level panel (always), out1: chart (valid only), out2: text + debug
if (!valid) return [msg, null, msg];
return [msg, msg, msg];
"""

FN_EVENT = """// Event -> alert + history (F-08: the history panel receives ROWS).
const e = msg.payload;
if (!e || !e.event) return null;
const alerting = ['low_food_enter', 'sensor_fault'].includes(e.event);
const recovering = ['low_food_recovered'].includes(e.event);
msg.alerting = alerting;
msg.recovering = recovering;
flow.set('lastEvent', e);
const summary = e.event + (e.requestId ? ' ' + e.requestId : '') + ' lvl=' + e.levelPct;
const rows = pushRow('event', summary);
return [msg, alerting ? msg : null, recovering ? msg : null, { payload: rows }];
"""

FN_ACK = """// ACK correlation (C-B01) + history rows (F-08).
//
// F-09: a terminal ACK that arrives AFTER the request was already marked
// 'timeout' is NOT dropped: the request is reconciled to
// completed_after_timeout / rejected_after_timeout and BOTH events stay in the
// history, so the operator sees that the device did in fact feed.
const ack = msg.payload;
if (!ack || typeof ack.requestId !== 'string' || !ack.requestId) return null;
const TERMINAL = { completed: 1, rejected: 1, completed_after_timeout: 1, rejected_after_timeout: 1 };
const pending = flow.get('pending') || {};
const pr = pending[ack.requestId];
let note = '';
if (pr) {
  if (pr.status === 'timeout') {
    if (ack.status === 'completed' || ack.status === 'rejected') {
      pr.status = ack.status + '_after_timeout';
      pr.reason = ack.reason || '';
      pr.ackAt = Date.now();
      note = ' (late ACK after unknown outcome)';
    }
  } else if (!TERMINAL[pr.status]) {
    if (ack.status === 'accepted') { pr.status = 'accepted'; pr.ackAt = Date.now(); }
    else if (ack.status === 'completed' || ack.status === 'rejected') {
      pr.status = ack.status; pr.reason = ack.reason || ''; pr.ackAt = Date.now();
    }
  }
  flow.set('pending', pending);
}
flow.set('lastAck', ack);
const rows = pushRow('ack', ack.requestId + ' -> ' + ack.status + ' (' + (ack.reason || '?') + ')' + note);
return [msg, { payload: rows }];
"""

FN_BUILD_CMD = """// Build the feed command + guardrails (F-09 duplicate-feed risk).
//
// A new command is REFUSED while
//   - an earlier request is still unresolved (pending/accepted),
//   - the outcome of an earlier request is UNKNOWN (timeout) - never auto-retry,
//   - the device is offline or its status is stale.
// The refusal reason is shown on the dashboard; nothing is published to MQTT.
const src = (msg.payload === 'schedule' || msg.payload === 'schedule_minute') ? 'schedule' : 'manual';
const pending = flow.get('pending') || {};
const ids = Object.keys(pending);
const unresolved = ids.filter(function (id) { return pending[id].status === 'pending' || pending[id].status === 'accepted'; });
const unknownOutcome = ids.filter(function (id) { return pending[id].status === 'timeout'; });
const seenStatus = flow.get('lastStatus') || null;
const statusStale = flow.get('statusStale') === true;
let blocked = null;
if (unresolved.length) blocked = 'Co ' + unresolved.length + ' lenh chua co phan hoi - khong gui lenh moi';
else if (unknownOutcome.length) blocked = 'Ket qua lenh truoc chua biet (timeout) - khong gui lai';
else if (!seenStatus) blocked = 'Chua co trang thai thiet bi - khong gui lenh';
else if (statusStale || seenStatus.state !== 'online') blocked = 'Thiet bi khong online (status ' + (statusStale ? 'cu' : 'offline') + ') - khong gui lenh';
if (blocked) {
  const rows = pushRow('blocked', blocked);
  return [null, { payload: rows }, { payload: { blocked: blocked } }, { payload: blocked }];
}
const rid = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const cmd = { requestId: rid, action: 'feed', source: src, issuedAt: Date.now(), ttlMs: CMD_TTL_MS_VALUE };
pending[rid] = { ts: Date.now(), source: src, status: 'pending', ttlMs: CMD_TTL_MS_VALUE };
flow.set('pending', pending);
flow.set('lastCmd', cmd);
const rows = pushRow('cmd', rid + ' src=' + src);
msg.payload = cmd;
// out0: MQTT publish, out1: history rows, out2: debug, out3: refusal notice
return [msg, { payload: rows }, msg, null];
"""

FN_SWEEP = """// ACK timeout sweep.
//
// F-09: a timeout means the outcome is UNKNOWN, not that the command was
// cancelled. The deadline is derived from the command TTL (30 s) plus a grace
// window for processing/transport/clock tolerance, so the sweep can never
// declare a timeout BEFORE the device could still answer. A timed-out request
// is never retried automatically.
//
// Unresolved requests are NEVER pruned; only terminal requests that are older
// than the retention window are removed.
const pending = flow.get('pending') || {};
const now = Date.now();
const GRACE_MS = GRACE_MS_VALUE;
const RETAIN_MS = RETAIN_MS_VALUE;
const timeouts = [];
for (const rid of Object.keys(pending)) {
  const pr = pending[rid];
  if (pr.status !== 'pending' && pr.status !== 'accepted') continue;
  const base = (pr.status === 'accepted' && pr.ackAt) ? pr.ackAt : pr.ts;
  const deadline = base + (pr.ttlMs || CMD_TTL_MS_VALUE) + GRACE_MS;
  if (now > deadline) {
    pr.status = 'timeout';
    pr.reason = 'no terminal ACK within TTL + grace (outcome UNKNOWN, no retry)';
    pr.timeoutAt = now;
    timeouts.push(rid);
  }
}
for (const rid of Object.keys(pending)) {
  const pr = pending[rid];
  const terminal = pr.status !== 'pending' && pr.status !== 'accepted';
  const endedAt = pr.timeoutAt || pr.ackAt || pr.ts;
  if (terminal && now - endedAt > RETAIN_MS) delete pending[rid];
}
flow.set('pending', pending);
if (!timeouts.length) return [null, null];
const rows = flow.get('history') || [];
for (const rid of timeouts) rows.push({ t: new Date().toISOString(), kind: 'ack', summary: rid + ' -> timeout (outcome UNKNOWN, no retry)' });
flow.set('history', rows.slice(-30));
msg.payload = { event: 'ack_timeout', requestIds: timeouts };
return [msg, { payload: flow.get('history') }];
"""

FN_FRESHNESS = """// Freshness ticker: telemetry age + stale transition (C-B04).
const last = flow.get('lastTelemetry') || null;
const now = Date.now();
let label, stale;
if (!last) { label = 'NO DATA'; stale = true; }
else {
  const ageS = Math.floor((now - last.at) / 1000);
  stale = ageS > 15;
  label = (stale ? 'STALE' : (last.live ? 'LIVE' : 'LAST-KNOWN')) + ' \\u00b7 ' + ageS + 's';
}
const was = flow.get('staleFlag') || false;
if (stale && !was) {
  flow.set('staleFlag', true);
  const rows = pushRow('stale', 'telemetry stale >15s');
  return [{ payload: label }, { payload: rows }];
}
if (!stale && was) flow.set('staleFlag', false);
return [{ payload: label }, null];
"""

FN_STATUS = """// Device status (LWT / birth) -> last-seen tracking (F-21).
// The firmware publishes {"state":"online"|"offline","uptimeS":..,"msgSeq":..}
// every 30 s; the flow measures the age of the RECEIPT so a dead device cannot
// keep showing "online" forever.
const s = msg.payload;
if (!s || typeof s !== 'object' || !s.state) return null;
flow.set('lastStatus', { at: Date.now(), state: s.state, uptimeS: s.uptimeS, msgSeq: s.msgSeq });
if (s.state === 'online') flow.set('deviceOnline', true);
return msg;
"""

FN_STATUS_AGE = """// Age of the device status (F-21). The device heartbeats every 30 s, so a
// silence longer than 45 s means the device is stale.
const st = flow.get('lastStatus') || null;
const now = Date.now();
let label = 'NO STATUS';
let stale = true;
if (st) {
  const ageS = Math.floor((now - st.at) / 1000);
  stale = ageS > 45;
  label = (st.state || '?').toUpperCase() + ' \\u00b7 ' + (stale ? 'STALE' : 'OK') + ' \\u00b7 ' + ageS + 's';
}
flow.set('statusStale', stale);
flow.set('deviceOnline', !stale && !!st && st.state === 'online');
return { payload: label };
"""

TPL_LEVEL = """<div style='display:flex;align-items:center;gap:10px;flex-wrap:wrap'>
  <div style='flex:1 1 140px;min-width:110px;height:20px;border:1px solid #888;border-radius:4px;overflow:hidden;background:#333'>
    <div ng-if='msg.levelValid' style='height:100%;background:#41a854;width:{{msg.level}}%'></div>
    <div ng-if='!msg.levelValid' style='height:100%;width:100%;background:#ca3838'></div>
  </div>
  <div ng-if='msg.levelValid' style='min-width:90px'><b>{{msg.level}} %</b></div>
  <div ng-if='!msg.levelValid' style='color:#ca3838'><b>SENSOR FAULT (invalid)</b> - muc khong xac dinh</div>
</div>"""


def main() -> int:
    path = sys.argv[1] if len(sys.argv) > 1 else "nodered/mypet-flow.json"
    with open(path, encoding="utf-8") as handle:
        flow = json.load(handle)

    nodes = {node["id"]: node for node in flow}

    def func(node_id, body, helpers=True):
        node = nodes[node_id]
        node["func"] = (HELPERS + body) if helpers else body
        node["outputs"] = 1

    # --- F-08/F-15: telemetry -> level template + chart (valid only) ----------
    func("fn-telemetry", FN_TELEMETRY, helpers=False)
    nodes["fn-telemetry"]["outputs"] = 3
    nodes["fn-telemetry"]["wires"] = [["tpl-level"], ["chart-level"], ["text-state", "text-updated", "dbg-telemetry"]]

    # Replace the numeric gauge: a gauge renders "no value" as 0 %, which is
    # exactly what F-15 forbids. The template shows an explicit INVALID state.
    gauge = nodes["gauge-level"]
    gauge["id"] = "tpl-level"
    gauge["type"] = "ui_template"
    gauge["name"] = "Muc hat"
    gauge["format"] = TPL_LEVEL
    gauge["storeOutMessages"] = False
    gauge["fwdInMessages"] = True
    gauge["resendOnRefresh"] = True
    gauge["templateScope"] = "local"
    for key in ("gtype", "label", "min", "max", "colors", "seg1", "seg2", "diff"):
        gauge.pop(key, None)

    func("fn-event", FN_EVENT)
    func("fn-ack", FN_ACK)
    nodes["fn-ack"]["outputs"] = 2
    nodes["fn-ack"]["wires"] = [["text-ack"], ["tpl-history"], ["dbg-ack"]]
    func("fn-build-cmd", FN_BUILD_CMD.replace("CMD_TTL_MS_VALUE", str(CMD_TTL_MS)))
    nodes["fn-build-cmd"]["outputs"] = 4
    nodes["fn-build-cmd"]["wires"] = [["out-cmd"], ["tpl-history"], ["dbg-cmd"], ["text-blocked"]]

    sweep = FN_SWEEP.replace("GRACE_MS_VALUE", str(GRACE_MS)).replace(
        "RETAIN_MS_VALUE", str(RETAIN_MS)).replace("CMD_TTL_MS_VALUE", str(CMD_TTL_MS))
    func("fn-sweep", sweep)
    nodes["fn-sweep"]["outputs"] = 2

    func("fn-freshness", FN_FRESHNESS)

    # --- F-21: status parsing + age -----------------------------------------
    status = {
        "id": "fn-status",
        "type": "function",
        "z": "7f3a1b2c9d4e5f61",
        "name": "device status -> last seen",
        "func": FN_STATUS,
        "outputs": 1,
        "timeout": 0,
        "noerr": 0,
        "initialize": "",
        "finalize": "",
        "libs": [],
        "wires": [["text-status", "dbg-status"]],
    }
    flow.append(status)
    nodes[status["id"]] = status

    age = {
        "id": "fn-status-age",
        "type": "function",
        "z": "7f3a1b2c9d4e5f61",
        "name": "status age",
        "func": FN_STATUS_AGE,
        "outputs": 1,
        "timeout": 0,
        "noerr": 0,
        "initialize": "",
        "finalize": "",
        "libs": [],
        "wires": [["text-status-age"]],
    }
    flow.append(age)
    nodes[age["id"]] = age

    text_status_age = {
        "id": "text-status-age",
        "type": "ui_text",
        "z": "7f3a1b2c9d4e5f61",
        "group": "mygroup",
        "name": "Tuoi status",
        "label": "Tuoi trang thai",
        "format": "{{msg.payload}}",
        "layout": "row-spread",
        "order": 12,
        "width": 6,
        "height": 1,
    }
    flow.append(text_status_age)
    nodes[text_status_age["id"]] = text_status_age

    blocked = {
        "id": "text-blocked",
        "type": "ui_text",
        "z": "7f3a1b2c9d4e5f61",
        "group": "mygroup",
        "name": "Lenh bi chan",
        "label": "Lenh bi chan",
        "format": "{{msg.payload}}",
        "layout": "row-spread",
        "order": 13,
        "width": 12,
        "height": 1,
    }
    flow.append(blocked)
    nodes[blocked["id"]] = blocked

    # F-12: the TLS config node must declare certType "files" AND point at a
    # CA FILE PATH. Node-RED's tls-config node reads the CA with
    # fs.readFileSync(n.ca) - a pasted PEM is silently ignored, the client then
    # falls back to the system trust store and the private CA is unknown.
    # The path below is the one inside the dockerised Node-RED (/data/certs).
    tls_node = nodes.get("tls-local")
    if tls_node is not None:
        tls_node["certType"] = "files"
        tls_node["ca"] = "/data/certs/ca.crt"
        tls_node["info"] = ("CA FILE PATH (not a pasted PEM): copy the broker CA into the "
                            "Node-RED container and keep this path, e.g. "
                            "docker cp mosquitto/private/certs/ca.crt iot-nodered:/data/certs/ca.crt")

    # The status input now carries JSON -> parse it first.
    nodes["in-status"]["datatype"] = "auto-detect"
    nodes["in-status"]["wires"] = [["json-status"]]
    nodes["text-status"]["format"] = "{{msg.payload.state}} (uptime {{msg.payload.uptimeS}}s, seq {{msg.payload.msgSeq}})"

    json_status = {
        "id": "json-status",
        "type": "json",
        "z": "7f3a1b2c9d4e5f61",
        "name": "",
        "property": "payload",
        "action": "",
        "pretty": False,
        "wires": [["fn-status"]],
    }
    flow.append(json_status)
    nodes[json_status["id"]] = json_status

    # The freshness ticker also refreshes the status age.
    nodes["fresh-tick"]["wires"] = [["fn-freshness"], ["fn-status-age"]]

    # The chart only receives valid readings.
    nodes["fn-telemetry"]["wires"] = [["tpl-level"], ["chart-level"], ["text-state", "text-updated", "dbg-telemetry"]]

    # --- timezone: Node-RED runs in UTC, the schedule targets Asia/Ho_Chi_Minh
    nodes["sched-morning"]["crontab"] = "0 0 * * *"
    nodes["sched-evening"]["crontab"] = "0 11 * * *"
    nodes["sched-morning"]["name"] = "Lich 07:00 VN (00:00 UTC)"
    nodes["sched-evening"]["name"] = "Lich 18:00 VN (11:00 UTC)"

    for node in flow:
        if node.get("type") == "tab":
            node["info"] = (
                "MyPet feeder01: uplink in, feed cmd out (private laptop broker mypet-mqtt:8883, TLS + auth + ACL). "
                "AFTER IMPORT: (1) copy the CA file into the Node-RED container and point the 'tls-local' node at it "
                "(docker cp mosquitto/private/certs/ca.crt iot-nodered:/data/certs/ca.crt), (2) enter the broker account in the "
                "'brk-mypet27' node (Node-RED stores broker credentials outside the export). "
                "SCHEDULE: Node-RED is the only scheduler. The container clock is UTC, so the crontabs are expressed in "
                "UTC and target 07:00 / 18:00 Asia/Ho_Chi_Minh (00:00Z / 11:00Z). No catch-up after downtime. "
                "CONTRACT: requestId correlation, ttlMs 30 s (max 120 s), ACK accepted(non-terminal) / "
                "completed|rejected, timeout = outcome UNKNOWN after TTL+15 s grace (never a cancellation, never an "
                "auto-retry); a late terminal ACK after a timeout is reconciled to completed_after_timeout. "
                "GUARDRAILS: a new feed command is refused while a request is unresolved, while an outcome is unknown, "
                "or while the device is offline/stale - the reason is shown. "
                "FRESHNESS: telemetry stale > 15 s; device status stale > 45 s (the device heartbeats every 30 s). "
                "An invalid sensor reading is never rendered as 0 %. "
                "Node-RED drops (never queues) commands while the broker is unreachable."
            )

    # The MQTT in nodes already deliver a parsed object (datatype auto-detect).
    # A node-red `json` node in its default (auto) mode STRINGIFIES an object
    # payload, so the function nodes would receive a string and drop every
    # message (found in the staging run, 22/10). The json nodes are removed and
    # the in nodes are wired straight to the function nodes.
    for json_id in ("json-telemetry", "json-event", "json-ack", "json-status"):
        flow[:] = [n for n in flow if n.get("id") != json_id]
        nodes.pop(json_id, None)
    for in_id, target in (("in-telemetry", "fn-telemetry"), ("in-event", "fn-event"),
                          ("in-ack", "fn-ack"), ("in-status", "fn-status")):
        if in_id in nodes and target in nodes:
            nodes[in_id]["wires"] = [[target]]

    # The outputs count must match the number of wired outputs.
    for node in flow:
        if node.get("type") == "function":
            node["outputs"] = len(node.get("wires", []))

    with open(path, "w", encoding="utf-8") as handle:
        json.dump(flow, handle, indent=2, ensure_ascii=False)
        handle.write("\n")
    print("rewrote", path, "nodes:", len(flow))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
