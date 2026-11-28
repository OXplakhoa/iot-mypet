// Runs only within hist-tab: read the completed batch produced by fn-hist-ui-result.
const b=flow.get('histBatch');
if(!b || !b.complete || b.error || !b.results || !b.results.rows || !b.results.rows.ok){return {s3history:{range:(flow.get('s3Range')===30?30:7),days:[],todayText:'Chưa cân',count:0,note:b&&b.error?'Không thể đọc lịch sử.':'Đang tải…'}};}
const range=flow.get('s3Range')===30?30:7, now=Date.now();
const vn=new Date(now+7*3600000);const start=Date.UTC(vn.getUTCFullYear(),vn.getUTCMonth(),vn.getUTCDate())-7*3600000;
function key(ms){return new Date(ms+7*3600000).toISOString().slice(0,10);}
function hm(ms){const d=new Date(ms+7*3600000);return String(d.getUTCHours()).padStart(2,'0')+':'+String(d.getUTCMinutes()).padStart(2,'0');}
function gram(g){return Number(g).toLocaleString('vi-VN',{maximumFractionDigits:1})+' g';}
const days=[];const lookup={};for(let i=0;i<range;i++){const d=start-i*86400000,k=key(d),o={key:k,label:i===0?'Hôm nay':i===1?'Hôm qua':['CN','T2','T3','T4','T5','T6','T7'][new Date(d+7*3600000).getUTCDay()],meals:[]};days.push(o);lookup[k]=o;}
let count=0,measured=0,sum=0;
for(const r of b.results.rows.rows){const at=Number(r.event_at_utc);if(!Number.isFinite(at)||!lookup[key(at)])continue;const st=String(r.cycle_status||r.command_status||'');const done=st==='completed'||st==='completed_after_timeout';let g=null;if(r.dispensed_g!==null&&r.dispensed_g!==undefined&&r.dispensed_g!==''&&Number.isFinite(Number(r.dispensed_g)))g=Number(r.dispensed_g);
const status=done?'Hoàn tất':(st==='rejected'?'Lỡ bữa':(st==='timeout'||st==='resolved_unknown'?'Chưa rõ kết quả':'Không có ghi nhận'));
lookup[key(at)].meals.push({time:hm(at),minute:new Date(at+7*3600000).getUTCHours()*60+new Date(at+7*3600000).getUTCMinutes(),gramsValue:g,source:r.source==='schedule'?'Theo lịch':r.source==='manual'?'Cho ăn thêm':'Không rõ nguồn',status:status,grams:g===null?'Chưa cân':gram(g),empty:!done});
if(at>=start&&at<start+86400000&&done){count++;if(g!==null){measured++;sum+=g;}}}
let todayText=count===0?'Chưa cân':count+' bữa';if(count&&measured===count)todayText=gram(sum);else if(measured)todayText+=', '+gram(sum)+' đã cân';
return {s3history:{range,days,todayText,count,todayKey:key(start),nowMinutes:vn.getUTCHours()*60+vn.getUTCMinutes(),note:''}};
