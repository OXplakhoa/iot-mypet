# IMPLEMENT_S3B1 — isolated S3B delta repairs (N1–N3)

**Ngày chạy:** 26/10/2026 13:50 +07 (UTC 06:50) · **Vai trò:** Implement (bên ngoài)
**Phạm vi:** bản sao cô lập `work/history-s3b1-20261026/`, sửa N1–N3 trong test-flow, giữ actual
Node-RED 5.0.8/helper 0.3.6/sqlite-node 2.0.1/sqlite3 6.0.1. Không user runtime/flow, MQTT,
firmware, Wokwi, cân thật, UI hay production.
**Kết quả:** `10/10 nhóm, 224/224 assertions, exit 0, blocked=false`.
Đây **không** phải user-runtime promotion, E2E hay `MANUAL_PASS`.

## 1. Input pins (before/after)

| Target | SHA-256 | Kết quả |
|---|---|---|
| `REVIEW_S3B.md` | `5b23d39926f823d8d2b62a3777bc214485c3c52a5292265f5b3b10b04a6b4ccc` | khớp |
| `REVIEW_S3B_EVIDENCE_20261026.json` | `ecdc2e364539760ff64955ba81bfffab56300b7493e43c7eeea402c2739cfdeb` | khớp |
| `IMPLEMENT_S3B.md` | `a06f08f1d1eda5ef19f520ba1460c940fb021a9ab8c076c6f06c8a58d07653f7` | khớp |
| `S3B_MANIFEST.sha256` | `7381e6f2751900f64994f49cb9279c8022e11ef5350f3a33b247f87f4ae01c3e` | khớp |
| `S3B_READY.json` | `16a67ecda0c7e91b89edbc751ab839858a9e4cddafc84a32ab9aa16c6dbe2e0f` | khớp |
| `nodered/mypet-flow.json` | `e99dea6991a177fc7eec6ebf3a48bf66d815a2be2fe55cbef1bb44b561c6fb23` | khớp |
| `firmware/.../src/main.cpp` | `36c00fff99ce5d68d7b59ee0f848acc4d59f9fc881e6fa0eb0bf0883464a8d07` | khớp |
| S0 / S0.1 / S2 / S3A / S3B manifests | `shasum -c` | **9/9, 9/9, 7/7, 11/11, 16/16** |

No Git repository. Reviewed S3B and all earlier artifacts are unchanged; the new slice is a copy.

## 2. Output files and hashes

| File | SHA-256 |
|---|---|
| `work/history-s3b1-20261026/README.md` | `28385cabd5fa54203f64e3ad5290bea74b151b518e66faeea454b9a8bccb74c9` |
| `work/history-s3b1-20261026/PROMOTION_TRIAL_PLAN.md` | `7489e0abde3d8aa348b07d936cd26c0028aa4f40209f5edce33275da2f1dd2b4` |
| `work/history-s3b1-20261026/package.json` | `62b61f86551078648124e503edb74bc5c079fd1238f45d3fb69801db9eb71f62` |
| `work/history-s3b1-20261026/package-lock.json` | `58c637700f2f7917fe4aadf748472c36c5ea7a4dbab39df0a0121b0c3ca85210` |
| `work/history-s3b1-20261026/provenance.json` | `c0db4abe39907a760b7f049b90cf09706a86ae67560f67674670aa13c92fdb55` |
| `work/history-s3b1-20261026/install.log` | `6c06095283083f7a4dd05a0d47bf616a621243518f586d0d3d4c599953740441` |
| `work/history-s3b1-20261026/nodes/history-writer.cjs` | `d6d2f89c64c7f2133ed978304332627373f8fe4d19a23beb0a46d3bb7179d23f` |
| `work/history-s3b1-20261026/nodes/test-sink.cjs` | `5257701bb9ded27d0bfa92bc31da788a3790cca57efcaefd30be0f7f9663f6a7` |
| `work/history-s3b1-20261026/nodes/sql-router.cjs` | `ee7f18cc0462da836678b326f7603ee840e3223f0387b566a8ce788fb43220b7` |
| `work/history-s3b1-20261026/flow/schema.sql` | `4953dccd33b050c332af00949d20d021c15bba863cfb7676d71bddfc49d4a87c` |
| `work/history-s3b1-20261026/flow/build-flow.mjs` | `13c6f7bcfae6063b3fd2c607cc59f52bc96f6f0afe6065d5a957da7577c1fea4` |
| `work/history-s3b1-20261026/flow/test-flow.json` | `6188c540f499e5607b4bdca307e8191372b51280eebb8bc7241e6276f215f5aa` |
| `work/history-s3b1-20261026/runner/run.mjs` | `3dd3de4990a002b17d5b6525d5b0a98c9c79537a8e0aa21a2652d7fa0af0c55d` |
| `work/history-s3b1-20261026/evidence/final-run.json` | `c64d0dc87b414dd8c365cdfb9370aaae5b3191a74d1b5586a1254d84a8fcbeb8` |
| `work/history-s3b1-20261026/evidence/final-run.stdout.txt` | `a0d6dee9fa2ccebbd4759dc9507091b5c2db726efdc5b644172aea9f02c170c8` |
| `work/history-s3b1-20261026/evidence/final-run.stderr.txt` | `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855` (empty) |
| `.agent/.../IMPLEMENT_S3B1.md` | manifest contains final hash |

