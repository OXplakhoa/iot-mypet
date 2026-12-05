# Cách chạy demo bảo vệ — IoT MyPet #27 (05/12/2026)

Bản nháp của Control (04/12 tối). Không ghi mật khẩu, Wi-Fi hay địa chỉ broker vào file này.
Lịch tự đặt (FIX5) đã lên máy thật 04/12 23:00 và đã thử thật.

## 0. Mang theo

- Laptop Mac (Node-RED chạy trong Docker trên đó) + sạc. **Không gập máy** trong lúc demo: gập máy là Node-RED ngủ,
  dashboard và lịch dừng.
- ESP32 + HC-SR04 + PCA9685 + servo MG90S đã gắn trên mô hình, cáp USB data, adapter 9 V 3 A → module HW-131 5 V.
- Điện thoại có Telegram bot (để demo `/feed`, `/status`, nhận cảnh báo).
- Hạt (hoặc vật thay thế) để đổ vào thùng; một tấm bìa để giả lập mặt hạt gần/xa cảm biến.
- Wi-Fi: ESP32 chỉ biết Wi-Fi đã nạp trong `secrets.h`. **Nếu ở trường không có Wi-Fi đó**, phát hotspot từ điện thoại
  với đúng tên/mật khẩu đó (2,4 GHz), hoặc nạp lại firmware với Wi-Fi mới (mục 6) trước giờ demo.

### Dùng 4G điện thoại thay Wi-Fi trường (khuyên dùng)

- **Được, và ổn định hơn Wi-Fi trường.** ESP32 và laptop không nói chuyện trực tiếp, cả hai chỉ cần ra Internet để tới
  EMQX. Lưu lượng rất nhỏ (telemetry vài trăm byte mỗi 5 giây).
- Cách nhanh nhất, **không cần nạp lại firmware**: đổi tên hotspot và mật khẩu hotspot trên điện thoại **giống hệt** Wi-Fi
  đang nạp trong ESP32 (Wi-Fi nhà bạn). ESP32 sẽ tưởng là Wi-Fi nhà và tự vào.
- iPhone: Cài đặt → Điểm truy cập cá nhân → bật **Tối đa hoá tương thích** (để phát 2,4 GHz — ESP32 không bắt được 5 GHz).
  Tên hotspot của iPhone là tên máy: Cài đặt → Cài đặt chung → Giới thiệu → Tên.
- Laptop vào hotspot đó hoặc Wi-Fi trường đều được.
- Thử ngay ở nhà trước: tắt Wi-Fi nhà, bật hotspot → trong ~20 giây dashboard phải "Đã kết nối".
- Nếu không muốn đổi tên hotspot: sửa `MYPET_WIFI_SSID`/`MYPET_WIFI_PASSWORD` trong `secrets.h` thật (bạn tự sửa, không gửi cho ai)
  rồi nhờ Control nạp lại (mục 6).
- **Wokwi không liên quan Wi-Fi trường**: ESP32 ảo dùng mạng ảo Wokwi-GUEST; thứ phải dán vào tab `secrets.h` của Wokwi là
  **thông tin EMQX**, không phải Wi-Fi.

### Mở sẵn trước giờ (Control đã mở trên Brave sáng 05/12)

1. Trang chủ `http://localhost:1880/ui/#!/1` · 2. Trang Kỹ thuật `…/ui/#!/2` · 3. Editor Node-RED `http://localhost:1880`
   (đăng nhập, mở tab **MyPet**, bấm biểu tượng con bọ bên phải để mở khung **Debug**) · 4. Console EMQX Cloud (đăng nhập)
   · 5. Wokwi (đăng nhập) · 6. GitHub file firmware r3 · 7. Artifact tài liệu này. VS Code mở sẵn `main.cpp` r3 ở dòng
   150. MQTTX đã mở. Bảng "thầy hỏi gì → mở trang nào": tab **Ôn tập**, mục 8.

## 1. Khởi động (khoảng 3 phút)

Tóm lại: **chỉ cần Docker đang chạy + laptop có mạng + cắm điện cho mô hình**. ESP32 tự vào Wi-Fi, tự đồng bộ giờ, tự nối
EMQX; không phải bấm gì trên mạch. Lịch tự chạy, không cần bấm gì trên dashboard.

