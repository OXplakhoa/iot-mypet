# Kiến trúc 4 tầng — IoT MyPet #27

```mermaid
flowchart TB
  subgraph L1["1. Physical / Perception"]
    HC["HC-SR04<br/>mức hạt ước tính"]
    BTN["Nút FEED / FAULT"]
    SERVO["Servo cửa xả"]
    LED["LED lỗi"]
    ESP["ESP32 DevKit<br/>state machine + parser"]
  end
  subgraph L2["2. Network / Connectivity"]
    WIFI["Wi-Fi Wokwi-GUEST / nhà"]
    TLS["MQTT over TLS 8883<br/>client auth feeder01"]
    TUN["TCP tunnel khi demo<br/>chỉ 8883"]
  end
  subgraph L3["3. Middleware"]
    BRK["Mosquitto 2.1.2<br/>TLS + password + ACL"]
    NR["Node-RED 5.0.8<br/>scheduler 07:00/18:00<br/>guard + ACK + timeout"]
    DB["SQLite history<br/>commands + cycles"]
  end
  subgraph L4["4. Application"]
    UI["Dashboard 3.6.6<br/>mức hạt, trạng thái, nút feed<br/>ACK, lịch sử"]
    OPS["Người vận hành<br/>xem, bấm, kiểm tra"]
  end
  HC --> ESP
  BTN --> ESP
  ESP --> SERVO
  ESP --> LED
  ESP <--> WIFI <--> TLS <--> TUN <--> BRK
  BRK <--> NR
  NR --> DB
  NR --> UI --> OPS
  OPS -->|"click Cho ăn ngay"| NR
```

## Luồng bắt buộc

- **Uplink:** HC-SR04 → ESP32 → `telemetry`/`event`/`status` (QoS 1, status retained) → broker →
  Node-RED → dashboard/history.
- **Downlink:** dashboard click → Node-RED `fn-build-cmd` (guard online/fresh/idle) → `out-cmd`
  QoS 1, **retain false** → firmware `cmd` → accepted/completed ACK → Node-RED → SQLite → UI.

## Ranh giới

| Ranh giới | Kiểm soát |
|---|---|
| Internet ↔ broker | TLS 8883, username/password, ACL; tunnel chỉ forward 8883, không 1880 |
| Thiết bị | account `feeder01` chỉ ghi 4 topic uplink, chỉ đọc `cmd`; không thể ra lệnh |
| Node-RED | account `nodered` chỉ đọc uplink, ghi `cmd`; không ghi `debug` |
| Dashboard | hiện loopback; chưa mở LAN/phone; chưa có auth front trong phạm vi demo |
| Lịch sử | SQLite local `/data/mypet/history.sqlite`; gram NULL nếu không có HX711 |

## Bằng chứng tương ứng

| Tầng | Bằng chứng | Giới hạn |
|---|---|---|
| 1 | Wokwi testbed E2E, serial log | mô phỏng, không cơ khí thật |
| 2 | broker TLS testbed + production Wokwi row; CLI; observer log | production dùng simulated device; không hardware |
| 3 | Node-RED production 132 node, flow 3012a90f; SQLite **2 commands/2 cycles**: completed `mvq8kebbsuvpi6`, rejected/expired `mvq8hfzp9nc8rt` | simulated device; temporary clock shim was used and removed |
| 4 | ảnh production live `portA-production-live-20261027.jpg`; Hôm nay 1 cữ — | không hardware/grams |
