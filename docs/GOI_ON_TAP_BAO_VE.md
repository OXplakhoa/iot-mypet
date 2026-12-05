# IoT MyPet #27 — Ôn tập bảo vệ (bản 05/12/2026, viết lại cho thật rõ)

Đọc theo thứ tự: mục 1–6 là **hiểu gốc** (MQTT, EMQX, ai nghe ai nói, chiều lên/xuống, QoS, ACK). Mục 7 giải nghĩa
**từng ô trên trang Kỹ thuật**. Mục 8 nói **thầy hỏi gì thì mở trang nào**. Mục 9 chỉ **code nằm ở đâu**. Mục 10–14 là
phần cũ đã sửa lại, cuối cùng là 20 câu hỏi.

Mọi số liệu lấy từ firmware r3 trên ESP32 thật (`firmware/pet_feeder_esp32/src/`), flow Node-RED đang
chạy (`nodered/dashboard/flows-a2.json`) và Wokwi V3 (`simulation/wokwi_v3_emqx/`).

> ⚠️ Thư mục `firmware/pet_feeder_esp32/` là **bản cũ** (chân TRIG 18 / ECHO 19, servo nối thẳng). **Đừng mở bản đó cho
> thầy xem.** Bản đang chạy trên máy thật là `firmware/pet_feeder_esp32/src/main.cpp` (TRIG 27 / ECHO 5).

---

## 1. MQTT, EMQX, MongoDB — ba thứ khác nhau

Hình dung bằng chuyện gửi thư:

| | Là gì | Ví như | Có lưu dữ liệu lâu dài không? |
|---|---|---|---|
| **MQTT** | Một **giao thức** (bộ luật): cách đóng gói tin, cách đăng ký nhận, mức đảm bảo giao (QoS) | Luật gửi thư của bưu điện: ghi địa chỉ thế nào, gửi bảo đảm thế nào | Không — nó chỉ là luật |
| **EMQX Cloud** | Một **phần mềm broker** chạy trên mây, làm đúng luật MQTT | **Bưu điện**: nhận thư từ người gửi, chuyển ngay cho ai đã đăng ký nhận | **Không.** Chỉ giữ **1 tin cuối** của topic nào có cờ *retain*. Không có lịch sử |
| **MongoDB Atlas** | Một **cơ sở dữ liệu** trên mây | **Tủ hồ sơ**: cất lại mọi lệnh, mọi phản hồi, mẫu mức hạt | **Có** — lịch sử 7 ngày trên dashboard đọc từ đây |

Nói gọn với thầy: *"MQTT là giao thức, EMQX là broker cài giao thức đó. EMQX **không phải database** — nó chỉ chuyển
tin trong tích tắc. Lịch sử nằm ở MongoDB Atlas, do Node-RED ghi vào."*

Ngoài EMQX còn nhiều broker khác cũng nói MQTT: Mosquitto, HiveMQ (nhóm từng dùng HiveMQ và Mosquitto ở các tuần đầu,
nay đã thay bằng EMQX). Đổi broker thì code gần như giữ nguyên, chỉ đổi địa chỉ và tài khoản — đó là cái lợi của việc
dùng giao thức chuẩn.

## 2. Ai publish, ai subscribe topic nào (trong project này)

- **Publish** = gửi tin lên một topic. **Subscribe** = đăng ký nhận mọi tin của một topic.
- Thiết bị và Node-RED **không bao giờ nói chuyện trực tiếp**: cả hai chỉ nối tới EMQX. Vì vậy ESP32 và laptop **không
  cần chung mạng Wi-Fi** — chỉ cần cả hai ra được Internet.
- Tiền tố chung: `iotmypet27/feeder01/`

| Topic | Ai **publish** (gửi) | Ai **subscribe** (nhận) | Nội dung |
|---|---|---|---|
| `telemetry` | ESP32 | Node-RED | số đo mỗi 5 giây |
| `status` | ESP32 (và **EMQX** gửi hộ khi ESP32 mất kết nối — LWT) | Node-RED | online / offline |
| `event` | ESP32 | Node-RED | sắp hết hạt, đã đổ thêm, lỗi cảm biến, cho ăn xong |
| `ack` | ESP32 | Node-RED | trả lời từng lệnh: accepted → completed / rejected |
| `cmd` | Node-RED | ESP32 | lệnh cho ăn |

Bằng chứng trong code/flow:
- ESP32 subscribe `cmd`: `main.cpp:548` — `mqttClient.subscribe(TOPIC_CMD, 1);`
- Node-RED subscribe 4 topic: trong editor, nhóm **"1. Nhận dữ liệu từ máy (MQTT vào)"** có 4 node tím `mqtt in` tên
  `telemetry`, `status`, `event`, `ack`.
- Node-RED publish `cmd`: **không dùng node `mqtt out`**, mà do node **"Persist before MQTT"** (nhóm 2) — node này ghi lệnh
  vào Atlas trước rồi mới publish.

