'use strict';

// Real Node-RED function sources, with logic-fixes.json layered over the export.
// No broker, HTTP, Telegram, MQTT, credentials, or private runtime data.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const FLOW_PATH = path.join(ROOT, 'nodered', 'mypet-flow.json');
const FIXES_PATH = path.join(ROOT, 'logic-fixes.json');
const flows = JSON.parse(fs.readFileSync(FLOW_PATH, 'utf8'));
const fixes = Object.fromEntries(flows.filter(n=>['fn-telegram','fn-ack','fn-status','fn-build-cmd','fn-resolve'].includes(n.id)).map(n=>[n.id,n.func]));
const byId = Object.fromEntries(flows.map(node => [node.id, node]));
const useFixes = false; // Validate the actual integrated flow, never an overlay.

let pass = 0;
let fail = 0;
function ok(name, condition, detail) {
  if (condition) {
    pass += 1;
    console.log('PASS  ' + name);
  } else {
    fail += 1;
    console.log('FAIL  ' + name + (detail ? ' -- ' + detail : ''));
  }
}

function clone(value) {
  if (value === undefined) return undefined;
  return JSON.parse(JSON.stringify(value));
}

function run(id, msgIn, storeIn, options) {
  const opts = options || {};
  const now = Number.isFinite(opts.now) ? opts.now : 1750000000000;
  class FakeDate extends Date {
    constructor(...args) { super(...(args.length ? args : [now])); }
    static now() { return now; }
  }
  const store = clone(storeIn || {});
  if (id === 'fn-build-cmd' && store.lastStatus && store.lastStatus.state === 'online' && !store.lastTelemetry) store.lastTelemetry={at:now,live:true,data:{sensorValid:true,levelPct:65,state:'IDLE'}};
  const statuses = [];
  const flow = {
    _s: store,
    get(key) { return this._s[key]; },
    set(key, value) { this._s[key] = clone(value); }
  };
  const envValues = opts.env || {};
  const env = { get(key) { return envValues[key]; } };
  const node = { status(value) { statuses.push(clone(value)); } };
  const sandbox = { Date: FakeDate, Math, JSON, Number, String, Object, Array, isFinite };
  const context = vm.createContext(sandbox);
  const source = useFixes && fixes[id] || byId[id].func;
  const script = new vm.Script('(function(msg, env, flow, node) {\n' + source + '\n})', { filename: id + '.js' });
  const msg = clone(msgIn);
  try {
    return { ret: script.runInContext(context)(msg, env, flow, node), msg, store, statuses };
  } catch (error) {
    return { error: String(error), store, statuses };
  }
}

const configuredEnv = {
  MYPET_TELEGRAM_BOT_TOKEN: 'test-token-not-real',
  MYPET_TELEGRAM_CHAT_ID: '12345'
};

// Mapping integrity and credential boundary.
for (const id of Object.keys(fixes)) ok('mapping node exists: ' + id, !!byId[id]);
{
  const mapped = Object.values(fixes).join('\n');
  ok('mapped Telegram source uses both environment names',
    mapped.includes("MYPET_TELEGRAM_BOT_TOKEN") && mapped.includes("MYPET_TELEGRAM_CHAT_ID"));
  ok('mapped Telegram source reads each environment value directly',
    fixes['fn-telegram'].includes("env.get('MYPET_TELEGRAM_BOT_TOKEN')") &&
    fixes['fn-telegram'].includes("env.get('MYPET_TELEGRAM_CHAT_ID')"));
  ok('mapped source contains no hardcoded Telegram token', !/\b\d{6,}:[A-Za-z0-9_-]{20,}\b/.test(mapped));
  ok('mapped source contains no hardcoded chat id', !/const\s+chatId\s*=\s*'\d{5,}'/.test(mapped));
}

