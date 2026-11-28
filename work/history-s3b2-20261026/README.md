# S3B.2 — isolated test-assert closure for S3B.1 residuals

**Status:** isolated test-flow candidate, test-only delta from S3B.1. **Not** user runtime/flow,
MQTT, firmware, Wokwi, physical grams or UI. No production/reviewed artifact is modified.

## Scope

Only `runner/run.mjs` changed. `nodes/history-writer.cjs`, `flow/schema.sql`,
`flow/build-flow.mjs`, `flow/test-flow.json`, `package.json` and `package-lock.json` are byte-identical
to S3B.1. The S3B.1 I1–I10 behavior and expected values are preserved; F1/F2 add assertions.

### F1 — waiter already queued during exhaustion

I5's exhaustion path now holds a real independent `BEGIN IMMEDIATE` lock, starts
`i5-exhaust`, waits until it is active, then queues `i5-exhaust-b` **before** exhaustion. It observes
the second retry event (A is one attempt from the final attempt) and asserts B is still queued.
After A fails on attempt 3:

- B proceeds and commits `accepted`.
- B's trace starts at/after A's final failure settlement timestamp.
- B has one command row and one cycle row, both accepted, no grams, and exactly one final result.
- A has no commit, no command row, no cycle row and no grams.
- The exhausted job has exactly one final result after B settles.
- The next request still succeeds; there is no feed command in this slice.

### F2 — settle-once count

The exhausted job's `resultLog` entries of `type === 'result'` are counted directly and asserted
exactly **1**, in addition to the existing two-retry-event, attempts-3, no-row checks.

## Pinned test dependencies (unchanged)

`node-red` 5.0.8 · `node-red-node-test-helper` 0.3.6 · `node-red-node-sqlite` 2.0.1 ·
`sqlite3` 6.0.1 (SQLite 3.52.0) · Node v26.7.0 / arm64 / NAPI 10. Installed with one bounded
`npm ci --cache .npm-cache` in this slice (exit 0). Exact tarballs/integrity, module source hash
`5c2aba0e…`, native binding hash `ba14c3b1…`, lockfile/package/provenance/install-log hashes are in
`provenance.json`. `node_modules/` and `.npm-cache/` are excluded from the manifest.

## Run

```bash
cd work/history-s3b2-20261026
node runner/run.mjs --out evidence/final-run.json
```

Frozen final evidence: `evidence/final-run.json` (+ stdout/stderr). Final run: exit **0**,
**10/10 groups**, **240/240 assertions**; exact timestamps, versions, port audit and cleanup are in
the frozen evidence.

## I1–I10

| Group | Assertions | Result | Delta |
|---|---:|---|---|
| I1 runtime/flow | 20/20 | PASS | unchanged |
| I2 normal/NULL | 24/24 | PASS | unchanged |
| I3 validation/read-back | 20/20 | PASS | unchanged |
| I4 overlap/queue | 26/26 | PASS | unchanged |
| I5 Catch/rollback/retry | 43/43 | PASS | F1 waiter-during-exhaustion + F2 settle-once |
| I6 lifecycle | 30/30 | PASS | unchanged |
| I7 clone/context | 12/12 | PASS | unchanged |
| I8 shutdown/reload | 35/35 | PASS | unchanged |
| I9 queries | 22/22 | PASS | unchanged |
| I10 failure branch | 8/8 | PASS | unchanged |

## Retained limits

No user-runtime import/server/editor/auth, MQTT/TLS/tunnel, firmware, Wokwi, physical grams or UI.
Test-helper runtime is not a production deployment. Retry is exercised only for a real
`SQLITE_BUSY`; constraint/validation never retries. Shutdown dual outcome `SHUTDOWN|STEP_TIMEOUT`
and the module early-`done()` close defect remain as documented in S3B/S3B.1; DB close is the actual
rollback mechanism when the writer ROLLBACK cannot return. M1/M2 are fixtures; default M3/unknown
stays NULL. Late-hour policy is provisional.

## Cleanup

Each group uses a unique `os.tmpdir()/mypet-s3b-*` root, temp userDir/DB/flows; `stop()` unloads,
polls `db.open=false`, stops the loopback ephemeral server, verifies address null, removes its own
root. Final evidence records `temp_dirs_left: 0`, no DB in the slice, all 10 ports closed.
