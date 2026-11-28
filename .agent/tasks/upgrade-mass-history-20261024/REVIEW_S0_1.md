# REVIEW_S0_1 — Delta review of the S0.1 document-only candidate (paper only)

**Ngày review:** 25/10/2026 (Asia/Ho_Chi_Minh)
**Vai trò:** session Review độc lập. Chỉ đọc + viết file này.
**Trạng thái:** `DELTA REVIEW DELIVERED — KHÔNG PASS TRIỂN KHAI, KHÔNG E2E, KHÔNG PHẦN CỨNG, KHÔNG MANUAL_PASS.`
Không sửa candidate/shared/product, không cài module, không chạy SQL/test/build/service/Docker,
không provision/import/tunnel/MQTT/Telegram/LAN, không dừng tiến trình, không đọc secret/token/
private-key/môi trường tiến trình, không mua, không commit/push. Model/provider giữ nguyên theo
ủy quyền; không liên hệ/tạo session khác.

## 0. Readiness gate — bằng chứng (không trích nguyên văn terminal)

- Nhận assignment 11:38:19+07. Baseline pins (REVIEW_S0, S0_MANIFEST, IMPLEMENT_S0, flow, main.cpp)
  khớp toàn bộ trước khi chuẩn bị checklist.
- Pane Implement `iot:1.1` (cùng workspace, model `opencode-go/deepseek-v4.1-flash`): lúc 11:38 còn
  `Working/thinking`; 11:42–11:43 ghi report/manifest; 11:47 màn hình hiện nội dung S0.1 mới +
  `OK done`, không còn chỉ báo Working/thinking. Không phải OK done cũ của S0. Chỉ capture có lọc
  từ khóa trạng thái, không lưu nguyên văn pane, không chạm tmux input, không dừng process.
- `IMPLEMENT_S0_1.md` + `S0_1_MANIFEST.sha256` đầy đủ; manifest bao phủ 8 docs
  `revised-s0-1/` + report (9 mục), không traversal, hash manifest khớp từng file thực đo.
- Ổn định: OBS1 11:47:09+07 và OBS2 11:47:52+07 (cách 43 s, > 10 s yêu cầu) — cả 10 SHA-256 giống
  hệt nhau. Lấy đó làm fixed target; đã recheck sau review (mục 1, cột After).
- Không rơi vào nhánh WAITING: gate đạt trong ~9 phút, dưới trần 20 phút.

## 1. Hash: baseline pins + fixed candidate (before/after)

| File | Before (OBS1 11:47:09) | After (recheck sau review) |
|---|---|---|
| `revised-s0-1/README.md` | `881cc4e8…881a09c2bb` | khớp |
| `revised-s0-1/PURCHASE_BRIEF.md` | `186ed626…91e77e1` | khớp |
| `revised-s0-1/SHOPPING_LIST.csv` | `d4d5e65d…f1dc7f144` | khớp |
| `revised-s0-1/QUOTE_EVIDENCE.csv` | `25aa0d2a…3995197069` (= S0, byte-identical) | khớp |
| `revised-s0-1/TIN_NHAN_GUI_NGUOI_QUEN.md` | `93dce2e5…9546b14` | khớp |
| `revised-s0-1/MEASUREMENT_AND_HISTORY_PLAN.md` | `d19144fe…5705665c` | khớp |
| `revised-s0-1/WOKWI_PLAN.md` | `ee744f6e…a855cac1` | khớp |
| `revised-s0-1/UI_STAGE1.md` | `73a37487…87a675ab1` | khớp |
| `IMPLEMENT_S0_1.md` | `e86af6f7…9365121907b1` | khớp |
| `S0_1_MANIFEST.sha256` | `893519fc…5b8737` | khớp |

Baseline tái xác nhận: REVIEW_S0 `a8434e5f…0be401`, S0_MANIFEST `f298cdbe…4884c95e2a`,
IMPLEMENT_S0 `cd8e5018…097779b4f`, flow `e99dea69…561c6fb23`, main.cpp `36c00fff…3464a8d07`,
7 gốc + 8 S0 + W2/V2 không đổi; `shasum -c` manifest cũ **9/9 OK**, manifest S0.1 **9/9 OK**;
`IMPLEMENT_S0.md` nguyên vẹn; không Git repository.

## 2. Lệnh/kiểm tra thực sự đã chạy

`shasum -a 256` (pins, candidate OBS1/OBS2, recheck); `shasum -c` hai manifest;
`tmux list-panes` + `capture-pane` có lọc từ khóa trạng thái (3 lần, cách nhau ≥30 s);
`python3 csv.reader` (dims/widths/choice_group/weighted total); `grep` quét defect và trích
đoạn R1–R7; `diff` S0→S0.1 từng file (kiểm phạm vi delta); `os.path.exists` cho links;
`sed` đọc dòng trích dẫn. Không build/test/SQL/service.

## 3. Bảng đóng R1…R7

