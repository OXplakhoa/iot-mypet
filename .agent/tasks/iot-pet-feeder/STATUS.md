# Trạng thái — IoT Pet Feeder #27

### 2026-10-27 13:35 — User defers slide/video; hard stop passed

- Người dùng nói slide/quay video **chưa cần bàn tới vội**; không coi là blocker hiện tại, không dồn thêm thời gian vào đó.
- Hard stop 13:30 đã qua; Implement đang idle, một task Port B stage gửi sau hard stop đã bị abort trước khi chạy, không có file/thay đổi mới.
- Trạng thái kỹ thuật giữ nguyên: production 3012a90f, DB 2/2 (1 completed + 1 rejected guard), dashboard 1 cữ · — · thiếu 1; Port B candidate tests 29/29 + dispatch 14/14, Review PASS WITH INFO + delta PASS, chưa promote; hardware mới ở plan.
- Việc tiếp khi có lượt mới: quyết định Port B stage integration/promotion hoặc hardware/BOM; slide/video để sau.

### 2026-10-27 12:45 — Checkpoint 3 bước (software/docs done)

- **Bước 1 — production data:** Wokwi simulated device trên production topics đã tạo command mvq8kebbsuvpi6 accepted→completed; DB production 2 commands/2 cycles (1 completed + 1 rejected expired guard); dashboard production **Hôm nay 1 cữ · — · thiếu 1**, 7 ngày 1 cữ · — · thiếu 1 · trễ 0. Review độc lập **PASS** (REVIEW_PRODUCTION_DEMO.md). Temp clock-align b36d0c10 đã restore flow gốc 3012a90f (132 node); không hardware/grams.
- **Bước 2 — hồ sơ môn học:** packet docs/acceptance-20261027/ có 13 file + manifest 13/13; BAO_CAO_DRAFT.md và SLIDE_DRAFT.md (11 slide + speaker notes) đã có; CHECKLIST 10 deliverables ghi rõ video/ bản cuối báo cáo/slide/poster còn lại; work/wokwi-prod manifest 7/7. Không claim manual/hardware/Telegram.
- **Bước 3 — Port B:** candidate isolated work/portb-20261027/ 133 node (source 3012a90f), migration source + range-rows + writer; tests 29/29 + dispatch 14/14; Review **PASS WITH INFO**, delta Review **PASS**; P3 F1/F2/F3 đã đóng. Chưa migrate/promote production; hardware/P3 còn plan.
- Implement dừng lúc 12:44 sau khi xong software/docs; không tạo việc giả để chạy tới 13:30. Production flow 3012a90f, healthy; /ui 200, /settings 401. Không MANUAL_PASS; video, bản cuối báo cáo/slide/poster, Q&A và hardware/gram vẫn là việc tiếp.

### 2026-10-27 12:25 — Production demo row thật

