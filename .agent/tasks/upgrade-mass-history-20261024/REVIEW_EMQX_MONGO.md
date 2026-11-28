# Báo cáo Review độc lập — EMQX Cloud Serverless & MongoDB (offline)

- **Vai trò:** Review độc lập theo D-29/D-32 (không viết mã ứng viên, không chạm `work/`/`firmware/`/`mosquitto/private/`, không mạng/Docker/production/MQTT/Telegram).
- **Ứng viên:** `work/emqx-mongo-20261123/flows-emqx-mongo.json` (`934ab12caa88b5de3b8bc3b5daecea48f25ea832a54b4d69d10f8b76c7395253`, 93 node), manifest `EMQX_MONGO_MANIFEST.sha256` khớp 20/20.
- **Mốc đối chiếu:** `work/ui-stage3-20261117-r3/flows-stage3.json` (`605ad4000a3bbccb2c22f3cdff08f3025cf3b729d960867ca74c49a34de815b3`, 112 node) và `work/portb-20261027-rebase/history/history-writer.cjs` (`68e752612aef25176dfba5b6439e0d946649a75a0580b6aa9a985585e2816272`).

## Kết luận (Verdict)

**PASS WITH INFO** cho phép đưa đúng SHA-256 `934ab12caa88b5de3b8bc3b5daecea48f25ea832a54b4d69d10f8b76c7395253` vào **stage test cô lập dùng EMQX Cloud Serverless + MongoDB Atlas + MOCK (`mock_esp32_emqx.py`)**.
- **Không được promote production** trước khi vượt qua live stage test với broker và DB thật của người dùng (không có `MANUAL_PASS`).
- **Chặn thử nghiệm ESP32 thật** cho tới khi Control xử lý lỗi `EMQX-F1` (P1) trong firmware nền.
- **Không chạy nguyên trạng với MongoDB Docker local** nếu không sửa hoặc cấu hình replica set/TLS (`EMQX-F2`, P2).

## Các phát hiện (Findings)

| ID | Mức | Vị trí | Lý do |
|---|---|---|---|
| `EMQX-F1` | **P1** | `firmware/pet_feeder_esp32/src/main.cpp:558-559` | **Xác nhận cảnh báo từ báo cáo Implement.** `controller.state() != FEEDING` chỉ được kiểm trước `mqttClient.poll()`. Callback `onMqttMessage` chạy đồng bộ trong `poll()` có thể mở servo (`FEEDING`) và xếp ACK `accepted` vào `outbox`, sau đó vòng lặp vẫn gọi ngay `drainOutbox()` ở dòng 559; `mqttClient.endMessage()` (QoS 1) chờ `PUBACK` (và tự gọi `poll()`) trong khi servo đang mở, vi phạm bất biến F-05 và có thể gây xả quá giờ qua internet. `emqx-serverless.patch` chưa sửa dòng này. |
| `EMQX-F2` | **P2** | `work/emqx-mongo-20261123/history/store.cjs:73,106`; `work/emqx-mongo-20261123/history/repository.cjs:187`; `work/emqx-mongo-20261123/migrate-sqlite-to-mongo.mjs:70,111` | **Không tương thích nguyên trạng với MongoDB Docker local.** (1) `validUri()` chặn mọi URI không bắt đầu bằng `mongodb+srv://`; (2) `MongoClient` ép `tls: true`; (3) `transaction()` dùng multi-document `withTransaction` (`readConcern: 'snapshot'`, `w: 'majority'`), sẽ lỗi trên container `mongo` standalone mặc định trừ khi khởi tạo single-node replica set (`--replSet` + `rs.initiate()`) hoặc đổi logic ghi. |
| `EMQX-F3` | **P2** | `work/emqx-mongo-20261123/package.json:7`; `work/emqx-mongo-20261123/tests/fake-mongo.mjs` | Driver `mongodb@6.20.0` chưa có trong cache local nên toàn bộ kiểm tra Mongo chạy trên `fake-mongo.mjs` giả lập trong bộ nhớ; chưa kiểm chứng transaction thật, TTL index và `$dateToString` timezone `+07:00` trên `mongod` thật. |
| `EMQX-F4` | **P3** | `work/emqx-mongo-20261123/firmware/emqx-serverless.patch`; `work/emqx-mongo-20261123/nodes/history.js` | Chưa kiểm biên dịch C++ ESP32 sau patch, chưa render browser `node-red-dashboard@3.6.6`, chưa kiểm TLS/SNI/ACL EMQX Cloud Serverless thật và Telegram thật. |
| `EMQX-F5` | **P3** | `work/emqx-mongo-20261123/flows-emqx-mongo.json` (`s3-correlate`); `work/emqx-mongo-20261123/nodes/history.js:245` | Khi `emqx-feed-gate` chặn bấm nút (`Lịch sử cho ăn hoặc kết nối chưa sẵn sàng.`), `s3-correlate` chưa có nhánh regex khớp chuỗi này nên dashboard hiển thị câu chung `"Chưa cho ăn được lúc này."` (Telegram vẫn nhận đúng lý do chi tiết). |
| `EMQX-F6` | **P3** | `work/emqx-mongo-20261123/build-emqx-mongo.mjs:74-76` (`s3-template`) | Khi đọc `level-7d` lỗi (`s3.levelHistory.error=true`), biểu đồ và số ngày được xóa đúng, nhưng dòng `<p ng-if="!s3.levelHistory.days">` vẫn hiển thị thêm `"Chưa đủ dữ liệu để dự tính số ngày còn hạt."` ngay dưới `"Chưa đọc được mức hạt 7 ngày."`. |
| `EMQX-F7` | **P3** | `work/emqx-mongo-20261123/mock_esp32_emqx.py:162-167,192` | Mock bỏ qua kiểm TTL nếu payload thiếu `issuedAt`/`ttlMs` và không chặn khi mức giả lập `<= 5%` như `feed_controller.h` (chấp nhận được cho mock khi `FLOOR_PCT = 8.0`, nhưng cần nhớ khi thử ngưỡng thấp). |

