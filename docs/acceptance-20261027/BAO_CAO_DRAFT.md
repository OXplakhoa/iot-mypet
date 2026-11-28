# BÁO CÁO ĐỒ ÁN — IoT MyPet #27 (bản nháp 10 tuần)

**Trạng thái:** DRAFT để rà soát, chưa phải bản nộp cuối. Ngày 27/10/2026.
**Nguồn:** `SOURCE_OF_TRUTH.md` (D-01…D-22), `TASK.md`, packet `docs/acceptance-20261027/`.
**Ranh giới bằng chứng:** kết quả production/testbed/simulated được ghi đúng nhãn; không có
hardware, gram thật, Telegram thật hoặc `MANUAL_PASS` trong tài liệu này.

## 1. Tóm tắt

IoT MyPet #27 là máy cho thú cưng ăn theo lịch hoặc lệnh, có cảm biến ước tính mức hạt, cửa xả
servo, MQTT/TLS, Node-RED và dashboard. Bản hiện tại chứng minh được vòng đời lệnh–ACK–lịch sử
trên **Wokwi simulated ESP32**, broker TLS thật, Node-RED thật và SQLite; chưa có phần cứng cơ khí
thật và chưa có số gram thật.

**Kết quả nổi bật:**
- Production live row: `mvq8kebbsuvpi6` accepted → completed; `mvq8hfzp9nc8rt` rejected/expired
  (guard evidence); DB **2 commands/2 cycles**, completed cycle `dispensed_g NULL`,
  `mass_status not_reported`.
- Dashboard production: Hôm nay **1 cữ · — · thiếu 1**; 7 ngày **1 cữ · — · thiếu 1 · trễ 0**.
- Wokwi testbed E2E: 2 lần **30/30 PASS**, một cữ completed.
- Real Node-RED trial: **109/109 checks**; S3B.2: **240/240 assertions**; S3B: **174/174**.
- Port A Lịch sử cân production đã promote (`3012a90f…`, 132 node); Port B candidate per-cycle + source
  **Review PASS WITH INFO; delta PASS** (F1/F2/F3 fixes, tests **29/29 + 14/14**), chưa promote.

## 2. Bài toán và phạm vi

Người nuôi cần cấp hạt khô theo lịch/lệnh, xem mức hạt ước tính và nhận cảnh báo khi sắp hết.
Bản đầu:
- một thùng, một cửa xả, một chén; cấp lượng tổng, không nhận diện từng thú cưng;
- ESP32 + HC-SR04 + servo + nút FEED/FAULT + LED;
- Wi-Fi + MQTT/TLS; Node-RED là nơi giữ lịch/rule/lịch sử; dashboard là ứng dụng;
- laptop chạy broker + Node-RED; tắt laptop thì hệ thống dừng, không xả bù (D-10/D-14);
- phần cứng là bonus, không thay điều kiện mô phỏng/4 tầng.

**Ngoài phạm vi:** nhận diện từng con, thức ăn ướt, camera, chạy lịch độc lập trên ESP32, tự xác
nhận cửa đóng/kẹt, và mọi claim gram khi chưa có load cell/HX711 hiệu chuẩn.

**D-22 (UI):** chọn Hướng C — Warm Tech Hybrid; Port A Lịch sử cân aggregate đã promote production;
Port B per-cycle + source là candidate, Review PASS WITH INFO/delta PASS, chưa promote. Dashboard
giữ Node-RED Dashboard 3.6.6; Port B chỉ mở rộng ledger/source, không đổi schema production trong
báo cáo này.

## 3. Kiến trúc 4 tầng

```text
HC-SR04 / nút / servo / LED → ESP32 → Wi-Fi → MQTT/TLS 8883 → Mosquitto
  → Node-RED (schedule, guard, ACK, SQLite history) → Dashboard → người vận hành
                                                      ↑
                                      click "Cho ăn ngay" / lịch
```

| Tầng | Thành phần | Bằng chứng |
|---|---|---|
| 1 Physical/Perception | HC-SR04, nút, servo, LED, ESP32 | Wokwi V2, testbed serial/E2E; không hardware |
| 2 Network | Wi-Fi, TLS 8883, auth/ACL | testbed + production Wokwi row |
| 3 Middleware | Mosquitto 2.1.2, Node-RED 5.0.8, SQLite | production flow 3012a90f, 132 node; DB 2/2 |
| 4 Application | Dashboard 3.6.6, Port A history | production live screenshot, `/ui` 200 |

Chi tiết: `KIEN_TRUC_4_TANG.md`.

## 4. Thiết bị và firmware

- Chân: HC-SR04 TRIG D18/ECHO D19; servo D23; nút FEED D27; nút FAULT D26; LED D2.
- Firmware tách `feed_controller.h` (state machine, guard, dedup), `cmd_parser.h` (JSON/int
  validation), `mqtt_outbox.h` (không chặn cửa sổ servo), `main.cpp` (Wi-Fi/MQTT/NTP/vòng lặp).
- Mở servo 800 ms; ACK accepted xếp outbox trước, outbox chỉ xả khi không FEEDING; lỗi cảm biến
  giữa chu kỳ không hủy việc đóng cửa.
- Lệnh retained bị bỏ; requestId trùng bị từ chối; không auto-retry; `issuedAt/ttlMs` là số nguyên.
- Wokwi RTC không theo wall clock; testbed dùng clock-align stage-only. Production live dùng
  temporary shim `prod-clock-align` rồi **gỡ**, final flow `3012a90f…`.

**Không có HX711/load cell trong cycle hiện tại**, nên không có gram thật.

## 5. MQTT, broker và bảo mật

