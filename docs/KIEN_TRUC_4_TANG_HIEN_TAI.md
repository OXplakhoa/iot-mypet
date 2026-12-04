# IoT MyPet #27 — Kiến trúc 4 tầng, topic MQTT và đấu dây (bản hiện hành 04/12/2026)

Tài liệu này thay phần kiến trúc trong `docs/DOI_CHIEU_YEU_CAU_GIANG_VIEN.md` và `docs/WEEK1_BASELINE.md`
(các bản đó còn ghi HiveMQ Cloud, FlowFuse Dashboard, broker nội bộ — đã cũ). Mọi số liệu dưới đây đọc từ
firmware r3 (`work/fw-port-20261203-r3/pet_feeder_esp32/src/main.cpp`) và flow production
(`work/ui-a2-20261203/flows-a2.json`, sha `858147db…`, promote 04/12 15:44).

Ảnh dùng cho báo cáo Word: `evidence/dashboard-a2-20261204/anh-giao-dien/08-kien-truc-4-tang.png`.

## 1. Sơ đồ 4 tầng (luồng hai chiều)

```mermaid
flowchart LR
  subgraph S["1 · Sensing / Actuation — ESP32 DevKit (firmware r3)"]
    US["HC-SR04<br/>đo khoảng cách → % hạt"]
    SV["Servo MG90S qua PCA9685<br/>mở cửa 90° trong 0,8 s"]
    FW["Firmware r3<br/>chặn ≤ 5 %, chống trùng lệnh,<br/>hết hạn lệnh, LWT"]
  end
  subgraph N["2 · Network"]
    WIFI["Wi-Fi 2,4 GHz"]
    MQ["EMQX Cloud<br/>MQTT over TLS 8883"]
  end
  subgraph M["3 · Middleware — Node-RED 5 (Docker)"]
    SCH["Lịch do chủ đặt (1–8 cữ)"]
    RULE["Luật: online, dữ liệu mới,<br/>không bận, mức > 5 %"]
    ACK["Đối chiếu ACK<br/>timeout = TTL 30 s + 15 s"]
    DB["MongoDB Atlas<br/>ghi lịch sử, ghi trước khi gửi lệnh"]
  end
  subgraph A["4 · Application"]
    UI["Dashboard A2<br/>trang chủ + trang Kỹ thuật"]
    TG["Telegram bot<br/>/feed /status + cảnh báo"]
  end
  US --> FW
  FW --> SV
  FW -- "telemetry / event / status / ack (uplink)" --> WIFI --> MQ --> M
  M -- "cmd feed (downlink)" --> MQ
  MQ -- "cmd" --> WIFI --> FW
  SCH --> RULE --> DB
  RULE --> ACK
  M <--> UI
  M <--> TG
```

**Chiều lên (uplink):** HC-SR04 → ESP32 tính `levelPct` → MQTT `telemetry` mỗi 5 s → EMQX → Node-RED → dashboard,
Atlas, cảnh báo Telegram khi mức < 20 %.

**Chiều xuống (downlink):** người dùng bấm "Cho ăn" trên dashboard, gõ `/feed` trên Telegram, hoặc tới giờ một cữ trong lịch do chủ đặt (mặc định 07:00/18:00)
→ Node-RED kiểm luật → ghi lệnh vào Atlas trước → publish `cmd` → ESP32 kiểm lại (hết hạn, trùng, mức ≤ 5 %) → mở servo
0,8 s → `ack` `completed` → Node-RED cập nhật dashboard, lịch sử và gửi Telegram.

## 2. Bảng topic MQTT

Tiền tố chung `iotmypet27/feeder01/`. EMQX phân quyền theo user: user thiết bị chỉ publish 4 topic lên và subscribe
`cmd`; user Node-RED làm ngược lại.

| Topic | Chiều | Ai publish → ai subscribe | QoS / retain | Tần suất | Payload mẫu |
|---|---|---|---|---|---|
| `telemetry` | lên | ESP32 → Node-RED | 1 / retain | 5 s (không gửi khi đang mở cửa) | `{"distanceCm":12.4,"levelPct":63.0,"sensorValid":true,"lowFood":false,"state":"IDLE","msgSeq":812,"uptimeS":4051,"rssi":-54,"heapFree":201344,"chipTempC":52.6,"fw":"r3-20261203"}` |
| `status` | lên | ESP32 → Node-RED | 1 / retain | 30 s + khi kết nối; LWT khi mất kết nối | `{"state":"online","uptimeS":4051,"msgSeq":813}` — LWT: `{"state":"offline"}` |
| `event` | lên | ESP32 → Node-RED | 1 / không | khi có sự kiện | `{"event":"low_food_enter","levelPct":18.5,"msgSeq":820}` |
| `ack` | lên | ESP32 → Node-RED | 1 / không | mỗi lệnh: `accepted` rồi `completed` hoặc `rejected` | `{"requestId":"mx8i9vleg7kb4r","status":"completed","reason":"ok","state":"IDLE","levelPct":61.0,"timeSync":true,"msgSeq":830}` |
| `cmd` | xuống | Node-RED → ESP32 | 1 / **không bao giờ retain** | khi có lệnh | `{"requestId":"mx8i9vleg7kb4r","action":"feed","source":"manual","issuedAt":1764835200000,"ttlMs":30000}` |

Sự kiện `event`: `low_food_enter` (mức < 20 %), `low_food_recovered` (mức > 25 %), `sensor_fault`, `feed_completed`
(kèm `requestId`) và `online` khi vừa kết nối. Lý do `rejected` từ firmware: `expired`, `duplicate`, `no_time_sync`, `device_not_idle`, `sensor_invalid`,
`food_level_at_or_below_5_percent`, `malformed`, `servo_write_failed`.

