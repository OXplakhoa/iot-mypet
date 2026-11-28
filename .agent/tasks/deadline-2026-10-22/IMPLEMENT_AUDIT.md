# IMPLEMENT — Audit và đề xuất (checkpoint A, read-only)

**Ngày:** 19/10/2026 · **Phạm vi:** audit + đề xuất, KHÔNG sửa firmware/service.
**Người nhận tiếp theo:** Control (người dùng chuyển). Không sửa `SOURCE_OF_TRUTH.md` / `STATUS.md`.

---

## 1. Trạng thái đã xác minh (verified, có lệnh + bằng chứng)

### 1.1 Source firmware / simulation — khớp SOURCE_OF_TRUTH 19/10, không có thay đổi mới

| Kiểm tra | Kết quả |
|---|---|
| `firmware/pet_feeder_esp32/src/main.cpp` | Chỉ `#include <ESP32Servo.h>`; **chưa có Wi-Fi, MQTT, HX711**. Giữ nguyên logic W2: GPIO 18/19 (HC-SR04), 23 (servo), 27/26 (FEED/FAULT), 2 (LED); ngưỡng 20/25/5%; servo 0/90° 800 ms; debounce 35 ms. Đọc trực tiếp file ngày 19/10. |
| `firmware/pet_feeder_esp32/platformio.ini` | Chỉ `lib_deps = madhephaestus/ESP32Servo`. Chưa có lib MQTT. |
| `simulation/wokwi_week2/` vs `firmware/` | `main.cpp` ≡ `sketch.ino` (byte-identical, sha256 `4042376d…af93`); `diagram.json` hai bên identical (sha256 `f39c8971…781ecd`). W2 snapshot nguyên vẹn. |
| `simulation/wokwi_week2/libraries.txt` | Một dòng `ESP32Servo`. |
| Git | `git rev-parse` → `fatal: not a git repository`. **Workspace vẫn không phải Git repo** → Review dùng snapshot + SHA-256 manifest (mục 8). |

### 1.2 Toolchain hiện có

| Công cụ | Kết quả lệnh thực chạy |
|---|---|
| `mqttx` (MQTT CLI của user) | `/opt/homebrew/bin/mqttx` → `mqttx-cli@1.10.1`; `mqttx --version` → `1.10.1`; `pub --help` / `sub --help` OK (hỗ trợ `-h/-p/-u/-P/-l mqtt\|mqtts\|ws\|wss`, `--ca/--cert/--key`, QoS, retain, MQTT 5/3.1.1/3.1). **Đã xác minh, dùng được.** |
| `mosquitto_pub/sub` | Có tại `/opt/homebrew/bin/` (backup CLI nếu cần). |
| PlatformIO | `~/Library/Python/3.14/bin/pio` → **Core 6.2.0**. Không có trên PATH (`pio: command not found`) — checkpoint sau gọi đường dẫn đầy đủ. |
| `wokwi-cli` | `~/.wokwi/bin/wokwi-cli` → `0.27.1`. |
| `docker` | Có (`/usr/local/bin/docker`) nhưng **`docker ps` → `Error: Docker Desktop is manually paused`**. Mọi kiểm tra container/volume/image đều bị chặn ở daemon. |
| Node.js / npm | `node v26.7.0`, `npm 11.19.0`. `~/.node-red` **không tồn tại**; `npm ls -g` **không có `node-red`** (runtime Node-RED là container Docker, không phải cài npm). |
| Node-RED runtime | **Không xác minh được**: `curl localhost:1880` → `000` (không kết nối); Docker paused nên không đọc được container `iot-nodered`, volume `node_red_data`, `flows.json`, hay danh sách dashboard package. Đây là **giới hạn môi trường kiểm tra (Docker paused), không phải bằng chứng service mất**. |

### 1.3 Workbook giảng viên — đã đọc trực tiếp (file `references/Danh_sach_58_de_tai_IoT_Ke_hoach_10_tuan_60h.xlsx`)

