# THIẾT KẾ 3 PHẦN — IoT MyPet #27

**Phiên bản:** 2 (cập nhật theo hợp đồng đã sửa) · **Ngày:** 22/10/2026
**Trạng thái:** **CANDIDATE** — không phải bản FINAL. Các mục còn thiếu bằng chứng runtime
được đánh dấu rõ ở §9 và trong `OVERNIGHT_RESULT.md`.
**Căn cứ:** workbook giảng viên (sheet `Chuẩn kiến trúc 4 tầng`, `Danh sách 58 đề tài` hàng 28,
`Checklist Deliverables`, `Rubric 100 điểm`), `SOURCE_OF_TRUTH.md` (D-01…D-16),
`REVIEW_LOCAL.md` (F-01…F-26), source hiện hành sau sửa.

**Nhãn trạng thái dùng xuyên suốt:**

| Nhãn | Nghĩa |
|---|---|
| `[ĐÃ CHẠY]` | Có log/ảnh chạy thật trong workspace, có đường dẫn bằng chứng |
| `[ĐÃ KIỂM TĨNH]` | Source/config đã đọc, build/lint pass, **chưa** chạy trong môi trường thật |
| `[STAGING]` | Đã chạy trong môi trường cô lập dùng credential tạm — không phải bản production |
| `[CHƯA CHẠY]` | Chưa thực hiện; nêu rõ đầu vào còn thiếu |
| `[ĐỀ XUẤT]` | Thiết kế dự kiến, cần quyết định/đo đạc |

---

## 0. Quyết định đã chốt và điều còn mở

**Đã chốt (SOURCE_OF_TRUTH):**
D-01 ESP32 · D-02 thùng 2–2,5 kg · D-03 một thùng/một cửa/một chén · D-04 một HC-SR04 ·
D-06 Node-RED là scheduler duy nhất · D-09 không cắt chi phí nguồn/dây ·
D-10 không xả bù khi laptop tắt · D-13 broker riêng có đăng nhập + phân quyền ·
D-14 broker và Node-RED chạy trên laptop · D-15 Wokwi nối broker qua **TCP tunnel khi demo**,
không thuê VPS · D-16 dashboard chính trên laptop, **điện thoại qua trình duyệt cùng Wi-Fi**
là bổ sung nếu khả thi.

**Còn mở (không tự quyết):**

| Việc | Trạng thái | Ai quyết |
|---|---|---|
| Hostname của tunnel công khai (để đưa vào SAN của server certificate) | Chưa có — phụ thuộc gói ngrok của tài khoản | Người dùng (chọn/đặt TCP address) |
| Quyền publish topic `debug` của tài khoản `nodered` | Giữ **deny** | Control |
| Có mở LAN cho điện thoại hay không (đang loopback) | `[ĐỀ XUẤT]` loopback + proxy có xác thực | Người dùng |
| HX711 / cân chén | **Ngoài phạm vi lượt này** (D-05 chưa chốt) | Người dùng |

**Không được nói quá:** chưa có demo E2E Wokwi; chưa có phần cứng thật; chưa có số gram;
chuyển động servo trong mô phỏng **không** phải bằng chứng cơ khí.

---

## 1. Ba phần triển khai ↔ bốn tầng IoT

| Tầng IoT | Thành phần cụ thể | Thuộc phần |
|---|---|---|
| 1 – Sensing / Physical | HC-SR04 (mức hạt ước tính), nút FEED/FAULT, servo (cửa xả), LED lỗi | **Phần 1** |
| 2 – Network / Connectivity | Wi-Fi + MQTT over **TLS 8883**; phía server: listener TLS + xác thực + ACL | **Phần 1** (client) + **Phần 2** (server) |
| 3 – Middleware | Mosquitto 2.1.2 (tài khoản theo vai trò, ACL theo topic) + Node-RED (scheduler, rule ngưỡng, đối chiếu ACK, lịch sử, cảnh báo) | **Phần 2** |
| 4 – Application | Dashboard Node-RED (mức hạt, chart, trạng thái, độ tươi, tuổi status, nút cho ăn, lịch, cảnh báo, ACK, lịch sử) | **Phần 3** |

Broker nằm ở ranh giới tầng 2/tầng 3; Node-RED là tầng 3; dashboard là tầng 4. Không tầng
nào trống.

