# IMPLEMENT_FW_PORT_FIX1 — báo cáo (02/12/2026)

Thư mục: `work/fw-port-20261202-r2/` (bản sao r1 + sửa theo `REVIEW_FW_PORT.md`). `work/fw-port-20261202/`, `firmware/` không đổi.
Không flash, không serial, không mạng. Các phần còn lại (diff so với `firmware/`, các bước Control flash) giữ nguyên như
`work/fw-port-20261202/IMPLEMENT_REPORT.md`, chỉ khác các điểm dưới đây.

## Delta so với r1
- **P2-01** `main.cpp`: cờ `needClose` (đặt khi bất kỳ lệnh ghi servo nào không được ACK, xóa chỉ khi ghi góc đóng được ACK).
  `serviceGate()` chạy mỗi vòng `loop()` ngay sau `controller.tick()`: còn `needClose` thì thử lại `hold(0°)` mỗi vòng
  (không chờ 500 ms). Trong thời gian đó `pcaOk=false` và `valid` bị ép false nên state = FAULT, không nhận lệnh feed.
- **P2-02** `feed_controller.h`: `ControllerHooks::servoWrite` giờ trả `bool`; thêm lý do `servo_write_failed`.
  Mở lỗi: không vào FEEDING, state FAULT, ACK `rejected/servo_write_failed` (ACK `accepted` vẫn đi trước lệnh mở, đúng
  quy tắc thứ tự). Đóng lỗi: state FAULT, ACK `rejected/servo_write_failed`, KHÔNG phát `completed`/`feed_completed`.
  `handleCommand`/`requestFeedLocal` trả lý do/false. Test w07 chỉ đổi chữ ký hook.
- **P2-03** giữ góc đóng định kỳ mỗi 5 s khi không FEEDING (`HOLD_INTERVAL_MS`). `Pca9685Servo::hold(deg)` đọc lại MODE1
  (không sleep) và PRESCALE (=121): đúng thì chỉ ghi lại xung; sai (chip reset) thì cấu hình lại rồi ghi góc đóng ở
  transfer cuối. Không bao giờ release. Ghi định kỳ lỗi -> FAULT, hồi phục bằng nhịp 500 ms.
- **P3-01** `begin(int closedDeg = -1)`: có góc thì transfer cuối là xung góc đóng, không ghi full-off trước. Boot và
  hồi phục dùng đường này: boot = 1 xung duy nhất (r1 là 2 transfer).
- **P2-04 / P3-02** Stub Wire: `nackNext` (NACK N transfer kế tiếp), `resetChip()`, `requestFrom/read`,
  `endTransmission(stop)`. Test mới: `nack-open` 8, `nack-close` 9, `reset` 7; `boot` cập nhật (1 pulse write).
  Số r1 ghi 83 là sai; số đúng r1 là 94 (43+32+19). Mutation check: bỏ `serviceGate()` thì 3 test mới fail (8 assertion).

## Test host (`python3 tests/run-fw-port-tests.py`)
Tổng **118 PASS, 0 FAIL**: w07 43; loop 32 (poll 6, puback 6, absent 6, subscribe 5, burst 7, rejected 2);
pca 43 (math 4, boot 8, missing 7, nack-open 8, nack-close 9, reset 7).

## Build (scratch /private/tmp/claude-501/fwb-r2, secrets/CA giả, không ESP32Servo)
`pio run` SUCCESS: RAM 15.3% (50 296 B), Flash 71.2% (933 673 B / 1 310 720; r1 scratch 930 949 B).

## Chưa được chứng minh
Hành vi thật khi NACK/rút dây I2C và chip reset (stub mô phỏng thanh ghi, không phải silicon); thời gian một lần
`Wire` timeout khi bus treo có thể chặn vòng lặp (mặc định ~50 ms/lần, chưa đo); Wi-Fi, EMQX Cloud, NTP, chuyển động
servo thật, lượng hạt; dashboard/Node-RED xử lý lý do mới `servo_write_failed` (chưa kiểm). ECHO 5 V (P3-05) vẫn cần
xác nhận đấu dây trên bench. Cần Review lại trước khi flash.
