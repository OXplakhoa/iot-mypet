# REVIEW_PORTB — Independent review of the Port B per-cycle ledger candidate (read-only)

**Ngày review:** 27/10/2026 · session Review độc lập. Viết duy nhất file này + evidence JSON.
**Trạng thái:** `REVIEW DELIVERED — CANDIDATE SOURCE + TEMP-DB SCOPE ONLY; KHÔNG PRODUCTION MIGRATION/RUNTIME/PROMOTION, KHÔNG HARDWARE/GRAMS, KHÔNG MANUAL_PASS.`
Chỉ đọc (source/diff/hash, temp-DB run + probe, runtime source đã cài); không start/stop
production/broker/DB/Node-RED/Wokwi/tunnel, không đọc secret, không sửa candidate, không nhắn session.

## 0. Pins (tự đo — khớp toàn bộ)

| Target | SHA-256 |
|---|---|
| source flow (132 nodes) | `3012a90f…43cf24de7b` |
| candidate flow (133 nodes) | `bddc780e…0dafeb09` |
| manifest `PORTB_MANIFEST.sha256` | 15/15 OK |

Delta thực đo: **+1 node** (`hist-sql-range-rows`), 0 xóa, 3 sửa (`fn-build-cmd` pending source,
`hist-router` order entry, `hist-sql-insert-command` +`$source`); writer delta đúng 7 hunk
(allowlist/validation/bind/plan), không đụng logic khác; sink/router/package/lock byte-identical.

## 1. Migration + range-rows đúng hợp đồng (Q2 — PASS)

- Migration additive: `ADD COLUMN source` (legacy NULL ✓), 2 index `IF NOT EXISTS` ✓.
  **Nhưng rerun lỗi** `duplicate column name: source` (tự probe trên temp DB) — xem PORTB-F2.
- `range-rows`: half-open `>= $start AND < $end` ✓, `IS NOT NULL` ✓, INNER JOIN (command-only
  rows như pending/chưa-accepted không có cycle nên vắng mặt — đúng "one row per cycle",
  UNKNOWN query cover commands), rejected/timeout có cycle đều gồm ✓, NULL grams passthrough
  (không 0) ✓, fallback `unknown` cho mọi giá trị khác manual/schedule (bao cả empty/whitespace)
  ✓, `ORDER BY event DESC, request_id ASC` ✓. SQL không convert timezone (epoch thô, UI convert)
  nên không off-by-one.
- Writer: pending chấp nhận `source`, validate `SOURCE_INVALID` cho giá trị lạ (fail-fast),
  `undefined` → NULL → SQL fallback `unknown`; accepted/legacy giữ NULL/unknown. Hai tầng nhất
  quán (writer nghiêm, SQL khoan dung legacy), không mâu thuẫn.

## 2. Tests chạy thật, dọn sạch (Q4 — PASS với lưu ý scope)

- Tự chạy `node tests/run.mjs`: **exit 0, 26/26 PASS**, temp `mypet-portb-test-*` đã xóa.
  Composition: 20 assertions hành vi SQLite thật (migration/legacy/half-open biên/order/fallback/
  NULL/rejected) + 6 checks tĩnh hiện diện file/SQL (không thực thi path router/writer mới —
  các mechanics đó đã cover ở S3B–S3B.2, xem PORTB-F3).

## 3. Router outputs 23 vs 24 entries: benign ở runtime (đã chứng minh, P3)

- Nghi ngờ đầu: message tới index 23 có thể bị drop. Đọc source Node-RED 5.0.8 đã cài:
  `updateWires(n.wires)` lấy nguyên văn, `send()` loop tới `this.wires.length` (=24) —
  **index 23 được deliver**, `outputs:23` chỉ là metadata editor. Không phải P1/P2.
- Nhưng editor-incorrect: redeploy từ editor sau này có thể chuẩn hóa/rớt wire thứ 24.
  Sửa (P3): `outputs:24` trước khi nối dashboard thật.

## 4. UI mapping/sample trung thực (Q5 một phần — PASS)

- Contract khớp query (columns/fallback/half-open/empty/loading/error/stale-label/mobile).
  Sample ghi rõ test data, NULL→"—" + chip, không production. Full dashboard wiring cố ý để Step 3B.

## 5. Findings (không P1/P2)

**PORTB-F1 (P3) — Router `outputs:23` trong khi order/wires có 24 entries.**
- `flow/portb-flow.json` node `hist-router`. Runtime deliver được (mục 3) nên không chặn;
  sửa thành 24 trước Step 3B để editor không rớt wire.

**PORTB-F2 (P3) — Migration không chạy lại được.**
- `history/migration.sql`: `ADD COLUMN` không guard → lần 2 lỗi duplicate column (tự probe).
- Sửa: guard `PRAGMA table_info` hoặc tài liệu hóa single-apply; production migrate bắt buộc
  backup trước (đã là quy tắc chung).

**PORTB-F3 (P3/info) — Dispatch runtime của `range-rows` qua router/writer chưa được thực thi
trong suite này** (6 checks tĩnh + generic-mechanism từ S3B.x). Đề nghị 1 test dispatch thật ở
slice promotion. Không phải defect.

**PORTB-F4 (info) — Command-only rows vắng mặt ở range-rows theo thiết kế** ("one row per
cycle"); UNKNOWN query cover. Không action.

## 6. Verdicts

1. **Candidate source + temp-DB tests: PASS WITH INFO** — migration/query/writer/UI-mapping đúng,
   26/26 tự tái hiện, dọn sạch; 3 P3 xử lý trước promotion (outputs:24, migration guard/doc,
   runtime dispatch test).
2. **Production migration/runtime/promotion, hardware/grams: NGOÀI EVIDENCE.** Không `MANUAL_PASS`.

## 7. Handoff tiếng Việt cho Control

> Control thân mến — Review Port B xong, kết luận độc lập, chỉ đọc không chạm gì.
> Pins khớp hết (source 3012a90f/132, candidate +1 node, manifest 15/15).
> Migration additive đúng, legacy NULL→unknown; range-rows half-open/one-row/rejected-NULL/tz-safe;
> writer fail-fast + SQL khoan dung nhất quán; sample trung thực.
> Tự chạy 26/26 PASS, temp dọn sạch. Nghi ngờ router outputs đã bác bỏ bằng source runtime
> (deliver được, chỉ sai metadata editor).
> Còn 3 P3 trước promotion (outputs:24, migration guard, dispatch test thật). Verdict:
> PASS WITH INFO; production/hardware/grams NOT TESTED. Dừng tại đây.
