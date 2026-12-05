// A2 cache + dashboard sockets.
// 1) Keeps the newest history and 7-day level messages. A page that has just opened asks for them with
//    {a2hello:true} once its template is bound (the cached frame sent on socket "connect" arrived before the
//    template watched for messages and was dropped). Only the asking socket gets them.
//    Input comes only from s3-history-in, the a2-gate (a sanitised hello) and ui_ui_control; the owner template
//    is NOT wired here directly any more (client data must never enter the cache).
// 2) Counts connected dashboard sockets (ui_ui_control connect/lost) for the developer route.
if(msg.s3history||msg.s3levelHistory){
  const c=flow.get('a2Cache')||{};
  if(msg.s3history)c.hist=msg.s3history;
  if(msg.s3levelHistory)c.lh=msg.s3levelHistory;
  flow.set('a2Cache',c);
  return null;
}
const id=(typeof msg.socketid==='string'&&msg.socketid)?msg.socketid:null;
if(msg.a2hello===true){
  if(!id)return null;
  const c=flow.get('a2Cache')||{},out=[];
  if(c.hist)out.push({s3history:c.hist,socketid:id});
  if(c.lh)out.push({s3levelHistory:c.lh,socketid:id});
  return out.length?[out]:null;
}
if(!id)return null;
const S=flow.get('a2Sockets')||{};
// The set is capped (50) and stale entries expire (TTL 48 h since connect or last hello); oldest evicted first.
const MAX=50,TTL=48*3600000;
function trim(){
  const t=Date.now();
  for(const k of Object.keys(S)){if(!S[k]||t-(S[k].seen||S[k].at||0)>TTL)delete S[k];}
  const ks=Object.keys(S).sort((a,b)=>(S[a].seen||S[a].at||0)-(S[b].seen||S[b].at||0));
  while(ks.length>MAX)delete S[ks.shift()];
}
if(msg.payload==='connect'){S[id]={at:Date.now()};trim();flow.set('a2Sockets',S);const H=flow.get('a2Hello');if(H){delete H[id];flow.set('a2Hello',H);}}
else if(msg.payload==='lost'){delete S[id];flow.set('a2Sockets',S);const H=flow.get('a2Hello');if(H){delete H[id];flow.set('a2Hello',H);}}
return null;
