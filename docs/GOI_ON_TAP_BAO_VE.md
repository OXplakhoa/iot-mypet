# IoT MyPet #27 — Gói ôn tập trước buổi bảo vệ (bản 04/12/2026)

Tài liệu tự học cho thành viên nhóm. Mọi số liệu lấy từ firmware r3 đang chạy trên ESP32 thật, flow Node-RED đang chạy
production, và bản mô phỏng Wokwi V3. Thông tin cũ (HiveMQ, FlowFuse, broker nội bộ) **không còn dùng**.

## 1. Đề tài và mục tiêu

- Đề tài 27: **Máy cho thú cưng ăn**. Bài toán: cho ăn theo lịch hoặc theo lệnh từ xa, và cảnh báo khi thức ăn sắp hết.
- Yêu cầu của thầy: đủ **4 tầng** (Cảm biến → Mạng → Middleware → Ứng dụng), có **chiều lên** (dữ liệu từ thiết bị) và
  **chiều xuống** (lệnh tới thiết bị), có **mô phỏng chạy được**, có ít nhất một **tình huống cảnh báo/lỗi**.
- Tên thú cưng trong giao diện: Mun.

## 2. Bốn tầng

| Tầng | Thành phần | Làm gì |
|---|---|---|
| 1. Cảm biến & chấp hành | ESP32 DevKit, HC-SR04, servo MG90S qua driver PCA9685 | Đo khoảng cách tới mặt hạt → % hạt; mở cửa xả 90° trong 0,8 s rồi đóng |
| 2. Mạng | Wi-Fi 2,4 GHz, MQTT qua TLS cổng 8883, broker **EMQX Cloud** | Chuyển tin giữa thiết bị và máy chủ, mã hoá, phân quyền theo user |
| 3. Middleware | **Node-RED** (chạy Docker trên laptop), **MongoDB Atlas** (cloud) | Lịch cho ăn, luật kiểm tra, đối chiếu phản hồi, lưu lịch sử, cảnh báo |
| 4. Ứng dụng | Dashboard web (node-red-dashboard), **Telegram bot** | Xem mức hạt, bấm cho ăn, nhận thông báo, lệnh `/feed` `/status` |

### Chiều lên (uplink)
HC-SR04 đo khoảng cách → ESP32 tính `levelPct` → gửi `telemetry` mỗi 5 giây → EMQX → Node-RED kiểm tra dữ liệu →
cập nhật dashboard, lưu Atlas → nếu mức < 20 % thì gửi cảnh báo Telegram.

### Chiều xuống (downlink)
Bấm "Cho Mun ăn ngay" trên dashboard, gõ `/feed` trên Telegram, hoặc tới giờ một cữ trong lịch (chủ tự đặt, mặc định 07:00/18:00) → Node-RED kiểm luật → ghi lệnh
vào Atlas **trước** → publish `cmd` → EMQX → ESP32 kiểm tra lại → mở servo 0,8 s → gửi `ack completed` → Node-RED
cập nhật dashboard, lịch sử, gửi Telegram "Thú cưng vừa được cho ăn xong".

## 3. Cách tính mức hạt

- Cảm biến gắn trên nắp thùng, nhìn xuống mặt hạt. Gần = nhiều hạt.
- Hằng số: **5 cm = đầy (100 %)**, **25 cm = hết (0 %)**.
- Công thức: `levelPct = (25 − khoảng cách) / (25 − 5) × 100`, kẹp trong 0–100 %.
- Ví dụ: 15 cm → 50 %; 21 cm → 20 %; 24 cm → 5 %; 247 cm (không có gì phía trước) → 0 %.
- Đo mỗi 0,5 giây; xung TRIG 10 µs; chờ ECHO tối đa 30 ms, không có ECHO thì coi là lỗi cảm biến.
- Ngưỡng: **< 20 %** = sắp hết (cảnh báo); **> 25 %** = đã đổ thêm (hết cảnh báo) — cách nhau 5 % để không báo
  bật/tắt liên tục (hysteresis); **≤ 5 %** = chặn cho ăn.

## 4. MQTT — khái niệm và cách nhóm dùng

- **MQTT** là giao thức publish/subscribe nhẹ cho IoT. Thiết bị không gửi thẳng cho nhau mà gửi lên **broker** (EMQX);
  ai **subscribe** topic nào thì nhận tin của topic đó.
