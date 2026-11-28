const now=Date.now(), last=flow.get('lastTelemetry'), st=flow.get('lastStatus');
const d=last&&last.data||{}, age=last?Math.max(0,Math.floor((now-last.at)/1000)):null;
const online=flow.get('statusStale')!==true&&flow.get('deviceOnline')!==false&&!!st&&st.state==='online'&&now-st.at>=0&&now-st.at<=45000;
const fresh=!!last&&last.live===true&&now-last.at>=0&&now-last.at<=15000;
const valid=d.sensorValid===true&&typeof d.levelPct==='number'&&Number.isFinite(d.levelPct)&&d.levelPct>=0&&d.levelPct<=100;
const pending=flow.get('pending')||{};
const prs=Object.values(pending).filter(Boolean), unknown=prs.filter(p=>p.status==='timeout').length;
const busy=prs.some(p=>p.status==='pending'||p.status==='accepted')||d.state==='FEEDING';
let gateText='Sẵn sàng cho ăn', canFeed=true;
if(!online){gateText='Thiết bị chưa trực tuyến. Kiểm tra nguồn và mạng.';canFeed=false;}
else if(unknown){gateText='Chưa rõ kết quả lệnh trước. Kiểm tra thực tế trước khi tiếp tục.';canFeed=false;}
else if(busy){gateText='Đang xử lý một lệnh. Vui lòng chờ phản hồi.';canFeed=false;}
else if(!fresh){gateText='Dữ liệu mức hạt chưa cập nhật. Chờ thiết bị gửi lại.';canFeed=false;}
else if(!valid||d.state==='FAULT'){gateText='Cảm biến báo lỗi. Kiểm tra thiết bị trước khi cho ăn.';canFeed=false;}
else if(d.levelPct<=5){gateText='Mức hạt quá thấp. Châm thêm hạt để tiếp tục.';canFeed=false;}
const ui={online,fresh,hasTelemetry:!!last,canFeed,gateText,unknown,busy,
 ageText:age===null?'Chưa nhận dữ liệu':(!last.live?'Bản lưu từ broker, chưa rõ thời điểm đo':(age===0?'Vừa cập nhật':'Cập nhật '+age+' giây trước')),
 clock:new Date(now).toLocaleDateString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',weekday:'long',day:'2-digit',month:'2-digit'}),
 telegramConfigured:!!(env.get('MYPET_TELEGRAM_BOT_TOKEN')&&env.get('MYPET_TELEGRAM_CHAT_ID'))};
return [{ui,levelValid:valid,level:valid?d.levelPct:undefined},{enabled:canFeed},{enabled:prs.some(p=>p.status==='timeout')}];
