// Runs only within hist-tab: present the batch produced by fn-hist-ui-result (output 6).
// S3-R1: a batch that is still loading never replaces the last complete presentation; the node keeps
// that presentation in its own context and resends it with state 'loading' or 'error'.
const b=flow.get('histBatch');
const want=flow.get('s3Range')===30?30:7;
function held(state,note){
  const last=context.get('s3Last');
  const h=last?Object.assign({},last):{range:want,days:[],todayText:'—',todayNote:'',count:0,todayKey:'',nowMinutes:null};
  h.state=state;h.hasData=!!last;h.pendingRange=want;h.note=note;
  return {s3history:h};
}
function loadingNote(){const last=context.get('s3Last');if(!last)return 'Đang tải…';return last.range!==want?'Đang tải '+want+' ngày…':'';}
function errorNote(){return context.get('s3Last')?'Chưa cập nhật được lịch sử, đang hiện lần đọc trước.':'Chưa đọc được lịch sử. Sẽ thử lại sau 30 giây.';}
if(!b)return held('loading',loadingNote());
if(b.complete===true&&b.error)return held('error',errorNote());
if(b.complete!==true){
  // S3-R5: if the writer never answers, say so instead of an endless "Đang tải…".
  const id=b.id;
  setTimeout(function(){const c=flow.get('histBatch');if(c&&c.id===id&&c.complete!==true)node.send(held('error',errorNote()));},20000);
  return held('loading',loadingNote());
}
if(!b.results||!b.results.rows||!b.results.rows.ok)return held('error',errorNote());
const range=want, now=Date.now();
const vn=new Date(now+7*3600000);const start=Date.UTC(vn.getUTCFullYear(),vn.getUTCMonth(),vn.getUTCDate())-7*3600000;
function key(ms){return new Date(ms+7*3600000).toISOString().slice(0,10);}
function hm(ms){const d=new Date(ms+7*3600000);return String(d.getUTCHours()).padStart(2,'0')+':'+String(d.getUTCMinutes()).padStart(2,'0');}
function gram(g){return Number(g).toLocaleString('vi-VN',{maximumFractionDigits:1})+' g';}
// S3-R4: every stored status gets an honest label; "Lỡ bữa" is only for a scheduled slot that was refused.
function label(st,source){
  if(st==='completed'||st==='completed_after_timeout')return {status:'Hoàn tất',kind:'done'};
  // S3R2-F1: a refusal acknowledged after the timeout is still a known refusal, same as 'rejected'.
  if(st==='rejected'||st==='rejected_after_timeout')return source==='schedule'?{status:'Lỡ bữa',kind:'miss'}:{status:'Máy không cho ăn',kind:'unknown'};
  if(st==='pending'||st==='accepted')return {status:'Đang chờ',kind:'unknown'};
  return {status:'Chưa rõ kết quả',kind:'unknown'};
}
const days=[];const lookup={};for(let i=0;i<range;i++){const d=start-i*86400000,k=key(d),o={key:k,label:i===0?'Hôm nay':i===1?'Hôm qua':['CN','T2','T3','T4','T5','T6','T7'][new Date(d+7*3600000).getUTCDay()],meals:[]};days.push(o);lookup[k]=o;}
let count=0,measured=0,sum=0;
for(const r of b.results.rows.rows){const at=Number(r.event_at_utc);if(!Number.isFinite(at)||!lookup[key(at)])continue;const st=String(r.cycle_status||r.command_status||'');const lb=label(st,r.source);const done=lb.kind==='done';let g=null;if(r.dispensed_g!==null&&r.dispensed_g!==undefined&&r.dispensed_g!==''&&Number.isFinite(Number(r.dispensed_g)))g=Number(r.dispensed_g);
lookup[key(at)].meals.push({time:hm(at),minute:new Date(at+7*3600000).getUTCHours()*60+new Date(at+7*3600000).getUTCMinutes(),gramsValue:g,source:r.source==='schedule'?'Theo lịch':r.source==='manual'?'Cho ăn thêm':'Không rõ nguồn',status:lb.status,kind:lb.kind,grams:g===null?'Chưa cân':gram(g),empty:!done});
// S3-R3: "Hôm nay" counts only records at or before now.
if(at>=start&&at<=now&&done){count++;if(g!==null){measured++;sum+=g;}}}
// R3: the bowl value stays one short line ("0 bữa", "2 bữa" or grams); detail goes on its own line.
let todayText=count+' bữa',todayNote='';if(count&&measured===count)todayText=gram(sum);else if(measured)todayNote=gram(sum)+' đã cân';else if(count)todayNote='Chưa cân';
const out={range,days,todayText,todayNote,count,todayKey:key(start),nowMinutes:vn.getUTCHours()*60+vn.getUTCMinutes(),batchId:b.id};
context.set('s3Last',out);
return {s3history:Object.assign({state:'ready',hasData:true,pendingRange:range,note:''},out)};