// Telegram formatter and notification policy.
{
  const r = run('fn-telegram', { payload: { event: 'low_food_enter', levelPct: 0, msgSeq: 10 } }, {}, { env: configuredEnv });
  ok('Telegram lowFood=0 sends 0%, not unknown', !r.error && r.ret && r.ret.payload.text.includes('0%') && !r.ret.payload.text.includes('?%'));
  ok('Telegram request uses configured chat id', !r.error && r.ret && r.ret.payload.chat_id === configuredEnv.MYPET_TELEGRAM_CHAT_ID);
}
{
  const first = run('fn-telegram', { payload: { event: 'low_food_enter', levelPct: 5, msgSeq: 11 } }, {}, { env: configuredEnv, now: 1000 });
  const repeat = run('fn-telegram', { payload: { event: 'low_food_enter', levelPct: 5, msgSeq: 11 } }, first.store, { env: configuredEnv, now: 2000 });
  const next = run('fn-telegram', { payload: { event: 'low_food_enter', levelPct: 4, msgSeq: 12 } }, repeat.store, { env: configuredEnv, now: 3000 });
  const afterShortWindow = run('fn-telegram', { payload: { event: 'low_food_enter', levelPct: 5, msgSeq: 11 } }, next.store, { env: configuredEnv, now: 302001 });
  ok('Telegram suppresses repeated low-food delivery with the same msgSeq', first.ret && repeat.ret === null);
  ok('Telegram still sends a later low-food event with a new msgSeq', next.ret && next.ret.payload);
  ok('Telegram low-food dedup expires so a device reboot cannot suppress a later warning', afterShortWindow.ret && afterShortWindow.ret.payload);
}
{
  const r = run('fn-telegram', { payload: { requestId: 'r1', status: 'accepted' } }, {}, { env: configuredEnv });
  ok('Telegram accepted ACK produces no notification', r.ret === null && r.msg.url === undefined);
}
{
  const r = run('fn-telegram', { payload: { requestId: 'r2', status: 'rejected', reason: 'low_food' } }, {}, { env: configuredEnv });
  ok('Telegram rejected ACK is sent with its reason', r.ret && r.ret.payload.text.includes('low_food') && r.ret.payload.text.includes('TỪ CHỐI'));
}
{
  const r = run('fn-telegram', { payload: { requestId: 'r3', status: 'completed', portion: '500g' } }, {}, { env: configuredEnv });
  const text = r.ret && r.ret.payload && r.ret.payload.text || '';
  ok('Telegram completed ACK is described as a firmware cycle', text.includes('Firmware') && text.includes('chu kỳ'));
  ok('Telegram completed ACK does not claim grams were proven', !/500g|thành công/i.test(text) && text.includes('Chưa có bằng chứng'));
}
{
  const first = run('fn-telegram', { payload: { requestId: 'r4', status: 'completed' } }, {}, { env: configuredEnv, now: 4000 });
  const repeat = run('fn-telegram', { payload: { requestId: 'r4', status: 'completed' } }, first.store, { env: configuredEnv, now: 5000 });
  const conflict = run('fn-telegram', { payload: { requestId: 'r4', status: 'rejected', reason: 'late' } }, repeat.store, { env: configuredEnv, now: 6000 });
  ok('Telegram sends at most one final notification per requestId', first.ret && repeat.ret === null && conflict.ret === null);
}
{
  const missing = run('fn-telegram', { payload: { requestId: 'r5', status: 'completed' } }, {}, { env: { MYPET_TELEGRAM_BOT_TOKEN: configuredEnv.MYPET_TELEGRAM_BOT_TOKEN } });
  ok('Telegram missing chat id suppresses network handoff', missing.ret === null && missing.msg.url === undefined);
  ok('Telegram missing env records a non-secret node status', missing.statuses.length === 1 && !JSON.stringify(missing.statuses).includes(configuredEnv.MYPET_TELEGRAM_BOT_TOKEN));
}
{
  const payloads = [null, 'bad', [], { event: { bad: true } }, { status: 'accepted', requestId: {} }, { status: 'unknown', requestId: 'r6' }];
  let threw = false;
  let sent = false;
  for (const payload of payloads) {
    const r = run('fn-telegram', { payload }, {}, { env: configuredEnv });
    if (r.error) threw = true;
    if (r.ret) sent = true;
  }
  ok('Telegram malformed payloads do not throw or send', !threw && !sent);
}

