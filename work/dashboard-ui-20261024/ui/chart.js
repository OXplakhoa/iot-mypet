const p=msg.payload;
if(!p||p.sensorValid!==true||typeof p.levelPct!=='number'||!Number.isFinite(p.levelPct)||p.levelPct<0||p.levelPct>100)return null;
return {...msg,topic:'Mức hạt (%)',payload:p.levelPct,timestamp:Date.now()};
