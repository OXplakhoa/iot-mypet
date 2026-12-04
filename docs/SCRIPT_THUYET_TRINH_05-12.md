# Script thuyết trình + sketch demo — IoT MyPet #27 (05/12/2026)

Dựa trên slide Canva "Máy cho thú cưng ăn" (12 trang, đọc lúc 04/12 23:20). Thời lượng gợi ý: **thuyết trình ~8 phút,
demo ~8 phút**, còn lại hỏi đáp. Lời nói viết theo văn nói, có thể đọc gần như nguyên văn.

## A. Cần sửa trên slide trước khi trình bày

| Slide | Vấn đề | Sửa thành |
|---|---|---|
| 7 MQTT contract | Ghi topic `state`, `availability`, `command` — **không có trong hệ thống**; thiếu `event`. Thầy hỏi payload là lộ ngay. | 5 topic thật dưới `iotmypet27/feeder01/`: **telemetry** (thiết bị → cloud, QoS1, retain), **status** (online/offline, LWT, retain), **event** (sắp hết hạt, cảm biến lỗi, cho ăn xong), **ack** (accepted/completed/rejected), **cmd** (cloud → thiết bị, **không retain**) |
| 5 Tầng 1 | Tiêu đề "Wokwi V2", ảnh mạch cũ | "Wokwi V3 (nối EMQX thật)", thay ảnh bằng `evidence/dashboard-a2-20261204/anh-giao-dien/07-wokwi-mach.png`. Ghi chú nhỏ: mạch thật servo đi qua PCA9685 (I2C 0x40), Wokwi nối thẳng GPIO23 |
| 10 Kiểm thử | "26/26 ca", "0 lệnh trùng lọt qua" — không có nguồn đo tương ứng | Số có bằng chứng: **133/133** test firmware trên máy, **112/112** test dashboard + lịch (offline), thử thật trên ESP32 ngày 04/12 (cho ăn tay, theo lịch 18:00, lịch tự đặt 23:03/23:13 — mỗi cữ đúng 1 lệnh). Bỏ "0 lệnh trùng" hoặc ghi "test chống trùng: đạt" |
| 12 Giới hạn | "Chưa đo pin dài hạn" — máy chạy adapter, không có pin | "**Chưa đo gam** (định lượng theo thời gian 0,8 s, chưa loadcell)", "**Node-RED chạy trên laptop**", "Cơ khí thùng/cửa xả chưa hoàn chỉnh" |
| 6 FeedController | "Timeout motor" dễ hiểu nhầm | "Mở cửa cố định 0,8 s, luôn đóng lại" |
| 8 Node-RED | Ảnh flow chưa có lịch tự đặt | (Tuỳ chọn) chụp lại flow; thêm dòng "Lịch do chủ tự đặt 1–8 cữ" |
| (thêm) | Chưa nhắc tính năng mới | Có thể ghép vào slide 9: "Sửa lịch trên dashboard / Telegram `/lich`" |

Phần còn lại (kiến trúc 4 tầng slide 4, công thức mức hạt slide 5, dashboard slide 9) khớp hệ thống.

## B. Lời thuyết trình theo slide

**Slide 1 — Tựa đề (15 s)**
"Em chào thầy. Nhóm 6, đề tài 27: Máy cho thú cưng ăn. Nhóm làm trọn một hệ IoT bốn tầng, chạy được trên mạch thật,
có mô phỏng Wokwi, và em sẽ demo trực tiếp sau phần trình bày."

**Slide 2 — Bài toán → Mục tiêu → Phạm vi (40 s)**
"Bài toán có hai ý: chủ bận thì bữa ăn của thú cưng dễ trễ, và nhìn từ xa thì không biết thùng còn bao nhiêu hạt.
Mục tiêu: cho ăn từ xa, cho ăn theo lịch, và **mọi lệnh đều có phản hồi** — bấm xong biết máy đã làm hay chưa.
Phạm vi: mô hình thật quy mô bàn thí nghiệm cộng mô phỏng; máy hỗ trợ chứ không thay việc chăm sóc trực tiếp."

