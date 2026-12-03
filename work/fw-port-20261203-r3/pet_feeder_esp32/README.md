# IoT Pet Feeder — Wokwi local (bản V2, nối broker riêng)

Đây là project code chính để build và kiểm thử bằng Pi harness, PlatformIO và Wokwi CLI.
Bản hiện tại là **V2 (networked)**: đã có Wi-Fi + NTP + MQTT/TLS tới broker riêng của
laptop. `simulation/wokwi_week2` được giữ nguyên làm mốc đối chiếu Tuần 2; slice chạy
trên trình duyệt là `simulation/wokwi_v2` (`sketch.ino` giống hệt `src/main.cpp`).

## Cấu trúc

- `src/main.cpp`: firmware ESP32 (banner V2, Wi-Fi, NTP, MQTT/TLS, outbox không chặn).
- `src/ca_cert.h`: **file SINH RA cục bộ** — CA công khai của broker riêng nhúng vào
  firmware. Bắt buộc để build, không có trong repo, bị git-ignore, tuyệt đối không commit.
- `src/feed_controller.h`, `src/cmd_parser.h`, `src/mqtt_outbox.h`: logic dùng chung
  (máy trạng thái, parse lệnh, hàng đợi gửi) — dùng để build và chạy regression trên máy.
- `diagram.json`: ESP32, HC-SR04, servo, nút FEED và nút FAULT.
- `platformio.ini`: cấu hình build Arduino cho ESP32 DevKit V1 (platform + 3 thư viện đã
  ghim phiên bản).
- `wokwi.toml`: đường dẫn firmware và ELF để Wokwi chạy.

## Công cụ cần có

1. PlatformIO Core — gọi bằng module Python (`python3 -m platformio`), không cần cài `pio`
   vào PATH: `python3 -m platformio run -d firmware/pet_feeder_esp32 -e esp32dev`.
2. Wokwi CLI (`wokwi-cli`) + token từ Wokwi CI Dashboard, lưu trong biến môi trường
   `WOKWI_CLI_TOKEN`.
3. Broker riêng đã provision (`mosquitto/scripts/provision.sh`) để sinh `src/ca_cert.h`.

Không ghi token Wokwi, Wi-Fi, mật khẩu MQTT hay CA private key vào source code, file log,
PowerPoint hay Git.

## Bước 0 — sinh `ca_cert.h` (bắt buộc, thiếu là build lỗi)

Firmware `#include "ca_cert.h"`. File đó chứa CA **công khai** của broker riêng, được sinh
cục bộ:

```bash
cd mosquitto
./scripts/provision.sh fw-header ../firmware/pet_feeder_esp32/src/ca_cert.h
# không truyền OUT thì ghi mặc định vào firmware/pet_feeder_esp32/src/ca_cert.h
```

`src/ca_cert.h` bị `.gitignore` (cả ở thư mục gốc và `firmware/pet_feeder_esp32/.gitignore`)
— **không commit, không snapshot, không log**. CA công khai thì chia sẻ được; private key
(`mosquitto/private/ca.key`) và key của broker thì không.

## Chu trình làm việc

Build (từ thư mục gốc của repo):

```bash
python3 -m platformio run -d firmware/pet_feeder_esp32 -e esp32dev
```

Chạy mô phỏng (từ thư mục project Wokwi, nơi có `wokwi.toml`):

```bash
cd firmware/pet_feeder_esp32
wokwi-cli lint                                                   # kiểm tra nối chân theo diagram.json
wokwi-cli . --timeout 10000 --expect-text "IoT Pet Feeder - V2 Networked Prototype"
```

Để nhập `x` hoặc `h` qua Serial:

```bash
wokwi-cli . --interactive --timeout 0
```

Wokwi CLI mặc định dùng máy chủ mô phỏng của Wokwi. Project, quá trình build, lệnh chạy và
log nằm trên máy; firmware được gửi tạm thời tới dịch vụ mô phỏng. Đây chưa phải mô phỏng
hoàn toàn ngoại tuyến.

## Kết nối MQTT — broker RIÊNG, TLS + đăng nhập theo tài khoản

Không còn `test.mosquitto.org` trong cấu hình này. Firmware mặc định trỏ `mypet-mqtt:8883`
(TLS, CA riêng trong `ca_cert.h`, tài khoản riêng). Endpoint và credential được ghép lúc
build bằng build flag — không ghi mật khẩu vào repo:

```bash
python3 -m platformio run -d firmware/pet_feeder_esp32 -e esp32dev \
  -D MQTT_HOST_OVERRIDE='"<hostname>"' \
  -D MQTT_USER_OVERRIDE='"feeder01"' \
  -D MQTT_PASS_OVERRIDE='"<mật khẩu>"'
```

Tài khoản `feeder01` là tài khoản thiết bị của broker riêng (ACL: chỉ publish
telemetry/event/ack/status dưới `iotmypet27/feeder01/`, chỉ subscribe `.../cmd`; không
được phát lệnh). Tên `mypet-mqtt` không phân giải được từ Wokwi trên cloud — cần tunnel
TCP tới broker laptop hoặc Wokwi Private Gateway; xem `simulation/wokwi_v2/README.md`.

## Serial output kỳ vọng (đúng thứ tự)

```
IoT Pet Feeder - V2 Networked Prototype
NET wifi connecting ssid=...
NET ntp synced
NET mqtt connected
```

Sau banner là dòng `HELP ...`. Nếu chỉ thấy banner rồi im lặng thì Wi-Fi/NTP/MQTT chưa
lên: đọc `NET mqtt connect failed error=...` (thường là sai hostname trong SAN của
certificate broker, hoặc đồng hồ chưa đồng bộ nên lỗi chứng thư).

## Tiêu chí trước khi coi là xong

- `src/ca_cert.h` đã sinh cục bộ (không commit) và build không lỗi.
- Serial in banner V2 rồi tới `NET wifi connecting ...` → `NET ntp synced` →
  `NET mqtt connected`.
- Lệnh `h` và `x` có phản hồi.
- Telemetry xuất hiện trên broker riêng (kiểm bằng `mosquitto_sub` với tài khoản
  `observer`).
- Chạy và ghi bằng chứng thật cho từng ca; ca nào chưa chạy thì ghi rõ "Not run", không
  suy ra kết quả từ log hay từ log của Tuần 2.

## Telemetry chẩn đoán (r3)

Telemetry (`.../telemetry`) có thêm 4 khóa nối sau `uptimeS`: `rssi` (dBm, int, chỉ khi Wi-Fi đang
kết nối), `heapFree` (byte, `ESP.getFreeHeap()`), `chipTempC` (1 chữ số thập phân, từ
`temperatureRead()`) và `fw` (chuỗi phiên bản, hiện `r3-20261203`). `chipTempC` là cảm biến nội của
ESP32 cổ điển, không hiệu chuẩn: **ước lượng, không phải nhiệt độ môi trường**. Các giá trị này chỉ
được đọc khi cổng đóng (quy tắc F1); khóa và nhịp gửi cũ không đổi. Payload ~173 byte (r2: ~108 byte),
dưới giới hạn 256 byte của outbox.