---

## 2. Sơ đồ tổng thể (nguồn Mermaid, chỉnh sửa được)

```mermaid
flowchart LR
  subgraph P1["PHẦN 1 — THIẾT BỊ (Wokwi / ESP32)"]
    HC["HC-SR04<br/>mức hạt 5–25 cm"]
    BTN["Nút FEED (D27)<br/>Nút FAULT (D26)"]
    ESP["ESP32 DevKit 30P<br/>main.cpp + feed_controller.h<br/>+ cmd_parser.h + mqtt_outbox.h"]
    SRV["Servo (D23)<br/>0°/90°, 800 ms"]
    LED["LED lỗi (GPIO2)"]
    HC -->|"TRIG D18 / ECHO D19"| ESP
    BTN -->|"digital in"| ESP
    ESP -->|"PWM"| SRV
    ESP --> LED
  end

  subgraph P2["PHẦN 2 — MQTT / SERVER (laptop)"]
    BRK["Mosquitto 2.1.2 (Docker)<br/>listener 8883 · TLS bắt buộc<br/>7 tài khoản · ACL theo vai trò"]
    NR["Node-RED 5.0.8 (Docker)<br/>scheduler 07:00/18:00 VN<br/>rule · ACK · history · alert"]
    BRK <-->|"TLS + auth<br/>iotmypet27/feeder01/#"| NR
  end

  subgraph P3["PHẦN 3 — DASHBOARD (Node-RED Dashboard 3.6.6)"]
    UI["Mức hạt · Trạng thái · Độ tươi<br/>Tuổi status · Sự kiện · ACK<br/>Lịch sử · Nút cho ăn · Lịch test"]
  end

  TUN["TCP tunnel (khi demo, D-15)<br/>chỉ forward cổng TLS MQTT<br/>KHÔNG forward 1880/1881"]
  WOK["Wokwi ESP32 (cloud)"]

  ESP -.->|"Wi-Fi"| TUN
  TUN -.->|"TLS 8883"| BRK
  WOK -.->|"chạy firmware"| ESP
  NR --> UI
```

Bản đọc nhanh (text) nếu công cụ không render Mermaid:

```
HC-SR04 / nút / servo / LED  ↔  ESP32  ↔  Wi-Fi  ↔  [TCP tunnel khi demo]
                                                        ↓ chỉ cổng TLS 8883
                                        Mosquitto 2.1.2 (laptop, loopback 8883)
                                                        ↓ TLS + auth + ACL
                                        Node-RED 5.0.8 (laptop, Docker)
                                                        ↓
                                        Dashboard 3.6.6 (laptop; điện thoại cùng Wi-Fi)
```

---

## 3. PHẦN 1 — Thiết bị

### 3.1 Linh kiện và chân (`firmware/pet_feeder_esp32/src/main.cpp`, `diagram.json`)

| Chức năng | GPIO | Ghi chú |
|---|---|---|
| HC-SR04 TRIG | D18 | `delayMicroseconds(10)` xung trigger |
| HC-SR04 ECHO | D19 | `pulseIn(..., ECHO_TIMEOUT_US = 30 ms)` |
| Servo PWM | D23 | `attach(SERVO_PIN, 500, 2400)`, 50 Hz |
| Nút FEED | D27 | `INPUT_PULLUP`, debounce 35 ms |
| Nút FAULT (toggle lỗi cảm biến) | D26 | `INPUT_PULLUP`, dùng để diễn tập kịch bản lỗi |
| LED lỗi | D2 | HIGH khi `state == FAULT` |

Ngưỡng giữ nguyên từ Tuần 2: `D_FULL_CM 5.0`, `D_EMPTY_CM 25.0`, `LOW_LEVEL_PCT 20`,
`LOW_RECOVERY_PCT 25`, `BLOCK_FEED_PCT 5`, `FEED_OPEN_MS 800`, `SENSOR_INTERVAL_MS 500`.

### 3.2 Kiến trúc phần mềm thiết bị (đã tách để kiểm thử được)