**Slide 3 — Tiến độ 10 tuần (20 s)**
"Nhóm đi theo 5 chặng: khảo sát; Wokwi và firmware; MQTT và Node-RED; dashboard và Telegram bot; cuối cùng là
kiểm thử và demo trên phần cứng thật."

**Slide 4 — Kiến trúc 4 tầng (1 phút 30) — slide quan trọng nhất**
"Tầng 1, cảm nhận và chấp hành: ESP32 đọc cảm biến siêu âm HC-SR04 để biết mức hạt, và điều khiển servo MG90S qua
driver PCA9685 để mở cửa xả.
Tầng 2, mạng: Wi-Fi, giao thức MQTT chạy trên TLS cổng 8883 tới broker EMQX Cloud.
Tầng 3, trung gian: Node-RED nhận dữ liệu, chạy lịch cho ăn, kiểm tra điều kiện trước khi gửi lệnh, và lưu lịch sử
vào MongoDB Atlas.
Tầng 4, ứng dụng: dashboard web và Telegram bot.
Luồng đi hai chiều: **chiều lên** là telemetry mỗi 5 giây — khoảng cách, phần trăm hạt, trạng thái máy; **chiều
xuống** là lệnh cho ăn, và máy trả lại ack để Node-RED biết lệnh đã xong."

**Slide 5 — Tầng 1, mạch và công thức (1 phút)**
"Cảm biến gắn trên nắp, nhìn xuống mặt hạt: càng gần là càng đầy. 5 cm là đầy 100 %, 25 cm là hết 0 %, ở giữa nội
suy tuyến tính theo công thức này, kẹp trong 0–100 %. Dưới 20 % là cảnh báo sắp hết, trên 25 % mới tắt cảnh báo —
khoảng chênh 5 % để không báo bật tắt liên tục. Đây là mạch trên Wokwi, chạy **cùng code** với mạch thật và nối
**cùng broker EMQX thật**; khác duy nhất là servo nối thẳng chân 23 vì Wokwi không có linh kiện PCA9685."

**Slide 6 — FeedController, an toàn tại biên (50 s)**
"Firmware là một máy trạng thái: rảnh → đang cho ăn → rảnh. Cloud chỉ **yêu cầu**, còn ESP32 tự kiểm tra lần cuối:
lệnh trùng mã thì bỏ, lệnh quá 30 giây thì bỏ, chưa đồng bộ giờ thì bỏ, cảm biến lỗi hoặc còn dưới 5 % thì từ chối.
Cửa chỉ mở 0,8 giây rồi **luôn đóng lại**, kể cả khi có lỗi giữa chừng."

**Slide 7 — MQTT (1 phút)** *(sau khi sửa slide)*
"Năm topic: telemetry và status đi lên, có retain để dashboard mở ra là có số ngay; event cho các sự kiện như sắp hết
hạt; ack là phản hồi của từng lệnh; cmd đi xuống và **không bao giờ retain** — nếu retain, mỗi lần ESP32 kết nối lại
sẽ nhận lại lệnh cũ và cho ăn thêm. Tất cả dùng QoS 1; vì QoS 1 có thể trùng nên mỗi lệnh có requestId để chống trùng.
Khi thiết bị mất điện, broker tự phát tin 'offline' nhờ LWT. Bảo mật: TLS 8883, mỗi bên một tài khoản, ACL chỉ cho
thiết bị ghi đúng topic của nó."

**Slide 8 — Node-RED (1 phút)**
"Flow chia 4 nhóm: nhận dữ liệu; lệnh cho ăn; dashboard; Telegram. Lệnh từ nút bấm, từ Telegram hay từ lịch đều đi
qua **một cổng kiểm tra chung**: máy có online không, dữ liệu có cũ quá 15 giây không, cảm biến có lỗi không, còn hạt
không. Qua được thì **ghi lệnh vào Atlas trước**, rồi mới gửi xuống. Không nhận được ack trong 45 giây thì đánh dấu
'chưa rõ' chứ **không tự gửi lại**, vì có thể máy đã cho ăn mà chỉ mất ack. Lịch cho ăn do chủ tự đặt, từ 1 đến 8
cữ, mỗi cữ chạy đúng một lần mỗi ngày."