| R | Kết luận | Cơ sở S0.1 đã kiểm (file:line) |
|---|---|---|
| R1 | **Đóng trên giấy** | `TIN_NHAN_GUI_NGUOI_QUEN.md:93-99`: DOUT/SCK theo A/B/D; B phân biệt trước shifter (5 V, bình thường) vs sau shifter (≤3,3 V); C loại vì ngoài kích thích 5–10 V; không tuyên bố module/circuit/đo đã kiểm. Câu "cấp cả board 3,3 V" đã hết (`grep` 0 match). PURCHASE §6.2/M10 giữ A/B/D nhất quán |
| R2 | **Đóng trên giấy** | `SHOPPING_LIST.csv:3`: "spare NGOÀI gio A (303k); DA GOM trong gio B (467k)". Giá/số lượng/arithmetic không đổi (weighted recompute = 483.200; A/B/C text nguyên) |
| R3 | **Đóng trên giấy** + I | `MEASUREMENT:493-495`: INSERT 6 cột/6 giá trị, `accepted_time_source='receipt'`; schema `:429`; T1 `:726` kiểm cả hai bảng. Đếm cột/giá trị khớp |
| R4 | **Đóng trên giấy** + I | Sweep `:515-519`: timeout → `event_at_utc=NULL`, `unknown_outcome`, giữ `terminal_at_utc`; late ACK điền mốc + `receipt_late_approx`; resolve `:521` không tạo mốc/gram. Rule `:604-608`. Hour `:624-637`: nhãn `terminal_rows`, `IS NOT NULL` + `receipt_exact` (timeout và ACK muộn đều ngoài). Day `:640-656`: gồm late + đếm `approx_time` riêng. UNKNOWN query `:667-672` trên `commands`, không cộng completed/gram. T3 `:728`, T5 `:730` khớp |
| R5 | **Đóng trên giấy** + I | C0–C5 `:536-566`: pending-trước-publish, accepted, terminal idempotent, sweep phủ cả `pending` (`COALESCE(accepted,created)+ttl+15s` khớp flow), resolve, fallback `command_row_missing`; không timer DB, không scheduler mới (`:532-533,:568`); cycles-chỉ-từ-accepted + pending-timeout-không-tạo-cycles (`:319-323`); transaction vẫn điều kiện nghiệm thu (`:579-580`), test riêng (`:738`) |
| R6 | **Đóng trên giấy** + M | Zero nội bộ duy nhất = bàn trống (`:72-80`); `emptyBowlMassG` riêng; `bowlPresent` trong `[empty−100 g, empty+maxFoodG 300 g]` (`:144-148`); gross vs `foodMassG` suy ra ở telemetry/ACK/UI (`:227-233,:258-260`, UI `:342-344`); M6/M11/TIN §3(3-4)/acceptance(4)/V3-01 (`PURCHASE:412,:420`, TIN `:86-88`, UI `:332-341`, WOKWI `:127`) khớp nhau. M1/M2/M3 + mặc định M3→NULL giữ nguyên (`:107-111`) |
| R7 | **Đóng (ghi nhận)** | `IMPLEMENT_S0.md` không bị sửa (hash khớp pin). Ref đúng mới: §5.3 ở `MEASUREMENT :341` (đã kiểm `grep`) |

Phạm vi delta qua `diff`: MEASUREMENT 175 dòng đổi đúng các hunk R3–R6; TIN_NHAN đúng §3(3)+§3(6);
SHOPPING đúng 1 dòng E-02; PURCHASE đúng M6/M11/acceptance(4); UI đúng 2 hàng chén + chú thích
`foodMassG`; WOKWI đúng V3-01; README đúng نسل three-generation; QUOTE byte-identical. Không có
thay đổi ngoài R-scope, không regression vào vùng đã chốt (M1/M2/M3, `no_food_floor`, overload,
FEEDING-lock, half-open, A/B/C, VAT, build-flags, UI gate — đều kiểm còn nguyên).

## 4. Phát hiện mới / tồn đọng (không có P1–P2; 3 P3 tư vấn)

**S01-N1 (P3) — Cận dưới `bowlPresent` mù với chén nhẹ hơn ~100 g.**
- File: `revised-s0-1/MEASUREMENT_AND_HISTORY_PLAN.md:144-148`.
- Trigger: `emptyBowlMassG` ≤ 100 g (chén nhựa nhẹ) → số đọc tháo chén ≈ 0 nội bộ vẫn nằm trong
  `[empty−100, empty+300]` → cửa sổ DB-side không loại được "mất chén".
- Hậu quả giới hạn: T10 hiện tại an toàn vì `mass.status='no_bowl'` của firmware vẫn phủ quyết
  (NULL bất kể `bowlPresent`). Rủi ro chỉ thành hiện thực nếu firmware thiếu detector riêng.
- Sửa ở M6/S2 (không cần vòng giấy mới): khi đo M6, validate `emptyBowlMassG` > 100 g + biên, hoặc
  siết cận dưới (ví dụ `max(empty−100, empty/2)`), và T10 dùng giá trị chén đã đo. Acceptance: M6
  ghi số + quy tắc cận dưới viết lại được thành assert.

