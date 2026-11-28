# IMPLEMENT_S0_1 — Paper follow-up to the S0 delta review

**Ngày:** 25/10/2026 · **Vai trò:** Implement (bên ngoài)
**Phạm vi:** chỉ sửa tài liệu trên giấy cho S0-R1…R6; ghi nhận S0-R7. **Không** code/UI/flow/firmware/
DB, không build/cài/SQL, không dịch vụ/tunnel/MQTT/Telegram/LAN, không dừng tiến trình, không mua,
không commit/push.
**Trạng thái:** `S0.1 CANDIDATE — CHỜ DELTA REVIEW`. Không có `PASS`, `E2E`, `HARDWARE` hay
`MANUAL_PASS`.

## 0. Input pins (checked before editing)

| Target | SHA-256 đo | Kỳ vọng | Kết quả |
|---|---|---|---|
| `REVIEW_S0.md` | `a8434e5f101165fd1969572b211b085c453a837b2e4798872fbe6287317067ba` | như prompt | **khớp** |
| `S0_MANIFEST.sha256` | `f298cdbed9e59d4923b4b6e42c6aaef11d7809a4ec7ac74d693e9c4884c95e2a` | như prompt | **khớp** |
| `IMPLEMENT_S0.md` | `cd8e501852c3a66e193e636be86b58c70eea3d1362863562f049033097779b4f` | như prompt | **khớp** |
| `nodered/mypet-flow.json` | `e99dea6991a177fc7eec6ebf3a48bf66d815a2be2fe55cbef1bb44b561c6fb23` | như prompt | **khớp** |
| `firmware/.../src/main.cpp` | `36c00fff99ce5d68d7b59ee0f848acc4d59f9fc881e6fa0eb0bf0883464a8d07` | như prompt | **khớp** |
| S0 manifest 9/9 | `shasum -c` | 9 OK | **9/9 OK** |

Không có drift. Không có Git repository; dùng hash file, không bịa branch/commit. Không có output
`revised-s0-1/`, `IMPLEMENT_S0_1.md` hay `S0_1_MANIFEST.sha256` trước lượt này; không ghi đè bản nào
đã review.

## 1. Bản giao và hash cũ → mới

| Tài liệu | S0 (đã review) | S0.1 (chưa review) |
|---|---|---|
| `README.md` | `20f948484b6aced7958f22ad93a9ebd4beca8f453c0b4d06ae4ad7fd6e24fd07` | `881cc4e89dd0aec8c4c1a04a35791c912834e04636a432b233e853881a09c2bb` |
| `PURCHASE_BRIEF.md` | `c7885327378f1d045636baf53fcb5d7b72a9e0d5a0fef0044275bc7ee0a408c7` | `186ed62604bc90787d42c83dd5efdbbbd47f16e75ee42ad7a9ec0621a91e77e1` |
| `SHOPPING_LIST.csv` | `eb479a05c7186edd50033c588215cb0601ac03bf4d4680fc14befb3684cb32ef` | `d4d5e65d46e577e7e0121ef7f45779d52974a7b346d2d1cbab8358df1dc7f144` |
| `QUOTE_EVIDENCE.csv` | `25aa0d2a68fbf0357bdadaa704a05a3995197069ef1b33cf6abeb8a2b0f15afa` | `25aa0d2a68fbf0357bdadaa704a05a3995197069ef1b33cf6abeb8a2b0f15afa` (không đổi) |
| `TIN_NHAN_GUI_NGUOI_QUEN.md` | `47d5123829a00b7d2d6a578f17ea6029f40fc139e2e6bff4224f9294e41c8426` | `93dce2e565266e7b4ad2035e181bdd84c47c0766d567aba3639f6265b9546b14` |
| `MEASUREMENT_AND_HISTORY_PLAN.md` | `8e21ca5d21dcd9d0e8c2022a934596feef2eb07af6e78ec55015f30196e69e1a` | `d19144fe809c105e6a59e37e6d15b46b0fa0bfc8756b5cc405256d3c5705665c` |
| `WOKWI_PLAN.md` | `c0768cce0baf722af1e62383c414d71145d2814cce066ff9ff5696b9a5034399` | `ee744f6e9b8295ce088f901917f7c8ac58d4c28768364a7063b6cf0da855cac1` |
| `UI_STAGE1.md` | `6ebd95e482dd89c53697c10403a89ee5ce08112b3c723cc9895824cb6f3d2690` | `73a374877bc0034d6cfae960fd4f01982d16302e7ed8796d796f47187a675ab1` |

`QUOTE_EVIDENCE.csv` giữ nguyên byte-for-byte (không có nội dung cần sửa). `SHOPPING_LIST.csv` chỉ
đổi note E-02; giá/tồn kho/ngày không đổi.

## 2. S0-R1…R7 — disposition

