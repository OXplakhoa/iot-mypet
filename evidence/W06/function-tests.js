// C-B01/C-B04 function regression: OLD (bug repro) vs NEW (fixed).
// Runs extracted Node-RED function sources in node:vm with a flow-context stub.
// No broker, no secrets, no network. Exit code = failures.
const vm = require('vm');
const fs = require('fs');
const flows = JSON.parse(fs.readFileSync(process.argv[2] || 'nodered/mypet-flow.json', 'utf8'));
const byId = {};
flows.forEach(n => { byId[n.id] = n; });

let PASS = 0, FAIL = 0;
function ok(name, cond, extra) {
  if (cond) { PASS++; console.log('PASS  ' + name + (extra ? ' -- ' + extra : '')); }
  else { FAIL++; console.log('FAIL  ' + name + (extra ? ' -- ' + extra : '')); }
}
function runFlow(src, msgIn, store, outs) {
  // emulate: flow.get/set, msg in, indexed return (out0/out1/...)
  const sandbox = {
    msg: JSON.parse(JSON.stringify(msgIn)),
    flow: {
      _s: store,
      get(k) { return this._s[k]; },
      set(k, v) { this._s[k] = JSON.parse(JSON.stringify(v)); }
    },
    Date, Math, JSON
  };
  const code = 'var msg = this.msg; var flow = this.flow;\n' + src;
  // `return` inside the body works because we wrap it in a function.
  const fn = new vm.Script('(function(){' + code + '})');
  const ctx = vm.createContext(sandbox);
  let ret;
  try { ret = fn.runInContext(ctx)(); }
  catch (e) { return { error: String(e), store: sandbox.flow._s }; }
  return { ret, store: sandbox.flow._s };
}

// ---- OLD fn-ack (B-post snapshot logic, inlined for repro) ----
const OLD_ACK = `
const ack = msg.payload;
if (!ack || !ack.requestId) return null;
let pending = flow.get('pending') || {};
const p = pending[ack.requestId];
if (p && p.status === 'pending') {
  p.status = ack.status;
  p.reason = ack.reason || '';
  p.ackAt = Date.now();
  flow.set('pending', pending);
}
return msg;`;

// 1. OLD bug: accepted sticks after completed
{
  const st = { pending: { r1: { ts: 1, source: 'manual', status: 'pending' } } };
  runFlow(OLD_ACK, { payload: { requestId: 'r1', status: 'accepted', reason: 'ok' } }, st);
  runFlow(OLD_ACK, { payload: { requestId: 'r1', status: 'completed', reason: 'ok' } }, st);
  ok('OLD-ack accepted-sticks (bug repro)', st.pending.r1.status === 'accepted',
    'status=' + st.pending.r1.status);
}
// 2. NEW fn-ack: full lifecycle
{
  const src = byId['fn-ack'].func;
  const st = { pending: { r1: { ts: 1, source: 'manual', status: 'pending' } } };
  runFlow(src, { payload: { requestId: 'r1', status: 'accepted', reason: 'ok' } }, st);
  const mid = st.pending.r1.status;
  runFlow(src, { payload: { requestId: 'r1', status: 'completed', reason: 'ok' } }, st);
  ok('NEW-ack pending->accepted->completed', mid === 'accepted' && st.pending.r1.status === 'completed',
    'mid=' + mid + ' final=' + st.pending.r1.status);
}
// 3. NEW: late duplicate does not corrupt terminal
{
  const src = byId['fn-ack'].func;
  const st = { pending: { r1: { ts: 1, source: 'manual', status: 'pending' } } };
  runFlow(src, { payload: { requestId: 'r1', status: 'completed', reason: 'ok' } }, st);
  runFlow(src, { payload: { requestId: 'r1', status: 'accepted', reason: 'ok' } }, st);
  ok('NEW-ack out-of-order accepted-after-completed ignored', st.pending.r1.status === 'completed',
    'status=' + st.pending.r1.status);
}
// 4. NEW sweep: accepted older than 10s times out; fresh untouched; terminal untouched
{
  const src = byId['fn-sweep'].func;
  const now = Date.now();
  const st = { pending: {
    a: { ts: now - 30000, source: 'manual', status: 'accepted', ackAt: now - 25000 },
    b: { ts: now - 2000, source: 'manual', status: 'pending' },
    c: { ts: now - 90000, source: 'manual', status: 'completed', ackAt: now - 80000 }
  }};
  const r = runFlow(src, {}, st);
  ok('NEW-sweep accepted-timeout + fresh-kept + terminal-kept',
    st.pending.a.status === 'timeout' && st.pending.b.status === 'pending' && st.pending.c.status === 'completed',
    JSON.stringify({ a: st.pending.a.status, b: st.pending.b.status, c: st.pending.c.status }));
}
// 5. NEW telemetry: retained vs live, invalid is not 0%
{
  const src = byId['fn-telemetry'].func;
  const mk = (retain, payload) => runFlow(src, { payload, retain }, {});
  const live = mk(undefined, { levelPct: 49.1, sensorValid: true, state: 'IDLE', msgSeq: 7, uptimeS: 10 });
  const ret = mk(true, { levelPct: 49.1, sensorValid: true, state: 'IDLE', msgSeq: 6, uptimeS: 5 });
  const inv = mk(undefined, { levelPct: 0, sensorValid: false, state: 'FAULT', msgSeq: 8, uptimeS: 11 });
  ok('NEW-telemetry live/retained/valid',
    live.store.lastTelemetry.live === true && ret.store.lastTelemetry.live === false &&
    Array.isArray(live.ret) && live.ret[0] !== null,
    'live=' + live.store.lastTelemetry.live + ' retained-live=' + ret.store.lastTelemetry.live);
  ok('NEW-telemetry invalid-not-zero',
    inv.ret[0] === null && /FAULT/.test(inv.ret[1].state) && inv.ret[1].level === null,
    'gauge-out=null state=' + (inv.ret[1] && inv.ret[1].state));
}
// 6. NEW freshness: transitions + history-once
{
  const src = byId['fn-freshness'].func;
  const now = Date.now();
  let st = {};
  let r = runFlow(src, {}, st); st = r.store;
  const noData = r.ret[0].payload;
  st = { lastTelemetry: { at: now, data: {}, live: true } };
  r = runFlow(src, {}, st); st = r.store;
  const live = r.ret[0].payload; const h1 = (st.history || []).length;
  r = runFlow(src, {}, st); st = r.store;
  const h2 = (st.history || []).length;
  st = { lastTelemetry: { at: now - 60000, data: {}, live: true }, staleFlag: false };
  r = runFlow(src, {}, st); st = r.store;
  const stale = r.ret[0].payload;
  ok('NEW-freshness labels + once-only history',
    noData === 'NO DATA' && /^LIVE/.test(live) && /^STALE/.test(stale) && h1 === 0 && h2 === 0 &&
    (st.history || []).filter(h => h.kind === 'stale').length === 1,
    [noData, live, stale].join(' | '));
}

console.log('---- summary: PASS=' + PASS + ' FAIL=' + FAIL);
process.exit(FAIL ? 1 : 0);
