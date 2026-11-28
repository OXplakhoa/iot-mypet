# PRIVATE BROKER PLAN — MyPet #27 (quyết định D-13)

**Ngày:** 19/10/2026 · **Trạng thái:** kế hoạch chờ Control + người dùng chốt hosting.
**Phạm vi:** chỉ lập kế hoạch (read-only). Không khởi tạo tài khoản, không đổi runtime,
không import flow, không mua/provision tài nguyên trả phí, không commit/push.
Tái dùng toàn bộ findings A/B đã xong; T0 công cộng chỉ còn là log lịch sử CLI.

## 0. Điểm chốt và ranh giới

- Bàn giao chính thức dùng **broker riêng có quản lý + đăng nhập đầy đủ** (D-13).
  Cấm âm thầm chốt broker test công cộng để kịp deadline.
- Giữ: Node-RED Docker `iot-nodered`, `node-red-dashboard@3.6.6`, mqttx-cli 1.10.1,
  mosquitto_pub/sub (brew), `simulation/wokwi_week2/`, snapshot B-pre/B-post.
- Topic namespace giữ nguyên `iotmypet27/feeder01/` (+ `iotmypet27/debug/#` cho test);
  clientId đã dùng: `iotmypet27-nodered-01/02`. Sửa C-B01–C-B05 theo assignment riêng,
  không trộn vào checkpoint kế hoạch này. Flow `nodered/mypet-flow.json` hiện trỏ
  broker công cộng → **không import**; sau chốt hosting sẽ sửa endpoint/auth/TLS rồi
  freeze snapshot mới.

## 1. Audit khả thi local (read-only, lệnh đã chạy)

| Kiểm tra | Kết quả |
|---|---|
| Docker Desktop | Chạy; `iot-nodered` Up 2 days (healthy), `:1880` → host; restart policy `unless-stopped`; volume `node_red_data` |
| Image Mosquitto local | `eclipse-mosquitto:2` = **2.1.2** (`mosquitto -h` trong container `--rm`, đã xóa sau chạy), digest pin `sha256:38c0da4f…5ff61ee3ea408` |
| Plugin auth/ACL trong image 2.1.2 (đã `ls` thực) | `/usr/lib/mosquitto_password_file.so`, `/usr/lib/mosquitto_acl_file.so`, `/usr/lib/mosquitto_dynamic_security.so`, `/usr/bin/mosquitto_passwd` |
| Cổng | **1883/8883/8884 đang trống** trên host; 1880 thuộc Node-RED |
| Tài nguyên | Images 7.9 GB (reclaimable 71%), volumes 1.7 GB — đủ chỗ cho 1 service Mosquitto (~43 MB) |
| Mạng Docker | bridge mặc định + các net dự án khác; chưa có net riêng cho MyPet |
| CLI kiểm thử | `mosquitto_pub/sub` (brew) + `mqttx 1.10.1` sẵn |
| Firmware hiện tại | ArduinoMqttClient **0.1.8**, `messageRetain()` có sẵn (C-B03); WiFi `Wokwi-GUEST`; NTP `pool.ntp.org`; không có TLS (`WiFiClient`, không `setInsecure` — tốt, giữ nguyên tắc này khi chuyển TLS) |

## 2. Wokwi networking — đã xác minh từ tài liệu chính thức

Nguồn: `docs/guides/esp32-wifi.md` (wokwi-docs, đọc trực tiếp 19/10) + trang pricing.

- **Public Gateway (mặc định, miễn phí):** ESP32 ra Internet OK — gồm MQTT/TCP/TLS ra
  host:port công cộng; **không** tới localhost/LAN (`host.wokwi.internal` không có tác
  dụng ở đây); **mọi traffic bị giám sát** → tài liệu dặn không dùng cho dữ liệu
  nhạy cảm. Kết luận: broker local/LAN **không thể** là endpoint E2E cho gateway mặc
  định; mọi kết nối mang credential qua đây **bắt buộc TLS**, cấm plaintext vĩnh viễn.
- **Private Gateway (trả phí — Hobby $7/th, Hobby+ $12/th, Pro $25/seat/th):** app chạy
  trên máy user, browser ↔ máy trực tiếp, **không giám sát**, ESP32 tới được máy local
  qua **`host.wokwi.internal`**; không hỗ trợ Safari (dùng Chrome/Firefox/Edge).
- Wokwi CLI headless dùng Public Gateway (không có cơ chế private gateway cho CLI).
- **Quyền Wokwi của user chưa xác minh** — cần user tự kiểm tra plan tại wokwi.com/pricing
  (không chia sẻ thông tin tài khoản cho session).