## 3. Luật tự động ở tầng middleware

| Luật | Điều kiện | Kết quả |
|---|---|---|
| Lịch cho ăn | chủ tự đặt 1–8 cữ (cách ≥ 30 phút) trên dashboard hoặc Telegram `/lich`; lưu `/data/mypet-schedule.json`; tick 15 s, mỗi cữ chạy đúng 1 lần/ngày, không chạy bù; mặc định 07:00 và 18:00 giờ VN | tạo lệnh `source:"schedule"` |
| Chặn lệnh (Node-RED) | còn lệnh chưa có ACK; lệnh trước chưa rõ kết quả; status cũ hơn 45 s hoặc offline; telemetry cũ hơn 15 s; cảm biến lỗi; đang FEEDING; mức ≤ 5 % | không gửi, báo lý do lên dashboard và Telegram |
| Ghi trước khi gửi | mọi lệnh hợp lệ | node "Persist before MQTT" ghi lệnh vào Atlas rồi mới publish `cmd` |
| Chặn lệnh (firmware, lớp 2) | lệnh quá 30 s, trùng `requestId`, chưa đồng bộ giờ, mức ≤ 5 %, lệnh retain | `ack rejected` kèm lý do, servo không chạy |
| Timeout ACK | không có ACK kết thúc sau TTL 30 s + 15 s | đánh dấu "chưa rõ kết quả", **không tự gửi lại** |
| Cảnh báo hết hạt | `low_food_enter` | Telegram (có chống gửi trùng) + thông báo trên dashboard (tối đa 1 lần/60 s mỗi loại) |
| Mất kết nối | LWT `offline` hoặc status quá 45 s | dashboard "Mất kết nối", khoá nút cho ăn |

## 4. Đấu dây

### 4.1 Mạch thật (đã kiểm trên board 29/11–04/12)

| Linh kiện | Chân | Nối tới | Trạng thái |
|---|---|---|---|
| HC-SR04 TRIG | TRIG | ESP32 GPIO27 | đã quét chân, 75/75 mẫu hợp lệ (29/11) |
| HC-SR04 ECHO | ECHO | ESP32 GPIO5 (nối thẳng) | chạy được; **chưa có cầu chia 5 V → 3,3 V, chưa đo điện áp** |
| HC-SR04 VCC/GND | VCC, GND | 5 V và GND từ module nguồn HW-131 | theo ảnh, chưa đo |
| PCA9685 | SDA / SCL | ESP32 GPIO21 / GPIO22, địa chỉ I2C 0x40 | đã thấy trả lời ở 0x40 |
| Servo MG90S | tín hiệu | PCA9685 kênh 0, 50 Hz, 500–2500 µs | đã quay và đóng có người xem (29/11, 04/12) |
| Nguồn servo | V+ PCA9685 | 5 V từ HW-131 (adapter 9 V 3 A) | **cách cấp V+ chưa xác nhận bằng đo** |
| Nút FEED / FAULT, LED | GPIO25 / GPIO26 / GPIO2 | — | có trong firmware, **mạch thật chưa gắn** |

```text
Adapter 9 V 3 A ── HW-131 (ổn áp 5 V / 3,3 V) ──┬── 5 V ── HC-SR04 VCC
                                                ├── 5 V ── PCA9685 V+ (nguồn servo) ── Servo MG90S (kênh 0)
                                                └── GND chung ── ESP32 GND ── HC-SR04 GND ── PCA9685 GND
ESP32 (USB-C) GPIO27 ── HC-SR04 TRIG
ESP32 GPIO5  ── HC-SR04 ECHO            (nên thêm cầu chia 1 kΩ / 2 kΩ)
ESP32 GPIO21 ── PCA9685 SDA   ESP32 GPIO22 ── PCA9685 SCL   ESP32 3V3 ── PCA9685 VCC (logic, theo cách nối thông thường — chưa đo)
```

### 4.2 Mạch mô phỏng Wokwi

Wokwi không có linh kiện PCA9685, nên bản mô phỏng nối servo thẳng vào GPIO23. Các chân còn lại giống mạch thật:
HC-SR04 TRIG 27 / ECHO 5, nút FEED 25, nút FAULT 26, LED lỗi 2. Chi tiết và cách chạy: `simulation/wokwi_v3_emqx/README.md`.

## 5. Những điểm cần nói rõ khi bảo vệ

- **"Xả định lượng" là định lượng theo thời gian**: cửa mở 90° trong 0,8 s mỗi cữ. Hệ thống chưa có loadcell/HX711 nên
  **không đo được số gam**; ACK `completed` chỉ chứng minh servo đã chạy hết chu kỳ, không chứng minh lượng hạt rơi.
- **Chưa có điều khiển bằng giọng nói.** Lệnh từ xa đi qua Telegram (`/feed`) và dashboard, đúng mục "Telegram Bot /
  tương đương" trong đề.
- **Chưa có cảm biến nhiệt độ môi trường** (đề ghi là tuỳ chọn). `chipTempC` là nhiệt độ bên trong chip ESP32, chưa hiệu
  chuẩn, chỉ dùng để theo dõi xu hướng.
- **Chưa có cơ khí thùng hạt và cửa xả hoàn chỉnh**; servo đã quay thật nhưng chưa thử với hạt thật.
- **Dashboard và Node-RED chạy trên laptop** (Docker, `http://127.0.0.1:1880/ui/`); broker EMQX và cơ sở dữ liệu Atlas
  nằm trên cloud.
- Tab `flow_01` trong Node-RED là flow mẫu đọc nhiệt độ/độ ẩm từ topic thử nghiệm, **không thuộc** hệ thống MyPet.
