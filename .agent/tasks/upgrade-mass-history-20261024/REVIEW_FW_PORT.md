# REVIEW_FW_PORT — đánh giá độc lập bản port firmware phần cứng thật

Ngày: 02/12/2026. Ứng viên: `work/fw-port-20261202/` (manifest `FW_PORT_MANIFEST.sha256`, 19 file).
Toàn bộ kiểm tra chạy trên bản sao scratch. Không flash, không mở serial, không mạng, không đọc `mosquitto/private/`.

## Verdict: PASS WITH INFO (có điều kiện)

Không có lỗi P1. Đường bình thường (boot, chu kỳ cho ăn, giữ góc đóng) đúng đặc tả.
Có một đường lỗi I2C (P2-01) mà cổng có thể còn mở lâu hơn chu kỳ, khi bus I2C lỗi kéo dài và chip vẫn có nguồn.
Cần sửa P2-01 trước khi dùng không giám sát hoặc trước buổi demo; xem khuyến nghị flash bên dưới.

## Đã kiểm tra
- Manifest: 19/19 file khớp SHA-256.
- Patch: `f1-feeding-loop.patch` rồi `emqx-serverless.patch` áp sạch với `patch -F0` (không fuzz, không reject).
  Khác biệt so với base+patch chỉ gồm pin, PCA9685, FAULT khi thiếu chip, bỏ ESP32Servo, và thêm `pca9685_servo.h`, `secrets.h.example`.
- Thanh ghi PCA9685 đúng datasheet và `servo_once.ino`: MODE1 sleep 0x10, PRESCALE 121, wake+AI 0x20, MODE2 0x04, full-off bit 0x1000 trên kênh 0.
- Đếm xung: 0° = 102, 90° = 307, 180° = 512 (kẹp 0..180). Chỉ 0° và 90° được lệnh.
- Pin: TRIG 27, ECHO 5, SDA 21, SCL 22, BUTTON 25, FAULT_BUTTON 26, FAULT_LED 2. Không trùng. Không pin nào là strapping gây lỗi boot.
- Build `pio run` thành công trong scratch, secrets/CA giả, không ESP32Servo: RAM 15.3%, Flash 71.0%.
- Test host `python3 tests/run-fw-port-tests.py`: 94 PASS, 0 FAIL (w07 43, loop 32, pca 19).
- Secrets: không có Wi-Fi thật, host, mật khẩu hay private key trong ứng viên. `secrets.h.example` rỗng. `ca_cert.h.example` là chứng chỉ công khai.

## Findings
| ID | Mức | Vị trí | Nội dung |
|---|---|---|---|
| P2-01 | P2 | `main.cpp:190-195`, `pca9685_servo.h:47-51`, `main.cpp:297-298` | Lệnh đóng bị lỗi I2C giữa chu kỳ: `write()` đặt `ok_=false` và gate giữ góc 90° trong chip. Không có retry ngay. Chỉ `updateSensor()` (500 ms) thử `begin()` lại. Nếu bus lỗi kéo dài và chip còn nguồn, gate mở vô hạn. Đây là đường vi phạm "no path that leaves the gate open" về mặt chặt chẽ. Khuyến nghị: cờ `needClose` và thử lại lệnh đóng trong mỗi vòng `loop()` khi còn lỗi, không chờ 500 ms. |
| P2-02 | P2 | `feed_controller.h:196`, `:209`, `main.cpp:192` | Lệnh mở/đóng lỗi bị nuốt. `tick()` vẫn phát `completed` và `feed_completed` dù gate có thể không mở. ACK sai, không ảnh hưởng an toàn gate. |
| P2-03 | P2 | `main.cpp:297` | Không có giữ góc định kỳ. Khi chip reset hoặc brown-out mà vẫn ACK, `pcaOk` vẫn true và không ai đưa lại 0°. Khuyến nghị: khi IDLE, định kỳ ghi lại 0° (không release). |
| P2-04 | P2 | `tests/firmware-arduino-stub.h:45,56`, `tests/pca9685.test.cpp` | Stub chỉ có cờ `present` toàn cục. Không có test lỗi I2C một lần khi mở hoặc đóng giữa chu kỳ. Các test mới không bắt được P2-01 và P2-02. |
| P3-01 | P3 | `pca9685_servo.h:41`, `main.cpp:297-298` | Recovery gọi `begin()`, ghi full-off trước rồi mới ghi 0°. Không có xung nào, nhưng thứ tự thực tế là release rồi đóng, không phải "closed first" theo chữ. `delay(5)` trong `begin()` có thể chạy trong cửa sổ mở nếu lỗi xảy ra giữa chu kỳ. |
| P3-02 | P3 | `IMPLEMENT_REPORT.md` | Báo cáo ghi tổng test 83 PASS. Thực đo 94 PASS (43+32+19). Bước 5 ghi "một lần lúc boot" nhưng boot ghi 2 transfer (full-off rồi 0°), chỉ một xung thực. |
| P3-03 | P3 | `IMPLEMENT_REPORT.md` | Báo cáo ghi Flash 930 805 B. Build tại scratch ghi 930 949 B. Khác môi trường, không ảnh hưởng. |
| P3-04 | P3 | `main.cpp:159`, `:61` | `pulseIn` tối đa 30 ms nằm trong vòng lặp, có thể trì hoãn tick đóng tối đa 30 ms trong cửa sổ mở. Đây là hành vi W2 có sẵn. |
| P3-05 | P3 | cần kiểm trên bench | ECHO của HC-SR04 là 5 V. Không có bộ chia áp hoặc level shifter trong file repo. `sonar_live.ino` dùng cùng chân và đã chạy trên board, nên chỉ cần xác nhận đấu dây thực. GPIO5 là strapping (chỉ ảnh hưởng timing SDIO slave, không chặn boot). GPIO2 cho FAULT_LED cũng là strapping, có sẵn từ base. |

## Flash
- Manifest này CÓ THỂ flash cho một lần test có giám sát trên bench: gate không tải, người vận hành quan sát và sẵn sàng cắt nguồn servo/ESP32, theo bước trong IMPLEMENT_REPORT.
- KHÔNG dùng không giám sát, KHÔNG dùng cho buổi demo 05/12, cho đến khi sửa P2-01 (và nên sửa P2-03) rồi review lại. Các thay đổi này không được tự sửa trong bản review này.
- Flash cần quyết định riêng của người dùng. Review không có quyền promote hay flash.

## Chưa được chứng minh
Wi-Fi thật, EMQX Cloud thật (TLS, CA, ACL), NTP thật, chuyển động servo và gate thật, lượng hạt thật, hành vi khi rút I2C hoặc mất nguồn chip đang chạy, sonar trên thùng thật. Bằng chứng chỉ là logic host và build. Không có MANUAL_PASS.