Hệ quả kiến trúc: E2E Wokwi bắt buộc **endpoint Internet công cộng** (VPS/managed),
trừ khi user có Private Gateway trả phí (khi đó broker local tới được qua
`host.wokwi.internal`).

## 3. Đề xuất kỹ thuật: Mosquitto 2.1.2 Docker riêng (chờ chốt vị trí)

### 3.1 Pin phiên bản và cơ chế auth/ACL đúng version

- Image: `eclipse-mosquitto:2.1.2` pin digest `sha256:38c0da4f…ff61ee3ea408`
  (đã có local, khỏi pull). Mosquitto 2.1 đã **deprecated** `password_file`/`acl_file`/
  `per_listener_settings` (bỏ ở 3.0) → dùng **plugin directives**, đường dẫn đã kiểm
  chứng trong image (mục 1):
  `plugin /usr/lib/mosquitto_password_file.so` + `plugin_opt_password_file …`,
  `plugin /usr/lib/mosquitto_acl_file.so` + `plugin_opt_acl_file …`.
  Tên option cuối cùng đối chiếu `mosquitto.conf(5)` của đúng 2.1.2 lúc implement
  (Control đã kiểm tra man page 19/10).
- Không dùng dynamic-security plugin: thêm lớp quản trị không cần thiết cho 4 tài
  khoản tĩnh + deadline 3 ngày; ghi nhận cho vận hành dài hạn sau nộp bài.

### 3.2 Listener và TLS (mọi listener đều cấm anonymous)

```conf
listener 8883
protocol mqtt
certfile /mosquitto/certs/server.crt
keyfile  /mosquitto/certs/server.key
allow_anonymous false
listener_allow_anonymous false
plugin /usr/lib/mosquitto_password_file.so
plugin_opt_password_file /mosquitto/config/passwd
plugin /usr/lib/mosquitto_acl_file.so
plugin_opt_acl_file /mosquitto/config/acl
persistence true
persistence_location /mosquitto/data/
connection_messages true
log_dest file /mosquitto/log/mosquitto.log
log_type error
log_type warning
log_type notice
log_type subscribe
log_type unsubscribe
```

- **Không mở listener plaintext 1883** (kể cả loopback): mọi kết nối mang credential
  đi TLS 8883; debug local cũng qua TLS với CA nội bộ → một đường kiểm thử duy nhất,
  không fallback plaintext.
- Không `require_certificate` (client dùng username/password; giữ client-cert cho
  nâng cấp sau). `tls_version` mặc định image; siết `tlsv1.2+` nếu 2.1.2 hỗ trợ —
  xác nhận lúc implement.
- Volume: `config/` (ro: mosquitto.conf, acl), `certs/` (ro), `passwd` (ro, 0600),
  `data/` + `log/` (rw, backup). Restart `unless-stopped` như Node-RED hiện tại.

### 3.3 Tài khoản theo vai trò (tên mẫu, secret cấp local — mục 7)

| Tài khoản | Được phép | Không được phép |
|---|---|---|
| `feeder01` (thiết bị) | pub `iotmypet27/feeder01/{telemetry,event,ack,status}`; sub `iotmypet27/feeder01/cmd` | pub `…/cmd`; mọi topic ngoài cây `feeder01` (không giả mạo thiết bị khác) |
| `nodered` | sub 4 topic uplink của `feeder01`; pub `iotmypet27/feeder01/cmd` (lệnh đã ký requestId/TTL) | **Không** pub diagnostic lên cây thiết bị (mặc định deny; diagnostic nếu cần đi `iotmypet27/debug/#` — quyết định Control). Không sub `#` toàn broker |
| `observer` (CLI đọc) | sub `iotmypet27/#` (read-only) | mọi publish (kể cả debug) → test “read-only không publish được feed” |
| `testpub` (CLI test, **chỉ bật khi cần**) | pub/sub `iotmypet27/debug/#` | cây `feeder01` thật → test lệnh cố ý tách khỏi thiết bị |
| Quản trị broker | Không có tài khoản MQTT admin thường trực. Quản trị = shell vào container/volume bởi người giữ máy + `mosquitto_passwd` interactive. Ghi rõ ai giữ máy là admin. |

ACL mẫu (file, placeholder — không chứa secret):

```acl
user feeder01
topic write iotmypet27/feeder01/telemetry
topic write iotmypet27/feeder01/event
topic write iotmypet27/feeder01/ack
topic write iotmypet27/feeder01/status
topic read iotmypet27/feeder01/cmd

user nodered
topic read iotmypet27/feeder01/telemetry
topic read iotmypet27/feeder01/event
topic read iotmypet27/feeder01/ack
topic read iotmypet27/feeder01/status
topic write iotmypet27/feeder01/cmd

user observer
topic read iotmypet27/#

user testpub
topic readwrite iotmypet27/debug/#
```

