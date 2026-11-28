# REVIEW_PORTB_DELTA — Independent delta review of the Port B P3 fixes (read-only)

**Ngày review:** 27/10/2026 · session Review độc lập. Viết duy nhất file này + evidence JSON.
**Trạng thái:** `REVIEW DELIVERED — DELTA SOURCE + TEMP-DB SCOPE ONLY; KHÔNG PRODUCTION MIGRATION/RUNTIME/PROMOTION, KHÔNG HARDWARE/GRAMS, KHÔNG MANUAL_PASS.`
Chỉ đọc (source/diff/hash, temp-DB runs + probe, runtime source đã cài); không start/stop
production/broker/DB/Node-RED/Wokwi/tunnel, không đọc secret, không sửa candidate, không nhắn session.

## 0. Pins (tự đo — manifest 20/20 OK trước/sau)

Source flow `3012a90f…` (132), candidate flow đã đổi hash theo fix (router outputs),
`migrate.mjs`/`dispatch.mjs` mới, evidence cập nhật — tất cả trong manifest 20 entries khớp.

## 1. F1 CLOSED — router outputs=24, wires=24, index 23

- `portb-flow.json`: `outputs:24`, `order` 24 entries, `wires` 24 entries,
  `order.indexOf('range-rows')===23` (tự đo + test assert).
- Phân tích runtime source Node-RED 5.0.8 đã cài (`updateWires` lấy nguyên văn,
  `send()` loop tới `wires.length`): ngay cả config cũ cũng deliver được, nên đây là
  fix editor-correctness + khử rủi ro redeploy — đúng mức P3, không phóng đại.

## 2. F2 CLOSED — migrate.mjs guarded, apply twice → true/false

- `migrate()` kiểm `PRAGMA table_info` trước `ALTER`; indexes giữ `IF NOT EXISTS`;
  trả `{changed, columns}`. Tests assert `first.changed=true`, `second.changed=false`,
  legacy row giữ NULL (tự chạy, PASS).
- Tự probe độc lập: apply SQL trần lần 2 vẫn lỗi duplicate-column — đúng như dự kiến vì guard
  nằm ở runner `migrate()`, không phải file `.sql`. Kết luận: production migrate **chỉ** được
  chạy qua runner có guard + backup trước; không chạy tay file `.sql` hai lần.

## 3. F3 CLOSED với residual tường minh — dispatch thật qua modules, SQL trực tiếp

- `tests/dispatch.mjs` khởi tạo **constructors thật** của writer + router (module đã cài, RED
  tối thiểu), writer validate/queue/plan thật, router mapping thật theo `order`, SQL
  `range-rows` thật trên temp DB: manual/schedule/unknown đúng, NULL gram, newest-first —
  **14/14 tự tái hiện**, temp dọn sạch.
- Nói chính xác giới hạn: `writer.send`/`router.send` là harness-routing (thấy rõ trong code),
  và câu SQL do test tự `db.prepare` chứ không qua sqlite-node handler; hop cuối
  router-port-23 → sqlite node trong flow live chưa được thực thi ở đây (đã chứng minh deliver
  được ở F1 bằng source runtime + S3B.x cover sibling statements). Không phải defect — là
  residual đã biết, ghi rõ để slice promotion bổ sung 1 runtime dispatch test nếu cần.

## 4. Rerun độc lập (không tin summary)

- `node tests/run.mjs`: **exit 0, 29/29 PASS** (26 cũ + outputs-match + migrate-twice + legacy).
- `node tests/dispatch.mjs`: **exit 0, 14/14 PASS**. Temp `mypet-portb-*` đã xóa cả hai lượt.
- Không service/production/broker; Node v26.7.0.

## 5. Findings (không P1/P2)

**PORTB-D1 (P3/info) — `migrate.mjs` CLI nhận path tùy ý mà không guard.**
- Tool chạy `node history/migrate.mjs <sqlite-file>` lên bất kỳ file nào được chỉ định. Chỉ dùng
  cho temp/test theo tài liệu; production migrate phải qua backup + Review. Không đổi code ở đây.

**PORTB-D2 (info) — Không còn tồn đọng nào từ vòng trước.** F1/F2/F3 gốc đóng hết; residual duy
nhất là runtime-dispatch-hop tường minh ở §3.

## 6. Verdicts

1. **Delta source + temp-DB tests: PASS** — F1/F2/F3 đóng có bằng chứng, 29/29 + 14/14 tự tái
   hiện, dọn sạch.
2. **Production migration/runtime/promotion, hardware/grams: NGOÀI EVIDENCE.** Không `MANUAL_PASS`.

## 7. Handoff tiếng Việt cho Control

> Control thân mến — Delta Port B xong, kết luận độc lập, chỉ đọc không chạm gì.
> Manifest 20/20; F1 outputs=24 khít (đã chứng minh deliver được cả trước fix);
> F2 guard + apply-twice true/false (file .sql trần vẫn lỗi lần 2 — chỉ chạy qua runner);
> F3 dispatch thật qua modules + SQL thật 14/14, với residual tường minh (hop cuối chưa thực thi,
> writer/router send là harness-routing).
> Tự chạy 29/29 + 14/14 PASS, temp dọn sạch. Verdict: PASS; production/hardware/grams NOT TESTED.
> Dừng tại đây.