- **Topic** là "địa chỉ" của tin. Nhóm dùng tiền tố `iotmypet27/feeder01/`.
- **QoS** (mức đảm bảo giao tin): 0 = gửi một lần, có thể mất; **1 = ít nhất một lần, có thể trùng** (nhóm dùng QoS 1 cho
  mọi topic); 2 = đúng một lần, tốn nhất. Vì QoS 1 có thể trùng, mỗi lệnh có `requestId` để thiết bị bỏ lệnh trùng.
- **Retain**: broker giữ tin cuối cùng của topic và gửi ngay cho ai mới subscribe. Nhóm retain `telemetry` và `status`
  (dashboard mở ra là có số liệu ngay), nhưng **không bao giờ retain `cmd`** — nếu retain, mỗi lần ESP32 kết nối lại sẽ nhận
  lại lệnh cũ và cho ăn thêm. Firmware còn chủ động bỏ qua mọi `cmd` có cờ retain.
- **LWT (Last Will and Testament)**: lúc kết nối, ESP32 gửi trước cho broker một "di chúc" `{"state":"offline"}` trên topic
  `status`. Nếu ESP32 mất kết nối đột ngột (rút điện, mất Wi-Fi), broker tự phát tin này → dashboard báo "Mất kết nối".
- **Keepalive 30 s**: ESP32 và broker "ping" nhau; quá hạn thì broker coi là mất kết nối và phát LWT.
- **TLS cổng 8883**: kết nối được mã hoá; ESP32 kiểm tra chứng chỉ của broker bằng chứng chỉ gốc DigiCert Global Root G2
  (không dùng chế độ bỏ qua kiểm tra).
- **Phân quyền (ACL)**: user của thiết bị chỉ được publish 4 topic lên và subscribe `cmd`; user của Node-RED làm ngược lại.

### Bảng topic

| Topic | Chiều | Gửi → Nhận | QoS/retain | Khi nào |
|---|---|---|---|---|
| `telemetry` | lên | ESP32 → Node-RED | 1 / retain | mỗi 5 s (không gửi khi đang mở cửa) |
| `status` | lên | ESP32 → Node-RED | 1 / retain | mỗi 30 s, khi kết nối; LWT khi mất kết nối |
| `event` | lên | ESP32 → Node-RED | 1 / không | khi có sự kiện |
| `ack` | lên | ESP32 → Node-RED | 1 / không | mỗi lệnh: `accepted`, rồi `completed` hoặc `rejected` |
| `cmd` | xuống | Node-RED → ESP32 | 1 / **không retain** | khi có lệnh cho ăn |

### Payload mẫu

telemetry:
```json
{"distanceCm":12.4,"levelPct":63.0,"sensorValid":true,"lowFood":false,"state":"IDLE","msgSeq":812,"uptimeS":4051,"rssi":-54,"heapFree":201344,"chipTempC":52.6,"fw":"r3-20261203"}
```
- `state`: IDLE (rảnh), FEEDING (đang mở cửa), FAULT (cảm biến lỗi).
- `msgSeq`: số thứ tự tin, tăng dần — giúp phát hiện mất tin hoặc thiết bị khởi động lại.
- `rssi`: sóng Wi-Fi (dBm, gần 0 là mạnh; −54 là tốt). `heapFree`: RAM trống. `chipTempC`: nhiệt độ bên trong chip,
  **không phải nhiệt độ phòng**.

cmd (Node-RED gửi):
```json
{"requestId":"mx8vgm8h9gei7a","action":"feed","source":"schedule","issuedAt":1796385600000,"ttlMs":30000}
```
- `requestId`: mã duy nhất của lệnh. `source`: `manual` (bấm tay/Telegram) hoặc `schedule` (theo lịch).
- `issuedAt`: thời điểm gửi (mili giây từ 1970). `ttlMs`: lệnh chỉ có hiệu lực 30 giây.

ack (ESP32 trả lời):
```json
{"requestId":"mx8vgm8h9gei7a","status":"completed","reason":"ok","state":"IDLE","levelPct":61.0,"timeSync":true,"msgSeq":830}
```

event:
```json
{"event":"low_food_enter","levelPct":18.5,"msgSeq":820}
```
Các event: `low_food_enter`, `low_food_recovered`, `sensor_fault`, `feed_completed`, `online`.

status: `{"state":"online","uptimeS":4051,"msgSeq":813}` — LWT: `{"state":"offline"}`.