### 3.4 Phân biệt 4 loại credential (ghi vào runbook, không nhầm lẫn)

1. **Broker admin** = quyền shell/file trên máy chủ broker (ai giữ máy/VPS).
2. **MQTT client credentials** = 4 user trên; lưu trong `passwd` (mosquitto_passwd hash),
   Node-RED lưu ở `flows_cred.json` trong container — **không vào repo/snapshot/chat/ảnh**.
3. **Node-RED editor login** (adminAuth hiện có) ≠ bảo vệ dashboard: editor login không
   chứng minh `/ui` được bảo vệ.
4. **Dashboard access:** demo chốt là **local-only** (máy chiếu của nhóm) → giữ adminAuth
   editor, không public URL. Nếu cần xem từ xa mới bàn ngrok + `httpStaticAuth`/reverse-proxy —
   quyết định Control, chưa chọn.

### 3.5 Firmware thay đổi bắt buộc (assignment riêng, liệt kê để khỏi sót)

- `WiFiClient` → `WiFiClientSecure` + nhúng **CA cert** (private CA cho local / ISRG Root
  cho LE), host/port qua build flag `-D` (default trỏ endpoint riêng, không hardcode
  broker công cộng); **cấm `setInsecure`**.
- Xác minh hostname: chain verify bắt buộc; hành vi kiểm tra CN/SAN trên Arduino core
  phải **đo thực trong M-test** và ghi đúng quan sát (không hứa trước). Test wrong-CA
  phải fail ở mọi client; test sai hostname fail ở CLI/Node-RED (strict), ESP32 báo
  đúng quan sát.
- Áp C-B02 (reject `no_time_sync` remote, validate kiểu/range TTL + trần TTL),
  C-B03 (`messageRetain()` chặn retained trước actuation), C-B05 (chứng minh thời gian
  đóng servo giới hạn khi mạng lỗi) cùng assignment sửa source.

## 4. Topo A — phát triển local (làm ngay, 0đ)

```
Wokwi --(chưa tới được)--> [laptop Docker: mypet-mqtt:8883 TLS+auth]
Node-RED (container) --TLS 8883--> mypet-mqtt  (qua user-net `mypet-net`)
CLI (mosquitto_pub/sub, mqttx) --TLS 8883--> 127.0.0.1 (SAN: localhost/127.0.0.1)
```

- Compose riêng `docker-compose.mqtt.yml`: service `mypet-mqtt`, image pin digest,
  chỉ publish `127.0.0.1:8883:8883` (không lộ LAN), join net mới `mypet-net`;
  Node-RED tham gia `mypet-net` phải **recreate container** → cần Control duyệt (giữ
  nguyên volume/config, chỉ thêm network).
- CA nội bộ tự ký bằng openssl (offline, 1 lệnh `openssl req -x509 -newkey …` do user
  chạy local): server cert SAN gồm `DNS:mypet-mqtt, DNS:host.docker.internal,
  DNS:localhost, DNS:host.wokwi.internal, IP:127.0.0.1` (+ hostname/IP VPS bổ sung
  khi chốt — cấp lại cert lúc đó). CA `.crt` nhúng firmware + `--cafile` CLI +
  Node-RED TLS config; **private key CA không rời máy user, không vào repo**.
- Mọi test auth/ACL/TLS/restart của acceptance matrix chạy xong ở topo này trước khi
  có endpoint Internet.

## 5. Topo B — E2E Wokwi (bắt buộc endpoint Internet, trừ B0)

```
Wokwi (public gateway, TLS 8883) --> endpoint Internet --> Mosquitto 2.1.2 (cùng config/ACL)
Node-RED laptop --TLS 8883--> endpoint Internet (lưu ý: scheduler vẫn phụ thuộc laptop)
```

### B1 — VPS tự quản (đề xuất chính cho bản bàn giao)

- Ví dụ tham chiếu (nguồn chính thức, kiểm tra 19/10): Hetzner Cloud CX22
  (2 shared vCPU/4 GB/40 GB NVMe/20 TB traffic) **≈ €4.49/tháng net** — không có free
  tier. Tương đương DigitalOcean/Vultr hạng entry $4–6/tháng.