- Wokwi simulated ESP32 trên đúng production topics iotmypet27/feeder01/* qua TLS tunnel; lệnh production mvq8kebbsuvpi6 **accepted → completed**; serial có ACTION accepted/completed. Dashboard production: **Hôm nay: 1 cữ · — · thiếu 1**, **7 ngày: 1 cữ · — · thiếu 1 · trễ 0**.
- Vì RTC Wokwi lệch, production flow tạm thêm node clock-align (133 node, hash b36d0c10…), chạy một cữ rồi **restore flow gốc 3012a90f (132 node)**; không còn shim. Firmware source b4c00740… giữ nguyên; temp build chỉ thêm yield 10 ms.
- DB production: **2 commands / 2 cycles** — 1 completed (mvq8kebbsuvpi6) + 1 rejected expired (mvq8hfzp9nc8rt, guard evidence). Completed cycle dispensed_g null, mass_status=not_reported. Không seed SQL, không fake ACK.
- Evidence: evidence/PRODUCTION_DEMO_ROW_20261027.json, portA-production-live-20261027.jpg; temp flow copy work/production-demo-20261027/prod-clock-align-flow.json. Production flow final 3012a90f, /ui 200, /settings 401, MQTT connected, healthy.
- Review độc lập production demo: **PASS** (REVIEW_PRODUCTION_DEMO.md); P3 duy nhất là hậu tố serial path .log → .out.log, đã sửa trong evidence. Không P1/P2.
- Giới hạn: Wokwi simulated device, không hardware/gram; clock-align là test scaffold, đã restore. Bước 2 hồ sơ môn học Implement đang soạn; bước 3 Port B/P3/hardware chưa bắt đầu.

### 2026-10-27 12:00 — Port A promoted lên production

- Review độc lập Port A: **PASS WITH INFO**; P2-1 đính chính baseline, P2-2 khôi phục auto-refresh 30 s; delta Review **PROMOTE** (5-node delta, tick byte-identical base-126). Report REVIEW_PORTA.md + REVIEW_PORTA_DELTA.md.
- Production flow /data/flows.json từ **6f9581f2… → 3012a90f…** (132 node); backup /Users/khoado/IoT_MyPet_backups/portA-20261027-114840 (flows cũ 6f9581f2). Workspace base real-flows-range-ui-fixed.json cũng đã cập nhật 3012a90f; bản cũ giữ ở work/portA-20261027/real-flows-range-ui-fixed-pre-portA-6f9581f2.json.
- Runtime: iot-nodered healthy, /ui 200, /settings 401, 132 node, MQTT connected iotmypet27-nodered-02@mypet-mqtt:8883; DB production **0 commands / 0 cycles**, batch 2 auto-refresh 30 s chạy; bảng production hiện empty state **Hôm nay 0 cữ · — · thiếu 0** và **7 ngày 0 cữ · — · thiếu 0 · trễ 0**.
- Ảnh production: evidence/portA-production-summary-20261027.jpg, portA-production-history-20261027.jpg. Ảnh stage có 1 cữ thật: evidence/portA-stage-history-20261027.jpg. Không gửi feed; không đổi SQL/schema/feed/MQTT; font PASS 178/178.
- P3 còn mở: hourly cap cho range rất dài, dual-mode labels, contrast/screen-reader/mobile-render chưa đo. Không MANUAL_PASS; Port B (source + range-rows) vẫn sau.

### 2026-10-27 11:40 — Port A Lịch sử cân candidate (stage render)

- Người dùng duyệt Hướng C và yêu cầu Port A trước. Candidate chỉ đổi 4 node (mp-theme, ui-hist-daily, ui-hist-hourly, fn-hist-ui-result) trên 132 node; **không** đổi SQL/schema/writer/feed/MQTT/topic. Pin: a0e5f7a8…; report ../upgrade-mass-history-20261024/PORTA_UI_REPORT.md.
- Bảng ngày/giờ mới: Ngày/Cữ/Gram đo/Thiếu/Trễ; số căn phải; “—” cho thiếu số đo; chip; caption/scope; mobile cards. Summary dùng “—” thay 0.0 g và “trễ”.
- Render thật trên stage 61427 với DB seed từ đúng cữ testbed mvq4o8ne6pit0k (1 command/1 cycle, grams null): Hôm nay 1 cữ · — · thiếu 1; 7 ngày 1 cữ · — · thiếu 1 · trễ 0; bảng ngày 27/10 và giờ 10h có dòng. Ảnh evidence/portA-stage-history-20261027.jpg, portA-stage-tables-20261027.jpg. Đây là UI render, không phải E2E mới.
- Font: PASS 178/178 ký tự tiếng Việt; Avenir Next Regular/Medium/Demi/Bold + Georgia/Times/Arial full; bỏ Iowan/Palatino và weight 720/750. Stage screenshot đủ dấu “Thứ Ba/Cữ/Gram đo/Thiếu/Trễ”.
- Tại thời điểm candidate, production 1880 còn bảng cũ; sau đó Review PASS WITH INFO + delta PROMOTE và promote 3012a90f ở entry 12:00. Prompt Review: ../upgrade-mass-history-20261024/REVIEW_PORTA_PROMPT.md. Khoảng trắng giữa hai card là chiều cao dashboard 3.6.6, không phải lỗi bảng; Port B (source + range-rows) để sau.

### 2026-10-27 11:10 — UI Stage 2 (Hướng C) candidate

- Người dùng chọn **Hướng C — Warm Tech Hybrid**, chấp nhận mặc định Q1–Q5 (gram hôm nay; chưa dark mode; preset ngày + Tùy chọn; giữ Dashboard 3.6.6; resolve UNKNOWN trong Công cụ), ưu tiên bảng Lịch sử cân dễ đọc.
- Static prototype: prototypes/mypet-warm-tech-stage2/index.html; DESIGN.md, PORT_PLAN.md, VISUAL_QA.md. Bảng có nhóm ngày, tổng ngày, cột Thời gian/Nguồn/Trạng thái/Gram/Ghi chú, gram căn phải, “—” + chip Thiếu số đo, caption/scope, filter, empty/error/loading, mobile cards. Ảnh desktop/mobile/filter/empty/error/loading trong visual-qa/.
- Kiểm: **26/26 static checks PASS**, không tràn ngang 1440/390, console 0 error/warning, contrast thấp nhất 4.82. Báo cáo: ../upgrade-mass-history-20261024/STAGE2_UI_REPORT.md.
- Chưa chạm flow/broker/production; đây là thiết kế tĩnh. DB hiện chưa lưu source và chưa có range-rows, nên port cần chọn Port A (aggregate, không schema) hoặc Port B (ledger từng cữ, thêm source); xem PORT_PLAN.md.
- Người dùng đã duyệt visual 27/10; Port A candidate ở entry 11:40. Bảng production vẫn là bản cũ; chưa MANUAL_PASS.

### 2026-10-27 10:00 — Wokwi E2E PASS 30/30; UI range đã promote

- **E2E:** lệnh testbed mvq3s53abdhc8v accepted 601 ms → completed 2 833 ms, SQLite 1 command/1 cycle, lịch sử daily/range/hourly rows=1. Evidence wokwi-cycle-20261027-1005-align-final.json (7d145a41…), 30/30 check PASS, stage 119 node, nguồn 6f9581f2…; lần 09:57 cũng PASS 30/30; chi tiết CONTROL_WOKWI_E2E_PASS_20261027.md.
- **Clock caveat:** RTC Wokwi khởi tạo theo lúc bật sim và chạy chậm hơn giờ thật; hai cữ không hiệu chỉnh bị từ chối đúng expired (−9 018 ms / −35 755 ms). Cữ PASS dùng node chỉ-stage stage-clock-align (issuedAt theo mốc boot), không đổi guard/TTL/firmware/flow production. Chi tiết CONTROL_WOKWI_CLOCK_DIAG_20261027.md.
- **UI range:** candidate 6f9581f2… Review độc lập PASS (R-UI1…5 đóng), promote production 09:33, stage runtime PASS 132 node; production Node-RED dừng, 1880 đóng.
- **Harness delta:** run-stage-e2e.mjs (--clock-align, unwrap context Node-RED 5.0.8, nhận log history UI result), build-stage-flow.mjs (node stage-clock-align), README; hash trong report. Chờ Review độc lập.
- **Dọn dẹp:** xoá 4 cây build private chứa credential, đóng tunnel/Wokwi CLI, stage temp đã xoá; broker mypet-mqtt vẫn healthy, production Node-RED stopped. Không có MANUAL_PASS; phần cứng/gram/NTP thật vẫn Not run.
- **10:17 kiểm tra production:** bật iot-nodered; /data/flows.json = 6f9581f2… (flow UI range 132 node), /ui 200, /settings 401; dashboard MyPet mở trong Brave, cuộn tới Lịch sử cân. DB production **0 commands / 0 cycles** nên hiển thị Hôm nay: 0 cữ · 0.0 g, 7 ngày: 0 cữ, UNKNOWN 0 và hai bảng trống; đây là dữ liệu thật, chưa có cữ production nào. Ảnh: evidence/dashboard-mass-history-20261027-full.jpg. Node-RED vẫn chạy để người dùng xem; log còn báo test.mosquitto.org fail từ tab Env cũ, ngoài phạm vi MyPet.
- **10:30 xem bảng bằng stage testbed:** chạy lại một cữ Wokwi thật qua testbed/feederT1, lệnh mvq4o8ne6pit0k completed; stage 55537 giữ 60 phút (đến 11:30) để xem. Lịch sử cân hiển thị **Hôm nay: 1 cữ · 0.0 g · thiếu 1**, 7 ngày 1 cữ, bảng ngày 2026-10-27 và giờ 10 có dòng. Gram 0.0/thiếu vì firmware Wokwi chưa có HX711; đây là dòng testbed thật, không phải production và không phải 9 g của fake device cũ. Ảnh: evidence/stage-history-row-20261027.jpg. Stage dùng DB tạm, tự xoá sau hold.

### 2026-10-27 — Người dùng tiếp tục lượt Wokwi/UI

- Token Wokwi đã lưu env riêng; minimal ESP32 Serial smoke PASS. Broker đã rotate lại 7/7 sau lần lộ credential trong Implement, mật khẩu cũ bị từ chối; runtime Node-RED đã kiểm reconnect rồi tắt.
- Wokwi V2 lần đầu phát hiện lỗi gọi WiFi.begin liên tục khi WL_IDLE; Implement sửa main/V2 + net_retry.h, host16/16 và compile PASS. Review hậu sửa đang chạy; chưa có full-cycle PASS.
- Đang chạy lại Wokwi qua broker thật với testbed/feederT1, tài khoản feedertest/testcmd; production Node-RED dừng. Muse đã review UI range PASS với3P3; DeepSeek đang sửa candidate riêng, chưa promote.
- Các dòng trạng thái cũ bên dưới là lịch sử. Tiếp tục bằng SOURCE_OF_TRUTH và CONTROL_RESUME_20261027.json.


### 2026-10-26 — Broker demo credential rotation (Control)

- Người dùng cho phép rotate sau sự cố lộ mật khẩu trong tool output. Đã thay 7 mật khẩu demo và cập nhật health.opts + kho credential mã hóa Node-RED; giữ nguyên flow/settings/system key, ACL và TLS.
- Broker TLS kiểm tra thật: 7/7 mật khẩu mới đăng nhập được, 7/7 mật khẩu cũ bị từ chối; healthcheck publish thành công. Không gửi lệnh feed; Node-RED không khởi động. Broker đã tắt lại, cả hai container đang dừng.
- Backup toàn bộ /data và broker private: `/Users/khoado/IoT_MyPet_backups/broker-rotation-20261026-223717` (manifest 2.436 file, quyền truy cập hạn chế). Khôi phục credential cũ từ backup sẽ đảo ngược rotation.
- Chi tiết: [CONTROL_BROKER_ROTATION.md](../upgrade-mass-history-20261024/CONTROL_BROKER_ROTATION.md). Node-RED reconnect chưa chạy; Wokwi chờ token mới. UI range delta vẫn chưa có Review độc lập.


**Cập nhật:** 26/10/2026. **Overall:** đang thực hiện. **Slice hiện tại:** UI banner lỗi + date-range đã thêm; Wokwi E2E blocked bởi token CLI hết hạn/ngrok card; cần rotate demo credentials. **Tracker:** snapshot + SHA-256. Các mục cũ bên dưới là lịch sử; xem SOURCE_OF_TRUTH cho phạm vi hiện hành.

### 2026-10-26 — Banner lỗi + date-range UI; Wokwi blocked

- Thêm banner `Trạng thái đọc lịch sử` (parser 6 outputs), hai date picker Từ/Đến, nút Xem khoảng và Làm mới 7 ngày; bỏ auto-refresh 30 giây. Mặc định lấy hôm nay nếu picker chưa phát state; nhãn đổi `7 ngày`/`Khoảng đã chọn`.
- Test thật: banner hiện đúng khi thiếu state; sau fix default range chạy; chọn 25–26/10 sinh query range/daily/unknown, DB 0/0, không bấm cho ăn. Flow 126→**132 node**, 3 tab.
- Wokwi: ngrok TCP bị **ERR_NGROK_8013** (free cần card); Serveo `serveousercontent.com:51851` hoạt động, cert re-issue SAN rồi restore gốc; PlatformIO build Wokwi thành công 7,6 s; nhưng Wokwi CLI trả **Unauthorized** do token `~/.wokwi/user.tok` từ 26/09 đã hết hiệu lực. **Không có cữ Wokwi**, DB vẫn 0/0; mock `feeder01-sim` đã dừng, chưa restart.
- Đã dọn tunnel/temp build/token; containers stopped, cổng 1880 đóng; cert gốc restored.
- **SECURITY:** nội dung `mosquitto/private/demo-credentials.txt` bị in nhầm vào tool output; cần rotate toàn bộ mật khẩu broker demo. Không lặp giá trị trong tài liệu.
- Evidence: `../upgrade-mass-history-20261024/CONTROL_UI_RANGE_WOKWI_EVIDENCE.json`, `CONTROL_UI_RANGE_WOKWI.md`.

### 2026-10-26 — Review UI PASS, còn P3 banner lỗi query

- Review độc lập xác nhận stage real-broker PASS: topic stage-only, completed 9 g, không publish production, ACL restore byte-identical, stage dọn sạch.
- UI source PASS: delta +10 node/0 xóa, writer chỉ nối thêm output 2; query daily/range/hourly/unknown half-open, cách 500 ms; parser map 5 UI node. Runtime thật 126 node/3 tab, `/ui` 200, `/settings` 401, DB 0/0, visual 0 cữ/0.0 g, stop êm 2,7 s.
- **UI-F1 (P3):** query round lỗi không hiện banner, dashboard giữ số cũ. Chưa sửa để tránh thêm vòng Review khi người dùng AFK. Info: chưa date-picker, `feeder01-sim` ngoài scope, `test.mosquitto.org` chết có từ trước.
- Feed thật/firmware/UI-auth vẫn NOT TESTED, không `MANUAL_PASS`. Container `iot-nodered`/`mypet-mqtt` stopped, cổng 1880 đóng. Report `REVIEW_UI.md` `f08038ab…`, evidence `2fde71af…`.
- Bước tiếp theo: thêm banner lỗi query, date-range picker, test feed bằng Wokwi/phần cứng, rồi kiểm UI sau auth front.

### 2026-10-26 — Test cữ ăn qua broker thật (stage) + UI thống kê

- Backup ACL (`1459a96e…`), thêm tạm `user nodered: topic readwrite iotmypet27/stage/#`; stage copy `/data` dùng broker TLS thật nhưng đổi toàn bộ topic sang `iotmypet27/stage/feeder01/...`. Fake device MQTT trả accepted + completed; stage DB `mvp53xbjiqt36n` completed **9 g**, không publish production cmd.
- Ghi nhận ngoài scope: client `feeder01-sim` đang subscribe production cmd; Control không gửi gì vào đó. Sau test đã xóa stage container/volume, restore ACL đúng hash, stop broker.
- UI mới `Lịch sử cân` dưới tab MyPet: tổng hôm nay/7 ngày/UNKNOWN + bảng ngày/giờ + nút làm mới; query writer `daily/range/hourly/unknown`, cách 500 ms. Stage UI hiển thị **1 cữ · 9.0 g** và bảng `2026-10-26`.
- Runtime thật: 116→**126 node**, 3 tab, không test node; start sau 18:02, `/ui` 200, `/settings` 401, DB **0/0**. Dashboard thật hiển thị nhóm Lịch sử cân **0 cữ/0.0 g**, bảng trống; không bấm cho ăn. Stop êm 2,7 s.
- Evidence: `../upgrade-mass-history-20261024/CONTROL_REALBROKER_UI_EVIDENCE.json`, `CONTROL_UI_IMPLEMENTATION.md`, `PROMOTION_UI_20261026_*`, `work/hooks-stage-20261026/`. Review Muse đang kiểm độc lập.

### 2026-10-26 — Review hooks PASS, dọn stage

- Review độc lập xác nhận delta đúng **4 function + 5 link node**, output cũ giữ nguyên; stage PASS đủ completed 9 g, timeout, resolve, rejected, late ACK; real flow 116 node/3 tab không test node; DB production **0/0**, broker 0 PUBLISH, startup sạch/stop êm.
- Verdict: **stage + real-apply PASS**; production feed/UI/firmware/grams **NOT TESTED**, không `MANUAL_PASS`. Report `REVIEW_HOOKS.md` `bf585a71…`, evidence `9e53ac5e…`.
- 3 info: `fn-ack` debug output nhận ACK (không hại), config `test.mosquitto.org` chết có từ trước, broker log thiếu phiên hooks 8 giây — DB 0/0 và lịch sử 0 PUBLISH bù lại.
- Đã xóa stage container/broker/sniffer/network và volume copy `/data` (tránh giữ credentials); real containers stopped, cổng 1880 đóng. Backup trước hook vẫn nguyên.
- Bước tiếp theo: test feed thật bằng thiết bị giả/Wokwi hoặc phần cứng, rồi UI thống kê; không tự gửi lệnh cho ăn.

### 2026-10-26 — Nối 4 lifecycle hook, stage fake-MQTT PASS

- Đã thêm output lịch sử vào `fn-build-cmd` (pending), `fn-ack` (accepted/completed/rejected), `fn-sweep` (timeout), `fn-resolve` (resolve), nối qua `link` tới `hist-writer` trong tab MyPet History. Các output cũ giữ nguyên.
- Stage riêng: copy `/data`, broker `mypet-mqtt-stage`, Node-RED 1881, fake device MQTT. Kết quả: completed 9 g; timeout NULL grams; resolve `resolved_unknown`; rejected; late ACK -> `completed_after_timeout` (grams NULL vì thiếu accessMode). Không gửi gì vào broker thật.
- Áp runtime thật: 111→116 node, 3 tab, không có test node; startup history DB mở, MQTT thật TLS connected, `/settings` 401, DB 0/0, stop êm 2,7 s. Không bấm lịch/inject, không gửi lệnh cho ăn.
- Backup trước hook: `~/IoT_MyPet_backups/iot-nodered-20261026-164408-before-hooks` (2.431 file, 58,9 MB, manifest `4a51c3ee…`).
- Evidence: `../upgrade-mass-history-20261024/CONTROL_HOOKS_EVIDENCE.json`, `CONTROL_HOOKS_IMPLEMENTATION.md`, `work/hooks-stage-20261026/`. Review Muse đang kiểm độc lập; chưa có verdict.

### 2026-10-26 — Promote storage layer vào `iot-nodered`

- Backup toàn bộ `/data` ra `~/IoT_MyPet_backups/iot-nodered-20261026-162332` (1.068 file, 31,8 MB, manifest `71ba3206…`), gồm credentials/certs/runtime key.
- Cài `node-red-node-sqlite@2.0.1` + `sqlite3@6.0.1` vào volume; native binding chạy trên Node 24.21.0; dashboard vẫn 3.6.6.
- Thêm tab `MyPet History` (writer + router + 23 SQL node + Catch + debug), flow 82 → 111 node; tab `MyPet`/`flow_01` giữ nguyên. DB `/data/mypet/history.sqlite`, schema `commands`/`cycles`, integrity ok.
- Test runtime thật: `promo-test-1` completed 9 g, accepted time hai bảng; sau đó gỡ inject test, xóa đúng hai dòng test, DB 0/0. Stop êm 2,5 s với `docker stop --timeout 30`; mặc định 10 s từng bị SIGKILL khi test inject active.
- **Chưa nối** `fn-build-cmd`/`fn-ack`/`fn-sweep`/`fn-resolve` vào writer, nên tab lịch sử chưa ghi lệnh cho ăn thật; chưa test MQTT feed/UI/firmware/gram. Container hiện stopped, cổng 1880 đóng.
- Evidence: `../upgrade-mass-history-20261024/PROMOTION_20261026_EVIDENCE.json`, `PROMOTION_20261026_NODERED_LOG.txt`, `PROMOTION_20261026_DB_SNAPSHOT.json`; checklist `CONTROL_PROMOTION_READINESS.md`.

### 2026-10-26 — Kiểm runtime thật `iot-nodered` (Docker)

- Docker chạy nhưng cả `iot-nodered` và `mypet-mqtt` đều **Exited** từ 24/10. Container `iot-nodered`: image `nodered/node-red:latest`, **Node-RED 5.0.8**, Node 24.21.0, chỉ `127.0.0.1:1880`, volume `node_red_data` -> `/data`, restart `unless-stopped`.
- Smoke-check ngắn: start broker + Node-RED, `/` 200, `/ui` 200, `/settings` 401 (adminAuth bật), dashboard 3.6.6, broker riêng `mypet-mqtt` kết nối TLS 1.3, flows started; sau đó stop, cổng 1880 đóng. Không sửa flow/settings, không publish MQTT.
- `/data` có 82 node/2 tab (`flow_01`, `MyPet`), 8 node MQTT, 37 node dashboard, lịch 07:00/18:00 VN, timer 2–5 s; **chưa có `node-red-node-sqlite`**. `credentialSecret` không đặt; Node-RED dùng key hệ thống cho `flows_cred.json` — backup phải gồm `.config.runtime.json`/`certs` hoặc chốt key trước khi sửa.
- Chưa promotion: cần backup volume, cài module sqlite, thêm tab lịch sử riêng, giữ auth, test rồi rollback. Checklist: `../upgrade-mass-history-20261024/CONTROL_PROMOTION_READINESS.md`.

### 2026-10-26 — Trial Node-RED thật PASS độc lập, chờ quyết định promotion

- Implement dựng Node-RED 5.0.8 thật trong temp userDir và báo **109/109 checks, exit 0**; Review độc lập tự chạy lại **109/109**, cổng loopback riêng, restart giữ dữ liệu, cleanup sạch, candidate/manifests nguyên.
- `trial-1` completed 9 g với accepted time ở cả hai bảng; `trial-fail` đi qua Catch/rollback thật, giữ accepted, grams/event NULL, settle một lần. Không có P1/P2; ba info gồm editor/admin chưa auth trong trial, timestamp driver không cover biên ngày, file dev `/tmp` đã dọn.
- Trial chỉ chứng minh import/chạy trong server tạm. Mac này **không có `~/.node-red`** và không thấy container Node-RED đang chạy, nên phải xác định host/runtime thật trước khi promotion.
- Đã tạo checklist `CONTROL_PROMOTION_READINESS.md` (backup/rollback, auth, dependency, cách ghép flow, kiểm MQTT/Telegram/dashboard). Chưa đọc/sửa runtime thật, chưa commit/push.
- Report/evidence: `../upgrade-mass-history-20261024/REVIEW_TRIAL.md`, `REVIEW_TRIAL_EVIDENCE_20261026.json`; log `DELEGATION_TRIAL_20261026.json`.

### 2026-10-26 — Người dùng duyệt trial tạm, giao real-Node-RED trial

- Sau khi được giải thích, người dùng chọn **làm trial tạm trước**, chưa đụng Node-RED thật. Phạm vi: Node-RED 5.0.8 thật trong temp userDir, chỉ 127.0.0.1, import bản copy flow S3B.2, chạy accepted/completed + một lỗi Catch/rollback, đọc DB, restart, cleanup.
- Không đọc/sửa `~/.node-red`; candidate S3B.2 bất biến; code trial nằm trong slice mới `work/trial-nodered-20261026/`. Review Muse chờ gate rồi chạy lại độc lập từ temp riêng.
- Trial PASS không đồng nghĩa promotion; import vào runtime thật vẫn cần phê duyệt riêng. Prompt/log: `../upgrade-mass-history-20261024/{CONTROL_TRIAL_DISPOSITION.md,IMPLEMENT_TRIAL_PROMPT.md,REVIEW_TRIAL_DISPATCH_PROMPT.md}`, `DELEGATION_TRIAL_20261026.json`.
- Chưa có kết quả trial; MQTT/Telegram/UI/firmware/gram thật vẫn ngoài phạm vi.

### 2026-10-26 — Nhận S3B.2 PASS cô lập, chờ duyệt promotion trial

- Implement báo và Review độc lập tái chạy **10/10 nhóm, 240/240 assertions, exit 0**; manifest S3B.2 **17/17** trước/sau, candidate nguyên, ports loopback đóng.
- F1/F2 CLOSED: B thực sự queued trong lúc A retry/exhaust (queue-state hai mốc), A đúng 3 attempts/2 retries/1 final/không dòng; B commit accepted đúng một lần sau settlement. Không đổi writer/flow/schema/package; 224→240 toàn bộ trong I5.
- Không có P1/P2; chỉ một ghi nhận tooling `cmp` thoáng qua đã bác bỏ bằng `diff`/`cmp`/`shasum`/manifest. Promotion/user runtime/MQTT/firmware/gram thật/UI vẫn NOT TESTED.
- Bước tiếp theo: promotion trial trong userDir tách biệt + backup/rollback, cần **phê duyệt tường minh của người dùng**. Chưa import/sửa runtime, chưa commit/push.
- Report/evidence: `../upgrade-mass-history-20261024/REVIEW_S3B2.md`, `REVIEW_S3B2_EVIDENCE_20261026.json`; log `DELEGATION_S3B2_20261026.json`.

### 2026-10-26 — Nhận S3B.1 PASS cô lập, giao S3B.2 đóng F1/F2

- Review S3B.1 tự chạy lại **10/10 nhóm, 224/224 assertions, exit 0**, manifest 17/17 trước/sau; N1–N3 CLOSED trong tested paths, N4 giữ nguyên.
- Hai finding P3 chỉ là test-gap: F1 thiếu waiter đã queued trong lúc A exhaustion; F2 chưa đếm single-final của job exhausted. Không có defect đã chứng minh, không đổi scheduler.
- Control kiểm manifests S0/S0.1/S2/S3A/S3B/S3B.1 = 9/9,9/9,7/7,11/11,16/16,17/17. Đã giao **S3B.2 test-only** trong slice mới `work/history-s3b2-20261026/`: chỉ sửa runner tests, cấm đổi writer/flow/schema/package; nếu assert lộ lỗi thật thì dừng báo.
- Review Muse chờ gate candidate hoàn chỉnh/hash ổn định; chưa có kết quả S3B.2. Promotion trial/user runtime/MQTT/firmware/gram thật/UI vẫn chưa được phép.
- Prompt/log: `../upgrade-mass-history-20261024/{CONTROL_S3B2_DISPOSITION.md,IMPLEMENT_S3B2_PROMPT.md,REVIEW_S3B2_DISPATCH_PROMPT.md}`, `DELEGATION_S3B2_20261026.json`.

### 2026-10-26 — S3B.1 candidate224, Review gate được khôi phục

- Implement báo10/10 nhóm224/224 exit0; Control xác minh17/17 manifest entries. Review chưa có verdict vì metadata đặt sai thư mục, đã trả WAITING.
- Control copy nguyên byte manifest/READY từ work slice sang đúng task path, giữ original/hash/code/evidence; đã resume nhiệm vụ độc lập cho Muse. Không rerun suite hoặc tự nhận independent PASS.
- Mốc độc lập đã đạt vẫn là S3B runtime test-flow174 assertions. S3B.1 N1–N3 và promotion plan chờ delta Review; chưa user-runtime import/HX711/physical grams/MQTT-Wokwi E2E/UI mới.
- Log/prompt: `../upgrade-mass-history-20261024/DELEGATION_S3B1_REVIEW_RESUME_20261026.json`, `REVIEW_S3B1_RESUME_20261026_PROMPT.md`. Lượt này không giao code mới hoặc promotion.

### 2026-10-26 — Nhận S3B PASS cô lập, delegate sửa nhỏ S3B.1

- Review tự tái hiện10/10 nhóm174/174 assertions exit0, source/test-flow PASS; Control kiểm16/16 và các manifest trước, chưa rerun suite.
- Còn N1 thiếu cycle accepted time (fixture chưa có cột), N2 committed-before-shutdown test, N3 tài liệu/test giới hạn retry-priority. Đã giao slice mới S3B.1 cho DeepSeek và delta Review cho Muse, giữ bản đã review bất biến.
- Reviewer chuẩn bị checklist rồi chờ candidate tối đa45phút; WAITING không là verdict. Không production promotion/user runtime/firmware/UI/MQTT/grams thật. Control correction timestamp/schema lưu riêng, không sửa report Review.
- Prompt/log tại task upgrade: CONTROL_S3B1_DISPOSITION.md, IMPLEMENT_S3B1_PROMPT.md, REVIEW_S3B1_DISPATCH_PROMPT.md, DELEGATION_S3B1_20261026.json.

### 2026-10-26 — S3B candidate có, resume independent Review

- Implement báo 10/10 nhóm, 174/174 assertions, exit0; Control kiểm manifest S3B16/16 và baseline9/9+9/9+7/7+11/11, không rerun suite.
- Review trước đó chỉ trả WAITING do hết giờ, chưa có REVIEW_S3B.md. Đã gửi một prompt resume vào đúng Muse Contributor, giữ DeepSeek idle chờ kết luận.
- Review phải phân tích shutdown STEP_TIMEOUT và DB close rollback; không mặc định test group PASS là guarantee lifecycle đầy đủ. Chưa promote vào user runtime/product.
- Prompt/log: `../upgrade-mass-history-20261024/REVIEW_S3B_RESUME_20261026_PROMPT.md`, `DELEGATION_S3B_REVIEW_RESUME_20261026.json`.

### 2026-10-26 — Người dùng duyệt S3B cô lập, đã delegate

- Đã gửi đúng một assignment sang mỗi pane impl/rev, giữ DeepSeek v4.1 và Muse Contributor. Baseline manifests 9/9+9/9+7/7+11/11 khớp.
- S3B dùng runtime Node-RED thật, actual SQLite nodes/Catch, queue single-owner, validation, transaction/rollback/read-back, overlapping-dispatch và close/reload; loopback port0, temp userDir/DB. Test-only dependency pins đã chốt, không sửa user runtime hoặc product.
- Review chờ candidate hoàn chỉnh rồi kiểm độc lập, ghi WAITING nếu hết thời gian; chưa có PASS S3B. M1/M2/M3, UI, firmware/MQTT/Wokwi/physical grams vẫn chưa nghiệm thu.
- Prompt/log: `../upgrade-mass-history-20261024/IMPLEMENT_S3B_PROMPT.md`, `REVIEW_S3B_DISPATCH_PROMPT.md`, `DELEGATION_S3B_20261026.json`.

### 2026-10-26 — Nhận independent Review S3A

- Review tự tái hiện 8/8 nhóm, 98/98 assertions, exit 0; module-handler compatibility PASS trong phạm vi RED shim + module/driver/native thật. Control đọc report/evidence, kiểm manifest 9/9+9/9+7/7+11/11, chưa rerun probes.
- Không có P1/P2 chặn; 4 P3 cần xử lý khi tích hợp: allowlist/validate params, await-close, overlapping-dispatch/queue ownership và không mặc định RETURNING portable. Writer orchestration chưa VERIFIED.
- Runtime Node-RED, flow nâng cấp, firmware cân, MQTT/Wokwi E2E, physical grams và UI/manual chưa được nghiệm thu. BOM/tin nhắn xin báo giá vẫn ở RFQ-sendable sau S0.1, chưa order-ready.
- Report/evidence: `../upgrade-mass-history-20261024/REVIEW_S3A.md`, `REVIEW_S3A_EVIDENCE_20261026.json`. Có scratch copy Review ~15MB chưa dọn do guard chặn; DB không còn theo evidence. Lượt Control báo trạng thái không gửi task mới hoặc thay đổi product/runtime.

### 2026-10-26 — S3A Implement xong, resume independent Review

- Implement báo 8/8 nhóm, 98/98 assertions, exit 0 ở mức actual-module handler; Control kiểm manifest 11/11 và baseline 9/9+9/9+7/7. Chưa rerun probes trong lượt Control.
- Review trước đó chỉ trả WAITING ngày 25/10 khi thiếu candidate; chưa có REVIEW_S3A.md. Đã gửi một prompt resume fixed target vào đúng Muse Contributor pane rev. DeepSeek Implement chờ kết luận, chưa code tiếp.
- Review được chạy bounded probe độc lập vào temp output và ghi report + REVIEW_S3A_EVIDENCE_20261026.json. Prompt/log tại task upgrade: REVIEW_S3A_RESUME_20261026_PROMPT.md, DELEGATION_S3A_REVIEW_RESUME_20261026.json. User runtime/UI/firmware/MQTT/Wokwi/physical grams chưa được nghiệm thu.

### 2026-10-25 — Nhận S2, delegate S3A module compatibility

- Implement báo và Review báo tự tái hiện độc lập 10/10 nhóm, 182/182 assertions, exit 0; source review PASS chỉ trong phạm vi S2. Control kiểm manifest 9/9 + 9/9 + 7/7 và đọc report, chưa rerun test. Không có P1/P2 mới.
- Đã giao S3A cho hai pane đúng model: module node-red-node-sqlite@2.0.1 thật trong RED shim tối thiểu/SQLite file tạm; kiểm binding, conditional UPDATE, batch error/rollback, shared connection interleaving và close. Dependency install chỉ local slice có lock/deadline; không mở Node-RED server hoặc sửa runtime/product.
- Control đã bổ sung research nguồn release + disposition; Review chờ candidate hoàn chỉnh rồi chạy probe độc lập. S2 đã review giữ bất biến; timestamp prose discrepancy ghi riêng, không sửa evidence. Chưa có kết quả S3A. UI/M-choice, firmware/MQTT/Wokwi, hardware/gram và acceptance thật chưa được chứng minh.
- Task files: `../upgrade-mass-history-20261024/CONTROL_S3A_DISPOSITION.md`, `CONTROL_SQLITE_MODULE_RESEARCH.md`, `IMPLEMENT_S3A_PROMPT.md`, `REVIEW_S3A_DISPATCH_PROMPT.md`, `DELEGATION_S3A_20261025.json`.

### 2026-10-25 — Nhận Review S0.1, giao S2 cô lập

- Control đọc report và kiểm hai manifest S0/S0.1 đều 9/9 khớp. Review độc lập xác nhận R1–R7 sửa đúng trên giấy; không có P1/P2 mới. Tin nhắn xin báo giá gửi được, chưa đủ đặt hàng/gia công.
- Người dùng yêu cầu tiếp tục delegate: đã giao Implement S2 real SQLite temp-file adapter/tests T1–T10 và Review độc lập sau marker/manifest/completion gate. Model giữ nguyên DeepSeek v4.1 / Muse Contributor trong tmux iot.
- Write scope cô lập `work/history-s2-20261025/` + report/manifest; không sửa reviewed docs, flow/firmware/UI hoặc runtime. Review được chạy bounded suite độc lập trên DB tạm của riêng mình. Chưa có test PASS S2 nào được ghi nhận trong lượt giao.
- Prompt/disposition/log: `../upgrade-mass-history-20261024/{CONTROL_S2_DISPOSITION.md,IMPLEMENT_S2_PROMPT.md,REVIEW_S2_DISPATCH_PROMPT.md,DELEGATION_S2_20261025.json}`. UI/M-choice, Wokwi, Node-RED integration và hardware/grams vẫn mở.

### 2026-10-25 — Tiếp quản Control, nhận independent Review S0

- **Ủy quyền/giao việc sau đó trong ngày 25/10:** người dùng cho phép Control trực tiếp delegate tmux `iot`. Đã gửi đúng một prompt cho `impl` `%0` (opencode-go/deepseek-v4.1-flash) và một prompt cho `rev` `%1` (opencode-go/muse-spark-1.3-contributor); cả hai đã quan sát đang làm việc. Review đọc baseline trước, chỉ review khi Implement xong S0.1, manifest/report đầy đủ và hash ổn định; nếu quá 20 phút chưa đủ điều kiện thì ghi WAITING, không review bản dở. Không thay model hoặc khởi động lịch. Log: `../upgrade-mass-history-20261024/DELEGATION_S0_1_20261025.json`. Các dòng nói chưa dispatch bên dưới mô tả lượt tiếp quản trước ủy quyền này.

- Người dùng yêu cầu tiếp tục từ chat **Lập kế hoạch IoT MyPet tuần này** bị kẹt. Đã đọc lịch sử và `../upgrade-mass-history-20261024/REVIEW_S0.md`; Review S0 đã hoàn tất từ 24/10.
- Control kiểm trực tiếp manifest S0 **9/9 khớp** và flow/firmware khớp pin. Không chạy lại test sản phẩm; đây không phải một lượt independent Review mới.
- Còn S0-R1 (P2): hướng dẫn HX711/DOUT trong tin nhắn xin báo giá mâu thuẫn phương án nguồn. Phải sửa trước gửi. R2–R6 là sửa giấy nhỏ; R7 chỉ lệch tham chiếu. Chuẩn bị `../upgrade-mass-history-20261024/IMPLEMENT_S0_1_PROMPT.md` cho người dùng chuyển sang Implement, giữ nguyên checkpoint đã review.
- Review đánh giá có thể chuẩn bị S2 DB tạm cô lập sau xử lý ghi chú; chưa có DB/tích hợp/cân mới được chạy. UI/cách cân chưa được chọn; đặt hàng/gia công còn cần báo giá/số đo. Wokwi E2E, phone thật, phần cứng/gram và manual acceptance chưa được xác nhận bởi checkpoint này.
- Disposition: `../upgrade-mass-history-20261024/CONTROL_REVIEW_S0_DISPOSITION.md`. Lượt Control chỉ sửa tài liệu điều phối/prompt; không gửi sang session khác, tạo lịch, sửa flow/firmware hoặc thao tác dịch vụ/process.

### 2026-10-22 — Independent Review nhận, chuyển sửa integration/security

- `../deadline-2026-10-22/REVIEW_OVERNIGHT.md`: source repairs phần lớn được xác nhận bằng đọc code; suites runtime chỉ đọc log Implement. Staging NOT PASS, phone NOT READY, E2E NOT RUN.
- Chặn P1: assertion lịch sai, RUNBOOK thiếu bước TLS/credential/import, dashboard LAN chưa auth. F-12 reopened, F-14 partial. Không dùng số tổng21/24 thiếu nhất quán làm verdict.
- Prompt kế tiếp: `../deadline-2026-10-22/IMPLEMENT_REVIEW_FIX_20261022_PROMPT.md`; source/doc/test + staging cô lập, snapshot/package mới và independent delta Review. Chưa provision thật/import/expose, không hỏi lại hosting hoặc phone scope.

### 2026-10-22 — Nhận candidate OVERNIGHT sau re-verification

- Control xác minh snapshot OVERNIGHT32/32, baseline LOCAL19/19, mapping snapshot→working32/32 không drift. Manifest mới `80556eeb52e3d201093df08686a87faa181a12fc904b46f112b04bb26cbf643b`.
- Tests provision55/55, firmware17, flow36/36, build14/14, matrix16/16+harness20/20 và package27 pairs là kết quả Implement báo; Control chưa rerun. Báo cáo `../../../OVERNIGHT_RESULT.md` đã bổ sung §1.4.
- Chờ independent Review theo `../deadline-2026-10-22/REVIEW_OVERNIGHT_PROMPT.md`, đặc biệt closure26findings, staging cũ fail vs evidence mới, package chạy lại được và auth dashboard LAN. Chưa dispatch trong lượt nhận này.
- Chưa có E2E Wokwi/tunnel thật, phone thật hoặc manual acceptance. Dashboard `/ui` loopback chưa auth nên LAN phone còn implementation, không chỉ user input. Không provision thật/import/expose trong lượt Control. Scheduler vẫn PAUSED.

### 2026-10-21 — Nhận Review LOCAL và draft 3P/BOM

- Người dùng đã chốt D-15 TCP tunnel cho Wokwi khi demo (không VPS) và D-16 dashboard laptop chính, điện thoại nếu khả thi. Control đề xuất browser điện thoại cùng Wi-Fi. Chưa có tunnel/LAN/dashboard runtime mới trong lượt cập nhật này; L-1 tiếp tục trước, không hỏi lại lựa chọn đã trả lời.

- Review báo 26 findings, LOCAL chưa sẵn sàng provision thật/import, Wokwi/E2E Not run. Report hoàn tất không đồng nghĩa implementation PASS. Các tests động Review dẫn là lượt trước static-only resume; Control chưa chạy lại.
- Implement có 2 draft docs/THIET_KE_3_PHAN_DRAFT.md, docs/BOM_CHI_TIET_DRAFT.md; có 38 dòng BOM, tổng có giá một phần 356.640đ theo draft, 25 dòng chưa có giá. Cần sửa giả định geometry/fastener và cập nhật status theo Review; chưa chốt BOM mua sắm.
- Control chuẩn bị CONTROL_REVIEW_TRIAGE_20261021.md và IMPLEMENT_L1_PROVISION_FIX_PROMPT.md: sửa provision trước, dùng credential giả + tests bounded; chưa yêu cầu user provision thật. Người dùng tự chuyển prompt. Wokwi route/dashboard scope còn mở; hosting laptop không đổi.

### 2026-10-20 — Nhận LOCAL, chuẩn bị Review

- Sau cleanup process, Control chuẩn bị lượt Review resume chỉ đọc (`REVIEW_LOCAL_RESUME_PROMPT.md`), cấm test/build/Docker/repro trong lượt này và yêu cầu lưu findings ngay từ đầu. Gói song song Implement chỉ làm 3P/BOM draft (`IMPLEMENT_3P_BOM_DRAFT_PROMPT.md`), không sửa các file LOCAL được review. Người dùng tự chuyển prompt; chưa tự dispatch/resume session.

- **Sau abort Review:** Control phát hiện 2 orphan bash review dùng ~95% CPU/process hơn 5h, đã xác minh và dừng riêng PID 5568/9525; xác nhận không còn chạy. Snapshot vẫn 19/19 khớp, chưa thấy REVIEW_LOCAL.md. Docker socket không tồn tại lúc kiểm tra; chưa xác minh container, không khởi động lại. Xem CONTROL_REVIEW_ABORT_CHECK.md. Chưa có kết luận Review, không tự resume tests.

- Implement báo broker ephemeral matrix 15/15, lib regression 5/5, flow function 7/7, firmware TLS build pass, sửa C-B01–C-B05 và backup/restore. Report: `../deadline-2026-10-22/IMPLEMENT_LOCAL_BROKER.md`; đây là kết quả Implement, chưa phải independent Review PASS.
- Control đọc report và log, xác minh LOCAL-20261019 manifest 19/19 file, working source/flow/package chính khớp. Chưa chạy lại test/broker. Đã soạn `REVIEW_LOCAL_PROMPT.md` cho người dùng chuyển sang session Review.
- Chưa có CA/users dùng thật hoặc runtime broker provision mới; Wokwi route/runtime, Node-RED flow import/dashboard và E2E vẫn Not run. Chưa có chấp thuận mua gateway/tunnel hoặc expose endpoint. Hosting vẫn laptop theo D-14.

### 2026-10-19 — Người dùng chốt broker riêng

- **Cập nhật mới nhất D-14:** người dùng chốt broker + Node-RED trên laptop, tắt máy thì dừng; không cần VPS/24-7. Thay mọi ghi chú hosting còn chờ chọn. Prompt local đã cập nhật; đường Wokwi tới broker local còn cần kiểm chứng. Không mua gói dịch vụ hoặc triển khai runtime trong lượt Control này.

- Nhận `PRIVATE_BROKER_PLAN.md`: Implement báo image/plugin/ports/CLI đã audit; chưa có broker riêng được chạy và kiểm thử. Control chưa lặp lại Docker checks. Đã đối chiếu plan và ghi hiệu chỉnh tại `CONTROL_PRIVATE_PLAN_NOTES.md`, chuẩn bị `IMPLEMENT_LOCAL_BROKER_PROMPT.md` để làm gói local + kiểm thử auth/ACL/TLS. Hosting/ngân sách còn chờ chọn; chưa provision dịch vụ trả phí.

- Yêu cầu bản bàn giao có broker riêng, quản lý tài khoản/đăng nhập đầy đủ; không chốt phương án broker công cộng. Hiện chưa có hạ tầng riêng. Nơi đặt broker/provider chưa chọn.
- Control đề xuất Mosquitto Docker, tài khoản theo vai trò + ACL + TLS và audit đường truy cập từ Wokwi. Chưa cài/cấu hình broker, tạo account hay mua hạ tầng; Node-RED và MQTT CLI hiện có được giữ dùng lại.
- T0 công cộng không đủ nghiệm thu broker riêng. Các lỗi B trong CONTROL_B_ASSESSMENT vẫn phải sửa; hướng giao việc cập nhật tại `../deadline-2026-10-22/PRIVATE_BROKER_PROMPT.md`.

### 2026-10-19 — Control đối chiếu nguồn và chốt đợt deadline

- Người dùng xác nhận: Control + Implement + Review, người dùng tự chuyển prompt; hạn thứ Năm 22/10, chưa rõ giờ. Bàn giao demo Wokwi/MQTT/Node-RED/dashboard xuyên suốt + thiết kế 3 phần + BOM mẫu thật; chưa mua linh kiện.
- Người dùng xác nhận thêm: Node-RED đã cài và đã tải MQTT CLI để debug. Đã cập nhật prompt audit để dùng lại môi trường; chưa kiểm tra executable/phiên bản/kết nối CLI trong lượt Control này.
- Đọc workbook gốc (đề tài 27, checklist, kế hoạch), firmware/config và `evidence/W04/nodered-docker-20261017.md`. Không chạy lại build, mô phỏng hay dịch vụ mạng.
- Báo cáo/ảnh 17/10 bổ sung thực hành Node-RED: Docker, auth, HTTP, MQTT và parser; chart nhiệt độ/độ ẩm có cấu hình/HTTP theo báo cáo nhưng còn thiếu ảnh chart. Chưa phải dashboard MyPet hoặc E2E từ ESP32.
- Firmware hiện hành chưa có Wi-Fi/MQTT/HX711. Snapshot W2 được giữ nguyên. Các mục bên dưới là lịch sử; Node-RED nền đã có bằng chứng mới, Scheduler/rules MyPet và demo hai chiều vẫn chưa được chứng minh.
- Không có Git repository tại workspace: checkpoint giao Review cần manifest SHA-256 + bản sao file được review, hoặc cơ chế cố định tương đương. Không dùng SHA Git giả định.

## Đã có và đã kiểm tra

### 2026-10-19 — Implement bàn giao B; Control đối chiếu

- Implement đã thêm firmware MQTT V2, slice `simulation/wokwi_v2/`, flow export MyPet 38 nodes; báo build/lint và CLI↔broker T0 pass, Node-RED runtime có sẵn được dùng lại. Xem `../deadline-2026-10-22/IMPLEMENT_B.md`. Flow chưa import; M-tests/dashboard/E2E chưa chạy.
- Control xác minh manifest B-post 6/6 file và các working file chính khớp snapshot, W2 sketch khớp B-pre. Đã chạy function-level reproduction của ACK: completed sau accepted không cập nhật context; accepted mất completed không timeout. Chưa chạy Node-RED hoặc Wokwi trong lượt Control này.
- Các điểm cần sửa/kiểm tra trước import: expiry bị bỏ khi chưa sync giờ, thiếu retained-command guard, freshness/invalid dashboard và rủi ro network blocking servo closure. Chi tiết `../deadline-2026-10-22/CONTROL_B_ASSESSMENT.md`. Chưa có independent Review PASS hoặc user manual acceptance.
- Broker/library/timing/import đang là đề xuất chờ người dùng; không ghi thành quyết định đã chốt. Các dòng trạng thái cũ bên dưới là lịch sử trước B.

- Brief giảng viên đã đọc lại từ workbook: đề tài 27, kiến trúc 4 tầng, checklist 12 dòng, rubric 100 + bonus 5, kế hoạch W1–W10.
- `docs/WEEK1_BASELINE.md`: Problem Statement, 5 use cases, mô hình chức năng, BOM dự kiến và phân công đề xuất. Đây là **thiết kế**, chưa phải kết quả build/test.
- Prototype W2 có `simulation/wokwi_week2/sketch.ino`, `diagram.json`, `libraries.txt`, `test-cases.csv`.
- Project local `firmware/pet_feeder_esp32/` đã có bản sao source/diagram W2, `platformio.ini`, `wokwi.toml`; trước khi copy đã kiểm tra hai file khớp snapshot W2 và JSON hợp lệ.
- Sơ đồ Wokwi đã thêm hai dây Serial TX0/RX0 và cấu hình monitor. T2-01–T2-07 đã có log/CSV ngày 25/09; phần ảnh/video actuator còn mở theo `REVIEW.md`.
- PowerPoint gần nhất là `outputs/iot-pet-presentation/Gioi_thieu_de_tai_IoT_Pet_V10_2_tuan3_chinh_xac_cua_xa_FINAL.pptx` (26 slide vật lý, slide 25 ẩn, slide 26 cảm ơn). Slide 13 đã sửa giới hạn kiểm tra cửa xả; giữ nguyên nội dung các slide khác.
- Script tương ứng là `outputs/iot-pet-presentation/Script_thuyet_trinh_IoT_Pet_V10_2_DAY_DU.docx` (16 trang render). Phần lời slide 7/13 đã nói rõ firmware chỉ ra lệnh đóng cửa, chưa xác nhận bằng cảm biến.
- Đã kiểm tra số học BOM dự toán: bản cơ sở 500.000đ; quỹ nâng cấp tối đa 1.000.000đ; tổng trần 1.500.000đ.
- Kiểm tra giá tham khảo bốn linh kiện chính ngày 24/09/2026 trong `docs/WEEK1_BASELINE.md`: các đơn giá dự toán vẫn có trang cửa hàng tương ứng; adapter 50.000đ chưa gồm VAT và tổng mua ở nhiều cửa hàng chưa tính đúng phí ship thực tế.
- Đã chuẩn bị `TEAM_HANDOFF_2026-09-25.md` và gói chia sẻ `outputs/team-handoff/IoT_Pet_Nhom_2026-09-25.zip`; chưa có thay đổi kết quả code/test từ lần cập nhật trước.

## Kết quả chạy và phần chưa triển khai

| Hạng mục | Trạng thái | Bằng chứng cần có |
|---|---|---|
| PlatformIO build local | Pass 25/09/2026 | `evidence/W02/pio-run-20260925-build2.log`, exit 0 |
| Wokwi CLI lint | Pass 25/09/2026 (1 info, 0 error) | `evidence/W02/wokwi-lint-20260925.log`, exit 0 |
| Wokwi CLI run + Serial (`h`, `x`) + T2-01–T2-07 | Pass 25/09/2026 (token do người dùng cấp trong env, không lưu vào repo) | `evidence/W02/wokwi-run-20260925-auto.log` + log từng ca, exit 0 |
| Lệnh Serial `h`, `x` trong project local | Pass 25/09/2026 | `evidence/W02/serial-hx-20260925.log`: HELP + `forceSensorFault` true/false + hồi phục IDLE |
| T2-01 đến T2-07 | Pass 7/7 ngày 25/09/2026 | `Actual result` trong `simulation/wokwi_week2/test-cases.csv` + log từng ca `evidence/W02/T2-*.log` + scenario `evidence/W02/scenarios/` |
| Wi-Fi + MQTT/TLS + HiveMQ | Not implemented | Log publish/subscribe/ACK |
| Node-RED Scheduler/rules | Not implemented | Flow export + test rule |
| Dashboard và cảnh báo từ xa | Not implemented | Ảnh/video, log luồng lệnh |
| Hardware và cân hiệu chỉnh | Not built | Ảnh mạch/cơ khí, bảng cân, video |

## Môi trường đã quan sát ngày 24/09/2026

- `pi` có tại `/opt/homebrew/bin/pi`.
- Chưa tìm thấy `pio` hoặc `wokwi-cli` trên PATH.
- Chưa thấy `WOKWI_CLI_TOKEN` hoặc `WOKWI_CI_TOKEN` trong môi trường của phiên kiểm tra; không suy ra token có/không có ở phiên terminal khác.
- Skills Matt Pocock có file tại `/Users/khoado/.agents/skills/` gồm `setup-matt-pocock-skills`, `grill-with-docs`, `implement`, `code-review`, `diagnosing-bugs`, `tdd`. Khả năng Pi tự nạp các skill này cần xác minh trong chính Pi session.
- `to-spec` và `to-tickets` chưa có file skill trong `/Users/khoado/.agents/skills/` ở thời điểm kiểm tra. Task packet local tạm chứa scope, acceptance criteria và thứ tự slice.

## Việc kế tiếp của Pi control

1. Lưu một video/ảnh ngắn của quan sát Wokwi do người dùng đã xác nhận: FEED → servo chạy một chu kỳ; FAULT → LED xanh sáng và FEED bị chặn. Đây là bổ sung minh chứng nộp bài, không yêu cầu làm lại toàn bộ T2-01–T2-07.
2. Giữ `simulation/wokwi_week2/` làm snapshot. Chuẩn bị W3/V2 riêng: ESP32, HC-SR04, FEED/FAULT, servo và một HX711 mô phỏng dưới chén; chốt trạng thái/telemetry và ca thử trước khi sửa firmware.
3. Triển khai W3/V2 theo từng bước: đọc và hiệu chuẩn cân mô phỏng; kiểm tra hạt tồn trong chén để cho phép/từ chối xả; giữ nhánh FAULT và chống lặp nút. Chạy lại các ca nền cần thiết và ca mới, lưu actual/log/video.
4. Tiếp tục milestone MQTT hai chiều và Node-RED Scheduler sau W3. Song song, dùng hạt thật đo kích thước và lít/kg để thiết kế thùng mục tiêu 2–2,5 kg; số đo Wokwi không thay thế kiểm thử cơ khí.

### 2026-09-25 — S1: build + lint pass, run blocked thiếu token

- Thay đổi và file liên quan: không sửa firmware; chỉ cài toolchain và cập nhật `STATUS.md`. Audit `src/main.cpp` (GPIO 18/19/23/27/26/2, ngưỡng 20/25/5%, servo 0/90° 800 ms) khớp tài liệu S1, không viết lại.
- Quyết định kỹ thuật và lý do: cài PlatformIO Core 6.2.0 (`~/Library/Python/3.14/bin/pio`) và Wokwi CLI 0.27.1 (`~/.wokwi/bin/wokwi-cli`); giữ nguyên diagram/controller/sensor/GPIO; không ghi token vào repo.
- Lệnh/test thật đã chạy, exit code: `pio run` → exit 0 ([SUCCESS] 1.02 s, RAM 6.6%, Flash 21.9%); `wokwi-cli lint` → exit 0 (1 info `unsupported-part`, 0 error); `wokwi-cli . --timeout 20000 --expect-text "IoT Pet Feeder - Week 2 Device Prototype"` → exit 1 (thiếu token).
- Kết quả quan sát: build và lint pass; run dừng ở lỗi `Missing WOKWI_CLI_TOKEN`; banner Serial, lệnh `h`/`x` và T2-01–T2-07 chưa chạy được nên CSV giữ `Not run`.
- Bằng chứng (đường dẫn): `evidence/W02/pio-run-20260925-build2.log`, `evidence/W02/wokwi-lint-20260925.log`, `evidence/W02/wokwi-run-20260925.log`, `evidence/W02/wokwi-run-20260925-retry.log` (chạy lại vẫn exit 1 thiếu token), `evidence/W02/static-crosscheck-20260925.log` (đối chiếu tĩnh công thức level và chân diagram — là phân tích, không phải kết quả chạy; CSV giữ `Not run`), `evidence/W02/environment-20260925.log` (phiên bản OS/Python/PIO/Wokwi CLI/platform).
- Acceptance criteria đạt/chưa đạt: build/lint đạt một phần AC-01; AC-01 đầy đủ (Serial + T2) chưa đạt vì thiếu token.
- Lỗi còn mở: BLOCKER — cần người dùng tự tạo token tại https://wokwi.com/dashboard/ci và chạy `export WOKWI_CLI_TOKEN=<token>` trong chính terminal rồi chạy lại lệnh run; không đưa token vào file/log/slide.
- Nội dung chính xác có thể đưa vào PPT/DOCX: chỉ "firmware build thành công bằng PlatformIO, lint Wokwi không lỗi"; chưa được ghi "đã chạy mô phỏng/T2" vào slide.

### 2026-09-25 — S1: run + Serial h/x + T2-01–T2-07 pass

- Thay đổi và file liên quan: không sửa firmware; thêm 9 scenario YAML + 9 serial log vào `evidence/W02/`; cập nhật `test-cases.csv` (7 ca Pass kèm actual) và bảng này.
- Quyết định kỹ thuật và lý do: dùng `wokwi-cli --scenario` để tự động bấm nút/gửi serial/đổi khoảng cách HC-SR04 (`set-control ultrasonic distance` hoạt động dù docs chưa ghi); `expect-pin` cần `pin: D2` + key `value` (key `expected` trong ví dụ docs sai). Token do người dùng cấp trong env, không ghi vào repo/log.
- Lệnh/test thật đã chạy, exit code: run banner exit 0; `serial-hx` exit 0; T2-01–T2-07 exit 0 toàn bộ (T2-05 cần 3 lần chạy do dò tên pin/key `expect-pin`).
- Kết quả quan sát: banner + HELP + `x` bật/tắt fault + hồi phục IDLE; T2-01 5.1cm→99.7% IDLE; T2-02 15.2cm→49.1% IDLE; T2-03 22.3cm→~13.5% `low_food_enter` lowFood true; T2-04 24.3cm→3.5% FEED bị reject đúng lý do; T2-05 `x`→FAULT + GPIO D2=1 (LED sáng); T2-06 accepted→completed→IDLE; T2-07 giữ nút chỉ 1 accepted/1 completed/0 rejected.
- Bằng chứng (đường dẫn): `evidence/W02/wokwi-run-20260925-auto.log`, `evidence/W02/serial-hx-20260925.log`, `evidence/W02/T2-*-20260925.log`, `evidence/W02/scenarios/*.yaml`.
- Acceptance criteria đạt/chưa đạt: AC-01 đạt (đổi input nhiều lần, actuator phản ứng, có ca từ chối T2-04 + ca lỗi T2-05).
- Lỗi còn mở: sai số đo HC-SR04 mô phỏng ~+0.1–0.3 cm so với giá trị đặt (không ảnh hưởng verdict vì CSV ghi "about"); T2-05 dùng lệnh `x` thay cho nút FAULT đỏ (CSV cho phép "or").
- Nội dung chính xác có thể đưa vào PPT/DOCX: "mô phỏng Wokwi chạy firmware thật, 7/7 ca T2 pass, có ca từ chối khi hết hạt và ca lỗi cảm biến".

### 2026-09-27 — Quan sát Wokwi do người dùng báo và quyết định thiết kế

- Người dùng báo đã trực tiếp quan sát trên Wokwi: FEED làm servo vận hành đúng chu kỳ; nhấn nhiều lần trong tình huống đã thử chỉ có một chu kỳ; bấm FAULT làm LED xanh trên ESP32 sáng và chặn FEED. Đây là **quan sát do người dùng thuật lại**, không phải lần chạy lại hoặc file video/ảnh do phiên này tạo ra. Kết quả chạy CLI ngày 25/09 vẫn ở các log T2.
- R-07/R-08 trong `REVIEW.md` còn yêu cầu lưu bằng chứng trực quan độc lập vào dự án nếu dùng để đóng tiêu chí nộp bài; không cần suy ra firmware lỗi chỉ vì trước đó chưa có video. Không đánh dấu hoàn tất phần cứng vật lý hoặc gram thực cấp từ quan sát Wokwi.
- Đã chốt **giữ ESP32**. Mục tiêu thùng chứa **2–2,5 kg hạt**; thể tích và kích thước cần đo bằng đúng loại hạt thực tế.
- [Ghi chú nghiên cứu sau báo cáo](../../../docs/PHAN_TICH_GOI_Y_SAU_BAO_CAO_2026-09-27.md) đã cập nhật hướng W3/V2: một HX711 mô phỏng ở chén, kiểm tra lượng hạt tồn trước lệnh xả; giữ snapshot W2. Chưa sửa firmware/diagram cho HX711 và chưa chạy ca cân chén.
- Người dùng nêu giả thuyết dùng servo khỏe hơn để tránh kẹt. Đây **chưa phải quyết định đổi servo**; chưa có thử nghiệm cơ khí với hạt thật. [Nguồn điều phối chung](../../../SOURCE_OF_TRUTH.md) ghi cách phân biệt thiếu mô-men với tắc ở phễu/ống/cửa và prompt giao session `grill`.
- Người dùng bổ sung ba rủi ro ưu tiên: (1) cửa xả kẹt/nghiền/rò và gram không lặp lại khi tải đầy/gần cạn, (2) khả năng sụt nguồn/reset với servo + ESP32 và quyết định không cắt tiền nguồn/dây để ép dự toán 500.000đ, (3) mất lịch khi Node-RED trên laptop tắt và nguy cơ xả trùng nếu thêm lịch cục bộ. **Đã chốt bản đầu không xả bù và chưa thêm lịch cục bộ.** Cả ba là yêu cầu thiết kế/kiểm thử, chưa phải lỗi phần cứng đã quan sát; chi tiết ở `SOURCE_OF_TRUTH.md` mục rủi ro.

## Mẫu cập nhật mỗi checkpoint

### 2026-10-06 — Đối chiếu roadmap và trạng thái source

- Đã đọc trực tiếp sheet kế hoạch 10 tuần của workbook; đối chiếu source/config, STATUS/REVIEW và báo cáo grill. Chưa có HX711, Wi-Fi/MQTT hoặc Node-RED flow trong source/project hiện hành; không chạy lại test trong lượt này.
- Có báo cáo `docs/GRILL_KET_HAT_2026-09-27.md`; đó là phân tích và đề xuất, chưa chứng minh hạt/nguồn/cơ khí đạt.
- [Roadmap đối chiếu](../../../docs/ROADMAP_VA_TIEN_DO_2026-10-06.md) ghi khuyến nghị ưu tiên W3 cơ sở → MQTT hai chiều → Node-RED/lịch/dashboard; HX711 là nâng cấp sau luồng bắt buộc. Đây là khuyến nghị, chưa đánh dấu triển khai hoặc đổi quyết định của người dùng.

### 2026-10-04 — Kiểm tra tiền điều kiện MQTT/Node-RED

- Đã đọc source/config hiện hành: chưa có Wi-Fi/MQTT trong firmware và chưa có Node-RED flow trong workspace. `npm list -g` không có Node-RED; userDir mặc định không tồn tại.
- Đã chạy kiểm tra TCP/process/Docker chỉ đọc: 127.0.0.1:1880, :1883, :8883 đều connection refused; không thấy process phù hợp hoặc container Node-RED/MQTT trong danh sách Docker chạy. Không dùng lỗi sandbox ban đầu làm kết quả về dịch vụ; các kiểm tra này đã chạy lại thành công với quyền được cấp.
- MQTT/TLS, publish/subscribe, telemetry, command/ACK, lịch, reconnect và chống lệnh trùng: **Not run**, chưa đủ tiền điều kiện. Dịch vụ cloud/máy khác/cổng khác chưa được kiểm tra vì chưa có địa chỉ/cấu hình.
- Bằng chứng: `evidence/W04/mqtt-nodered-preflight-20261004.md`. Không sửa firmware, cài dịch vụ hoặc phát lệnh FEED. Người dùng đã được hỏi vị trí hệ thống nếu có triển khai ngoài workspace.

### 2026-10-27 — P3: polish bảng Lịch sử cân, promote production

- Thay đổi và file liên quan: `work/portA-p3-20261027/` (flows-p3.json ce146205, apply-p3.py,
  tests/check-p3.mjs, P3_REPORT.md, evidence/, control/); `.agent/tasks/upgrade-mass-history-20261024/REVIEW_P3.md`;
  `evidence/CONTROL_P3_STAGE.json`; `evidence/CONTROL_P3_PROMOTION.json`;
  `work/hooks-stage-20261026/real-flows-range-ui-fixed-p3.json`; `SOURCE_OF_TRUTH.md` (D-24).
- Quyết định kỹ thuật và lý do: đóng bốn P3 của Port A trong phạm vi UI (không schema/DDL, không SQL text,
  không writer/MQTT/feed): hourly chỉ truy vấn khi khoảng ≤48 giờ và cap 240 giờ mới nhất; nhãn tĩnh
  "Tóm tắt" vì `msg.ui_control` chỉ áp lần render đầu; WCAG 9 cặp đạt; card flex để footer không bị cắt.
- Lệnh/test thật đã chạy, exit code: `node tests/check-p3.mjs` → 22/22 PASS, exit 0 (Control chạy lại);
  `shasum -a 256 -c P3_MANIFEST.sha256` → 31/31 OK, 0 FAILED; stage Node-RED 3.6.6 thật render 1440×900
  và 390×844 với DB copy 1 hàng thật + DB tổng hợp 7 hàng (nhãn SYNTHETIC).
- Kết quả quan sát: production `/data/flows.json` = ce146205... (132 node), container healthy, `/ui` 200,
  `/settings` 401, MQTT connected `iotmypet27-nodered-02`, DB vẫn 2/2; dashboard "Hôm nay: 1 cữ · — · thiếu 1".
- Bằng chứng (đường dẫn): `evidence/CONTROL_P3_STAGE.json`, `evidence/CONTROL_P3_PROMOTION.json`,
  `work/portA-p3-20261027/evidence/control-*.png`, backup `/Users/khoado/IoT_MyPet_backups/portA-p3-20261027-141146`.
- Acceptance criteria đạt/chưa đạt: P3-1..P3-4 đạt trong phạm vi UI/render; chưa có E2E mới sau thay đổi UI,
  chưa có gram thật/HX711, không `MANUAL_PASS`.
- Lỗi còn mở: không P1/P2; Port B candidate (3012a90f) phải rebase lên ce146205 trước khi migrate/promote.
- Nội dung chính xác có thể đưa vào PPT/DOCX: "Bảng Lịch sử cân production đã được polish: nhãn rõ theo
  ngữ cảnh, contrast đạt WCAG, không cắt nội dung khi nhiều dòng, tổng hợp theo giờ tự ẩn với khoảng dài."

### 2026-10-27 — Port B: ledger từng cữ + cột source, promote production

- Thay đổi và file liên quan: `work/portb-20261027-rebase/` (flow 134 node fb381b55, history/, tests/,
  evidence/, PORTB_REPORT.md); `REVIEW_PORTB_REBASE.md`; `evidence/CONTROL_PORTB_STAGE.json`;
  `evidence/CONTROL_PORTB_PROMOTION.json`; `work/hooks-stage-20261026/real-flows-portb-20261027.json`;
  `work/hooks-stage-20261026/mypet-history-writer-portb.js`; `SOURCE_OF_TRUTH.md` (D-25).
- Quyết định kỹ thuật và lý do: tách bảng "Từng cữ" khỏi bảng aggregate đã duyệt; cột `source` thêm bằng
  migration có guard; query `range-rows` half-open, mỗi cữ một dòng, NULL gram giữ NULL. Whitelist query nằm
  trong runtime node `/data/nodes/mypet-history-writer.js` nên promote phải kèm module, không chỉ flow.
- Lệnh/test thật đã chạy, exit code: `tests/run.mjs` 30/30, `dispatch.mjs` 14/14, `batch.mjs` 6/6,
  `migrate.mjs` trên bản copy `changed:true`→`false`; stage Node-RED 3.6.6 render 1440/390; production
  batch log `rows ok rows=2`.
- Kết quả quan sát: `/data/flows.json` fb381b55 (134 node), writer mới, DB có `source` (2/2 hàng cũ NULL →
  "Không rõ"); "Từng cữ" hiện 2 hàng thật (Hoàn tất; Từ chối · expired), footer không cắt, 390 không tràn.
- Bằng chứng (đường dẫn): `evidence/CONTROL_PORTB_*.json`, ảnh `control-prod-ledger-1440.png`/`-390.png`,
  backup `/Users/khoado/IoT_MyPet_backups/portb-20261027-143618`.
- Acceptance criteria đạt/chưa đạt: ledger + source + migration đạt trong scope đã review; chưa có cữ mới với
  `source = manual|schedule` thật, chưa gram thật/HX711, không `MANUAL_PASS`.
- Lỗi còn mở: không P1/P2. Việc tiếp: hardware/BOM hoặc một cữ E2E để có `source` thật.
- Nội dung chính xác có thể đưa vào PPT/DOCX: "Dashboard có bảng từng cữ kèm nguồn lệnh (thủ công/theo lịch);
  dữ liệu cũ hiển thị 'Không rõ' thay vì đoán nguồn."

### 2026-10-27 — Cữ "Thủ công" hoàn tất (MOCK), đóng vòng demo Port B

- Thay đổi và file liên quan: `evidence/MOCK_MANUAL_ROW_20261027.json`,
  `work/portb-20261027-rebase/evidence/control-ledger-mock-1440.png`/`-390.png`, `SOURCE_OF_TRUTH.md` (D-26).
- Quyết định kỹ thuật và lý do: Wokwi CLI hết quota CI tháng và không có board thật; người dùng chấp thuận mock và yêu cầu
  ghi rõ nguồn gốc. Dùng `simulation/mock_esp32_local.py` (TLS + feeder01), không sửa firmware/flow.
- Lệnh/test thật đã chạy, exit code: mock chạy foreground session, bấm "Cho ăn ngay" qua trình duyệt; DB đọc lại bằng sqlite3.
- Kết quả quan sát: `mvqehjm0q12dj4` completed, source manual; ledger dòng đầu "15:05 27/10/2026 · Thủ công · Hoàn tất";
  DB 5 commands / 5 cycles; tóm tắt "Hôm nay 2 cữ · — · thiếu 2".
- Bằng chứng (đường dẫn): `evidence/MOCK_MANUAL_ROW_20261027.json` (có mục `not_evidence_for`).
- Acceptance criteria đạt/chưa đạt: UI/DB/source path đạt; firmware/servo/gram KHÔNG đạt và không claim.
- Lỗi còn mở: không. Hai hàng `Thủ công · Từ chối · expired` từ lần thử Wokwi được giữ làm lịch sử.
- Nội dung chính xác có thể đưa vào PPT/DOCX: "Bảng từng cữ phân biệt nguồn Thủ công/Theo lịch; cữ minh hoạ trong buổi
  demo được tạo bằng thiết bị mô phỏng (mock), không phải phần cứng."

### 2026-10-27 — Bot Telegram nhận lệnh (/status /feed /help /id), promote production

- Thay đổi và file liên quan: `work/telegram-cmd-20261027/` (flows-telegram.json 9602245e, 142 node,
  build, tests, report); `REVIEW_TELEGRAM.md`; `evidence/CONTROL_TELEGRAM_PROMOTION.json`;
  `SOURCE_OF_TRUTH.md` (D-27).
- Quyết định kỹ thuật và lý do: thêm nhánh nhận bằng polling `getUpdates` 4 s thay vì webhook (không mở
  ingress); allowlist exact/fail-closed; `/feed` dùng đúng `fn-build-cmd` để giữ các guard hiện có và
  không double-feed.
- Lệnh/test thật đã chạy, exit code: `node tests/dispatch.mjs` 20/20 PASS (stub local, không gọi Telegram);
  production `getMyCommands` trả 3 lệnh, `getWebhookInfo.allowed_updates=["message"]`, không lỗi trong log.
- Kết quả quan sát: `/data/flows.json` = 9602245e (142 node), `/ui` 200, `/settings` 401; backup
  `/Users/khoado/IoT_MyPet_backups/telegram-cmd-20261027-153809`.
- Bằng chứng (đường dẫn): `evidence/CONTROL_TELEGRAM_PROMOTION.json`, `work/telegram-cmd-20261027/evidence/`.
- Acceptance criteria đạt/chưa đạt: phần nhận lệnh + bảo mật + test đạt; **chưa** có vòng `/status` thật do
  người dùng gửi và `/feed` thật với thiết bị online.
- Lỗi còn mở: không P1/P2 (TG-F1 đã sửa); TG-F2/F3 đóng.
- Nội dung chính xác có thể đưa vào PPT/DOCX: "Bot Telegram vừa gửi thông báo vừa trả lời lệnh /status,
  /feed, /help; chỉ chat được cấp quyền mới điều khiển được."

### YYYY-MM-DD — Sx: tên checkpoint

- Thay đổi và file liên quan:
- Quyết định kỹ thuật và lý do:
- Lệnh/test thật đã chạy, exit code:
- Kết quả quan sát:
- Bằng chứng (đường dẫn):
- Acceptance criteria đạt/chưa đạt:
- Lỗi còn mở:
- Nội dung chính xác có thể đưa vào PPT/DOCX:
