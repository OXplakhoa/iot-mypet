# REVIEW_PORTB_REBASE — Independent review of Port B on the P3 flow (read-only)

**Ngày review:** 27/10/2026 · session Review độc lập. Viết duy nhất file này + evidence JSON.
**Trạng thái:** `REVIEW DELIVERED — REBASE SOURCE + TEMP SCOPE ONLY; KHÔNG PRODUCTION MIGRATION/PROMOTION, KHÔNG HARDWARE/GRAMS, KHÔNG MANUAL_PASS.`
Chỉ đọc (source/diff/hash, temp-DB runs + probe, runtime source đã cài, ảnh chụp, DB copy
read-only); không start/stop production/broker/DB/Node-RED/Wokwi/tunnel, không đọc secret, không
sửa candidate, không nhắn session.

## 0. Pins (tự đo — manifest 22 entries OK trước/sau)

Base P3 `ce146205…` (132), candidate `fb381b55…` (134: +range-rows SQL, +ledger card; 6 changed),
writer diff đúng Port B (allowlist/range-params/`$source`/plan). Sink/router/package/lock
byte-identical với pins S3B.1. Live DB **chưa có cột `source`** (PRAGMA trên bản copy), 2/2 rows
demo+guard nguyên vẹn.

## 1. Rebase integrity: PASS

- `source-flow.json` byte-identical base P3. Delta đúng Port B: SQL node + ledger card mới;
  build-cmd source, router order/wires/outputs **24**, insert `$source`, batch enqueue/expect
  `rows` cả hai mode, cap 120 newest + last-known-on-failure, late-drop giữ nguyên.
- P3 regression giữ: skip ≤48h/240-cap/labels tĩnh/aria/flex/VN/366/NULL→"—"/tick-30 (grep + tests).

## 2. C-4 deployment-critical: XÁC MINH ĐỘC LẬP, phải đi kèm promote order

- Writer production (sao chép read-only) whitelist **không** có `range-rows` → `QUERY_INVALID`;
  writer candidate có. Không cài module = batch `rows` không bao giờ complete (đúng quan sát
  Control: no-rows/no-complete → rows ok sau khi thay module).
- Diff prod→candidate đúng Port B, không gì khác. Production writer hiện tại chính là code S3B.1
  đã review (`d6d2f89c…`).
- **Promote order bắt buộc:** backup `/data`+DB → migrate live DB **chỉ** bằng guarded
  `migrate.mjs` (không chạy tay `.sql` hai lần) → deploy flow **cùng** cài module writer →
  render/validate card → giữ rollback snapshot. Post-deploy phải kiểm: cột source có, ledger
  render, không missing types.

## 3. Ledger path + UI: PASS

- `range-rows`: half-open, IS NOT NULL, JOIN (command-only rows vắng theo thiết kế "one row per
  cycle"), rejected/timeout có cycle gồm đủ, NULL passthrough, fallback unknown mọi giá trị lạ,
  ORDER newest-first + requestId tiebreak. Query-fail/stale-batch/hourly-skip xử lý đúng nhánh.
- Template hợp lệ AngularJS; labels VI (`Thủ công/Theo lịch/Không rõ`, `Hoàn tất·ACK muộn`,
  `Từ chối·reason`, timeout/resolved); NULL→"—"+"Thiếu số đo" (text, không color-only);
  caption/scope/data-labels; footer 120-cap; ảnh 1440+390 khớp strings Control
  (2 rows newest-first, foot hiện, không tràn).

## 4. Migration proof + tests tự chạy lại: PASS

- Re-run proof trên **temp copy** của backup DB thật (2/2, chưa source): apply → changed:true,
  2 rows giữ, NULL ×2, đủ indexes; apply lại → changed:false; temp đã xóa; backup/live untouched.
- `tests/run.mjs` **30/30**, `dispatch.mjs` **14/14**, `batch.mjs` **6/6**, exit 0, temp dọn sạch.
  Dispatch vẫn harness-routed sends (đã công bố từ vòng trước); hop cuối cover bằng static config
  + source runtime (không đổi từ review Port B).

## 5. Findings (không P1/P2)

**PB-R1 (P3/info) — File `/tmp/rebase-batch*.out` của Implement còn sót** (stdout captures,
không secret). Ngoài candidate; dọn khi tiện, không chạm (không phải của Review).
**PB-R2 (info) — Số DOM stage + screenshots Control là quan sát của Control**, đã cross-check
nhất quán + khớp ảnh; không re-measure được vì read-only.
**PB-R3 (info) — Không còn tồn đọng nào khác.** F1/F2/F3 vòng trước + C-4 đều đóng có bằng chứng.

## 6. Verdicts

1. **Rebase source + temp scope: PASS** — delta đúng Port B trên base P3, tests tự tái hiện,
   C-4 xác minh độc lập.
2. **Được promote (promotion trial/production) VỚI promote order ở §2** — backup → guarded
   migrate → flow + module cùng lúc → validate → giữ rollback. Thiếu module = ledger chết đứng
   (đã chứng minh), nên order này là bắt buộc, không khuyến nghị.
3. **Production migration/promotion, hardware/grams: NGOÀI EVIDENCE.** Không `MANUAL_PASS`.

## 7. Handoff tiếng Việt cho Control

> Control thân mến — Review Port B rebase xong, kết luận độc lập, chỉ đọc không chạm gì.
> Pins/manifest 22 entries khớp; delta đúng Port B (+2 nodes, 6 sửa); live DB chưa source, 2/2 rows.
> C-4 xác minh độc lập ở cả source (whitelist) và runtime implication: promote **phải** cài module
> cùng flow, theo order backup → migrate-guarded → deploy-cả-hai → validate.
> Migration proof chạy lại trên temp copy backup thật: true→false, rows giữ, temp xóa.
> Tests 30+14+6 PASS tự tái hiện. Verdict: PASS, MAY promote theo order; production/hardware/
> grams NOT TESTED. Dừng tại đây.
