# S2 — isolated SQLite history tests (MyPet)

**Status:** isolated software test slice. **Not** Node-RED integration, **not** firmware, **not**
MQTT/Wokwi, **not** physical grams. No production file, flow, firmware, DB, service or account is
touched.

## What this is

A minimal executable model of the reviewed persistence plan
(`docs/purchase-20261024/revised-s0-1/MEASUREMENT_AND_HISTORY_PLAN.md` §4.3, §5, §6, §8):
command/cycle/event persistence, mass policy, Vietnam hour/day/range queries, and bounded failure
handling. It uses **real file-backed SQLite** through Node's built-in `node:sqlite` (Node v26.7.0,
SQLite 3.53.4) — no npm packages, no fake SQL interpreter.

The ACK callback is a harness sink only. It proves harness behavior, not Node-RED/MQTT ACK handling.

## Run

```bash
cd work/history-s2-20261025
node tests/run.mjs
```

Exit `0` only if all 10 groups and every assertion pass; otherwise exit `1`. A watchdog aborts at
110 s. Results are written to `results.json` (versions, command, groups, assertion totals, cleanup).
An external deadline (e.g. `timeout 120`) is also appropriate.

No install is required. If `node:sqlite` is unavailable, the import fails; the suite does not fall
back to another database.

## Files

| File | Role |
|---|---|
| `schema.sql` | Schema v1 (cycles, commands, events, schema_version) |
| `queries.sql` | Hour/day/range/UNKNOWN queries, loaded by name |
| `adapter.mjs` | Lifecycle, mass policy, bowl predicate, retry, query adapter |
| `tests/run.mjs` | T1–T10 real-SQLite tests |
| `results.json` | Final run output (generated; included in the candidate manifest) |

## Database and cleanup

Every test creates a unique directory under the OS temp dir (`mypet-s2-*`) and a DB file there.
The harness closes its own handles and removes only its own `*.sqlite`, `*.sqlite-wal`,
`*.sqlite-shm`, then the directory. `results.json` records `cleanup.temp_dirs_left: 0`. No workspace
DB, no broad `/tmp` cleanup, no process kill.

## Plan-to-adapter deltas (executed, documented)

1. **`unknown_status_counts` filters** to `timeout`/`resolved_unknown`. The reviewed SQL grouped all
   command statuses; the stated intent was UNKNOWN visibility separate from cycles. The filter makes
   the query match that intent.
2. **`range_stats` query added** for a whole-range total (completed/measured/missing/unverified/
   approx/grams). The plan had hour/day queries and count definitions, not a range total.
3. **Bowl predicate S01-N1:** `isBowlPresent` uses
   `lower = max(emptyBowlMassG - 100, emptyBowlMassG / 2)` instead of `empty - 100`. A 50 g bowl
   would otherwise treat a 0 g (absent) reading as present. This is software logic only; physical
   thresholds remain unvalidated.
4. **Over-range net > 200 g** becomes `invalid_mass_input` with NULL mass. The plan required
   `≤ 200 g` but did not name a status for violation.
5. **`resolved_unknown` is not a terminal conflict** for a late ACK; it can transition to
   `completed_after_timeout`/`rejected_after_timeout`, matching `fn-ack`.
6. **DB retry only retries SQLite/readonly errors**, not input TypeErrors; max 3 attempts, injectable
   sleep (tests use no-op to avoid 15 s waits).
7. Commands timeout sweep is applied per selected request id; semantics match the batch statement.

## Mass and access policy

- Firmware is modeled as reporting `netDeltaG` + quality, never `dispensedG`.
- M1 (`supervised`) and M2 (`access_controlled`) are **test fixtures only**. They are not a chosen
  physical arrangement and do not prove the cat was excluded.
- M3 (`unattended`), missing or unknown access mode → `dispensed_g = NULL`, `unverified_access`.
- Interference, no bowl, uncalibrated, unstable, sensor fault → NULL.
- Below the **experimental** 2.0 g floor → `no_food_suspected`, NULL (not 0 g).
- `SUM(dispensed_g)` over all-NULL is NULL; counts are reported separately.

## Test groups

T1 durability after close/reopen; T2 duplicates/conflicts/resolved-UNKNOWN/pending-terminal;
T3 timeout NULL and late ACK; T4 mass/access/NULL policy; T5 Vietnam half-open boundaries and
UNKNOWN day window; T6 real readonly failure, rollback, retry, no resend; T7 retained telemetry
presentation; T8 idempotent schema; T9 boot/sequence event dedup; T10 bowl presence and no-bowl NULL.

## Limits

- Node-RED module transaction/binding and ACK handling are **not tested**.
- Firmware behavior (`FEEDING` hold, delayed `completed`, `netDeltaG`, bowl fields) is **not tested**.
- MQTT/TLS/tunnel/Wokwi E2E and physical grams are **not tested**.
- Thresholds (2.0 g, 300 g max food, bowl lower bound) are experimental.
- The SQL is executed by `node:sqlite`; the Node-RED `node-red-node-sqlite` version may differ.