Delta from S3B changed only: README, provenance, install.log, writer, schema, build-flow, test-flow,
runner, final evidence, new promotion plan/report. `package.json`, lock, router, sink are byte-identical
to S3B. Old S3B files and manifest 16/16 remain unchanged.

## 3. N1 — complete accepted time (schema + code + tests)

- Fixture `flow/schema.sql:13`: `cycles.accepted_at_utc INTEGER NOT NULL`; commands accepted time
  remains nullable (pending before acceptance). This is a deliberate fixture difference from the
  larger reviewed schema: only the tables/columns used by this test flow are present; the accepted
  time and `accepted_time_source` are now both represented.
- SQL: `insert-cycle` writes `$accepted` (`flow/build-flow.mjs:25`); `fallback-cycle` writes
  `$accepted` with `fallback_terminal` (`:34`); `accept-command` preserves the first accepted time
  with `COALESCE` (`:22`); `complete-command` fills a missing accepted time with the terminal receipt
  and never overwrites an existing one (`:28`). Projections expose unambiguous
  `command_accepted_at_utc` / `cycle_accepted_at_utc` (`:12-13`, `:79-80`, `:86-87`).
- Writer: exact bind allowlists include `$accepted` for insert-cycle/complete-command/fallback-cycle
  (`nodes/history-writer.cjs:203-213`); int type check (`:248`); plan params (`:481-497`, `:533`,
  `:581-584`); read-back equal-time checks for accepted/terminal/timeout/resolve (`:446-448`,
  `:521-523`, `:553-554`, `:568-569`).
- Actual tests read both columns:
  - I2 normal 24.7 g: both accepted `T0-1000`; after close/reopen both remain
    (`runner/run.mjs:332` and reopen checks nearby).
  - I4 B/C fallback: command/cycle accepted equal the terminal event `T0+1000` / `T0+2000`, source
    `fallback_terminal` (I4 assertions).
  - I6 duplicate accepted at `T0+5000`: both times stay `T0`; late timeout/resolve preserve
    `T0+H` / `T0+2H`; pending→terminal fallback uses `T0+3H+1000` on both and
    `accepted_time_source='fallback_terminal'` (`runner/run.mjs:607`, I6 checks).
- No earlier time is invented: fallback uses the terminal receipt; normal accepted uses the receipt.

## 4. N2 — committed data across shutdown/reload

I8 now seeds `i8-done` completed with **9 g**, accepted `T0`, event `T0+1000`, quality
`receipt_exact`, before the in-flight request. It holds `i8-a` after `complete-command` (uncommitted
write), queues `i8-b`, sends `i8-during`, then unloads.

Observed:
- `.db` direct reads after unload: `i8-done` exactly one row, completed, 9 g, both accepted times
  `T0`, event `T0+1000`; `i8-a` rolled back to accepted/cycle accepted/no grams; B/during absent;
  total commands/cycles 2 (committed `i8-done` + accepted `i8-a`).
- Reload same DB: committed row retained with the same values, accepted A retained, next request
  accepts/completes and persists 2 g; counts still 2.
- `SHUTDOWN|STEP_TIMEOUT` remain legitimate failure alternatives; A received `STEP_TIMEOUT` because
  SQL nodes closed before the writer ROLLBACK returned, and DB close performed the rollback. The
  limitation is retained, not normalized.
- Server stopped and address null; DB observed closed by polling `db.open`, not by callback or fixed
  sleep.

## 5. N3 — retry priority and exhaustion

- `nodes/history-writer.cjs:273,342-346,656`: retry is placed at the **front** and a `retryPending`
  guard holds `pump` for the bounded backoff. First-attempt admission remains FIFO; a
  `SQLITE_BUSY`/`LOCKED` job may overtake queued jobs for at most the configured 3 attempts.
- I5 with a real independent `BEGIN IMMEDIATE` lock: A retries (`SQLITE_BUSY`); B is submitted while
  A is retrying and is queued; after lock release A's retry commits before B starts; one final A
  result (settle-once), B succeeds. Then a second real lock exhausts `i5-exhaust`: 2 retry events,
  final `SQLITE_BUSY` at attempts 3, no row, no false commit; lock released; next `i5-after`
  accepted request succeeds. No feed command exists/retries in this history slice.
- Note: SQLite's actual busy wait makes each attempt ~1 s, so the exhausted wait is 6 s; suite
  remains under the 180 s cap. No random sleeps; lock and observable retry events are barriers.

## 6. N4 and original limitations maintained

