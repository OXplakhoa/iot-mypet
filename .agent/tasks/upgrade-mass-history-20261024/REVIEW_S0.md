# REVIEW_S0 — Delta review of S0 planning repairs (paper only)

**Ngày review:** 24/10/2026 (Asia/Ho_Chi_Minh)
**Vai trò:** session Review độc lập. Chỉ đọc + viết file này.
**Trạng thái:** `DELTA REVIEW DELIVERED — KHÔNG PASS TRIỂN KHAI, KHÔNG E2E, KHÔNG PHẦN CỨNG, KHÔNG MANUAL_PASS.`
Không sửa product/checkpoint/revised, không cài module, không build, không SQL execution,
không dịch vụ/provision/import/tunnel/MQTT/Telegram/LAN, không dừng tiến trình, không đọc secret/
token/private key/môi trường tiến trình, không mua, không commit/push.

## 0. Phạm vi và ranh giới

- Đối tượng: 8 file ứng viên trong `docs/purchase-20261024/revised-s0/` + `IMPLEMENT_S0.md` +
  `S0_MANIFEST.sha256`, đối chiếu từng delta với 7 tài liệu gốc, Review A (F-01…F-25),
  `CONTROL_REVIEW_A_DISPOSITION.md`, flow/firmware hiện hành.
- Ghi chú Control là tư vấn, không phải kết luận Review. Review không lặp broad vendor research;
  chỉ kiểm mục tiêu khi phát hiện phụ thuộc vào đó (F-11 đã áp dụng hiệu chỉnh của Control).
- Không có SQL nào được chạy: mọi nhận xét schema/SQL là suy luận tĩnh, không phải DB đã test hay
  tích hợp Node-RED. Không có build/lint/simulator/MQTT/E2E/gram nào được công nhận ở đây.
- `mock.log` khả biến (mtime 17:31 hôm nay, vẫn tăng) — loại khỏi bằng chứng, không dừng tiến trình.

## 1. Hash: pinned targets, before/after, drift

Lệnh đã chạy (nhẹ, tuần tự, chỉ đọc): `shasum -a 256` trên manifest/IMPLEMENT_S0/REVIEW_A/
flow/main/originals/revised; `git rev-parse` (xác nhận không có Git); `python3 csv.reader`
đếm dòng/cột 4 file CSV; recompute A/B/C + weighted total; `choice_group` exclusivity;
`grep` quét defect (ts/literal unknown/overload_stop/488/VAT-add/MQTT_PORT_OVERRIDE/-D/dispensedG);
spot-check ~30 dòng trích dẫn của IMPLEMENT_S0; `os.path.exists` cho link tương đối;
`ls` metadata log (không đọc nội dung).

| File | SHA-256 Review đo | Kỳ vọng tại dispatch | Kết luận |
|---|---|---|---|
| `S0_MANIFEST.sha256` | `f298cdbe…4884c95e2a` | `f298cdbe…4884c95e2a` | khớp |
| `IMPLEMENT_S0.md` | `cd8e5018…097779b4f` | `cd8e5018…097779b4f` | khớp |
| `REVIEW_A.md` | `299da982…0be401` | `299da982…0be401` | khớp |
| `nodered/mypet-flow.json` | `e99dea69…561c6fb23` | `e99dea69…561c6fb23` | không đổi |
| `firmware/…/src/main.cpp` | `36c00fff…3464a8d07` | `36c00fff…3464a8d07` | không đổi |
| 7 tài liệu gốc | 7 hash khớp Review A (`0d4fd7ec…`, `1c7192b5…`, `c9cca043…`, `6b914178…`, `944ad266…`, `acea73d4…`, `2e801d06…`) | không đổi | không drift |
| `simulation/wokwi_week2/*` | `4042376d…` / `f39c8971…` | khớp Review A | đóng băng |
| `simulation/wokwi_v2/*` | `36c00fff…` / `f39c8971…` | khớp Review A | đóng băng |
| Git | `fatal: not a git repository` | như trước | dùng hash file |

