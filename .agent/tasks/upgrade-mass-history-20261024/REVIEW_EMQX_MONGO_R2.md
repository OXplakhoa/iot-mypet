# Báo cáo Review delta độc lập — EMQX Cloud Serverless & MongoDB R2 (offline)

- **Vai trò:** Review delta độc lập theo D-29/D-32 (chỉ làm việc trên bản sao thật tại `/private/tmp/claude-501/rev-emqx-r2-1795407489`, không symlink vào `work/`/`firmware/`, không đọc `mosquitto/private/`, không mạng/Docker/production/commit).
- **Ứng viên R2:** `work/emqx-mongo-20261123-r2/flows-emqx-mongo.json` (`acb49284b81455455dd7fc26267c60c359900fe2c5675d0d2bc1cc6cab8b9b92`, 93 node), manifest `EMQX_MONGO_MANIFEST.sha256` khớp **25/25**.
- **Mốc đối chiếu R1:** `work/emqx-mongo-20261123/flows-emqx-mongo.json` (`934ab12caa88b5de3b8bc3b5daecea48f25ea832a54b4d69d10f8b76c7395253`, 93 node).

## Kết luận (Verdict)

**PASS WITH INFO** — Không còn P1; **EMQX-F1, F5, F6, F7 đã đóng**. R2 đủ điều kiện đưa vào **live stage test cô lập** với EMQX Cloud Serverless + MongoDB Atlas (cùng `mock_esp32_emqx.py`, và **đã gỡ chặn P1 để thử ESP32 stage** sau khi biên dịch/nạp đủ `emqx-serverless.patch` + `f1-feeding-loop.patch`, `ca_cert.h`, `secrets.h` theo duyệt của người dùng). **Chưa được promote production** và **chưa có `MANUAL_PASS`** trước khi vượt qua live stage test.

## 1. Kiểm chứng Manifest & Delta Flow (R1 → R2)

- `shasum -a 256 -c EMQX_MONGO_MANIFEST.sha256` trên bản sao thật: **25/25 OK**; `flows-emqx-mongo.json` đúng SHA-256 `acb49284b81455455dd7fc26267c60c359900fe2c5675d0d2bc1cc6cab8b9b92`.
- So sánh từng node giữa R1 và R2: **0 node thêm, 0 node xóa**, chỉ **2 node đổi** là `s3-correlate` và `s3-template`; 91 node còn lại khớp từng byte với R1.
- Toàn bộ đường lệnh cho ăn (`s3-dispatch`, `tg-dispatch`, `sched-morning`, `sched-evening`, `fn-build-cmd`, `emqx-feed-gate`, `link-ack`, `link-timeout`, `link-resolve`, các node Telegram) trong flow **giữ nguyên 100% so với R1**. Trong thư mục R2, `firmware/emqx-serverless.patch`, `history/policy.cjs`, `history/repository.cjs`, `history/store.cjs`, `migrate-sqlite-to-mongo.mjs`, `nodes/history.js`, `source-flow.json`, `package.json` đều khớp byte R1.

## 2. Kiểm chứng EMQX-F1 (`firmware/f1-feeding-loop.patch`)

- Áp cả hai patch (`emqx-serverless.patch` + `f1-feeding-loop.patch`) với `patch -p1 -F 0` lên bản sao thật của `firmware/pet_feeder_esp32` theo cả hai thứ tự: áp sạch không fuzz, cho ra `main.cpp` **khớp từng byte**.
- Đọc mã nguồn `main.cpp` sau patch (`src/main.cpp:326-370, 500-510, 550-589`) và phân tích các đường đi:
  - **Không có network I/O khi servo mở:** `onMqttMessage` (`main.cpp:326-361`) chỉ parse và đặt `pendingMqttCommand`/`mqttCommandPending = true`; không gọi `controller.handleCommand()`. Trong `loop()` (`main.cpp:550-589`), toàn bộ nhánh mạng (`ensureWifi`, `ensureNtp`, `ensureMqtt`, `mqttClient.poll()`, `drainOutbox()`) nằm trong `if (controller.state() != mypet::DeviceState::FEEDING)` (`main.cpp:566`). Sau `mqttClient.poll()`, `dispatchMqttCommand()` (`main.cpp:572`) chạy rồi mới kiểm tra lại `state() != FEEDING` ở `main.cpp:573` trước `drainOutbox()`. Nếu lệnh đến lồng trong `endMessage()` PUBACK wait, vòng `while (!mqttCommandPending && outbox.peek(item))` (`main.cpp:504`) dừng drain ngay sau gói đang gửi, thoát `drainOutbox()`, sau đó `dispatchMqttCommand()` (`main.cpp:583`) mới mở servo ở cuối nhánh mạng; vòng `loop()` kế tiếp bỏ qua toàn bộ mạng cho tới khi `controller.tick(nowMs)` đóng servo ở `main.cpp:557`.
  - **TTL & Dedupe:** `dispatchMqttCommand()` (`main.cpp:367-369`) truyền `nowEpochMs()` và `millis()` tại thời điểm thực thi sau khi `poll()`/`subscribe()`/`endMessage()` đã trả về, nên lệnh quá hạn trong lúc chờ mạng bị từ chối `expired`. `FeedController::handleCommand` (`feed_controller.h:143-171`) giữ nguyên ring dedupe 20 phần tử và F-26 (`no_time_sync` không tiêu thụ `requestId`).
  - **Thứ tự ACK:** `startCycle()` xếp `accepted` trước khi mở servo; `tick()` đóng servo rồi xếp `feed_completed` và `completed`; `outbox` FIFO và `ensureMqtt()` khi nối lại (`main.cpp:478-487`) giữ nguyên `TOPIC_ACK`/`TOPIC_EVENT` (chỉ lọc `TOPIC_TELEMETRY`/`TOPIC_STATUS`).
  - **Lệnh thứ 2 đến trong lúc đang cho ăn:**
    - Nếu đến sau khi servo đã mở (`FEEDING`): `mqttClient.poll()` bị bỏ qua ở `main.cpp:566`, gói nằm ở buffer TCP/MQTT tới khi cửa đóng (`FEED_OPEN_MS = 800`), sau đó mới được đọc ở `loop()` kế tiếp (Flow `maySend` vốn cũng chặn gửi lệnh chồng).
    - Nếu đến trong cùng lần `poll()`/`subscribe()`/`endMessage()` khi `mqttCommandPending == true` (`main.cpp:353-358`): cùng `requestId` được bỏ qua để không chèn ACK từ chối trước `accepted`; khác `requestId` (có `requestIdOk`) nhận ngay ACK `rejected` với lý do `device_not_idle` qua `outbox`.

