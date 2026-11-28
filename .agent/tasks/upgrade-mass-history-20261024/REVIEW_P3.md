# REVIEW_P3 — Independent review of the Port A P3 polish candidate (read-only)

**Ngày review:** 27/10/2026 · session Review độc lập. Viết duy nhất file này + evidence JSON.
**Trạng thái:** `REVIEW DELIVERED — CANDIDATE + RENDER SCOPE ONLY; KHÔNG PRODUCTION CHANGE, KHÔNG E2E MỚI, KHÔNG REAL GRAMS, KHÔNG MANUAL_PASS.`
Chỉ đọc (source/diff/hash, temp-DB run + probe, ảnh chụp, sqlite copy read-only); không start
service/broker/production, không đọc secret, không sửa candidate, không commit/push, không nhắn session.

## 0. Pins (tự đo — candidate/base/manifest/imgs, manifest 19/20)

Base `3012a90f…` 132 nodes; candidate `ce146205…` 132 nodes; delta đúng 8 ids, 0 thêm/0 xóa
(`fn-hist-range-query`, `fn-hist-ui-result`, `ui-hist-daily/hourly/error`, `ui-hist-today/week`,
`mp-theme`). Manifest khớp 19/20 — `evidence/control-range-1440.png` lệch (file re-capture
14:05 sau manifest 14:03; nội dung kiểm tốt, xem P3-5).
Checks chạy lại: `check-p3.mjs` **22/22 PASS exit 0**, candidate hash không đổi sau run;
`check-fonts.py` all-ok.

## 1. P3-1 hourly cap: đúng mọi biên đã trace (CLOSED)

- Đọc toàn `fn-hist-range-query`: from/to floor về VN-midnight nên span luôn bội 24h;
  `days = round(span/86400) + 1`: 2 ngày = đúng 48h → **giữ** hourly; 3 ngày (72h) → skip;
  49h không thể xảy ra từ date picker; 366 ngày cho qua (`end=start+366d`), 367 fail —
  test trong suite cover 2-day/3-day.
- Skip: `expected` bỏ hourly + `hourlySkipped`, batch complete khi 3 kinds còn lại về (parser
  double-gate `hourlySkipped || !expected.includes`), không error giả; batch id cũ đến muộn bị
  loại; hourly-only failure vẫn đi nhánh error banner cũ.
- Cap: `slice(-240)` trên rows ASC của SQL (`ORDER BY hour_local`, đã kiểm) = 240 mới nhất +
  note/total/truncated; test 241 rows trong suite.

## 2. P3-2 labels: stage chứng minh neutral fallback, dynamic đã gỡ (CLOSED)

- Round 2 đúng: `ui_control` không còn trong parser; labels tĩnh "Tóm tắt", mode nằm trong value
  (`Hôm nay:/7 ngày:` vs `Trong khoảng:/Khoảng đã chọn:`).
- Ảnh post-fix (final1row 1440/390 lúc 14:05, range-1440 14:05) đều hiện "Tóm tắt" ở cả hai mode —
  chứng minh visual cho cả default lẫn range.
- Lưu ý tài liệu (P3 info): cặp 7rows chụp 14:00, **trước** round 2, nên vẫn hiện labels cũ
  "Hôm nay/7 ngày"; chúng chỉ còn giá trị cho layout (flex/scroll), không phải bằng chứng labels.

## 3. P3-3 contrast/a11y: số tự tính khớp, wiring đủ (CLOSED với phần mở đã công bố)

- Tự tính lại 9 cặp WCAG từ token: **16.00/15.22/5.42/5.16/7.11/5.77/8.03/10.38/12.97 — khớp
  từng số**, pass normal ≥4.5.
- `role="status"` + `aria-live="polite"` trên error template, captions + `scope`, focus-visible,
  reduced-motion: có trong source. Mobile CSS + ảnh 390 không tràn nhìn thấy được.
- Mở đúng như đã công bố: chưa screen-reader run, chưa pixel-sample, chưa Safari/Firefox.

## 4. P3-4 layout: ảnh + source khớp số Control (CLOSED trong giới hạn read-only)

- 1-row: footer hiện, band trống mỏng (~6px claim), không clip; 7-row: bảng cuộn trong
  (scrollSH > scrollH), footer vẫn hiện; hourly-skipped chỉ còn note (round-1 fix thấy rõ ở
  range-1440: không empty block trùng); sticky header trong CSS.
- Số DOM (cardH/contentH/overflow/bandPx) là đo của Control — kiểm được là nội bộ nhất quán
  (content>card + scroll lớn hơn + footVisible + overflow âm) và khớp những gì thấy trong ảnh;
  không re-measure được vì read-only cấm chạy browser (đã nêu là giới hạn).

## 5. Không collateral

- Production flow/volume đọc read-only vẫn `3012a90f…`; DB production 2/2 (demo + guard);
  `hist-ui-tick` repeat 30 (check assert); VN boundary/366-cap/NULL→"—" giữ; SQL/writer/font
  stack (`Avenir Next…`, weights 500/600/700, không Iowan/Palatino/720/750, không font ngoài)
  nguyên; không feed/schedule/MQTT/broker/topic đổi.

## 6. Findings (không P1/P2)

**P3-4 (doc) — Manifest stale 1 ảnh:** `evidence/control-range-1440.png` re-capture 14:05 sau
manifest 14:03 nên hash lệch; nội dung ảnh đã kiểm tốt. Sửa: regenerate manifest/pin hash mới.
**P3-5 (info) — Cặp 7rows chụp trước round-2 labels:** chỉ dùng cho layout, không dùng cho labels.
**P3-6 (info) — Check-run của Review refresh `check-result.json`** (hành vi ghi của script, 26/26).

## 7. Verdict: PASS WITH INFO — candidate MAY be promoted to production

- P3-1..P3-4 đóng trên source/tests/render với giới hạn đã nêu; không P1/P2; collateral sạch.
- Được promote production trong đúng scope này (restyle + polish, không schema/feed).
- Ngoài evidence: E2E mới, real grams/HX711, manual acceptance. Không `MANUAL_PASS`.

## 8. Handoff tiếng Việt cho Control

> Control thân mến — Review P3 xong, kết luận độc lập, chỉ đọc không chạm gì.
> Pins khớp (manifest 19/20, 1 ảnh re-capture sau manifest — nội dung đã kiểm tốt).
> P3-1..P3-4 đóng: hourly cap đúng mọi biên + skip an toàn; labels tĩnh đã render cả hai mode
> (cặp 7rows cũ chỉ còn giá trị layout); contrast tự tính khớp 9/9; layout khớp ảnh.
> Checks 22/22 PASS; production/DB nguyên. Verdict: PASS WITH INFO — MAY promote.
> E2E/grams/manual NOT TESTED. Dừng tại đây.