- Production topics: `iotmypet27/feeder01/{telemetry,event,status,ack,cmd}`; testbed tách
  `iotmypet27/testbed/feederT1/*`.
- `status` retained; `telemetry` last-known; `cmd` **không retained**.
- ACL: `feeder01` chỉ ghi 4 uplink/read cmd; `nodered` chỉ read uplink/write cmd; `observer` read-only;
  testbed accounts tách.
- TLS 8883, password + ACL; không anonymous; không expose 1880.
- Timeout = UNKNOWN, không retry; late ACK tạo `completed_after_timeout`; lỗi/expired được giữ.

Chi tiết: `MQTT_TOPIC_MAP.md`. Production evid: `PRODUCTION_LIVE_ROW.md`.

## 6. Middleware, lịch và lịch sử

- Node-RED production 5.0.8, 132 node; Port A Lịch sử cân đã promote.
- Scheduler UTC `0 0 * * *` / `0 11 * * *` = 07:00/18:00 VN; runtime UTC; không catch-up.
- History writer một transaction/lần: BEGIN IMMEDIATE → prepared SQL → read-back → COMMIT/ROLLBACK;
  lỗi SQL đi qua core Catch.
- DB production `/data/mypet/history.sqlite`: `commands`/`cycles`; NULL gram khi thiếu số đo.
- Port A aggregate ngày/giờ; Port B candidate per-cycle + source đã **Review PASS WITH INFO**
  (`REVIEW_PORTB.md`) và **delta PASS** sau P3 (`REVIEW_PORTB_DELTA.md`); F1 router outputs=24,
  F2 migrate guard apply-twice, F3 actual writer/router/range-rows dispatch 14/14; vẫn **chưa
  promote/deploy migration production**.

## 7. Ứng dụng

- Dashboard MyPet: mức hạt/trạng thái/độ tươi/ACK/lịch sử/nút feed.
- Port A production: bảng ngày/giờ, số căn phải, “—” + chip thiếu số đo, caption/scope, mobile.
- Production live: Hôm nay 1 cữ —; 7 ngày 1 cữ —; không hiển thị 0 g giả.
- Ảnh: `evidence/portA-production-live-20261027.jpg` (SHA-256 `cd7cf107…`).

## 8. Kiểm thử và bằng chứng

| Hạng mục | Kết quả | Bằng chứng | Giới hạn |
|---|---|---|---|
| Wokwi testbed E2E | 30/30, 2 lần | `work/wokwi-e2e-20261026/evidence/wokwi-cycle-20261027-1005-align-final.json` | testbed, không hardware |
| Real Node-RED trial | 109/109 | `work/trial-nodered-20261026/evidence/final-trial.json` | temp userDir, không production |
| S3B.2 concurrency | 240/240 | `work/history-s3b2-20261026/evidence/final-run.json` | test-flow isolated |
| S3B runtime | 174/174 | `work/history-s3b-20261026/` | test-flow isolated |
| Production live row | completed + rejected expired; DB 2/2 | `evidence/PRODUCTION_DEMO_ROW_20261027.json` | Wokwi simulated, shim removed |
| Port A UI | render production live | `evidence/portA-production-live-20261027.jpg` | empty/one row; no hardware |
| Port B candidate | 29/29 + 14/14 | `work/portb-20261027/evidence/` | isolated; runtime final hop residual; chưa promote |

Các suite/evidence cũ không thay thế nhau; nhãn production/testbed/simulated được giữ.

## 9. Kết quả production và giới hạn

- Final production flow `3012a90f…` 132 node, không còn shim; production source `b4c00740…`.
- Completed row `mvq8kebbsuvpi6`; rejected expired `mvq8hfzp9nc8rt`; DB 2/2.
- Không hardware, không gram thật, không servo/cửa thật, không manual acceptance.
- Wokwi simulated ESP32, không phải thiết bị thật; tunnel/device phải có cho lần live khác.
- Dashboard loopback, chưa phone/LAN/auth front; Telegram chưa có bằng chứng gửi thật.
- Lịch 07:00/18:00 mới là contract/clock test, chưa quan sát đúng giờ thật.
- Port B đã Review PASS WITH INFO + delta PASS nhưng **chưa promote**; residual runtime final hop
  (router port 23 → sqlite node live) chưa chạy; P3 mobile/contrast/range cap chưa làm.

## 10. Bài học và việc tiếp

1. Tách state machine/parser khỏi Arduino giúp test host; giữ outbox ngoài cửa sổ servo.
2. Không dùng ACK làm gram; NULL/`—` là trung thực.
3. MQTT QoS1 + requestId/dedup + retained guard giải quyết lặp lệnh; timeout là UNKNOWN.
4. Clock Wokwi khác wall clock: shim stage/temporary phải ghi rõ và gỡ; không sửa production source.
5. Production evidence cần flow hash/DB row/ảnh; suite isolated chỉ là bước đệm.
6. Việc tiếp: quay video; chốt báo cáo/slide; quyết định promotion Port B; P3; hardware/measurement.

## 11. Phụ lục — đường dẫn

- Kiến trúc: `KIEN_TRUC_4_TANG.md`; MQTT: `MQTT_TOPIC_MAP.md`; wiring: `WIRING.md`.
- Checklist: `CHECKLIST_10_DELIVERABLES.md`; AC/rubric: `AC_RUBRIC_MAP.md`.
- Production live: `PRODUCTION_LIVE_ROW.md`; demo: `DEMO_3_RUNS.md`; Q&A: `QA_THANH_VIEN.md`.
- Step 3 plan: `STEP3_PLAN.md`; packet index: `README.md`.
- Port B Review: `../upgrade-mass-history-20261024/REVIEW_PORTB.md`, `REVIEW_PORTB_DELTA.md`.