## 5. Node-RED xử lý thế nào

Node-RED là công cụ lập trình bằng cách nối các "node" thành luồng (flow). Flow MyPet chia 4 nhóm:

1. **Nhận dữ liệu**: 4 node `mqtt in` subscribe telemetry/status/event/ack. Node "validate + stale" kiểm tra telemetry
   hợp lệ và đánh dấu dữ liệu cũ (quá 15 s). Node status tính tuổi trạng thái (quá 45 s coi như mất kết nối).
2. **Lệnh cho ăn**:
   - Đầu vào: nút dashboard, Telegram `/feed`, lịch do chủ tự đặt (1–8 cữ, cách nhau ≥ 30 phút) bằng nút "Sửa lịch" trên dashboard hoặc `/lich 07:00 12:00 18:30` trên Telegram. Lịch lưu trong file `/data/mypet-schedule.json` (khởi động lại không mất). Một node "schedule tick" chạy mỗi 15 s, tới giờ cữ thì gửi lệnh; khoá chống trùng "ngày + giờ" bảo đảm mỗi cữ chỉ chạy 1 lần; cữ lỡ khi Node-RED tắt không chạy bù.
   - Node **"build feed cmd" (guard)** kiểm tra lần lượt: còn lệnh chưa có phản hồi? lệnh trước chưa rõ kết quả? chưa có
     trạng thái thiết bị? thiết bị không online / status cũ? telemetry cũ hơn 15 s? cảm biến lỗi? đang FEEDING? mức ≤ 5 %?
     Gặp điều kiện nào thì **chặn**, ghi lý do lên dashboard (và trả lời trên Telegram nếu lệnh đến từ `/feed`).
   - Hợp lệ → tạo `requestId`, đặt `ttlMs` 30000 → node **"Persist before MQTT"** ghi lệnh vào Atlas **trước** rồi mới
     publish `cmd`. Lý do: nếu laptop sập ngay sau khi gửi, vẫn còn bản ghi để đối chiếu.
   - Node **"correlate ACK"** ghép ACK với lệnh theo `requestId`: accepted → completed/rejected.
   - Node **"ACK timeout"** chạy mỗi 5 s: lệnh không có ACK kết thúc sau 30 s + 15 s dự phòng → "chưa rõ kết quả".
     **Không tự gửi lại**, vì có thể máy đã cho ăn mà chỉ mất ACK → gửi lại là cho ăn hai lần.
3. **Dashboard**: trang chủ (hình máy cho ăn, mức hạt, bữa tới, nút cho ăn, lịch hôm nay, hoạt động gần đây) và trang
   Kỹ thuật (thiết bị, MQTT, cơ sở dữ liệu, điều kiện cho ăn, gói tin gần nhất, nhật ký lệnh) có tooltip giải thích.
4. **Telegram**: hỏi Telegram mỗi 4 s xem có lệnh mới (`/feed`, `/status`, `/help`, `/id`); gửi tin khi cho ăn xong, bị
   từ chối, hoặc sắp hết hạt (có chống gửi trùng).

Tab thứ hai "MyPet History" ghi và đọc lịch sử trên MongoDB Atlas. Khi mất mạng, bản ghi được giữ trong "journal" trên
đĩa rồi đẩy lên sau.

Các nhóm được nối bằng **link node** (link out → link in) thay cho dây dài chồng chéo; về logic giống hệt nối dây.

## 6. Bảo vệ hai lớp

Lệnh cho ăn bị kiểm tra **hai lần**:
- Lớp 1 — Node-RED (guard ở mục 5).
- Lớp 2 — firmware ESP32: bỏ lệnh retain; lệnh sai định dạng; lệnh trùng `requestId` (nhớ 20 lệnh gần nhất); chưa đồng
  bộ giờ NTP (không biết lệnh cũ hay mới); lệnh quá 30 s hoặc "đến từ tương lai" quá 5 s; không ở trạng thái IDLE; cảm
  biến lỗi; mức ≤ 5 %. Bị chặn thì trả `ack rejected` kèm lý do: `expired`, `duplicate`, `no_time_sync`,
  `device_not_idle`, `sensor_invalid`, `food_level_at_or_below_5_percent`, `malformed`, `servo_write_failed`.
- Khi cửa đã mở, firmware **luôn đóng lại** dù cảm biến lỗi giữa chừng.
- Vì sao cần lớp 2: mạng có độ trễ, tin có thể trùng/đến muộn, và không được tin hoàn toàn vào máy chủ.

