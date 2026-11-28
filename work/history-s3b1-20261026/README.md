# S3B.1 — isolated Node-RED history integration (delta repairs)

**Status:** isolated test-flow candidate, repaired from reviewed S3B. **Not** user runtime/flow,
MQTT, firmware, Wokwi, physical grams or UI. No production/reviewed S3B artifact is modified.

## Delta repairs (N1–N3)

- **N1 accepted time:** fixture `cycles` now has `accepted_at_utc INTEGER NOT NULL`; `insert-cycle`
  and `fallback-cycle` write it; `read-state`/`request`/`all` expose
  `command_accepted_at_utc` and `cycle_accepted_at_utc`. Normal accepted stores receipt time;
  fallback terminal without accepted stores the terminal receipt plus `fallback_terminal`; duplicate
  accepted at a later time preserves the first accepted time (`COALESCE` in `accept-command`, insert
  ignore on cycle).
- **N2 committed shutdown:** I8 first commits a completed request with 9 g, accepted at `T0`,
  event at `T0+1000`, then holds a distinct request after an uncommitted command update. After
  unload/reload the committed row is retained exactly once with both accepted times and grams; the
  in-flight command is back to `accepted`; queued/during requests are absent; next request commits.
- **N3 retry priority:** retries are placed at the **front** immediately and the pump is held for the
  bounded backoff, so a `SQLITE_BUSY`/`LOCKED` job can overtake first-attempt queued jobs for at most
  3 attempts. I5 queues B while A retries, proves A retry commits before B, then exhausts a third job
  under a real lock (3 attempts, 2 retry events), proves no row, and proves the next request succeeds.
  FIFO applies to **first-attempt admission**, not to retries. No feed command exists in this slice.

The original S3B N4 dual-outcome limitation remains: shutdown may produce `SHUTDOWN` or
`STEP_TIMEOUT`; both are failure codes and row invariants are checked unconditionally. The writer's
ROLLBACK may not return after SQL nodes close; DB close is the actual rollback mechanism. The module
early-`done()` close defect remains, and the suite polls `db.open=false` instead of trusting it.

## Pinned test dependencies (unchanged)

`node-red` 5.0.8 · `node-red-node-test-helper` 0.3.6 · `node-red-node-sqlite` 2.0.1 ·
`sqlite3` 6.0.1 (SQLite 3.52.0) · Node v26.7.0 / arm64 / NAPI 10. Installed with one bounded
`npm ci --cache .npm-cache` in this slice (exit 0). Exact tarballs/integrity, module source hash
`5c2aba0e…`, native binding hash `ba14c3b1…`, lockfile/package/install-log hashes are in
`provenance.json`. `node_modules/` and `.npm-cache/` are excluded from the manifest.

## Run

```bash
cd work/history-s3b1-20261026
node runner/run.mjs --out /tmp/s3b1-review.json   # new/unique path; refuses overwrite
node runner/run.mjs                              # stdout only
```

180 s watchdog, 1.5 s per SQL step, `--out` refuses an existing file unless `--force`. Frozen final
evidence: `evidence/final-run.json`.

## Architecture

Actual Node-RED test runtime + helper; actual `sqlitedb`/`sqlite` constructors and core Catch. The
custom writer owns one transaction at a time; the router maps 23 fixed prepared SQL keys; all data
writes/queries go through the sqlite nodes (`db.all`) in the normal path. The schema is created as a
fixture before runtime via the installed `sqlite3` driver; direct driver access is otherwise limited
to the I5 lock and post-shutdown I8 observation, both labeled instrumentation. The helper sink and
writer `resultLog` are assertion instruments.

## I1–I10 (final run)

| Group | Assertions | Result | Delta |
|---|---:|---|---|
| I1 runtime/flow | 20/20 | PASS | unchanged |
| I2 normal/NULL | 24/24 | PASS | N1 accepted times normal + reopen |
| I3 validation/read-back | 20/20 | PASS | unchanged |
| I4 overlap/queue | 26/26 | PASS | N1 fallback accepted times |
| I5 Catch/rollback/retry | 27/27 | PASS | N3 queue-during-retry + exhausted path |
| I6 lifecycle | 30/30 | PASS | N1 duplicate/late/resolve/pending accepted times |
| I7 clone/context | 12/12 | PASS | unchanged |
| I8 shutdown/reload | 35/35 | PASS | N2 committed row retained; N1 aliases |
| I9 queries | 22/22 | PASS | unchanged |
| I10 failure branch | 8/8 | PASS | unchanged |

## Limits

No user-runtime import/server/editor/auth, MQTT/TLS/tunnel, firmware, Wokwi, physical grams or UI.
Test-helper runtime is not a production deployment. Late-hour policy is provisional. M1/M2 are
fixtures; default M3/unknown access stays NULL. Shutdown ordering and the module close defect remain
as reported. Retry is tested only for a real `SQLITE_BUSY`; constraint/validation never retries.

## Cleanup

Each group uses a unique `os.tmpdir()/mypet-s3b-*` root, temp userDir/DB/flows; `stop()` unloads,
polls `db.open=false`, stops the loopback ephemeral server, verifies address null, removes its own
root. Final evidence records `temp_dirs_left: 0`, no DB in the slice, all ports closed.
