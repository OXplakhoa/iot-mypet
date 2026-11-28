# REVIEW_S3B1 — Independent delta review of the S3B.1 isolated repairs (test-flow scope only)

**Ngày review:** 26/10/2026 · session Review độc lập. Viết duy nhất file này + evidence JSON.
**Trạng thái:** `REVIEW DELIVERED — ISOLATED TEST-FLOW SCOPE ONLY; KHÔNG USER-RUNTIME, KHÔNG FIRMWARE/MQTT/WOKWI, KHÔNG PHYSICAL GRAMS, KHÔNG MANUAL_PASS.`
Không sửa candidate/shared/product, không patch package, không rerun slice cũ in place, không
runtime import/server, Docker, MQTT/tunnel/LAN/Telegram, không dừng process, không mua/commit/push,
không đọc secret/token/private-key/môi trường process. Model giữ nguyên; không liên hệ session khác.

## 0. Gate đã mở bằng alias metadata (WAITING cũ giữ nguyên)

- WAITING vòng trước (`da01ce00…`, giữ nguyên) thiếu manifest/marker ở task path. Control đã copy
  nguyên byte hai file từ slice ra task path, giữ bản gốc; bytes hai vị trí giống hệt
  (manifest `a5453eee…`, READY `95083dc4…` ở cả hai nơi). Đây là alias metadata có tài liệu, không
  phải candidate khác; không rehash/rebaseline, không suite run mới cho việc di chuyển.
- Baseline pins khớp toàn bộ: REVIEW_S3B `5b23d399…`, evidence `ecdc2e36…`, IMPLEMENT_S3B
  `a06f08f1…`, S3B_MANIFEST `7381e6f2…`, S3B_READY `16a67ecd…`, flow `e99dea69…`, main.cpp
  `36c00fff…`; manifests S0/S0.1/S2/S3A/S3B = 9/9, 9/9, 7/7, 11/11, 16/16; W2/V2 nguyên; không Git.
- Pane `iot:1.1` (cùng workspace, DeepSeek): handoff S3B.1 mới + idle, hết Working/thinking
  (bounded capture có lọc, không gửi input, không lưu nguyên văn).
- OBS1 08:19:29Z = OBS2 + recheck sau review: manifest S3B.1 **17/17 OK** (16 slice + report).

| File | SHA-256 fixed (before = after) |
|---|---|
| `nodes/history-writer.cjs` | `d6d2f89c…7179d23f` |
| `flow/schema.sql` / `build-flow.mjs` / `test-flow.json` | `4953dccd…49d4a87c` / `13c6f7bc…7c1fea4` / `6188c540…215f5aa` |
| `runner/run.mjs` | `3dd3de49…0af0c55d` |
| `README.md` / `PROMOTION_TRIAL_PLAN.md` / package / lock / provenance / install.log | `28385cab…` / `7489e0ab…` / `62b61f86…` / `58c63770…` / `c0db4abe…` / `6c060952…` |
| `evidence/final-run.json` (+ stdout, stderr rỗng) | `c64d0dc8…84a8fcbeb8` |
| sink / router (byte-identical với S3B) | `5257701b…` / `ee7f18cc…` |
| `IMPLEMENT_S3B1.md` / manifest / READY | `4a130d97…` / `a5453eee…` / `95083dc4…` |
| Deps đã cài (tự đo): sqlite.js `5c2aba0e…`, native `ba14c3b1…`; lock ghim 5.0.8/0.3.6/2.0.1/6.0.1 | khớp pins |

## 1. Chạy độc lập và dọn dẹp (chi tiết ở evidence JSON)

- Đọc toàn bộ writer-delta (51 dòng đổi), runner-delta (100 dòng), build-flow SQL, schema,
  evidence, report, promotion plan (planning-only, không đụng user runtime); `grep` bytes
  module/native/lock.