- **Đề tài 27 (= hàng 28, nhóm N11):** “Máy cho cá/gà/thú cưng ăn” — cho ăn theo lịch/lệnh, cảnh báo thức ăn sắp hết. Sensing: HC-SR04 (+temperature optional); actuator: servo/stepper xả hạt; network: ESP32 + Wi-Fi + MQTT; middleware: **Node-RED Scheduler + MQTT**; application mở (Home Assistant/Blynk/Telegram/Dashboard tương đương); demo: *command + lịch → xả định lượng*; độ khó 2.
- **Sheet `Chuẩn kiến trúc 4 tầng`:** Tầng 2 yêu cầu “Wi-Fi/MQTT khi nền tảng hỗ trợ”; Tinkercad thiếu MQTT thì ghép middleware/application bên ngoài — với Wokwi + ESP32 thì MQTT chạy được (xem 3.1). Chuẩn pass: (1) simulation hoạt động, (2) đủ 4 tầng, (3) ≥1 uplink + ≥1 downlink. Hardware không bắt buộc.
- **Sheet `Hướng dẫn mô phỏng`:** Wokwi được **ưu tiên cho đề tài ESP32/MQTT cần demo E2E**.
- **Checklist 12 deliverables** (source ESP32 có MQTT; sơ đồ 4 tầng; wiring; **Node-RED flow export JSON**; **MQTT topic map + payload mẫu + pub/sub**; application ảnh/video; simulation bắt buộc + video; video normal + abnormal; báo cáo; slide/poster; hardware bonus ≤5đ).
- **Rubric:** Simulation 20 · 4 tầng 25 · Automation 20 · Application 15 · Demo 10 · Báo cáo 10 · Hardware bonus 5.

### 1.4 Evidence Node-RED 17/10 — giá trị và giới hạn

`evidence/W04/nodered-docker-20261017.md` + ảnh `flow01`, `q5-*`, `q6-*` là **bằng chứng thực hành nền** (Docker `iot-nodered`, Node-RED v5.0.8, adminAuth, inject/debug, http-in, mqtt-in `test.mosquitto.org:1883` topic `testtopic/weathervue/#`, function parse, chart temp/humid, `node-red-dashboard@3.6.6`, `mqttx pub` tới test.mosquitto.org thành công). **Chưa phải MyPet E2E** (không telemetry/ACK/lịch từ ESP32). Runtime hiện tại chưa kiểm tra được (Docker paused).

### Lệnh đã thực thi trong checkpoint này (toàn bộ read-only)

```
ls -R . | head-100; ls .agent/tasks/deadline-2026-10-22/; git rev-parse --is-inside-work-tree
diff firmware/pet_feeder_esp32/src/main.cpp simulation/wokwi_week2/sketch.ino
mqttx --version; mqttx --help; mqttx pub --help; mqttx sub --help
which docker node npm pio; docker ps; curl -m5 localhost:1880
~/.wokwi/bin/wokwi-cli --version; ~/Library/Python/3.14/bin/pio --version
ls ~/.node-red; npm ls -g --depth=0; which mosquitto_pub mosquitto_sub
shasum -a 256 (main.cpp, sketch.ino, 2 diagram.json, platformio.ini, libraries.txt)
python3 đọc workbook (6 sheet: 58 đề tài, checklist, rubric, mô phỏng, 4 tầng, kế hoạch)
web_search: Wokwi ESP32 Wi-Fi/MQTT; HiveMQ Cloud Serverless EOL; broker.hivemq.com ports;
  PubSubClient unmaintained; ArduinoMqttClient; test.mosquitto.org ports
```

**Không chạy:** mọi lệnh ghi/chạy service (không `docker unpause/restart/exec`, không sửa flow, không `pio run`, không `wokwi-cli run`, không publish MQTT nào).

---

## 2. Thiết lập hiện có dùng lại được