1. Mở Docker Desktop, chờ chạy. Kiểm tra Node-RED:
   ```bash
   docker ps --format '{{.Names}} {{.Status}}' | grep iot-nodered
   ```
   Phải thấy `iot-nodered Up … (healthy)`. Nếu không: `docker start iot-nodered`.
2. Mở dashboard: http://localhost:1880/ui — trang chủ (Mun) là `#!/1`, trang Kỹ thuật là `#!/2`.
3. Cấp điện cho mô hình (adapter cho servo, USB cho ESP32). Trong khoảng 10–20 giây, header dashboard đổi sang
   **"Đã kết nối"**, mức hạt hiện số, nhãn "Mới".
4. Nếu muốn xem log của ESP32: cắm USB vào Mac rồi
   ```bash
   pio device monitor -b 115200 -p /dev/cu.usbserial-0001
   ```
   Thấy `wifi connected`, `ntp synced`, `mqtt connected` là đủ. Thoát: Ctrl+C.
5. Chỉnh cảm biến: đổ hạt hoặc đặt bìa sao cho mức hạt > 25 % (khoảng cách < 20 cm). Mức ≤ 5 % thì nút cho ăn bị khoá.
6. Mở Telegram, gõ `/status`: bot trả trạng thái máy.

## 2. Kịch bản demo (8–10 phút)

| # | Làm gì | Khán giả thấy | Tầng chứng minh |
|---|---|---|---|
| 1 | Chỉ vào trang chủ | Mức hạt, Bữa tới, lịch hôm nay, lịch sử | Ứng dụng ← Middleware |
| 2 | Đưa bìa lại gần/xa cảm biến | % hạt đổi trong ~5 s | Cảm biến → Mạng → Middleware → Ứng dụng (chiều lên) |
| 3 | Bấm **Cho Mun ăn ngay** | 3 bước Gửi lệnh → Máy đã nhận → Đã cho ăn; servo mở 0,8 s rồi đóng; Telegram "đã cho ăn" | Chiều xuống + ACK |
| 4 | Telegram gõ `/feed` | Servo quay, bot trả lời | Ứng dụng thứ hai cùng đường lệnh |
| 5 | Đưa mức hạt xuống < 20 % (bìa ra xa) | Cảnh báo "sắp hết hạt" trên dashboard + Telegram | Cảnh báo / rule |
| 6 | Đưa xuống ≤ 5 % rồi bấm cho ăn | Nút khoá, có lý do; máy không quay | Guard bảo vệ |
| 7 | Rút điện ESP32 | Sau ≤ 45 s dashboard "Mất kết nối" (LWT) | Tình huống lỗi |
| 8 | Cắm lại | Tự kết nối lại, "Đã kết nối" | Tự phục hồi |
| 9 | Mở trang **Kỹ thuật** | Gói tin MQTT thô, topic, Atlas, nhật ký lệnh | Cho thầy xem payload |
| 10 | **Sửa lịch**: **thêm** một cữ cách hiện tại 2–3 phút (cách cữ khác ≥ 30 phút; đừng dời cữ vừa chạy sang phút sau — sẽ cho ăn thêm) | Đúng giờ servo quay 1 lần, lịch sử ghi "Theo lịch" | Scheduler do người dùng đặt |

Sau mục 10 nhớ đặt lại lịch về giờ thật (ví dụ 07:00 và 18:00).

## 3. Mô phỏng Wokwi (nếu thầy muốn xem mô phỏng)

- Wokwi và máy thật dùng cùng tên thiết bị `feeder01`: **chỉ chạy một trong hai**. Rút điện ESP32 thật trước khi
  bấm Play trên Wokwi.
- Mở project Wokwi V3 (`simulation/wokwi_v3_emqx/`), tự dán thông tin EMQX vào tab `secrets.h` (không lưu, không
  chia sẻ project khi còn mật khẩu), bấm Play. **Giữ tab Wokwi luôn hiển thị**: ẩn tab là mô phỏng dừng.