| Mã | Sửa gì | File:line (S0.1) | Còn điều kiện |
|---|---|---|---|
| **S0-R1** | Bỏ câu "cấp HX711 bằng 3,3 V". §3(6) hướng dẫn đo DOUT/SCK theo A/B/D; nói rõ **trước** shifter (B) là 5 V, **sau** shifter mới ≤3,3 V; C đã loại; không tuyên bố module/circuit/đo đã kiểm. | `TIN_NHAN_GUI_NGUOI_QUEN.md:93` (chi tiết 94–99) | Độc lập kiểm R1 trước khi gửi RFQ. Chưa có đo M10 nào. |
| **S0-R2** | E-02: "spare NGOÀI giỏ A (303k); ĐÃ GỒM trong giỏ B (467k)". | `SHOPPING_LIST.csv:3` | Không còn. |
| **S0-R3** | INSERT accepted thêm `accepted_time_source='receipt'`; T1 kiểm cả `cycles` và `commands`. | `MEASUREMENT_AND_HISTORY_PLAN.md:495`; schema `:429`; T1 `:726` | Chạy T1 ở S2 (chưa chạy). |
| **S0-R4** | Timeout: `event_at_utc=NULL`, `event_time_quality='unknown_outcome'`, `terminal_at_utc` = lúc sweep. ACK muộn mới điền `event_at_utc` + `receipt_late_approx`; resolve không tạo mốc/gram. Query giờ đổi `cycles` → `terminal_rows`; timeout/resolved không vào completed/giờ; UNKNOWN đếm riêng từ `commands`. | `MEASUREMENT_AND_HISTORY_PLAN.md:517` (sweep), `:604` (rule), `:624` (hour), `:667` (UNKNOWN query), T3 `:728`, T5 `:730` | Chạy T3/T5 ở S2; chưa chạy. |
| **S0-R5** | Mirror `commands`: C0 pending trước publish, C1 accepted, C2 terminal, C3 sweep cả `pending` chưa accepted, C4 resolve, C5 fallback khi thiếu dòng; tham số hoá; công thức deadline khớp flow; không thêm scheduler. Ghi rõ lệnh pending timeout không tạo `cycles`. | `MEASUREMENT_AND_HISTORY_PLAN.md:536`–`:561`; schema `commands` `:463`; ghi chú lifecycle `:319` | Chạy T1/T2/T3/T6 ở S2; chưa chạy. Tích hợp Node-RED transaction/binding vẫn mở. |
| **S0-R6** | Một quy ước tare: **bàn trống = zero nội bộ**; `emptyBowlMassG` ghi riêng; `bowlPresent` theo `[emptyBowlMassG −100 g, +maxFoodG 300 g]`; `bowlMassG`/`beforeG`/`afterG` là gross gồm chén; `foodMassG` chỉ là giá trị suy ra ở UI. Sửa acceptance, M6/M11, TIN §3(3), UI, V3-01. | `MEASUREMENT_AND_HISTORY_PLAN.md:72` (cal), `:144` (presence), `:218` (telemetry), `:258` (ACK), T10 `:735`; `PURCHASE_BRIEF.md:412,:420`; `TIN_NHAN_GUI_NGUOI_QUEN.md:86`; `UI_STAGE1.md:332,:342`; `WOKWI_PLAN.md:127` | M11 chốt nhiễu/`no_food_floor`; đo M6; chưa có phần cứng. M1/M2/M3 vẫn mở, mặc định M3 → NULL. |
| **S0-R7** | Không sửa `IMPLEMENT_S0.md`. Ghi nhận: S0 F-07 trích `MEASUREMENT :319 (§5.3)` nhưng §5.3 ở `:318` (lệch 1 dòng); trong S0.1, §5.3 ở **`:341`**. Báo cáo này dùng ref chính xác. | Ghi nhận tại đây; không sửa file bất biến | Không còn. |

**R1 chưa được coi là "đã kiểm"**: bản S0.1 chỉ sửa câu chữ; RFQ vẫn **chưa** được đánh dấu ready
cho tới khi delta Review độc lập xác nhận R1.

## 3. Kiểm tra thực sự đã chạy

Chỉ đọc/parse/hash/arithmetic/link; không build/DB/dịch vụ.

| Kiểm tra | Kết quả |
|---|---|
| `shasum -a 256` 5 pin + manifest | khớp §0; manifest S0 **9/9 OK** |
| `shasum -a 256` 8 file S0.1 | ghi ở §1; `QUOTE_EVIDENCE.csv` trùng S0 |
| `csv.reader` | `SHOPPING_LIST.csv`: 52 dòng (51 data), **18 cột**, mọi dòng đủ; `QUOTE_EVIDENCE.csv`: 14 dòng (13 data), **11 cột**, mọi dòng đủ |
| Số học | A = 95+27+18+38+75+50 = **303.000**; B = 303+27+22+25+90 = **467.000**; C = 467+16,2 = **483.200**; weighted `unit_price×buy_qty` = **483.200** (không đổi sau R2) |
| `grep` defect | Không còn `cấp HX711 bằng 3,3V`, `chén rỗng ±100`, `hoặc đã tare`, `COUNT(*) AS cycles`; `event_at_utc=NULL` chỉ ở nhánh timeout; `accepted_time_source='receipt'` có ở INSERT |
| Code fences | 6 file Markdown có fence chẵn (0/6/22/6/6/0) |
| Link tương đối | **0 link gãy** trong 6 file Markdown; CSV không có link |
| File gốc / S0 / product | Không đổi: 7 hash gốc, 8 hash S0, flow, main.cpp, W2/V2 |
| Build/SQL/Docker/Node-RED/MQTT | **NOT RUN** |

