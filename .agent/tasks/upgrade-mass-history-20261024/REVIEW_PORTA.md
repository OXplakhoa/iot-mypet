# REVIEW_PORTA — Independent review of the Port A history-table restyle (read-only)

**Ngày review:** 27/10/2026 · session Review độc lập. Viết duy nhất file này + evidence JSON.
**Trạng thái:** `REVIEW DELIVERED — CANDIDATE SOURCE + RENDER SCOPE ONLY; KHÔNG PRODUCTION, KHÔNG E2E MỚI, KHÔNG REAL GRAMS, KHÔNG MANUAL_PASS.`
Chỉ đọc (flow/diff/hash, ảnh chụp, DB sqlite copy, static checks); không start service/broker/
production, không đọc secret, không sửa flow/candidate, không commit/push, không nhắn session khác.

## 0. Pins (before = after, tự đo — khớp toàn bộ dispatch + report)

| Artifact | SHA-256 |
|---|---|
| candidate `real-flows-range-ui-fixed-portA.json` | `a0e5f7a8…701b346` |
| `apply-portA.py` / stage flow / stage DB copy | `9c833733…` / `702dc449…` / `90c979f9…` |
| stage ảnh history / tables | `f5aa3b11…` / `8cf8cd01…` |
| font-check.json / prototype index.html | `b0a609fd…` / `96a4c914…` |

Checks chạy lại: prototype `check-prototype.mjs` **PASS 26/26, exit 0**; `check-fonts.py` all-ok
(macOS system fonts). Lưu ý quy trình: lần chạy này đã refresh
`prototypes/mypet-warm-tech-stage2/tests/check-result.json` (mtime 11:47, nội dung 26/26 khớp
output) — đó là hành vi ghi của chính script kiểm tra, không phải sửa candidate.

## 1. Phạm vi delta thực tế: 15 nodes, không phải 4 (phát hiện quy trình P2)

So candidate (132 nodes) với base đã review `real-flows-ui.json` (126 nodes):

- **0 node bị xóa.** 6 nodes thêm: `fn-hist-range-query`, `fn-hist-setrange`, `ui-hist-error`,
  `ui-hist-from/to` (date pickers), `ui-hist-range-btn` — tức là **toàn bộ UI chọn khoảng ngày
  (Port B shell) đã nằm trong candidate**, cộng batch-tracking (`histBatchSeq`/`histBatch`,
  `histRangeActive`, `hist-batch-start/error`) trong `fn-hist-query`/`fn-hist-ui-result`,
  labels "Hôm nay / khoảng", nút refresh đổi nghĩa reset-về-7-ngày.
- Base range-UI này đến từ file trung gian **chưa review, chưa pin**
  `work/hooks-stage-20261026/real-flows-range-ui-fixed.json` (132 nodes, 09:15), mà
  `apply-portA.py` chỉ chồng 4 thay đổi Port A lên trên (docstring của script cũng chỉ kể 4).
- Report Port A viết "chỉ 4 node" và "Port B … không trộn" là **sai thực tế**. Review này đã kiểm
  toàn bộ delta 15 nodes thay vì tin con số 4.

## 2. Port A restyle tự thân: PASS

- **Q2 — Templates hợp lệ cho Dashboard 3.6.6/AngularJS:** `ng-repeat`/`ng-if`/`ng-class` chuẩn;
  format số làm ở function node (`toFixed(1)` + dấu phẩy, tránh locale filter); `caption`
  `.mp-sr-only` + `scope="col/row"`; `data-label` cho mobile; thead sticky; `nth-child(3)/(5)`
  khớp đúng cột Gram đo/Trễ ở bảng ngày, vô hại ở bảng giờ; payload null → empty-state (Angular
  expression forgiving, không throw). CSS `.mp-hist*` scoped, mobile grid ≤650px, `focus-visible`,
  `prefers-reduced-motion` đầy đủ.
- **Q3 — NULL trung thực:** `grams_text` null → "—", không bao giờ 0; `displayGrams` chỉ hiện
  "0,0 g" khi SUM=0.0 mà không thiếu cữ nào (số đo 0 thật); summary **dùng đúng daily row VN**
  (`todayKey` qua `Intl … Asia/Ho_Chi_Minh`, `find(day_local)`) chứ không cộng hourly.
- **Q4 — Nhãn VN ổn định:** `vnDayLabel`/`vnHourLabel` là biến đổi chuỗi thuần, không convert
  instant, SQL giữ nguyên bucket +25200 → ổn định tại 16:59:59Z/17:00:00Z; VN không DST.
- **Q5 — Font:** theme không còn Iowan/Palatino, weights chỉ 400/500/600/700 (không 720/750/800);
  fontTools audit 178/178 trên đúng faces trong stack (Avenir Next R/M/Demi/B, Georgia/B,
  Times/B, Arial/B); prototype index chỉ còn Avenir Next + Georgia. Giới hạn đã công bố:
  audit trên macOS (Windows dùng Segoe UI trong stack), chưa screen-reader/Safari/Firefox.
