# THIẾT KẾ 3 PHẦN — DRAFT (IoT MyPet #27)

**Ngày:** 19/10/2026 · **Trạng thái:** bản nháp đầu tiên để Review/góp ý, chưa phải bản nộp.
**Căn cứ:** workbook giảng viên (sheet `Chuẩn kiến trúc 4 tầng`, `Danh sách 58 đề tài` hàng 28,
`Checklist Deliverables`, `Rubric 100 điểm`), `docs/WEEK1_BASELINE.md`, source hiện hành
(`firmware/pet_feeder_esp32/src/main.cpp`, `nodered/mypet-flow.json`, `mosquitto/`),
`evidence/W02`, `evidence/W06`.

**Nhãn trạng thái dùng xuyên suốt tài liệu:**

| Nhãn | Nghĩa |
|---|---|
| `[ĐÃ CHẠY]` | Có bằng chứng chạy trong workspace (log/ảnh/video) |
| `[ĐÃ VIẾT]` | Source/config tồn tại, build/lint pass, **chưa chạy trong mô phỏng Wokwi** |
| `[CHƯA CHẠY]` | Chưa thực hiện; cần môi trường/đường cấp thêm |
| `[ĐỀ XUẤT]` | Thiết kế dự kiến, cần Control/người dùng chốt hoặc cần phép đo |

---

## 0. Ranh giới đã chốt (D-13, D-14) và điều chưa chốt

- **Đã chốt:** broker riêng có quản lý + đăng nhập đầy đủ; broker **và** Node-RED chạy
  trên **laptop**; laptop tắt thì hệ thống dừng (không cần VPS/24-7); giữ ESP32; thùng
  2–2,5 kg; một cửa xả, một chén; không lịch bù khi mất cữ; không lịch cục bộ trên ESP32.
- **Chưa chốt (đang mở, không tự quyết):** đường đi Wokwi → broker trên laptop; phạm vi
  truy cập dashboard (local-only là **giả định staging**, chưa phải quyết định của người dùng);
  tài khoản `nodered` có được quyền publish topic debug hay không (mặc định: **không**).
- **Không được nói quá:** chưa có demo E2E Wokwi; chưa có phần cứng thật; chưa có bằng
  chứng gram; servo timing ≠ lượng hạt.

---

## 1. Ba phần triển khai ↔ bốn tầng IoT

Workbook yêu cầu đủ 4 tầng và ≥1 uplink + ≥1 downlink. Ba phần triển khai (theo ảnh
tham chiếu) **không** map 1–1 với 4 tầng; ánh xạ thật như sau:

| Tầng IoT | Thành phần cụ thể của dự án | Thuộc phần nào |
|---|---|---|
| 1 – Sensing / Physical | HC-SR04 (mức hạt ước tính), nút FEED/FAULT, servo MG996R (cửa xả), LED lỗi; mô phỏng bằng Wokwi | **Phần 1** (toàn bộ) |
| 2 – Network / Connectivity | Wi-Fi (`Wokwi-GUEST` trong mô phỏng; ESP32 thật dùng router nhà) + MQTT vận lý truyền 8883 + TLS; **phía server**: listener TLS + xác thực/ACL của broker | **Phần 1** (client) + **Phần 2** (server half) |
| 3 – Middleware | Mosquitto 2.1.2 (broker: tài khoản theo vai trò, ACL theo topic) + Node-RED (scheduler, rule ngưỡng mức thấp, đối chiếu ACK, lịch sử, cảnh báo) | **Phần 2** (toàn bộ) |
| 4 – Application / Platform | Dashboard Node-RED (gauge mức hạt, chart, trạng thái, độ tưoi dữ liệu, nút Cho ăn ngay, lịch, cảnh báo, log ACK) | **Phần 3** (toàn bộ) |

**Điểm cần nói rõ khi trình bày:** broker nằm ở ranh giới tầng 2/tầng 3 (nó vừa là
điểm vào của mạng vừa là hạ tầng middleware); Node-RED là tầng 3; dashboard là tầng 4.
Không có tầng nào bị bỏ trống: 1 = mô phỏng Wokwi `[ĐÃ CHẠY]` ở mức sensor/actuator
(bằng chứng T2-01…T2-07, 25/09), 2–4 = mô phỏng/môi trường thật trên laptop.

