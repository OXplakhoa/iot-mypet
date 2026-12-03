# REVIEW_FW_PORT_R2 — đánh giá độc lập bản port firmware đã sửa (r2)

Ngày: 02/12/2026. Reviewer: Claude subagent (Opus 5.5), chạy độc lập, không dựa vào kết luận của review r1.
Ứng viên: `work/fw-port-20261202-r2/`, manifest `FW_PORT_MANIFEST.sha256` (19 file, 19/19 khớp SHA-256).
Mọi kiểm tra chạy trên bản sao thật trong `/private/tmp/claude-501/review-fwport-r2-1796228524/` (không symlink vào `work/`).
Không flash, không serial, không mạng, không đọc `mosquitto/private/`, `secrets.h`, `ca_cert.h` thật.

## Verdict: PASS WITH INFO

Không có P1, không có P2. Các finding P2-01..P2-04, P3-01, P3-02 của r1 đã được đóng trong code và có test bắt được khi gỡ bản sửa.
Còn lại là P3 (thông tin, khoảng trống test, việc cần xác nhận trên bench).

## Đã kiểm tra
1. **An toàn cổng, mọi đường từ mở về đóng** (`main.cpp`, `feed_controller.h`, `pca9685_servo.h`):
   - Đóng lỗi I2C (`tick`, `feed_controller.h:222`): state FAULT, `hookServoWrite` đặt `needClose=true, pcaOk=false`
     (`main.cpp:199-201`); `serviceGate()` chạy ngay sau `tick()` trong cùng vòng (`main.cpp:607-608`) và thử lại mỗi vòng
     (`main.cpp:213-220`), chỉ xóa khi ghi góc 0° được ACK. Bất biến `needClose ⇒ !pcaOk` giữ ở mọi đường gán.
   - Mở lỗi (`feed_controller.h:197`): không vào FEEDING, FAULT, `needClose` → đóng lại ngay vòng sau.
   - Chip reset: re-hold 5 s phát hiện MODE1 sleep hoặc PRESCALE≠121 rồi `begin(0)`; transfer cuối là xung 0°, không full-off.
   - Mất Wi-Fi/MQTT: `tick()` + `serviceGate()` không phụ thuộc mạng; mạng bị bỏ qua khi FEEDING (không đổi so với r1).
   - Reboot giữa chu kỳ: `setup()` gọi `begin(0)` → một xung đóng duy nhất. Nếu I2C lỗi lúc boot thì FAULT và thử lại mỗi 500 ms (xem P3-R2-01).
   - FAULT vào/ra: `valid = sensorOk && pcaOk && !needClose` (`main.cpp:334`); ra FAULT chỉ khi đóng đã ACK và sonar hợp lệ.
   - **Starvation/keepalive:** core Arduino-ESP32 2.0.17, `Wire` timeout mặc định 50 ms. Bus treo: mỗi vòng `hold()` tốn
     ~100 ms (requestFrom + probe), xấu nhất ~0,35 s nếu chip ACK địa chỉ nhưng ghi treo. Vòng lặp vẫn chạy, `mqttClient.poll()`
     vẫn gọi mỗi vòng (state FAULT, không phải FEEDING), keepalive 30 s → không rớt kết nối. Chip vắng (NACK địa chỉ) thì lỗi tức thì.
2. **ACK:** `accepted` luôn đi trước (`startCycle`), sau đó đúng một trong `completed` hoặc `rejected/servo_write_failed`; không
   có `completed`/`feed_completed` khi đóng chưa ACK; không double ACK (`activeRequestId_` bị xóa ở cả hai nhánh lỗi).
   Node-RED `fn-ack` (`work/emqx-mongo-20261123-r2/flows-emqx-mongo.json`) chấp nhận `accepted → rejected` với reason chuỗi tự do;
   history `repository.cjs` cho phép `accepted → rejected`, `policy.cjs` giới hạn reason ≤200 ký tự. Tương thích.
3. **Re-hold 5 s:** chỉ ghi góc 0° (đường nhanh: chỉ ghi lại thanh ghi LED0, cập nhật tại STOP, cùng giá trị → không glitch);
   không bao giờ full-off; bỏ qua khi FEEDING (`main.cpp:222`); `lastHoldMs` không đổi khi mở nên guard FEEDING là cần thiết và có.
4. **Diff r2 vs r1:** chỉ 7 file (`feed_controller.h`, `main.cpp`, `pca9685_servo.h`, stub, `pca9685.test.cpp`, runner, chữ ký
   hook trong `w07`), đúng phạm vi FIX1. `ca_cert.h.example`, `secrets.h.example` không đổi.
