# IMPLEMENT_S3A — actual `node-red-node-sqlite` 2.0.1 isolated probe

**Ngày chạy:** 26/10/2026 09:11 +07 (UTC 02:11) · **Vai trò:** Implement (bên ngoài)
**Phạm vi:** module-level probe trong `work/history-s3a-20261025/`. Không Node-RED server/Catch/
message-cloning/user-runtime, không firmware/MQTT/Wokwi/cân thật/UI, không dịch vụ hay production.
**Kết quả:** `8/8 probe groups, 98/98 assertions, exit 0, blocked=false`. Đây **không** phải
Node-RED integration, E2E, hardware hay `MANUAL_PASS`.

## 1. Input pins (before/after)

| Target | SHA-256 | Kết quả |
|---|---|---|
| `REVIEW_S2.md` | `f58c1ea53264cc10934469fc895e15e305b099058252975b3f95f2217c85d539` | khớp |
| `IMPLEMENT_S2.md` | `0bc2d34a1555449cb07405c7bcc97f1bf56e5dadaa6be254afb4c4cd61e733c1` | khớp |
| `S2_MANIFEST.sha256` | `e2783af075586278ed4ee7ae739642905b20e8de622dbb5b0cb2d7e3c9095fe5` | khớp |
| `S2_READY.json` | `8ca358a07b366294b21d7ab846d67838f37dd4004958a419c8e6b74343680a8d` | khớp |
| `nodered/mypet-flow.json` | `e99dea6991a177fc7eec6ebf3a48bf66d815a2be2fe55cbef1bb44b561c6fb23` | khớp |
| `firmware/.../src/main.cpp` | `36c00fff99ce5d68d7b59ee0f848acc4d59f9fc881e6fa0eb0bf0883464a8d07` | khớp |
| S0 manifest | `shasum -c` | **9/9 OK** |
| S0.1 manifest | `shasum -c` | **9/9 OK** |
| S2 manifest | `shasum -c` | **7/7 OK**, không rerun S2 in place |

No Git repository; file hashes only. No pre-existing S3A output was overwritten.

## 2. Output files and hashes

| File | SHA-256 |
|---|---|
| `work/history-s3a-20261025/README.md` | `8fd61dd445949687220e5836f094818132fc9f30d21754eac0c45e5ded2460c9` |
| `work/history-s3a-20261025/package.json` | `8a1acd8ef0a41e4f0db11fecd95fcde94114a1886803b3c92dd5e7ad9faa6092` |
| `work/history-s3a-20261025/package-lock.json` | `df623ecd0b678d7d737372cb19f43ef49a79ef7d1b6012ae86368f5407d97d31` |
| `work/history-s3a-20261025/provenance.json` | `ad7356fa539087e25710078a0bdf5c974570cee6f5c4001a270868d94b8226f4` |
| `work/history-s3a-20261025/install.log` | `29c9bc1d03aa5dc1ed89aeda616b1a0385935c264f6cc7d2c2cce60c9fd785fb` |
| `work/history-s3a-20261025/probe/red-shim.mjs` | `ccf2c150e459d92de95633251ac84e16dd387bc8427e1e74dec979ca122937ea` |
| `work/history-s3a-20261025/probe/run.mjs` | `02cf40da4c995ffb12054cc4fa34627a3004f7dba862dfea5b385249c633675d` |
| `work/history-s3a-20261025/evidence/final-run.json` | `f03063e63735382be17d86734abbe888be69afa0ca39df0b4cc4992dd9973c59` |
| `work/history-s3a-20261025/evidence/final-run.stdout.txt` | `d88f3f0315de8fc9418f2046c8a8be13b2072cda3ac9524d3abdd71ef84c8db1` |
| `work/history-s3a-20261025/evidence/final-run.stderr.txt` | `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855` (empty) |
| `.agent/tasks/.../IMPLEMENT_S3A.md` | manifest contains final hash |

Only the new slice + report/manifest/readiness marker; no production, reviewed docs, S2, flow,
firmware, Week2/V2 edits.

## 3. Dependency provenance / native load

- Install one bounded attempt: `npm install --cache .npm-cache --no-audit --no-fund --loglevel=info`,
  exit **0**, ~3.9 s. No retry, no global install, no OS toolchain change.
- `node-red-node-sqlite@2.0.1`:
  tarball `https://registry.npmjs.org/node-red-node-sqlite/-/node-red-node-sqlite-2.0.1.tgz`,
  integrity `sha512-3bGc0mkbRC0FuOF5k2QjtSoWvLQv4KhEEQYHE9Ak8o88HkNwFXIJznuK9iZEcxxLmDfT4eMimXGWUUOMIy28ew==`,
  engines `node >=18`, Node-RED `>=3.0.0`; installed `sqlite.js` SHA-256
  `5c2aba0e6c0595ee8bd22fc1546af3ea2726782ecf4abf36073068b202fd4b45` (matches Control's
  release-linked source, not a moving master).