---

## 2. Sơ đồ tổng thể (nguồn Mermaid, chỉnh sửa được)

```mermaid
flowchart LR
  subgraph P1["PHẦN 1 — THIẾT BỊ (Wokwi / ESP32)"]
    HC["HC-SR04<br/>mức hạt 5–25 cm"]
    BTN["Nút FEED / FAULT"]
    ESP["ESP32 DevKit 30P<br/>fw: pet_feeder_esp32/src/main.cpp"]
    SRV["Servo MG996R<br/>0°/90°, 800 ms"]
    LED["LED lỗi (GPIO2)"]
    HC -->|"TRIG D18 / ECHO D19"| ESP
    BTN -->|"D27 FEED, D26 FAULT"| ESP
    ESP -->|"PWM D23"| SRV
    ESP --> LED
  end

  subgraph P2["PHẦN 2 — MQTT / SERVER (trên laptop)"]
    BRK["Mosquitto 2.1.2 (Docker)<br/>listener 8883 TLS · ACL theo vai trò<br/>iotmypet27/feeder01/*"]
    NR["Node-RED (Docker iot-nodered)<br/>scheduler · rule · ACK correlation<br/>history · alert"]
    BRK <--> NR
  end

  subgraph P3["PHẦN 3 — ỨNG DỤNG"]
    DASH["Dashboard Node-RED /ui<br/>gauge · chart · nút · lịch · cảnh báo"]
  end

  ESP -->|"TLS 8883 · uplink<br/>telemetry/event/status/ack"| BRK
  BRK -->|"TLS 8883 · downlink<br/>cmd (không retained)"| ESP
  NR --> DASH
  BRK --> NR
```

Nguồn: `docs/THIET_KE_3_PHAN_DRAFT.md` (bản này). Sơ đồ tổng thể **không** vẽ MySQL,
dịch vụ auth tự viết hay analytics — những thứ đó chỉ có trong ảnh tham chiếu của bài
thủy canh và không nằm trong phạm vi đề tài 27.

---

## 3. PHẦN 1 — Thiết bị (Device)

### 3.1 Linh kiện và chân (theo `main.cpp` + `simulation/wokwi_v2/diagram.json`)

| Tín hiệu | Chân ESP32 | Linh kiện | Ghi chú |
|---|---|---|---|
| Ultrasonic TRIG | GPIO18 (output) | HC-SR04 | 5 cm = đầy, 25 cm = rỗng |
| Ultrasonic ECHO | GPIO19 (input) | HC-SR04 | **Bản thật: Echo 5 V → phải chia áp xuống 3,3 V** (điện trở) |
| Servo PWM | GPIO23 | MG996R | 0° = đóng, 90° = mở, giữ mở 800 ms |
| Nút FEED | GPIO27 (INPUT_PULLUP) | nút nhấn | sườn nhấn LOW sau debounce 35 ms |
| Nút FAULT | GPIO26 (INPUT_PULLUP) | nút nhấn | bật/tắt lỗi cảm biến giả lập |
| LED lỗi | GPIO2 (output) | LED + trở | HIGH khi state = FAULT |
| Nguồn servo | VIN / 5 V | adapter 5 V 3 A | **chung GND với ESP32**; không lấy 5 V từ pin 3V3 |
| Wi-Fi | — | `Wokwi-GUEST` (mô phỏng) | bản thật: SSID nhà + mật khẩu (không nhúng vào repo) |
| MQTT | — | `mypet-mqtt:8883` TLS | user `feeder01`, CA riêng nhúng từ `provision.sh fw-header` |

### 3.2 Logic thiết bị (giữ nguyên hành vi W2, đã có bằng chứng)

