# Port A — bảng Lịch sử cân aggregate (27/10/2026)

**Trạng thái:** candidate đã render trên stage với dữ liệu testbed thật;
**Review độc lập PASS WITH INFO**, P2-1/P2-2 đã đóng; **delta Review PROMOTE**.
Production đã promote Port A: flow **3012a90f…**, 132 node, healthy. DB production
0 cữ nên bảng hiện empty state; ảnh có dữ liệu là testbed stage.

Người dùng đã duyệt visual Hướng C và yêu cầu Port A trước, kèm kiểm font
tiếng Việt đầy đủ. Port A chỉ làm bảng aggregate dễ đọc, không đổi schema.

## Thay đổi so với base 132 node

Base 132 node là flow UI range đã được Review độc lập PASS
(REVIEW_UI_RANGE_FIX.md, candidate 6f9581f2, đã promote). Review Port A đối
chiếu nhầm với base 126 node cũ, nên thấy 15 node; P2-1 là lỗi mô tả baseline,
không phải 11 node range-shell chưa review. Delta thực tế so với base 132:
**5 node** — 4 node restyle + node refresh bị bỏ nay khôi phục.

| Node | Thay đổi |
|---|---|
| mp-theme | thêm token font; CSS ledger .mp-hist; date Georgia; weight ≤700 |
| ui-hist-daily | bảng ngày: Ngày/Cữ/Gram đo/Thiếu/Trễ, số căn phải, “—”, chip, caption/scope, mobile |
| ui-hist-hourly | bảng giờ: Giờ VN/Cữ/Gram đo/Thiếu, cùng style |
| fn-hist-ui-result | day_label/hour_label; giữ null gram; grams_text dấu phẩy; summary “—” và “trễ” |
| hist-ui-tick | khôi phục repeat 30 s + tên history UI refresh 30s (đóng P2-2) |

**Không** đổi SQL/query, writer, schema, feed/schedule/MQTT, broker, topic,
production flow. Node count source 132, stage 119 (stage-only node).

## Pin

| Artifact | SHA-256 |
|---|---|
| candidate source real-flows-range-ui-fixed-portA.json | 3012a90f6875d0fafb9f402335308a8d990c89e772f8a867e0fb9b43cf24de7b |
| stage flow work/portA-20261027/stage-flows-portA.json | e986e8236cf955c2fd6ca13ce99715f62e5aea6a26229604be3a6fe7e613c878 |
| apply script work/portA-20261027/apply-portA.py | 73b78e2ba098a281ec54e2712d382c74b3ccf2ef0a26b62c2258213704496e55 |
| stage DB copy work/portA-20261027/stage-history-portA.sqlite | 90c979f9a46b70a6256def261f2f753cfd9ff0ed7d52be7014fbd035bfd8b899 |
| stage history ảnh | f5aa3b1197779c24323f45e7c5b8e382169a746b0320b8248329c13b02e5e005 |
| stage bảng ảnh | 8cf8cd01e1f6ecd58a48de5d4fda15b8a16d85936ebdb0e437edac66ab876c26 |
| font check | b0a609fd87fa6747428fad27d575c212ee408de7d08cd21ccb7c39657279766d |
| prototype index (font update) | 96a4c914ea1a3f377fe7a9072a585860b1e36c2c02e9ad9a9cda146fe750c1ca |

## Render stage

- Stage 61427, source candidate; flow stage 119 node.
- DB stage được seed từ **đúng DB testbed** của cữ thật mvq4o8ne6pit0k
  (E2E 10:30), không phải row bịa: 1 command, 1 cycle, event_at 03:30:35Z,
  dispensed_g null, mass_status=not_reported.
- UI sau refresh:
  - Hôm nay: 1 cữ · — · thiếu 1
  - 7 ngày: 1 cữ · — · thiếu 1 · trễ 0
  - Ngày Thứ Ba, 27/10/2026: Cữ 1, Gram đo —, Thiếu chip 1, Trễ 0
  - Giờ 27/10 · 10h: Cữ 1, Gram đo —, Thiếu chip 1
