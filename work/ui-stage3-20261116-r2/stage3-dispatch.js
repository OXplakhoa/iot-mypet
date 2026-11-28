// Stage 3 actions from the s3-template (one dashboard tab, MyPet flow context).
// Output 0 -> fn-build-cmd: the message is exactly what btn-feed / btn-testsched sent in the base
// ({topic:'source', payload:'manual'|'schedule'}). The client token for S3-R2 never goes inside it:
// it is kept beside it in flow context 's3FeedTokens', keyed by this message's _msgid, which the
// Node-RED function runtime copies onto every message this node and fn-build-cmd return.
if(msg.stage3==='feed'){
  if(typeof msg.token==='string' && /^[A-Za-z0-9_-]{8,40}$/.test(msg.token) && typeof msg._msgid==='string' && msg._msgid){
    const now=Date.now(), map=flow.get('s3FeedTokens')||{};
    for(const k of Object.keys(map)){if(!map[k]||typeof map[k].at!=='number'||now-map[k].at>120000||now-map[k].at<-120000)delete map[k];}
    const keys=Object.keys(map);while(keys.length>=20)delete map[keys.shift()];
    map[msg._msgid]={token:msg.token,socketid:(typeof msg.socketid==='string'&&msg.socketid)?msg.socketid:undefined,at:now};
    flow.set('s3FeedTokens',map);
  }
  return [{topic:'source',payload:'manual'},null,null,null];
}
if(msg.stage3==='test')return [{topic:'source',payload:'schedule'},null,null,null];
if(msg.stage3==='select' && typeof msg.value==='string')return [null,{topic:'resolve',payload:msg.value},null,null];
if(msg.stage3==='resolve')return [null,{topic:'resolve',payload:{action:'resolve',confirm:true}},null,null];
if(msg.stage3==='range' && (msg.value===7||msg.value===30))return [null,null,{stage3range:msg.value},null];
return null;