- Chạy đúng image/compose/ACL topo A (cùng pin 2.1.2) → đồng nhất dev/prod.
- Cert: (i) domain + Let's Encrypt 90 ngày + certbot auto-renew (cần domain + DNS —
  user chưa có, ~$10/năm nếu mua); hoặc (ii) **LE cert cho IP, profile shortlived
  6 ngày, đã GA 01/2026** (letsencrypt.org) — khỏi cần domain nhưng bắt buộc renew
  tự động 6 ngày/lần, rủi ro quên cao sau nộp bài. Khuyến nghị (i) nếu kịp domain,
  chấp nhận (ii) cho deadline rồi chuyển (i).
- Admin: user/nhóm tự patch OS, renew cert, backup volume, rotate user.

### B2 — Managed HiveMQ Cloud (đề xuất dự phòng, có thời hạn)

- Số liệu chính thức 10/2026: Starter **≈ $0.34/giờ + $0.80/triệu msg** (~$248/tháng
  chạy liên tục); **trial 15 ngày, không cần thẻ**, hết trial không add payment thì
  **cluster bị xóa**. Đủ qua deadline 22/10 nhưng là hạ tầng thuê + xóa sau trial —
  tính là đề xuất, không thay thế hạ tầng user tự quản; cần user tự tạo account
  (session không tạo account thay).

### B0 — Private Gateway Wokwi + broker local (fallback nếu B1/B2 không kịp)

- User mua Wokwi Hobby **$7/tháng**, cài gateway local, browser phi-Safari;
  ESP32 tới `host.wokwi.internal:8883` (SAN đã dự kiến). Mọi thứ ở local, không VPS.
  Nhược: phí thuê bao, gateway phải chạy suốt demo, CLI headless không dùng được.

### Tunnel tạm (chỉ cho M-test sớm, không phải thiết kế vận hành)

- TCP/TLS tunnel từ laptop ra Internet để Wokwi public gateway tới broker local
  (kinh nghiệm ngrok 17/10 là HTTP; cần TCP cho MQTT). Ghi rõ “tạm — tháo sau khi
  B0/B1 xong”, không đưa vào sơ đồ bàn giao.

### Khuyến nghị và tradeoff

| | B1 VPS | B2 Managed trial | B0 Private GW |
|---|---|---|---|
| Chi phí | ~€4.49/th + có thể domain | 0đ/15 ngày rồi bị xóa hoặc ~$248/th | $7/th |
| Wokwi E2E | Có (public gateway→Internet) | Có | Có (`host.wokwi.internal`) |
| Admin | Nặng nhất (OS/patch/backup/renew) | Nhẹ nhất | Nhẹ (trừ máy laptop) |
| Rủi ro deadline | User phải provision ≤20/10 | Thấp nhất để chạy sớm | Phụ thuộc mua plan + cài gateway |
| Dài hạn | Tốt nhất (user tự quản) | Tồi (xóa/bị khóa giá) | Phụ thuộc thuê bao Wokwi |

**Đề xuất:** làm topo A ngay hôm nay; song song user chốt **B1** (provision ≤20/10)
với **B0** là fallback ký trước 21/10 nếu B1 kẹt; B2 chỉ khi cả hai kẹt và chấp nhận
rủi ro xóa cluster. **Không hứa scheduler always-on**: dù broker ở đâu, lịch Node-RED
vẫn chết theo laptop — ghi đúng vào báo cáo (D-10 giữ nguyên: mất cữ không xả bù).

## 6. Vận hành (không ngụ ý “cài là production-ready”)

- Restart `unless-stopped`; persistence `data/` (session/expiry state) + log file;
  healthcheck `mosquitto_pub` loopback định kỳ (lưu log, không spam).
- Backup: snapshot volume `mqtt_data` + bản mã hóa `passwd`/CA/key trước mỗi milestone;
  restore = dựng container mới từ compose pin + restore volume (diễn tập 1 lần, ghi log).
- Renew: LE 90d/6d qua certbot timer + alert calendar; private CA local: hạn 1 năm,
  rotate bằng runbook (re-issue server cert, cập nhật 3 client, revoke cũ).
- Rotation/revocation: `mosquitto_passwd` + sửa `acl` + `docker restart` (ghi downtime);
  credential sim Wokwi là user riêng thu hồi được, khác credential Node-RED; lộ sim
  → revoke chỉ user đó, thiết bị/Node-RED không đổi.
- Log: giữ `connection_messages` + subscribe/unsubscribe trong demo; sau nộp bài giảm
  mức log. Mọi log xuất evidence phải **sanitize** (xóa username/pass/clientid thật
  nếu nhạy cảm — giữ topic/payload kỹ thuật).

## 7. Secret handling (bắt buộc)