| Hành vi | Ngưỡng/giá trị | Bằng chứng |
|---|---|---|
| Quy đổi mức hạt | `levelPct = 100 × (25 − d)/(25 − 5)`, kẹp 0–100 | `[ĐÃ CHẠY]` T2-01…T2-04 (25/09) |
| Cảnh báo mức thấp | bật khi < 20 %, tắt khi ≥ 25 % (chống bật/tắt liên tục) | `[ĐÃ CHẠY]` T2-03 |
| Chặn xả khi hết hạt | `levelPct ≤ 5 %` → từ chối, lý do `food_level_at_or_below_5_percent` | `[ĐÃ CHẠY]` T2-04 |
| Lỗi cảm biến | echo timeout/ngoài 2–400 cm → state FAULT, LED sáng, chặn FEED | `[ĐÃ CHẠY]` T2-05 (kiểm mức chân, **chưa có video LED**) |
| Chu kỳ cấp hạt | servo 90° → 800 ms → 0°, `accepted` → `completed` | `[ĐÃ CHẠY]` T2-06 (Serial; **chưa đo góc servo**) |
| Chống lặp nút | 1 nhấn = 1 chu kỳ (debounce + chặn khi không IDLE) | `[ĐÃ CHẠY]` T2-07 (giới hạn: một lần thử giữ nút) |
| Telemetry | mỗi 5 s, `retained`, kèm `msgSeq`, `uptimeS` | `[ĐÃ VIẾT]` (build pass) |
| Lệnh từ xa | nhận `cmd`, kiểm `requestId`/dedup 20 ID/TTL, trả ACK | `[ĐÃ VIẾT]` |
| Chặn lệnh retained | `messageRetain()` → bỏ qua, không kích hoạt | `[ĐÃ VIẾT]` |
| Chặn lệnh khi chưa đồng bộ giờ | `no_time_sync` (NTP cũng là đồng hồ kiểm hạn chứng thư) | `[ĐÃ VIẾT]` |
| Bảo mật mạng | TLS bắt buộc, CA riêng, không `setInsecure` | `[ĐÃ VIẾT]` (build pass) |

### 3.3 Rủi ro thiết bị đã biết (chưa xử lý bằng phần cứng)

- Servo trong Wokwi **không** mô phỏng tải hạt: `ACTION completed` chỉ chứng minh
  chu kỳ điều khiển, **không** chứng minh cửa đóng hay gram rơi.
- Chân Echo 5 V của HC-SR04 cần chia áp khi dùng bo thật (nằm trong BOM, chưa lắp).
- Sụt áp khi servo kéo tải → cần đo nhánh 5 V và 3,3 V lúc khởi động (chưa đo).

---

## 4. PHẦN 2 — MQTT / Server trên laptop

### 4.1 Broker (Mosquitto 2.1.2, Docker) — `[ĐÃ CHẠY]` với credential tạm, `[ĐỀ XUẤT]` cho production

- Image ghim digest `eclipse-mosquitto@sha256:38c0da4f…`; listener **duy nhất** 8883,
  TLS, `allow_anonymous false`; **không** mở 1883; bind loopback `127.0.0.1`.
- Xác thực + phân quyền: plugin `password_file` + `acl_file` (đúng version 2.1).
- Bảng vai trò (nguồn `mosquitto/config/acl`):

| Tài khoản | Publish | Subscribe | Mục đích |
|---|---|---|---|
| `feeder01` | `feeder01/{telemetry,event,ack,status}` | `feeder01/cmd` | thiết bị — không thể ra lệnh, không giả mạo thiết bị khác |
| `nodered` | `feeder01/cmd` | 4 topic uplink của `feeder01` | Node-RED — không publish debug (mặc định) |
| `observer` | *(không có quyền nào)* | `iotmypet27/#` | CLI quan sát, read-only |
| `testpub` | `iotmypet27/debug/#` | `iotmypet27/debug/#` | publisher test, chỉ bật khi cần |
| `feedertest` / `testcmd` | `testbed/feederT1/...` | `testbed/feederT1/cmd` | feeder + publisher **cô lập** cho test lệnh/retained |
| `healthcheck` | `iotmypet27/health/ping` | — | healthcheck container, file 0600, không lộ argv |

- Kết quả kiểm chứng (ephemeral, credential tạm đã hủy): 15/15 ca pass —
  anon/sai-mật-khẩu bị chặn, publish trái phép bị broker trả reason code
  `Not authorized` (MQTT v5), subscriber không nhận tin bị cấm, sai CA/sai hostname
  fail TLS, LWT bắn khi client chết bất thường, restart giữ retained và **không**
  có retained lệnh, SIGKILL → không will ma, dịch vụ phục hồi. Nguồn:
  `evidence/W06/matrix-ephemeral-20261019.log`.