**S01-N2 (P3/info) — `event_time_source='server_sweep'` đi cùng `event_at_utc=NULL`.**
- File: `:515-519` + schema `:433`.
- Đây là bookkeeping vòng đời có tài liệu (ai đóng dấu timeout), không phải mốc sự kiện — đọc đúng
  thì không gây hại. Giữ nguyên; S2 chỉ cần assert `event_at_utc IS NULL` cho timeout (T3/T5 đã có).

**S01-N3 (P3/info) — Cửa sổ ngày của UNKNOWN dùng `COALESCE(ended,created)`.**
- File: `:667-672`.
- Lệnh tạo ngày 1, timeout ngày 2 → đếm ngày 2. Lựa chọn có tài liệu, nhất quán với "UNKNOWN hiện
  riêng". Giữ; S2 T5 chỉ bao timeout cùng ngày nên không mâu thuẫn.

Không phát hiện regression, không bịa quote/giá/tồn kho (QUOTE nguyên byte, ngày 24/10 + carried
22/10 giữ nguyên), không claim vật lý/đo mới, không mở rộng scope người dùng.

## 5. Verdicts riêng biệt

1. **RFQ-sendable: CÓ (sau review này); order-ready: KHÔNG.**
   R1 đã sửa đúng và kiểm độc lập — tin nhắn gửi được. Đặt hàng/cắt/gia công vẫn blocked: báo giá,
   M1–M12, xác nhận seller (biến thể/horn/tồn kho/VAT/ship), công/gia công, lựa chọn M/UI.
2. **Measurement/history-paper: SẴN SÀNG CHO S2 CÔ LẬP; runtime tương lai vẫn mở.**
   Schema/SQL/state-machine/T1–T10 nhất quán trên giấy (S01-N1…N3 là tư vấn cho M6/S2, không cần
   vòng giấy). Tích hợp Node-RED (transaction/binding), firmware (giữ FEEDING/delay completed/
   `netDeltaG`+presence), M-choice, M10/M11, phần cứng — chưa công nhận gì.
3. **Wokwi/UI/human choices:** không đổi so với REVIEW_S0 — L1–L3 chờ Control chốt build-flags;
   UI chờ người dùng chọn A/B/C + Q1–Q5; M1/M2/M3 chờ người dùng (mặc định M3 → NULL).
4. **Toàn vẹn:** S0.1 là ứng viên thay S0 sau review này; gốc + S0 + IMPLEMENT_S0 bất biến;
   links 0 gãy; CSV 51/18 + 13/11 toàn vẹn; arithmetic giữ nguyên.

## 6. Slice kế tiếp nhỏ nhất (đề xuất, không thực hiện, không tự ủy quyền)

**S2-cô-lập:** viết trước + chạy T1–T10 đúng kỳ vọng S0.1 (`:726-735`) trên
`/tmp/mypet-test-<pid>.sqlite` (Node.js + sqlite, không Docker/MQTT/Node-RED, dọn file sau chạy),
kèm assert S01-N1 (cận dưới chén nhẹ) và S01-N2 (timeout NULL). Vào khi delta này được chấp nhận.
Ra khi 10/10, NULL không bị bỏ qua, late/duplicate/biên-ngày đúng. Song song ngoài code: gửi RFQ,
chọn UI/M-choice, đo M1–M12, Control trả build-flags + sqlite-module — không chặn S2.

## 7. Handoff tiếng Việt cho Control

> Control thân mến — delta S0.1 xong, kết luận độc lập, chỉ trên giấy.
> Gate đạt trong ~9 phút: Implement xong (OK done, hết thinking), OBS cách 43 s hash giống hệt,
> manifest S0.1 9/9 OK, manifest S0 cũ vẫn 9/9.
> R1–R7 đều đóng trên giấy, đúng file:line (mục 3): tin nhắn hết câu 3,3 V toàn board; spare nói rõ
> ngoài A/trong B; INSERT có receipt; timeout NULL + unknown_outcome ngoài completed/giờ; C0–C5 phủ
> cả pending chưa accepted; tare chuẩn bàn trống nhất quán ese đo/UI/V3; R7 giữ IMPLEMENT_S0 nguyên.
> Delta nằm gọn R-scope, QUOTE nguyên byte, số học giữ nguyên, 0 link gãy.
> Còn 3 P3 tư vấn cho M6/S2 (chén nhẹ vs cận dưới, server_sweep đi với NULL, cửa sổ ngày UNKNOWN),
> không cần vòng giấy mới.
> Verdict: tin nhắn gửi RFQ được; chưa đặt hàng; measurement sẵn sàng S2-cô-lập; Wokwi chờ chốt
> build-flags; UI/M chờ người dùng. Đề nghị slice kế tiếp là S2-cô-lập. Không có gì là
> PASS/E2E/hardware/MANUAL_PASS. Dừng tại đây.
