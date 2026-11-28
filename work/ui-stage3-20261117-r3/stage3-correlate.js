// S3-R2: tie one dashboard click to the command fn-build-cmd created for it.
// Input: fn-build-cmd output 2 (its debug output), unchanged code. For an issued command it is the
// same msg object carrying payload {requestId, action:'feed', source, ...}; for a blocked command it
// is {payload:{blocked:<reason>}}. Both carry the _msgid of the message s3-dispatch sent, because the
// Node-RED function runtime sets msg._msgid of every returned message to the input's _msgid.
// Messages from schedules, Telegram or the test button have no entry and are ignored.
const map=flow.get('s3FeedTokens')||{};
const id=msg&&msg._msgid;
if(typeof id!=='string'||!Object.prototype.hasOwnProperty.call(map,id))return null;
const entry=map[id];delete map[id];flow.set('s3FeedTokens',map);
if(!entry||typeof entry.token!=='string')return null;
const p=(msg.payload&&typeof msg.payload==='object')?msg.payload:{};
function friendly(r){
  const s=String(r||'');
  if(/^Co \d+ lenh chua co phan hoi/.test(s))return 'Máy đang làm một lần cho ăn khác. Chờ xong rồi thử lại.';
  if(/^Ket qua lenh truoc chua biet/.test(s))return 'Chưa rõ lần cho ăn trước ra sao. Kiểm tra máy trước khi cho ăn tiếp.';
  if(/^Chua co trang thai thiet bi/.test(s)||/^Thiet bi khong online/.test(s))return 'Máy đang mất kết nối nên chưa cho ăn được.';
  if(/^Du lieu muc hat chua cap nhat/.test(s))return 'Chưa có số liệu mới từ máy nên chưa cho ăn được.';
  if(/^Cam bien loi/.test(s))return 'Cảm biến của máy đang báo lỗi nên chưa cho ăn được.';
  if(/^Thiet bi dang chay/.test(s))return 'Máy đang cho ăn. Chờ xong rồi thử lại.';
  if(/^Muc hat qua thap/.test(s))return 'Thùng gần hết hạt. Thêm hạt rồi thử lại.';
  return 'Chưa cho ăn được lúc này.';
}
const out={s3feed:{token:entry.token}};
if(typeof p.requestId==='string'&&p.requestId&&p.action==='feed'){out.s3feed.requestId=p.requestId;}
else if(typeof p.blocked==='string'){out.s3feed.blocked=true;out.s3feed.message=friendly(p.blocked);out.s3feed.reason=p.blocked;}
else return null;
if(entry.socketid)out.socketid=entry.socketid;
return out;