- **Q6 — Trung thực evidence:** report + evidence JSON đều ghi seeded-DB render, runner FAIL vì
  không có device (giải thích đúng, không dùng làm verdict UI), không claim E2E mới; stage DB đọc
  trực tiếp khớp (completed/null/not_reported/event 03:30:35Z); ảnh chụp khớp số học DB cả hai bảng
  (1 cữ · — · thiếu 1; trễ 0; Thứ Ba 27/10/2026; 27/10 · 10h); dấu tiếng Việt đầy đủ; desktop đọc
  rõ. Không có ảnh mobile-render (chỉ review CSS tĩnh).

## 3. Findings

**P2-1 — Báo cáo scope sai: candidate chứa Port B UI shell nhưng review gate chỉ nêu 4 nodes.**
- Hậu quả: gate đánh giá thiếu 11 nodes (range-query/setrange/pickers/error/batch/tick/labels).
- Sửa: đính chính report thành delta 15 nodes; review này đã cover toàn bộ nên không cần vòng mới
  vì lý do này — nhưng Port B "source column" vẫn mở như kế hoạch.

**P2-2 — Auto-refresh 30 s bị gỡ lặng lẽ (`hist-ui-tick` repeat 30 → rỗng, once-only).**
- File: candidate `hist-ui-tick` vs base (repeat `"30"` → `""`, name → "history UI initial").
- Hậu quả: sau boot 2 s, lịch sử không bao giờ tự cập nhật; cữ lịch 07:00/18:00 không hiện đến khi
  bấm tay — regression freshness so với base đã review, report không hề nhắc.
- Sửa (chọn một trước promote): khôi phục `repeat:30` (batch system overlap-safe, đã chứng minh
  stale-batch bị loại) **hoặc** phê duyệt bỏ refresh + thêm timestamp "cập nhật lúc …" hiển thị.

**P3-1 — Hourly không giới hạn trong range mode (tới ~8,8k dòng cho khoảng 366 ngày).**
- `fn-hist-range-query` dùng cùng window cho hourly; parser render mọi rows qua `ng-repeat`.
- Sửa: giới hạn hourly (ví dụ chỉ khi khoảng ≤48 h) hoặc cap rows + chú thích.

**P3-2 — Labels dual-mode ("Hôm nay / khoảng") hiện cả khi chưa vào range mode.**
- Cosmetic; cân nhắc labels theo mode.

**P3-3 — Contrast chưa đo số, chưa screen-reader/mobile-render** (nhất quán với giới hạn FONT_CHECK).
**P3-4 (info) — `check-result.json` đã refresh bởi lần chạy kiểm tra theo prompt** (11:47, 26/26).

## 4. Verdicts

1. **Port A restyle (4 nodes + theme/tokens): PASS** — readable, NULL-safe, VN-ổn định, font-full.
2. **Range/UI-shell delta kèm theo (11 nodes): REVIEWED, không P1** — parse/validate/batch/error
   đọc toàn bộ thấy đúng; còn P2-2 (refresh) + P3-1 (hourly cap) trước promote.
3. **Stage render evidence: TRUNG THỰC, PASS** — seeded-DB render được công bố đúng, số học khớp,
   không E2E claim.
4. **Overall candidate: PASS WITH INFO** — promote được **sau** khi sửa P2-1 (đính chính report)
   và P2-2 (refresh hoặc staleness indicator); Port B source-column vẫn mở.
5. **Production / E2E mới / real grams / manual acceptance: NGOÀI EVIDENCE.** Không `MANUAL_PASS`.

## 5. Handoff tiếng Việt cho Control

> Control thân mến — Review Port A xong, kết luận độc lập, chỉ đọc không chạm gì.
> Pins khớp hết; prototype 26/26 và font audit PASS (lần chạy này refresh check-result.json 11:47).
> Port A restyle PASS: template AngularJS hợp lệ, NULL→"—" không bao giờ 0, summary dùng daily row
> VN, nhãn ổn định, font đủ 178 ký tự, ảnh stage khớp số học DB.
> Nhưng candidate thực tế rộng hơn báo cáo: 9 changed + 6 added (toàn bộ UI chọn khoảng + batch
> infra từ file trung gian chưa review), không phải "chỉ 4 node". Đã kiểm hết, không P1.
> Còn 2 P2 trước promote: đính chính scope report + khôi phục auto-refresh 30 s (hoặc duyệt bỏ +
> thêm giờ cập nhật); 3 P3 (hourly cap trong range dài, labels dual-mode, contrast/screen-reader).
> Verdict: PASS WITH INFO; Port B source-column vẫn mở. Dừng tại đây.