| File | Vai trò | Vì sao tách |
|---|---|---|
| `src/feed_controller.h` | máy trạng thái, cổng chặn (busy/sensor/mức hạt), kiểm tra `requestId`, dedup ring 20, đồng hồ hạn dùng | Không phụ thuộc Arduino → **cùng mã** chạy được trên máy chủ để kiểm thử |
| `src/cmd_parser.h` | parse JSON lệnh bằng ArduinoJson + kiểm tra **kiểu số nguyên** | Kiểm thử validation không cần ESP32 |
| `src/mqtt_outbox.h` | hàng đợi gửi không chặn (RAM) | Tách toàn bộ công việc transport ra khỏi cửa sổ mở→đóng servo |
| `src/main.cpp` | Wi-Fi, NTP, TLS, MQTT, đọc cảm biến, vòng lặp | Lớp mỏng, chỉ nối các phần trên với phần cứng |

### 3.3 Đường thời gian quan trọng (mở → đóng cửa)

```
tick()  → nếu FEEDING và now - start >= 800 ms → servo.write(CLOSED)
```
* Không publish, không `poll()`, không kết nối lại trong cửa sổ này.
* ACK `accepted` được xếp vào outbox **trước** khi mở servo; outbox chỉ được xả khi
  **không** FEEDING.
* Cảm biến lỗi giữa chu kỳ **không** huỷ chu kỳ (giữ hành vi Tuần 2): servo vẫn đóng đúng hạn,
  thiết bị về `FAULT` sau đó.

Bằng chứng tầng logic: `evidence/W07/test-firmware.cpp` (T01–T14) — `[ĐÃ CHẠY]` trên máy chủ với
stub servo/transport. **Chuyển động thật:** `[CHƯA CHẠY]` (cần Wokwi).

### 3.4 Hợp đồng lệnh (downlink)

| Trường | Kiểu | Luật |
|---|---|---|
| `requestId` | string | 1–47 ký tự, chỉ `[A-Za-z0-9._:-]`; sai → `malformed` |
| `action` | string | phải là `"feed"` |
| `issuedAt` | **số nguyên** (epoch ms) | bắt buộc, `> 0`; số thực bị **từ chối** (không cắt cụt) |
| `ttlMs` | **số nguyên** | tuỳ chọn, mặc định 30000; `0 < ttl ≤ 120000` |
| `source` | string | `manual` / `schedule` (chỉ để hiển thị) |

Từ chối theo thứ tự: `malformed` → `duplicate` → `no_time_sync` → `expired` →
`device_not_idle` → `sensor_invalid` → `food_level_at_or_below_5_percent`.
Lệnh **retained** bị bỏ trước khi tác động. Không bao giờ retry tự động.
`requestId` của lần từ chối `no_time_sync` **không** bị đánh dấu đã thấy (đồng hồ đồng bộ lại
thì dùng lại được); các lần khác được đánh dấu.

---

## 4. PHẦN 2 — MQTT / Server trên laptop

### 4.1 Broker — Mosquitto 2.1.2, Docker, `mosquitto/`

| Thuộc tính | Giá trị |
|---|---|
| Image | `eclipse-mosquitto@sha256:38c0da4f…` (2.1.2, ghim digest) |
| Listener | `8883`, TLS bắt buộc (`certfile`/`keyfile`), **không** có listener plaintext |
| Bind | `127.0.0.1:8883` (loopback) |
| Xác thực | `plugin mosquitto_password_file.so` + `mosquitto_acl_file.so` (đường dẫn đã kiểm trong image) |
| Persistence | `persistence true`, `autosave_interval 300` |
| Log | file + stdout, mức `error/warning/notice/subscribe/unsubscribe` |

**Tài khoản và quyền (`config/acl`):**

| Tài khoản | Quyền | Dùng cho |
|---|---|---|
| `healthcheck` | write `iotmypet27/health/ping` | healthcheck container |
| `feeder01` | write `.../feeder01/{telemetry,event,ack,status}`, read `.../feeder01/cmd` | thiết bị |
| `nodered` | read 4 topic uplink, write `.../feeder01/cmd` | Node-RED (**không** được publish `debug`) |
| `observer` | read `iotmypet27/#` | CLI quan sát (không publish) |
| `testpub` | readwrite `iotmypet27/debug/#` | thử nghiệm |
| `feedertest` | write `testbed/feederT1/*`, read `testbed/feederT1/cmd` | thiết bị thử cô lập |
| `testcmd` | write `testbed/feederT1/cmd`, `testbed/feederT2/cmd` | publisher lệnh thử |

