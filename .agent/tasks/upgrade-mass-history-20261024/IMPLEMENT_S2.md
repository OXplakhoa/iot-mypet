# IMPLEMENT_S2 — Isolated SQLite history tests

**Ngày:** 25/10/2026 · **Vai trò:** Implement (bên ngoài)
**Phạm vi:** một slice phần mềm cô lập trong `work/history-s2-20261025/`. Không sửa production/
flow/firmware/W2/V2, không cài package, không dịch vụ/MQTT/Node-RED/Docker/tunnel/LAN/Telegram,
không mua, không commit/push.

**Kết luận phạm vi:** `ISOLATED SQLITE SUITE PASS — 10/10 groups, 182/182 assertions, exit 0`.
Đây **không** phải Node-RED integration PASS, firmware PASS, E2E, hardware hay `MANUAL_PASS`.

## 1. Input pins (before/after)

| Target | SHA-256 | Kết quả |
|---|---|---|
| `REVIEW_S0_1.md` | `7078f30aeaefaa2a5e7beed803549c2d7c1141b014777571e6edbefc53e8c82f` | khớp |
| `IMPLEMENT_S0_1.md` | `e86af6f76c61c0e2504f19896b177baa33b8e2d81fc158898a5f9365121907b1` | khớp |
| `S0_1_MANIFEST.sha256` | `893519fc929fdea875bf66c8c55d02b51e60e3a2d725a66c776708a00a5b8737` | khớp |
| `MEASUREMENT_AND_HISTORY_PLAN.md` | `d19144fe809c105e6a59e37e6d15b46b0fa0bfc8756b5cc405256d3c5705665c` | khớp |
| `nodered/mypet-flow.json` | `e99dea6991a177fc7eec6ebf3a48bf66d815a2be2fe55cbef1bb44b561c6fb23` | khớp |
| `firmware/.../src/main.cpp` | `36c00fff99ce5d68d7b59ee0f848acc4d59f9fc881e6fa0eb0bf0883464a8d07` | khớp |
| S0 manifest | `shasum -c` | **9/9 OK** |
| S0.1 manifest | `shasum -c` | **9/9 OK** |

Không có Git repository; dùng hash file. Không có output S2 nào tồn tại trước lượt này.

## 2. Output files và hash

| File | SHA-256 |
|---|---|
| `work/history-s2-20261025/README.md` | `6afa1bb2ddf467c006556b08909720ec7f8872f3e4d5f09737390d30b28c5b99` |
| `work/history-s2-20261025/schema.sql` | `e87e03385ddc24d3f06c4598f63734f8e4c399dd60f55ae0aa32cb4481848102` |
| `work/history-s2-20261025/queries.sql` | `d8e86c3ce7698313388c338c0b515142cfe81ee9c69b7d9f50297819eea04c5f` |
| `work/history-s2-20261025/adapter.mjs` | `6513b7c92917a47c89e421575bb40ae17b54d2ffc3accba6e04ecddbdded7895` |
| `work/history-s2-20261025/tests/run.mjs` | `17cf765f0f99b2adc3fdc60c82e8bf69bee69d74b35c9b26953af0ac9fc54f04` |
| `work/history-s2-20261025/results.json` | `1f437463b0faa38cfcb7448be2a8e3ed9570477e9929556e2a9b9c3c634a76f0` |
| `.agent/tasks/.../IMPLEMENT_S2.md` | (file này; manifest chứa hash cuối) |

Chỉ 6 file mới trong slice + report/manifest/readiness marker. Không file cũ nào bị sửa.

## 3. Kết quả T1–T10

Command: `cd work/history-s2-20261025 && node tests/run.mjs`
Exit: **0** · Node **v26.7.0** · SQLite **3.53.4** · temp dirs left: **0**.

