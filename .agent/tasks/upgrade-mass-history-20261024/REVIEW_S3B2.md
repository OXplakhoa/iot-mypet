# REVIEW_S3B2 — Independent delta review of the S3B.2 F1/F2 test-assert closure (test-flow scope only)

**Ngày review:** 26/10/2026 · session Review độc lập. Viết duy nhất file này + evidence JSON.
**Trạng thái:** `REVIEW DELIVERED — ISOLATED TEST-FLOW SCOPE ONLY; KHÔNG USER-RUNTIME, KHÔNG FIRMWARE/MQTT/WOKWI, KHÔNG PHYSICAL GRAMS, KHÔNG MANUAL_PASS.`
Không sửa candidate/shared/product, không patch package, không rerun slice cũ in place, không
runtime import/server, Docker, MQTT/tunnel/LAN/Telegram, không dừng process, không mua/commit/push,
không đọc secret/token/private-key/môi trường process. Model giữ nguyên; không liên hệ session khác.

## 0. Gate (WAITING cũ giữ nguyên, alias metadata hợp lệ)

- WAITING vòng trước thiếu manifest/marker ở task path. Control đã copy nguyên byte hai file từ
  slice ra task path, giữ bản gốc; bytes hai vị trí giống hệt (manifest `ec0059b9…`, READY
  `a815c262…`). Đây là alias có tài liệu, không phải candidate khác; không rehash/rebaseline.
- Baseline pins khớp toàn bộ: REVIEW_S3B1 `11f38975…`, evidence `56f1ada8…`, IMPLEMENT_S3B1
  `4a130d97…`, S3B1_MANIFEST `a5453eee…`, S3B1_READY `95083dc4…`, runner `3dd3de49…`, writer
  `d6d2f89c…`, flow `6188c540…`, flow/main `e99dea69…`/`36c00fff…`; manifests S0/S0.1/S2/S3A/S3B/
  S3B.1 = 9/9, 9/9, 7/7, 11/11, 16/16, 17/17; W2/V2 nguyên; không Git.
- Pane `iot:1.1` (cùng workspace, DeepSeek): handoff S3B.2 mới + STOP + idle, hết Working/thinking
  (bounded capture có lọc, không gửi input, không lưu nguyên văn).
- OBS1 08:31:11Z = OBS2/OBS-after: manifest S3B.2 **17/17 OK** (16 slice + report); report/marker
  khớp pins; marker phân biệt `run_finished_at` 08:29:10Z / `candidate_published_at` 08:30:14Z.

| File | SHA-256 fixed (before = after) |
|---|---|
| `runner/run.mjs` (asserts F1/F2 mới) | `472dbf8d…3ee2db2` |
| `README.md` / provenance / install.log / evidence | `d86973fd…` / `b06d7197…` / `83a8aa34…` / `365bc21e…` (+ stdout, stderr rỗng) |
| writer / sink / router / schema / build-flow / test-flow / package / lock / promotion plan | `d6d2f89c…`, `5257701b…`, `ee7f18cc…`, `4953dccd…`, `13c6f7bc…`, `6188c540…`, `62b61f86…`, `58c63770…`, `7489e0ab…` — **byte-identical với pins S3B.1** |
| `IMPLEMENT_S3B2.md` / manifest / READY | `553e387e…` / `ec0059b9…` / `a815c262…` |

## 1. Chạy độc lập và dọn dẹp (chi tiết ở evidence JSON)

- Đọc toàn bộ runner-delta (F1/F2), IMPLEMENT_S3B2, evidence, README-delta; `diff` writer/flow/
  schema/package/lock (xác nhận không đổi ngoài runner/docs); `grep` bytes module/native/lock.
- Chạy độc lập bằng documented nonmutating path (`node runner/run.mjs --out` file temp riêng,
  **0 write vào candidate**): **exit 0, 10/10 nhóm, 240/240 assertions**
  (20/24/20/26/43/30/12/35/22/8), 08:32:08.195 → 08:32:16.192Z (~8 s, dưới cap 240 s),
  Node v26.7.0 / Node-RED 5.0.8 / helper 0.3.6 / module 2.0.1 / sqlite3 6.0.1 / SQLite 3.52.0,
  10 ports loopback đóng hết, `temp_dirs_left: 0`, candidate sau chạy vẫn manifest 17/17.
- Timestamps dùng mốc run mới thực đo (08:32), không copy prose. Out file của Review đã xóa bằng
  `rm` thường; không DB sót (`mypet-s3b*` vắng).

## 2. F1/F2 closure (đọc tests + tự chạy, không tin summary)