## 3. Kiểm chứng EMQX-F5, F6, F7

- **EMQX-F5 (Đóng):** `history/history-writer-mongo.cjs:167-176, 219-232, 261-262` phân biệt lý do tiếng Việt (`Mất kết nối với máy.`, `Chưa lưu được lệnh, chưa gửi.`, `Lệnh đã hết hạn hoặc không hợp lệ.`, `Máy chưa sẵn sàng cho ăn.`, `Lệnh này đã được ghi nhận.`) và gắn `gateBlocked: true` cho dashboard (cùng chuỗi sang Telegram). `s3-correlate` hiển thị nguyên văn `p.blocked` khi `p.gateBlocked === true`, giữ nguyên `friendly()` và ghép `token` cho các guard khác.
- **EMQX-F6 (Đóng):** `s3-template` (qua `build-emqx-mongo.mjs:78-79`) thêm `!s3.levelHistory.error &&` vào cả hai nhánh `s3.levelHistory.days` và `!s3.levelHistory.days`, bảo đảm 3 dòng trạng thái loại trừ lẫn nhau hoàn toàn.
- **EMQX-F7 (Đóng):** `mock_esp32_emqx.py:166-195` từ chối `malformed` nếu thiếu/sai kiểu `issuedAt` hoặc `ttlMs` không hợp lệ (`bool`/`float`/ngoài `1..120000`), mặc định `ttlMs = 30000` khi thiếu hoặc `null`, kiểm TTL với dung sai lệch đồng hồ `5000 ms`, và chặn với lý do `food_level_at_or_below_5_percent` khi `level <= 5.0` (ghi nhận `requestId` vào `seen`).

## 4. Kết quả chạy lại toàn bộ kiểm tra (trên bản sao thật)

- `node --test tests/*.test.mjs`: **35/35 PASS** (0 fail, 0 skip).
- `python3 -B -m unittest discover -s tests -p test_mock.py -v`: **9/9 PASS** + `py_compile mock_esp32_emqx.py` PASS.
- `python3 -B tests/run-firmware-tests.py --variant combined`: **75/75 PASS** (43 W07 + 32 loop assertions).
- `python3 -B tests/run-firmware-tests.py --variant reverse`: **75/75 PASS**; `--variant f1`: **75/75 PASS**; `--variant base`: tái hiện lỗi R1 (**14 pass, 18 fail**).

## Các phát hiện còn mở (Findings)

| ID | Mức | Vị trí | Nội dung |
|---|---|---|---|
| `EMQX-F2` | **Out of scope (D-33)** | `work/emqx-mongo-20261123-r2/DESIGN.md:8` | Người dùng giữ MongoDB Atlas; MongoDB Docker standalone không thuộc phạm vi và đã được ghi chú rõ trong `DESIGN.md`. |
| `EMQX-F3` | **P2** | `work/emqx-mongo-20261123-r2/package.json:7`; `tests/fake-mongo.mjs` | Driver `mongodb@6.20.0` chưa cài cục bộ; truy vấn, transaction replica-set, TTL index và `$dateToString` mới kiểm trên fake in-memory. |
| `EMQX-F4` | **P3** | `work/emqx-mongo-20261123-r2/firmware/f1-feeding-loop.patch`; `nodes/history.js` | Chưa kiểm biên dịch mục tiêu ESP32 (PlatformIO), trình duyệt `node-red-dashboard@3.6.6`, TLS/SNI/ACL EMQX Cloud Serverless và Telegram thật. |
| `EMQX-R2-N1` | **P3** | `firmware/pet_feeder_esp32/src/main.cpp:353-358, 574-583` | (1) Nếu lệnh đầu ở ô chờ bị malformed `requestId` và lệnh thứ hai hợp lệ đến trong cùng `poll()`, lệnh thứ hai nhận `device_not_idle` (không lưu dedup); (2) nếu `drainOutbox()` dừng sớm do có lệnh đến trong `endMessage()`, `queueTelemetry()`/`queueStatus()` vẫn có thể xếp trước `accepted` ACK vào outbox 8 ô (chính sách drop-newest P3-1 giữ nguyên). |

## Phần chưa được chứng minh (Unproven)

- Toàn bộ tương tác thật với MongoDB Atlas (`mongodb@6.20.0`, transaction, TTL index, `$dateToString`), EMQX Cloud Serverless (TLS/SNI/ACL/LWT), Telegram thật, render dashboard 3.6.6 trên trình duyệt, biên dịch PlatformIO và chạy thực tế trên phần cứng ESP32/servo.
