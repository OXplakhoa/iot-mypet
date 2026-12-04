// Shared harness helpers: runs the REAL function-node code from flows-a2.json in a vm (Node-RED-like sandbox),
// so fixtures have the exact message shape the dashboard will receive. No network, no Node-RED.
import {readFileSync} from 'node:fs';import vm from 'node:vm';import {fileURLToPath} from 'node:url';import {dirname,join,resolve} from 'node:path';
export const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
export const flows=JSON.parse(readFileSync(join(root,'flows-a2.json'),'utf8'));
export const preLayout=JSON.parse(readFileSync(join(root,'evidence','flows-a2-pre-layout.json'),'utf8'));
// FIX4: the editor layout adds groups and link out/in pairs. `logical` is the flow with those removed again (link hops collapsed
// into direct wires, x/y/g taken from the pre-layout file) so the older content tests keep asserting exactly what they did.
export function collapse(fl,pre=preLayout){
  const by=new Map(fl.map(n=>[n.id,n])),pb=new Map(pre.map(n=>[n.id,n])),isNew=n=>/^(grp|lo|li)-/.test(n.id);
  const expand=t=>{const n=by.get(t);if(!n||!/^lo-/.test(t))return [t];return n.links.flatMap(l=>by.get(l).wires[0])};
  return fl.filter(n=>!isNew(n)).map(n=>{const c=JSON.parse(JSON.stringify(n)),p=pb.get(n.id);
    if(c.wires)c.wires=c.wires.map(w=>[...new Set(w.flatMap(expand))]);
    for(const k of ['x','y','g']){if(p&&k in p)c[k]=p[k];else delete c[k]}return c});
}
export const logical=collapse(flows);
export const node=id=>{const n=flows.find(x=>x.id===id);if(!n)throw Error('no node '+id);return n};
export const VN=7*3600000;
export const at=(d,hh,mm=0,ss=0)=>Date.UTC(2026,11,d,hh,mm,ss)-VN;   // VN wall clock on 2026-12-dd -> epoch ms
function store(init={}){const m=new Map(Object.entries(init));return {get:k=>m.get(k),set:(k,v)=>void m.set(k,v),keys:()=>[...m.keys()],_m:m}}
export function ctxOf(init){return store(init)}
// run a function node body. opts: {now, flow, global, env, context, msg, libs}
export function runFn(code,opts={}){
  const now=opts.now??Date.now();
  class D extends Date{constructor(...a){if(a.length)super(...a);else super(now)}static now(){return now}}
  const sent=[];
  const sb={msg:opts.msg??{},flow:opts.flow??store(),global:opts.global??store(),context:opts.context??store(),
    env:{get:k=>(opts.env??{})[k]},node:{send:m=>sent.push(m),log(){},warn(){},error(){},status(){}},Date:D,
    setTimeout:()=>0,clearTimeout(){},Math,JSON,Number,String,Object,Array,Map,Set,Intl,isFinite,parseInt,parseFloat,...(opts.libs??{})};
  const fn=vm.runInNewContext('(function(){'+code+'\n})',sb);
  const r=fn.call(sb);return {result:r,sent};
}
const body=id=>node(id).func;
// ---- real mp-ui-model -> {ui,levelValid,level}. s = scenario fields
export function uiMessage(s){
  const now=s.now,flow=store({
    lastTelemetry:s.tel===null?undefined:{at:now-(s.telAge??3)*1000,live:s.live!==false,data:Object.assign({state:'IDLE',levelPct:72,sensorValid:true,msgSeq:41,uptimeS:900,distanceCm:6.4,lowFood:false,timeSync:true},s.telData||{})},
    lastStatus:s.status===null?undefined:{at:now-(s.statusAge??5)*1000,state:s.status||'online',uptimeS:900,msgSeq:3},
    statusStale:!!s.statusStale,deviceOnline:s.deviceOnline!==false,pending:s.pending||{},history:s.history||[],mypetHistoryReady:s.historyReady!==false});
  const out=runFn(body('mp-ui-model'),{now,flow,env:{}}).result;return out[0];
}
// ---- real s3-history with a fake batch of ledger rows
export function historyMessage({now,range=7,rows=[]}){
  // fn-hist-ui-result stores results.rows = {ok,rows:[...]}
  const flow=store({histBatch:{id:1,complete:true,error:null,results:{rows:{ok:true,rows}}},s3Range:range});
  return runFn(body('s3-history'),{now,flow,context:store()}).result;
}
// history presentation when the batch ended in an error and nothing was ever shown (what a fresh page sees)
export function historyError({now}){
  const flow=store({histBatch:{id:2,complete:true,error:'x',results:{}},s3Range:7});
  return runFn(body('s3-history'),{now,flow,context:store()}).result;
}
export function historyLoading({now}){
  const flow=store({histBatch:{id:3,complete:false,results:{}},s3Range:7});
  return runFn(body('s3-history'),{now,flow,context:store()}).result;
}
export function levelMessage({now,rows,mode='device',days=null,error=false}){
  const msg=error?{requestId:'hopper-level-7d',action:'query',ok:false}:{requestId:'hopper-level-7d',action:'query',ok:true,result:{rows,mode,days}};
  return runFn(body('emqx-level-result'),{now,msg}).result;
}
// level samples: one per 5 minutes for 7 days, easing from `from` to `to`
export function levelRows(now,from=92,to=72,gapFrom=null,gapTo=null){
  const rows=[],n=7*24*12;for(let i=0;i<n;i++){const t=now-(n-i)*300000;if(gapFrom&&t>gapFrom&&t<gapTo)continue;rows.push({atUtc:t,levelPct:Math.round((from+(to-from)*i/n+Math.sin(i/9)*1.2)*10)/10});}return rows;
}
// ledger rows the writer returns for query 'range-rows'
export const ledger=(d,hh,mm,{source='schedule',status='completed',g=null,mock=false}={})=>({event_at_utc:at(d,hh,mm),cycle_status:status,source,dispensed_g:g,provenance:mock?'MOCK':'DEVICE'});
// ---- a2 extras / dev model through the real functions
export function ownerExtras({now,flow,env}){return runFn(node('a2-owner-feed').func,{now,flow,env}).result;}
export function devModel({now,flow,global,env={},proc,os,fs}){
  return runFn(node('a2-dev-model').func,{now,flow,global,env,libs:{os:os??{loadavg:()=>[0.12]},proc:proc??{env:{NODE_RED_VERSION:'v5.0.8'},version:'v24.21.0',uptime:()=>1234.5,memoryUsage:()=>({rss:150e6,heapUsed:60e6,heapTotal:90e6})},fs:fs??{readdirSync:()=>['lifecycle.json'],statSync:()=>({size:111})}}}).result;
}
export {store};

