// Node-RED function regression for the L-3 fixes (F-08/F-09/F-15/F-21) and the
// dashboard guardrails. Runs the REAL function sources of nodered/mypet-flow.json
// in node:vm with a flow-context stub. No broker, no network, no secrets.
// Exit code = number of failures.
const vm = require('vm');
const fs = require('fs');

const FLOW_PATH = process.argv[2] || 'nodered/mypet-flow.json';
const flows = JSON.parse(fs.readFileSync(FLOW_PATH, 'utf8'));
const byId = {};
flows.forEach(n => { byId[n.id] = n; });

let PASS = 0, FAIL = 0;
function ok(name, cond, extra) {
  if (cond) { PASS++; console.log('PASS  ' + name + (extra ? ' -- ' + extra : '')); }
  else { FAIL++; console.log('FAIL  ' + name + (extra ? ' -- ' + extra : '')); }
}

function runFlow(src, msgIn, store) {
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
  const fn = new vm.Script('(function(){' + code + '})');
  const ctx = vm.createContext(sandbox);
  let ret;
  try { ret = fn.runInContext(ctx)(); }
  catch (e) { return { error: String(e), store: sandbox.flow._s }; }
  return { ret, store: sandbox.flow._s };
}

const isRows = v => Array.isArray(v) && v.every(r => r && typeof r.t === 'string' &&
  typeof r.kind === 'string' && typeof r.summary === 'string');

