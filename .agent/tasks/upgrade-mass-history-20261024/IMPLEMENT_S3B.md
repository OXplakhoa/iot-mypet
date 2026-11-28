# IMPLEMENT_S3B — isolated Node-RED runtime integration

**Ngày chạy:** 26/10/2026 10:07 +07 (UTC 03:07) · **Vai trò:** Implement (bên ngoài)
**Phạm vi:** test-flow integration trong `work/history-s3b-20261026/` dùng **Node-RED 5.0.8 thật**,
test-helper 0.3.6, `node-red-node-sqlite` 2.0.1, `sqlite3` 6.0.1, core Catch thật. Không import
user flow/settings/credential/context, không MQTT/firmware/Wokwi/cân thật/UI, không production.
**Kết quả:** `10/10 nhóm, 174/174 assertions, exit 0, blocked=false`. Đây **không** phải user-runtime
import, E2E, hardware hay `MANUAL_PASS`.

## 1. Input pins (before/after)

| Target | SHA-256 | Kết quả |
|---|---|---|
| `REVIEW_S3A.md` | `9de947260fa1858146bafbc3bf70897a12b2a1e05fda029c1a5712727124074e` | khớp |
| `REVIEW_S3A_EVIDENCE_20261026.json` | `bdf465194ea0d60339a1c299bbff7a7ab01470ca562f0f1d16ce9e544ba6f632` | khớp |
| `IMPLEMENT_S3A.md` | `bb0832a732fc0295b9a967e6be9044d9fb692f9d46ae3c13b7c5bfbe415d652f` | khớp |
| `S3A_MANIFEST.sha256` | `cb9c080bf2fee325ea79f003d57d5a4a9b34f1c08c7d8e06ef25f9bb9629b1a3` | khớp |
| `S3A_READY.json` | `e1449b4dc4db50c5742830fd161072e8cfe82bf4799cd8bb141d6af83fbbd5a2` | khớp |
| `nodered/mypet-flow.json` | `e99dea6991a177fc7eec6ebf3a48bf66d815a2be2fe55cbef1bb44b561c6fb23` | khớp |
| `firmware/.../src/main.cpp` | `36c00fff99ce5d68d7b59ee0f848acc4d59f9fc881e6fa0eb0bf0883464a8d07` | khớp |
| S0 manifest | `shasum -c` | **9/9 OK** |
| S0.1 manifest | `shasum -c` | **9/9 OK** |
| S2 manifest | `shasum -c` | **7/7 OK** |
| S3A manifest | `shasum -c` | **11/11 OK** |

No Git repository; file hashes only. No reviewed candidate/report/flow/firmware/W2/V2/S2/S3A file was edited.

## 2. Output files and hashes

| File | SHA-256 |
|---|---|
| `work/history-s3b-20261026/README.md` | `e754122dd83a1a777161a0d2b1265aac0235ca4bb7a63267a3f41d0ffd9ad2d0` |
| `work/history-s3b-20261026/package.json` | `62b61f86551078648124e503edb74bc5c079fd1238f45d3fb69801db9eb71f62` |
| `work/history-s3b-20261026/package-lock.json` | `58c637700f2f7917fe4aadf748472c36c5ea7a4dbab39df0a0121b0c3ca85210` |
| `work/history-s3b-20261026/provenance.json` | `679e5f4685462348009c2e01cfa9f17b8357c585fd2df090f48b0fdfc6a8d32d` |
| `work/history-s3b-20261026/install.log` | `edfbe640aaf948528606dfd81e3d3f3f391ab62be56daaa31fe8f19ed2955ad3` |
| `work/history-s3b-20261026/nodes/history-writer.cjs` | `df887d4a421750a56d46a993466c536bca8cbb5baa9fd698e01809cb89064acf` |
| `work/history-s3b-20261026/nodes/test-sink.cjs` | `5257701bb9ded27d0bfa92bc31da788a3790cca57efcaefd30be0f7f9663f6a7` |
| `work/history-s3b-20261026/nodes/sql-router.cjs` | `ee7f18cc0462da836678b326f7603ee840e3223f0387b566a8ce788fb43220b7` |
| `work/history-s3b-20261026/flow/schema.sql` | `697022aa87a4e60f4d501f7868c706f0c88dced0187629c0f3d151b2c1a6f931` |
| `work/history-s3b-20261026/flow/build-flow.mjs` | `ede105d6d0c51506bbdd85e00b57222072e5d1001470f77b40848e848241984b` |
| `work/history-s3b-20261026/flow/test-flow.json` | `46e7f354631b2bac8ad70e1106ee312bd99c47f2c3584d9b403c8fe87c9a8c43` |
| `work/history-s3b-20261026/runner/run.mjs` | `96d10054d147e4240b3b95992c2e506e6f85de54360a8e36cf1bf7954f5e16ae` |
| `work/history-s3b-20261026/evidence/final-run.json` | `5cd8f718bea419bb35745bc88c571faca9de65113be4ff8d8ce6e8fe378f3860` |
| `work/history-s3b-20261026/evidence/final-run.stdout.txt` | `8001ae8a9f536df6d113ef687a3d275c4f80047fe977a731496a98041fb625d6` |
| `work/history-s3b-20261026/evidence/final-run.stderr.txt` | `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855` (empty) |
| `.agent/.../IMPLEMENT_S3B.md` | manifest contains final hash |

