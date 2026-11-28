# CONTROL — Real-broker stage feed + dashboard history UI

**Ngày:** 26/10/2026. **Phạm vi:** stage trên broker thật + UI dashboard; **không** gửi lệnh cho thiết bị thật.

## 1. Stage feed qua broker thật

- Backup ACL tại `/Users/khoado/IoT_MyPet_backups/mosquitto-acl-20261026-175326/acl`
  (SHA-256 `1459a96e…`); thêm tạm `user nodered: topic readwrite iotmypet27/stage/#`.
- Stage Node-RED copy `/data`, đổi **toàn bộ topic** sang `iotmypet27/stage/feeder01/...`;
  broker TLS thật `mypet-mqtt:8883`, credentials copy; fake device MQTT trong stage.
- Trigger status/telemetry qua MQTT rồi lịch; fake device trả accepted + completed 9 g.
  Stage DB: `mvp53xbjiqt36n` completed, `dispensed_g=9`, accepted time hai bảng.
- Broker log chỉ có subscribe/publish nhánh `stage/...`; không có publish `feeder01/cmd`.
  Ghi nhận ngoài scope: client `feeder01-sim` đang subscribe production cmd; Control không gửi gì vào đó.
- Sau test: xóa stage container/volume; restore ACL đúng hash backup; stop broker.

## 2. UI thống kê

- Nhóm dashboard mới `Lịch sử cân` dưới tab MyPet, gồm 3 text (Hôm nay/7 ngày/UNKNOWN),
  2 bảng template (ngày/giờ), 1 nút làm mới.
- Query writer: `daily` 7 ngày, `range` 7 ngày, `hourly` hôm nay, `unknown` 7 ngày;
  gửi cách nhau 500 ms để không vượt queue capacity 2. Kết quả parse từ `msg.result.rows`.
- Stage UI hiển thị: Hôm nay **1 cữ · 9.0 g**; 7 ngày **1 cữ · 9.0 g**; bảng ngày
  `2026-10-26 | 1 | 9.0 | 0 | 0`; bảng giờ `2026-10-26 17 | 1 | 9.0 | 0`.
- Runtime thật: `flows.json` 116 → **126 node**, 3 tab, không node `stage-*`/`sreal-*`.
  Start sau 18:02 (tránh lịch 18:00), `/` 200, `/ui` 200, `/settings` 401, DB **0/0**.
  Dashboard thật hiển thị nhóm Lịch sử cân với **0 cữ/0.0 g**, hai bảng trống, nút làm mới.
  Không bấm nút cho ăn; stop exit 143 sau 2,7 s, `Stopped flows`.

## 3. Pins

- Real flows before UI `a0dc4678…`; after UI `0cae3681…`.
- Stage UI flow `851ddaa2…`; stage real DB `007d3813…`; stage log `afb04394…`;
  stage UI verified `09fe5b00…`.
- Real UI log `40e6c39f…`; real UI verified `a8ef60cf…`; ACL restored `1459a96e…`.

## 4. Giới hạn

- Chưa test feed thật/phần cứng; DB thật 0 dòng nên UI thật hiển thị 0.
- UI hiện có 7 ngày + hôm nay + UNKNOWN; chưa có date-range picker tùy chọn.
- Chưa kiểm dashboard sau lớp auth front (mở `/ui` loopback); chưa test điện thoại/LAN.
- `test.mosquitto.org` chết vẫn còn trong flow cũ; ngoài scope, chỉ log connection failed.

## 5. Rollback

Stop `iot-nodered`; khôi phục flows trước UI từ `work/hooks-stage-20261026/real-flows-hooks.json`
hoặc backup trước hook `~/IoT_MyPet_backups/iot-nodered-20261026-164408-before-hooks`.

## 6. Independent Review

- `REVIEW_UI.md` SHA256 `f08038aba34c1576a919277aab0aea3374f31c6a8c34d79afbe0d69c67a1cd95`; evidence `2fde71afb8fa7354f3bb0f37c069315d3314e7664dfc8518326d94ad9e958d22`.
- Verdict: stage real-broker PASS; UI source PASS; real runtime visual PASS có điều kiện.
- **UI-F1 (P3):** query round lỗi không hiển thị banner, dashboard giữ số cũ. Chưa sửa trong lượt này
  để tránh thêm một vòng Review khi người dùng AFK; ghi nhận là việc tiếp theo.
- Info: chưa có date-picker tùy chọn; `feeder01-sim` subscribe production cmd ngoài scope;
  `test.mosquitto.org` chết có từ trước.
- Feed thật/firmware/UI-auth vẫn NOT TESTED; không `MANUAL_PASS`.
