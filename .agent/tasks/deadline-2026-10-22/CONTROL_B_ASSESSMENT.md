# Control — đánh giá bàn giao B, 19/10/2026

Đây là đối chiếu phục vụ điều phối, không thay kết luận độc lập của session Review. Không sửa firmware/flow hoặc chạy dịch vụ/actuator trong lượt này.

## Kết quả và ranh giới bằng chứng

- Đã kiểm tra toàn bộ 6 file trong manifest B-post: hash khớp; main.cpp, sketch.ino và flow đang làm khớp snapshot tương ứng. W2 sketch khớp main.cpp trong B-pre.
- B-post main.cpp: `1dec44465440ff2a948eace94375add8f9ebdb1287027963db7c2b2e6f22f4af`.
- B-post flow: `8f6eadb18e767b9e7e81f0a66a5441324dacf8e558021bf979922a5c0712ea16`.
- Đã đọc IMPLEMENT_AUDIT.md, IMPLEMENT_B.md và các source liên quan. Build/lint/T0 và runtime Node-RED là kết quả Implement báo cáo/có log, không phải Control vừa chạy lại. M-tests, import và dashboard/E2E chưa được chứng minh.
- Đã chạy trực tiếp các function `fn-ack` và `fn-sweep` trong Node.js vm với flow-context giả lập. Đây là kiểm tra logic function, không phải Node-RED runtime hoặc E2E.

## Điểm cần sửa trước import/acceptance

### C-B01 — ACK không chuyển đến terminal state; mất completed không timeout

Trigger: pending → accepted → completed. `fn-ack` chỉ cập nhật khi trạng thái cũ là pending, nên dừng ở accepted. `fn-sweep` cũng chỉ xét pending, nên accepted mà mất completed không timeout.

Control đã tái hiện: sau accepted rồi completed, context vẫn accepted; accepted quá 20s vẫn không có timeout output. Cần state machine chờ hoàn tất, xử lý completed/rejected/late ACK/duplicate mà không ghi đè sai terminal state. Test normal, lost accepted, lost completed, duplicate ACK, out-of-order và late ACK.

### C-B02 — Không có giờ thì bỏ expiry

`handleCommand` bỏ hoàn toàn kiểm tra issuedAt/ttlMs nếu timeSynced=false. Lệnh cũ có requestId mới với bộ nhớ RAM vẫn có thể mở servo. Timeout của Node-RED không thu hồi lệnh trên thiết bị; dedup không kiểm tra tuổi lệnh.

Khôi phục reject `no_time_sync` cho lệnh remote cho tới khi đồng bộ giờ. Local FEED vẫn theo gate cũ. Validate kiểu/range issuedAt/ttlMs và giới hạn TTL tối đa đã thống nhất. Nếu NTP không chạy, đề xuất cơ chế freshness khác có bằng chứng, không tự bỏ điều kiện. Chạy ca boot chưa sync, lệnh hết hạn, timestamp tương lai và TTL sai/quá lớn.

### C-B03 — Chưa chặn retained command ở subscriber

`onMqttMessage` không kiểm tra retained flag. `retain:false` tại publisher MyPet chỉ ngăn publisher đó tạo retained message, không ngăn subscriber nhận retained message đã lưu từ nguồn khác khi subscribe lại.

Header thư viện thực cài `firmware/pet_feeder_esp32/.pio/libdeps/esp32dev/ArduinoMqttClient/src/MqttClient.h` có `int messageRetain() const` (dòng 60 tại thời điểm đọc). Audit nói thư viện không cung cấp cờ retained là sai. Cần dùng API để chặn retained delivery trước actuation; test subscribe/reconnect/reboot trên namespace test riêng rồi dọn retained test. Cờ retained của bản tin chuyển tới subscriber đang online không phải cơ chế authentication; không hứa broker công cộng chống được người khác gửi lệnh live.

### C-B04 — Dashboard chưa xử lý freshness/invalid như contract