**Slide 9 — Dashboard + Telegram (40 s)**
"Trang chủ dành cho chủ nuôi: mức hạt, bữa tới, nút cho ăn với 3 bước Gửi lệnh – Máy đã nhận – Đã cho ăn, lịch sử
bữa ăn. Trang Kỹ thuật cho nhóm xem gói tin thô, trạng thái MQTT, cơ sở dữ liệu. Telegram để nhận cảnh báo và gõ
`/feed`, `/status`, `/lich`."

**Slide 10 — Kiểm thử (30 s)** *(sau khi sửa số)*
"Nhóm kiểm thử tự động cả firmware lẫn Node-RED, và kiểm trên mạch thật: cho ăn bằng tay, cho ăn theo lịch 18:00,
và lịch tự đặt — mỗi cữ đúng một lệnh."

**Slide 11 — Phần cứng, bench 04/12 (30 s)**
"Đây là gói tin và nhật ký lệnh thật từ ESP32 hôm 04/12: lệnh hoàn tất sau khoảng 1,3 giây."

**Slide 12 — Đánh giá (40 s)**
"Đạt: luồng hai chiều đủ bốn tầng, bảo vệ hai lớp, dashboard và bot. Giới hạn em nói thẳng: máy định lượng theo thời
gian chứ **chưa đo được gam** vì chưa có loadcell — ack 'xong' chỉ chứng minh servo đã chạy đủ chu kỳ; Node-RED đang
chạy trên laptop; cơ khí chưa hoàn thiện. Hướng tiếp: loadcell, chạy Node-RED trên Raspberry Pi hoặc VPS, báo lỡ bữa
qua Telegram. Em xin phép chuyển sang demo."

## C. Sketch demo (~8 phút)

Chuẩn bị trước giờ: xem `docs/CHAY_DEMO_05-12.md` mục 0–1. Màn hình chiếu: dashboard trang chủ; điện thoại mở Telegram.

| Phút | Làm | Nói |
|---|---|---|
| 0:00 | Chỉ header "Đã kết nối", mức hạt | "Máy đang online, đây là telemetry thật gửi mỗi 5 giây." |
| 0:30 | Đưa bìa lại gần / ra xa cảm biến | "Khoảng cách đổi → phần trăm đổi sau vài giây: đây là chiều lên." |
| 1:30 | Bấm **Cho Mun ăn ngay**, chỉ servo | "Lệnh đi xuống: Gửi lệnh → Máy đã nhận → Đã cho ăn. Telegram cũng báo." |
| 2:30 | Telegram gõ `/feed` | "Ứng dụng thứ hai, cùng một cổng kiểm tra." |
| 3:30 | Bìa ra xa → < 20 % | "Cảnh báo sắp hết hạt trên dashboard và Telegram." |
| 4:30 | Bìa xa hơn → ≤ 5 %, bấm cho ăn | "Nút bị khoá kèm lý do — guard chặn, máy không quay." |
| 5:00 | Đưa mức hạt về bình thường. **Sửa lịch**: thêm một cữ cách hiện tại 2–3 phút | "Chủ tự đặt lịch; tới giờ máy tự cho ăn đúng một lần." (để chờ chạy ngầm) |
| 5:30 | Mở trang **Kỹ thuật** | "Gói tin MQTT thô: telemetry có distanceCm, levelPct, state, msgSeq…; cmd có requestId, issuedAt, ttlMs." |
| ~7:00 | Cữ lịch chạy, servo quay | "Lệnh này do lịch tạo, lịch sử ghi 'Theo lịch'." |
| 7:30 | Rút điện ESP32, chờ | "Mất điện đột ngột: sau tối đa ~45 giây broker phát LWT, dashboard báo Mất kết nối và khoá nút." |
| 8:15 | Cắm lại | "Máy tự kết nối lại." |
| (nếu được hỏi) | Wokwi | Rút ESP32 thật trước, chạy Wokwi V3 — xem `CHAY_DEMO_05-12.md` mục 3 |

Sau demo: xoá cữ thử khỏi lịch, để lại 07:00/18:00.