- Đây là **render UI với row thật**, không phải một cữ E2E mới. Cữ E2E gốc
  vẫn là PASS 10:30 (30/30); stage render không đổi kết luận đó.
- Runner evidence portA-render-20261027.json có status FAIL vì không có
  device online trong 420 s (đúng: đây là stage render có seed DB, không phải
  E2E). Không dùng runner FAIL làm verdict UI; UI đã được chụp trước timeout.
- Ảnh: evidence/portA-stage-history-20261027.jpg,
  evidence/portA-stage-tables-20261027.jpg.

## Font tiếng Việt

Audit bằng fontTools trên 178 ký tự precomposed: **PASS**.

- Avenir Next Regular/Medium/Demi Bold/Bold: full.
- Georgia/Georgia Bold, Times New Roman/Bold, Arial/Bold: full.
- Avenir Next Heavy/Heavy Italic thiếu 94; Palatino Regular thiếu “ớ”;
  Iowan bỏ khỏi stack; weight 720/750 bỏ.
- UI: Avenir Next → SF Pro Text → Segoe UI → Helvetica Neue → Arial.
- Display: Georgia → Times New Roman.
- Stage screenshot cho thấy “Thứ Ba”, “Cữ”, “Gram đo”, “Thiếu”, “Trễ” đủ dấu.

## Khép P2 sau Review

- **P2-1 (scope report):** đính chính: base 132 node là UI range đã Review
  PASS (REVIEW_UI_RANGE_FIX.md, 6f9581f2) và đã promote; 11 node range-shell
  không phải việc mới của Port A. Delta Port A thực tế so với base là 5 node.
- **P2-2 (auto-refresh):** khôi phục hist-ui-tick repeat 30 s, onceDelay 2;
  batch cũ/lệch đã được Review đánh giá overlap-safe. Ảnh stage trước đó
  không đổi hình thức; refresh chỉ ảnh hưởng việc tự cập nhật sau này.
- P3 còn mở có chủ ý: hourly unbounded trong range rất dài; dual-mode labels;
  contrast/screen-reader/mobile-render chưa đo; check-result refresh là info.
- Delta Review sau sửa **PASS — PROMOTE**; candidate 3012a90f đã promote.

## Giới hạn

- Production 1880 đã chạy Port A (3012a90f…, 132 node, /ui 200, /settings 401,
  MQTT connected); backup flows cũ tại /Users/khoado/IoT_MyPet_backups/portA-20261027-114840.
- DB production 0 commands/0 cycles; bảng production hiện empty state, không có
  row thật. Ảnh row thật là stage testbed, không phải production.
- REVIEW_PORTA.md (PASS WITH INFO) + REVIEW_PORTA_DELTA.md (PROMOTE) đã có;
  chưa MANUAL_PASS.
- Port A chưa có cột Nguồn/từng cữ; đó là Port B (source + range-rows).
- Khoảng trắng lớn giữa hai bảng là chiều cao card của dashboard 3.6.6, không
  phải lỗi bảng; muốn thu gọn phải chỉnh layout group (slice riêng/full C).
- Không có gram thật/HX711; “—” là trạng thái đúng.

## Bước tiếp

1. Theo dõi production runtime; dữ liệu thật sẽ xuất hiện khi có cữ/thiết bị.
2. Port B: thêm source + range-rows; không trộn với Port A.
3. P3: cap hourly cho range dài, labels dual-mode, đo contrast/screen-reader/mobile.

## Cập nhật 12:25 — production có cữ thật

Wokwi simulated device trên production topics đã hoàn tất lệnh mvq8kebbsuvpi6
(accepted → completed); production flow tạm clock-align b36d0c10 đã restore
3012a90f. Dashboard production 1 cữ · — · thiếu 1; DB 2/2 (one completed,
one rejected expired). Chi tiết evidence/PRODUCTION_DEMO_ROW_20261027.json.
