# IMPLEMENT_FW_PORT — báo cáo (02/12/2026)

Thư mục: `work/fw-port-20261202/` (`pet_feeder_esp32/` = bản sao đầy đủ firmware đã port; `tests/` = test host).
Không đụng `firmware/`, `simulation/wokwi_week2/`, `work/` khác. Không flash, không serial, không mạng.

## Khác biệt so với `firmware/pet_feeder_esp32/`
- `src/main.cpp`: áp `f1-feeding-loop.patch` rồi `emqx-serverless.patch` (cả hai áp sạch bằng `patch -p3 -F0`,
  **không có xung đột**), sau đó thêm các thay đổi port bên dưới.
- `src/pca9685_servo.h` (mới): servo qua PCA9685 chỉ dùng `Wire`, port từ `servo_once.ino`
  (sleep, prescale 121, wake, MODE2 totem-pole; xung 500-2500 us; 0° = 102 count, 90° = 307 count).
  `begin()` chỉ cấu hình chip và đặt kênh 0 full-off (không phát xung); `write()` giữ góc, không bao giờ thả servo.
- `main.cpp` port: TRIG=27, ECHO=5, SDA 21/SCL 22, `BUTTON_PIN=25`, `FAULT_BUTTON_PIN=26`, `FAULT_LED_PIN=2` giữ nguyên;
  bỏ ESP32Servo. Khi boot: `Wire.begin` → `begin()` → ghi góc đóng (0°) đúng một lần. Sau mỗi chu kỳ vẫn giữ góc đóng.
- PCA9685 không ACK: `setup()` gọi `controller.setSensorSample(false)` ngay nên state = FAULT trước khi có thể xả;
  `updateSensor()` dùng `valid = sonarOk && pcaOk`, nên telemetry/status báo `state=FAULT`, `sensorValid=false`
  và serial in `EVENT sensor_fault reason=pca9685_no_ack`; event `sensor_fault` đi qua outbox như lỗi cảm biến.
  Mỗi 500 ms thử lại `begin()`; nếu chip xuất hiện thì ghi góc đóng và về IDLE. Ghi I2C lỗi giữa chu kỳ cũng chuyển FAULT.
  Schema MQTT không đổi (không thêm trường mới); lý do lỗi chỉ có ở log serial.
- Sonar giữ timing cũ (trigger 2/10 us, timeout 30 ms); không echo = invalid, không bao giờ thành "empty".
- `platformio.ini`: bỏ lib_dep ESP32Servo (và dòng chú thích). `src/secrets.h.example` thêm vào; `secrets.h`, `ca_cert.h` không có trong thư mục.
- `feed_controller.h`, `cmd_parser.h`, `mqtt_outbox.h`, `net_retry.h` không đổi.

## Build (bản sao scratch với secrets/CA giả, ngoài work dir)
`pio run` SUCCESS: RAM 15.3% (50 288 / 327 680 B), Flash 71.0% (930 805 / 1 310 720 B).
Có cảnh báo `inline variables ... -std=c++17` từ `feed_controller.h` (sẵn có ở bản gốc, không phải lỗi).

## Test host (`python3 tests/run-fw-port-tests.py`)
Tổng 83 PASS, 0 FAIL: w07 controller 43; loop (poll 6, puback 6, absent 6, subscribe 5, burst 7, rejected 2) = 32;
mới `pca9685.test.cpp`: math 4 (0°=102, 90°=307, 180°=512, kẹp góc), boot 8 (đúng 1 xung góc 0, prescale 121,
giữ góc đóng sau chu kỳ, không release), missing 7 (FAULT, không xung, feed bị reject, hồi phục khi chip xuất hiện).
`tests/firmware-arduino-stub.h` đã thay lớp Servo bằng stub Wire/PCA9685; assertion cũ giữ nguyên.

## Chưa được chứng minh
Wi-Fi thật, EMQX Cloud thật (TLS/CA/ACL), NTP thật, một lần xả thật trên servo/cửa, gram hạt, hành vi PCA9685 rút dây khi
đang chạy, sonar ở thùng thật. Test host chỉ chứng minh logic điều khiển, không phải cơ khí. Pin ECHO=5 là chân strapping
của ESP32 (an toàn khi dùng làm input sau boot, đã đo ở sonar_live).

## Control flash như sau (Control sở hữu board)
1. `cp -R work/fw-port-20261202/pet_feeder_esp32 /tmp/<dir>` (hoặc build ngay trong work dir; `secrets.h` bị gitignore).
2. Tạo `src/secrets.h` từ `secrets.h.example` (Wi-Fi, host EMQX, user/pass thật) và `src/ca_cert.h` (dùng `MQTT_CA_CERT`,
   theo `ca_cert.h.example`). Không commit.
3. Thư viện offline: `mkdir -p .pio/libdeps && cp -R firmware/pet_feeder_esp32/.pio/libdeps/esp32dev .pio/libdeps/ && rm -rf .pio/libdeps/esp32dev/ESP32Servo`.
4. `pio run` rồi `pio run -t upload --upload-port /dev/cu.usbserial-0001`, `pio device monitor -b 115200`.
5. Kỳ vọng: gate về 0° đúng một lần lúc boot, không rung; serial không có `pca9685_no_ack`. Thử rút dây I2C: state FAULT.
