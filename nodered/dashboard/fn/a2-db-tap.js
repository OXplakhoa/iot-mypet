// A2 database tap (history tab): records the outcome of the latest history-writer replies. Read-only.
if(!msg||msg.type!=='result')return null;
const D=global.get('a2db')||{},now=Date.now(),ok=msg.ok===true;
if(msg.action==='query')D.lastQuery={at:now,ok,code:String(msg.code||'')};
else{D.lastWrite={at:now,ok,action:String(msg.action||''),code:String(msg.code||'')};D.writes=(D.writes||0)+1;}
if(!ok)D.lastError={at:now,action:String(msg.action||''),code:String(msg.code||'ERROR')};
global.set('a2db',D);
return null;