`fn-telemetry` đặt at=Date.now() và age=0 cho mọi bản tin, kể cả retained; không có kiểm tra stale 15s trong sweep. sensorValid=false bị chuyển mức thành 0. Text cập nhật mới chỉ có seq/uptime.

Cần phân biệt last-known/retained với dữ liệu live; không gọi lần nhận retained là thời điểm đo mới. Bổ sung timer stale, tuổi dữ liệu/thời điểm cập nhật và trạng thái invalid không giả thành 0% trên gauge/chart. Test retained sau reconnect, ngừng telemetry >15s, sensor fault và phục hồi.

### C-B05 — Kiểm tra thời gian đóng servo khi mạng lỗi

Đây là rủi ro source cần Review/Implement xác minh, chưa phải lỗi motion đã quan sát. Vòng lặp đóng servo qua updateFeeding, nhưng các lệnh connect/publish/poll MQTT đồng bộ có thể chặn xử lý. Khi broker mất phản hồi trong lúc đang xả, thời gian mở có thể vượt 800ms. Đo/kiểm thử chủ động mất broker lúc FEEDING; bảo đảm xử lý mạng không kéo dài chu kỳ ngoài tolerance đã ghi. Không gọi “giữ 100% bảo vệ W2” chỉ từ build hoặc code tương tự.

## Đề xuất quyết định — đang chờ người dùng

**Cập nhật sau trao đổi 19/10:** người dùng đã bác phương án broker công cộng và chốt broker riêng có quản lý/đăng nhập đầy đủ (D-13); chưa có hạ tầng riêng. Đề xuất public broker trong các dòng bên dưới chỉ là lịch sử, không được dispatch làm cấu hình bàn giao. Library/timing vẫn chưa được người dùng chốt riêng. Xem PRIVATE_BROKER_PROMPT.md.

- Giữ ArduinoMqttClient vì đã build và có API cần thiết; pin phiên bản đã kiểm thử khi đóng gói.
- test.mosquitto.org:1883 chỉ cho demo mô phỏng, MQTT 3.1.1; namespace/client ID có suffix riêng tránh va chạm. Không thay broker riêng/TLS của bản thật bằng kết quả demo công cộng.
- Các mốc thử nghiệm: TTL 30s, ACK completion timeout 10s, stale 15s. Timeout không có nghĩa lệnh bị hủy: hiển thị kết quả chưa xác định, không tự retry; xử lý ACK muộn và giới hạn gửi lệnh khi offline/stale/đang chờ. Đo thời gian phát hiện timeout theo chu kỳ sweep.
- Import tab MyPet chỉ sau bản sửa được cố định, Review điểm chặn + M-tests đạt và người dùng chốt phương án. Sao lưu flow/config an toàn trước import; kiểm tra node ID, queue lệnh khi broker offline, timezone Asia/Ho_Chi_Minh, không schedule catch-up và không tự kích feed khi deploy. Dùng lại Node-RED/dashboard/MQTT CLI hiện có, không cài lại.
- Thiết kế 3P/BOM có thể làm nháp song song khi chờ đường chạy Wokwi; không cần chờ E2E mới bắt đầu bố cục và layout gá.

## Nguồn ngoài đã kiểm tra trực tiếp

- https://docs.hivemq.com/hivemq-cloud/quick-start-guide.html: ngừng tạo Serverless mới, cluster cũ còn chạy tới EOL 31/12/2026. Chưa biết tài khoản người dùng có cluster cũ; không suy ra HiveMQ hoàn toàn không dùng được.
- https://github.com/knolleary/pubsubclient: README thông báo không còn maintain.
- https://test.mosquitto.org/: 1883 không mã hóa/không xác thực, broker phục vụ test và có thể restart.

## Giao tiếp tiếp theo

Người dùng chuyển prompt sửa B sang Implement; Review độc lập B-post và sau đó delta bản sửa. Không cho PASS implementation trước khi có chạy Wokwi. Token cần nằm trong đúng môi trường process chạy CLI; export ở terminal khác không tự truyền sang agent đã chạy. Browser Wokwi là phương án thay thế nếu không có đường cấp token; không gửi secret qua chat.