5. **Test:** chạy lại `python3 tests/run-fw-port-tests.py`: **118 PASS, 0 FAIL** (w07 43, loop 32, pca 43).
   Mutation (9 đột biến trên bản sao): bỏ `serviceGate` → 8 FAIL; đóng lỗi vẫn completed → 2 FAIL; mở lỗi bị bỏ qua → 5 FAIL;
   bỏ re-hold → 4 FAIL; `begin` ghi full-off trước → 2 FAIL; không đặt `needClose` → 2 FAIL. Sống sót: re-hold luôn re-init (P3-R2-02),
   re-hold trong FEEDING (P3-R2-03), bỏ `!needClose` khỏi `valid` (đột biến tương đương, vô hại).
6. **Build** `pio run` offline, secrets/CA giả, không ESP32Servo: SUCCESS, RAM 15,3% (50 296 B), Flash 71,2% (933 721 B;
   báo cáo ghi 933 673 B, chênh do môi trường).
7. **Secrets:** không có SSID/mật khẩu/host thật hay private key; `secrets.h.example` rỗng; `ca_cert.h.example` là CA công khai, giống r1.

## Findings
| ID | Mức | Vị trí | Nội dung |
|---|---|---|---|
| P3-R2-01 | P3 | `main.cpp:568` | I2C lỗi lúc boot không đặt `needClose`, nên đóng được thử lại mỗi 500 ms (`updateSensor`) thay vì mỗi vòng. Nếu ESP32 reset giữa chu kỳ mà PCA9685 vẫn còn nguồn và giữ 90°, cổng có thể mở thêm tối đa ~0,5 s sau khi bus hồi phục. Gợi ý: `needClose = !pcaOk;` sau `begin`. |
| P3-R2-02 | P3 | `pca9685_servo.h:58-65`, `tests/pca9685.test.cpp:138-140` | Đường nhanh của `hold()` (đọc MODE1/PRESCALE) chưa được test chứng minh: test "healthy chip" so `Wire.begins` (là `Wire.begin`, không phải re-init chip). Nếu đọc thanh ghi thất bại trên silicon thật, mỗi 5 s chip bị sleep/wake (~5 ms mất xung, góc vẫn 0°). Không mất an toàn, nhưng cần quan sát trên bench (servo có giật nhẹ mỗi 5 s không). Stub cũng mô phỏng NACK ở `endTransmission(false)`, còn core 2.0.17 báo lỗi ở `requestFrom`. |
| P3-R2-03 | P3 | `main.cpp:222` | Guard "không re-hold khi FEEDING" đúng nhưng không có test (đột biến bỏ guard vẫn 118 PASS). Nếu bị gỡ, cổng sẽ đóng sớm khi chu kỳ trùng mốc 5 s. |
| P3-R2-04 | P3 | `feed_controller.h:222-231` | Đóng không ACK nhưng mở đã ACK: hạt có thể đã rơi, mà lịch sử ghi `rejected/servo_write_failed`, không có `feed_completed`. Dashboard hiện nguyên chuỗi kỹ thuật `servo_write_failed` (label "Từ chối · …"), Telegram báo "TỪ CHỐI". Chấp nhận được cho an toàn, nên ghi chú cho UI sau. |
| P3-R2-05 | P3 | `pca9685_servo.h:49-53` | Chip reset đúng trong cửa sổ mở: lệnh đóng ghi vào chip đang sleep vẫn được ACK → `completed`, cổng không có xung tới lần re-hold ≤5 s sau. "completed" chỉ là ACK I2C, không phải vị trí đã xác minh (không có cảm biến vị trí). |
| P3-R2-06 | P3 | bench | Còn nguyên từ r1: ECHO HC-SR04 5 V vào GPIO5 cần xác nhận chia áp; GPIO2/GPIO5 strapping không chặn boot. |

## Khuyến nghị flash
- **(a) Test bench có giám sát:** CÓ. Manifest này được phép flash cho một lần test có người dùng quan sát: gate không tải hoặc
  ít hạt, sẵn sàng cắt nguồn servo/ESP32. Nên quan sát thêm: boot chỉ một lần về 0°, một chu kỳ cho ăn, servo không giật mỗi 5 s
  (P3-R2-02), và nếu an toàn thì rút dây SDA khi IDLE để thấy FAULT rồi hồi phục về 0°.
- **(b) Demo 05/12:** CÓ ĐIỀU KIỆN. Code không còn chặn demo; chỉ dùng đúng manifest này sau khi (a) đạt trên board thật và
  người dùng đồng ý. Không có P2 nào buộc sửa trước demo; P3-R2-01/02/03 có thể gộp vào lần sửa sau.
- Flash và promote là quyết định riêng của người dùng; Review không flash.

## Chưa được chứng minh
Hành vi I2C thật khi NACK/treo bus/chip reset (stub là mô phỏng thanh ghi), thời gian timeout thật, Wi-Fi, EMQX Cloud (TLS/CA/ACL),
NTP, chuyển động servo và cổng thật, lượng hạt, sonar trên thùng thật. Bằng chứng chỉ là logic host, mutation và build. Không có MANUAL_PASS.