- `sqlite3@6.0.1`:
  tarball `https://registry.npmjs.org/sqlite3/-/sqlite3-6.0.1.tgz`,
  integrity `sha512-X0czUUMG2tmSqJpEQa3tCuZSHKIx8PwM53vLZzKp/o6Rpy25fiVfjdbnZ988M8+O3ZWR1ih0K255VumCb3MAnQ==`,
  engines `node >=20.17.0`, NAPI targets `[3,6]`.
- Native binding `node_modules/sqlite3/build/Release/node_sqlite3.node`,
  SHA-256 `ba14c3b1975cb0f70321b38c9fea614ef09b27e996aec58794d4e210d2ee91f2`; loaded under
  Node **v26.7.0**, darwin **arm64**, NAPI **10**, modules **147**. Embedded SQLite **3.52.0**
  (different from S2's built-in 3.53.4; no substitution).
- `package-lock.json` lockfileVersion 3 records resolved URLs/integrity. `provenance.json` records
  module/driver package hashes, native hash, install command/cache and `install.log` hash.
  `node_modules/` and `.npm-cache/` are excluded from the manifest.

## 4. Actual handler paths exercised

- `require('node-red-node-sqlite/sqlite.js')(RED)` via a minimal shim; registered
  `sqlitedb` and `sqlite` constructors are the installed module's own.
- `sqlitedb` ctor → `doConnect()` → `sqlite3.Database`; `open`/`error` events used for readiness;
  `close` event exercised.
- `sqlite` ctor → `RED.nodes.getNode(mydb)` → `input` listener → `db.all(node.sql, msg.params, cb)`
  for prepared mode; `db.exec(msg.topic, cb)` for batch mode; success `node.send(msg)`, SQL error
  `node.error(err,msg)`.
- No dependency source edits, no monkeypatch, no fake driver. The shim is **not** a Node-RED server,
  Catch node, message-cloning layer or user-runtime integration.

## 5. P1–P8 results

Run: `cd work/history-s3a-20261025 && npm test -- --out evidence/final-run.json`
Exit **0** · run finished **2026-10-26T02:11:47.070Z** · 8 groups / **98 assertions**.

| Group | Result | Assertions | Observation / inference |
|---|---|---:|---|
| P1 provenance/open/close | PASS | 17/17 | Source/driver hashes match; native loads; temp RWC DB opens; `SELECT sqlite_version()` = 3.52.0; constructors are `SqliteNodeDB`/`SqliteNodeIn`; `db.open=false` after close; no reconnect tick. **Defect:** close handler calls `done()` immediately (0 ms) before async close; source not patched. |
| P2 prepared binding | PASS | 21/21 | `$`-named params work; NULL round-trips null (typeof null, IS NULL=1), 0 stays real; bound apostrophes remain data; conditional UPDATE match/non-match proven by SELECT; `RETURNING` returned one row; bad SQL has no success send and keeps `requestId`. **Limits:** missing `$grams` bound NULL and inserted; extra key → `SQLITE_RANGE`. |
| P3 SQL limits | PASS | 10/10 | Prepared multi-statement executed only the **first** statement (1 row); multi SELECT returned only `[{"a":1}]`; batch ignores `msg.params` (`$v`→NULL); batch partial failure persisted A, skipped B; batch SELECT sends `[]`; prepared UPDATE sends `[]`. |
| P4 batch transaction | PASS | 9/9 | `BEGIN IMMEDIATE`; A visible on same connection, absent on independent connection; B skipped; COMMIT/ROLLBACK after failure skipped; explicit ROLLBACK clears A. No automatic rollback. |
| P5 explicit transaction | PASS | 6/6 | BEGIN → prepared command/cycle writes → COMMIT persists both; injected failure → explicit ROLLBACK leaves neither; durable reopen has only committed row. Queue is harness orchestration, not module ownership. |
| P6 shared connection | PASS | 8/8 | A BEGIN; B write during it succeeds and participates in A rollback/commit; independent connection sees only committed data; nested BEGIN `SQLITE_ERROR: cannot start a transaction within a transaction`; queue only serializes whole transactions. |
| P7 failure paths | PASS | 13/13 | `SQLITE_READONLY` (errno 8), `SQLITE_CONSTRAINT` (errno 19): no success send; read-only/constraint errors keep request identity; RWC reopen recovers; missing params bind NULL and insert; malformed params error has no `msg` identity. Driver codes `SQLITE_*`, not S2 `ERR_SQLITE_ERROR`. |
| P8 fixture bridge | PASS | 14/14 | Accepted→completed 24.7 g; timeout event NULL/unknown; late completion same row; duplicate conditional UPDATE leaves grams; M3 NULL + raw 10; all-NULL SUM NULL; VN boundary 23rd 10 g / 24th 20 g. Representative bridge, not the 182-assertion S2 migration. |

Limitations are stored in `evidence/final-run.json`; none is labeled as module support.

## 6. Failed attempts / blockers

- Install: **no blocker**; one attempt, exit 0, prebuilt native binding loaded. No version swap.
- Probe development (harness corrections, not module failures): an SQL alias `isnull` syntax error;
  an incorrect expectation that missing bindings would error; a test spread bug; a boundary query
  that included non-boundary fixture rows; a group-status bug that marked failures as pass. All were
  corrected before the final run; no assertion was relaxed to hide a module behavior.
- Module **lifecycle defect**: close `done()` is called before the async close. Reported; source not
  patched; harness waits for `db.open=false`.

## 7. Concurrency / rollback evidence

- P4: `BEGIN IMMEDIATE` + duplicate-PK failure; same connection sees pending A, independent
  connection sees only seed, B absent; explicit ROLLBACK removes A; both connections then seed-only.
- P5: explicit two-table writes in one transaction commit atomically; injected SQL failure plus
  ROLLBACK leaves neither table row; close/reopen proves durability of committed-only state.
- P6: two `sqlite` nodes share one `Database`; B's write during A's transaction rolls back/commits
  with A; a second connection isolates visibility; nested BEGIN errors. A harness queue can serialize
  whole transactions, but that is orchestration outside the module.
- No random timing or process kill; barriers are awaited handler completions.

## 8. Source vs observation

Source read: `sqlite.js` prepared uses `db.all(node.sql,msg.params,cb)`, batch uses
`db.exec(msg.topic,cb)` with no bindings, SQL errors call `node.error(err,msg)` without a normal
send, and close calls `done()` immediately. All matched runtime observation. The exact SQLite
version (3.52.0), native path/hash, and error codes are observations from this machine, not inferred
from the catalog/master.

## 9. Smallest future integration recommendation / tradeoffs

- Use **explicit `BEGIN IMMEDIATE` → prepared bound writes → `COMMIT`/`ROLLBACK`** through the
  module's handlers; serialize transactional sequences with one owner in the flow/harness.
- **Read back after prepared UPDATE/DELETE**: success payload `[]` does not prove rows changed;
  conditional UPDATE with a read-back is required.
- **Do not use batch for parameters or atomic multi-statement work**: it ignores `msg.params`, stops
  at the first error, and leaves prior writes pending without a transaction.
- **Do not rely on shared-connection concurrency**: another message can join an open transaction;
  nested BEGIN errors. Use a single writer queue or separate connections per logical transaction.
- **Do not port S2 retry codes blindly**: driver errors are `SQLITE_*`; retry policy must be defined
  and tested at the integration layer.
- Verify Node-RED server routing/Catch/message cloning and user-runtime behavior separately; this
  probe is module-level only.
- Tradeoff: explicit orchestration adds flow complexity but is the only observed way to get
  command/cycle atomicity; batch is simpler but unsuitable for bound/atomic work.

## 10. Remaining decisions / research

**Người dùng:** UI A/B/C + Q1–Q5; M1/M2/M3 (default M3 → NULL); late-ACK display; physical
thresholds/purchase. **Control:** Node-RED runtime transaction/Catch/serialization behavior; whether
`node-red-node-sqlite` 2.0.1 is pinned in the actual runtime; SQLite version alignment; future
integration design. **Later:** Node-RED integration slice (not started), firmware/MQTT/physical.

## 11. Review checklist

- [ ] Input pins §1 and S0/S0.1/S2 manifests **9/9, 9/9, 7/7**; product/flow/W2/V2 unchanged.
- [ ] Slice hashes §2 and manifest; `evidence/final-run.json` is the frozen final run; no DB/cache
      in manifest.
- [ ] Run `cd work/history-s3a-20261025 && npm test -- --out /tmp/review-run.json`; exit 0; 8/8,
      98/98; cleanup 0.
- [ ] Confirm actual module constructors/`db.all`/`db.exec` paths and native `sqlite3` 6.0.1; no
      dependency edits.
- [ ] Confirm P1 close defect, P3 first-statement/batch-param limits, P4 no auto-rollback, P6 shared
      transaction/nested BEGIN, P7 missing/malformed binding behavior, P8 bridge scope.
- [ ] No Node-RED/Catch/E2E/firmware/MQTT/physical claim; no `MANUAL_PASS`.

## 12. Không được suy ra

Probe PASS ≠ Node-RED integration PASS ≠ production transaction semantics ≠ firmware/MQTT/physical
grams. The harness ACK/error sink is not an MQTT or Node-RED Catch path. P8 is representative, not a
migrated 182-assertion suite.
