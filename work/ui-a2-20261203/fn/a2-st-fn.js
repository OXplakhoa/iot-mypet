// A2 status collector: remembers the latest node status of the MQTT input and the history writer.
const s=msg.status,src=s&&s.source;
if(!src||typeof src.id!=='string')return null;
const M=global.get('a2St')||{};
M[src.id]={text:String(s.text||'').slice(0,80),fill:s.fill||null,shape:s.shape||null,at:Date.now()};
global.set('a2St',M);
return null;
