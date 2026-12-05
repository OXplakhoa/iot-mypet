# IoT MyPet #27 — Máy cho thú cưng ăn điều khiển từ xa

Đồ án IoT 10 tuần. Máy cho ăn dùng ESP32 đo mức hạt bằng HC-SR04, mở cửa bằng servo. Máy nói chuyện với Node-RED qua
MQTT trên EMQX Cloud, có dashboard web và Telegram bot. Hệ thống đã chạy trên ESP32 thật và trên mô phỏng Wokwi
(bảo vệ 05/12/2026).

```mermaid
flowchart LR
  ESP["ESP32 + HC-SR04 + servo<br/>(firmware r3)"] -- "telemetry · status · event · ack" --> EMQX["EMQX Cloud<br/>MQTT/TLS 8883"]
  EMQX --> NR["Node-RED<br/>lịch · guard · ACK"]
  NR -- "cmd" --> EMQX -- "cmd" --> ESP
  NR <--> DB["MongoDB Atlas<br/>lịch sử"]
  NR <--> UI["Dashboard web"]
  NR <--> TG["Telegram bot"]
```

## Cấu trúc thư mục

| Thư mục | Nội dung |
|---|---|
| [`firmware/pet_feeder_esp32/`](firmware/pet_feeder_esp32/) | Firmware ESP32 (PlatformIO), bản r3 đang chạy trên máy thật |
| [`firmware/tests/`](firmware/tests/) | Test firmware chạy trên máy tính (g++): controller, vòng lặp, PCA9685 |
| [`firmware/tools/`](firmware/tools/) | Sketch chẩn đoán phần cứng: `sonar_live`, `servo_once`, `pin_check` |
| [`nodered/dashboard/`](nodered/dashboard/) | Flow Node-RED production (`flows-a2.json`), mã nguồn dashboard, lịch cho ăn, script build và 112 test |
| [`nodered/mongo-history/`](nodered/mongo-history/) | Node Node-RED tự viết: ghi lệnh vào MongoDB trước khi gửi MQTT, lưu và đọc lịch sử |
| [`simulation/`](simulation/) | Wokwi: `wokwi_v3_emqx` (bản hiện hành, nối EMQX thật), `wokwi_v2`, `wokwi_week2` (giữ làm mốc Tuần 2), và mock ESP32 bằng Python |
| [`docs/`](docs/) | Kiến trúc, thiết kế, BOM, kịch bản demo, gói ôn tập bảo vệ; `docs/reports/` là báo cáo từng phần |
| [`evidence/`](evidence/) | Bằng chứng kiểm thử theo tuần: log, ảnh giao diện, kết quả bench |
| [`.agent/tasks/`](.agent/tasks/) | Task packet, trạng thái và review của các phần gần nhất |

## Đọc gì trước

| Muốn biết | Mở |
|---|---|
| Kiến trúc 4 tầng, topic MQTT, đấu dây | [`docs/KIEN_TRUC_4_TANG_HIEN_TAI.md`](docs/KIEN_TRUC_4_TANG_HIEN_TAI.md) |
| Cách chạy demo (máy thật và Wokwi) | [`docs/CHAY_DEMO_05-12.md`](docs/CHAY_DEMO_05-12.md) |
| Giải thích MQTT, QoS, ACK, LWT, từng field gói tin | [`docs/GOI_ON_TAP_BAO_VE.md`](docs/GOI_ON_TAP_BAO_VE.md) |
| Quyết định, mốc và giới hạn bằng chứng | [`SOURCE_OF_TRUTH.md`](SOURCE_OF_TRUTH.md) |

## MQTT

Gốc topic là `iotmypet27/feeder01/`. QoS 1 cho mọi topic, TLS cổng 8883, mỗi bên một tài khoản, ACL giới hạn topic.

| Topic | Chiều | Retain | Nội dung |
|---|---|---|---|
| `telemetry` | ESP32 → | có | Khoảng cách, % hạt, trạng thái, mỗi 5 s |
| `status` | ESP32 → | có | `online` mỗi 30 s; `offline` do broker phát (LWT) |
| `event` | ESP32 → | không | `low_food`, `sensor_fault`, `feed_completed`… |
| `ack` | ESP32 → | không | `accepted` → `completed` / `rejected` + lý do, theo `requestId` |
| `cmd` | → ESP32 | **không bao giờ** | Lệnh cho ăn có `requestId` và hạn 30 s |

## Chạy và kiểm thử

Firmware (cần `src/secrets.h` và `src/ca_cert.h` tạo từ file `.example`; hai file này không đưa lên Git):

```bash
pio run -d firmware/pet_feeder_esp32 -t upload
```

```bash
python3 firmware/tests/run-fw-port-tests.py
```

Node-RED dashboard và node MongoDB:

```bash
cd nodered/dashboard && npm install && npm run build && npm test
```

```bash
cd nodered/mongo-history && npm install && npm test
```

Mô phỏng: xem [`simulation/wokwi_v3_emqx/README.md`](simulation/wokwi_v3_emqx/README.md).
Chỉ chạy **một** trong hai, máy thật hoặc Wokwi, vì cả hai cùng đóng vai `feeder01`.

## Giới hạn đã biết

- Định lượng bằng thời gian mở cửa (0,8 s), **chưa đo gam**. Hướng tiếp theo là gắn cân loadcell.
- Node-RED chạy trên laptop, nên laptop tắt thì lịch dừng.
- Dây HC-SR04 dạng jumper dễ lỏng khi máy rung, cần hàn lại.
- `ack completed` chỉ chứng minh firmware đã phát xung mở cửa, không chứng minh hạt đã rơi.

## Bảo mật

Không commit mật khẩu Wi-Fi, tài khoản EMQX, chuỗi kết nối MongoDB hay token Telegram. Các file `secrets.h`, `.env` và
`flows_cred*.json` đã nằm trong `.gitignore`. Cấu hình mẫu nằm ở `secrets.h.example` và `ENV.example`.

Lịch sử phát triển trước khi dọn repo (các vòng `work/<ngày>`, broker Mosquitto cũ, prototype giao diện) vẫn còn
trong lịch sử Git, trước commit dọn dẹp ngày 05/12/2026.