**Cách chạy (một đường lệnh chuẩn):**

```bash
cd mosquitto
./scripts/provision.sh          # 7 mật khẩu, gõ 2 lần, không hiện ra màn hình
./scripts/provision.sh status   # kiểm 7 tài khoản, mode 600
./scripts/broker.sh up          # MỘT lệnh duy nhất; đường dẫn tuyệt đối bên trong
./scripts/broker.sh status
./scripts/mqtt-test.sh          # ma trận chấp nhận
```

Bằng chứng: `[STAGING]` 16/16 ca (`evidence/W07/logs/matrix-run-final.log`) trên broker
**dùng một lần** (project/container/network/volume/port riêng, credential sinh tự động).
Production `[CHƯA CHẠY]` — chưa tạo tài khoản thật.

### 4.2 Node-RED — `nodered/mypet-flow.json` (43 node)

| Nhóm | Node | Chức năng |
|---|---|---|
| Uplink | `in-telemetry` → `fn-telemetry` | kiểm dữ liệu, `live` vs `retained`, đẩy mức hạt + chart |
| | `in-event` → `fn-event` | toast cảnh báo/phục hồi + dòng lịch sử |
| | `in-ack` → `fn-ack` | máy trạng thái ACK + đối chiếu ACK muộn |
| | `in-status` → `fn-status` → `fn-status-age` | tuổi status (heartbeat 30 s) |
| Downlink | `btn-feed`, `btn-testsched`, `sched-morning`, `sched-evening` → `fn-build-cmd` → `out-cmd` | tạo lệnh; **chặn** nếu thiết bị offline/stale, còn lệnh chưa có phản hồi, hoặc kết quả trước chưa rõ |
| Giám sát | `sweep-tick` → `fn-sweep`, `fresh-tick` → `fn-freshness` | timeout = **chưa biết kết quả**, dữ liệu cũ > 15 s |

`out-cmd` đặt `retain: false` — lệnh cho ăn **không bao giờ** được giữ lại trên broker.

### 4.3 Scheduler và múi giờ

Container chạy **UTC**, mục tiêu là giờ **Asia/Ho_Chi_Minh** (UTC+7). Bảng cron được viết
theo UTC để không phụ thuộc biến môi trường `TZ`:

| Cữ | Cron (UTC) | Giờ Việt Nam |
|---|---|---|
| Sáng | `0 0 * * *` | 07:00 |
| Chiều | `0 11 * * *` | 18:00 |

Không xả bù cữ đã lỡ (D-10). Bằng chứng lịch chạy thật: `[STAGING]` — cron một phút được
triển khai trong bản staging và broker nhận lệnh `source:"schedule"` đúng mốc phút
(`evidence/W07/logs/staging-evidence-20261022.log`). Đây là **đồng hồ Node-RED thật**, không
phải nút bấm gắn nhãn `schedule`.

### 4.4 Hạn dùng, timeout và đối chiếu ACK

| Khái niệm | Giá trị | Ghi chú |
|---|---|---|
| `ttlMs` của lệnh | 30 000 ms (tối đa 120 000) | thiết bị từ chối lệnh quá hạn |
| Ngưỡng timeout phía Node-RED | `ttlMs + 15 000 ms` (grace) | phải **lớn hơn** TTL, nếu không sẽ báo timeout trước khi thiết bị kịp trả lời |
| Ý nghĩa timeout | **chưa biết kết quả** | không phải huỷ, không retry |
| ACK muộn sau timeout | đối chiếu thành `completed_after_timeout` | giữ **cả hai** dòng lịch sử |
| Dọn request | chỉ khi đã kết thúc **và** quá 30 phút | request chưa kết thúc không bao giờ bị xoá |

---

## 5. PHẦN 3 — Dashboard