| Tài sản | Tái dùng thế nào |
|---|---|
| Node-RED Docker (`iot-nodered`, volume `node_red_data`, port 1880, v5.0.8, `node-red-dashboard@3.6.6`) | **Giữ nguyên.** Flow MyPet mới tạo tab/flow riêng, không đụng `flow_01` coursework. Dashboard dùng classic `node-red-dashboard` đã cài — không cài thêm dashboard framework. Cần user **unpause Docker Desktop** rồi verify ở checkpoint B. |
| `mqttx-cli 1.10.1` tại `/opt/homebrew/bin/mqttx` | CLI debug chính. Dự phòng: `mosquitto_pub/sub`. Không cài thêm. |
| Toolchain PIO 6.2.0 + wokwi-cli 0.27.1 | Build/lint/run slice W3/V2. Gọi bằng đường dẫn đầy đủ. |
| `simulation/wokwi_week2/` snapshot | **Đóng băng.** Mọi firmware W3/V2 làm ở thư mục slice mới. |
| Kinh nghiệm đã chứng minh 17/10 | `test.mosquitto.org:1883` đi được từ Node-RED container (IPv4 OK) và từ mqttx trên máy này → broker mặc định ít rủi ro nhất. |

---

## 3. Kiến trúc và hợp đồng MQTT đề xuất (1 phương án cụ thể)

### 3.1 Broker, TLS/auth, reachability (đã đối chiếu tài liệu 10/2026)