- Chạy độc lập bằng documented nonmutating path (`node runner/run.mjs --out` file temp riêng,
  **0 write vào candidate**): **exit 0, 10/10 nhóm, 224/224 assertions**
  (20/24/20/26/27/30/12/35/22/8), 08:20:18.677 → 08:20:26.621Z (~7.9 s, dưới cap 240 s),
  Node v26.7.0 / Node-RED 5.0.8 / helper 0.3.6 / module 2.0.1 / sqlite3 6.0.1 / SQLite 3.52.0,
  10 ports loopback đóng hết, `temp_dirs_left: 0`, candidate sau chạy vẫn manifest 17/17.
- Out file của Review đã xóa bằng `rm` thường; không DB sót (`mypet-s3b*` vắng). Timestamps dùng
  mốc run mới thực đo (08:20), không copy prose cũ.

## 2. Per-N closure (đọc code + tests + tự chạy, không tin summary)

**N1 — CLOSED.** Schema fixture có `cycles.accepted_at_utc INTEGER NOT NULL`
(`flow/schema.sql:13`; commands vẫn nullable cho pending — đúng vì pending chưa accepted).
SQL: `insert-cycle`/`fallback-cycle` ghi `$accepted`; `accept-command` giữ mốc đầu bằng
`COALESCE`; `complete-command` điền mốc thiếu bằng terminal receipt, không ghi đè mốc có sẵn;
projection `command_accepted_at_utc`/`cycle_accepted_at_utc` ở read/request/all
(`build-flow.mjs:12-13,79-80,86-87`). Allowlist + int-type cho `$accepted`
(`history-writer.cjs:203-213,248`); read-back hai cột bằng nhau ở accepted/terminal/timeout/
resolve (`:446-448,521-523,553-554,568-569`). Tests assert **cả hai cột độc lập**: normal,
duplicate-khác-giờ giữ mốc đầu, late timeout/resolve giữ mốc, pending-fallback hai mốc bằng
terminal receipt + `fallback_terminal`, reopen bền vững (`runner/run.mjs` I2/I4/I6 checks mới).
Không bịa mốc sớm; không alias command qua mặt cycle.

**N2 — CLOSED.** I8 seed `i8-done` completed 9 g trước shutdown; direct DB reads sau unload:
đúng một dòng, completed/9 g/cả hai accepted `T0`/event `T0+1000` ở cả hai bảng;
`i8-a` rollback về accepted + không grams; B/during vắng; counts 2/2; reload giữ nguyên +
request mới commit 2 g; DB closed quan sát; ports đóng. `SHUTDOWN|STEP_TIMEOUT` giữ nguyên
giới hạn, không chuẩn hóa.

**N3 — CLOSED với residual được phân loại (S3B1-F1).** Retry-at-front + `retryPending` giữ pump
trong backoff có giới hạn; admission lần đầu vẫn FIFO; tối đa 3 attempts; B chờ trong retry của
A rồi tiến triển sau commit (barrier: lock thật + retry events + trace order); exhaustion 2
retries + fail ở attempt 3 + không dòng + request sau thành công; không feed resend; capacity 2 +
backoff 20 ms có tài liệu. Đọc toàn hàm `retryOrFail`/`pump`/`failJob`/close: silent-return khi
closing là an toàn vì drain ở close đã emit SHUTDOWN cho job trong queue trước đó (trước đây
emit kép), không mất output, không treo (timer + `retryPending=null` + `pump`/return bao phủ mọi
nhánh). Không redesign scheduler.

**I1–I10 regressions:** 224/224 tự tái hiện khớp từng con số (I2 +5, I4 +5, I5 +11, I6 +11,
I8 +18 từ N1–N3 asserts mới); validation/NULL/UNKNOWN/late/VN/clone/Catch/ports-parity giữ nguyên
hành vi S3B. Promotion plan đúng planning-only.

## 3. Findings (không P1/P2; 2 P3)