- **N4:** shutdown dual outcome `SHUTDOWN|STEP_TIMEOUT` retained; both are failures; row invariants
  unconditional. Writer ROLLBACK may time out because SQL nodes close first; DB close is the actual
  rollback. Module early-`done()` close defect not patched; polls `db.open=false`.
- Other S3B limitations retained: test-helper not user server/editor/Catch UI; no MQTT/firmware/
  physical/UI; late-hour provisional; M1/M2 fixtures; default M3 NULL; no production promotion.
- **Timestamp discrepancy:** REVIEW_S3B §1 prose cites `02:20:06–02:20:09Z` (stale, same as S3A
  round); Control note says the Review evidence JSON records `03:42:12.301–03:42:16.954Z`; the S3B
  candidate's frozen evidence (pinned) records `03:09:49.878–03:09:54.565Z`. These are different
  runs; prose timestamps are not authoritative. S3B.1 uses its own evidence timestamps below.

## 7. Failed attempts / fixes in S3B.1

1. N1 first `build-flow.mjs` replacement produced malformed `'''+key+'''` SQL fragments and duplicate
   `request`/`all` entries; `node --check` failed with `SyntaxError: Unexpected string`. Replaced that
   block with valid `request`/`all` SQL entries; `node --check` passed and the flow regenerated with
   23 SQL nodes.
2. Duplicate accepted at a later time could overwrite the canonical command accepted time; fixed with
   `COALESCE` in `accept-command` and insert-ignore in `insert-cycle`; tests assert the first time.
3. N2 initial count expectation was 0 after shutdown; with a committed request it is 2 (committed +
   accepted in-flight). Updated assertions to actual persisted state.
4. N3 first retry test let B start during A's backoff because `active` was null; fixed with the
   `retryPending` pump guard. The exhausted wait then timed out at 3 s because real SQLite busy waits
   are ~1 s per attempt; extended that wait to 6 s; no code/runtime downgrade.

No assertion was skipped or weakened to obtain 10/10; final run is after the last code edit.
## 8. Final run and evidence

Command: `cd work/history-s3b1-20261026 && node runner/run.mjs --out evidence/final-run.json`
Exit **0** · **2026-10-26T06:50:46.683Z → 06:50:54.609Z** · 10 groups / **224 assertions**.
- Groups: I1 20, I2 24, I3 20, I4 26, I5 27, I6 30, I7 12, I8 35, I9 22, I10 8.
- Cleanup: `temp_dirs_left 0`, no DB in slice, 10 loopback ephemeral ports all closed.
- Evidence includes request traces (accepted times, retry/held/shutdown), actual Catch/SQLite error
  paths, row assertions, port audit, cleanup.

## 9. Limits / not tested

- Test-helper runtime only; no user runtime/flow/settings/auth/credential/context import.
- No MQTT/TLS/tunnel, firmware, Wokwi, physical grams, UI or manual acceptance.
- Retry only `SQLITE_BUSY` tested; `SQLITE_LOCKED`/other codes not. Constraint/validation never retry.
- Shutdown ordering limitation and module close defect remain; observed, not patched.
- M1/M2 fixtures; default M3/unknown NULL; thresholds and late-hour policy remain human/provisional.
- Fixture schema is deliberately smaller than the full reviewed schema; accepted time is now
  represented in both tables.

## 10. Next / promotion plan

`PROMOTION_TRIAL_PLAN.md` is planning only: separate trial userDir/flow, pinned dependencies,
settings/auth/Catch checks, backup/rollback, user decisions. It was not executed and no user runtime
was accessed. Independent delta Review should first verify N1–N3 and the new counts.

## 11. Review checklist

- [ ] Input pins §1; S0/S0.1/S2/S3A/S3B manifests **9/9, 9/9, 7/7, 11/11, 16/16**; old S3B files
      unchanged; product/W2/V2 unchanged.
- [ ] 17 manifest entries; report/evidence hashes; `--out` overwrite guard.
- [ ] Run `cd work/history-s3b1-20261026 && node runner/run.mjs --out /tmp/s3b1-review.json`;
      exit 0; 10/10 groups, 224/224; cleanup 0; 10 ports closed.
- [ ] N1: both accepted-time columns actual, normal/duplicate/late/resolve/pending/reopen; no invented
      earlier time.
- [ ] N2: committed 9 g row exactly once after shutdown/reload; in-flight rolled back; B/during absent;
      DB/port closed.
- [ ] N3: retry front priority with B queued, attempts≥2 success, exhausted 3 attempts/no row, next
      request succeeds; no feed resend.
- [ ] N4 dual outcome retained; no false success, no hidden handles.
- [ ] No user-runtime/MQTT/firmware/physical/UI claim; no `MANUAL_PASS`.

## 12. Không được suy ra

Isolated S3B.1 test-flow PASS ≠ user-runtime promotion ≠ production safety ≠ MQTT/E2E ≠ firmware ≠
physical grams. The committed-shutdown and retry evidence are test-flow scope only.
