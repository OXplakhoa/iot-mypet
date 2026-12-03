// A2 gate between the owner template and a2-cache. The template output is client-controlled (a crafted dashboard
// client can put anything into scope.send), so nothing from it reaches the cache except one well-formed hello:
//   {a2hello:true, socketid:<id of a socket the server itself saw connect>}  (only the keys a2hello/socketid/_msgid)
// and the hello is rate limited per socket: >= 2 s apart, at most 3 per rolling 60 s.
// The output is a fresh object, never the client's msg.
const m=msg;
if(!m||typeof m!=='object'||Array.isArray(m))return null;
if(m.a2hello!==true)return null;
for(const k of Object.keys(m)){if(k!=='a2hello'&&k!=='socketid'&&k!=='_msgid')return null;}
const id=m.socketid;
if(typeof id!=='string'||!/^[A-Za-z0-9_-]{6,40}$/.test(id))return null;
const S=flow.get('a2Sockets')||{};
if(!Object.prototype.hasOwnProperty.call(S,id))return null;
const now=Date.now(),H=flow.get('a2Hello')||{};
for(const k of Object.keys(H)){if(!Object.prototype.hasOwnProperty.call(S,k))delete H[k];}
const h=(H[id]||[]).filter(t=>now-t<60000);
if(h.length&&now-h[h.length-1]<2000){H[id]=h;flow.set('a2Hello',H);return null;}
if(h.length>=3){H[id]=h;flow.set('a2Hello',H);return null;}
h.push(now);H[id]=h;flow.set('a2Hello',H);
S[id].seen=now;flow.set('a2Sockets',S);
return {a2hello:true,socketid:id};
