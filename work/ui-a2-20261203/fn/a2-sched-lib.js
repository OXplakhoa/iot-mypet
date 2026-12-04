// A2 feeding schedule: shared logic. The builder pastes this block into `schedule tick`, `schedule editor` and (pure part only,
// everything above the IO marker) the developer model, so every node judges a schedule the same way. Needs only Date, Math, JSON.
// Times are Vietnam wall clock (UTC+7, no DST). A schedule is 1-8 meals "HH:MM", sorted, unique, >= 30 min apart (also across midnight).
const VN_OFF=7*3600000,DEFAULT_MEALS=['07:00','18:00'],MIN_GAP=30,MAX_MEALS=8,MAX_VERSIONS=20;
const p2=n=>(n<10?'0':'')+n;
function normTime(s){
  if(typeof s!=='string')return null;
  const m=/^\s*(\d{1,2})(?::(\d{2})|h(\d{2})?)\s*$/i.exec(s);if(!m)return null;
  const h=+m[1],mi=m[2]!==undefined?+m[2]:(m[3]!==undefined?+m[3]:0);
  return (h>23||mi>59)?null:p2(h)+':'+p2(mi);
}
const toMin=t=>(+t.slice(0,2))*60+(+t.slice(3,5));
function mealName(t){const m=toMin(t);return m<660?'Bữa sáng':m<900?'Bữa trưa':m<1140?'Bữa chiều':'Bữa tối';}
function mealList(times){const seen={};return times.map(t=>{const b=mealName(t);seen[b]=(seen[b]||0)+1;return {t,m:toMin(t),n:seen[b]>1?b+' '+seen[b]:b};});}
function validate(list){
  if(!Array.isArray(list)||!list.length)return {ok:false,reason:'Cần ít nhất 1 bữa.'};
  if(list.length>MAX_MEALS)return {ok:false,reason:'Tối đa '+MAX_MEALS+' bữa mỗi ngày.'};
  const out=[];
  for(const x of list){const t=normTime(x);if(!t)return {ok:false,reason:(x===''||x===null||x===undefined)?'Có bữa chưa nhập giờ.':'Giờ "'+String(x).slice(0,10)+'" không hợp lệ. Dùng dạng 07:00.'};out.push(t);}
  out.sort();
  for(let i=1;i<out.length;i++){
    if(out[i]===out[i-1])return {ok:false,reason:'Hai bữa trùng giờ '+out[i]+'.'};
    if(toMin(out[i])-toMin(out[i-1])<MIN_GAP)return {ok:false,reason:'Hai bữa '+out[i-1]+' và '+out[i]+' cách nhau chưa tới '+MIN_GAP+' phút.'};
  }
  if(out.length>1&&toMin(out[0])+1440-toMin(out[out.length-1])<MIN_GAP)return {ok:false,reason:'Hai bữa '+out[out.length-1]+' và '+out[0]+' cách nhau chưa tới '+MIN_GAP+' phút.'};
  return {ok:true,meals:out};
}
function vnParts(ms){const d=new Date(ms+VN_OFF);return {date:d.getUTCFullYear()+'-'+p2(d.getUTCMonth()+1)+'-'+p2(d.getUTCDate()),hm:p2(d.getUTCHours())+':'+p2(d.getUTCMinutes()),min:d.getUTCHours()*60+d.getUTCMinutes(),dayStart:Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate())-VN_OFF};}
function currentMeals(S){return S.versions.length?S.versions[S.versions.length-1].meals:(S.base||DEFAULT_MEALS);}
// the meals in force at a moment (versions are sorted by `from`; before the first saved version: the base, else the 07:00/18:00 default)
function mealsAt(S,ms){let m=S.base||DEFAULT_MEALS;for(const v of S.versions){if(v.from<=ms)m=v.meals;else break;}return m;}
// does the scheduler fire in this exact minute? one key per slot per day, so a restart or a second tick in the same minute cannot fire twice
function due(S,now){const p=vnParts(now),key=p.date+' '+p.hm;return {fire:currentMeals(S).includes(p.hm)&&S.lastFired!==key,key};}
function nextFire(meals,now,lastFired){
  const p=vnParts(now);
  for(const t of meals){const m=toMin(t);if(m>p.min||(m===p.min&&lastFired!==p.date+' '+t))return {t,at:p.dayStart+m*60000,tomorrow:false};}
  return {t:meals[0],at:p.dayStart+86400000+toMin(meals[0])*60000,tomorrow:true};
}
function describe(meals){return meals.join(', ');}
// ---- IO (needs fs, flow, env) ----
const SCHED_PATH=String(env.get('MYPET_SCHEDULE_FILE')||'/data/mypet-schedule.json');
function cleanVersions(arr){
  const out=[];
  for(const v of (Array.isArray(arr)?arr:[])){
    const r=v&&typeof v==='object'?validate(v.meals):{ok:false};
    if(!r.ok||typeof v.from!=='number'||!isFinite(v.from))continue;
    const o=validate(v.old);
    out.push({from:v.from,meals:r.meals,old:o.ok?o.meals:null,source:typeof v.source==='string'?v.source.slice(0,16):null});
  }
  return out.sort((a,b)=>a.from-b.from).slice(-MAX_VERSIONS);
}
function load(){
  let S=flow.get('a2SchedState');if(S)return S;
  S={versions:[],base:null,lastFired:'',lastFiredAt:0,rev:0,meta:{path:SCHED_PATH,loadedAt:Date.now(),fileFound:false,loadError:null,writeError:null}};
  try{
    const j=JSON.parse(fs.readFileSync(SCHED_PATH,'utf8'));
    if(!j||typeof j!=='object'||Array.isArray(j))throw new Error('shape');
    S.versions=cleanVersions(j.versions);const b=validate(j.base);S.base=b.ok?b.meals:null;
    S.lastFired=/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(j.lastFired)?j.lastFired:'';S.lastFiredAt=typeof j.lastFiredAt==='number'?j.lastFiredAt:0;S.rev=typeof j.rev==='number'?j.rev:0;
    S.meta.fileFound=true;
  }catch(e){if(!(e&&e.code==='ENOENT'))S.meta.loadError=String((e&&e.code)||(e&&e.name)||'ERR').slice(0,40);}
  flow.set('a2SchedState',S);publish(S);return S;
}
// compact copy for the pages (flow context key a2Sched is read by mp-ui-model)
function publish(S){
  const c={rev:S.rev,meals:currentMeals(S),def:!S.versions.length,base:S.base,versions:S.versions.map(v=>({from:v.from,meals:v.meals}))};
  flow.set('a2Sched',c);return c;
}
// atomic: write a temp file, then rename over the real one
function persist(S){
  try{
    fs.writeFileSync(SCHED_PATH+'.tmp',JSON.stringify({v:1,rev:S.rev,base:S.base,versions:S.versions,lastFired:S.lastFired,lastFiredAt:S.lastFiredAt},null,1));
    fs.renameSync(SCHED_PATH+'.tmp',SCHED_PATH);S.meta.writeError=null;S.meta.fileFound=true;return true;
  }catch(e){S.meta.writeError=String((e&&e.code)||'ERR').slice(0,40);return false;}
}
