# REVIEW_TRIAL — Independent review of the isolated real Node-RED server trial (temp-server scope only)

**Ngày review:** 26/10/2026 · session Review độc lập. Viết duy nhất file này + evidence JSON.
**Trạng thái:** `REVIEW DELIVERED — ISOLATED TEMP-SERVER SCOPE ONLY; KHÔNG PRODUCTION PROMOTION, KHÔNG MQTT/TELEGRAM/UI, KHÔNG FIRMWARE, KHÔNG PHYSICAL GRAMS, KHÔNG MANUAL_PASS.`
Không sửa candidate/shared/product, không patch package, không rerun slice cũ, không import
runtime người dùng/server, Docker, MQTT/tunnel/LAN/Telegram, không dừng process lạ, không mua/
commit/push, không đọc secret/token/private-key/môi trường process. Model giữ nguyên; không liên
hệ session khác.

## 0. Gate (WAITING không tồn tại ở vòng này; alias metadata hợp lệ)

- Baseline pins khớp toàn bộ: REVIEW_S3B2 `2424e1c1…`, evidence `e2133177…`, IMPLEMENT_S3B2
  `553e387e…`, S3B2_MANIFEST `ec0059b9…`, S3B2_READY `a815c262…`, runner `472dbf8d…`, writer
  `d6d2f89c…`, flow `6188c540…`, schema `4953dccd…`, flow/main `e99dea69…`/`36c00fff…`; manifests
  S0/S0.1/S2/S3A/S3B/S3B.1/S3B.2 = 9/9, 9/9, 7/7, 11/11, 16/16, 17/17, 17/17; W2/V2 nguyên; không Git.
- Pane `iot:1.1` (cùng workspace, DeepSeek): handoff trial mới + STOP + idle, hết Working/thinking
  (bounded capture có lọc, không gửi input, không lưu nguyên văn).
- OBS1 09:08:51Z = OBS2/OBS-after: manifest trial **22/22 OK** (21 slice + report); report/marker
  khớp pins; marker phân biệt `run_finished_at` 09:06:08Z / `candidate_published_at` 09:07:40Z.

| File | SHA-256 fixed (before = after) |
|---|---|
| `run-trial.mjs` | `b4369cd4…164f767f5` |
| `build-trial-flow.mjs` / `settings.template.js` / `pins.json` | đọc toàn bộ, trial-only |
| `nodes/*.js` (3 wrappers) + `*.html` | `require` candidate `.cjs` read-only qua env, không sửa logic |
| `evidence/final-trial.json` (+ node-red.log, results.jsonl, db-dump, install.log, flows.json, settings.js) | `f75b1640…` (+ 6 file sidecar) |
| `IMPLEMENT_TRIAL.md` / manifest / READY | `8d869147…` / `637204ed…` / `70818a90…` |

## 1. Trial script đã đọc toàn bộ (588 dòng) — thiết kế đúng scope

- Spawn **real** `node <candidate>/node_modules/node-red/red.js --userDir <temp> --settings <temp>
  --port <free> --no-telemetry` (child process, KHÔNG test-helper); env chỉ thêm
  `MYPET_TRIAL_CANDIDATE`; cwd = trial slice.
- Temp root `os.tmpdir()/mypet-trial-*` riêng; assert userDir ≠ `~/.node-red`; pins candidate +
  workspace verify bằng hash trước khi chạy; deps cài mới vào temp userDir từ cache copy
  (`node-red-node-sqlite@2.0.1`, `sqlite3@6.0.1`) + assert version/source/native identities.
- Flow = candidate `test-flow.json` copy + drivers trial-only (http-in/function/inject/collector/
  file); placeholder DB thay bằng temp DB (throw nếu sót); guard trùng node-id; candidate không bị ghi.
- Settings template: `uiHost 127.0.0.1`, port thay tại runtime, projects/telemetry off, credentials
  off; httpAdminRoot/httpNodeRoot `/` (chỉ loopback ephemeral — xem §3).
- Wrappers `nodes/*.js` require candidate `.cjs` read-only; `.html` chỉ để loader phát hiện type.
- Drive qua HTTP loopback: `/trial/accepted`, `/trial/completed` (trial-1 9 g supervised),
  `/trial/fail` (accepted + completed `failAfter`); kết quả chờ qua collector JSONL
  (`waitResult`); DB assert trực tiếp; SIGTERM ≤10 s else SIGKILL+fail; port-close verify bằng
  `lsof` + connect; restart cùng userDir/port rồi stop lần nữa; dọn root temp của mình
  (guard prefix `mypet-trial-`); `--out` từ chối overwrite.

## 2. Chạy độc lập và dọn dẹp (chi tiết ở evidence JSON)