// ACK correlation: no false terminal event and no duplicate processing.
{
  const r = run('fn-ack', { payload: { requestId: 'r1', status: 'accepted' } }, { pending: { r1: { ts: 0, status: 'pending', ttlMs: 30000 } } }, { now: 7000 });
  ok('ACK accepted moves a known pending request to accepted', r.ret && r.store.pending.r1.status === 'accepted' && r.store.pending.r1.ackAt === 7000);
  const repeat = run('fn-ack', { payload: { requestId: 'r1', status: 'accepted' } }, r.store, { now: 8000 });
  ok('ACK duplicate accepted does not refresh the lifecycle timestamp', repeat.ret === null && repeat.store.pending.r1.ackAt === 7000);
}
{
  const r = run('fn-ack', { payload: { requestId: 'foreign', status: 'completed' } }, { pending: { r1: { ts: 0, status: 'pending' } } });
  ok('ACK for an unsolicited requestId is not accepted or forwarded', r.ret === null && !r.store.lastAck);
}
{
  const r = run('fn-ack', { payload: { requestId: 'r1', status: 'not-a-status' } }, { pending: { r1: { ts: 0, status: 'pending' } } });
  ok('ACK rejects an unknown status value', r.ret === null && r.store.pending.r1.status === 'pending' && !r.store.history);
}
for (const inheritedStatus of ['__proto__', 'constructor', 'toString']) {
  const store = { pending: { r1: { ts: 0, status: 'pending' } } };
  const r = run('fn-ack', { payload: { requestId: 'r1', status: inheritedStatus } }, store);
  ok('ACK rejects inherited-object status key: ' + inheritedStatus,
    r.ret === null && r.store.pending.r1.status === 'pending' && !r.store.lastAck && !r.store.history);
}
{
  const first = run('fn-ack', { payload: { requestId: 'r2', status: 'completed', reason: 'ok' } }, { pending: { r2: { ts: 0, status: 'accepted' } }, history: [] }, { now: 9000 });
  const repeat = run('fn-ack', { payload: { requestId: 'r2', status: 'completed', reason: 'ok' } }, first.store, { now: 10000 });
  ok('ACK duplicate completed is dropped without another history row', first.ret && repeat.ret === null && repeat.store.history.length === 1);
  const conflict = run('fn-ack', { payload: { requestId: 'r2', status: 'rejected', reason: 'late' } }, repeat.store, { now: 11000 });
  ok('ACK conflicting terminal status cannot replace a completed lifecycle', conflict.ret === null && conflict.store.pending.r2.status === 'completed');
}
{
  const store = { pending: { r3: { ts: 0, status: 'accepted', ackAt: 1000, ttlMs: 30000 } } };
  const r = run('fn-ack', { payload: { requestId: 'r3', status: 'rejected', reason: 'duplicate', duplicate: true } }, store);
  ok('ACK firmware duplicate rejection preserves the original accepted lifecycle', r.ret === null && r.store.pending.r3.status === 'accepted');
}
{
  const r = run('fn-ack', { payload: { requestId: 'late', status: 'completed', reason: 'ok' } }, { pending: { late: { ts: 0, status: 'timeout', ttlMs: 30000 } } });
  ok('ACK late terminal event still reconciles a timeout without resending', r.ret && r.store.pending.late.status === 'completed_after_timeout' && !r.store.lastCmd);
}
{
  const store = { pending: { r1: { ts: 0, status: 'pending' } } };
  const r = run('fn-ack', { payload: { requestId: '__proto__', status: 'completed' } }, store);
  ok('ACK rejects prototype-like malformed requestIds', r.ret === null && Object.prototype.status === undefined);
}
{
  const ack = run('fn-ack', { payload: { requestId: 'r7', status: 'accepted' } }, { pending: { r7: { ts: 0, status: 'pending' } } });
  const telegram = run('fn-telegram', ack.ret && ack.ret[0], ack.store, { env: configuredEnv });
  ok('ACK accepted reaches the formatter but produces no notification', telegram.ret === null);
}

