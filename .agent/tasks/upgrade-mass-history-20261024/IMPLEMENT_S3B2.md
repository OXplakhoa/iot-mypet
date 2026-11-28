# IMPLEMENT_S3B2 — isolated F1/F2 test-assert closure

**Ngày chạy:** 26/10/2026 15:29 +07 (UTC 08:29) · **Vai trò:** Implement (bên ngoài)
**Phạm vi:** slice mới `work/history-s3b2-20261026/`; chỉ `runner/run.mjs` test asserts thay đổi,
cộng README/provenance/evidence/report. Không user runtime/flow, MQTT, firmware, Wokwi, cân thật,
UI hay production.
**Kết quả:** `10/10 nhóm, 240/240 assertions, exit 0, blocked=false`.
Đây **không** phải promotion, E2E hay `MANUAL_PASS`.

## 1. Input pins (before/after)

| Target | SHA-256 | Kết quả |
|---|---|---|
| `REVIEW_S3B1.md` | `11f38975b87e1ff92362c9a4ec51f9f73d8a0c7f983d24da091eb2e21269833b` | khớp |
| `REVIEW_S3B1_EVIDENCE_20261026.json` | `56f1ada8c887ccf98097ca4a9156804737007570cbb79362f955a2a0a9a97cfd` | khớp |
| `IMPLEMENT_S3B1.md` | `4a130d97f0c068a3f65fd7f596bac5f4736ac66044749015f878aff27d7fa5cf` | khớp |
| `S3B1_MANIFEST.sha256` | `a5453eeee5746ade8db2dc03937890229c664d224a42a2d72e45042b7878a3dd` | khớp |
| `S3B1_READY.json` | `95083dc43f5b2e8a0eb83c2fb6efa9fd11d42cbdc218580124142efcdb913c4b` | khớp |
| S3B.1 runner | `3dd3de4990a002b17d5b6525d5b0a98c9c79537a8e0aa21a2652d7fa0af0c55d` | khớp |
| S3B.1 writer | `d6d2f89c64c7f2133ed978304332627373f8fe4d19a23beb0a46d3bb7179d23f` | khớp |
| S3B.1 flow/schema/build | `6188c540…` / `4953dccd…` / `13c6f7bc…` | khớp |
| S3B.1 README / plan / package / lock / provenance / install.log | `28385cab…` / `7489e0ab…` / `62b61f86…` / `58c63770…` / `c0db4abe…` / `6c060952…` | khớp |
| S3B.1 evidence | `c64d0dc87b414dd8c365cdfb9370aaae5b3191a74d1b5586a1254d84a8fcbeb8` | khớp |
| S0 / S0.1 / S2 / S3A / S3B / S3B.1 manifests | `shasum -c` | **9/9, 9/9, 7/7, 11/11, 16/16, 17/17** |

No Git repository. S3B.1, S3B and earlier reviewed artifacts are unchanged; the new slice is an
explicit copy of authored source/flow/config/tests/README/lock/provenance.

## 2. Output files and delta vs S3B.1

| File | SHA-256 | Delta |
|---|---|---|
| `work/history-s3b2-20261026/README.md` | `d86973fdd95e2ea5663dda78b58a4246d6f095e5d5b89108c91ad60009163320` | S3B.2 delta |
| `work/history-s3b2-20261026/PROMOTION_TRIAL_PLAN.md` | `7489e0abde3d8aa348b07d936cd26c0028aa4f40209f5edce33275da2f1dd2b4` | identical |
| `work/history-s3b2-20261026/package.json` | `62b61f86551078648124e503edb74bc5c079fd1238f45d3fb69801db9eb71f62` | identical |
| `work/history-s3b2-20261026/package-lock.json` | `58c637700f2f7917fe4aadf748472c36c5ea7a4dbab39df0a0121b0c3ca85210` | identical |
| `work/history-s3b2-20261026/provenance.json` | `b06d71973d81b28497d3f92975ec89340642fa8b34232f085db10268bcb1d603` | new install log/time |
| `work/history-s3b2-20261026/install.log` | `83a8aa34a773cd7aacd9b57068cd002e85fb979f8b80f634dd818f75eb9e069b` | new bounded npm ci |
| `work/history-s3b2-20261026/nodes/history-writer.cjs` | `d6d2f89c64c7f2133ed978304332627373f8fe4d19a23beb0a46d3bb7179d23f` | identical |
| `work/history-s3b2-20261026/nodes/test-sink.cjs` | `5257701bb9ded27d0bfa92bc31da788a3790cca57efcaefd30be0f7f9663f6a7` | identical |
| `work/history-s3b2-20261026/nodes/sql-router.cjs` | `ee7f18cc0462da836678b326f7603ee840e3223f0387b566a8ce788fb43220b7` | identical |
| `work/history-s3b2-20261026/flow/schema.sql` | `4953dccd33b050c332af00949d20d021c15bba863cfb7676d71bddfc49d4a87c` | identical |
| `work/history-s3b2-20261026/flow/build-flow.mjs` | `13c6f7bcfae6063b3fd2c607cc59f52bc96f6f0afe6065d5a957da7577c1fea4` | identical |
| `work/history-s3b2-20261026/flow/test-flow.json` | `6188c540f499e5607b4bdca307e8191372b51280eebb8bc7241e6276f215f5aa` | identical |
| `work/history-s3b2-20261026/runner/run.mjs` | `472dbf8d7b9665a17b2b2703bea0d39fc69de8b855eb1db4b6b81384b3ee2db2` | **only test asserts + suite label** |
| `work/history-s3b2-20261026/evidence/final-run.json` | `365bc21e5a82fdda2baf981099744fb9bdf7e5601c0c28b7844944aba6e595c7` | new final run |
| `.../evidence/final-run.stdout.txt` | `65f5c0d6d65de9ac06939f5cc72462b31dcf426d9426898605eee1d8822de86b` | new |
| `.../evidence/final-run.stderr.txt` | `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855` | empty |
| `.agent/.../IMPLEMENT_S3B2.md` | manifest contains final hash | new report |

