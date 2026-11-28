import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const BASE = path.resolve(ROOT, '../ui-stage3-20261117-r3/flows-stage3.json');
const BASE_SHA = '605ad4000a3bbccb2c22f3cdff08f3025cf3b729d960867ca74c49a34de815b3';
const MAIN = '7f3a1b2c9d4e5f61';
const HISTORY = 'hist-tab';
const LOCAL = 'a1b2c3d4.ef567894';
const CLOUD = 'emqx-mongo-broker';
const STORE = 'emqx-mongo-store';
const GATE = 'emqx-feed-gate';

function replace(text, from, to) {
  if (text.split(from).length !== 2) throw new Error('Expected one insertion anchor: ' + from);
  return text.replace(from, to);
}

function fn(id, z, name, func, wires, x, y) {
  return { id, z, name, type: 'function', func, outputs: wires.length, timeout: 0,
    noerr: 0, initialize: '', finalize: '', libs: [], x, y, wires };
}

export function buildFlow(snapshot, broker = 'emqx') {
  if (!['emqx', 'mosquitto'].includes(broker)) throw new Error('Invalid broker mode');
  const useCloud = broker === 'emqx';
  const binding = useCloud ? CLOUD : LOCAL;
  const removed = new Set(['hist-db', 'hist-router', 'hist-catch', 'link-pending', 'out-cmd']);
  const flow = JSON.parse(snapshot).filter((node) => !removed.has(node.id) && node.type !== 'sqlite');
  const byId = new Map(flow.map((node) => [node.id, node]));
  const get = (id) => {
    if (!byId.has(id)) throw new Error('Missing base flow node ' + id);
    return byId.get(id);
  };

  for (const id of ['in-status', 'in-telemetry', 'in-ack', 'in-event']) get(id).broker = binding;
  // Command construction stays unchanged. The dispatch wires pass through the gate.
  get('fn-build-cmd').wires = [[GATE], [], ['dbg-cmd', 'emqx-base-blocked'], ['tg-blocked-reply'], []];
  // In R3 these visual nodes refer to a tab name. Node-RED's parser needs the tab ID.
  for (const id of ['link-ack', 'link-timeout', 'link-resolve']) get(id).z = MAIN;
  get('hist-link-in').links = get('hist-link-in').links.filter((id) => id !== 'link-pending');
  const writer = get('hist-writer');
  const { id, z, x, y } = writer;
  Object.assign(writer, { id, z, x, y, type: 'mypet-history-writer-mongo', name: 'Mongo history writer',
    store: STORE, outputs: 2, wires: [[], ['hist-debug', 'fn-hist-ui-result', 'emqx-level-result']] });
  for (const key of ['queueCapacity', 'maxAttempts', 'backoffMs', 'allowTestHooks']) delete writer[key];

  get('fn-telemetry').wires[1].push('emqx-level-input');
  get('mp-ui-tick').wires[0].push('emqx-refresh-gate');
  get('hist-ui-tick').wires[0].push('emqx-level-query');
  // All outputs of s3-history-out already reach the Stage 3 dashboard via its link pair.
  const ui = get('mp-ui-model');
  ui.func = replace(ui.func, 'return [{ui,', `if (ui.canFeed && flow.get('mypetHistoryReady') !== true) {
  ui.canFeed=false;
  ui.gateText='Lịch sử cho ăn hoặc kết nối chưa sẵn sàng.';
}
return [{ui,`);
  const correlate = get('s3-correlate');
  correlate.func = replace(correlate.func, 'out.s3feed.message=friendly(p.blocked);',
    'out.s3feed.message=p.gateBlocked===true?p.blocked:friendly(p.blocked);');
  const history = get('s3-history');
  history.func = replace(history.func, "status:lb.status,kind:lb.kind,grams:", "status:lb.status,mock:r.provenance==='MOCK',kind:lb.kind,grams:");
  const template = get('s3-template');
  template.format = replace(template.format, '{{meal.source}} · {{meal.status}}',
    '{{meal.source}} · {{meal.status}}<span ng-if="meal.mock"> · MOCK</span>');
  template.format = replace(template.format, '<p class="sub">Chưa đủ dữ liệu để dự tính số ngày còn hạt.</p>', `<figure ng-if="s3.levelHistory.path" style="margin:.7rem 0 .3rem">
    <figcaption class="sub">Mức hạt 7 ngày<span ng-if="s3.levelHistory.mode==='mock'"> · MOCK</span></figcaption>
    <svg viewBox="0 0 280 58" style="display:block;width:100%;height:auto" role="img" aria-labelledby="mypet-level-summary">
      <title id="mypet-level-summary">{{s3.levelHistory.summary}}</title>
      <path d="M2 3H278 M2 55H278" stroke="currentColor" opacity=".2" fill="none"></path>
      <path ng-attr-d="{{s3.levelHistory.path}}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"></path>
    </svg>
  </figure>
  <p class="sub" ng-if="s3.levelHistory.error">Chưa đọc được mức hạt 7 ngày.</p>
  <p class="sub" ng-if="!s3.levelHistory.error && s3.levelHistory.days">Đủ cho Mun khoảng {{s3.levelHistory.days}} ngày.</p>
  <p class="sub" ng-if="!s3.levelHistory.error && !s3.levelHistory.days">Chưa đủ dữ liệu để dự tính số ngày còn hạt.</p>`);
  template.format = replace(template.format, '}else if(m.s3history){takeHistory(m.s3history);}',
    '}else if(m.s3history){takeHistory(m.s3history);}else if(m.s3levelHistory){s.levelHistory=m.s3levelHistory;}');

  flow.push(
    { ...get(LOCAL), id: CLOUD, name: 'EMQX Cloud Serverless', broker: '${MYPET_EMQX_HOST}',
      clientid: '${MYPET_EMQX_CLIENT_ID}', autoConnect: false, verifyservercert: true, tls: 'emqx-mongo-tls' },
    { id: 'emqx-mongo-tls', type: 'tls-config', name: 'EMQX public trust', certType: 'files',
      verifyservercert: true, ca: '', cert: '', key: '', servername: '', alpnprotocol: '' },
    { id: STORE, type: 'mypet-mongo-store', name: 'MyPet Atlas' },
    { id: GATE, type: 'mypet-mongo-feed-gate', z: MAIN, name: 'Persist before MQTT', store: STORE,
      broker: binding, cloud: useCloud, x: 1370, y: 100, outputs: 4,
      wires: [['tg-feed-reply'], ['s3-correlate'], ['tg-blocked-reply'], ['emqx-gate-state']] },
    fn('emqx-base-blocked', MAIN, 'Guard refusal to dashboard',
      "return typeof msg.payload?.blocked === 'string' ? msg : null;", [['s3-correlate']], 1370, 160),
    fn('emqx-refresh-gate', MAIN, 'Refresh dispatch availability',
      'return {mypetRefreshGate:true};', [[GATE]], 340, 1580),
    fn('emqx-gate-state', MAIN, 'Remember dispatch availability',
      "flow.set('mypetHistoryReady',msg.mypetHistoryReady === true);\nreturn null;", [], 1610, 160),
    fn('emqx-level-input', MAIN, 'Sample candidate',
      'msg.mypetLevelSample=true;\nmsg.mypetReceivedAt=Date.now();\nreturn msg;', [[GATE]], 620, 120),
    fn('emqx-level-query', HISTORY, 'Read 7 days of hopper level',
      "return {requestId:'hopper-level-7d',action:'query',params:{query:'level-7d'}};", [['hist-writer']], 360, 680),
    fn('emqx-level-result', HISTORY, 'Hopper line and projection', `if (msg.requestId !== 'hopper-level-7d' || msg.action !== 'query') return null;
if (!msg.ok || !Array.isArray(msg.result?.rows)) return {s3levelHistory:{error:true}};
const end=Date.now(), windowMs=7*86400000;
let prior=null, path='';
const rows=msg.result.rows.filter(r=>Number.isFinite(r.atUtc)&&r.atUtc>=end-windowMs&&r.atUtc<=end&&
  Number.isFinite(r.levelPct)&&r.levelPct>=0&&r.levelPct<=100);
for (const r of rows) {
  const x=(2+276*(r.atUtc-(end-windowMs))/windowMs).toFixed(2);
  const y=(55-52*r.levelPct/100).toFixed(2);
  path+=(prior!==null&&r.atUtc-prior<=21600000?'L':'M')+x+' '+y+' ';
  if (prior===null||r.atUtc-prior>21600000) path+='h0.01 ';
  prior=r.atUtc;
}
const summary=rows.length?'Mức hạt 7 ngày, '+rows.length+' mẫu. Gần nhất: '+rows[rows.length-1].levelPct+'%.':'';
return {s3levelHistory:{path,summary,mode:msg.result.mode,days:msg.result.days}};`, [['s3-history-out']], 670, 680),
  );
  const ids = new Set(flow.map((node) => node.id));
  if (ids.size !== flow.length) throw new Error('Duplicate flow id');
  for (const node of flow) {
    if (node.z && !ids.has(node.z)) throw new Error('Dangling tab reference at ' + node.id);
    for (const ref of [...(node.wires || []).flat(), ...(node.links || [])]) {
      if (!ids.has(ref)) throw new Error('Dangling flow reference at ' + node.id);
    }
  }
  return flow;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { values } = parseArgs({ options: { broker: { type: 'string', default: 'emqx' } } });
  const source = fs.readFileSync(BASE);
  if (createHash('sha256').update(source).digest('hex') !== BASE_SHA) throw new Error('R3 base hash mismatch');
  if (JSON.parse(source).length !== 112) throw new Error('R3 base node count mismatch');
  const flow = buildFlow(source, values.broker);
  const target = values.broker === 'emqx' ? 'flows-emqx-mongo.json' : 'flows-mosquitto-mongo.json';
  fs.writeFileSync(path.join(ROOT, 'source-flow.json'), source);
  fs.writeFileSync(path.join(ROOT, target), JSON.stringify(flow, null, 2) + '\n');
  console.log(target + ' ' + flow.length + ' nodes');
}