| Thành phần | Loại node | Nội dung |
|---|---|---|
| Mức hạt | `ui_template` (`tpl-level`) | thanh % + số; dữ liệu không hợp lệ hiện **"SENSOR FAULT (invalid) — mức không xác định"**, **không bao giờ** hiện 0 % |
| Trạng thái | `ui_text` | `IDLE` / `FEEDING` / `FAULT` |
| Cập nhật lúc | `ui_text` | `LIVE` / `LAST-KNOWN` + `seq` + `uptime` |
| Độ tươi dữ liệu | `ui_text` | `LIVE` / `STALE · N s` (ngưỡng 15 s) |
| Tuổi status | `ui_text` | `ONLINE · OK · N s` / `ONLINE · STALE · N s` (ngưỡng 45 s) |
| Chart | `ui_chart` | chỉ nhận mẫu **hợp lệ** |
| Sự kiện | `ui_text` + 2 `ui_toast` | cảnh báo hết hạt / lỗi cảm biến, toast phục hồi |
| ACK | `ui_text` | `requestId -> status (reason)` |
| Lịch sử | `ui_template` (`tpl-history`) | bảng 30 dòng `giờ | loại | mô tả` (cmd/ack/event/stale/blocked) |
| Lệnh bị chặn | `ui_text` | lý do khi nút bị chặn |
| Nút | 2 `ui_button` | "Cho ăn ngay" (manual) và "Chạy lịch test" (schedule) |

**Bảo vệ:** editor có `adminAuth`. **Lưu ý quan trọng (đã kiểm):** `adminAuth` **không** bảo vệ
`/ui` — dashboard trả HTTP 200 khi chưa đăng nhập. Vì vậy dashboard phải **giữ loopback**; nếu
mở cho điện thoại thì phải đặt một proxy có xác thực trước `/ui` (xem §7).

**Bằng chứng:** `[STAGING]` ảnh chụp `evidence/W07/shots/staging-dashboard-desktop.png`
(1440×1000) và `staging-dashboard-phone-390x844.png` (390×844, không tràn ngang).
Nút "Cho ăn ngay" tạo lệnh thật trên broker; ACK hiện đúng trong dashboard.

---

## 6. Hợp đồng MQTT (topic map + payload mẫu)

| Topic | Hướng | QoS | Retain | Payload mẫu |
|---|---|---|---|---|
| `iotmypet27/feeder01/telemetry` | thiết bị → | 1 | **có** | `{"distanceCm":9.0,"levelPct":80.0,"sensorValid":true,"lowFood":false,"state":"IDLE","msgSeq":51,"uptimeS":201}` |
| `iotmypet27/feeder01/event` | thiết bị → | 1 | không | `{"event":"low_food_enter","levelPct":18.2,"msgSeq":52}` |
| `iotmypet27/feeder01/status` | thiết bị → | 1 | **có** | `{"state":"online","uptimeS":200,"msgSeq":50}` (LWT: `{"state":"offline"}`) |
| `iotmypet27/feeder01/ack` | thiết bị → | 1 | không | `{"requestId":"mviennldyjwqlm","status":"completed","reason":"ok","state":"IDLE","levelPct":80.0,"timeSync":true,"msgSeq":60}` |
| `iotmypet27/feeder01/cmd` | Node-RED → | 1 | **không bao giờ** | `{"requestId":"mviennldyjwqlm","action":"feed","source":"manual","issuedAt":1792604871985,"ttlMs":30000}` |
| `iotmypet27/health/ping` | healthcheck | 1 | không | `ping` |

Payload trên là **giá trị thật quan sát được** trong lượt staging (không phải ví dụ bịa).

---

## 7. Bốn kịch bản demo (kịch bản nghiệm thu) — trạng thái

| # | Kịch bản | Cách làm | Trạng thái bằng chứng |
|---|---|---|---|
| 1 | **Bình thường**: mức hạt giảm, cảnh báo hết hạt | đổi khoảng cách HC-SR04 < 20 % → `low_food_enter` → toast + lịch sử | `[STAGING]` (event + toast + history đã chạy). `[CHƯA CHẠY]` với cảm biến Wokwi thật |
| 2 | **Cho ăn thủ công**: bấm nút → servo mở 800 ms → ACK completed | nút "Cho ăn ngay" | `[STAGING]` lệnh + ACK thật trên broker. Chuyển động servo `[CHƯA CHẠY]` |
| 3 | **Theo lịch**: cron 07:00/18:00 VN | inject cron | `[STAGING]` cron một phút đã chạy, lệnh `source:"schedule"` tới broker |
| 4 | **Lỗi / cảnh báo**: cảm biến lỗi giữa chu kỳ xả | nút FAULT hoặc lệnh `x` qua Serial | `[ĐÃ CHẠY]` ở tầng logic (T04: servo vẫn đóng, ACK vẫn tới). `[CHƯA CHẠY]` ở Wokwi |