Only the new slice + report/manifest/readiness marker.

## 3. Test-only dependency provenance

One bounded install: `npm install --cache .npm-cache --no-audit --no-fund --loglevel=info`,
exit **0**, ~23 s. No global/OS/container/userDir install.

| Package | Version | Tarball integrity |
|---|---|---|
| `node-red` | **5.0.8** | `sha512-9+wK6Oqwy3AueSYnSPj8N662NSkD0i3At5WQCsCzbIZY+IdU1fUzfnYq6afLn9O5AGrLT0JxR/bN3jTCYxQosQ==` |
| `node-red-node-test-helper` | **0.3.6** | `sha512-zLmHw6CPcrMvH2SNNKZ0shgD2adbp8W0Kwa86l/lSYWyCOgPnbFSK+IBB7qoEY91zytgSM6RNwVcwITihTkBGA==` |
| `node-red-node-sqlite` | **2.0.1** | `sha512-3bGc0mkbRC0FuOF5k2QjtSoWvLQv4KhEEQYHE9Ak8o88HkNwFXIJznuK9iZEcxxLmDfT4eMimXGWUUOMIy28ew==` |
| `sqlite3` | **6.0.1** | `sha512-X0czUUMG2tmSqJpEQa3tCuZSHKIx8PwM53vLZzKp/o6Rpy25fiVfjdbnZ988M8+O3ZWR1ih0K255VumCb3MAnQ==` |