**S3B1-F1 (P3) — Co-queued waiter DURING exhaustion chưa được assert.**
- `runner/run.mjs` I5: waiter B chỉ tồn tại trong nhánh retry-thành-công; nhánh exhaustion
  (`i5-exhaust`) chạy đơn độc, `i5-after` submit **sau** khi exhaustion xong.
- Hậu quả giới hạn: pump sau `finishFailure` + `i5-after` thành công chứng minh queue không kẹt,
  nhưng interleaving "waiter đã chờ sẵn tại thời điểm attempt cuối fail" chưa có assert (tiến
  triển, single-final của A trong cấu hình đó, không skip waiter).
- Cơ chế giống hệt đường đã cover nên khả năng defect thấp; vẫn là gap bao phủ thật.
- Sửa (Implement, không phải Review): thêm waiter vào exhaustion test + đếm single-final cho
  `i5-exhaust`; không đổi scheduler.

**S3B1-F2 (P3/info) — Single-final của job exhausted suy ra chứ chưa đếm trực tiếp.**
- Exhaustion assert 2 retry events + fail ở attempt 3 + không dòng; không đếm `resultLog` finals
  cho `i5-exhaust` như nhánh busy (`one final result for A retry`). Settle-once theo code
  (active=null + pump tiến) là đúng; chỉ thiếu assert tường minh. Gộp vào fix F1.

Không finding về shutdown dual-outcome (đã xử ở S3B, giữ nguyên có lý do), timestamp (evidence
mới dùng mốc thực đo), hay promotion (plan ghi rõ chưa thực hiện).

## 4. Verdicts riêng biệt

1. **Isolated regression (I1–I10): PASS** — 10/10 nhóm, 224/224 assertions, tự tái hiện toàn phần.
2. **Source/concurrency/shutdown: PASS trong tested paths** — N1 hai cột + provenance, N2
   committed-shutdown bền vững, N3 retry-bounded có trật tự; residuals F1/F2 là test-gap, không
   phải defect đã chứng minh.
3. **Actual user-runtime promotion: NOT TESTED.** Promotion plan đúng proposal-only.
4. **MQTT/firmware/Wokwi: NOT TESTED. Physical grams: NOT TESTED. UI/manual: NOT TESTED.**
   Không `MANUAL_PASS`. M1/M2/M3, thresholds, purchasing, framework/UI vẫn của người dùng.

## 5. Bước kế tiếp nhỏ nhất (đề xuất, không thực hiện)

1. Bổ sung F1/F2 asserts (waiter-during-exhaustion + single-final) trong slice thử nghiệm.
2. Sau đó: promotion trial theo plan (human-approved, trial userDir tách biệt + backup). Không thực
   hiện ở đây.

## 6. Handoff tiếng Việt cho Control

> Control thân mến — Review S3B.1 xong, kết luận độc lập, chỉ phạm vi test-flow cô lập.
> Gate sạch: alias metadata hợp lệ (bytes hai nơi giống hệt), manifest 17/17, baseline/W2/V2 khớp;
> OBS ổn định, WAITING cũ giữ nguyên.
> Tự chạy lại toàn bộ bằng nonmutating path: exit 0, 10/10 nhóm, 224/224 assertions, ports loopback
> đóng, dọn sạch, candidate nguyên; bytes module/native/lock khớp pins.
> N1–N3 đóng: accepted hai cột + provenance fallback; committed 9 g sống shutdown/reload; retry
> bounded có trật tự (đã đọc toàn hàm, silent-return khi closing là an toàn nhờ drain emit trước).
> Còn 2 P3 test-gap (waiter-during-exhaustion, single-final exhausted) — mechanism giống đường đã
> cover, không phải defect chứng minh; sửa bằng bổ sung asserts, không đổi scheduler.
> Verdict: regression + source PASS; promotion/firmware/MQTT/grams/UI đều NOT TESTED, không
> MANUAL_PASS. Đề nghị bổ sung asserts F1/F2 rồi lập promotion trial. Dừng tại đây.