| File revised | SHA-256 (khớp manifest 9/9) | Đối chiếu IMPLEMENT_S0 §2 |
|---|---|---|
| `revised-s0/README.md` | `20f94848…e24fd07` | khớp |
| `revised-s0/PURCHASE_BRIEF.md` | `c7885327…27b72a9e0` | khớp |
| `revised-s0/SHOPPING_LIST.csv` | `eb479a05…b3684cb32` | khớp |
| `revised-s0/QUOTE_EVIDENCE.csv` | `25aa0d2a…3995197069` | khớp |
| `revised-s0/TIN_NHAN_GUI_NGUOI_QUEN.md` | `47d51238…41c8426` | khớp |
| `revised-s0/MEASUREMENT_AND_HISTORY_PLAN.md` | `8e21ca5d…30196e69e1` | khớp |
| `revised-s0/WOKWI_PLAN.md` | `c0768cce…69ff5696b9` | khớp |
| `revised-s0/UI_STAGE1.md` | `6ebd95e4…cb6f3d2690` | khớp |

- Manifest bao phủ 9/9 (8 revised + IMPLEMENT_S0); manifest không tự băm chính nó (đã khai báo).
- CSV: gốc = 51 data/17 cột và 13 data/10 cột (mọi dòng đủ rộng); revised = 51 data/**18 cột**
  (`choice_group` mới) và 13 data/**11 cột** (`page_notes` mới), mọi dòng đủ rộng. Khớp F-08.
- Số học tự recompute: A = 95+27+18+38+75+50 = **303.000**; B = 303+27+22+25+90 = **467.000**;
  C = 467+16,2 = **483.200**; weighted `unit_price×buy_qty` toàn CSV revised = **483.200** = C.
- `choice_group`: HX711 chỉ 1 nhánh buy>0 (E-04B); servo_source 1 (E-03); calibration_reference 0
  (cả hai buy=0, đúng vì chưa chọn); fastener_scheme 2 nhánh buy>0 là F-01+F-02 (hai cỡ vít khác
  nhau, đều chưa giá) với F-05 buy=0 — đúng semantics loại trừ.
- Quét defect: không còn `WHERE ts`, không còn literal `'unknown'` (chỉ còn dòng chú thích
  "KHÔNG có literal 'unknown'"), không còn `overload_stop` khẳng định, không còn headline 488k
  (chỉ còn câu "Không lập phong bì 488k"), không còn phép cộng VAT (chỉ còn "Không cộng 10%"),
  `MQTT_PORT_OVERRIDE` chỉ xuất hiện trong câu "không tồn tại", không còn khối `pio run -D` hợp lệ.
  Firmware không báo `dispensedG` (chỉ `netDeltaG` + chất lượng); V3-02 không có `dispensedG`.
- Link tương đối trong 8 file revised: **0 link gãy**; README phân biệt rõ bản revised vs `../` gốc.
- Dòng trích dẫn của IMPLEMENT_S0 kiểm đúng vị trí, trừ 1 lệch một dòng (S0-R7, không ảnh hưởng).

## 2. Bảng đóng F-01…F-25

Loại: `P` = sửa giấy xác nhận độc lập · `H` = quyết định người dùng còn mở · `M` = đo vật lý hoãn ·
`I` = nghiệm thu implementation/runtime sau · `D` = bất đồng có nguồn (ghi rõ).

| F | Kết luận delta | Cơ sở (revised file:line đã kiểm) | Điều kiện còn lại |
|---|---|---|---|
| F-01 | **P** + H + M | M1/M2/M3 + bất biến "hai đầu ổn định không chứng minh không tiếp xúc" (`MEASUREMENT:91-113`); firmware chỉ báo `netDeltaG`, Node-RED áp policy (`:220,:239-248`); M3 mặc định → NULL + `unverified_access`, không cộng tổng (`:248-258`, §3.5); UI có hàng M3/no-food/ACK muộn; T4b kiểm M3 | Người dùng chọn M1/M2/M3; quy trình M1; thiết kế/giá M2; M11 chốt ngưỡng. Chưa chọn = chưa có gram hợp lệ |
| F-02 | **P** + I | Query dùng `event_at_utc IS NOT NULL` + half-open + `CAST(…AS INTEGER)+25200` cả giờ và ngày (`:544,:554,:562,:572`) | Chạy T1/T5 trên DB tạm ở slice sau |
| F-03 | **P** + I | Enum đúng literal flow + `CHECK` (`:296,:425`); UPDATE tường minh đường bình thường (2) và nhánh late (3), rejected (4), sweep (5), resolve (6) (`:470-502`); T2/T3 khớp literal | Chạy T2/T3 trên DB tạm |
| F-04 | **P** + I | `MQTT_PORT` đúng tên; `pio run --help` không có `-D` (Implement-reported, chưa độc lập rerun); đề xuất file `-c`/`PLATFORMIO_BUILD_FLAGS` + placeholder, không secret argv; cách cuối chờ Control xác nhận (`WOKWI:180-200`) | Control xác nhận mechanism; L1 chưa chạy |
| F-05 | **P** + M + H | `no_food_floor` thực nghiệm, tạm 2,0 g; dưới ngưỡng → `no_food_suspected` + NULL, không 0 g (`:146`, §3.2–3.3); T4a/b/c | M11 chốt ngưỡng; người dùng chấp nhận |
| F-06 | **P** + M | Khe 0,3–0,5 mm là tạm, chốt từ độ võng + M5/M8 (`MEASUREMENT:45`; `PURCHASE` §7.3); chỉ `overload_suspected` + NULL, không detector bịa; V3-04 ghi rõ không chứng minh cơ khí | Đo M5/M8 + datasheet đúng model |
| F-07 | **P** + I | Giữ `FEEDING` suốt cửa sổ; bảng chặn 4 nguồn (MQTT/lịch/nút FEED/nút FAULT) (`:166-180`); `completed` sau đo, lỗi đo vẫn `completed` + mass lỗi, `rejected` chỉ khi chưa mở cửa; watchdog ≤12 s; ACK qua outbox, không mạng trong cửa sổ; §5.4 khai báo firmware hiện phát `completed` ngay → đổi ở slice sau; V3-07 | Firmware slice sau + chạy V3-07 |
| F-08 | **P** | IMPLEMENT_S0 §5 + §9 ghi đúng 51/18 và 13/11 — Review đo khớp | Không còn |
| F-09 | **P** + H | `choice_group` 4 nhóm; E-04 buy=0/E-04B buy=1/E-04C buy=0; F-05/E-14/CAL-01 buy=0; giỏ A/B/C (`PURCHASE:228-245`) | Người dùng/người quen chọn HX711/chuẩn/vít |
| F-10 | **P** | Bỏ phong bì; A/B/C chỉ gồm dòng đã biết giá + danh sách chưa giá tách riêng (`:246-260`) | Báo giá các dòng chưa giá |
| F-11 | **P** + D | Bỏ suất VAT chung và mọi phép cộng VAT (`:223-224`); giữ nguyên văn seller: caka "Chưa bao gồm VAT" (không suất), hshop V-SKU chỉ cho HS0247V/HS0211V + "hoá đơn chưa xác nhận", HS0650 `khong ghi` (CSV `vat_note` + `page_notes`) | Hoá đơn/suất/ship seller xác nhận. **D:** Review A đề nghị bỏ mọi nhãn "đã gồm thuế"; Control chứng minh trang hshop có câu V-SKU → giữ nguyên văn có nguồn cho đúng SKU là đúng, không suy rộng, không cộng VAT |
| F-12 | **P** + I | Phân biệt project giao vs runtime, `contextStorage` chưa kiểm + bước đọc `settings.js` runtime (`:342-356`) | Kiểm runtime ở slice DB |
| F-13 | **P** + I | V3-02 +25 g (≈10,5 count), dung sai ±3, không hứa ±2 g (`WOKWI:128`, §2.2) | Chạy L3 |
| F-14 | **P** | 7 hàng mới: no-food, M3, ACK muộn, ngày sai, DB read/write lỗi, lưu-vs-live (`UI:335-343`), đều không 0 g | Thiết kế chi tiết ở Stage 2 |
| F-15 | **P** | LED 1 lắp + 1 dự phòng, khớp GPIO2 (`PURCHASE:119`; CSV:11) | Không còn |
| F-16 | **P** | F-03 1.620đ/chiếc, gói 10 = 16.200đ, `unit_price_vnd`=16200 (`:183`; CSV:43; QUOTE `page_notes`) | Báo giá lại theo gói |
| F-17 | **P** + M | Bỏ ví dụ 6,3 L; 0,35–0,45 là tham khảo không nguồn, M1 quyết định (`:348`) | Đo M1 3 lần |
| F-18 | **P** | E-09 = 1 bộ, W-04 = 1 hộp, W-06 = 1 gói (CSV:13 và Brief §3.3) | Không còn |
| F-19 | **P** | M-08 buy=1, `pack_note` "goi 10", lắp 2 + DP 2 (CSV:36) | Khe thật chốt sau M5/M8 |
| F-20 | **P** | "theo gói bán sẵn (10/20/50 cái)" + vít load cell (TIN_NHAN ~:50) | Không còn |
| F-21 | **P** + I | `CAST(event_at_utc/1000 AS INTEGER)+25200` cả hai query (`:544,:562`) | T5 trên DB tạm |
| F-22 | **P** + M | Backup hệ số + `calVersion`; hiệu chuẩn lại sau flash/erase/đổi partition; không khẳng định mọi lần nạp đều xoá (`:78-82`) | Quy trình flash thật |
| F-23 | Ghi nhận, H mở | Không đổi tài liệu là đúng; README + IMPLEMENT_S0 ghi mock ngoài phạm vi; tiến trình **vẫn chạy** (mtime 17:31) | Người dùng dừng mock trước khi đóng gói bằng chứng |
| F-24 | **P** + H | Contrast WCAG AA 4.5:1 + target ≥44 px thành gate Stage 2 (`UI:449`, Q2 `:404`) | Stage 2; chọn dark/light |
| F-25 | **P** + D + M/H | 75k + "trang không ghi tồn kho", 70k là MG995R liên quan, yêu cầu ảnh nhãn/horn/tồn kho (`PURCHASE:217`; QUOTE:7) | Seller gửi ảnh/nhãn/tồn kho |

Không F nào "đóng vĩnh viễn": `P` chỉ đóng trên giấy; `I/M/H` cần test/đo/quyết định thật.

## 3. Phát hiện mới của delta (ưu tiên sửa)

**S0-R1 (P2) — Tin nhắn còn dòng presumes cấp HX711 3,3 V, mâu thuẫn A/B/D.**
- File: `docs/purchase-20261024/revised-s0/TIN_NHAN_GUI_NGUOI_QUEN.md:91-92` ("mình cấp HX711 bằng
  3,3V nên DOUT phải ≤ 3,3V").
- Trigger: người quen đọc §3(6) sau khi §1(4-5,15) vừa hỏi rail tách/level shifter theo A/B.
- Hậu quả: chỉ dẫn đo sai (nếu chọn B 5 V + shifter thì DOUT 5 V trước shifter là đúng; đo theo câu
  này gây hoang mang hoặc nối sai GPIO).
- Sửa: đổi thành "đo mức cao DOUT/SCK theo phương án A/B đã chọn tại M10 trước khi nối GPIO; không
  cấp mặc định 3,3 V toàn board (phương án C đã loại)". Acceptance: §3(6) nhất quán §1(4-5,15) và
  MEASUREMENT §2.2.1. **Sửa trước khi gửi tin nhắn.**

**S0-R2 (P3) — Ghi chú E-02 "gia du phong NGOAI subtotal 6 mon" đã lỗi thời.**
- File: `revised-s0/SHOPPING_LIST.csv:3` (E-02 notes).
- Giỏ B revised đã gồm spare HC-SR04 (27k trong 467k). Ghi chú đúng cho giỏ A nhưng gây hiểu nhầm
  khi đọc cùng B. Sửa: "spare ngoài giỏ A; đã gồm trong giỏ B".

**S0-R3 (P3) — INSERT lúc accepted không đặt `accepted_time_source`.**
- File: `revised-s0/MEASUREMENT_AND_HISTORY_PLAN.md:468-470` (bước 1) vs schema `:410-424`.
- Đường bình thường không bao giờ điền `accepted_time_source` (chỉ nhánh fallback_terminal có).
  Sửa: thêm `'receipt'` vào INSERT (1) hoặc ghi rõ NULL = chưa chuẩn hoá. Kiểm ở T1.

**S0-R4 (P3) — Sweep timeout đóng dấu `event_at_utc` + `receipt_exact`, timeout lọt vào COUNT(*) giờ.**
- File: `:490-491` (bước 5) vs query giờ `:544-560`.
- Trigger: cữ timeout (không ACK cuối) vẫn có `event_at_utc` và quality exact → bị đếm trong `cycles`
  của biểu đồ giờ dù chưa terminal-thành-công.
- Sửa (chọn một, ghi rõ): (a) để timeout `event_at_utc=NULL` + quality riêng cho đến khi late ACK/
  resolve; hoặc (b) giữ và định nghĩa `cycles` = mọi dòng đã ghi (gồm timeout). Đồng bộ T3/T5 expected.

**S0-R5 (P3) — Thiếu SQL sweep cho `commands` (pending chưa accepted bao giờ).**
- File: `:502` ("`commands` cập nhật song song" nhưng không có câu lệnh).
- `cycles` chỉ sinh dòng từ accepted; lệnh timeout khi chưa accepted chỉ sống ở `commands`.
  Sửa: thêm 2 câu `commands` (timeout sweep + resolve) hoặc ghi rõ sweep commands do flow sweep hiện
  hành đảm nhiệm và DB chỉ mirror. Không chặn S2 (T1–T10 chỉ dùng `cycles`), nhưng phải rõ trước
  khi viết tích hợp Node-RED.

**S0-R6 (P3) — Hai quy ước tare song song.**
- File: §2.3(1) (tare bàn trống) vs §3.2(3) ("…hoặc đã tare có chén").
- Hai quy ước cho hai baseline khác nhau (nền = chén rỗng vs nền ≈ 0), dễ làm sai `bowlPresent ±100 g`.
  Sửa: chọn một quy ước chuẩn (khuyến nghị tare bàn trống + ngưỡng chén rỗng), quy ước còn lại chỉ
  là fallback có ghi nhãn. Kiểm ở M11/T10.

**S0-R7 (info) — Lệch một dòng trích dẫn.**
- `IMPLEMENT_S0.md` §3 F-07 ghi `MEASUREMENT :319 (§5.3)`; header §5.3 thực tế ở **:318**.
  Không ảnh hưởng nội dung; sửa khi chạm file.

## 4. Bốn verdict riêng biệt

1. **Purchasing — RFQ-READY (ứng viên, sau delta này), ORDER VẪN BLOCKED.**
   Revised đúng khung yêu-cầu-báo-giá: giỏ khả dụng dùng HX711 18k (12k reference-only, buy=0),
   choice_group không trùng mua, M-02 không 0đ tự động, E-16 đã gộp, giá gói F-03 đúng, thuế nguyên
   văn seller không cộng VAT, A/B/C = 303/467/483,2k đã recompute khớp, fuse/tụ/diode là đề xuất,
   exclusions đầy đủ, servo/horn/tồn kho và M-geometry còn mở. **Điều kiện gửi tin nhắn: sửa S0-R1
   trước.** Đặt hàng/cắt/gia công blocked cho tới khi có báo giá + M1–M8 + xác nhận seller/công/ship.

2. **Measurement/history — PAPER READY FOR BOUNDED S2 (DB tạm cô lập); firmware/tích hợp vẫn tương lai.**
   M1/M2/M3 + bất biến trung thực, firmware báo `netDeltaG` (không `dispensedG`), policy Node-RED,
   M3 mặc định NULL toàn tuyến (API/schema/UI/test), schema literals + CHECK, UPDATE bình
   thường + late tường minh, provenance giờ nhận vs giờ xả, half-open VN + counts đủ
   (completed/measured/missing/unverified/approx), 10 test khớp schema — tất cả xác nhận trên giấy.
   S0-R3…R6 là P3, gộp vào ghi chú viết test S2 hoặc patch giấy một dòng, không cần vòng S0 mới.
   Tích hợp module/transaction/binding, firmware giữ-FEEDING/delay-completed, M-choice, M10/M11 và
   phần cứng vẫn là `I/M/H` — không công nhận ở đây.

3. **Wokwi — L1–L3 READY SAU KHI CONTROL XÁC NHẬN MECHANISM; L4/L5 BLOCKED.**
   Macro đúng, `-D` khai báo không hợp lệ, file `-c`/env + placeholder + không secret argv, host+port/
   SAN/CA vẫn bắt buộc, V3 tách riêng, bước 25 g ±3 nhất quán raw model, V3-07 khoá cửa sổ, V3-04
   không bịa stop-contact, L1–L5 NOT RUN. Chờ Control xác nhận cách truyền build_flags cuối trước
   khi ghi runbook; không chạy gì ở đây.

4. **UI Stage 1 — READY FOR HUMAN DIRECTION CHOICE.**
   7 trạng thái mới đúng và không 0 g; screenshots/auth/mobile đã hạ về "ảnh 22/10 bản cũ, runtime
   chưa kiểm"; Telegram giữ xác nhận người dùng + chưa gửi luồng mới; A/B/C + hero/theme/date/
   framework (Q1–Q5) vẫn của người dùng; 3.6.6 là tradeoff có điều kiện, không migrate; không duyệt
   prototype. Stage 2 gated on direction + Q1–Q5 + contrast/target.

## 5. Việc tiếp theo

### 5a. Cho Implement (paper nhỏ, không code/chạy)

1. Sửa S0-R1 (dòng DOUT 3,3 V trong tin nhắn) — bắt buộc trước khi người dùng gửi RFQ.
2. S0-R2…R6 gộp một patch giấy: note E-02, `accepted_time_source='receipt'`, quy ước timeout
   trong COUNT(*) giờ, SQL sweep `commands`, một quy ước tare chuẩn; băm lại revised + manifest
   bổ sung (không chạm bản gốc/product).
3. Sửa S0-R7 khi chạm file. Không dựng V3/DB/flow/firmware, không PASS/E2E.

### 5b. Yêu cầu nghiên cứu cho Control (file riêng, không sửa revised)

1. **Build flags:** cách truyền `-D` đúng cho PlatformIO đang dùng (file `-c` vs
   `PLATFORMIO_BUILD_FLAGS`, quoting chuỗi, env precedence) — chốt S0-R mechanism, phục vụ V3 L1.
2. **SQLite module:** `node-red-node-sqlite` 2.0.1 — transaction nhiều câu một node
   (`BEGIN IMMEDIATE/COMMIT/ROLLBACK`), parameter binding cho UPDATE có điều kiện, failure paths;
   temp-DB tests không chứng minh tích hợp — phục vụ S2-tích hợp sau S2-cô-lập.
3. **Seller:** hoá đơn/suất VAT/ship 4 seller; ảnh nhãn/horn/tồn kho servo MG996R 180°; tồn kho thật
   HX711 18k; datasheet/độ võng đúng model cell (ren M4/M5) cho khe chặn.
4. **Dashboard:** đối chiếu migration guide FlowFuse với 33 node `ui_*` (khối lượng viết lại) để giữ
   khuyến nghị 3.6.6-tradeoff có căn cứ.
5. Không liên hệ seller, không mua, không provision; M-geometry và báo giá chờ người dùng/người quen.

### 5c. Quyết định/đo cho người dùng + người quen (không làm thay)

1. Sửa S0-R1 rồi gửi RFQ; thu báo giá/món có sẵn/công/ship/cân chuẩn (E-14 hoặc CAL-01).
2. Đo M1–M12 trước cắt/đặt vít (đặc biệt M4 tai servo, M5 ren cell, M8 khe chặn, M10 rail/DOUT,
   M11 nhiễu → chốt `no_food_floor`).
3. Chọn: M1/M2/M3 (mặc định M3 = không gram); UI A/B/C + Q1–Q5 (kể cả ham muốn giữ ACK muộn trong
   biểu đồ giờ hay chỉ tổng ngày); ESP32 hiện có (bỏ E-01 = −95k?); chấp nhận >500k nếu tính công.
4. Dừng tiến trình mock trước mọi đóng gói bằng chứng (vẫn chạy lúc 17:31).
5. Không đặt hàng/chuyển tiền/chốt cắt-in cho tới khi có báo giá + số đo + lựa chọn trên.

## 6. Slice kế tiếp nhỏ nhất (đề xuất, không thực hiện)

**S2-cô-lập (được khuyến nghị, không bị chặn bởi UI/shopping):** viết trước + chạy 10 test T1–T10
đúng schema/§4.3/§5.2 revised trên `/tmp/mypet-test-<pid>.sqlite` (Node.js + sqlite, không Docker/
MQTT/Node-RED runtime, dọn file sau chạy), kèm ghi chú S0-R3…R6. Vào khi: S0-R1 đã sửa (độc lập với
S2) và delta này được chấp nhận. Ra khi: 10/10 trên DB tạm, NULL không bị bỏ qua, late/duplicate/
biên-ngày đúng. Không cài module vào container, không sửa flow — tích hợp Node-RED là slice riêng
sau khi Control trả lời 5b(2).
Song song ngoài code: RFQ (sau S0-R1) + chọn UI/M-choice + đo M — do người dùng/Control, không chặn S2.

## 7. Handoff tiếng Việt cho Control

> Control thân mến — delta S0 xong, kết luận độc lập, chỉ trên giấy.
> Manifest 9/9 và mọi hash gốc/sửa/flow/firmware/W2/V2 khớp; CSV 51/18 và 13/11 toàn vẹn; A/B/C
> 303/467/483,2k recompute khớp; F-01…F-25 đều có sửa giấy xác nhận được (chi tiết mục 2), với lưu ý
> F-11 giữ nguyên văn seller V-SKU theo hiệu chỉnh của Control và F-23 mock vẫn đang chạy.
> Còn 1 lỗi P2 phải sửa trước khi gửi tin nhắn: dòng DOUT 3,3 V (S0-R1) mâu thuẫn phương án A/B/D;
> 5 lỗi P3 gộp patch nhỏ (note spare, accepted_time_source, timeout trong COUNT giờ, sweep commands,
> hai quy ước tare) + 1 lệch dòng trích dẫn.
> Verdict: RFQ-ready sau khi sửa S0-R1, chưa được đặt hàng; measurement sẵn sàng cho S2 DB-tạm cô lập,
> không chờ UI/shopping; Wokwi L1–L3 chờ Control chốt mechanism build_flags; UI chờ người dùng chọn
> hướng. Đề nghị slice kế tiếp là S2-cô-lập, song song RFQ + lựa chọn M/UI + đo M. Không có gì là
> PASS/E2E/hardware/MANUAL_PASS. Dừng tại đây.