| Group | Assertions | Kết quả | Bằng chứng chính |
|---|---:|---|---|
| T1 durable accepted/completed | 23/23 | PASS | 1 command + 1 cycle sau close/reopen; `accepted_time_source='receipt'`; accepted/terminal/event time; `dispensed_g=24.7`; range 1/1/0, grams 24.7 |
| T2 lifecycle and duplicates | 27/27 | PASS | completed + 3 duplicate → 1 row, grams unchanged; duplicate accepted keeps time; rejected-after-completed ignored; firmware duplicate-rejected keeps accepted then completed; resolved-UNKNOWN → late completed/rejected; pending→terminal fallback with `fallback_terminal` |
| T3 timeout, UNKNOWN, late ACK | 23/23 | PASS | timeout `event_at_utc=NULL`, `unknown_outcome`, `server_sweep`, no grams; late completed same row `completed_after_timeout` + late provenance; pending-never-accepted timeout only in commands; resolve no cycle/time/grams; one command, no resend |
| T4 mass policy and NULL | 25/25 | PASS | interference NULL; M3 NULL + raw retained + `unverified_access`; 1.2 g < floor 2.0 → `no_food_suspected`; legacy `not_reported`; NaN/Infinity/string invalid; unknown access unverified; >200 invalid; all-NULL SUM is NULL; completed 7/measured 0/missing 7/unverified 2 |
| T5 VN half-open boundaries | 23/23 | PASS | 16:59:59.999Z vs 17:00:00.000Z split days; end exactly 17:00Z excluded; hour 00 has 17:00Z row; timeout and late ACK excluded from hour; late included in day + `approx_time=1`; N3 timeout created day 1 / ended day 2 counted day 2; resolve stays UNKNOWN |
| T6 DB failure, rollback, no resend | 22/22 | PASS | read-only terminal write fails; ACK observed once; exactly 3 retry attempts; command/cycle not advanced, no grams, one command; injected fault after command writes rolls back accept (pending remains / missing row absent) and terminal (both stay accepted); non-DB TypeError not retried; no resend |
| T7 retained telemetry | 9/9 | PASS | `fresh=false`, `lastKnown=true`, `deviceEvidence=false`; no command/cycle/event rows; live presentation is fresh but still no DB write |
| T8 schema init idempotent | 5/5 | PASS | init twice: one `schema_version` row = 1, existing command retained; reopen + re-init retains |
| T9 event dedup | 9/9 | PASS | same boot/seq/event once; different boot same seq separate; missing bootId display-only, may repeat, no cycles/commands/statistics |
| T10 bowl presence | 16/16 | PASS | 50 g bowl present; 0 g absent; legacy `empty-100` wrongly true at 0/50; new `max(empty-100, empty/2)` false; display 0 for present empty bowl, null for absent; no_bowl cycle NULL mass + separate label, not 0 g |

## 4. Failures found and corrections (not forced passes)

First run: **8/10 groups, 169/176 assertions**.

1. **T2 — 6 failures:** `onTerminal` treated `resolved_unknown` as a terminal conflict, so a late
   completed/rejected after operator resolve was ignored. The reviewed flow (`fn-ack`) explicitly
   permits `resolved_unknown` → `completed_after_timeout`/`rejected_after_timeout`.
   Correction: conflict set excludes `resolved_unknown`; late path still targets the same row.
   Added assertions cover both late completed and late rejected.
2. **T6 — 1 failure:** the test expected zero `commands` after an injected accept fault, but the
   pending command row was created before the transaction and should correctly remain `pending`.
   Correction: assert pending + zero cycle, and add a separate missing-command case proving the
   accepted insert itself rolls back (no command, no cycle).
3. Added DB-only retry filtering (`TypeError` not retried) and a test; totals rose to 182.

No assertion was relaxed. The final suite passes the intended behavior.

## 5. Plan-to-adapter deltas (executed; reviewed docs unchanged)

| # | Delta | Why | Evidence |
|---|---|---|---|
| D1 | `unknown_status_counts` filters `timeout`/`resolved_unknown` | Plan's SQL grouped every command status; stated intent was UNKNOWN visibility separate from cycles | T3/T5 |
| D2 | Added `range_stats` query | Plan had hour/day + count definitions, no whole-range total | T1/T4/T9 |
| D3 | `isBowlPresent` lower bound `max(empty-100, empty/2)` | S01-N1: `empty-100` treats absent 0 g as present for a 50 g bowl | T10 |
| D4 | Net > 200 g → `invalid_mass_input` NULL | Plan required ≤200 g but named no violation status | T4 (`250 g`) |
| D5 | `resolved_unknown` can receive late ACK | Matches `fn-ack`; it is terminal for pruning but not final for late ACK | T2 |
| D6 | Retry only SQLite/readonly errors, max 3, injectable sleep | Plan says DB-only retries; tests avoid 15 s waits | T6 |
| D7 | Timeout sweep applied per selected id | Same semantics as batch C3, returns affected ids atomically | T3/T5 |

