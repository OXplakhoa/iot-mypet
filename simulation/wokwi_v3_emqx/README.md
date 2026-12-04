# Mô phỏng Wokwi V3 — firmware r3 chạy trên EMQX Cloud (đóng vai feeder01)

Mô phỏng ESP32 trên wokwi.com, kết nối **EMQX Cloud thật** (TLS 8883) bằng cùng user với ESP32 thật,
nên Node-RED, dashboard `http://127.0.0.1:1880/ui/` và Telegram thấy nó như một thiết bị `feeder01`.
Giao thức giống hệt firmware r3 (topic `iotmypet27/feeder01/*`, payload, QoS/retain, LWT, bỏ qua cmd retained,
dedup, chặn cho ăn khi mức <= 5 %, ngưỡng thấp 20/25 %, mở 800 ms, telemetry 5 s, status 30 s).
**Một điểm nới riêng cho mô phỏng — kiểm tra hạn lệnh (TTL):** Wokwi chạy chậm hơn giờ thật (đo được ~55 %), nên
đồng hồ máy ảo trễ dần sau NTP và mọi lệnh trông như "đến từ tương lai" → bị từ chối `expired`. Bản mô phỏng coi lệnh đi
trước đồng hồ ảo (tối đa 10 phút) là vừa gửi và in `SIM clock behind wall clock by N s`. Hệ quả: trong mô phỏng, hạn 30 s
không loại được lệnh trễ ít hơn độ trễ đồng hồ. Máy thật (firmware r3) giữ nguyên kiểm tra hạn đầy đủ. Máy ảo đồng bộ lại giờ NTP mỗi 15 s (giờ mô phỏng) để độ trễ
nhỏ. Nếu lệnh lại bị `expired` (độ trễ > 10 phút, thường khi mô phỏng chạy rất chậm) thì bấm Stop rồi Start mô phỏng.
Khác biệt: `fw` báo `r3-20261203-wokwi`, client id `feeder01-wokwi-xxxx`, servo điều khiển trực tiếp ở GPIO23
(Wokwi không có PCA9685; board thật dùng PCA9685 kênh 0, I2C 0x40, SDA21/SCL22).

## Cảnh báo trước khi làm
1. **Rút ESP32 thật khỏi USB/nguồn** trước khi chạy mô phỏng (cùng user EMQX; không để hai thiết bị cùng đóng vai feeder01).
2. **Không chia sẻ link dự án Wokwi khi tab `secrets.h` còn mật khẩu.** Xoá tab `secrets.h` (hoặc đổi mật khẩu) trước khi gửi link.
3. Lệnh cho ăn từ dashboard/Telegram chỉ làm servo **mô phỏng** quay, không có thức ăn thật rơi.
4. Đừng dán host/user/mật khẩu vào chat, ảnh chụp hay file được commit.

## Các bước trên wokwi.com
1. Vào https://wokwi.com → New Project → **ESP32** → Arduino (ESP32 DevKit V1).
2. Tab `sketch.ino`: xoá nội dung mẫu, dán toàn bộ `sketch.ino` trong thư mục này.
3. Bấm mũi tên cạnh "sketch.ino" → New file, tạo lần lượt các tab và dán nội dung tương ứng:
   `cmd_parser.h`, `feed_controller.h`, `mqtt_outbox.h`, `net_retry.h`, `pca9685_servo.h`, `ca_cert.h`
   (đúng tên file).
4. Tạo tab **`secrets.h`**, dán nội dung `secrets.h.example` rồi sửa 3 giá trị `MYPET_MQTT_HOST`,
   `MYPET_MQTT_USER`, `MYPET_MQTT_PASSWORD` thành giá trị của bạn (user giống ESP32 thật).
5. Tab `libraries.txt`: dán nội dung `libraries.txt` (ESP32Servo, ArduinoMqttClient, ArduinoJson).
6. Tab `diagram.json`: dán nội dung `diagram.json` (đúng pin: TRIG 27, ECHO 5, servo 23, FEED 25, FAULT 26, LED 2).
7. Bấm **Start** (nút xanh).

## Serial cần thấy (theo thứ tự)
- `IoT Pet Feeder - V2 Networked Prototype (Wokwi simulation, fw r3-20261203-wokwi)` và `MQTT client id feeder01-wokwi-xxxx`
- `NET wifi connecting ssid=Wokwi-GUEST`, rồi `NET ntp synced`
- `NET mqtt connecting host=...` rồi `NET mqtt connected`
- Cứ 0,5 s một dòng JSON telemetry (`distanceCm`, `levelPct`, ...).
Nếu `NET mqtt connect failed error=...`: sai host/user/mật khẩu, hoặc đồng hồ chưa đồng bộ NTP (chờ thêm).

