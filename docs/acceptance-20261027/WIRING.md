# Wiring / đấu dây

> **Cập nhật 04/12/2026:** phần kiến trúc, topic MQTT và đấu dây hiện hành nằm ở `docs/KIEN_TRUC_4_TANG_HIEN_TAI.md` (EMQX Cloud, Node-RED Dashboard A2, PCA9685). Nội dung dưới đây là bản cũ, giữ để đối chiếu.


## Wokwi / firmware hiện tại

| Chức năng | ESP32 pin | Ghi chú |
|---|---|---|
| HC-SR04 TRIG | D18 | xung trigger 10 µs |
| HC-SR04 ECHO | D19 | `pulseIn` timeout 30 ms; **thật cần chia áp 5 V→3.3 V** |
| Servo PWM | D23 | 50 Hz, 0°/90°, mở 800 ms |
| Nút FEED | D27 | `INPUT_PULLUP`, debounce 35 ms |
| Nút FAULT | D26 | toggle lỗi cảm biến để diễn tập |
| LED lỗi | D2 | HIGH khi FAULT |
| Nguồn | 5 V adapter + GND chung | servo nên dùng nhánh 5 V riêng, dây 14 AWG |

## Sơ đồ khối

```text
5V adapter ──┬── ESP32 VIN/5V (theo board)
             ├── HC-SR04 VCC (5V; ECHO qua chia áp)
             ├── servo V+ (5V) ── GND chung
             └── GND ── ESP32 GND ── HC-SR04 GND ── servo GND
HC-SR04 TRIG ── D18
HC-SR04 ECHO ── [1k/2k divider] ── D19
Servo signal ── D23
Button FEED ── D27 ── GND
Button FAULT ── D26 ── GND
LED ── D2 ── 330Ω ── GND
```

## Chưa có / chưa kiểm

- Chưa mua/lắp phần cứng; chưa đo sụt áp 5 V khi servo kéo tải.
- Chưa có load cell/HX711 trong firmware hiện tại; không claim gram.
- Chưa có công tắc hành trình/cảm biến cửa; ACK `completed` chỉ là chu kỳ điều khiển.
- Chưa thử kẹt hạt/rò hạt với hạt thật; cần test theo RISK-01/02.
- Wokwi diagram dùng chân mô phỏng; không thay thế kiểm tra mạch thật.

## Nguồn tham chiếu

`firmware/pet_feeder_esp32/diagram.json`, `docs/BOM_CHI_TIET.md`,
`docs/THIET_KE_3_PHAN.md` §3.1, `docs/WEEK1_BASELINE.md` §3.
