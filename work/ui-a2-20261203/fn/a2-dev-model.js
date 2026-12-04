// A2 developer model (every 2 s). Read-only. Every value comes from flow/global context, process info or the
// journal directory listing. A missing source is reported as null so the page can say why it has no data.
// Secrets (broker password, Mongo URI, Telegram token) are never read here.
const now=Date.now();
const topics=flow.get('a2Topics')||{};
const PREFIX='iotmypet27/feeder01/';
const topicRows=['telemetry','status','event','ack'].map(n=>{
  const e=topics[n];
  return {name:n,topic:PREFIX+n,dir:'nhận',count:e?e.count:0,lastAt:e?e.lastAt:null,retained:e?e.retained:null,rate:e?e.ring.filter(t=>t>=now-60000).length:0};
});
const cmd=flow.get('lastCmd')||null;
topicRows.push({name:'cmd',topic:PREFIX+'cmd',dir:'gửi',count:null,lastAt:cmd&&typeof cmd.issuedAt==='number'?cmd.issuedAt:null,retained:null,rate:null});
const last=flow.get('lastTelemetry')||null, lst=flow.get('lastStatus')||null;
const KNOWN=['state','msgSeq','uptimeS','distanceCm','levelPct','lowFood','sensorValid','timeSync','rssi','fw','heapFree','chipTempC'];
const d=(last&&last.data&&typeof last.data==='object')?last.data:{};
const fields={};KNOWN.forEach(k=>{fields[k]=Object.prototype.hasOwnProperty.call(d,k)?d[k]:null;});
const extraKeys=Object.keys(d).filter(k=>!KNOWN.includes(k)).slice(0,12);
// timeSync is not a telemetry field in firmware r3 (it is sent in ack payloads). Take the newest boolean seen on any topic.
let timeSync=null;
function seenTs(value,source,at){if(typeof value==='boolean'&&typeof at==='number'&&(!timeSync||at>=timeSync.at))timeSync={value,source,at};}
seenTs(d.timeSync,'telemetry',last?last.at:null);
['status','ack','event'].forEach(n=>{const e=topics[n];if(!e||typeof e.raw!=='string')return;try{const p=JSON.parse(e.raw);if(p&&typeof p==='object')seenTs(p.timeSync,n,e.lastAt);}catch(x){}});
const st=global.get('a2St')||{};
function stat(id){const s=st[id];if(!s)return null;const t=String(s.text);
  const conn=/disconnected/i.test(t)?'disconnected':/connecting/i.test(t)?'connecting':/connected/i.test(t)?'connected':t;
  return {state:conn,fill:s.fill,at:s.at};}
const mqtt=stat('in-telemetry')||stat('in-status');
const db=global.get('a2db')||{};
let journal=null;
try{
  const dir=env.get('MYPET_MONGO_JOURNAL_DIR');
  if(dir){const files=fs.readdirSync(dir);let bytes=0;files.forEach(f=>{try{bytes+=fs.statSync(dir+'/'+f).size;}catch(e){}});journal={files:files.length,bytes};}
}catch(e){journal={error:String(e&&e.code||'ERR')};}
const sockets=flow.get('a2Sockets')||{};
const pending=flow.get('pending')||{};
const acks=flow.get('a2Acks')||{};
const log=Object.keys(pending).map(id=>{const p=pending[id]||{},a=acks[id]||{};
  return {id,source:p.source||null,status:p.status||null,sentAt:p.ts||null,acceptedAt:a.accepted||null,endAt:a.completed||a.rejected||p.timeoutAt||p.resolvedAt||null,reason:p.reason||null};})
  .sort((x,y)=>(y.sentAt||0)-(x.sentAt||0)).slice(0,12);
// schedule (read-only: the state is loaded by the schedule tick; null until then)
const SS=flow.get('a2SchedState');
const sched=SS?{meals:currentMeals(SS),def:!SS.versions.length,path:SS.meta.path,fileFound:SS.meta.fileFound===true,loadError:SS.meta.loadError||null,writeError:SS.meta.writeError||null,
  lastFired:SS.lastFired||null,lastFiredAt:SS.lastFiredAt||null,next:nextFire(currentMeals(SS),now,SS.lastFired),rev:SS.rev,
  changes:SS.versions.slice(-5).reverse().map(v=>({from:v.from,meals:v.meals,old:v.old,source:v.source}))}:null;
const mem=proc.memoryUsage();
let host=String(env.get('MYPET_EMQX_HOST')||'');host=host?'…'+host.split('.').slice(1).join('.'):null;
return {a2dev:{
  serverNow:now,
  mode:env.get('MYPET_DEVICE_MODE')||null,
  device:{fields,extraKeys,timeSync,telAt:last?last.at:null,telLive:last?last.live===true:null,statusAt:lst?lst.at:null,statusState:lst?lst.state:null},
  raw:{telemetry:topics.telemetry?topics.telemetry.raw:null,status:topics.status?topics.status.raw:null,ack:topics.ack?topics.ack.raw:null,event:topics.event?topics.event.raw:null},
  mqtt:{broker:mqtt,host,clientId:(function(){const c=String(env.get('MYPET_EMQX_CLIENT_ID')||'');if(!c)return null;const i=c.lastIndexOf('-');return '…'+(i>0&&i<c.length-1?c.slice(i):c.slice(-6));})(),topics:topicRows},
  node:{red:proc.env.NODE_RED_VERSION||null,node:proc.version,uptimeS:Math.round(proc.uptime()),rss:mem.rss,heapUsed:mem.heapUsed,heapTotal:mem.heapTotal,load:os.loadavg()[0]},
  db:{ready:flow.get('mypetHistoryReady')===true,name:env.get('MYPET_MONGO_DB')||null,journal,lastWrite:db.lastWrite||null,lastQuery:db.lastQuery||null,lastError:db.lastError||null,writes:db.writes||0},
  sched,
  sockets:{count:Object.keys(sockets).length,list:Object.keys(sockets).slice(-8).map(k=>({id:k.slice(-6),at:sockets[k].at}))},
  log
}};
