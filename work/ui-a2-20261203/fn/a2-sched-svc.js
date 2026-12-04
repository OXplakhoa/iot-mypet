// ---- schedule editor: owner dashboard (save) and Telegram (/lich) ----
// Input: {a2sched:{op:'save',meals:[..],token}} from the owner template (client controlled: shape, socket and rate are checked here)
//        {a2sched:{op:'tg',chatId,args:[..]}} from tg-dispatch (chat already checked against the allow-list there).
// Outputs: 1 -> owner template (broadcast of the new schedule + result for the token), 2 -> Telegram reply.
const A=msg&&msg.a2sched;
if(!A||typeof A!=='object'||Array.isArray(A))return null;
const S=load(),now=Date.now();
function activity(text){const L=flow.get('a2Activity')||[];L.push({t:now,kind:'sched',text});flow.set('a2Activity',L.slice(-40));}
function view(extra){const c=publish(S);return Object.assign({rev:c.rev,meals:c.meals,def:c.def,base:c.base,versions:c.versions},extra||{});}
// returns {ok,unchanged,reason,meals}
function apply(list,source){
  const v=validate(list);if(!v.ok)return {ok:false,reason:v.reason};
  const old=currentMeals(S);
  if(JSON.stringify(old)===JSON.stringify(v.meals))return {ok:true,unchanged:true,meals:v.meals};
  const from=Math.floor(now/60000)*60000,last=S.versions[S.versions.length-1];
  if(last&&last.from===from){last.meals=v.meals;last.source=source;}
  else S.versions.push({from,meals:v.meals,old,source});
  while(S.versions.length>MAX_VERSIONS){S.base=S.versions.shift().meals;}
  S.rev=Math.max(S.rev+1,now);
  const saved=persist(S);flow.set('a2SchedState',S);   // a failed write never blocks the change in memory, but it is reported (warning) and shown on the Kỹ thuật page
  activity('Đổi lịch cho ăn: '+describe(old)+' → '+describe(v.meals)+' ('+(source==='telegram'?'Telegram':'trang chủ')+')');
  return saved?{ok:true,meals:v.meals}:{ok:true,meals:v.meals,warning:'Đã đổi lịch, nhưng chưa ghi được vào máy chủ — lịch sẽ quay về như cũ nếu Node-RED khởi động lại.'};
}
if(A.op==='save'){
  const BUCKET='Dash';
  const tok=(typeof A.token==='string'&&/^[A-Za-z0-9_-]{8,40}$/.test(A.token))?A.token:undefined;
  const fail=reason=>[{a2sched:view({token:tok,result:{ok:false,reason}})},null];
  const ids=flow.get('a2Sockets')||{};
  if(typeof msg.socketid!=='string'||!Object.prototype.hasOwnProperty.call(ids,msg.socketid))return fail('Trang chưa sẵn sàng. Tải lại trang rồi thử lại.');
  const R=(flow.get('a2SchedRate'+BUCKET)||[]).filter(t=>now-t<60000);
  if(R.length&&now-R[R.length-1]<1000||R.length>=10){flow.set('a2SchedRate'+BUCKET,R);return fail('Lưu quá nhanh. Chờ vài giây rồi thử lại.');}
  R.push(now);flow.set('a2SchedRate'+BUCKET,R);
  if(!Array.isArray(A.meals)||A.meals.length>20||A.meals.some(x=>typeof x!=='string'||x.length>12))return fail('Danh sách giờ không hợp lệ.');
  const r=apply(A.meals,'dashboard');
  return [{a2sched:view({token:tok,result:{ok:r.ok,unchanged:r.unchanged===true,reason:r.reason,warning:r.warning,meals:r.meals}})},null];
}
if(A.op==='tg'){
  const BUCKET='Tg';
  const chat=String(A.chatId||'');if(!chat)return null;
  const args=(Array.isArray(A.args)?A.args:[]).slice(0,20).map(x=>String(x).slice(0,40)).join(' ').split(/[\s,;]+/).filter(Boolean);
  const reply=text=>[null,{payload:text,telegram:{chatId:chat}}];
  if(!args.length){
    const n=nextFire(currentMeals(S),now,S.lastFired);
    return reply('Lịch cho ăn (giờ Việt Nam): '+describe(currentMeals(S))+'.\nBữa tới lúc '+n.t+(n.tomorrow?' ngày mai':'')+'.\nĐổi lịch: /lich 07:00 12:00 18:30');
  }
  const R=(flow.get('a2SchedRate'+BUCKET)||[]).filter(t=>now-t<60000);
  if(R.length&&now-R[R.length-1]<1000||R.length>=10){flow.set('a2SchedRate'+BUCKET,R);return reply('Chưa lưu: lưu quá nhanh, chờ vài giây.');}
  R.push(now);flow.set('a2SchedRate'+BUCKET,R);
  const r=apply(args,'telegram');
  if(!r.ok)return [null,{payload:'Chưa lưu lịch: '+r.reason+'\nLịch hiện tại vẫn là '+describe(currentMeals(S))+'.',telegram:{chatId:chat}}];
  const ev=view();
  return [{a2sched:ev},{payload:(r.unchanged?'Lịch không đổi: ':(r.warning?'Đã đổi lịch cho ăn: ':'Đã lưu lịch cho ăn: '))+describe(r.meals)+'.'+(r.warning?'\n'+r.warning:''),telegram:{chatId:chat}}];
}
return null;