// one scenario = one shared flow context -> the three messages the owner page receives from the server side
export function scenario(s){
  const now=s.now,flow=store({
    lastTelemetry:s.tel===null?undefined:{at:now-(s.telAge??3)*1000,live:s.live!==false,data:Object.assign({state:'IDLE',levelPct:72,sensorValid:true,msgSeq:41,uptimeS:900,distanceCm:6.4,lowFood:false,timeSync:true},s.telData||{})},
    lastStatus:s.status===null?undefined:{at:now-(s.statusAge??5)*1000,state:s.status||'online',uptimeS:900,msgSeq:3},
    statusStale:!!s.statusStale,deviceOnline:s.deviceOnline!==false,pending:s.pending||{},history:s.history||[],mypetHistoryReady:s.historyReady!==false,
    a2Activity:s.activity||[],a2Sched:s.sched,a2Topics:s.topics,a2Sockets:s.sockets,a2Acks:s.acks,a2Cache:undefined,lastCmd:s.lastCmd});
  const ui=runFn(body('mp-ui-model'),{now,flow,env:{}}).result[0];
  const a2=ownerExtras({now,flow,env:s.env});
  return {flow,ui,a2};
}

// ---- FIX5 schedule helpers ----
// in-memory file system with the three calls the schedule code uses; `log` records the order of calls, `failWrite` makes writes throw
export function fakeFs(files={}){
  const m=new Map(Object.entries(files)),log=[],o={files:m,log,failWrite:false,failRead:null,
    readFileSync(p){log.push('read '+p);if(o.failRead)throw Object.assign(new Error('x'),{code:o.failRead});if(!m.has(p))throw Object.assign(new Error('no file'),{code:'ENOENT'});return m.get(p);},
    writeFileSync(p,d){log.push('write '+p);if(o.failWrite)throw Object.assign(new Error('x'),{code:'EACCES'});m.set(p,String(d));},
    renameSync(a,b){log.push('rename '+a+' '+b);if(!m.has(a))throw Object.assign(new Error('no tmp'),{code:'ENOENT'});m.set(b,m.get(a));m.delete(a);}};
  return o;
}
export const SCHED_FILE='/data/mypet-schedule.json';
// compact schedule as the pages receive it (flow context a2Sched / ui.sched)
export const schedFx=(meals,{versions=[],base=null,rev=1}={})=>({rev,meals,def:!versions.length,base,versions});