- Dùng documented nonmutating path (`node run-trial.mjs --out` file temp riêng, **0 write vào
  candidate**): **exit 0, status PASS, 109/109 checks, 0 failed**, 09:09:24.678 →
  09:09:32.045Z (~7.4 s, dưới cap 300 s), Node v26.7.0 / Node-RED 5.0.8 / helper 0.3.6 /
  module 2.0.1 / sqlite3 6.0.1 / SQLite 3.52.0, port **61868** loopback-only, cleanup toàn true,
  candidate sau chạy vẫn manifest 22/22.
- Tự xác minh từ output của mình: trial-1 completed/9 g/cả hai accepted times/`receipt_exact`;
  trial-fail accepted/NULL grams/NULL event + `SQLITE_ERROR` + trace fail→rollback, settle-once;
  restart giữ nguyên rows; 4 limitations.
- Log server của mình: `Node-RED version: v5.0.8`, `Server now running at http://127.0.0.1:61868/`,
  `Started flows` (×2 lần start), không error. Sau chạy: không process sót, port đóng, không
  `mypet-trial-*` sót, `~/.node-red` **vẫn không tồn tại** (mạnh hơn self-report: không chỉ "không
  tham chiếu" mà thực sự không có gì để chạm).
- Out file của Review đã xóa bằng `rm` thường. Timestamps dùng mốc run mới thực đo (09:09), không
  copy prose.

## 3. Findings (không P1/P2; 3 info)

**TRIAL-F1 (info) — Editor/admin HTTP mở trần trên loopback tạm là đúng scope, nhưng là rào chắn
promotion số 1.**
- `settings.template.js`: `httpAdminRoot: '/'`, không auth, editor bật — an toàn ở đây vì
  127.0.0.1 + ephemeral port + temp userDir + vòng đời vài giây, nhưng flow/node nào promotion
  cũng phải qua auth-front review riêng. Đã nằm trong "user decisions" của report; gọi tên cụ thể:
  fixed `adminAuth`, HTTPS hoặc bind regulation trước mọi runtimeermanent nào.

**TRIAL-F2 (info) — Driver timestamps dùng `Date.now()` thực nên trial không cover biên giờ VN.**
- accepted/completed cách nhau vài ms wall-clock; assertions thời gian chỉ kiểm presence/equality,
  không kiểm half-open boundaries (đúng vì I9 đã cover ở S3B/S3B.1). Không phải defect; ghi để
  không ai suy "trial đã kiểm biên ngày".

**TRIAL-F3 (info) — File dev `mypet-trial-dev.*` của Implement còn sót ở /tmp.**
- 7 files 16:05 (pre-freeze dev run, PASS) ngoài candidate/manifest; không secret, không ảnh hưởng
  verdict. Dọn khi tiện (`rm /tmp/mypet-trial-dev.*`); Review không đụng vì ngoài sở hữu của mình.

Không finding về dual shutdown-outcome (ngoài scope trial: không test shutdown ở đây), timestamps
(mốc thực đo), test-only scope, hay promotion (không claim mới nào).

## 4. Verdicts riêng biệt

1. **Real-server isolated trial: PASS** — 109/109 checks tự tái hiện toàn phần trên server thật,
   versions/pins khớp, loopback-only, restart bền vững, dọn sạch.
2. **Source (trial harness): PASS** — script/builder/settings/wrappers đã đọc hết; trial-only delta
   rõ ràng; candidate S3B.2 nguyên vẹn (manifest 17/17 sau trial).
3. **Production promotion: NOT TESTED** — cần trial plan đã duyệt + auth/settings/userDir thật +
   backup/rollback riêng. FIXED điều kiện: `adminAuth`, credentials secret, bind scope, pin runtime.
4. **MQTT/Telegram/UI/firmware/Wokwi/physical grams/manual: NOT TESTED.** Không `MANUAL_PASS`.
   M1/M2/M3, thresholds, purchasing vẫn của người dùng.

## 5. Bước kế tiếp nhỏ nhất (đề xuất, không thực hiện)

Promotion trial plan (đã có trong S3B.1 slice, planning-only) chờ phê duyệt tường minh của người
dùng, bổ sung `adminAuth` + credentials vào checklist. Không thực hiện ở đây.

## 6. Handoff tiếng Việt cho Control

> Control thân mến — Review trial xong, kết luận độc lập, chỉ phạm vi temp-server cô lập.
> Gate sạch: pins/manifest 22/22/baseline/W2/V2 khớp; OBS ổn định.
> Tự chạy lại toàn bộ bằng nonmutating path: exit 0, PASS, 109/109 checks, server thật 5.0.8 trên
> 127.0.0.1:61868, restart bền vững, dọn sạch, candidate nguyên; `~/.node-red` vẫn không tồn tại.
> Chỉ 3 info (auth-editor là rào promotion số 1, driver-time không cover biên ngày, file dev sót ở
> /tmp của Implement). Verdict: isolated trial PASS; promotion/firmware/MQTT/grams/UI đều NOT
> TESTED, không MANUAL_PASS. Đề nghị promotion trial chờ phê duyệt người dùng. Dừng tại đây.