**F1 — CLOSED.** `runner/run.mjs` I5-exhaustion: B (`i5-exhaust-b`) enqueue **sau** khi queue-state
xác nhận A active, và được đọc lại trong queue **tại thời điểm retry event attempts==2 của A**
(hai bằng chứng thời gian độc lập, không phải submit hậu-hoc). A fail `SQLITE_BUSY` đúng 3
attempts / 2 retries / 1 final, không commit/dòng/grams (assert cả `commands` lẫn `cycles` qua
directQuery). Lock release **sau** final failure; B tiến triển sau, trace-start ≥ A-settlement,
commit accepted đúng một lần, không dup/resend/feed. Không sleep che ordering (barriers là
waitLog/waitFor/resultFor + release lock thật; các timeout chỉ là bounds).

**F2 — CLOSED.** Đếm entries `result`-type cho `i5-exhaust` đúng bằng 1, đặt **sau** khi B settle
toàn phần (B result + rows + counts đều awaited trước) — duplicate đến trước sẽ bị bắt; duplicate
đến sau bị loại bởi cơ chế settle-once đã chứng minh ở S3B.1 (finishFailure một lần). Giữ nguyên
assert 2-retry-event + attempts-3 + null-row.

**Không nới lỏng:** 224 → 240 (+16, toàn bộ trong I5); mọi assert cũ giữ nguyên giá trị; I-group
khác không đổi; N4/dual-outcome và retry-only-`SQLITE_BUSY` giữ nguyên limitations; promotion plan
đúng proposal-only, byte-identical.

## 3. Findings (không P1/P2; 1 ghi nhận quy trình)

**S3B2-N1 (info) — Một lệnh `cmp` vòng lặp báo DIFF sai, đã bác bỏ bằng 4 phương pháp.**
- Trong lúc kiểm byte-identity, một vòng lặp `cmp -s` báo 5 file DIFF; `diff` trực tiếp trống,
  `cmp` lẻ exit 0, `shasum` hai bên bằng nhau và bằng pins/manifest, manifest S3B.1/S3B.2 khớp.
- Kết luận: tín hiệu sai thoáng qua ở phía tooling của Review, không phải drift candidate. Ghi lại
  để minh bạch vì gate phụ thuộc byte-identity; không cần hành động.

Không finding về shutdown dual-outcome (giữ nguyên có lý do từ S3B), timestamps (evidence mới dùng
mốc thực đo), test-only scope, hay promotion (không claim mới nào).

## 4. Verdicts riêng biệt

1. **Isolated regression (I1–I10): PASS** — 10/10 nhóm, 240/240 assertions, tự tái hiện toàn phần.
2. **Source (delta): PASS** — chỉ runner asserts + docs đổi; writer/flow/schema/package/lock
   byte-identical với S3B.1 pins; provenance/lock/module/native giữ nguyên identities.
3. **Actual user-runtime promotion: NOT TESTED.** Promotion plan đúng proposal-only.
4. **MQTT/firmware/Wokwi: NOT TESTED. Physical grams: NOT TESTED. UI/manual: NOT TESTED.**
   Không `MANUAL_PASS`. M1/M2/M3, thresholds, purchasing, framework/UI vẫn của người dùng.

## 5. Bước kế tiếp nhỏ nhất (đề xuất, không thực hiện)

Promotion trial plan (đã có trong slice, planning-only) chờ phê duyệt tường minh của người dùng:
trial userDir tách biệt + backup, import flow thử, kiểm settings/auth/Catch/runtime thật, rollback
bằng restore backup. Không thực hiện ở đây.

## 6. Handoff tiếng Việt cho Control

> Control thân mến — Review S3B.2 xong, kết luận độc lập, chỉ phạm vi test-flow cô lập.
> Gate sạch: alias metadata hợp lệ, manifest 17/17, baseline/W2/V2 khớp; OBS ổn định, WAITING cũ
> giữ nguyên.
> Tự chạy lại toàn bộ bằng nonmutating path: exit 0, 10/10 nhóm, 240/240 assertions, ports loopback
> đóng, dọn sạch, candidate nguyên; bytes module/native/lock khớp pins.
> F1/F2 đóng thật: B co-queued chứng minh bằng queue-state hai thời điểm; A đúng 3 attempts/2
> retries/1 final/không dòng; B sau settlement đúng một lần; không sleep che ordering, không nới
> assert nào (224→240 toàn bộ trong I5).
> Verdict: regression + source PASS; promotion/firmware/MQTT/grams/UI đều NOT TESTED, không
> MANUAL_PASS. Đề nghị promotion trial chờ phê duyệt người dùng. Dừng tại đây.