## Tóm tắt kiểm chứng theo thứ tự ưu tiên

1. **An toàn đường lệnh cho ăn:** Đã chạy song song base vs candidate trong runtime Node-RED **5.0.8** thật (`work/history-s3b2-20261026`, broker/store giả lập trong scratch, **8/8 PASS**). `out-cmd` và `link-pending` đã gỡ, không còn node `mqtt out` nào; 4 đường phát (`s3-dispatch`, `tg-dispatch`, `sched-morning`, `sched-evening`, và `test` schedule) đều qua `fn-build-cmd` (khớp byte R3) -> `emqx-feed-gate`. Xác nhận `flowUtils.parseConfig` của Node-RED 5.0.8 nhận lại 3 link `link-ack`, `link-timeout`, `link-resolve` nhờ sửa `z` từ `"MyPet"` về ID tab `7f3a1b2c9d4e5f61`. Offline/stale/chặn bấm đôi giữ nguyên; khi Atlas hoặc broker đứt trước hoặc giữa lúc commit, không có publish MQTT và journal lưu `pending` -> `not-published` tuần tự; `s3-correlate` khớp đúng token.
2. **Tương đương truy vấn:** Chạy lại 32/32 test của ứng viên trên bản sao thật ở `/private/tmp/claude-501/` (**32 pass, 0 fail**). Đối chiếu độc lập pipeline trong `history/repository.cjs` với SQL trong `flows-stage3.json` cho đủ 9 truy vấn (`hourly`, `daily`, `range`, `unknown`, `range-rows`, `request`, `all`, `counts`, `schema`), khớp ranh giới nửa đêm/tháng/năm VN, `grams_sum = null` khi `measured = 0`, `provenance: 'MOCK'`, và ACK muộn.
3. **Mẫu mức hạt & dự tính:** `emqx-level-input` + `FeedGate` lọc gói retain, cảm biến lỗi, ngoài `[0..100]`, khác chế độ `MYPET_DEVICE_MODE`, `state !== 'IDLE'`, RX `>15s` và status offline/cũ `>45s`. Lưu tối đa 1 mẫu mỗi cửa sổ 5 phút (`_id = device_id:mode:bucket`), TTL 30 ngày. `projectDays` loại `mock`, reset khi nạp thêm `>= +8` điểm, đòi hỏi `>=4` ngày VN liên tiếp không tăng, giảm `>=10`, tốc độ `2..50`/ngày, mẫu mới nhất `<=6h`, giữ tiếng Việt đúng quy tắc Mun và không quy đổi ra gram.
4. **Broker & bảo mật:** `emqx-mongo-broker` tắt `autoConnect`, dùng TLS 8883 (`verifyservercert: true`, SNI gán theo host trong `FeedGate`), credential chỉ từ `process.env` qua `mqtt.setOptions()`, không có secret literal trong ứng viên. Chế độ `--broker=mosquitto` dựng lại đúng 93 node về broker local. Bảng ACL trong `DESIGN.md` chặn `feeder01` publish `cmd` và chặn wildcard publish.
5. **Firmware & Mock:** Patch áp sạch (`patch --dry-run`) lên bản sao `main.cpp`, giữ TLS CA + bỏ telemetry/status tồn khi reconnect, dùng `secrets.h` + `static_assert`. Mock qua `py_compile`, ép `CERT_REQUIRED` + `check_hostname`, từ chối `cmd` retain trước khi parse JSON, client ID riêng `feeder01-sim`.
6. **Migration:** `migrate-sqlite-to-mongo.mjs` mặc định dry-run read-only, không load `mongodb` khi dry-run, mặc định `--expected-commands=6`, gán `MOCK` đúng 2 ID trong evidence (`mvqehjm0q12dj4`, `mwkats6v09vujl`), giữ `dispensed_g: null`, idempotent trên fixture 6 lệnh và 10 lệnh.
7. **Vận hành & Docker Mongo local (ghi chú Control):** Đã nêu rõ 3 điểm khác biệt ở `EMQX-F2`: nếu chuyển sang MongoDB Docker local cần hỗ trợ `mongodb://`, cho phép tắt TLS có kiểm soát (hoặc cấu hình TLS cho container), và chạy MongoDB như single-node replica set (`--replSet`) vì `repository.cjs` và `migrate-sqlite-to-mongo.mjs` dùng `withTransaction`.

## Phần chưa được chứng minh (Unproven)

- Toàn bộ tương tác thật với MongoDB (`mongodb@6.20.0`, transaction trên Atlas/Docker, TTL index, `$dateToString`), EMQX Cloud Serverless (TLS/SNI/ACL/LWT), Telegram thật, trình duyệt render `node-red-dashboard@3.6.6`, biên dịch và chạy ESP32 thật.