Only `runner/run.mjs` behavior changed (I5 assertions and suite label); no writer/flow/schema/package
change. Old S3B.1 files and manifest 17/17 remain unchanged.

## 3. F1 — waiter already queued during exhaustion

File: `runner/run.mjs:568-640`.

- Under a real independent `BEGIN IMMEDIATE` lock, `i5-exhaust` is started; the test waits until
  `getQueueState().active.requestId === 'i5-exhaust'` (`:572-577`).
- `i5-exhaust-b` is then enqueued (`:579-584`); `getQueueState().queued` contains B before A exhausts.
- The test observes the **second retry event** (`r.type='retry' && attempts===2`) (`:586-588`) and
  asserts B is still queued while A is one attempt from its final attempt (`:590-591`).
- A then fails with `SQLITE_BUSY` after **exactly 3 attempts**, with exactly **2 retry events**, no
  commit, no command row and no cycle row/grams (`:593-613`). B's presence in the queue during the
  retry sequence plus A's front-of-queue ownership is the queue barrier; no random sleep is used.
- Lock released; B proceeds and commits `accepted`. B's first trace step starts at/after A's final
  failure trace `endedAt` (`:615-619`); B has a commit step, accepted command/cycle, NULL grams,
  exactly one command row and one cycle row (`:620-634`).
- B has exactly one final result (`:625-626`), is not duplicated/resent (`:628-634`), and the next
  request `i5-after` still succeeds/persists (`:638-641`). There is no feed action in this slice.
- A has no commit and no rows; B starts only after A settles; therefore no mixed transaction
  ownership and no skipped waiter.

## 4. F2 — settle-once count

After B settles, the test counts `resultLog` entries with `type === 'result'` and
`requestId === 'i5-exhaust'` and asserts exactly **1** (`runner/run.mjs:635-636`), in addition to
the retained two-retry-event assertion (`:601`) and attempts-3/null-row checks.

## 5. Final run and observed numbers

Command: `cd work/history-s3b2-20261026 && node runner/run.mjs --out evidence/final-run.json`
Exit **0** · **2026-10-26T08:29:02.968Z → 08:29:10.904Z** · **10/10 groups / 240/240 assertions**.
- I1 20, I2 24, I3 20, I4 26, **I5 43**, I6 30, I7 12, I8 35, I9 22, I10 8.
- I5 observed: A attempts 3; retry events 2; A final results 1; A commit 0; A command rows 0;
  A cycle rows 0; B commit present; B command rows 1; B cycle rows 1; B grams NULL; B final
  results 1; B trace start ≥ A final failure `endedAt`.
- Node v26.7.0 / Node-RED 5.0.8 / helper 0.3.6 / module 2.0.1 / sqlite3 6.0.1 / SQLite 3.52.0;
  module source `5c2aba0e…`, native `ba14c3b1…`; install log `83a8aa34…`.
- Cleanup: `temp_dirs_left 0`, no DB file in slice, **10/10 loopback ports closed**, user runtime
  not imported.

## 6. Failed attempts / fixes

- The first full run at 08:27 already passed 240/240, but its frozen evidence embedded the
  **copied S3B.1 provenance** (generated 06:50) because `provenance.json` was regenerated after that
  run; the suite label was also still S3B. This was a metadata/evidence consistency defect, not an
  assertion failure. I regenerated provenance before the final run, corrected the suite label to
  S3B.2, and ran the final suite once at 08:29. No assertion was weakened or skipped.
- No F1/F2 assertion failed and no writer/flow/schema fix was needed. No scheduler change.

## 7. Retained limitations (N4 and scope)

- Shutdown dual outcome `SHUTDOWN|STEP_TIMEOUT` retained; writer ROLLBACK may not return after SQL
  nodes close, and DB close is the actual rollback. Module early-`done()` close defect remains;
  tests poll `db.open=false`.
- Retry is exercised only for a real `SQLITE_BUSY`; `SQLITE_LOCKED`/other codes and
  constraint/validation retries are not tested. Queue capacity 2 and 20 ms backoff are test harness
  policies; FIFO is first-attempt admission, retries are priority-at-front for max 3 attempts.
- Test-helper runtime only; no user-runtime import/server/editor/auth/context, MQTT/TLS/tunnel,
  firmware, Wokwi, physical grams or UI. M1/M2 fixtures; default M3/unknown NULL; late-hour policy
  provisional. No production promotion, no `MANUAL_PASS`.

## 8. Manifest / review checklist

- [ ] Input pins §1; old manifests **9/9, 9/9, 7/7, 11/11, 16/16, 17/17**; S3B.1 and prior files
      unchanged.
- [ ] Manifest byte-identical in slice and task path; report/evidence hashes match.
- [ ] Run documented command to a fresh `--out`; expect exit 0, 10/10, 240/240, 10 ports closed,
      cleanup 0.
- [ ] F1: B queued before/through A retry, A exactly 3 attempts/2 retries/1 final/no rows/no commit,
      B starts after A settlement, commits accepted, one final, no duplicate/feed resend.
- [ ] F2: exactly one `result` entry for `i5-exhaust` after B settles.
- [ ] No writer/flow/schema/package change; no user runtime/MQTT/firmware/physical/UI claim.

## 9. Không được suy ra

Isolated S3B.2 test-flow PASS ≠ user-runtime promotion ≠ production safety ≠ MQTT/E2E ≠ firmware ≠
physical grams. F1 is a harness-level waiter/queue assertion, not proof of a production scheduler.