**Dashboard và Telegram không dùng MQTT.** Dashboard nói chuyện với Node-RED qua WebSocket (trình duyệt ↔ Node-RED).
Telegram: Node-RED cứ 4 giây gọi HTTPS hỏi Telegram "có tin nhắn mới không" (node "Telegram poll 4s" → "Telegram
getUpdates"), và gửi tin bằng HTTPS (node "Send to Telegram").

**Phân quyền trên EMQX (ACL)** — mỗi bên một tài khoản, mặc định cấm hết, chỉ mở đúng phần cần:
- Tài khoản thiết bị: chỉ được publish 4 topic lên, chỉ được subscribe `cmd`.
- Tài khoản Node-RED: ngược lại — subscribe 4 topic, chỉ publish `cmd`.
- Nên dù lộ mật khẩu thiết bị, kẻ xấu cũng **không gửi được lệnh cho ăn**.

## 3. "Chiều lên" và "chiều xuống" là gì

Đơn giản là **hướng dữ liệu chạy** so với thiết bị:

- **Chiều lên (uplink)**: từ **thiết bị lên** người dùng. Cảm biến đo → ESP32 → EMQX → Node-RED → dashboard/Telegram.
  Mục đích: **biết** chuyện gì đang xảy ra (còn bao nhiêu hạt, máy còn sống không).
- **Chiều xuống (downlink)**: từ **người dùng xuống** thiết bị. Nút bấm/Telegram/lịch → Node-RED → EMQX → ESP32 → servo.
  Mục đích: **ra lệnh** cho máy làm gì đó.

Thầy yêu cầu đủ hai chiều vì một hệ IoT thật vừa phải **giám sát** (lên) vừa phải **điều khiển** (xuống). Sau mỗi lệnh
xuống, máy luôn gửi **ack** đi lên — nên một lần cho ăn là một vòng khép kín: xuống rồi lên.

### 3a. Lần theo một gói telemetry (chiều lên), từng bước

```mermaid
sequenceDiagram
  participant S as HC-SR04
  participant E as ESP32 (firmware r3)
  participant B as EMQX Cloud
  participant N as Node-RED
  participant D as MongoDB Atlas
  participant U as Dashboard / Telegram
  S->>E: mỗi 0,5 s: thời gian ECHO
  E->>E: đổi ra cm, ra levelPct
  E->>B: mỗi 5 s: PUBLISH telemetry (QoS 1, retain)
  B-->>E: PUBACK (đã nhận)
  B->>N: chuyển tin cho Node-RED (đã subscribe)
  N->>N: validate + stale (hợp lệ? cũ quá 15 s?)
  N->>U: cập nhật % hạt (mỗi 2 s vẽ lại)
  N->>D: lưu mẫu mức hạt (Sample candidate)
```

| Bước | Ở đâu | Xem tận mắt ở đâu |
|---|---|---|
| 1. Đo | ESP32 phát xung TRIG 10 µs, đo thời gian ECHO, đổi ra cm | Serial monitor (USB) in `cm=…` |
| 2. Tính % | `distanceToLevel()` trong `main.cpp:150` | VS Code |
| 3. Đóng gói JSON, publish `telemetry` | `main.cpp`, gọi `queueMessage(TOPIC_TELEMETRY, payload, true, 1)` | — |
| 4. Broker nhận và chuyển | EMQX Cloud | Console EMQX: số kết nối, số tin/giây |
| 5. Node-RED nhận | node `mqtt in` "telemetry" → "validate + stale" | Editor Node-RED: **khung Debug** bên phải hiện từng tin |
| 6. Hiện lên dashboard | "Read-only dashboard presentation state" → "Stage 3 Mun" | Trang chủ: % hạt đổi; trang Kỹ thuật: khung **Gói tin gần nhất** |
| 7. Lưu lịch sử | "Sample candidate" → "Persist before MQTT" → Atlas | Trang Kỹ thuật: **Cơ sở dữ liệu → Ghi gần nhất** |
| 8. Cảnh báo (nếu < 20 %) | ESP32 gửi `event low_food_enter` → "event -> alert/history" → Telegram | Điện thoại rung |

### 3b. Lần theo một lệnh cho ăn (chiều xuống rồi lên lại)

```mermaid
sequenceDiagram
  participant U as Nút / Telegram / Lịch
  participant N as Node-RED
  participant D as MongoDB Atlas
  participant B as EMQX Cloud
  participant E as ESP32
  participant V as Servo
  U->>N: yêu cầu cho ăn
  N->>N: build feed cmd (guard: online? dữ liệu mới? còn hạt?)
  N->>D: Persist before MQTT: ghi lệnh TRƯỚC
  N->>B: PUBLISH cmd (QoS 1, KHÔNG retain)
  B->>E: chuyển lệnh (ESP32 đã subscribe cmd)
  E->>E: kiểm lại: trùng? quá 30 s? cảm biến? còn hạt?
  E->>B: ack accepted
  E->>V: mở 90°, chờ 0,8 s, đóng
  E->>B: ack completed
  B->>N: chuyển 2 ack
  N->>N: correlate ACK (ghép theo requestId)
  N->>D: ghi kết quả
  N->>U: dashboard 3 bước xong + Telegram "đã cho ăn"
```

Số đo thật trên ESP32 ngày 04/12: từ lúc Node-RED gửi tới lúc có `completed` khoảng **1,3 giây**.

Xem tận mắt: trang Kỹ thuật → **Nhật ký lệnh** (mỗi dòng một `requestId`, giờ gửi, sau bao lâu thì accepted, sau bao
lâu thì xong). Editor Node-RED → khung Debug hiện tin `cmd` và `ack`.

## 4. QoS 1 là gì (nhóm dùng QoS 1 cho mọi topic)

QoS = *Quality of Service*, **mức đảm bảo giao tin**. Có 3 mức 0, 1, 2. "QoS 1" là **mức số 1**, không phải "11".

| Mức | Cách làm | Kết quả |
|---|---|---|
| QoS 0 | Gửi một lần, không chờ ai xác nhận | Nhanh nhất, **có thể mất tin** |
| **QoS 1** | Gửi rồi **chờ bên kia trả một gói PUBACK**. Không thấy PUBACK thì gửi lại | **Không mất**, nhưng **có thể tới 2 lần** (nếu PUBACK bị mất, bên gửi tưởng chưa tới nên gửi lại) |
| QoS 2 | Bắt tay 4 bước | Đúng **một lần**, chậm và tốn nhất |

Vì sao chọn QoS 1: lệnh cho ăn **không được mất**, còn chuyện "tới 2 lần" thì nhóm tự xử lý: mỗi lệnh có `requestId`
riêng, ESP32 nhớ 20 mã gần nhất, gặp mã trùng thì trả `rejected duplicate` và **không** mở cửa lần hai. Tức là **QoS 1 +
requestId = hiệu quả như "đúng một lần"**, mà nhẹ hơn QoS 2.

Lưu ý: QoS áp dụng **từng chặng** — ESP32 → EMQX là một chặng, EMQX → Node-RED là chặng khác.

## 5. ACK nghĩa là gì

**ACK = Acknowledgement**, nghĩa là **"xác nhận / báo đã nhận"**. Trong project có **hai loại ACK khác nhau**, dễ nhầm:

| | ACK của giao thức MQTT (PUBACK) | ACK của ứng dụng (topic `ack`) |
|---|---|---|
| Ai gửi | Thư viện MQTT tự gửi, ta không viết code | Firmware của nhóm tự viết |
| Nghĩa | "Gói tin đã tới **broker**" | "**Máy** đã nhận lệnh / đã cho ăn xong / từ chối vì…" |
| Chứng minh được | Tin không mất trên đường | Máy đã **thực sự xử lý** lệnh |

Vì sao cần ACK ứng dụng: PUBACK chỉ nói tin tới bưu điện, không nói máy đã làm gì. Topic `ack` trả về 3 trạng thái:
- `accepted` — máy nhận lệnh, kiểm tra hợp lệ, **bắt đầu** mở cửa.
- `completed` — đã mở 0,8 s và **đóng lại xong**.
- `rejected` + `reason` — từ chối, kèm lý do (`expired`, `duplicate`, `sensor_invalid`, …).

Và giới hạn phải nói thật: `completed` chỉ chứng minh **firmware đã ra lệnh cho servo**. Không chứng minh hạt đã rơi
(cữ 18:00 ngày 04/12: báo completed nhưng servo kẹt). Muốn biết hạt rơi thật cần cân loadcell.

Nếu 45 giây (30 s hạn lệnh + 15 s dự phòng) không có ACK cuối → Node-RED ghi **"chưa rõ kết quả"** (timeout) và **không
tự gửi lại** — vì có thể máy đã cho ăn, chỉ mất ACK.

## 6. Retain, LWT, keepalive, TLS — bốn chữ hay bị hỏi

- **Retain**: broker giữ **1 tin cuối** của topic, ai mới subscribe nhận ngay. Bật cho `telemetry`, `status` (mở dashboard là
  có số ngay). **Không bao giờ** cho `cmd` — nếu giữ, ESP32 cứ kết nối lại là nhận lại lệnh cũ, cho ăn thêm. Firmware còn
  chủ động bỏ mọi `cmd` có cờ retain (`main.cpp:402`).
- **LWT (Last Will and Testament — "di chúc")**: lúc kết nối, ESP32 gửi trước cho EMQX một tin `{"state":"offline"}`
  (`main.cpp:533`). ESP32 chết đột ngột → EMQX tự phát tin đó lên `status` → dashboard "Mất kết nối".
- **Keepalive 30 s**: hai bên ping nhau; quá ~1,5 × 30 s không thấy nhau thì broker coi là mất và phát LWT. Vì vậy rút điện
  phải chờ nửa phút mới báo.
- **TLS cổng 8883**: kết nối mã hoá; ESP32 kiểm chứng chỉ của broker bằng chứng chỉ gốc DigiCert Global Root G2
  (`ca_cert.h`, công khai, không phải bí mật).

---

## 7. Trang Kỹ thuật — nghĩa của từng ô

Trang `http://localhost:1880/ui/#!/2`. Rê chuột vào nhãn nào cũng có tooltip giải thích; bảng dưới là bản đầy đủ để học.

### Card "Thiết bị" (đọc từ gói telemetry/status gần nhất)

| Ô | Nghĩa | Bình thường là |
|---|---|---|
| Chế độ máy | `device` = nối ESP32 thật; `MOCK` = máy giả để thử giao diện | `device` |
| Trạng thái (state) | IDLE rảnh · FEEDING đang mở cửa · FAULT cảm biến/servo lỗi | IDLE |
| Telemetry gần nhất | Bao lâu trước Node-RED nhận gói telemetry; "trực tiếp" hay "bản lưu (retained)" | < 5–10 giây, trực tiếp |
| Status gần nhất | online/offline và bao lâu trước | online, < 30 giây |
| msgSeq | Số thứ tự tin do ESP32 tự đếm | Tăng đều. Nhảy cóc = mất tin. Về số nhỏ = máy vừa khởi động lại |
| uptimeS | ESP32 chạy được bao lâu từ lần bật | Tăng dần |
| Mức hạt (levelPct) | % hạt ước lượng từ khoảng cách | > 20 % |
| Khoảng cách (distanceCm) | Cảm biến → mặt hạt (cm). 5 cm = đầy, 25 cm = cạn | 5–20 cm |
| sensorValid | Lần đo gần nhất dùng được không | true |
| lowFood | Cờ sắp hết hạt (bật < 20 %, tắt khi ≥ 25 %) | false |
| timeSync | ESP32 đã có giờ thật từ NTP chưa (lấy từ gói ack gần nhất) | true |
| fw | Phiên bản firmware | `r3-20261203` |
| rssi | Sóng Wi-Fi tại ESP32 (dBm), gần 0 là mạnh | > −60 tốt; −60…−75 được; < −80 dễ rớt |
| Heap trống (heapFree) | RAM trống của ESP32 (byte) | ~200 000 B, không giảm dần |
| Nhiệt độ chip (chipTempC) | Nhiệt độ **trong chip**, chưa hiệu chuẩn — **không phải nhiệt độ phòng** | 40–60 °C |

### Card "MQTT"

| Ô | Nghĩa |
|---|---|
| Broker | Node-RED có đang nối tới EMQX không |
| Máy chủ | Địa chỉ EMQX, đã che phần đầu |
| Client id | Tên của Node-RED trên broker (chỉ hiện đuôi). Hai chương trình trùng client id sẽ đá nhau |
| Bảng topic — Hướng | `nhận` = Node-RED subscribe (4 topic lên); `gửi` = Node-RED publish (`cmd`) |
| Tin | Số tin đã nhận từ lúc Node-RED khởi động |
| Tin/phút | Số tin trong 60 s gần nhất: telemetry ≈ 12, status ≈ 2, ack/event thường 0 |
| Lần cuối | Bao lâu trước nhận tin; "retained" = bản broker giữ, chưa chắc mới |

### Card "Cơ sở dữ liệu" (MongoDB Atlas)

| Ô | Nghĩa |
|---|---|
| Kho lịch sử | Atlas sẵn sàng ghi/đọc chưa. Chưa sẵn sàng thì **chặn cho ăn** (vì không ghi được) |
| Tên DB | Đang ghi vào database nào (production hay stage) |
| Journal | Sổ ghi tạm trên đĩa khi Atlas không nhận ghi; số tệp tăng mãi = Atlas đang lỗi |
| Ghi gần nhất / Đọc gần nhất | Lần ghi/đọc cuối và kết quả ok hay mã lỗi |
| Lỗi gần nhất | Lỗi cuối cùng (nếu có) |
| Số lần ghi | Tổng lần ghi từ lúc khởi động; mỗi lệnh cho ăn ghi vài lần (gửi, nhận, xong) |

### Card "Node-RED" và "Dashboard"

| Ô | Nghĩa |
|---|---|
| Phiên bản / Node.js | Node-RED 5.0.8, chạy trên Node.js |
| Thời gian chạy | Node-RED chạy bao lâu; mọi bộ đếm trên trang tính từ lúc này |
| Bộ nhớ (rss), Heap đang dùng | RAM Node-RED chiếm; tăng mãi không giảm = rò bộ nhớ |
| Tải CPU (load) | Tải CPU trung bình 1 phút của laptop; thấp hơn số lõi là ổn |
| Máy đang mở trang | Bao nhiêu tab dashboard đang kết nối (kể cả tab này) |

### Card "Điều kiện cho ăn" (guard)

| Ô | Nghĩa |
|---|---|
| Cho ăn được | Có/Không — nút Cho ăn trên trang chủ có bấm được không |
| Lý do (guard) | Điều kiện **đầu tiên** không đạt, xét theo thứ tự: máy online → không có lệnh chưa rõ → không có lệnh đang chạy → telemetry mới (≤ 15 s) → cảm biến tốt, không FAULT → mức hạt > 5 % → kho lịch sử sẵn sàng |
| Lệnh bị chặn gần nhất | Lệnh nào bị Node-RED từ chối gần nhất và vì sao |
| Đang bận | true khi có lệnh đang chờ ack hoặc máy đang FEEDING |
| Chưa rõ kết quả | Số lệnh quá 45 s không có ack cuối; > 0 thì chặn mọi lệnh mới |
| Telegram | Bot đã cấu hình trên máy chủ chưa (không chứng minh gửi được) |

### Card "Lịch cho ăn"

| Ô | Nghĩa |
|---|---|
| Lịch đang dùng | Các cữ hiện tại; nhãn "mặc định" (07:00, 18:00) hay "đã lưu" |
| Tệp lưu | `/data/mypet-schedule.json` — lịch không mất khi khởi động lại |
| Lần chạy gần nhất | Cữ gần nhất đã gửi lệnh (khoá "ngày giờ:phút", ghi **trước** khi gửi để không gửi 2 lần) |
| Lần chạy tiếp theo | Cữ kế tiếp và còn bao lâu; lệnh đi trong ~15 s sau giờ đó |
| Lần đổi gần nhất | Đổi lúc nào, từ đâu (trang chủ/Telegram), từ gì sang gì |

### Khung "Gói tin gần nhất"
JSON **thô** của tin cuối cùng trên từng topic (telemetry, status, ack, event) — đúng y chuỗi ESP32 gửi. Đây là chỗ tốt
nhất để cho thầy xem **payload thật**. Giải nghĩa từng field ở mục 7b ngay dưới.

### 7b. Đọc từng field trong khung "Gói tin gần nhất" (ví dụ thật, Wokwi sáng 05/12)

Bốn gói dưới đây là đúng những gì khung này hiện ra sau 5 lần cho ăn thử trên Wokwi lúc 08:52.

#### telemetry — "số đo định kỳ", ESP32 gửi mỗi 5 giây

```json
{"distanceCm":15.1,"levelPct":49.3,"sensorValid":true,"lowFood":false,"state":"IDLE",
 "msgSeq":32,"uptimeS":69,"rssi":-80,"heapFree":173920,"chipTempC":-17.8,"fw":"r3-20261203-wokwi"}
```

| Field | Giá trị | Nghĩa | Đọc giá trị này thế nào |
|---|---|---|---|
| `distanceCm` | 15.1 | Khoảng cách cảm biến → mặt hạt (cm) | Thanh kéo HC-SR04 trên Wokwi đang đặt ~15 cm |
| `levelPct` | 49.3 | % hạt tính từ khoảng cách: 100 × (25 − 15.1) / 20 | 49,5 lý thuyết; lệch 0,2 do làm tròn/nhiễu đo. Dashboard hiện **49 %** |
| `sensorValid` | true | Lần đo này dùng được (có ECHO, trong tầm) | false → app ẩn mức hạt, chặn cho ăn |
| `lowFood` | false | Cờ sắp hết hạt | Chỉ bật khi < 20 %; 49 % thì false là đúng |
| `state` | "IDLE" | Trạng thái máy: IDLE rảnh · FEEDING đang mở cửa · FAULT lỗi | Gửi lúc rảnh |
| `msgSeq` | 32 | Số thứ tự tin, **đếm chung cho mọi topic** ESP32 gửi | Đây là tin thứ 32 kể từ lúc khởi động |
| `uptimeS` | 69 | ESP32 đã chạy bao nhiêu giây kể từ lúc bật | Wokwi mới chạy ~69 s (giây **mô phỏng**, chậm hơn giây thật) |
| `rssi` | −80 | Sóng Wi-Fi (dBm), gần 0 là mạnh | Trên Wokwi là **số ảo cố định** của mạng Wokwi-GUEST. Máy thật thường −50 … −65 |
| `heapFree` | 173920 | RAM trống của ESP32 (byte), ~170 KB | Bản Wokwi khác bản thật một chút nên thấp hơn máy thật (~200 KB). Quan trọng là **không giảm dần** |
| `chipTempC` | −17.8 | Nhiệt độ cảm biến **bên trong chip** | **−17,8 °C là vô nghĩa**: Wokwi không mô phỏng cảm biến nhiệt này. Máy thật ra 40–60 °C, và kể cả máy thật cũng **không phải nhiệt độ phòng** |
| `fw` | "r3-20261203-wokwi" | Phiên bản firmware | Đuôi `-wokwi` = đang là **mô phỏng**. Máy thật là `r3-20261203` |

Thầy hỏi "sao nhiệt độ âm?": *"Dạ đây là bản mô phỏng, Wokwi không giả lập cảm biến nhiệt trong chip nên trả số rác.
Tụi em vẫn gửi field này để dashboard dùng chung cho máy thật; trên ESP32 thật nó ra khoảng 50 °C."*

#### status — "nhịp sống"

```json
{"state":"offline"}
```

| Field | Giá trị | Nghĩa |
|---|---|---|
| `state` | "offline" | Máy đang mất kết nối |

- Gói này **chỉ có một field** → đây là **LWT** ("di chúc"): ESP32 gửi trước cho EMQX lúc kết nối, EMQX tự phát ra
  khi ESP32 chết đột ngột. Ở đây là lúc Wokwi bị Stop (hoặc rút điện ESP32 thật).
- Khi máy **sống**, gói status đầy đủ hơn: `{"state":"online","uptimeS":…,"msgSeq":…}`, gửi lúc vừa kết nối và mỗi 30 s.
- Vì sao chỉ có 1 field? LWT phải đăng ký **trước** với broker, lúc đó chưa biết máy sẽ chết lúc nào nên không thể ghi
  uptime hay msgSeq.

#### ack — "trả lời cho một lệnh"

```json
{"requestId":"mx9rdcnb1vsx9c","status":"completed","reason":"ok","state":"IDLE","levelPct":49.4,"timeSync":true,"msgSeq":27}
```

| Field | Giá trị | Nghĩa |
|---|---|---|
| `requestId` | "mx9rdcnb1vsx9c" | Mã của lệnh **mà ack này trả lời** — Node-RED sinh ra khi gửi `cmd`. Cùng mã này nằm trong Nhật ký lệnh, trong Atlas (`commands`, `cycles`) và trong log Serial |
| `status` | "completed" | Kết quả: `accepted` (đã nhận, bắt đầu mở) → `completed` (đã mở 0,8 s và đóng xong) hoặc `rejected` (từ chối) |
| `reason` | "ok" | Lý do. `ok` khi thành công; khi `rejected` là `expired`, `duplicate`, `no_time_sync`, `device_not_idle`, `sensor_invalid`, `food_level_at_or_below_5_percent`, `malformed`, `servo_write_failed` |
| `state` | "IDLE" | Trạng thái máy **ngay sau** khi xong — đã về rảnh, sẵn sàng lệnh tiếp |
| `levelPct` | 49.4 | Mức hạt lúc gửi ack. Không đổi so với trước khi cho ăn vì trên Wokwi khoảng cách là thanh kéo do mình đặt (không có hạt thật rơi) |
| `timeSync` | true | ESP32 đã có giờ thật từ NTP. Cần để kiểm lệnh còn hạn 30 s không; false thì máy từ chối `no_time_sync` |
| `msgSeq` | 27 | Số thứ tự của tin này |

Mỗi lệnh có **hai** ack cùng `requestId`: `accepted` rồi `completed`. Khung này chỉ giữ ack **cuối cùng**.

#### event — "sự việc đáng chú ý", không định kỳ

```json
{"event":"feed_completed","levelPct":49.4,"requestId":"mx9rdcnb1vsx9c","msgSeq":26}
```

| Field | Giá trị | Nghĩa |
|---|---|---|
| `event` | "feed_completed" | Tên sự việc: vừa cho ăn xong. Các tên khác: `low_food_enter` (xuống dưới 20 %), `low_food_recovered` (lên lại ≥ 25 %), `sensor_fault` (cảm biến lỗi), `online` (vừa kết nối) |
| `levelPct` | 49.4 | Mức hạt lúc xảy ra sự việc |
| `requestId` | "mx9rdcnb1vsx9c" | Có khi sự việc gắn với một lệnh — cùng mã với ack ở trên. Event không gắn lệnh (như sắp hết hạt) thì không có field này |
| `msgSeq` | 26 | Số thứ tự |

#### Đọc chéo 4 gói — kể với thầy rất hay

- **Cùng một lệnh** `mx9rdcnb1vsx9c` xuất hiện ở cả `event` lẫn `ack` → một mã đi theo lệnh qua mọi nơi.
- **Thứ tự theo `msgSeq`**: event **26** (`feed_completed`) → ack **27** (`completed`) → … → telemetry **32**. Đúng như
  code firmware: đóng cửa xong thì phát event trước, ack sau (`feed_controller.h:235–237`). Giữa 27 và 32 là các gói
  telemetry/status khác.
- `msgSeq` đếm **chung mọi topic** nên nhìn số là biết thứ tự thật giữa các topic; số **nhảy cóc** là có tin bị mất,
  số **về nhỏ** là máy vừa khởi động lại.
- Telemetry vẫn hiện số (49,3 %) dù status đang `offline`: khung này giữ **tin cuối cùng** của từng topic, nên sau khi máy
  tắt vẫn còn số cũ. Vì vậy Node-RED **không tin con số, mà tin tuổi của nó**: telemetry quá 15 s là cũ, status quá 45 s
  là mất kết nối.
- Phân biệt mô phỏng / máy thật chỉ bằng payload: `fw` có `-wokwi`, `rssi` cố định, `chipTempC` vô nghĩa.

### Khung "Nhật ký lệnh" (12 lệnh gần nhất)

| Cột | Nghĩa |
|---|---|
| requestId | Mã riêng của lệnh; ack mang đúng mã này để ghép |
| Nguồn | `manual` (nút hoặc `/feed`) · `schedule` (lịch) |
| Trạng thái | pending → accepted → completed / rejected / timeout |
| Gửi lúc | Giờ Node-RED gửi lệnh |
| Nhận sau | Gửi → ESP32 báo accepted mất bao lâu |
| Xong sau | Gửi → có kết quả cuối mất bao lâu (~1,3 s khi thành công) |
| Lý do | `ok` hoặc lý do từ chối |

### Khung "Lệnh chưa rõ kết quả"
- **"Tôi đã kiểm tra thiết bị"**: sau khi nhìn máy thật, bấm để gỡ chặn. **Không gửi lại lệnh.**
- **"Thử một cữ theo lịch"**: gửi **một lệnh thật** kiểu "theo lịch" để thử cả đường lệnh (bấm 2 lần để xác nhận). Máy sẽ
  mở cửa thật.

---

## 8. Thầy hỏi gì → mở trang nào, chỉ vào đâu

| Thầy hỏi | Mở | Chỉ vào |
|---|---|---|
| "Cho xem dữ liệu đi lên" | Trang Kỹ thuật | Card Thiết bị (số nhảy mỗi 5 s) + khung Gói tin gần nhất |
| "Payload trông thế nào?" | Trang Kỹ thuật | Khung **Gói tin gần nhất** (JSON thô) |
| "Publish/subscribe ở đâu?" | Editor Node-RED, nhóm 1 | 4 node `mqtt in` = subscribe; node "Persist before MQTT" = publish `cmd`. Mở khung **Debug** (biểu tượng con bọ bên phải) thấy tin chạy |
| "Subscribe trực tiếp broker được không?" | **MQTTX** (đã cài trên Mac) | Subscribe `iotmypet27/feeder01/#` → thấy telemetry 5 s/lần, bấm cho ăn thấy `cmd` rồi `ack` |
| "Broker EMQX ở đâu, cấu hình gì?" | Console EMQX Cloud | Overview (số kết nối, cổng 8883 TLS), Access Control → Authentication (2 tài khoản), Authorization (ACL) |
| "Flow Node-RED thế nào?" | Editor Node-RED, tab **MyPet** | 4 nhóm đánh số 1–4; tab **MyPet History** = ghi/đọc Atlas |
| "Lệnh có tới máy không?" | Trang Kỹ thuật | **Nhật ký lệnh**: requestId, accepted sau x s, completed |
| "Công thức % hạt code ở đâu?" | VS Code (hoặc GitHub) | `firmware/pet_feeder_esp32/src/main.cpp` dòng 150 |
| "Mô phỏng đâu?" | Wokwi | Project Wokwi V3 (xem tab Chạy demo, mục 3) |
| "Lịch sử lưu ở đâu?" | Trang chủ (Lịch sử 7 ngày) + Card Cơ sở dữ liệu | Atlas, ghi gần nhất ok |

Trong editor Node-RED có thêm tab **flow_01**: đó là bài lab tuần đầu của môn (đọc `testtopic/weathervue` trên broker
công khai), không thuộc MyPet. Nếu thầy hỏi thì nói vậy.

### Thử publish/subscribe bằng MQTTX (an toàn)

- Kết nối mới: host là địa chỉ EMQX (lấy trong console), `mqtts://`, cổng **8883**, bật SSL/TLS.
- **Client ID phải khác** `iotmypet27-feeder01` và khác Node-RED — trùng sẽ đá ESP32 hoặc Node-RED ra.
- Tốt nhất tạo **một tài khoản xem riêng** trên EMQX chỉ được **subscribe** `iotmypet27/feeder01/#` (Authorization: allow
  subscribe, không cho publish). Tự gõ mật khẩu, không ghi vào tài liệu.
- Subscribe `iotmypet27/feeder01/#` (dấu `#` = mọi topic con). **Không publish lên `cmd`** từ MQTTX — đó là lệnh cho ăn
  thật, và bỏ qua cổng kiểm tra của Node-RED.

## 9. Code nằm ở đâu (mở bằng VS Code hoặc GitHub)

Mở cho thầy bằng **VS Code** là tự nhiên nhất (Cmd+P gõ tên file, Ctrl+G gõ số dòng). GitHub là dự phòng khi không có
laptop: repo `OXplakhoa/iot-mypet`, đường dẫn y hệt.

| Muốn chỉ | File | Dòng |
|---|---|---|
| Chân TRIG 27 / ECHO 5 | `firmware/pet_feeder_esp32/src/main.cpp` | 42–43 |
| Hằng số 5 cm / 25 cm, ngưỡng 20 % / 25 % | như trên | 50–53 |
| Thời gian mở cửa 0,8 s | như trên | 58 |
| **Công thức levelPct** (`distanceToLevel`) | như trên | **150–155** |
| Telemetry mỗi 5 s | như trên | 84 |
| Bỏ lệnh retain | như trên | 402 |
| LWT | như trên | 533 |
| Subscribe `cmd` QoS 1 | như trên | 548 |
| Các lý do từ chối (trùng, hết hạn, chưa có giờ…) | `…/src/feed_controller.h` | 120–172 |
| Chặn khi ≤ 5 %, không IDLE, cảm biến lỗi | `…/src/feed_controller.h` | 281–283 |
| Bản Wokwi (cùng công thức) | `simulation/wokwi_v3_emqx/sketch.ino` | 193 |
| Guard phía Node-RED | Editor Node-RED → double-click node **"build feed cmd"** | — |
| Lịch tự đặt | Editor → node **"schedule tick"**; code gốc `nodered/dashboard/fn/a2-sched-lib.js` | — |

Công thức:
```cpp
float distanceToLevel(float measuredDistanceCm) {
  const float result =
      100.0f * (D_EMPTY_CM - measuredDistanceCm) /   // D_EMPTY_CM = 25
      (D_EMPTY_CM - D_FULL_CM);                      // D_FULL_CM  = 5
  return clampPercent(result);                       // kẹp trong 0–100
}
```
Ví dụ: 15 cm → 100 × (25 − 15) / 20 = **50 %**.

---

## 10. Bốn tầng (tóm tắt)

| Tầng | Thành phần | Làm gì |
|---|---|---|
| 1. Cảm biến & chấp hành | ESP32 DevKit, HC-SR04, servo MG90S qua driver PCA9685 | Đo khoảng cách → % hạt; mở cửa 90° trong 0,8 s rồi đóng |
| 2. Mạng | Wi-Fi 2,4 GHz, MQTT qua TLS 8883, broker **EMQX Cloud** | Chuyển tin giữa thiết bị và máy chủ, mã hoá, phân quyền |
| 3. Middleware | **Node-RED** (Docker trên laptop), **MongoDB Atlas** | Lịch, luật kiểm tra, đối chiếu ack, lưu lịch sử, cảnh báo |
| 4. Ứng dụng | Dashboard web, **Telegram bot** | Xem mức hạt, cho ăn, sửa lịch, nhận thông báo |

## 11. Mức hạt và ngưỡng

- Cảm biến trên nắp, nhìn xuống. **Gần = nhiều hạt.** 5 cm = 100 %, 25 cm = 0 %, nội suy tuyến tính, kẹp 0–100 %.
- Ví dụ: 15 cm → 50 %; 21 cm → 20 %; 24 cm → 5 %; không có gì phía trước → 0 %.
- Đo mỗi 0,5 s; chờ ECHO tối đa 30 ms, không có ECHO = lỗi cảm biến.
- **< 20 %** sắp hết (cảnh báo) · **≥ 25 %** hết cảnh báo (lệch 5 % để không nhấp nháy — *hysteresis*) · **≤ 5 %** chặn cho ăn.

## 12. Payload mẫu

telemetry (ESP32 → Node-RED, mỗi 5 s):
```json
{"distanceCm":12.4,"levelPct":63.0,"sensorValid":true,"lowFood":false,"state":"IDLE","msgSeq":812,"uptimeS":4051,"rssi":-54,"heapFree":201344,"chipTempC":52.6,"fw":"r3-20261203"}
```
cmd (Node-RED → ESP32):
```json
{"requestId":"mx8vgm8h9gei7a","action":"feed","source":"schedule","issuedAt":1796385600000,"ttlMs":30000}
```
- `issuedAt`: thời điểm gửi (mili giây từ 1970). `ttlMs`: lệnh chỉ hiệu lực 30 s — tới muộn hơn là `expired`.

ack (ESP32 → Node-RED):
```json
{"requestId":"mx8vgm8h9gei7a","status":"completed","reason":"ok","state":"IDLE","levelPct":61.0,"timeSync":true,"msgSeq":830}
```
event: `{"event":"low_food_enter","levelPct":18.5,"msgSeq":820}` — các event: `low_food_enter`, `low_food_recovered`,
`sensor_fault`, `feed_completed`, `online`.

status: `{"state":"online","uptimeS":4051,"msgSeq":813}` — LWT: `{"state":"offline"}`.

## 13. Node-RED: 4 nhóm trên tab MyPet

1. **Nhận dữ liệu từ máy (MQTT vào)**: 4 `mqtt in` → "validate + stale" (telemetry), "device status -> last seen",
   "event -> alert/history", "correlate ACK". Hai bộ hẹn giờ "Freshness 5s" đánh dấu dữ liệu cũ.
2. **Lệnh cho ăn**: ba đầu vào (nút dashboard qua "Stage 3 actions", Telegram qua "Telegram dispatch", lịch qua
   "Lịch cho ăn: kiểm tra mỗi 15 giây" → "schedule tick") **cùng đổ vào một node "build feed cmd"** (guard) →
   "Persist before MQTT" (ghi Atlas rồi publish `cmd`). "Sweep timeout 5s" → "ACK timeout TTL + 15 s grace".
3. **Dashboard**: "Stage 3 Mun" (trang chủ) và "A2 Kỹ thuật"; cứ 2 s vẽ lại.
4. **Telegram**: "Telegram poll 4s" hỏi tin mới; "format Telegram msg" → "Send to Telegram".

Tab **MyPet History**: "Mongo history writer" ghi Atlas; nhóm đọc lịch sử 7 ngày cho dashboard. Mất mạng thì ghi tạm
vào journal trên đĩa, có mạng lại đẩy lên.

Các nhóm nối với nhau bằng **link node** (link out → link in) thay cho dây dài chồng chéo — về logic y như nối dây.

## 14. Bảo vệ hai lớp, mạch thật vs Wokwi, chuyện thật, giới hạn

**Hai lớp kiểm tra lệnh**: Node-RED (guard ở mục 7) và firmware ESP32 (bỏ lệnh retain, sai định dạng, trùng `requestId`
trong 20 lệnh gần nhất, chưa có giờ NTP, quá 30 s hoặc "từ tương lai" > 5 s, không IDLE, cảm biến lỗi, ≤ 5 %). Cửa đã mở
thì **luôn đóng lại**. Cần lớp 2 vì mạng có trễ, tin có thể trùng, và không tin hoàn toàn vào máy chủ.

| | Mạch thật | Wokwi V3 |
|---|---|---|
| HC-SR04 | TRIG 27, ECHO 5 | giống |
| Servo | qua PCA9685 (I2C SDA 21/SCL 22, 0x40, kênh 0) | nối thẳng GPIO 23 (Wokwi không có PCA9685) |
| Wi-Fi | Wi-Fi trong `secrets.h` | mạng ảo Wokwi-GUEST |
| Broker | EMQX thật | **cùng** EMQX thật, cùng tên `feeder01` → chỉ chạy một trong hai |

Chuyện thật: lệnh `expired` trên Wokwi (đồng hồ ảo chạy chậm), dashboard "Mất kết nối" khi tab Wokwi bị ẩn, cữ 18:00 báo
completed nhưng servo kẹt, lỗi "cho ăn liên tục" trong code mẫu ban đầu (sửa bằng máy trạng thái IDLE → FEEDING → IDLE).

Giới hạn: định lượng theo thời gian 0,8 s chứ chưa theo gam; Node-RED trên laptop (laptop ngủ = lịch dừng); cữ lỡ chưa
báo Telegram; ECHO 5 V nối thẳng ESP32 3,3 V chưa có cầu chia áp; cơ khí thùng chưa hoàn chỉnh; chưa có giọng nói (dùng
Telegram thay), chưa có cảm biến nhiệt độ môi trường (đề ghi tuỳ chọn).

## 15. 20 câu thầy có thể hỏi

1. **4 tầng?** — Cảm biến/chấp hành (ESP32, HC-SR04, servo) · Mạng (Wi-Fi, MQTT/TLS, EMQX) · Middleware (Node-RED,
   Atlas) · Ứng dụng (Dashboard, Telegram).
2. **MQTT khác EMQX thế nào?** — MQTT là giao thức, EMQX là broker cài giao thức đó. EMQX không lưu lịch sử; lịch sử ở Atlas.
3. **Ai subscribe topic nào?** — Node-RED subscribe telemetry/status/event/ack; ESP32 subscribe cmd. Không ai nói thẳng
   với ai, tất cả qua EMQX.
4. **Vì sao MQTT mà không HTTP?** — Kết nối giữ liên tục nên lệnh xuống ngay (HTTP phải hỏi liên tục), nhẹ, có sẵn QoS,
   retain, LWT.
5. **QoS mấy, vì sao?** — QoS 1: không mất tin; trùng thì `requestId` xử lý. QoS 2 tốn hơn, không cần.
6. **ACK là gì?** — Acknowledgement, "xác nhận". PUBACK là của giao thức (tới broker); topic `ack` là của nhóm (máy đã xử lý).
7. **Retain là gì, topic nào retain?** — Broker giữ tin cuối. telemetry/status có; cmd không, để tránh cho ăn lại.
8. **LWT là gì?** — Tin "di chúc" broker phát hộ khi thiết bị chết đột ngột → dashboard biết offline.
9. **Làm sao biết thiết bị còn sống?** — status 30 s + telemetry 5 s + LWT; Node-RED coi telemetry > 15 s, status > 45 s là cũ.
10. **Một lệnh cho ăn đi qua những đâu?** — Nút/Telegram/lịch → build feed cmd → ghi Atlas → `cmd` → EMQX → ESP32 kiểm
    tra → servo → `ack` → Node-RED → dashboard + Telegram.
11. **Mất mạng giữa chừng?** — 45 s không có ack → "chưa rõ kết quả", không tự gửi lại; người dùng kiểm tra rồi xác nhận.
12. **Lệnh bị gửi trùng?** — ESP32 nhớ 20 `requestId` gần nhất, trùng → `rejected duplicate`.
13. **Lệnh đến muộn?** — `issuedAt` + `ttlMs` 30 s; quá hạn → `rejected expired`. Cần giờ NTP.
14. **Mức hạt tính thế nào, code ở đâu?** — 5 cm = 100 %, 25 cm = 0 %, tuyến tính; `main.cpp` dòng 150.
15. **Cảnh báo hết hạt?** — < 20 % → event `low_food_enter` → Telegram + dashboard; ≥ 25 % mới tắt (hysteresis).
16. **Bảo mật?** — TLS 8883 có kiểm chứng chỉ; tài khoản riêng cho thiết bị và Node-RED; ACL giới hạn topic; mật khẩu
    không nằm trong repo.
17. **Vì sao ghi Atlas trước khi gửi lệnh?** — Để luôn còn dấu vết lệnh dù hệ thống sập ngay sau khi gửi.
18. **Wokwi khác mạch thật ở đâu?** — Servo nối thẳng GPIO 23 thay vì qua PCA9685; Wi-Fi ảo; còn lại cùng code, cùng broker.
19. **Lịch đặt ở đâu?** — Ở Node-RED, chủ tự đặt 1–8 cữ (dashboard "Sửa lịch" hoặc `/lich`); đổi lịch không cần nạp lại
    firmware; khoá "ngày giờ:phút" chống chạy 2 lần. Đã thử thật 04/12: 23:03 và 23:13, mỗi cữ đúng 1 lệnh.
20. **Có biết đã xả bao nhiêu gam?** — Không. Định lượng theo thời gian 0,8 s; hướng phát triển là loadcell.