// ---------------------------------------------------------------- F-08
{
  const rowsCases = [
    ['fn-event', 3, { payload: { event: 'low_food_enter', levelPct: 12 } }],
    ['fn-ack', 1, { payload: { requestId: 'r1', status: 'completed', reason: 'ok' } }],
    ['fn-build-cmd', 1, { payload: 'manual' }],
    ['fn-sweep', 1, { payload: {} }]
  ];
  let allRows = true;
  const detail = [];
  for (const [id, index, msgIn] of rowsCases) {
    const store = {
      pending: { r1: { ts: Date.now() - 46000, status: 'accepted', ackAt: Date.now() - 46000, ttlMs: 30000 } },
      lastStatus: { at: Date.now(), state: 'online' }
    };
    const r = runFlow(byId[id].func, msgIn, store);
    const value = Array.isArray(r.ret) ? r.ret[index] : null;
    if (!value || !isRows(value.payload)) {
      allRows = false;
      detail.push(id + '[out' + index + ']=' + JSON.stringify(value));
    }
  }
  ok('F08 every producer sends an ARRAY of history rows', allRows, detail.join(' '));

  // The wiring must point the history panel at those outputs.
  const wiring = {
    'fn-event': 3, 'fn-ack': 1, 'fn-build-cmd': 1, 'fn-sweep': 1, 'fn-freshness': 1
  };
  let wired = true;
  const wiringDetail = [];
  for (const [id, index] of Object.entries(wiring)) {
    const wires = byId[id].wires || [];
    if (!wires[index] || wires[index].indexOf('tpl-history') === -1) {
      wired = false;
      wiringDetail.push(id + ' wires=' + JSON.stringify(wires));
    }
  }
  ok('F08 the history panel is wired to the row output of every producer', wired, wiringDetail.join(' '));

  // The panel template must consume rows.
  const tpl = byId['tpl-history'].format || '';
  ok('F08 the history panel template iterates over rows', /ng-repeat="h in msg.payload/.test(tpl));
}

// ---------------------------------------------------------------- F-09
{
  const now = Date.now();
  const store = { pending: {
    fresh: { ts: now - 5000, source: 'manual', status: 'accepted', ackAt: now - 5000, ttlMs: 30000 },
    withinTtl: { ts: now - 20000, source: 'manual', status: 'accepted', ackAt: now - 20000, ttlMs: 30000 },
    beyondGrace: { ts: now - 46000, source: 'manual', status: 'accepted', ackAt: now - 46000, ttlMs: 30000 },
    done: { ts: now - 90000, source: 'manual', status: 'completed', ackAt: now - 80000, ttlMs: 30000 }
  }};
  const r = runFlow(byId['fn-sweep'].func, {}, store);
  const st = r.store;
  ok('F09 the sweep timeout is later than the command TTL (30 s)',
    st.pending.fresh.status === 'accepted' && st.pending.withinTtl.status === 'accepted' &&
    st.pending.beyondGrace.status === 'timeout' && st.pending.done.status === 'completed',
    JSON.stringify({ fresh: st.pending.fresh.status, withinTtl: st.pending.withinTtl.status,
                     beyondGrace: st.pending.beyondGrace.status, done: st.pending.done.status }));
  ok('F09 a timeout means UNKNOWN outcome and is never retried',
    st.pending.beyondGrace.reason.indexOf('UNKNOWN') !== -1 &&
    st.pending.beyondGrace.reason.indexOf('no retry') !== -1 &&
    Object.keys(st.pending).length === 4,
    st.pending.beyondGrace.reason);
}
{
  // A late terminal ACK after a timeout must be reconciled, not dropped (F-09).
  const now = Date.now();
  const store = { pending: { r1: { ts: now - 60000, status: 'timeout', timeoutAt: now - 1000, ttlMs: 30000 } },
                  history: [{ t: new Date(now - 1000).toISOString(), kind: 'ack', summary: 'r1 -> timeout (outcome UNKNOWN, no retry)' }] };
  const r = runFlow(byId['fn-ack'].func, { payload: { requestId: 'r1', status: 'completed', reason: 'ok' } }, store);
  const st = r.store;
  ok('F09 a late completed ACK after a timeout is reconciled',
    st.pending.r1.status === 'completed_after_timeout', 'status=' + st.pending.r1.status);
  ok('F09 the history keeps both the timeout and the late completion',
    isRows(r.ret[1].payload) && r.ret[1].payload.length === 2 &&
    r.ret[1].payload[0].summary.indexOf('timeout') !== -1 &&
    r.ret[1].payload[1].summary.indexOf('late') !== -1,
    JSON.stringify(r.ret[1].payload.map(h => h.summary)));
}
{
  // Unresolved requests must never be pruned.
  const now = Date.now();
  const store = { pending: {
    pendingOld: { ts: now - 3600 * 1000, source: 'manual', status: 'pending', ttlMs: 30000 },
    acceptedOld: { ts: now - 3600 * 1000, source: 'manual', status: 'accepted', ackAt: now - 3600 * 1000, ttlMs: 30000 }
  }};
  const r = runFlow(byId['fn-sweep'].func, {}, store);
  ok('F09 unresolved requests are never pruned', !!r.store.pending.pendingOld && !!r.store.pending.acceptedOld);
}
{
  // A terminal request may be pruned once it is old enough.
  const now = Date.now();
  const store = { pending: { oldDone: { ts: now - 7200 * 1000, status: 'completed', ackAt: now - 7200 * 1000, ttlMs: 30000 } }};
  const r = runFlow(byId['fn-sweep'].func, {}, store);
  ok('F09 a settled request is pruned only after the retention window', !r.store.pending.oldDone);
}

// ---------------------------------------------------------------- F-15
{
  const store = {};
  const r = runFlow(byId['fn-telemetry'].func, { payload: { levelPct: 0, sensorValid: false, state: 'FAULT', msgSeq: 3, uptimeS: 4 } }, store);
  const display = r.ret[0];
  ok('F15 an invalid reading is never sent as a number to the level widget',
    display.levelValid === false && (display.level === undefined || display.level === null),
    'level=' + JSON.stringify(display.level));
  ok('F15 an invalid reading is not sent to the chart', r.ret[1] === null || r.ret[1] === undefined);
  ok('F15 the invalid state is explicit', /SENSOR FAULT/.test(display.state), display.state);
}
{
  const store = {};
  const r = runFlow(byId['fn-telemetry'].func, { payload: { levelPct: 42.5, sensorValid: true, state: 'IDLE', msgSeq: 3, uptimeS: 4 } }, store);
  ok('F15 a valid reading reaches the level widget and the chart',
    r.ret[0].level === 42.5 && r.ret[0].levelValid === true && r.ret[1] !== null);
  ok('F15 the level widget is a template, not a numeric gauge',
    byId['tpl-level'].type === 'ui_template' && !byId['tpl-level'].format.includes('msg.level}}%') === false,
    'type=' + byId['tpl-level'].type);
}

// ---------------------------------------------------------------- F-21
{
  const now = Date.now();
  const store = {};
  const r1 = runFlow(byId['fn-status'].func, { payload: { state: 'online', uptimeS: 12, msgSeq: 4 } }, store);
  ok('F21 the status payload is tracked with its receipt time', !!r1.store.lastStatus && r1.store.lastStatus.state === 'online');
  const age1 = runFlow(byId['fn-status-age'].func, {}, r1.store);
  ok('F21 a fresh status is OK', /OK/.test(age1.ret.payload), age1.ret.payload);
  const staleStore = { lastStatus: { at: now - 60000, state: 'online' } };
  const age2 = runFlow(byId['fn-status-age'].func, {}, staleStore);
  ok('F21 a silent device is shown as STALE with its age',
    /STALE/.test(age2.ret.payload) && /60s/.test(age2.ret.payload), age2.ret.payload);
  ok('F21 a stale device is not online', staleStore.statusStale === true && staleStore.deviceOnline === false);
  const offlineStore = { lastStatus: { at: now - 1000, state: 'offline' } };
  runFlow(byId['fn-status-age'].func, {}, offlineStore);
  ok('F21 an offline device is not online', offlineStore.deviceOnline === false);
}

// ---------------------------------------------------------------- guardrails
{
  const now = Date.now();
  const online = { lastStatus: { at: now, state: 'online' }, lastTelemetry: {at: now, live: true, data: {sensorValid: true, levelPct: 65, state: 'IDLE'}}, pending: {} };
  const allowed = runFlow(byId['fn-build-cmd'].func, { payload: 'manual' }, online);
  ok('GUARD a manual command is allowed when the device is online and nothing is pending',
    allowed.ret[0] && allowed.ret[0].payload.action === 'feed' && allowed.ret[0].payload.source === 'manual');
  ok('GUARD the allowed command carries a requestId, ttlMs and issuedAt',
    allowed.ret[0] && typeof allowed.ret[0].payload.requestId === 'string' &&
    allowed.ret[0].payload.ttlMs === 30000 && typeof allowed.ret[0].payload.issuedAt === 'number');
  ok('GUARD the command is recorded as pending', !!allowed.store.pending[allowed.ret[0].payload.requestId]);
}
{
  const now = Date.now();
  const busy = { lastStatus: { at: now, state: 'online' }, lastTelemetry: {at: now, live: true, data: {sensorValid: true, levelPct: 65, state: 'IDLE'}}, pending: { r1: { ts: now, status: 'pending' } } };
  const r = runFlow(byId['fn-build-cmd'].func, { payload: 'manual' }, busy);
  ok('GUARD a command is refused while a request is unresolved',
    r.ret[0] === null && r.ret[3] && r.ret[3].payload.indexOf('chua co phan hoi') !== -1,
    JSON.stringify(r.ret[3] && r.ret[3].payload));
  ok('GUARD the refusal is not published and does not create a request', Object.keys(r.store.pending).length === 1);
}
{
  const now = Date.now();
  const unknown = { lastStatus: { at: now, state: 'online' }, lastTelemetry: {at: now, live: true, data: {sensorValid: true, levelPct: 65, state: 'IDLE'}}, pending: { r1: { ts: now - 60000, status: 'timeout' } } };
  const r = runFlow(byId['fn-build-cmd'].func, { payload: 'manual' }, unknown);
  ok('GUARD a command is refused while an earlier outcome is unknown (no auto-retry)',
    r.ret[0] === null && r.ret[3] && r.ret[3].payload.indexOf('timeout') !== -1,
    JSON.stringify(r.ret[3] && r.ret[3].payload));
}
{
  const now = Date.now();
  const stale = { lastStatus: { at: now - 60000, state: 'online' }, statusStale: true, pending: {} };
  const r = runFlow(byId['fn-build-cmd'].func, { payload: 'schedule' }, stale);
  ok('GUARD a command is refused while the device status is stale',
    r.ret[0] === null && r.ret[3] && r.ret[3].payload.indexOf('khong online') !== -1,
    JSON.stringify(r.ret[3] && r.ret[3].payload));
}
{
  const r = runFlow(byId['fn-build-cmd'].func, { payload: 'manual' }, { pending: {} });
  ok('GUARD a command is refused when the device status was never seen',
    r.ret[0] === null && r.ret[3] && r.ret[3].payload.indexOf('Chua co trang thai') !== -1,
    JSON.stringify(r.ret[3] && r.ret[3].payload));
}
{
  const now = Date.now();
  const online = { lastStatus: { at: now, state: 'online' }, lastTelemetry: {at: now, live: true, data: {sensorValid: true, levelPct: 65, state: 'IDLE'}}, pending: {} };
  const r = runFlow(byId['fn-build-cmd'].func, { payload: 'schedule' }, online);
  ok('GUARD a scheduled command carries source=schedule',
    r.ret[0] && r.ret[0].payload.source === 'schedule');
}

// ---------------------------------------------------------------- schedule/timezone
{
  const morning = byId['sched-morning'];
  const evening = byId['sched-evening'];
  ok('TZ the morning schedule fires at 00:00 UTC = 07:00 Asia/Ho_Chi_Minh', morning.crontab === '0 0 * * *', morning.crontab);
  ok('TZ the evening schedule fires at 11:00 UTC = 18:00 Asia/Ho_Chi_Minh', evening.crontab === '0 11 * * *', evening.crontab);
  const tab = flows.find(n => n.type === 'tab');
  ok('TZ the tab info states the UTC/Asia-Ho_Chi_Minh mapping', /Asia\/Ho_Chi_Minh/.test(tab.info || ''));
}

// ---------------------------------------------------------------- TLS/credentials
{
  const broker = byId['brk-mypet27'];
  ok('SEC the broker node uses TLS', broker.usetls === true && broker.port === '8883');
  ok('SEC the broker node carries no credential in the export',
    !JSON.stringify(broker).match(/password/i) && JSON.stringify(broker.credentials || {}) === '{}');
  const tls = byId['tls-local'];
  const tabInfo = flows.find(n => n.type === 'tab').info || '';
  ok('SEC the TLS config has no CA material baked into the export',
    (tls.ca || '').indexOf('BEGIN CERTIFICATE') === -1, tls.ca);
  ok('SEC the TLS config points at a CA file path (Node-RED reads a path, not a PEM)',
    typeof tls.ca === 'string' && tls.ca.indexOf('/') === 0 && tls.ca.indexOf('BEGIN') === -1, tls.ca);
  ok('SEC the tab info explains the two mandatory post-import steps',
    /copy the CA file/.test(tabInfo) && /broker account/.test(tabInfo));
}

// ---------------------------------------------------------------- P3-2 operator resolution (UNKNOWN outcome)
{
  // (1) An UNKNOWN record is NEVER pruned by age; a known terminal one still is.
  const now = Date.now();
  const store = { pending: {
    oldUnknown: { ts: now - 7200 * 1000, source: 'manual', status: 'timeout', timeoutAt: now - 7200 * 1000, ttlMs: 30000 },
    oldDone: { ts: now - 7200 * 1000, source: 'manual', status: 'completed', ackAt: now - 7200 * 1000, ttlMs: 30000 }
  }};
  const r = runFlow(byId['fn-sweep'].func, {}, store);
  ok('P3-2 the sweep never prunes an UNKNOWN (timeout) record by age',
    !!r.store.pending.oldUnknown && r.store.pending.oldUnknown.status === 'timeout',
    JSON.stringify(r.store.pending.oldUnknown));
  ok('P3-2 the sweep still prunes a KNOWN terminal record after the retention window',
    !r.store.pending.oldDone, JSON.stringify(Object.keys(r.store.pending)));
}
{
  // (2) While an outcome is UNKNOWN, no new command is published.
  const now = Date.now();
  const store = { lastStatus: { at: now, state: 'online' }, lastTelemetry: {at: now, live: true, data: {sensorValid: true, levelPct: 65, state: 'IDLE'}},
                  pending: { r1: { ts: now - 60000, status: 'timeout', timeoutAt: now - 1000, ttlMs: 30000 } } };
  const r = runFlow(byId['fn-build-cmd'].func, { payload: 'manual' }, store);
  ok('P3-2 a command is refused while an UNKNOWN outcome exists',
    r.ret[0] === null && r.ret[3] && r.ret[3].payload.indexOf('timeout') !== -1,
    JSON.stringify(r.ret[3] && r.ret[3].payload));
  ok('P3-2 the refused command creates no new request', Object.keys(r.store.pending).length === 1);
}
{
  // (3) After an explicit resolution the operator may feed again.
  const now = Date.now();
  const store = { lastStatus: { at: now, state: 'online' }, lastTelemetry: {at: now, live: true, data: {sensorValid: true, levelPct: 65, state: 'IDLE'}},
                  pending: { r1: { ts: now - 60000, status: 'resolved_unknown', resolvedAt: now, resolvedBy: 'operator', ttlMs: 30000 } } };
  const r = runFlow(byId['fn-build-cmd'].func, { payload: 'manual' }, store);
  ok('P3-2 after an explicit resolution a command may be published again',
    !!r.ret[0] && r.ret[0].payload.action === 'feed', JSON.stringify(r.ret[0]));
  const newId = r.ret[0] && r.ret[0].payload.requestId;
  ok('P3-2 the new command is recorded as pending',
    !!newId && !!r.store.pending[newId] && r.store.pending[newId].status === 'pending',
    JSON.stringify(Object.keys(r.store.pending)));
}
{
  // (4) The resolution does not resend a command and does not infer completion.
  const now = Date.now();
  const store = { pending: { r1: { ts: now - 60000, status: 'timeout', timeoutAt: now - 1000, ttlMs: 30000 } } };
  const r = runFlow(byId['fn-resolve'].func,
    { payload: { action: 'resolve', requestId: 'r1', confirm: true } }, store);
  ok('P3-2 the resolution records resolved_unknown, never completed',
    r.store.pending.r1.status === 'resolved_unknown' && r.store.pending.r1.status !== 'completed',
    'status=' + r.store.pending.r1.status);
  const outs = Array.isArray(r.ret) ? r.ret : [];
  const publishesFeed = outs.some(o => o && o.payload && typeof o.payload === 'object' && o.payload.action === 'feed');
  ok('P3-2 the resolution never publishes a feed command', !publishesFeed && !r.store.lastCmd,
    'lastCmd=' + JSON.stringify(r.store.lastCmd));
  ok('P3-2 the resolution appends a resolve history row naming the requestId',
    isRows(r.ret[1] && r.ret[1].payload) && r.ret[1].payload.some(h => h.kind === 'resolve' && h.summary.indexOf('r1') !== -1),
    JSON.stringify(r.ret[1] && r.ret[1].payload));
  ok('P3-2 the resolution records who and when',
    r.store.pending.r1.resolvedBy === 'operator' && typeof r.store.pending.r1.resolvedAt === 'number',
    JSON.stringify({ by: r.store.pending.r1.resolvedBy, at: r.store.pending.r1.resolvedAt }));
}
{
  // (5) The resolution is request-specific: an unknown/foreign id is refused.
  const store = { pending: { r1: { ts: Date.now(), status: 'completed', ackAt: Date.now() } }, history: [] };
  const before = JSON.stringify(store.pending);
  const r = runFlow(byId['fn-resolve'].func,
    { payload: { action: 'resolve', requestId: 'r1', confirm: true } }, store);
  ok('P3-2 the resolution refuses a request whose outcome is already known',
    !!r.ret[0] && /khong con unknown/.test(r.ret[0].payload), JSON.stringify(r.ret[0] && r.ret[0].payload));
  ok('P3-2 the refused resolution changes nothing',
    JSON.stringify(r.store.pending) === before && (r.store.history || []).length === 0,
    JSON.stringify(r.store.pending));
  const r2 = runFlow(byId['fn-resolve'].func,
    { payload: { action: 'resolve', requestId: 'does-not-exist', confirm: true } }, store);
  ok('P3-2 the resolution refuses a requestId that does not exist',
    !!r2.ret[0] && /Khong tim thay request/.test(r2.ret[0].payload), JSON.stringify(r2.ret[0] && r2.ret[0].payload));
  ok('P3-2 the refusal of a missing request changes nothing',
    JSON.stringify(r2.store.pending) === before && (r2.store.history || []).length === 0);
}
{
  // (6) A late ACK still reconciles a record the operator resolved.
  const now = Date.now();
  const store = { pending: { r1: { ts: now - 60000, status: 'resolved_unknown', resolvedAt: now - 1000, ttlMs: 30000 } } };
  const r = runFlow(byId['fn-ack'].func,
    { payload: { requestId: 'r1', status: 'completed', reason: 'ok' } }, store);
  ok('P3-2 a late ACK still reconciles a record resolved by the operator',
    r.store.pending.r1.status === 'completed_after_timeout', 'status=' + r.store.pending.r1.status);
  ok('P3-2 the late ACK on a resolved record appears in the history',
    isRows(r.ret[1] && r.ret[1].payload) && r.ret[1].payload.some(h => h.summary.indexOf('r1') !== -1),
    JSON.stringify(r.ret[1] && r.ret[1].payload));
}
{
  // (7) A late ACK still reconciles an UNRESOLVED unknown (kept from F-09).
  const now = Date.now();
  const store = { pending: { r1: { ts: now - 60000, status: 'timeout', timeoutAt: now - 1000, ttlMs: 30000 } } };
  const r = runFlow(byId['fn-ack'].func,
    { payload: { requestId: 'r1', status: 'completed', reason: 'ok' } }, store);
  ok('P3-2 a late ACK still reconciles an unresolved UNKNOWN outcome',
    r.store.pending.r1.status === 'completed_after_timeout', 'status=' + r.store.pending.r1.status);
}
{
  // The resolution path must stay off the MQTT publish path.
  const wires = byId['fn-resolve'].wires || [];
  const wired = wires.reduce((acc, w) => acc.concat(w || []), []);
  ok('P3-2 the resolution node never wires to the MQTT publish node',
    wired.indexOf('out-cmd') === -1, JSON.stringify(wires));
  ok('P3-2 the resolution node writes to the history panel',
    wired.indexOf('tpl-history') !== -1, JSON.stringify(wires));
  const btn = byId['btn-resolve'];
  ok('P3-2 the confirm button carries an explicit confirmation marker',
    btn && btn.payloadType === 'json' && /"confirm"\s*:\s*true/.test(btn.payload || ''), btn && btn.payload);
  ok('P3-2 the resolution node documents the authenticated dashboard front',
    /authenticated\s+dashboard\s+front/i.test(byId['fn-resolve'].func) &&
    /authenticated\s+dashboard\s+front/i.test(btn.info || ''));
  const opts = runFlow(byId['fn-resolve-options'].func, {},
    { pending: { r1: { ts: Date.now() - 60000, status: 'timeout' }, r2: { ts: Date.now(), status: 'resolved_unknown' } } });
  ok('P3-2 the unknown list is computed from the flow state and offered to the select',
    Array.isArray(opts.ret.options) && opts.ret.options.length === 1 &&
    opts.ret.options[0].value === 'r1',
    JSON.stringify(opts.ret.options));
}

{
  // Flow STRUCTURE regressions (found by running the staging suite).
  //
  // (1) An `inject` node has exactly ONE output. A `wires` array with more than
  //     one entry does not error - Node-RED silently ignores the extra entries,
  //     so the nodes behind them are never fed. That is how `fn-status-age`
  //     was dead: the freshness tick carried `[['fn-freshness'],['fn-status-age']]`,
  //     so `statusStale` was never set, its dashboard panel never updated, and
  //     `fn-build-cmd` never saw a stale device.
  // (2) Every wire target must exist. A renamed/deleted node would otherwise
  //     produce a half-working flow that still imports cleanly.
  const ids = new Set(flows.map(n => n.id));
  const injectBad = flows
    .filter(n => n && n.type === 'inject')
    .filter(n => Array.isArray(n.wires) && n.wires.length > 1)
    .map(n => n.id + '=' + JSON.stringify(n.wires));
  ok('STRUCT every inject node declares at most one output',
    injectBad.length === 0, injectBad.join(' '));

  const dangling = [];
  for (const n of flows) {
    for (const out of (n.wires || [])) {
      for (const target of (out || [])) {
        if (!ids.has(target)) dangling.push(n.id + '->' + target);
      }
    }
  }
  ok('STRUCT every wire target exists', dangling.length === 0, dangling.join(' '));

  // The status-age chain must really be reachable from the freshness tick.
  const tick = byId['fresh-tick'] || {};
  const tickTargets = (tick.wires || []).reduce((a, w) => a.concat(w || []), []);
  ok('STRUCT the freshness tick feeds BOTH freshness and status-age',
    tickTargets.indexOf('fn-freshness') !== -1 && tickTargets.indexOf('fn-status-age') !== -1,
    JSON.stringify(tick.wires));

  // `fn-status-age` must set the flag the command gate reads.
  ok('STRUCT the status-age node sets statusStale',
    /flow\.set\(\s*['"]statusStale['"]/.test(byId['fn-status-age'].func));
  ok('STRUCT the command gate reads statusStale',
    /statusStale/.test(byId['fn-build-cmd'].func));

  // Only node types that the installed dashboard build actually provides.
  // node-red-dashboard 3.6.6 has ui_dropdown but NOT ui_select;
  // an unknown type leaves the flow "waiting for missing types" and the MQTT
  // nodes never start.
  const DASH_TYPES = new Set(['ui_tab', 'ui_group', 'ui_text', 'ui_template',
    'ui_button', 'ui_chart', 'ui_toast', 'ui_dropdown', 'ui_text_input',
    'ui_numeric', 'ui_slider', 'ui_switch', 'ui_gauge', 'ui_form',
    'ui_colour_picker', 'ui_date_picker', 'ui_link', 'ui_spacer', 'ui_audio',
    'ui_ui_control']);
  const unknownDash = flows
    .filter(n => typeof n.type === 'string' && n.type.indexOf('ui_') === 0)
    .filter(n => !DASH_TYPES.has(n.type))
    .map(n => n.id + ':' + n.type);
  ok('STRUCT every dashboard node type exists in node-red-dashboard 3.6.6',
    unknownDash.length === 0, unknownDash.join(' '));
}

console.log('---- summary: PASS=' + PASS + ' FAIL=' + FAIL);
process.exit(FAIL ? 1 : 0);