### 4.2 Node-RED (container `iot-nodered`) — `[ĐÃ VIẾT]` (file), `[CHƯA CHẠY]` (runtime MyPet)

- Tái dùng container + `node-red-dashboard@3.6.6` đang có; **không** cài lại, **không**
  đụng tab coursework `flow_01`.
- File `nodered/mypet-flow.json` (42 node, tab `MyPet`): 4 node `mqtt in` (telemetry,
  event, ack, status) → json → function; `mqtt out` lệnh (`retain: false`); 2 cron
  lịch + 2 nút (manual / test lịch); function đối chiếu ACK (accepted **không**
  phải trạng thái kết thúc, completed/rejected kết thúc, timeout = kết quả **không
  rõ**, không tự retry); freshness 5 s (STALE > 15 s, retained ≠ dữ liệu live); cảnh
  báo mức thấp/lỗi cảm biến; lịch sử 30 dòng.
- Broker node trong flow trỏ `mypet-mqtt:8883` + `tls-config` (để trống `ca` = fail
  closed; người dùng dán CA riêng khi import). **Chưa import vào runtime.**

### 4.3 Scheduler và múi giờ (điểm dễ sai khi trình bày)

- Node-RED chạy trong container: `docker exec iot-nodered date` → **UTC**. Vì vậy cron
  `00 07` và `00 18` là **07:00/18:00 giờ container = 14:00 VN và 01:00(+1) VN**,
  **không** phải 07:00/18:00 giờ Việt Nam. Sửa bằng cách đổi cron sang
  `00 14`/`00 01` (giờ VN = UTC+7) **hoặc** đặt `TZ=Asia/Ho_Chi_Minh` cho container.
  Trạng thái: **cần Control chốt cách nào** trước khi demo lịch.
- **Không bù cữ:** nếu Node-RED tắt/mất mạng đúng giờ lịch, cữ đó **mất**, không
  xả bù khi khởi động lại. Node-RED **không** xếp hàng lệnh khi broker không với
  tới (lệnh phát ra lúc broker down không tồn tại để phát lại).
- Laptop tắt ⇒ broker + Node-RED dừng ⇒ **không có lịch chạy** ⇒ người dùng phải
  bật máy trước giờ lịch. Đây là hệ quả trực tiếp của D-14, ghi rõ trong báo cáo.

---

## 5. PHẦN 3 — Dashboard (Node-RED Dashboard)

| Thành phần | Nội dung | Nguồn dữ liệu | Trạng thái |
|---|---|---|---|
| Gauge "Mức hạt" | 0–100 %, **null** khi cảm biến lỗi (không hiện 0 %) | telemetry | `[ĐÃ VIẾT]` |
| Chart "Lịch sử mức hạt" | đường theo thời gian, giữ 1 h | telemetry | `[ĐÃ VIẾT]` |
| Ô trạng thái | `IDLE` / `FEEDING` / `FAULT` / `SENSOR FAULT (invalid)` | telemetry | `[ĐÃ VIẾT]` |
| Ô độ tươi dữ liệu | `LIVE · seq N · uptime Xs` / `LAST-KNOWN` / `STALE · Ns` / `NO DATA` | freshness 5 s | `[ĐÃ VIẾT]` |
| Nút "Cho ăn ngay" | sinh lệnh có `requestId`, `issuedAt`, `ttlMs=30000` | nút → cmd | `[ĐÃ VIẾT]` |
| Nút "Chạy lịch test" | mô phỏng lịch (`source=schedule`) | nút → cmd | `[ĐÃ VIẾT]` |
| Toast cảnh báo | `low_food_enter`, `sensor_fault`; phục hồi `low_food_recovered` | event | `[ĐÃ VIẾT]` |
| Ô ACK gần nhất | `requestId → status (reason)` | ack | `[ĐÃ VIẾT]` |
| Ô timeout | danh sách requestId hết 10 s chưa có ACK kết thúc | sweep | `[ĐÃ VIẾT]` |
| Bảng lịch sử | 30 dòng: cmd / ack / event / stale | flow context | `[ĐÃ VIẾT]` |