- Kéo thanh khoảng cách của HC-SR04 để đổi % hạt; nút đỏ FAULT giả lập cảm biến hỏng; Stop để giả lập mất điện.
- Demo xong: Stop, xoá thông tin trong tab `secrets.h`, cắm lại ESP32 thật.
- **Không có nút "chuyển sang mô phỏng"** trong Node-RED hay dashboard: Node-RED không phân biệt máy thật hay Wokwi, nó chỉ
  thấy "feeder01" gửi tin lên EMQX. Đổi qua lại chỉ bằng: rút điện máy thật → Play Wokwi (và ngược lại: Stop Wokwi → cắm
  máy thật).
- Cho đỡ cực khi dán: **chuẩn bị sẵn từ sáng** một project Wokwi đã có đủ file code + `diagram.json`, tab `secrets.h` để
  giá trị giả (lưu được vì không có mật khẩu). Tới lúc demo chỉ dán 3 dòng `MYPET_MQTT_HOST/USER/PASSWORD` từ file
  `secrets.h` thật trên laptop, bấm Play. Demo xong xoá 3 dòng đó, không bấm Save khi còn mật khẩu.
- Nếu thầy chỉ muốn **xem** mạch và code mô phỏng (không cần chạy): mở project, chỉ sơ đồ + `sketch.ino` dòng 193, không
  cần dán gì.

## 4. Nếu có sự cố

| Triệu chứng | Nguyên nhân hay gặp | Xử lý |
|---|---|---|
| Header "Mất kết nối" | ESP32 chưa vào Wi-Fi / mất điện | Xem serial log; kiểm tra hotspot 2,4 GHz đúng tên |
| Nút khoá "Cảm biến đang lỗi" | HC-SR04 không có ECHO (dây TRIG/ECHO lỏng, vật chắn quá gần < 2 cm) | Ấn chặt dây, dời vật chắn; chạy `sonar_live` (mục 5) |
| Nút khoá "Mức hạt ≤ 5 %" | Cảm biến thấy xa (≥ 24 cm), thùng rỗng | Đổ hạt / đưa bìa lại gần |
| ACK completed nhưng servo không quay | Servo bị kẹt cơ khí hoặc nằm sai tư thế (sự cố 18:00 04/12) | Dựng servo đúng tư thế; ACK chỉ chứng minh firmware đã phát xung |
| Telegram im | Node-RED không ra Internet / bot chưa cấu hình | Dashboard vẫn đủ để demo |
| Dashboard không mở | Container dừng | `docker start iot-nodered`, chờ ~20 s |

## 5. Thử phần cứng riêng lẻ (chỉ khi cần chẩn đoán)

Ba sketch trong `firmware/tools/` **thay thế firmware chính** khi nạp. Thử xong **phải nạp lại firmware r3** (mục 6),
nếu không máy sẽ không nối MQTT.

| Sketch | Làm gì | Có quay servo? |
|---|---|---|
| `sonar_live` | In `cm=…` liên tục từ HC-SR04 (TRIG 27, ECHO 5); `cm=-1` = không có ECHO | Không |
| `servo_once` | Gõ `f` trong serial: servo 0° → 90° → 0° một lần; `x` = thả servo | Có, chỉ khi gõ `f` |
| `pin_check` | Quét I2C (PCA9685 phải ở 0x40) và dò cặp chân TRIG/ECHO | Không |

```bash
pio run -d firmware/tools/sonar_live -t upload --upload-port /dev/cu.usbserial-0001
```
```bash
pio device monitor -b 115200 -p /dev/cu.usbserial-0001
```
(Thay `sonar_live` bằng `servo_once` hoặc `pin_check`.)

## 6. Nạp lại firmware chính r3

Firmware chính cần `secrets.h` thật (Wi-Fi + EMQX), file này chỉ có trên laptop và bị git-ignore. Cách an toàn nhất:
nhờ Control nạp lại như lần bench sáng 04/12 (chép bản build vào scratchpad, kiểm manifest, nạp, xem log
`mqtt connected`). Không chép `secrets.h` vào slide, ảnh chụp màn hình hay Git.

## 7. Sau buổi demo

- Đổi mật khẩu thiết bị trên EMQX, cập nhật `secrets.h` và nạp lại ESP32.
- Xoá thông tin đăng nhập khỏi project Wokwi.