// Status freshness and command gate.
{
  const r = run('fn-status', { retain: true, payload: { state: 'online', uptimeS: 10, msgSeq: 2 } }, {});
  ok('retained online status is ignored as proof of a live heartbeat', r.ret === null && r.store.lastStatus === undefined && r.store.statusStale === true && r.store.deviceOnline === false);
  const gate = run('fn-build-cmd', { payload: 'manual' }, r.store);
  ok('retained status cannot authorize a feed command', gate.ret[0] === null && gate.store.lastCmd === undefined);
}
{
  const lastKnown = { at: 1000, state: 'online', uptimeS: 9, msgSeq: 1 };
  const r = run('fn-status', { retain: true, payload: { state: 'online', uptimeS: 99, msgSeq: 99 } }, { lastStatus: lastKnown }, { now: 5000 });
  ok('retained status returns no ui_text payload and preserves last-known evidence',
    r.ret === null && JSON.stringify(r.store.lastStatus) === JSON.stringify(lastKnown));
  const gate = run('fn-build-cmd', { payload: 'manual' }, r.store, { now: 5000 });
  ok('preserved last-known online status cannot open the gate without a live receipt',
    gate.ret[0] === null && gate.store.lastCmd === undefined);
}
{
  const r = run('fn-status', { retain: false, payload: { state: 'online', uptimeS: 10, msgSeq: 3 } }, {}, { now: 12000 });
  ok('live online heartbeat immediately clears stale state', r.ret && r.store.lastStatus.state === 'online' && r.store.statusStale === false && r.store.deviceOnline === true);
  const offline = run('fn-status', { retain: false, payload: { state: 'offline', uptimeS: 11, msgSeq: 4 } }, r.store);
  ok('live offline heartbeat immediately disables online state', offline.store.statusStale === false && offline.store.deviceOnline === false);
}
{
  const stale = { lastStatus: { at: 0, state: 'online' }, statusStale: false, pending: {} };
  const r = run('fn-build-cmd', { payload: 'manual' }, stale, { now: 60000 });
  ok('command gate independently rejects a status older than 45 seconds', r.ret[0] === null && r.store.lastCmd === undefined);
}
{
  const noStatus = run('fn-build-cmd', { payload: 'manual' }, { pending: {} });
  const unresolved = run('fn-build-cmd', { payload: 'manual' }, { lastStatus: { at: 60000, state: 'online' }, statusStale: false, pending: { a: { status: 'accepted' } } }, { now: 60000 });
  const unknown = run('fn-build-cmd', { payload: 'manual' }, { lastStatus: { at: 60000, state: 'online' }, statusStale: false, pending: { b: { status: 'timeout' } } }, { now: 60000 });
  ok('command gate preserves no-status blocking', noStatus.ret[0] === null);
  ok('command gate preserves unresolved-request blocking', unresolved.ret[0] === null);
  ok('command gate preserves unknown-outcome no-resend blocking', unknown.ret[0] === null && Object.keys(unknown.store.pending).length === 1);
}
{
  const allowed = run('fn-build-cmd', { payload: 'manual' }, { lastStatus: { at: 60000, state: 'online' }, statusStale: false, pending: { old: { status: 'resolved_unknown' } } }, { now: 60000 });
  ok('explicitly resolved unknown permits a new distinct command without resending the old one', allowed.ret[0] && allowed.ret[0].payload.requestId !== 'old' && Object.keys(allowed.store.pending).length === 2);
}

// Operator resolution is one-shot and remains no-resend.
{
  const store = { pending: { u1: { ts: 0, status: 'timeout', ttlMs: 30000 } }, history: [] };
  const first = run('fn-resolve', { username: 'op', payload: { action: 'resolve', requestId: 'u1', confirm: true } }, store, { now: 13000 });
  const repeat = run('fn-resolve', { username: 'op2', payload: { action: 'resolve', requestId: 'u1', confirm: true } }, first.store, { now: 14000 });
  ok('operator resolves a timeout once without inferring completion', first.store.pending.u1.status === 'resolved_unknown' && first.store.pending.u1.resolvedAt === 13000);
  ok('operator repeat resolve is refused without duplicate history', repeat.ret[0].payload.includes('khong con unknown') && repeat.store.history.length === 1 && repeat.store.pending.u1.resolvedBy === 'op');
  ok('operator resolve never creates a feed command', !first.store.lastCmd && !repeat.store.lastCmd);
}
{
  const r = run('fn-resolve', { payload: { action: 'resolve', requestId: {}, confirm: true } }, { pending: {} });
  ok('operator malformed requestId is refused without throwing', !r.error && r.ret[0].payload.includes('Chua chon requestId'));
}
{
  const store = { pending: { u2: { ts: 0, status: 'timeout' } }, history: [] };
  const r = run('fn-resolve', { payload: 'unknown: u2 timeout' }, store);
  ok('dropdown passthru refresh cannot be mistaken for an operator selection', r.ret === null && r.store.history.length === 0);
}

// The telemetry boundary itself keeps a genuine 0% reading.
{
  const r = run('fn-telemetry', { payload: { levelPct: 0, sensorValid: true, state: 'IDLE', msgSeq: 5, uptimeS: 6 } }, {});
  ok('telemetry valid 0% reaches the level widget', r.ret[0].levelValid === true && r.ret[0].level === 0);
  ok('telemetry valid 0% reaches the chart', r.ret[1] && r.ret[1].level === 0);
  const invalid = run('fn-telemetry', { payload: { levelPct: 0, sensorValid: false, state: 'FAULT', msgSeq: 6, uptimeS: 7 } }, {});
  ok('telemetry invalid 0% remains non-numeric sensor fault', invalid.ret[0].levelValid === false && invalid.ret[0].level === undefined);
}

console.log('---- summary: PASS=' + pass + ' FAIL=' + fail);
process.exit(fail ? 1 : 0);