`schema.sql` is the reviewed schema; no column/constraint change was needed. `queries.sql` uses the
reviewed hour/day SQL with the alias `terminal_rows` and the D1 filter.

## 6. S01-N1/N2/N3 disposition

- **S01-N1:** fixed in the isolated predicate and tested with a 50 g bowl. The legacy predicate
  returns true for a 0 g (absent) reading; the new predicate returns false. This is software logic
  only; physical bowl presence and threshold accuracy remain unvalidated.
- **S01-N2:** timeout rows assert `event_at_utc IS NULL`, `event_time_quality='unknown_outcome'`,
  `event_time_source='server_sweep'`; `terminal_at_utc` keeps the sweep lifecycle time. T3/T5.
- **S01-N3:** a command created day 1 and timed out day 2 is counted in day 2 via
  `COALESCE(ended_at_utc, created_at_utc)`; not day 1. T5. No claim that this is dispense time.

## 7. Persistence, query and rollback evidence

- Real file-backed SQLite (`node:sqlite` `DatabaseSync`), WAL, `busy_timeout=2000`.
- T1 closes and reopens the same file; reads commands/cycles after reopen.
- T8 re-runs `schema.sql` on an existing DB; one version row, data retained.
- T5 runs the reviewed hour/day/UNKNOWN SQL through the adapter (not a JS filter).
- T6 opens the same file read-only after a normal accept; writes fail; retries are bounded; the ACK
  sink is observed before writes. A fault injected between command and cycle writes causes a real
  `BEGIN IMMEDIATE` rollback; both tables are read back to prove atomicity.
- Cleanup: harness removes only its own DB/WAL/SHM and temp dir; `results.json` reports 0 left.

## 8. What was actually run vs not run

**Run:** `node --check` on adapter/tests; one final `node tests/run.mjs` (plus earlier failing runs
used to find the two defects); SQLite reads/writes; `shasum` pins/manifests; CSV parse; link/fence
checks; no install.

**Not run:** Node-RED runtime, `node-red-node-sqlite` module, flow import, MQTT/TLS/tunnel, Wokwi,
firmware, Docker, scheduler, HTTP server, physical scale/grams, UI. The ACK callback is a harness
sink only.

## 9. Remaining decisions / research

**Người dùng:** M1/M2/M3 (mặc định M3 → no valid grams); UI A/B/C + Q1–Q5; late-ACK hourly display
(default in tests: excluded from hour, included in day with `approx_time`); purchase/geometry;
whether to accept the experimental 2.0 g floor and bowl bounds after M11/M6.

**Control:** PlatformIO build-flag mechanism (Wokwi L1); `node-red-node-sqlite` 2.0.1 transaction/
binding/failure semantics; seller quotes/VAT/ship/servo/cell datasheet; FlowFuse migration estimate.

**Later:** Node-RED integration slice (not started), firmware `FEEDING`/delayed `completed`/
`netDeltaG`/bowl fields, MQTT E2E, physical calibration.

## 10. Review checklist

- [ ] Six slice files + report match `S2_MANIFEST.sha256`; `results.json` matches final run.
- [ ] `REVIEW_S0_1`, `IMPLEMENT_S0_1`, S0.1 manifest, plan, flow, main.cpp match pins §1.
- [ ] S0 and S0.1 manifests remain **9/9**; no production/W2/V2 change.
- [ ] Run `cd work/history-s2-20261025 && node tests/run.mjs`; exit 0; 10/10 groups, 182/182,
      cleanup 0.
- [ ] T1 durable; T2 duplicates/conflicts/resolved-late/pending-terminal; T3 timeout NULL + late;
      T4 mass NULL semantics; T5 boundaries + N3; T6 real failure/rollback/retry; T7 presentation;
      T8 idempotent; T9 event dedup; T10 bowl predicate.
- [ ] No 0 g fabrication; no timeout completion; no late ACK in hour; M3 default NULL.
- [ ] No claim of Node-RED/firmware/MQTT/hardware/grams; no `MANUAL_PASS`.

## 11. Không được suy ra

Isolated suite PASS ≠ Node-RED integration PASS ≠ MQTT/Wokwi E2E ≠ firmware correctness ≠ physical
grams. M1/M2 are fixtures, not a chosen weighing arrangement. The 2.0 g floor, 300 g upper bound and
bowl predicate are experimental software thresholds.