- **Đề xuất: broker công cộng `test.mosquitto.org:1883`, MQTT 3.1.1, không auth, không TLS cho demo.**
  Lý do: đã đi thành công từ đúng môi trường này (Q6/Q7 17/10); Wokwi ESP32 ra Internet qua gateway với SSID `Wokwi-GUEST` (theo [Wokwi docs](https://docs.wokwi.com/guides/esp32-wifi)) nối được tới MQTT server công cộng; không cần tài khoản/cert/NTP nên ít điểm hỏng nhất trước 22/10.
- **Phát hiện quan trọng:** HiveMQ Cloud **Serverless EOL 31/12/2026 và đã ngừng tạo cluster mới** ([docs](https://docs.hivemq.com/hivemq-cloud/quick-start-guide.html)) → baseline “HiveMQ Cloud Broker” trong WEEK1_BASELINE **không còn khả thi cho tài khoản mới**. Lựa chọn TLS/auth đầy đủ (HiveMQ Cloud Starter, EMQX Cloud, hoặc Mosquitto tự host + ngrok TCP cho Wokwi) tốn thời gian và thêm điểm hỏng. Workbook chỉ yêu cầu “Wi-Fi + MQTT”; TLS là mục tiêu baseline, không phải điều kiện rubric/checklist → plaintext trên broker test công cộng là **đủ điều kiện Pass**, cần Control chốt (quyết định D-BROKER).
- **Fallback theo thứ tự:** (1) `broker.hivemq.com:1883` (công cộng, thêm TLS 8883 / WS 8000 nếu cần); (2) Mosquitto local trong Docker + ngrok TCP tunnel để Wokwi tới được (user đã quen ngrok HTTP 17/10; ngrok TCP cần port forward 1883); (3) TLS lên `test.mosquitto.org:8883` chỉ nếu còn thời gian (cần nhúng CA + NTP sync trên ESP32 — rủi ro Wokwi).
- **Yêu cầu mạng:** laptop chạy Node-RED + trình duyệt mở Wokwi cùng truy cập Internet IPv4 (lưu ý 17/10: máy này từng thiếu đường IPv6, Docker/Node-RED đi IPv4 bình thường — giữ nguyên IPv4).

### 3.2 Thư viện firmware (version-dependent)

- **Đề xuất: `arduino-libraries/ArduinoMqttClient`** (được Arduino duy trì; chạy trên `WiFiClient`, tương thích ESP32/PlatformIO) thay vì `knolleary/pubsubclient` — repo PubSubClient đã gắn cảnh báo **không còn được duy trì**. Fallback: PubSubClient (ví dụ nhiều nhất) nếu ArduinoMqttClient vướng trong Wokwi. Wokwi hỗ trợ cả hai qua `libraries.txt`/PlatformIO `lib_deps`. Control chốt (quyết định D-LIB).

### 3.3 Topic namespace và chiều publish/subscribe

Root duy nhất tránh va chạm broker công cộng: **`iotmypet27/feeder01/`** (thiết bị `feeder01`).
Debug CLI dùng cây riêng **`iotmypet27/debug/`** — không bao giờ trùng topic thiết bị thật.

| Topic | Pub → Sub | QoS / Retained | Mục đích |
|---|---|---|---|
| `iotmypet27/feeder01/telemetry` | ESP32 → Node-RED/dashboard | QoS 1, **retained** (last-known) | Mỗi 5 s: `{distanceCm, levelPct, sensorValid, lowFood, state, msgSeq, uptimeS}` |
| `iotmypet27/feeder01/event` | ESP32 → Node-RED | QoS 1, không retained | `low_food_enter/recovered`, `sensor_fault`, `feed_completed`, `feed_rejected`, `online` |
| `iotmypet27/feeder01/status` | ESP32 ↔ Node-RED | QoS 1, **retained** | Birth `online` / LWT `offline` (availability) |
| `iotmypet27/feeder01/cmd` | Node-RED → ESP32 | QoS 1, **KHÔNG retained** (cấm retained) | Lệnh feed (mục 3.4) |
| `iotmypet27/feeder01/ack` | ESP32 → Node-RED | QoS 1, không retained | Kết quả từng `requestId` (mục 3.6) |
| `iotmypet27/debug/#` | CLI ↔ CLI / CLI → Node-RED-test | QoS 0/1, không retained | Kiểm tra từng đoạn mạng, tách khỏi thiết bị thật |

### 3.4 Payload mẫu

Telemetry (uplink, retained):
```json
{"distanceCm":15.2,"levelPct":49.1,"sensorValid":true,"lowFood":false,"state":"IDLE","msgSeq":412,"uptimeS":1830}
```
Event:
```json
{"event":"low_food_enter","levelPct":13.5,"msgSeq":413}
{"event":"feed_completed","requestId":"a3f9-01","source":"manual","msgSeq":420}
```
Command (downlink, **never retained**):
```json
{"requestId":"a3f9-01","action":"feed","source":"manual","issuedAt":1760930400000,"ttlMs":30000}
```
ACK:
```json
{"requestId":"a3f9-01","status":"completed","reason":"ok","state":"IDLE","levelPct":48.7}
```
Availability: `status` = `online` (birth, retained) / `offline` (LWT, retained).

### 3.5 QoS / retained policy

- Telemetry + status: QoS 1, retained (dashboard luôn có last-known + tuổi dữ liệu).
- Event + ACK: QoS 1, không retained (sự kiện cũ không được phát lại cho subscriber mới).
- **CMD: QoS 1, retained = false, bắt buộc.** Node-RED và mọi test CLI cấm `-r` trên `.../cmd`. Test “retained-command handling” = cố tình publish retained lệnh giả rồi chứng minh subscriber mới/subscribe lại **không** gây xả (firmware bỏ qua retained flag — ArduinoMqttClient/PubSubClient không báo trực tiếp retained cho message đã nhận thường; biện pháp thực: dùng `requestId` + expiry + single-flight bên dưới, và quy trình vận hành cấm retained).

### 3.6 requestId, chống trùng, biên reconnect/restart

- Node-RED sinh `requestId` duy nhất mỗi lệnh (manual + schedule).
- Firmware giữ **bảng N=20 `requestId` đã xử lý + 1 in-flight**. Lệnh trùng `requestId` → **không chạy servo**, publish lại ACK tương ứng (`status` gốc kèm `"duplicate":true`).
- Reconnect MQTT (firmware): clean session + resubscribe `cmd`; **không phát lại, không xả bù**. Hàng đợi lệnh không tồn tại trên thiết bị — lệnh đến khi offline thì mất (đúng yêu cầu “không xả bù”).
- Restart ESP32: bảng dedup **mất** (RAM) → Node-RED-side timeout (mục 3.7) là lưới an toàn; `msgSeq` reset về 0 sau restart nên Node-RED phát hiện restart (`msgSeq` giảm) và đánh dấu “device restarted — lịch sử ACK trước đó hết hiệu lực”.
- Restart Node-RED: scheduler phổ thông **không backfill** (quyết định D-10 đã chốt) → ghi log `missed schedule (not backfilled)` thay vì xả bù.

### 3.7 Command expiry và đồng bộ giờ

- Mỗi lệnh có `issuedAt` (epoch ms, giờ Node-RED/laptop) + `ttlMs` (đề xuất **30 s**).
- Firmware cần giờ wall-clock → **đồng bộ NTP (`pool.ntp.org`) lúc boot qua Wokwi gateway, retry mỗi 60 s cho tới khi được**. Nếu chưa sync được giờ: firmware **từ chối lệnh từ xa** (`rejected reason=no_time_sync`) và báo event — an toàn hơn là đoán. Đây là điều kiện tiên quyết của expiry (Control lưu ý).
- Lệnh quá hạn (`now - issuedAt > ttlMs`) → `rejected reason=expired`, không chạy servo.
- Lệnh hỏng (thiếu `requestId`, JSON sai) → `rejected reason=malformed`, không chạy servo.

### 3.8 ACK và phân biệt trạng thái trên dashboard

| `status` | Ý nghĩa | Dashboard hiển thị |
|---|---|---|
| `accepted` | Lệnh hợp lệ, bắt đầu chu kỳ servo | “Đang xả…” (vàng) |
| `completed` | Servo chạy xong 1 chu kỳ | “Đã cho ăn ✓ + giờ” (xanh) |
| `rejected` | Kèm `reason`: `device_not_idle\|sensor_invalid\|low_level\|duplicate\|expired\|malformed\|no_time_sync` | “Từ chối: <lý do>” (đỏ/cam), không báo thành công |
| *(timeout)* | Node-RED không thấy `completed` cho `requestId` trong **10 s** | “Không phản hồi — kiểm tra thiết bị” (xám); ACK muộn về sau được đối chiếu theo `requestId` và ghi log, không lật thành công giả |

### 3.9 Online/offline và dữ liệu cũ (stale)

- LWT `offline` (retained) trên `status`; birth `online` khi nối lại.
- Dashboard hiện `lastUpdate` + tuổi dữ liệu; telemetry > **15 s** (3× chu kỳ 5 s) → thẻ “STALE” xám, **không hiển thị số cũ như live**. `sensorValid=false` → thẻ “SENSOR FAULT”, không suy ra 0% hay hết hạt.
- Ngưỡng cảnh báo giữ nguyên W2: `lowFood` <20%, phục hồi ≥25% (chống bật/tắt liên tục); chặn xả ≤5%.

### Quyết định high-impact cần Control + user chốt (trước checkpoint B)

| ID | Quyết định | Đề xuất của Implement | Nếu chọn khác |
|---|---|---|---|
| D-BROKER | Broker + TLS/auth | `test.mosquitto.org:1883` plaintext (lý do mục 3.1) | TLS/auth → +1 ngày, cần account/CA/NTP, Wokwi-TLS chưa kiểm chứng |
| D-LIB | Lib MQTT firmware | ArduinoMqttClient; fallback PubSubClient | PubSubClient ngay → nhanh ví dụ mẫu nhưng lib unmaintained |
| D-WIFI | Wi-Fi trong Wokwi | SSID `Wokwi-GUEST`, pass rỗng (theo docs) | Mạng Wokwi đổi → checkpoint B phát hiện ngay ở bước CLI↔broker |
| D-TTL | `ttlMs` / ACK-timeout / stale | 30 s / 10 s / 15 s | Lịch dày hơn → rút ngắn tương ứng, báo Control |

---

## 4. Kế hoạch debug bằng MQTT CLI hiện có (cho checkpoint triển khai)

Toàn bộ lệnh dùng `mqttx` đã xác minh; **không nhúng credential** (broker công cộng không auth). Mỗi test ghi: topic, payload rút gọn, timestamp, `requestId` (nếu có), log pub/sub, kỳ vọng↔thực tế.

**T0 — CLI ↔ broker (baseline mạng):**
```bash
# Terminal A: subscribe debug
mqttx sub -h test.mosquitto.org -p 1883 -t 'iotmypet27/debug/#' -V 3.1.1
# Terminal B: publish
mqttx pub -h test.mosquitto.org -p 1883 -t 'iotmypet27/debug/t0' \
  -m '{"probe":"t0-cli-broker","ts":"<ISO8601>"}' -V 3.1.1
```
Kỳ vọng: A nhận đúng payload trong ≤3 s. Không đạt → thử `broker.hivemq.com`, rồi mới nghi mạng máy.

**T1 — Node-RED ↔ broker:** cùng cặp lệnh trên nhưng topic `iotmypet27/debug/nodered`, publish từ node `mqtt-out` trong flow test tạm (tab riêng, xóa sau) và sub bằng CLI; đảo chiều CLI pub → node `mqtt-in` + debug sidebar. Chụp debug panel + log `Connected to broker`.

**T2 — Wokwi firmware ↔ broker (chỉ ở checkpoint B, sau khi firmware có MQTT):** giữ Wokwi chạy, CLI `sub 'iotmypet27/feeder01/#'`; đổi khoảng cách HC-SR04 trong Wokwi → kỳ vọng telemetry/event về CLI trong ≤6 s; CLI `pub .../cmd` **CẤM ở checkpoint này** (không publish actuator command cho tới khi Control duyệt contract + firmware dedup/expiry xong). T2 đầy đủ (gửi lệnh thật) thuộc checkpoint B/C.

**Quy tắc phân biệt:** T0/T1 pass **không** chứng minh firmware E2E; chỉ T2 với firmware thật + ACK mới đủ.

---

## 5. Checkpoint triển khai đề xuất (giữ `simulation/wokwi_week2/` đóng băng)

Slice làm việc mới: **`simulation/wokwi_v2/`** (project Wokwi: copy diagram + sketch, thêm Wi-Fi/MQTT) và firmware **`firmware/pet_feeder_esp32/`** sửa trực tiếp có manifest (file duy nhất — W2 snapshot nằm ở `simulation/` nên không xung đột; thay thế: tạo `firmware/pet_feeder_v2/` nếu Control muốn song song tuyệt đối).

Giữ nguyên: FEED/FAULT, debounce, ngưỡng 20/25/5%, servo 800 ms, không catch-up, không scheduler trên ESP32. **HX711 là enhancement — KHÔNG đưa vào đường demo bắt buộc.**

### B — Firmware Wokwi uplink/downlink + ACK tương quan

- Files: `firmware/.../src/main.cpp` (+`platformio.ini` thêm lib MQTT), `simulation/wokwi_v2/{sketch.ino,diagram.json,libraries.txt}`, `evidence/W05/*`.
- Phụ thuộc: D-BROKER, D-LIB, D-WIFI, D-TTL đã chốt.
- Chấp nhận: build PIO pass; Wokwi run: telemetry 5 s lên broker (CLI sub thấy); gửi 1 lệnh từ CLI → 1 chu kỳ servo + ACK `accepted→completed`; busy/FAULT/low-level/duplicate/expired/malformed đều `rejected` đúng reason, không thêm chu kỳ.
- Tests: 7 ca mạng M-01..M-07 (uplink; manual cmd; busy; fault; low-level; duplicate; expired+malformed+retained-handling) + reconnect (ngắt Wi-Fi Wokwi 10 s → nối lại, không xả tự phát, telemetry tiếp tục, `msgSeq` tiếp tục).
- Bằng chứng: log pub/sub hai phía, clip servo + timestamp, manifest snapshot.
- Rủi ro/fallback: Wokwi-TLS/NTP không chạy → giữ plaintext + `no_time_sync` reject (đã thiết kế); ArduinoMqttClient vướng → PubSubClient.

### C — Node-RED flow + scheduler + alert MyPet (tab riêng `MyPet`)

- Files: `nodered/mypet-flow.json` (export), `nodered/README.md` (hướng dẫn import/khởi động), `evidence/W05/*`.
- Nodes: `mqtt-in telemetry/event/ack/status` → parse/validate → `mqtt-out cmd`; 2 `inject` lịch (ví dụ 07:00/18:00, thêm nút test-lịch 60 s cho demo); switch low-food → alert; function dedup/timeout ACK 10 s; lưu lịch sử vào context/file (không MySQL — ảnh tham chiếu có MySQL nhưng **không yêu cầu**).
- Chấp nhận: telemetry thật từ Wokwi hiện số + tuổi dữ liệu; bấm manual + lịch test mỗi loại gây đúng 1 chu kỳ; timeout hiển thị đúng (không báo thành công giả); restart Node-RED **không xả bù** (log missed).
- Rủi ro/fallback: Docker/container sự cố → cài Node-RED npm local tạm (ghi rõ là tạm, không xóa container/data cũ).

### D — Dashboard (classic `node-red-dashboard` 3.6.6 đã cài)

- Màn hình: mức hạt + `lastUpdate`/STALE, trạng thái (IDLE/FEEDING/FAULT), online/offline, nút “Cho ăn ngay”, cấu hình 2 lịch, log ACK/lịch sử, banner low-food + nút recovery khi nạp hạt.
- Chấp nhận: rubric Application/Integration — điều khiển + cảnh báo từ xa hoạt động trên `/ui`; ảnh/video.
- Rủi ro: package dashboard khác version → **không đổi**, dùng đúng 3.6.6 đã cài.

### E — Thiết kế 3 phần (ánh xạ 4 tầng) + BOM chi tiết

- Files: `docs/THIET_KE_3_PHAN.md` (+ 1 sơ đồ nguồn chỉnh sửa được, ví dụ draw.io + PNG), `docs/BOM_CHI_TIET.md`, `evidence/W05/bom-sources/*`.
- Ánh xạ bắt buộc: P1 Device = Tầng 1 + phía thiết bị Tầng 2 · P2 MQTT/server = truyền tải Tầng 2 + Tầng 3 (broker + Node-RED) · P3 Application = Tầng 4. Sơ đồ luồng hai chiều ghi đúng topic/mũi tên pub-sub mục 3.3. **Không import MySQL/auth-service/analytics từ ảnh thủy canh.**
- BOM: tách điện tử / nguồn-dây-nối / cơ khí-đường hạt-vỏ / fastener / gia công-tiêu hao-ship-dự phòng. Mỗi dòng: quy cách chính xác **hoặc ghi “đề xuất — cần xác minh”**, vị trí gá, SL lắp / dự phòng / đóng gói / cần mua, phụ kiện kèm sẵn (chống trùng), đơn giá + nguồn + ngày. Fastener chỉ chốt sau layout lỗ/độ dày (ghi `M3 × [chiều dài sau đo]`). Giá cũ 24/09 là tham khảo.
- Đo đạc cần user làm song song: kích thước hạt thật (loại lớn nhất), đường kính phễu/cửa/chén, vị trí gá, độ dày vật liệu → mới chốt ốc/vít.

### F — Đóng gói nộp bài

- Hướng dẫn tái chạy, test report, video normal + abnormal, export flow/source/sơ đồ/BOM, snapshot + manifest (mục 8). Diễn tập E2E ≥3 lượt (AC-08).

---

## 6. Chuẩn bị thiết kế 3 phần + BOM (kế hoạch E chi tiết)

1. Đối chiếu `docs/DOI_CHIEU_YEU_CAU_GIANG_VIEN.md` + ảnh tham chiếu (chỉ lấy bố cục device→MQTT/server→application).
2. Vẽ sơ đồ tổng thể: ESP32/HC-SR04/nút/servo + nguồn 5 V/chung GND/Echo chia áp (ghi chú bản thật) → Wi-Fi/MQTT → broker → Node-RED (scheduler/rule/log) → dashboard; mũi tên hai chiều + topic.
3. Wiring Wokwi V2 (diagram.json mới) + bảng chân GPIO.
4. Cơ khí bản thật: hopper 2–2,5 kg (thể tích theo hạt user đo), cửa xả, chén tháo rửa, vỏ che mạch — kích thước “đề xuất — cần xác minh” cho tới khi đo xong.
5. BOM từ `docs/WEEK1_BASELINE.md` §4 cần bung: “Dây, board, nút, jack DC, điện trở chia áp, tụ — 1 gói 70.000đ” → từng món; “Vật tư cơ cấu và gá đơn giản — 1 bộ 60.000đ” → từng chi tiết + bản vẽ; ốc/vít theo lịch lỗ gá; ship tính lại theo giỏ gộp (ước cũ 45.000đ nhiều cửa hàng là thiếu).

---

## 7. Blocker, fallback, và những gì CHƯA chạy (Not run)

- **Blocker hiện tại:** Docker Desktop **paused** → chưa verify container/volume/flows/dashboard packages. Cách gỡ: user unpause Docker (1 click), Implement verify read-only ở đầu checkpoint B. Không tự cài lại Node-RED.
- **Chưa chạy:** mọi pub/sub live (T0/T1/T2), build PIO mới, Wokwi run mới, NTP/TLS trong Wokwi, flow MyPet, dashboard MyPet, đo hạt/cơ khí, giỏ hàng/BOM giá mới.
- **Rủi ro lịch:** còn 3 ngày (20–22/10). Nếu broker công cộng nghẽn giờ demo → fallback broker.hivemq.com + video dự phòng đã quay trước. Nếu Wokwi gateway chặn MQTT (chưa từng thử) → checkpoint B phát hiện trong 30 phút đầu, báo Control đổi sang demo hybrid (firmware thật trên ESP32 vật lý nếu có, hoặc CLI minh họa + báo rõ giới hạn — **không giả mạo firmware E2E**).
- **Tuyệt đối không:** đo servo-timing như gram; gọi CLI pass là E2E; retained trên `cmd`; catch-up lịch; thêm scheduler ESP32.

---

## 8. Cơ chế cố định cho Review (workspace không phải Git)

Mỗi checkpoint Implement xuất **snapshot bất biến**: copy file liên quan vào
`.agent/tasks/deadline-2026-10-22/snapshots/<checkpoint>-<YYYYMMDD>/` + `SHA256SUMS` (lệnh `shasum -a 256`) + `RUNLOG.md` (lệnh, exit code, thời gian).
Review đối chiếu đúng snapshot, không dùng SHA Git giả định. Baseline hash W2 hiện tại: `main.cpp/sketch.ino 4042376d…af93`, `diagram.json f39c8971…781ecd`, `platformio.ini ebdbec2b…448`, `libraries.txt 2a50435b…5e`.

---

**Kết luận audit:** firmware đúng W2, snapshot nguyên vẹn, toolchain + mqttx 1.10.1 sẵn sàng; runtime Node-RED chưa verify được do Docker paused (cần user unpause); broker đề xuất `test.mosquitto.org:1883` plaintext + namespace `iotmypet27/`; HiveMQ Cloud free không còn tạo mới được; PubSubClient unmaintained → đề xuất ArduinoMqttClient. **Chờ Control chốt D-BROKER / D-LIB / D-TTL rồi dispatch checkpoint B.** Không có thay đổi firmware/service nào trong checkpoint này.

---

## Đính chính ngày 19/10/2026 (C-B03, không sửa lịch sử phía trên)

Mục 3.5 trong audit này từng viết thư viện firmware "không cung cấp cờ retained".
**Sai.** ArduinoMqttClient 0.1.8 đã cài có `int messageRetain() const`
(xác minh trong header thực tế tại
`firmware/pet_feeder_esp32/.pio/libdeps/esp32dev/ArduinoMqttClient/src/MqttClient.h`).
Firmware V2 đã dùng API này để chặn retained delivery trên topic lệnh trước khi
tác động actuator; hợp đồng retained-command xem IMPLEMENT_B_FIX. Nội dung audit
gốc được giữ nguyên để lưu vết; bản đính chính này là nội dung đúng hiện hành.
