if (msg.requestId !== 'hopper-level-7d' || msg.action !== 'query') return null;
if (!msg.ok || !Array.isArray(msg.result?.rows)) return {s3levelHistory:{error:true}};
const end=Date.now(), windowMs=7*86400000;
let prior=null, path='';
const rows=msg.result.rows.filter(r=>Number.isFinite(r.atUtc)&&r.atUtc>=end-windowMs&&r.atUtc<=end&&
  Number.isFinite(r.levelPct)&&r.levelPct>=0&&r.levelPct<=100);
for (const r of rows) {
  const x=(2+276*(r.atUtc-(end-windowMs))/windowMs).toFixed(2);
  const y=(55-52*r.levelPct/100).toFixed(2);
  path+=(prior!==null&&r.atUtc-prior<=21600000?'L':'M')+x+' '+y+' ';
  if (prior===null||r.atUtc-prior>21600000) path+='h0.01 ';
  prior=r.atUtc;
}
// A2: the points behind the line (last sample of every hour, at most 168) so the chart can show an exact value per point.
const hourly=new Map();for(const r of rows)hourly.set(Math.floor(r.atUtc/3600000),r);
const points=[...hourly.values()].map(r=>[r.atUtc,Math.round(r.levelPct*10)/10]);
const summary=rows.length?'Mức hạt 7 ngày, '+rows.length+' mẫu. Gần nhất: '+rows[rows.length-1].levelPct+'%.':'';
return {s3levelHistory:{path,summary,mode:msg.result.mode,days:msg.result.days,points}};