- Installed module source `sqlite.js` SHA-256 `5c2aba0e6c0595ee8bd22fc1546af3ea2726782ecf4abf36073068b202fd4b45`
  (matches Control's release-linked source).
- Native binding `node_modules/sqlite3/build/Release/node_sqlite3.node`, SHA-256
  `ba14c3b1975cb0f70321b38c9fea614ef09b27e996aec58794d4e210d2ee91f2`; loaded.
- Node **v26.7.0**, NAPI **10**, modules **147**, darwin **arm64**; embedded SQLite **3.52.0**.
- `node-red` engines `node >=22.9`; helper `>=14`; module `>=18`; sqlite3 `>=20.17.0`, NAPI `[3,6]`.
- `package-lock.json` lockfileVersion 3; `provenance.json` contains tarballs/integrity, module/driver
  package hashes, native hash and install-log hash. `node_modules/` and `.npm-cache/` are excluded
  from the manifest.

## 4. Runtime-vs-shim proof

- `node-red-node-test-helper` starts the **actual Node-RED 5.0.8 runtime** (`helper._RED`,
  real `RED.init`/runtime) on `127.0.0.1:0`; observed ephemeral ports 62262–62271, all closed after
  each group. No editor/admin endpoints are mounted or used; no port 1880/0.0.0.0.
- Actual module constructors: `SqliteNodeDB`, `SqliteNodeIn`; actual core `CatchNode`; actual
  `sqlite3.Database` instance. Flow nodes have x/y and load as active flow nodes.
- No S3A `red-shim`, no fake Catch, no mocked driver, no dependency source edit.
- A test helper sink and writer `resultLog` are assertion instruments only; they do not prove
  Node-RED server routing, Catch UI, message cloning in a production deployment, or user runtime.

### 4.1 Official APIs used

- `node-red-node-test-helper` API: `init(require.resolve('node-red'))`, `startServer()`,
  `load(moduleFunctions, flow)`, `getNode(id)`, `unload()`, `stopServer()`.
- Node-RED core `catch` node and runtime `node.error`/message routing; Node-RED node close
  lifecycle (`node.on('close', (removed, done))`).
- Installed `node-red-node-sqlite` `sqlite.js`: `sqlitedb`/`sqlite` constructors, prepared
  `db.all(node.sql, msg.params, cb)`, `node.send`, `node.error`; `sqlite3` 6.0.1 driver.
- No broad vendor research; release identities come from the installed lock/tarballs in
  `provenance.json`.

## 5. Architecture and test flow

- `nodes/history-writer.cjs`: single-owner FIFO queue, exact parameter allowlist/type validation,
  `BEGIN IMMEDIATE` → prepared command/cycle writes → read-back → `COMMIT`/`ROLLBACK`; per-step
  1.5 s timeout, queue capacity 2, bounded DB-only retry for `SQLITE_BUSY`/`SQLITE_LOCKED`.
- `nodes/sql-router.cjs`: routes `msg.sqlKey` to 23 actual `sqlite` prepared nodes; each SQL node has
  fixed SQL and returns to the writer.
- `nodes/test-sink.cjs`: assertion sink.
- `flow/test-flow.json`: actual test flow; `flow/build-flow.mjs` generated it; `flow/schema.sql` is
  direct fixture setup via `sqlite3` before runtime (not a production write).
- Core Catch scoped to the SQL nodes; SQL error goes through actual runtime `node.error` → Catch →
  writer with `jobId`/`requestId` correlation. Normal write/query paths use the sqlite nodes'
  `db.all` prepared handler; no direct driver writes are used under test.
- `flow/schema.sql` fixture is created outside the runtime with `sqlite3` (fixture only); direct
  driver access in I5 (lock) and I8 (post-shutdown observation) is labeled instrumentation.

## 6. I1–I10 results

Command: `cd work/history-s3b-20261026 && node runner/run.mjs --out evidence/final-run.json`
Exit **0** · run **2026-10-26T03:09:49.878Z → 03:09:54.565Z** · 10 groups / **174 assertions**.

| Group | Result | Assertions | Actual evidence |
|---|---|---:|---|
| I1 runtime/flow load | PASS | 20/20 | Node-RED 5.0.8, helper 0.3.6, module 2.0.1, sqlite3 6.0.1; actual constructors/Catch; loopback ephemeral port; temp DB/userDir; schema `commands`/`cycles`; empty baseline |
| I2 normal/NULL | PASS | 19/19 | accepted→completed 24.7 g; close/reopen; M3/legacy/interference/unknown/missing access NULL with statuses; no grams |
| I3 validation/read-back | PASS | 20/20 | missing/extra/undefined/NaN rejected pre-SQL; no rows; quote text bound; duplicate conflict; timeout-after-completed conditional UPDATE observed and read back |
| I4 overlap/queue | PASS | 21/21 | A held inside transaction; B/C submitted/queued; D `QUEUE_FULL`; no B/C execution before release; FIFO; A commit before B/C; all rows |
| I5 Catch/rollback/retry | PASS | 16/16 | A failure after command through actual Catch; rollback; B commits independently; real `SQLITE_BUSY` lock retry (attempts≥2) succeeds; constraint/validation not retried |
| I6 lifecycle | PASS | 19/19 | duplicate/conflict; timeout NULL/unknown; late completion same row; resolve no event/grams; pending fallback |
| I7 clone/context | PASS | 12/12 | two concurrent ids; input objects unchanged; retained telemetry LAST-KNOWN with no history rows |
| I8 shutdown/reload | PASS | 17/17 | A held after uncommitted command; B queued; shutdown yields STEP_TIMEOUT for A, SHUTDOWN for B/C/during; DB close rolls A back to accepted; no B/during rows; DB closed; reload and next request persist |
| I9 queries | PASS | 22/22 | day/hour/range half-open; day23/24/25 boundaries; timeout excluded; late approx; M3 all-NULL SUM null; UNKNOWN separate and resolve |
| I10 failure branch | PASS | 8/8 | history error observable; no false completion/grams; next valid request succeeds; no resend |

## 7. Failed attempts and corrections

1. **Flow nodes without `x`/`y`:** Node-RED 5 classified all nodes as config nodes; core Catch then hit
   “Circular config node dependency detected: catch”. Fixed by adding x/y to flow nodes (standard flow
   layout), not by removing Catch.
2. **Core function node not registered by the helper:** the first router design used a `function`
   node, which the helper did not preload. Replaced with a small registered `mypet-sql-router` custom
   node; actual flow routing remains.
3. **Plan insertion after COMMIT:** terminal plan steps were appended after the placeholder commit,
   so `complete-command` was missed and read-back conflicted. Fixed with a plan cursor that inserts
   before commit; trace now begin → read → complete-command → complete-cycle → read → commit.
4. **`timeout-cycle` received an extra `$at`:** `SQLITE_RANGE`; fixed the SQL parameter allowlist and
   `timeout-cycle`/`resolve-cycle` params to `$id` only.
5. **Hold flag set before release:** `testHold` incremented and continued immediately; fixed to emit
   `held` and wait for an explicit `release`.
6. **Shutdown check ordering:** an early “server stopped” wait ran before stopping the server; moved
   to after `session.stop()`. Shutdown rollback via writer timed out because SQL nodes closed first;
   DB close rolled back the uncommitted command. Reported as limitation, not patched dependency.
7. **I9 1 g fixture below the 2 g no-food floor:** expected 1 g but policy correctly returned NULL;
   changed the boundary fixture to 3 g (test expectation correction, not a code relaxation).
8. **Test index bug** in the SQLITE_BUSY case (resultLog index used against sink records); fixed.
9. **Async `check` callback** in I3 (would always pass) replaced with pre-fetched schema query.

No assertion was skipped or weakened to obtain 10/10; the final run is after the last code edit.

## 8. S3A-F1…F4 closure

- **F1 missing-binding-to-NULL:** writer validates exact `msg.params` and SQL-step keys/types before
  dispatch; missing/undefined/extra/nonfinite rejected in I3; explicit `null` is allowed only where
  nullable; legacy absent mass is `not_reported` NULL in I2. Read-back after UPDATE.
- **F2 close waits for actual DB close:** I8 polls `db.open=false`; the module's early `done()` is
  recorded as a defect. Runtime shutdown limitation is reported: writer-issued ROLLBACK may not be
  processed after SQL nodes close; DB close is the actual rollback.
- **F3 sequential barrier was not overlapping dispatch:** I4 uses an explicit held transaction,
  submits B/C/D while A is open, proves queue/overflow and no interleaving, then releases. Queue is
  a harness policy, not a module feature.
- **F4 RETURNING not a pattern:** no RETURNING in the writer; conditional UPDATE + SELECT read-back
  is used; `[]` is never treated as proof of one row.

## 9. Concurrency / rollback / shutdown evidence

- **I4:** A is held after `BEGIN`; B/C queued; D `QUEUE_FULL`; B starts after A commit, C after B
  commit; A trace has one begin/commit; A/B/C rows correct; D absent.
- **I5:** A fails after `complete-command` through actual Catch; rollback leaves command/cycle
  accepted and no grams; B commits after A rollback; `SQLITE_BUSY` lock retry succeeds with ≥2
  attempts; constraint/validation no retry.
- **I8:** A held after `complete-command` (uncommitted write); B queued; shutdown rejects B/C/during,
  A returns `STEP_TIMEOUT`, DB close rolls A back to accepted; direct DB reads show no B/during rows;
  reload retains accepted A and next valid request commits. All 10 ephemeral ports closed, temp roots
  cleaned.

## 10. Limits / not tested

- Test-helper runtime, not a Node-RED server/editor/Catch UI, message-cloning/context layer or user
  runtime. No user flow/settings/credentials/context imported.
- Shutdown ordering prevents writer ROLLBACK from completing; DB close is the rollback path. This is
  a runtime limitation, observed and reported.
- Retry only tested with a real `SQLITE_BUSY` lock; other SQLite codes are not retried. No feed
  command action exists in this history slice.
- M1/M2 are fixtures only; default M3/unknown access remains NULL. Thresholds remain experimental.
- I9 query results are SQLite projections; late-hour display policy is provisional, not user-chosen.
- No MQTT/TLS/tunnel/Wokwi/firmware/grams/UI/manual acceptance. The sink is an assertion instrument.

## 11. Smallest future integration recommendation

Use the same shape in a separate, explicitly approved integration slice: one writer owns
`BEGIN IMMEDIATE` → prepared writes → read-back → `COMMIT`/`ROLLBACK`, exact param allowlists,
queue capacity/overflow, and actual core Catch correlation. Do not use batch for user values or
atomic work; do not rely on UPDATE `[]` as row evidence; do not trust the module close callback. The
queue adds latency and a single-writer bottleneck, but it is the observed way to prevent transaction
interleaving on the shared connection. Verify user-runtime settings/auth/Catch behavior and actual
flow import separately; this probe is not production promotion.

## 12. Review checklist

- [ ] Input pins §1 and S0/S0.1/S2/S3A manifests **9/9, 9/9, 7/7, 11/11**; no product/W2/V2 edits.
- [ ] Slice hashes §2 and manifest; `evidence/final-run.json` is frozen; `--out` refuses overwrite.
- [ ] Run `cd work/history-s3b-20261026 && node runner/run.mjs --out /tmp/s3b-review.json`; exit 0;
      10/10 groups, 174/174 assertions; cleanup 0; all ports closed.
- [ ] Confirm actual Node-RED/helper/module/sqlite3/native, x/y flow loading, core Catch,
      `db.all` prepared paths, no S3A shim.
- [ ] Confirm I4 true overlap/queue, I5 Catch/rollback/busy retry, I8 shutdown/DB close/reload,
      I3 validation/read-back, I9 NULL/boundary queries.
- [ ] No user-runtime/MQTT/firmware/physical/UI claim; no `MANUAL_PASS`.

## 13. Không được suy ra

Isolated test-flow integration PASS ≠ user-runtime import PASS ≠ production safety ≠ MQTT/E2E ≠
firmware correctness ≠ physical grams. The helper sink and `resultLog` are observation instruments;
the shutdown STEP_TIMEOUT is a real limitation, not hidden success.