**Quyền truy cập dashboard:** hiện **giả định staging** là local-only (`http://localhost:1880/ui`,
editor có adminAuth sẵn). Editor login **không** chứng minh dashboard được bảo vệ; nếu
người dùng muốn xem từ xa thì phải chốt cơ chế (reverse proxy + auth, hoặc chỉ local)
trước khi demo. `[ĐỀ XUẤT]` — Control quyết định.

---

## 6. Hợp đồng MQTT (topic map + payload)

| Topic | Chiều | QoS | Retained | Payload mẫu |
|---|---|---|---|---|
| `iotmypet27/feeder01/telemetry` | ESP32 → broker → Node-RED | 1 | **có** (last-known) | `{"distanceCm":15.2,"levelPct":49.1,"sensorValid":true,"lowFood":false,"state":"IDLE","msgSeq":412,"uptimeS":1830}` |
| `iotmypet27/feeder01/event` | ESP32 → Node-RED | 1 | không | `{"event":"low_food_enter","levelPct":13.5,"msgSeq":413}` |
| `iotmypet27/feeder01/status` | ESP32 → Node-RED | 1 | **có** | `online` (birth) / `offline` (LWT) |
| `iotmypet27/feeder01/cmd` | Node-RED → ESP32 | 1 | **không (bắt buộc)** | `{"requestId":"a3f9-01","action":"feed","source":"manual","issuedAt":1760930400000,"ttlMs":30000}` |
| `iotmypet27/feeder01/ack` | ESP32 → Node-RED | 1 | không | `{"requestId":"a3f9-01","status":"completed","reason":"ok","state":"IDLE","levelPct":48.7,"timeSync":true,"msgSeq":420}` |

**Vòng đời ACK** (đã kiểm bằng function test 7/7, `evidence/W06/function-tests-20261019.log`):
`pending` → `accepted` (**không** kết thúc) → `completed` | `rejected` (kết thúc) ·
nếu mất `completed` sau `accepted` quá 10 s → `timeout` (kết thúc, **kết quả không rõ**,
không tự retry). ACK đến muộn/đến lỗi thứ tự không được ghi đè trạng thái kết thúc.
`requestId` là **metadata đối chiếu**, không phải chữ ký; xác thực và phân quyền do
broker (TLS + ACL) thực hiện. TTL mặc định 30 s, trần 120 s; lệnh thiếu/sai kiểu
`issuedAt`/`ttlMs` bị từ chối `malformed`; lệnh quá hạn bị từ chối `expired`.

---

## 7. Bốn kịch bản demo (kịch bản nghiệm thu) — trạng thái

| # | Kịch bản | Luồng | Kỳ vọng | Bằng chứng hiện có |
|---|---|---|---|---|
| K1 | Xem mức hạt | HC-SR04 → telemetry → gauge/chart | số % đúng, có `LIVE`/seq | `[CHƯA CHẠY]` (cần firmware Wokwi ↔ broker) |
| K2 | Cho ăn thủ công | nút → cmd → servo 1 chu kỳ → ack | đúng **một** chu kỳ, ACK `completed` | `[CHƯA CHẠY]` |
| K3 | Lịch 07:00/18:00 | cron → cmd → servo | 1 chu kỳ đúng giờ (sau khi chốt múi giờ) | `[CHƯA CHẠY]` |
| K4 | Mức thấp → cảnh báo → nạp lại | telemetry/event → toast | cảnh báo < 20 %, hết ≥ 25 % | `[CHƯA CHẠY]` |
| K5 | Lỗi cảm biến | FAULT → event + state | `sensor_fault`, gauge null, lệnh bị từ chối | `[CHƯA CHẠY]` |
| K6 | Lệnh trùng / quá hạn / retained | cmd lặp `requestId` | không có chu kỳ thứ hai, ACK `duplicate`/`expired` | `[CHƯA CHẠY]` |
| K7 | Mất mạng / restart | broker restart, thiết bị offline | `offline` → `online`, dữ liệu `STALE`, **không** xả ngoài ý muốn | `[ĐÃ CHẠY]` một phần ở tầng broker (T13a/T13b); chưa có thiết bị thật |

---

## 8. Điểm chưa giải quyết được trong kiến trúc laptop (đánh dấu, không bịa)

**Đường Wokwi → broker trên laptop: `[CHƯA CHẠY]`, cần quyết định của người dùng.**

