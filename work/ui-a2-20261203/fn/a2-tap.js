// A2 tap: read-only observer of the four device topics. It never changes a message and sends nothing on.
// Keeps per-topic counters/last raw payload for the developer route and a short in-memory activity list
// (connection changes and device events) for the owner page. Memory only: a Node-RED restart clears it.
const now=Date.now();
const name=String(msg.topic||'').split('/').pop();
if(!['telemetry','status','event','ack'].includes(name))return null;
const T=flow.get('a2Topics')||{};
const e=T[name]||{count:0,ring:[]};
e.count++;e.lastAt=now;e.retained=msg.retain===true;e.topic=String(msg.topic);
e.ring=e.ring.concat(now).filter(t=>t>=now-60000).slice(-400);
let raw;try{raw=JSON.stringify(msg.payload);}catch(x){raw=String(msg.payload);}
e.raw=String(raw).length>1500?String(raw).slice(0,1500)+'…':String(raw);
T[name]=e;flow.set('a2Topics',T);
const p=(msg.payload&&typeof msg.payload==='object'&&!Array.isArray(msg.payload))?msg.payload:{};
function add(kind,text){const A=flow.get('a2Activity')||[];A.push({t:now,kind,text});flow.set('a2Activity',A.slice(-40));}
if(name==='status'&&(p.state==='online'||p.state==='offline')){
  const prev=flow.get('a2LinkLogged');
  if(prev!==undefined&&prev!==p.state)add(p.state==='offline'?'offline':'online',p.state==='offline'?'Máy mất kết nối':'Máy đã kết nối lại');
  flow.set('a2LinkLogged',p.state);
}
if(name==='event'&&msg.retain!==true){
  const lvl=(typeof p.levelPct==='number'&&Number.isFinite(p.levelPct))?' ('+Math.round(p.levelPct)+'%)':'';
  if(p.event==='low_food_enter')add('low','Sắp hết hạt'+lvl);
  else if(p.event==='low_food_recovered')add('recover','Đã đổ thêm hạt'+lvl);
  else if(p.event==='sensor_fault')add('fault','Máy chưa đo được mức hạt');
}
if(name==='ack'&&typeof p.requestId==='string'&&/^[A-Za-z0-9._:-]{1,47}$/.test(p.requestId)&&typeof p.status==='string'){
  const C=flow.get('a2Acks')||{};const c=C[p.requestId]||{};
  if(c[p.status]===undefined)c[p.status]=now;
  C[p.requestId]=c;const ks=Object.keys(C);while(ks.length>40)delete C[ks.shift()];
  flow.set('a2Acks',C);
}
return null;
