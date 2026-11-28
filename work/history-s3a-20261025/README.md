# S3A — actual `node-red-node-sqlite` 2.0.1 isolated compatibility probe

**Status:** module-level probe in an isolated harness. **Not** a Node-RED server, Catch-node,
message-cloning/context or user-runtime integration. No firmware, MQTT, Wokwi, physical grams, UI or
production flow is tested. No service, listener, container or user DB is used.

## Install provenance (bounded, slice-local)

- Node **v26.7.0** (darwin arm64, NAPI 10, modules 147), npm **11.19.0**.
- `node-red-node-sqlite` **2.0.1** from
  `https://registry.npmjs.org/node-red-node-sqlite/-/node-red-node-sqlite-2.0.1.tgz`,
  integrity `sha512-3bGc0mkbRC0FuOF5k2QjtSoWvLQv4KhEEQYHE9Ak8o88HkNwFXIJznuK9iZEcxxLmDfT4eMimXGWUUOMIy28ew==`.
  Installed `sqlite.js` SHA-256 `5c2aba0e…fd4b45` (matches the Control research release-linked source).
- `sqlite3` resolved **6.0.1** from `https://registry.npmjs.org/sqlite3/-/sqlite3-6.0.1.tgz`,
  integrity `sha512-X0czUUMG2tmSqJpEQa3tCuZSHKIx8PwM53vLZzKp/o6Rpy25fiVfjdbnZ988M8+O3ZWR1ih0K255VumCb3MAnQ==`.
  Native binding `node_modules/sqlite3/build/Release/node_sqlite3.node`
  SHA-256 `ba14c3b1…d2ee91f2`; loaded successfully. Embedded SQLite **3.52.0** (S2 used built-in
  SQLite 3.53.4; versions are not interchangeable assumptions).
- Install command: `npm install --cache .npm-cache --no-audit --no-fund --loglevel=info`
  (exit 0, ~3.9 s). `package-lock.json` is included; `node_modules` and `.npm-cache` are excluded
  from the candidate manifest. `install.log` is the captured install output.
- `provenance.json` records exact tarballs/integrity, engine declarations, NAPI, native hash,
  `package.json`/lock hashes and source hash.

## Run

```bash
cd work/history-s3a-20261025
npm test                          # runs, prints a summary and JSON to stdout
npm test -- --out evidence/final-run.json   # final frozen evidence
npm test -- --out /tmp/my-run.json --force  # independent copy/review run
```

`--out` refuses to overwrite an existing file unless `--force` is passed. No output is written
unless `--out` is supplied. The suite has a 110 s watchdog and per-operation 5 s deadlines; exit `0`
only if every group/assertion passes and cleanup is complete.

## Harness

`probe/red-shim.mjs` provides registration (`registerType`/`getNode`), EventEmitter lifecycle,
`RED.settings.sqliteReconnectTime`, `createNode`, `node.send/error/status`, and input invocation.
It is deliberately **not** a Node-RED server. The probe imports the installed module's actual
`sqlite.js`, instantiates its registered `sqlitedb`/`sqlite` constructors, and uses the module's
`db.all`/`db.exec` paths against real file-backed SQLite via the installed `sqlite3` 6.0.1 driver.
No dependency source is modified and no other driver is substituted.

DBs are unique paths under `os.tmpdir()/mypet-s3a-*`; the harness closes its own connections and
removes only its own `probe.sqlite`, `-wal`, `-shm`, `-journal` files and directory. `results` record
`cleanup.temp_dirs_left` and slice DB leftovers.

## Probe groups (actual observations)

| Group | Result | Key observed behavior |
|---|---|---|
| P1 provenance/load/open/close | PASS | module source hash matches; native binding loads; `SELECT sqlite_version()` = 3.52.0; constructors run; DB closes (`db.open=false`); no reconnect tick. **Limitation:** module `close` calls `done()` immediately; the DB close is async and not awaited by the source. |
| P2 prepared binding | PASS | `$`-named params bind; NULL stays null, 0 stays real; bound apostrophes are data; conditional UPDATE matches/non-matches proven by SELECT; `RETURNING` returns a row; a bad SQL error has no success send and keeps `requestId`. **Limitation:** missing `$grams` did **not** error — SQLite bound NULL and inserted; an extra key produced `SQLITE_RANGE`. |
| P3 SQL interface limits | PASS | Prepared `db.all` executes only the **first** statement (1 row) and returns only the first result set; batch ignores `msg.params` (`$v` stored NULL); batch partial failure persists earlier rows and skips later; batch SELECT sends `[]`; prepared UPDATE sends `[]`. |
| P4 batch transaction | PASS | `BEGIN IMMEDIATE` + failure: same connection sees prior A, independent connection sees only seed, later B absent, COMMIT/ROLLBACK skipped; explicit ROLLBACK clears A. **Limitation:** no automatic rollback. |
| P5 explicit transaction sequence | PASS | BEGIN → prepared command/cycle writes → COMMIT persists both; injected SQL failure → explicit ROLLBACK leaves neither; durable reopen has only committed rows. Queue is harness orchestration only. |
| P6 shared connection | PASS | A `BEGIN`; B message writes during it; B participates in A rollback/commit; independent connection sees only committed data; nested `BEGIN` errors. Queue only serializes whole transactions. |
| P7 failure paths | PASS | `SQLITE_READONLY` (errno 8) and `SQLITE_CONSTRAINT` (errno 19) errors have no success send; read-only error keeps `requestId`; RWC reopen recovers; missing params silently bind NULL and insert; malformed `msg.params` errors but that setup error has no `msg` identity. Driver codes `SQLITE_*`, not S2's `ERR_SQLITE_ERROR`. |
| P8 fixture bridge | PASS | Representative accepted→completed 24.7 g, timeout `event_at_utc=NULL`, late completion same row, duplicate conditional UPDATE leaves grams, M3 NULL + raw delta, all-NULL SUM = NULL, VN day boundary. This is **not** the full 182-assertion S2 suite. |

## Observed module limitations (not patched)

1. Close handler calls `done()` before the asynchronous `db.close`; candidate reports the defect and
   waits for `db.open=false` instead of editing package source.
2. Prepared mode allows only one statement per call; trailing statements are silently ignored.
3. Batch mode (`db.exec`) never receives `msg.params`; placeholders become NULL.
4. Batch is not atomic: a failing statement leaves prior statements pending; no automatic rollback.
5. One `sqlitedb` config owns one `Database`; messages from different nodes can participate in the
   same open transaction. There is no transaction ownership or per-message isolation.
6. Nested `BEGIN` errors (`SQLITE_ERROR: cannot start a transaction within a transaction`).
7. Missing prepared bindings are NULL, not an error; extra binding keys produce `SQLITE_RANGE`.
8. Driver errors use `SQLITE_*` codes; S2's built-in `node:sqlite` error naming/retry assumptions do
   not transfer.

## Non-goals / limits

No Node-RED server routing, Catch node, message clone/context, flow import, MQTT/tunnel/LAN,
Firmware, Wokwi, calibration or physical grams. The harness ACK/error capture is not an MQTT or
production ACK. UI/framework, M1/M2/M3 and physical thresholds remain unselected.

## Recommendation (not implemented)

For a future integration, keep transactions explicit and single-owner: `BEGIN IMMEDIATE` → prepared
bound writes → `COMMIT`/`ROLLBACK`, serialized by one writer, with read-back verification (because
prepared UPDATE returns `[]`). Do not use batch for parameterized values or atomic multi-statement
work; do not infer rollback from an error. Verify the Node-RED runtime's transaction and failure
semantics separately; this probe is module-level evidence only.
