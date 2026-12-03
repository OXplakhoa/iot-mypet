// A2 cache + dashboard sockets.
// 1) Keeps the newest history and 7-day level messages. A page that has just opened asks for them with
//    {a2hello:true} once its template is bound (the cached frame sent on socket "connect" arrived before the
//    template watched for messages and was dropped). Only the asking socket gets them.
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
if(msg.payload==='connect'){S[id]={at:Date.now()};flow.set('a2Sockets',S);}
else if(msg.payload==='lost'){delete S[id];flow.set('a2Sockets',S);}
return null;