Dashboard: trạng thái chuyển Online, mức thức ăn và khoảng cách cập nhật mỗi ~5 s, `fw` thể hiện trong tab Kỹ thuật.
Telegram: nhận thông báo online/sự kiện như với thiết bị thật.

## Kịch bản demo
- **Cho ăn bình thường**: dashboard hoặc Telegram `/feed` (hoặc bấm nút FEED xanh trong mô phỏng). Servo quay 90 độ
  khoảng 0,8 s rồi về 0; Serial in `SIM clock behind wall clock by N s`, rồi ACK accepted/completed; dashboard hiện kết quả.
- **Thức ăn thấp**: bấm vào cảm biến HC-SR04, kéo khoảng cách > ~21 cm: mức < 20 % → Serial in
  `EVENT low_food_enter`, Telegram/dashboard cảnh báo. Kéo về <= ~20 cm (mức >= 25 %) thì `low_food_recovered`.
- **Chặn cho ăn**: khoảng cách ≥ 24 cm (mức ≤ 5 %) thì lệnh cho ăn bị từ chối (ACK rejected), servo không quay.
- **Lỗi cảm biến**: bấm nút FAULT đỏ (hoặc gõ `x` trong Serial): LED đỏ sáng, trạng thái FAULT, không cho ăn; bấm lần nữa để thoát.
- **LWT / offline**: bấm Stop mô phỏng. Sau khoảng thời gian keepalive (vài chục giây tới ~45 s) broker phát LWT
  `{"state":"offline"}` và dashboard chuyển Offline.

## Biên dịch lại cục bộ (không bắt buộc)
Bản chép sang PlatformIO (`esp32dev`, espressif32 7.1.3, thư viện đúng các phiên bản trong `libraries.txt`) đã build thành công;
xem `IMPLEMENT_REPORT.md`. Đổi `#define MYPET_SIM_DIRECT_SERVO 0` để biên dịch đường PCA9685 cho board thật (không dùng trên Wokwi).

## CA
`ca_cert.h` chứa chứng chỉ gốc công khai **DigiCert Global Root G2** (lấy từ bộ CA Mozilla, fingerprint SHA-256
`CB:3C:CB:B7:60:31:E5:E0:13:8F:8D:D3:9A:23:F9:DE:47:FF:C3:5E:43:C1:14:4C:EA:27:D4:6A:5A:B1:CB:5F`), an toàn để chia sẻ.

## Sau buổi demo

Wokwi biên dịch code trên máy chủ của Wokwi, nên mật khẩu EMQX trong tab `secrets.h` rời khỏi laptop dù bạn không chia sẻ link. Sau demo nên xoá tab `secrets.h`, không lưu project khi tab đó còn mật khẩu, và đổi mật khẩu user của thiết bị trên EMQX (nhớ cập nhật lại `secrets.h` của ESP32 thật).

Ghi chú: bố cục `diagram.json` được sắp lại 04/12 cho dễ chụp ảnh báo cáo; chân nối không đổi.

## Đã thử trên wokwi.com (04/12, Control, host giả, không có mật khẩu thật)

- Biên dịch trên Wokwi thành công với 3 thư viện trong `libraries.txt` (lần đầu chờ hàng đợi build khoảng 1–2 phút).
- Wokwi-GUEST vào được, `NET ntp synced` có xuất hiện; với host có thật nhưng không phải EMQX, MQTT báo `connect failed error=-2` rồi thử lại, không treo.
- **Nếu gõ sai tên host** (tên miền không tồn tại), ESP32 ảo bị `assert failed` rồi khởi động lại liên tục. Thấy vậy thì kiểm tra lại `MYPET_MQTT_HOST`.
- Mô phỏng chạy chậm (đo được 3–60 % tốc độ thật tuỳ lúc); bắt tay TLS với EMQX có thể mất cả phút đồng hồ.
- **17:20–17:30 với EMQX thật (người dùng dán tài khoản):** kết nối được, production thấy máy ảo online. 4 lệnh đầu bị
  `expired` do đồng hồ trễ; sau bản vá: trễ 96 s, ACK accepted → servo ảo mở/đóng → ACK completed.
- **17:40, sau khi thêm đồng bộ NTP mỗi 15 s (host giả, không tài khoản):** không có assert trên lõi Wokwi; in giờ máy ảo mỗi 10 s
  giờ mô phỏng: đồng hồ ảo bám giờ thật, trễ ≤ ~4 s (mô phỏng chạy ~53 %). Trước đó trễ 96 s sau vài phút.
- Tab Wokwi phải luôn hiển thị trên màn hình: bị che/ẩn là mô phỏng dừng và dashboard báo "Mất kết nối".
