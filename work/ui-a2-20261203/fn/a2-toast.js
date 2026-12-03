// A2 toast: turns the one-sentence alert/recover text that fn-event already produced (already limited to once
// per 60 s per kind) into a toast for the owner page. Replaces the stock ui_toast nodes. Low food, fault and
// unknown stay until dismissed; recovered hides itself after 4 s (done in the page).
const t=String((msg&&msg.payload)||'');
if(!t)return null;
let kind='low',title='Sắp hết hạt';
if(/^Máy chưa đo/.test(t)){kind='fault';title='Lỗi cảm biến';}
else if(/^Đã có thêm hạt/.test(t)){kind='recover';title='Đã đổ thêm hạt';}
return {a2toast:{kind,title,text:t,sticky:kind!=='recover'}};