## 4. Câu hỏi còn mở

### Người dùng
1. Chọn M1/M2/M3; mặc định M3 = không có gram hợp lệ.
2. Chọn UI A/B/C + Q1–Q5; không đổi trong S0.1.
3. Gửi RFQ sau khi R1 được kiểm độc lập; thu báo giá/công/ship/cân chuẩn.
4. Đo M1–M12 trước khi cắt/đặt vít; M6 (chén rỗng), M10 (DOUT theo A/B), M11 (nhiễu trong chén).

### Control (research, không lặp trong S0.1)
1. PlatformIO: cách truyền `-D` đúng (file `-c` vs `PLATFORMIO_BUILD_FLAGS`, quoting, precedence).
2. `node-red-node-sqlite` 2.0.1: transaction nhiều câu trong một node, binding cho UPDATE có điều
   kiện, failure paths.
3. Seller: hoá đơn/suất VAT/ship; ảnh nhãn/horn/tồn kho servo; datasheet/độ võng cell (ren M4/M5).
4. FlowFuse migration guide vs 33 node `ui_*` (chỉ để giữ khuyến nghị 3.6.6-tradeoff).

### Runtime/implementation (sau này)
1. S2: 10 test T1–T10 trên DB tạm, gồm R3–R6 expectations; **không** chạy ở đây.
2. Firmware: giữ `FEEDING` suốt cửa sổ, delay `completed`, `netDeltaG` + `bowlPresent`/
   `emptyBowlMassG`; chưa sửa.
3. Node-RED: transaction/binding, mirror `commands`, timeout/resolved visibility.
4. Wokwi L1–L3: chờ Control chốt build-flag mechanism.

## 5. Checklist cho delta Review S0.1

- [ ] `REVIEW_S0.md`, `S0_MANIFEST.sha256`, `IMPLEMENT_S0.md`, flow, main.cpp khớp pin §0.
- [ ] S0 manifest vẫn **9/9**; 8 file S0 và 7 file gốc **không đổi**; `IMPLEMENT_S0.md` không bị sửa.
- [ ] 8 file S0.1 khớp hash §1 và manifest S0.1; `QUOTE_EVIDENCE.csv` trùng S0; `SHOPPING_LIST.csv`
      chỉ khác note E-02.
- [ ] **R1**: không còn câu cấp 3,3 V toàn board; A/B/D + trước/sau shifter rõ; không tuyên bố đã đo.
- [ ] **R2**: E-02 nói spare ngoài A, trong B; A/B/C vẫn 303/467/483,2k.
- [ ] **R3**: INSERT accepted có `accepted_time_source='receipt'`; T1 kiểm.
- [ ] **R4**: timeout `event_at_utc=NULL` + `unknown_outcome`; không vào completed/hour; ACK muộn điền
      mốc với `receipt_late_approx`; resolve không tạo mốc; UNKNOWN đếm riêng; T3/T5 khớp.
- [ ] **R5**: C0–C5 đủ; pending chưa accepted timeout được; không scheduler mới; lệnh pending timeout
      không tạo `cycles`; fallback terminal; transaction vẫn là điều kiện sau.
- [ ] **R6**: zero nội bộ = bàn trống; `emptyBowlMassG` riêng; `bowlPresent` trong `[emptyBowlMassG −100 g, +maxFoodG]`;
      gross vs `foodMassG` suy ra; T10/M11/acceptance/TIN/UI/WOKWI khớp.
- [ ] **R7**: `IMPLEMENT_S0.md` không bị sửa; báo cáo ghi đúng ref mới (`§5.3 :341`).
- [ ] Không có `PASS`/`E2E`/`HARDWARE`/`MANUAL_PASS`; không claim đã mua/chạy/đo.

## 6. Không được suy ra từ S0.1

- Không có gram, cân, hiệu chuẩn, chén thật.
- Không có build/lint/simulator/MQTT/DB/Node-RED.
- Không có quyết định UI, M1/M2/M3, linh kiện, gia công hay mua.
- Không có xác nhận PlatformIO/SQLite module/tunnel/TLS.
- R1 sửa trên giấy **không** thay thế kiểm tra độc lập trước khi gửi RFQ.