- Không secret thật trong: repo, snapshot, `*.log` nộp, screenshot, chat, project
  Wokwi public. Mọi lệnh mẫu dùng `<PLACEHOLDER>`; password nhập qua prompt
  (`mosquitto_passwd`, `read -s`), không nằm trong shell history (`HISTCONTROL`,
  không `-P` trên dòng lệnh — mqttx/mosquitto_pub đều hỗ trợ prompt/env; env chỉ
  trong process, không commit).
- Wokwi public không chứa credential: firmware public dùng placeholder + comment
  “nạp qua build flag local”; binary chạy E2E build từ máy user (flag thật chỉ trong
  env untracked). Kiểm tra acceptance cuối: `grep -riE 'pass|secret|key' snapshot/
  evidence/` không trả về secret thật.

## 8. Acceptance matrix → bằng chứng yêu cầu (mỗi ca: lệnh + exit + log 2 phía)

1. CLI auth OK (`observer` sub + `testpub` pub debug qua TLS 8883) — log sub nhận tin.
2. Sai/thiếu password → **deny** (CONNACK 0x05 / exit ≠ 0 + broker log `Denied`).
3. ACL dương/âm: feeder01 pub 4 uplink OK; feeder01 pub `…/cmd` **deny**; feeder01
   pub/sub cây thiết bị khác **deny**; `observer` pub bất kỳ **deny**;
   `testpub` pub cây `feeder01` **deny**; `nodered` pub debug **deny** (theo §3.3).
4. Cert/hostname: CA sai → TLS handshake fail mọi client; hostname/IP không khớp
   SAN → fail ở CLI/Node-RED; ESP32 ghi đúng quan sát (không hứa trước).
5. Reconnect + restart broker: kill/restart container → LWT `offline` → birth `online`,
   retained `status`/`telemetry` còn, **không phát sinh feed** (đếm `accepted` trước/sau).
6. PUBACK ≠ delivery: mỗi ca pass yêu cầu cả log publisher **và** log subscriber/broker
   (cho phép + vắng mặt của bản tin cấm).
7. Secrets: `grep` snapshot/evidence/flow export không chứa secret; flow export chỉ
   chứa placeholder TLS (`ca` rỗng + ghi chú nạp local).

## 9. User phải cung cấp local (không secret qua chat)

1. **Chốt hosting B1/B0/B2 + hạn:** B1 cần user tự tạo account + provision trước
   20/10 (trả về IP/hostname công cộng — không phải secret); B0 cần xác nhận plan trả
   phí + cài gateway + browser phi-Safari.
2. **Domain (nếu B1-i)** hoặc chấp nhận IP + renew 6 ngày (nếu B1-ii); email LE do
   user nhập lúc chạy certbot.
3. **Mật khẩu 4 user MQTT** do user tự sinh local bằng script interactive (không gửi
   session); xác nhận người giữ CA key + lịch rotate.
4. **WokWI CLI token** (vẫn cần cho M-test headless) — export trong terminal chạy,
   không dán chat (đã nêu ở IMPLEMENT_B).
5. Xác nhận **dashboard local-only** (mặc định) hay cần xem từ xa (quyết định Control).
6. Xác nhận `nodered` có được pub `iotmypet27/debug/#` không (mặc định: không).

## 10. Phụ thuộc chưa gỡ

- Quyền Wokwi của user (free vs trả phí) → quyết định B0 khả thi.
- VPS provision + DNS/LE trước 21/10 mới kịp E2E 22/10; trễ → B0/B2 theo thứ tự.
- Recreate `iot-nodered` để join `mypet-net` (giữ volume/config) — cần duyệt riêng.
- Hành vi hostname-verify trên Arduino core — đo ở M-test, chưa kết luận.
- C-B01–C-B05 thuộc assignment sửa source riêng (IMPLEMENT_B_FIX_PROMPT), song song
  trong khi chờ hosting; 3P/BOM nháp tiếp tục (không bịa số liệu).

## 11. Assignment triển khai kế tiếp (bounded, sau khi Control chốt §9.1)

1. Viết `mosquitto/` (compose pin digest + `mosquitto.conf` + `acl` mẫu + script CA
   interactive + runbook provision) — toàn placeholder, không secret.
2. User chạy script local, trả log sanitize → Implement verify matrix §8 trên topo A.
3. Patch firmware TLS + build (pin lib 0.1.8) + sửa flow endpoint/auth/TLS (file only,
   chưa import) → freeze snapshot mới + SHA-256.
4. Cắt endpoint Internet (B1/B0) → rerun matrix + M-tests/E2E trên endpoint riêng;
   T0 công cộng đóng vai trò lịch sử, không thay thế.