## 7. Mạch thật và mô phỏng Wokwi

| | Mạch thật | Wokwi V3 |
|---|---|---|
| HC-SR04 | TRIG GPIO27, ECHO GPIO5 | giống |
| Servo | qua PCA9685 (I2C SDA21/SCL22, địa chỉ 0x40, kênh 0) | nối thẳng GPIO23 (Wokwi không có linh kiện PCA9685) |
| Nút FEED / FAULT, LED | có trong code, chưa gắn | GPIO25 / GPIO26 / LED GPIO2 |
| Wi-Fi | Wi-Fi nhà | mạng ảo Wokwi-GUEST |
| Nguồn | adapter 9 V 3 A → module HW-131 5 V | ảo |

- Wokwi chạy **cùng code r3**, nối **cùng EMQX thật**, đóng vai `feeder01` → Node-RED, dashboard, Telegram không phân biệt
  được → chỉ chạy một trong hai (rút USB máy thật khi chạy Wokwi).
- Trong Wokwi: kéo thanh khoảng cách của HC-SR04 để giả lập hết hạt; nút FAULT đỏ để giả lập cảm biến hỏng; bấm Stop để
  giả lập mất điện (LWT → "Mất kết nối").
- Wokwi chạy chậm hơn thời gian thật (đo được ~55 %), và trang Wokwi phải luôn hiển thị (bị ẩn là mô phỏng dừng).

## 8. Chuyện thật đã gặp (kể với thầy rất có giá trị)

1. **Lệnh bị từ chối `expired` trên Wokwi (04/12)**: Wokwi chạy chậm nên đồng hồ trong ESP32 ảo trễ so với giờ thật. Lệnh
   do Node-RED gửi mang giờ thật → máy ảo thấy lệnh "đến từ tương lai" > 5 s → từ chối. Đây đúng là luật an toàn chống lệnh
   bất thường. Cách xử lý: bản mô phỏng đồng bộ NTP mỗi 15 s và chấp nhận lệnh đi trước đồng hồ ảo tối đa 10 phút; máy
   thật giữ nguyên luật chặt.
2. **Dashboard báo "Mất kết nối" khi mở tab khác (04/12)**: tab Wokwi bị ẩn → trình duyệt dừng mô phỏng → telemetry ngừng
   → sau 15–45 s Node-RED coi như mất kết nối và khoá nút cho ăn. Chứng tỏ cơ chế phát hiện dữ liệu cũ hoạt động.
3. **Cữ 18:00 ngày 04/12 trên máy thật**: lệnh theo lịch gửi đúng 18:00:00, máy nhận sau 1,2 s, hoàn tất 1,3 s. Ngay trong
   lúc servo quay, cảm biến mất tín hiệu → FAULT → Node-RED khoá cho ăn. Nghi do dây TRIG chỉ quấn tạm, bung khi rung.
   Bài học: phải hàn dây, cố định cảm biến.
4. **Lỗi cũ "cho ăn liên tục"** trong code mẫu ban đầu: `loop()` gọi hàm xả hạt mỗi vòng → nhóm viết lại theo máy trạng
   thái IDLE → FEEDING → IDLE với thời gian mở cố định.

## 9. Nói thẳng các giới hạn

- **Định lượng theo thời gian, không theo gam**: mỗi cữ mở 0,8 s. Chưa có loadcell nên không biết bao nhiêu gam rơi ra.
  ACK `completed` chỉ chứng minh servo đã chạy đủ chu kỳ.
- **Chưa có điều khiển bằng giọng nói**; dùng Telegram và dashboard thay thế (đề cho phép "Telegram Bot / tương đương").
- **Chưa có cảm biến nhiệt độ môi trường** (đề ghi tuỳ chọn).
- **Node-RED chạy trên laptop**: laptop ngủ là không có lịch cho ăn. Hướng cải tiến: chạy trên Raspberry Pi/VPS.
- Cữ theo lịch bị chặn hiện chỉ ghi trên dashboard, chưa báo Telegram. Hướng cải tiến: báo "lỡ bữa".
- ECHO của HC-SR04 (5 V) đang nối thẳng vào ESP32 (3,3 V), chưa có cầu chia áp. Cơ khí thùng/cửa xả chưa hoàn chỉnh.

