# S3B — isolated Node-RED runtime integration (history writer)

**Status:** isolated **test-flow** integration using a real Node-RED 5.0.8 runtime, the installed
`node-red-node-sqlite` 2.0.1 nodes and core Catch. **Not** the user runtime/flow, **not** MQTT,
firmware, Wokwi, physical grams or UI. No production or reviewed candidate is modified.

## Pinned test-only dependencies

| Package | Version | Notes |
|---|---|---|
| `node-red` | 5.0.8 | Node >=22.9; actual runtime |
| `node-red-node-test-helper` | 0.3.6 | starts the actual runtime on 127.0.0.1:0 |
| `node-red-node-sqlite` | 2.0.1 | actual registered `sqlitedb`/`sqlite` nodes |
| `sqlite3` | 6.0.1 | direct pin; native binding loads; embedded SQLite 3.52.0 |

Install was one bounded attempt with a task-owned `.npm-cache`: exit 0, ~23 s, no global/OS/container
changes. `package-lock.json` records resolved tarballs/integrity. `provenance.json` records exact
versions, tarballs/integrity, module source SHA-256, native binding SHA-256, lock/package/install-log
hashes. `node_modules/` and `.npm-cache/` are excluded from the candidate manifest.

## Run

```bash
cd work/history-s3b-20261026
node runner/run.mjs --out /tmp/s3b-review.json    # new/unique path; refuses overwrite
node runner/run.mjs                               # stdout only
```

The suite has a 180 s watchdog and per-SQL-step 1.5 s deadline. Exit `0` only if all 10 groups and
all assertions pass, and cleanup is complete. `--out` refuses an existing file unless `--force` is
passed, so the frozen `evidence/final-run.json` is never overwritten by a normal rerun.

## Architecture (test flow only)

```
external fixture -> writer (single-owner queue, validation, transaction state)
                      | output 0                         | output 1
                      v                                  v
                  sql router (custom)                 assertion sink
                      | 23 SQL keys
                      v
        real sqlite nodes (prepared, fixed SQL) <----+
                      | normal result / node.error
                      v
        writer input <---- core Catch (scope = SQL nodes)
```

- `nodes/history-writer.cjs` owns `BEGIN IMMEDIATE` → prepared command/cycle writes → read-back →
  `COMMIT`/`ROLLBACK`. All SQL is executed by the real `sqlite` nodes' `db.all` handler; the writer
  never opens SQLite directly.
- `nodes/sql-router.cjs` maps `msg.sqlKey` to one of 23 fixed-SQL sqlite nodes.
- `nodes/test-sink.cjs` is an assertion sink only.
- `flow/test-flow.json` is the actual test flow; `flow/build-flow.mjs` generated it; `flow/schema.sql`
  is the fixture schema created before runtime start (direct fixture setup, not a production write).
- Core Catch is the actual Node-RED catch node, scoped to the SQL nodes; the writer sends no
  successful result to the sink for a failed transaction.

## Queue / lifecycle policy

- One active job; FIFO queue, capacity 2; overflow returns `QUEUE_FULL`.
- Per-job `requestId` and runtime `jobId`; values are validated against exact param-key/type
  allowlists before SQL. `null` is allowed only for nullable fields; `undefined`/NaN/Infinity and
  extra keys are rejected pre-dispatch.
- Errors are classified `SQLITE_*`; only `SQLITE_BUSY`/`SQLITE_LOCKED` retries, after rollback, up to
  3 total attempts with bounded test-configured backoff. Constraint/validation and all history jobs
  never resend a feed command (this slice has no feed-command action).
- Read-back after conditional UPDATE; `[]` is never treated as "one row changed".
- Test-only hooks: `testHold` (`after-begin`, `after-command`) and `failAfter` (`after-command`) are
  enabled only by the flow config `allowTestHooks:true`; they are not production behavior.

## I1–I10 results (final run)

| Group | Result | Assertions | Key evidence |
|---|---|---:|---|
| I1 runtime/flow | PASS | 20/20 | Node-RED 5.0.8, helper 0.3.6, module 2.0.1, sqlite3 6.0.1; actual `SqliteNodeDB`/`SqliteNodeIn`/`CatchNode`; loopback ephemeral port; temp DB/schema |
| I2 lifecycle/NULL | PASS | 19/19 | accepted→completed 24.7 g; close/reopen; M3/legacy/interference/unknown/missing access NULL, no false grams |
| I3 parameter/read-back | PASS | 20/20 | missing/extra/undefined/NaN rejected before SQL; quote data; conditional nonmatch read-back; timeout-after-completed conflict |
| I4 overlap/queue | PASS | 21/21 | A held inside transaction; B/C queued; D overflow; no B/C SQL before release; FIFO; A commit before B/C |
| I5 Catch/rollback/retry | PASS | 16/16 | failAfter command error through core Catch; rollback; B commits independently; real SQLITE_BUSY lock retry succeeds; constraint not retried |
| I6 lifecycle | PASS | 19/19 | duplicate/conflict; timeout NULL; late ACK; resolved-UNKNOWN; pending fallback |
| I7 clone/context | PASS | 12/12 | two concurrent ids, input objects unchanged; retained telemetry LAST-KNOWN, no history rows |
| I8 shutdown/reload | PASS | 17/17 | shutdown with uncommitted command; DB close rolls back to accepted; queued B rejected; DB closed; reload and next valid request |
| I9 queries | PASS | 22/22 | hour/day/range, half-open boundaries, UNKNOWN separate, late approximate, all-NULL SUM null |
| I10 failure branch | PASS | 8/8 | history error visible, no false success/grams, next valid request recovers |

## Limitations (important)

- The **test-helper** starts the real runtime but is not a Node-RED server/editor/Catch UI, message
  cloning layer or user-runtime deployment. No user flow/settings/credentials are used.
- Module close calls `done()` before the underlying DB close. The suite polls `db.open=false` and
  never trusts the callback alone.
- On runtime shutdown, the writer's `ROLLBACK` message may not be processed because the SQL nodes
  close first; the underlying DB close rolls back. I8 records `STEP_TIMEOUT` and verifies the row
  state directly.
- `SQLITE_BUSY` retry is exercised with an independent lock; other retry codes/paths are not.
- M1/M2 are fixtures only; default M3/unknown access stays NULL. Thresholds remain experimental.
- No MQTT/TLS/tunnel/Wokwi/firmware/grams/UI test. The sink is an assertion instrument.

## Cleanup

Each group creates a unique `os.tmpdir()/mypet-s3b-*` root, temp userDir, DB, and flow storage.
`session.stop()` unloads flows, waits for `db.open=false`, stops the helper server, verifies the
address is null, and removes only its own root. The final evidence records
`temp_dirs_left: 0`, no DB files in the slice, and all 10 loopback ports closed.
