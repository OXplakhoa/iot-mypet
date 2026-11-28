# CONTROL — Điều kiện trước khi đưa vào Node-RED thật

**Ngày:** 26/10/2026. **Trạng thái:** storage layer đã promote vào `iot-nodered`; lifecycle hooks **chưa** nối.

## 1. Bằng chứng hiện có

- S3B.2: Review độc lập **240/240 assertions**, manifest 17/17.
- Real-Node-RED trial trong temp userDir: Review độc lập **109/109 checks**, exit 0; Node-RED
  5.0.8 thật, sqlite module 2.0.1, DB `trial-1` completed 9 g, `trial-fail` rollback về accepted,
  restart giữ dữ liệu, loopback-only, dọn sạch.
- Không có P1/P2. Ba info: editor/admin chưa auth trong trial; timestamp driver không cover biên
  ngày VN; file dev `/tmp` đã được Control dọn.

## 2. Runtime thật đã xác định (Docker trên Mac)

- Container `iot-nodered`, image `nodered/node-red:latest`, **Node-RED 5.0.8**, Node **24.21.0**,
  nghe `127.0.0.1:1880`; volume `node_red_data` mount tại `/data`; restart policy `unless-stopped`.
- Lúc kiểm, cả `iot-nodered` và `mypet-mqtt` đều **Exited**; Control start tạm, smoke-check rồi stop lại.
- `/data`: `flows.json` 82 node / 2 tab (`flow_01`, `MyPet`), dashboard 3.6.6, 8 node MQTT, 37 node
  dashboard, TLS config, `adminAuth` object; **chưa có `node-red-node-sqlite`**, không có node Telegram.
- Flow có lịch **07:00 và 18:00 VN**, sweep 5 s, freshness 5 s, UI refresh 2 s; start container sẽ
  kích hoạt các timer/lịch này.
- Smoke-check 16:15: Node-RED lên, `/ui` 200, `/settings` 401 (auth bật), broker riêng `mypet-mqtt`
  kết nối TLS 1.3, flows started; sau đó stop, cổng 1880 đóng. Không sửa flow/settings.
- **Cảnh báo:** `credentialSecret` không đặt trong `settings.js`; Node-RED báo credentials đang mã hóa
  bằng key hệ thống. Phải backup `.config.runtime.json` (và `flows_cred.json`, `certs`) hoặc chốt
  `credentialSecret` ổn định trước mọi thay đổi, nếu không có thể mất khả năng đọc credentials.

## 3. Checklist promotion (khi người dùng duyệt)

1. **Inventory read-only:** host, userDir, Node-RED version, plugin đang cài, settings/auth hiện tại.
2. **Backup:** `flows.json`, `flows_cred.json`, `settings.js`, `package.json`/lock, `.config.runtime.json`,
   `.config.nodes.json`, `certs/` sang thư mục timestamp; thử restore trên bản copy trước khi chạm bản thật.
3. **Cửa sổ demo:** xác nhận không có buổi demo/Telegram/MQTT đang chạy; tránh khung 07:00/18:00 VN;
   start `mypet-mqtt` trước rồi `iot-nodered`, stop ngược lại.
4. **Dependency:** cài/pin `node-red-node-sqlite@2.0.1` + `sqlite3@6.0.1` trong `/data`, kiểm native
   binding trên Node **24.21.0** của container (trial đã chạy Node 26); ghi hash.
5. **Cách ghép:** thêm flow/tab lịch sử riêng, không ghi đè flow cũ; DB path riêng; giữ nguyên
   MQTT/Telegram/dashboard hiện tại.
6. **Auth/bind:** giữ `adminAuth` đang bật; chốt `credentialSecret` hoặc bảo toàn key hệ thống; không
   mở editor ra LAN/tunnel khi chưa kiểm auth.
7. **Kiểm thử:** startup/deploy, accepted+completed, Catch/rollback, restart; xác nhận MQTT,
   Telegram và dashboard cũ không hồi quy; ghi evidence.
8. **Rollback:** stop Node-RED, restore backup, xóa DB/node đã thêm, kiểm flow cũ chạy lại.
9. **Review độc lập** sau khi promote; không tự nhận `MANUAL_PASS`.

## 4. Chưa được phép

Import/sửa runtime thật, đổi auth/bind, cài dependency toàn cục, mở LAN/tunnel, gửi Telegram/MQTT
thật hoặc chọn UI/cách cân. Các mục này chờ người dùng xác nhận host và phê duyệt riêng.

## 5. Kết quả promotion 26/10 (storage layer)

- **Backup:** `/Users/khoado/IoT_MyPet_backups/iot-nodered-20261026-162332` — 1.068 file,
  31,8 MB, manifest SHA-256 `71ba3206…`. Gồm flows, settings, `flows_cred.json`, `.config.runtime.json`, certs.
- **Module:** cài `node-red-node-sqlite@2.0.1` + `sqlite3@6.0.1` vào `/data`; native binding chạy
  được trên Node 24.21.0. `node-red-dashboard` vẫn 3.6.6.
- **Flow:** thêm tab `MyPet History` (writer + router + 23 SQL node + Catch + debug), tổng 82 → 111 node;
  tab `MyPet`/`flow_01` giữ nguyên.
- **DB:** `/data/mypet/history.sqlite`, schema `commands`/`cycles`, integrity `ok`.
- **Test:** `promo-test-1` ghi completed 9 g trong DB thật; sau đó xóa đúng hai dòng test, DB về 0/0.
  Hai inject test đã gỡ khỏi flow.
- **Startup:** Node-RED 5.0.8 lên, `/` 200, `/ui` 200, `/settings` 401, MQTT riêng TLS kết nối,
  `[sqlitedb:history-db] opened ... ok`, không báo missing types.
- **Shutdown:** `docker stop --timeout 30 iot-nodered` thoát êm sau 2,5 s, exit 143, log `Stopped flows`.
  Lần stop mặc định 10 s trong lúc test inject còn active bị SIGKILL 137 — dùng grace ≥30 s.
- **Hiện tại:** `iot-nodered` và `mypet-mqtt` đều stopped; cổng 1880 đóng.

### Chưa làm (bước tiếp theo)

- Chưa nối `fn-build-cmd` (pending), `fn-ack` (accepted/completed/rejected), `fn-sweep` (timeout),
  `fn-resolve` (resolve) vào writer. Tab lịch sử hiện **chưa ghi lệnh cho ăn thật**.
- Chưa test feed/MQTT thật, chưa có UI thống kê, chưa đụng firmware/HX711/gram vật lý.
- `credentialSecret` vẫn chưa đặt; backup đã giữ key hệ thống.

### Rollback

Stop `iot-nodered`; `docker cp <backup>/data/. iot-nodered:/data/`; xóa `/data/mypet/history.sqlite`
nếu bỏ storage; start lại và kiểm 82-node flow cũ. Backup nằm ngoài workspace, quyền 700.