## 10. Câu hỏi thầy có thể hỏi (tự trả lời trước khi đọc đáp án)

1. **Hệ thống gồm 4 tầng nào?** — Cảm biến/chấp hành (ESP32, HC-SR04, servo), Mạng (Wi-Fi, MQTT/TLS, EMQX), Middleware
   (Node-RED, MongoDB Atlas), Ứng dụng (Dashboard, Telegram).
2. **Vì sao dùng MQTT mà không dùng HTTP?** — Nhẹ, kết nối giữ liên tục nên lệnh xuống thiết bị ngay (HTTP phải hỏi liên
   tục), có QoS, retain, LWT sẵn cho IoT.
3. **QoS nhóm dùng là mấy, vì sao?** — QoS 1: không mất tin; trùng thì xử lý bằng `requestId`. QoS 2 tốn hơn, không cần.
4. **Retain là gì, topic nào retain?** — Broker giữ tin cuối. Retain telemetry/status; không retain cmd để tránh cho ăn lại.
5. **LWT là gì?** — Tin "di chúc" broker phát khi thiết bị mất kết nối đột ngột → dashboard biết máy offline.
6. **Làm sao biết thiết bị còn sống?** — Status mỗi 30 s + telemetry mỗi 5 s + LWT; Node-RED coi telemetry > 15 s hoặc
   status > 45 s là cũ.
7. **Một lệnh cho ăn đi qua những đâu?** — Dashboard/Telegram/lịch → guard Node-RED → ghi Atlas → `cmd` → EMQX → ESP32
   kiểm tra → servo → `ack` → Node-RED → dashboard + Telegram.
8. **Nếu mất mạng giữa chừng thì sao?** — Không có ACK sau 45 s → "chưa rõ kết quả", không tự gửi lại để tránh cho ăn hai
   lần; người dùng kiểm tra rồi xác nhận.
9. **Nếu tin `cmd` bị gửi trùng?** — ESP32 nhớ 20 `requestId` gần nhất, trùng thì trả `rejected duplicate`.
10. **Lệnh cũ đến muộn thì sao?** — `issuedAt` + `ttlMs` 30 s; quá hạn → `rejected expired`. Cần giờ chuẩn từ NTP.
11. **Mức hạt tính thế nào?** — Khoảng cách 5 cm = 100 %, 25 cm = 0 %, nội suy tuyến tính.
12. **Cảnh báo hết hạt hoạt động thế nào?** — Dưới 20 % → event `low_food_enter` → Telegram + dashboard; trên 25 % mới
    hết cảnh báo (hysteresis chống nhấp nháy).
13. **Bảo mật thế nào?** — TLS 8883 kiểm tra chứng chỉ; user/mật khẩu riêng cho thiết bị và Node-RED; ACL giới hạn topic;
    mật khẩu không nằm trong repo.
14. **Vì sao phải ghi Atlas trước khi gửi lệnh?** — Để luôn có dấu vết lệnh dù hệ thống sập ngay sau khi gửi.
15. **Mô phỏng Wokwi khác mạch thật ở đâu?** — Servo nối thẳng GPIO23 thay vì qua PCA9685; Wi-Fi ảo; còn lại cùng code,
    cùng broker.
16. **Lịch cho ăn đặt ở đâu?** — Ở Node-RED, không ở ESP32. Chủ tự đặt số cữ và giờ (dashboard "Sửa lịch" hoặc Telegram `/lich`), mặc định 07:00 và 18:00. Đổi lịch không cần nạp lại firmware. Đã thử thật 04/12: cữ 23:03 và 23:13 mỗi cữ chạy đúng 1 lần.
17. **Tình huống bất thường đã xử lý?** — Mất kết nối (LWT), hết hạt (chặn ≤ 5 %), cảm biến lỗi (FAULT), lệnh trùng/hết hạn,
    không có ACK (chưa rõ kết quả).
18. **Có biết đã xả bao nhiêu gam không?** — Không. Định lượng theo thời gian 0,8 s; cần loadcell để đo gam.
19. **PCA9685 để làm gì?** — Driver PWM 16 kênh qua I2C, tạo xung servo ổn định và tách nguồn servo khỏi ESP32.
20. **Hướng phát triển?** — Loadcell đo gam, chạy Node-RED trên Pi/VPS, báo lỡ bữa qua Telegram, hàn mạch + cầu chia áp
    ECHO, hoàn thiện cơ khí thùng hạt.
