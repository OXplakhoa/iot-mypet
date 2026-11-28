# REVIEW_PORTA_DELTA — Delta verdict on the Port A P2 closure (read-only)

**Ngày review:** 27/10/2026 · session Review độc lập. Viết duy nhất file này + evidence JSON.
**Trạng thái:** `REVIEW DELIVERED — DELTA SOURCE SCOPE ONLY; KHÔNG PRODUCTION CHANGE, KHÔNG E2E MỚI, KHÔNG REAL GRAMS, KHÔNG MANUAL_PASS.`
Chỉ đọc (flow/diff/hash, report đối chiếu); không start service/broker/production, không đọc
secret, không sửa flow/candidate, không commit/push, không nhắn session khác.

## 0. Pins (tự đo — khớp toàn bộ)

| Artifact | SHA-256 |
|---|---|
| new candidate `real-flows-range-ui-fixed-portA.json` | `3012a90f…43cf24de7b` |
| `apply-portA.py` / stage flow | `73b78e2b…` / `e986e823…` |
| base 132 `real-flows-range-ui-fixed.json` (tự đo) | `6f9581f2…b53f33ab` |
| live production volume `flows.json` (docker cp, read-only) | `6f9581f2…` — đang chạy base-132, Port A **chưa promote** |

## 1. P2-1: đính chính baseline đúng (Q2 — PASS)

- File base đo được hash đúng `6f9581f2…` — chính candidate đã verdict **PASS WITH INFO-ONLY**
  trong `REVIEW_UI_RANGE_FIX.md` (tự đọc: R-UI1..R-UI5 closed trên source + temp tests 224/224,
  no P1/P2; residual chỉ là info). 11 node range-shell là việc cũ đã review, không phải việc Port A.
- Report Port A đã sửa đúng: base-132 + delta 5 nodes; không còn claim "chỉ 4 node trên base 126".
- Production live cũng đang ở đúng base-132 này (containers healthy, không chạm).

## 2. Delta đúng 5 nodes, tick khôi phục từng byte (Q1 — PASS)

- Candidate (132) vs base-132 (132): **0 thêm, 0 xóa, đúng 5 changed**
  (`mp-theme`, `ui-hist-daily`, `ui-hist-hourly`, `fn-hist-ui-result`, `hist-ui-tick`).
- `hist-ui-tick` đúng từng giá trị: `repeat="30"`, `once=true`, `onceDelay=2`,
  name "history UI refresh 30s", wires → `fn-hist-query` — và **byte-identical với tick của
  base-126** đã chạy lâu nay (không phải bản dựng lại gần đúng).

## 3. Khôi phục refresh an toàn, không đổi gì khác (Q3 — PASS)

- `fn-hist-query` (batch emission) byte-identical với base-132; parser delta chỉ là display
  (labels/`grams_text`/`displayGrams`/today-row) — batch id/expected/stale-drop/error-latch
  nguyên vẹn, đã chứng minh overlap-safe ở review trước. Khôi phục tick trả về hành vi base-126
  đã biết, không tạo race mới.
- Không đổi SQL/schema/writer/feed/schedule/MQTT/broker/topic/production (5 nodes đều là
  display/tick). Không cần render/E2E lại cho delta này: nội dung bảng đã chứng minh ở round 1,
  tick không đổi nội dung render.

## 4. Không P1/P2 mới (Q4)

- Không phát hiện defect mới. P3 cũ (hourly cap trong range dài, labels dual-mode,
  contrast/screen-reader/mobile-render) giữ nguyên non-blocking.

## 5. Verdict (Q5): PROMOTE

- Candidate đã đóng cả hai P2 của round 1 trên đúng baseline đã review; production hiện ở
  base-132 nên đây là bước promote Port A thuần túy.
- Giới hạn giữ nguyên: production chưa đổi (xác minh live vẫn base-132), không E2E mới,
  không grams/manual. Sau promote chỉ cần smoke-check runtime đã liệt kê, không cần Review lại
  cho delta này.

## 6. Handoff tiếng Việt cho Control

> Control thân mến — Delta Port A xong, kết luận độc lập, chỉ đọc không chạm gì.
> P2-1 đúng: base đo được 6f9581f2 chính là candidate đã PASS WITH INFO-ONLY ở
> REVIEW_UI_RANGE_FIX (R-UI1..R-UI5 closed, no P1/P2); 11 node range là việc cũ.
> P2-2 đúng: tick khôi phục từng byte (repeat 30/once/onceDelay 2), batch logic nguyên nên
> overlap-safe; delta đúng 5 nodes, không đổi gì khác.
> Verdict: PROMOTE (trong giới hạn: chưa chạm production, không E2E/grams/manual mới).
> Dừng tại đây.