---

## 8. Điểm đã sửa so với bản nháp 1 (theo Review F-01…F-26)

| Nhóm | Trước | Sau |
|---|---|---|
| Provision | CA copy vào thư mục chưa tạo; EOF treo; `health.opts` hỏi mật khẩu riêng | tạo thư mục trước, fail-closed, `health.opts` dùng đúng mật khẩu tài khoản |
| Firmware | cảm biến lỗi giữa FEEDING ⇒ cửa không đóng; ACK QoS1 chặn trong cửa sổ mở→đóng | giữ FEEDING khi lỗi; toàn bộ publish đi qua outbox, xả ngoài chu kỳ |
| Validation | `ttlMs` 2.5 bị cắt thành 2 ms; `no_time_sync` đánh dấu id | số thực bị **từ chối**; id của `no_time_sync` không bị đánh dấu |
| Flow | lịch sử nhận object; timeout 10 s < TTL 30 s; ACK muộn bị bỏ | lịch sử nhận **mảng dòng**; timeout = TTL + grace; ACK muộn được đối chiếu |
| Flow (mới phát hiện khi staging) | node `json` **stringify** object đã parse ⇒ mọi message bị bỏ | bỏ node `json`, nối thẳng `mqtt in` → hàm |
| TLS Node-RED | `ca: ""` + `certType` thiếu ⇒ rơi về trust store hệ thống | `ca` là **đường dẫn file** + `certType: "files"` + `servername` |
| Build | thư viện không ghim | ghim `espressif32@7.1.3`, `ESP32Servo@3.2.1`, `ArduinoMqttClient@0.1.8`, `ArduinoJson@7.4.3` |
| Harness | hardcode container, restart/kill broker thật, assertion rỗng | tham số hoá, phá huỷ chỉ khi opt-in + nhãn `mypet.disposable`, kiểm chứng âm tính |

---

## 9. Còn thiếu cho bản nộp cuối

| Thiếu | Loại | Cần gì |
|---|---|---|
| Chạy Wokwi thật (compile + TLS + NTP + chu kỳ xả) | Bằng chứng runtime | Token Wokwi + tunnel có hostname trong SAN + gate Review |
| Video demo 4 kịch bản | Deliverable | Quay sau khi Wokwi chạy |
| Ảnh dashboard trên **điện thoại thật** | Deliverable | Người dùng mở URL LAN trên điện thoại |
| Tài khoản thật (CA, 7 user) | Vận hành | Gate Review đóng blocker provisioning |
| Import flow vào `iot-nodered` của người dùng | Vận hành | Gate Review + backup/rollback |
| Số gram / chuyển động cơ khí thật | Bonus (≤ 5 điểm) | Phần cứng thật |

---

## 10. Nguồn tham chiếu

- Workbook giảng viên: `references/Danh_sach_58_de_tai_IoT_Ke_hoach_10_tuan_60h.xlsx`
  (đề tài 27) và `docs/DOI_CHIEU_YEU_CAU_GIANG_VIEN.md`.
- Quyết định: `SOURCE_OF_TRUTH.md` (D-01…D-16).
- Review độc lập: `.agent/tasks/deadline-2026-10-22/REVIEW_LOCAL.md` (F-01…F-26).
- Đóng finding: `FINDING_CLOSURE.md`.
- Bằng chứng Tuần 2: `evidence/W02/` (T2-01…T2-07, 7/7).
- Bằng chứng lượt này: `evidence/W07/` (provision, firmware, flow, build, matrix, staging).
- Wokwi: https://docs.wokwi.com/guides/libraries (ghim phiên bản trong `libraries.txt`).
- Mosquitto 2.1: https://mosquitto.org/man/mosquitto-conf-5.html.
- Node-RED TLS config node đọc CA từ **file**: `@node-red/nodes/core/network/05-tls.js`
  (`fs.readFileSync(n.ca)`), kiểm trong image `nodered/node-red` (v5.0.8) ngày 22/10/2026.
