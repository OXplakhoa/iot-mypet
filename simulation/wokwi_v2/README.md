# Slice Wokwi V2 — chạy trên trình duyệt (private broker của laptop)

`simulation/wokwi_v2/` là slice làm việc mới — `simulation/wokwi_week2/` giữ nguyên snapshot Tuần 2.
`sketch.ino` ở đây **giống hệt** `firmware/pet_feeder_esp32/src/main.cpp` (kiểm tra bằng `cmp`), và
firmware đã tách phần điều khiển ra các header dùng chung:

| File | Vai trò |
|---|---|
| `sketch.ino` | firmware (giống hệt `firmware/pet_feeder_esp32/src/main.cpp`) |
| `feed_controller.h` | máy trạng thái + kiểm tra lệnh + dedup (không phụ thuộc Arduino) |
| `cmd_parser.h` | parse JSON lệnh (ArduinoJson) + kiểm tra kiểu/range |
| `mqtt_outbox.h` | hàng đợi gửi không chặn (ACK QoS1 không nằm trong cửa sổ mở→đóng servo) |
| `diagram.json` | sơ đồ phần cứng Wokwi |
| `libraries.txt` | thư viện, đã ghim phiên bản |
| `ca_cert.h` | **KHÔNG có trong repo** — phải sinh từ CA đã provision (mục "Chuẩn bị CA" bên dưới) |

## Chuẩn bị CA (bắt buộc, thiếu là sketch không compile)

Firmware `#include "ca_cert.h"`. File đó chứa CA công khai của broker riêng, được sinh cục bộ:

```bash
cd /Users/khoado/Documents/ChatGPT/IoT_MyPet/mosquitto
./scripts/provision.sh fw-header ../firmware/pet_feeder_esp32/src/ca_cert.h
# hoặc ghi ra file tạm rồi dán nội dung vào Wokwi:
./scripts/provision.sh fw-header /tmp/mypet_ca_cert.h
```

CA **công khai** nên có thể chia sẻ; private key và mật khẩu thì không.

`ca_cert.h` **phải được sinh bằng `provision.sh fw-header`** (nội dung PEM thật của broker
riêng) và **phải được dán vào project Wokwi** (tab `FILES`) trước khi sketch compile —
thiếu file này thì sketch không compile. Không dùng file mẫu
`firmware/pet_feeder_esp32/src/ca_cert.h.example` (chỉ là placeholder). File sinh ra là vật
liệu công khai nên có thể dán vào Wokwi, nhưng vẫn không commit vào repo.

## Cách chạy trên Wokwi (trình duyệt)

1. Mở https://wokwi.com/projects/new/esp32
2. Thay toàn bộ `sketch.ino` bằng nội dung `sketch.ino` trong thư mục này.
3. Thêm 3 file header: `feed_controller.h`, `cmd_parser.h`, `mqtt_outbox.h` (tab `FILES` trong
   trình biên tập Wokwi) — chúng phải nằm cùng thư mục với `sketch.ino`.
4. Thêm `ca_cert.h` đã sinh ở bước trên (nội dung file, chỉ gồm khối PEM công khai) —
   bắt buộc, thiếu thì sketch không compile.
5. Tab `diagram.json` → thay bằng `diagram.json` trong thư mục này.
6. `libraries.txt` → dán 3 dòng từ file `libraries.txt` trong thư mục này
   (`ESP32Servo@3.2.1`, `ArduinoMqttClient@0.1.8`, `ArduinoJson@7.4.3`).
7. Nhấn Start. Serial phải hiện (đúng thứ tự):
   - `IoT Pet Feeder - V2 Networked Prototype`  ← banner V2, KHÔNG phải banner Tuần 2
   - `NET wifi connecting ssid=Wokwi-GUEST` → Wi-Fi connected (IP 10.13.x.x)
   - `NET ntp synced`
   - `NET mqtt connected`

## Broker endpoint: KHÔNG dùng broker công cộng

Firmware mặc định trỏ `mypet-mqtt` (tên container Docker trên laptop) — **không phân giải được từ
Wokwi**. Không có `test.mosquitto.org` trong cấu hình này nữa: broker phải là broker riêng có
TLS + đăng nhập + ACL (D-13/D-15).

Hai cách chạy được:

| Cách | Endpoint | Ghi chú |
|---|---|---|
| **TCP tunnel tới broker laptop** (đường đã chọn, D-15) | `mqtts://<host-tunnel>:8883` | Certificate của broker phải có SAN trùng hostname của tunnel → cấp lại server cert khi biết hostname. Tunnel chỉ forward cổng TLS MQTT, không forward dashboard/editor. |
| **Wokwi Private Gateway** | `host.wokwi.internal` | Cần gói trả phí của Wokwi — **không mua trong lượt này**. |

Tham số endpoint được ghép lúc build (không ghi mật khẩu vào repo):

```bash
pio run -e esp32dev \
  -D MQTT_HOST_OVERRIDE='"<hostname-tunnel>"' \
  -D MQTT_USER_OVERRIDE='"feeder01"' \
  -D MQTT_PASS_OVERRIDE='"<mật khẩu>"'
```

## Kiểm chứng từ laptop (broker riêng, TLS)

```bash
cd /Users/khoado/Documents/ChatGPT/IoT_MyPet/mosquitto
./scripts/broker.sh up
# dùng tài khoản quan sát (observer) của broker RIÊNG, không phải broker công cộng:
mosquitto_sub -h 127.0.0.1 -p 8883 --cafile private/certs/ca.crt \
  -u observer -P '<mật khẩu>' -t 'iotmypet27/feeder01/#' -V mqttv5
```

Kỳ vọng sau khi Wokwi báo `NET mqtt connected`: `.../status` (retained, JSON
`{"state":"online","uptimeS":..,"msgSeq":..}`), `.../telemetry` mỗi 5 s, `.../event` khi đổi mức
hoặc bấm nút, `.../ack` khi có lệnh.

## Trạng thái bằng chứng

* Biên dịch phần cứng thật (ESP32) trong Wokwi: **Not run** — cần token Wokwi + tunnel công khai.
* Chạy E2E thật (Wokwi → broker laptop → Node-RED): **Not run** — nằm sau gate Review độc lập.
* Phần đã kiểm chứng ở tầng logic: `evidence/W07/test-firmware.cpp` (chạy trên máy chủ, dùng đúng
  mã firmware + stub) — xem `FINDING_CLOSURE.md`.