| Hướng | Điều kiện | Chi phí | Ghi chú |
|---|---|---|---|
| Wokwi **Private Gateway** (chạy trên máy) | gói Wokwi trả phí; browser ≠ Safari; CLI headless **không** dùng được private gateway | trả phí theo gói | chưa xác minh quyền của tài khoản người dùng |
| Tunnel TCP tạm thời (laptop → public host:port) | người dùng tự chạy 1 tiến trình; server cert phải khai hostname của tunnel; TLS bắt buộc | thường miễn phí (giới hạn sử dụng) | **công cố** (cổng công khai) → giảm rủi ro bằng TLS + per-user auth + credential testbed; tháo sau M-test; **không** phải thiết kế vận hành cuối |
| Mô phỏng thiết bị chạy **cục bộ** (không qua Wokwi) | cần viết mock client giống firmware | 0 | **không** thay thế E2E Wokwi trong bài nộp; chỉ dùng để kiểm thử tầng 2–4 |

Quyết định này thuộc Control/người dùng; Implement **không** tự mua gói, **không**
tự bật tunnel, **không** tự đổi sang broker công cộng.

---

## 9. Còn thiếu cho bản nộp cuối (theo checklist workbook)

| Deliverable | Trạng thái | Cần làm gì |
|---|---|---|
| Source ESP32 | `[ĐÃ VIẾT]` | có sẵn; cần bản build pass kèm log |
| Sơ đồ 4 tầng | bản nháp ở §1–2 | vẽ bản trình bày (PNG) từ Mermaid; gắn nhãn trạng thái |
| Wiring/circuit | sơ đồ Wokwi V2 có | vẽ wiring bản thật (chân Echo 5 V → 3,3 V, chung GND) |
| Node-RED flow export | `[ĐÃ VIẾT]` | chốt broker/TLS/CA rồi **import** + deploy + ảnh |
| MQTT topic map | §6 | khớp sau khi chốt endpoint |
| Application/dashboard | `[ĐÃ VIẾT]` | import flow, chụp ảnh/video dashboard |
| Simulation bắt buộc | `[ĐÃ CHẠY]` (W2) + `[ĐÃ VIẾT]` (V2) | chạy V2 thật, lưu log + video |
| Video demo | chưa có | quay K1–K5 (bình thường + cảnh báo/lỗi) |
| Báo cáo kỹ thuật | chưa có | gộp tài liệu này + BOM + test report |
| Slide/poster | bản cũ tồn tại | cập nhật theo trạng thái thật (tránh nói "đã chạy" cho phần chưa chạy) |
| Hardware bonus | chưa có | tuỳ chọn, tối đa 5 điểm |

---

## 10. Nguồn tham chiếu

- Workbook: `references/Danh_sach_58_de_tai_IoT_Ke_hoach_10_tuan_60h.xlsx` — sheet
  `Chuẩn kiến trúc 4 tầng` (yêu cầu pass: simulation + 4 tầng + ≥1 uplink + ≥1
  downlink), `Danh sách 58 đề tài` hàng 28 (đề tài 27, N11), `Checklist Deliverables`
  (12 dòng), `Rubric 100 điểm` (Simulation 20 / 4 tầng 25 / Automation 20 /
  Application 15 / Demo 10 / Báo cáo 10; hardware bonus ≤ 5).
- Wokwi docs: `docs/guides/esp32-wifi.md` (Public vs Private Gateway;
  `host.wokwi.internal` chỉ dùng với Private Gateway; CLI headless dùng Public
  Gateway) — đọc 19/10/2026.
- Mosquitto 2.1.2: `mosquitto.org/documentation/authentication-methods/`,
  `mosquitto.org/man/mosquitto-conf-5.html`; hành vi log denial mức DEBUG đã đối
  chiếu source tag `v2.1.2` (`src/handle_publish.c`, `src/handle_subscribe.c`).
- Bằng chứng trong workspace: `evidence/W02/*` (W2), `evidence/W04/*` (Node-RED 17/10),
  `evidence/W06/*` (broker local + function test), `firmware/pet_feeder_esp32/src/main.cpp`,
  `nodered/mypet-flow.json`, `mosquitto/config/acl`.
