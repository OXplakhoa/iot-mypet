# IMPLEMENT_TRIAL — real Node-RED 5.0.8 isolated server trial

**Ngày chạy:** 26/10/2026 16:06 +07 (UTC 09:06) · **Vai trò:** Implement (bên ngoài)
**Phạm vi:** `work/trial-nodered-20261026/`; temp userDir/DB dưới `os.tmpdir()/mypet-trial-*`.
Candidate S3B.2 và mọi slice cũ là input read-only. Không `~/.node-red`, không flow/runtime thật,
không MQTT/Telegram/LAN/tunnel/UI/firmware/Wokwi/cân thật.
**Kết quả:** real Node-RED server **PASS** — **109/109 checks**, exit **0**, trial pass; đây **không**
phải promotion/production, không `MANUAL_PASS`.

## 1. Input pins (before/after)

| Target | SHA-256 | Kết quả |
|---|---|---|
| `REVIEW_S3B2.md` | `2424e1c11e5bbbd1aa3c75fd939ee011fedd1863a5782deb8e2f671d39683ccb` | khớp |
| `REVIEW_S3B2_EVIDENCE_20261026.json` | `e21331777c9c83cd0d467c652bb44683790722487f763644b1eacd7bb7d6c7ab` | khớp |
| `IMPLEMENT_S3B2.md` | `553e387e95393c0ceee8b18fe9b7fb6d369916371062677757ac4f8be39bca84` | khớp |
| `S3B2_MANIFEST.sha256` | `ec0059b9ff575fdcbbe49ace47fed4698b4066e207a0fdc8bf161d267f112b7e` | khớp |
| `S3B2_READY.json` | `a815c2629d6934161cc48d2086d8a9f7e316318931f9b25f21873657d7eb8735` | khớp |
| S3B.2 runner | `472dbf8d7b9665a17b2b2703bea0d39fc69de8b855eb1db4b6b81384b3ee2db2` | khớp |
| S3B.2 writer | `d6d2f89c64c7f2133ed978304332627373f8fe4d19a23beb0a46d3bb7179d23f` | khớp |
| S3B.2 flow/schema/build | `6188c540…` / `4953dccd…` / `13c6f7bc…` | khớp |
| S3B.2 package/lock | `62b61f86…` / `58c63770…` | khớp |
| production flow | `e99dea6991a177fc7eec6ebf3a48bf66d815a2be2fe55cbef1bb44b561c6fb23` | khớp |
| firmware `main.cpp` | `36c00fff99ce5d68d7b59ee0f848acc4d59f9fc881e6fa0eb0bf0883464a8d07` | khớp |
| S0 / S0.1 / S2 / S3A / S3B / S3B.1 / S3B.2 manifests | `shasum -c` | **9/9, 9/9, 7/7, 11/11, 16/16, 17/17, 17/17** |

No Git repository. Candidate, reviewed docs and old manifests are unchanged; trial code is new.

## 2. Trial design and trial-only delta

- **Real server:** spawned `node <candidate>/node_modules/node-red/red.js --userDir <temp> --settings
  <temp>/settings.js --port <selected> --no-telemetry`; Node-RED **5.0.8**, not test-helper. `uiHost`
  is `127.0.0.1`; projects disabled; telemetry disabled; credentials disabled.
- **Temp paths:** `os.tmpdir()/mypet-trial-*` userDir, DB, result log, settings and copied npm cache;
  no DB/cache/node_modules in the candidate slice. Node-RED itself and module source are read-only.
- **Trial flow copy:** `build-trial-flow.mjs` reads candidate `flow/test-flow.json`, sets `db1.db` to
  the temp DB, adds HTTP-in triggers, function drivers, a manual inject node, HTTP responses, a JSONL
  result collector and a file node, and wires the writer's second output to the collector. Candidate
  flow file is not written.
- **Read-only custom nodes:** `nodes/*.js` wrappers `require` candidate `.cjs` modules via
  `MYPET_TRIAL_CANDIDATE`; matching `.html` markers let Node-RED's local-node loader discover them.
- **Dependencies:** one bounded `npm install` into temp userDir using a copied candidate npm cache:
  `node-red-node-sqlite@2.0.1`, `sqlite3@6.0.1`; exact versions/native/source hashes in
  `provenance.json`.
- **Drivers:** `GET /trial/accepted`, `GET /trial/completed` for `trial-1` (9 g, supervised), and
  `GET /trial/fail` which seeds accepted `trial-fail` then sends completed with explicit trial-only
  `failAfter:'after-command'`. The manual inject node is present but not fired by the harness.

## 3. Actual results (frozen evidence)

Command (fresh `--out`): `cd work/trial-nodered-20261026 && node run-trial.mjs --out evidence/final-trial.json`

- **Exit 0**, status **PASS**, **109/109 checks**, `2026-10-26T09:06:01.836Z → 09:06:08.584Z`,
  ~6.7 s (under 300 s cap).
- Port **60718**; startup URL `http://127.0.0.1:60718/`; `lsof` listener exactly
  `TCP 127.0.0.1:60718 (LISTEN)`, no wildcard/other host.
- Node v26.7.0 · Node-RED 5.0.8 · `node-red-node-sqlite` 2.0.1 · `sqlite3` 6.0.1 · SQLite 3.52.0;
  red.js `dccec161…`, module source `5c2aba0e…`, native binding `ba14c3b1…`.
- `/flows` contained `tab1`, `db1`, `writer`, `sink`, all candidate SQL nodes/`catch`, and trial
  drivers; `/nodes` registered `mypet-history-writer`, `mypet-test-sink`, `mypet-sql-router`,
  `sqlite` and `sqlitedb`. `/settings` returned Node-RED 5.0.8, telemetry disabled, memory context.
  Startup logs show Node-RED 5.0.8, projects disabled, flows started, `s3b-db` opened; no load/deploy
  error.

### trial-1
- One command + one cycle, both **completed**; `dispensed_g=9`, `mass_status='ok'`,
  `net_bowl_delta_g=9`, `event_time_quality='receipt_exact'`.
- `command_accepted_at_utc == cycle_accepted_at_utc = 1793005566472`; accepted times present in both
  tables.

### trial-fail (forced actual Catch/rollback)
- One command + one cycle, both remain **accepted**; `dispensed_g=NULL`, `net_bowl_delta_g=NULL`,
  `event_at_utc=NULL`; accepted times present in both tables.
- Result `code='SQLITE_ERROR'`, attempts 1, trace steps `begin → read-state → complete-command →
  fail → rollback`; no commit; exactly one final result for `trial-fail`.
- `trial-1` accepted/completed each settled once. DB counts: 2 commands/2 cycles total, one per request.

### Restart
- First SIGTERM: exit code **0**, signal null, stopped at `09:06:07.683Z`; port closed; PID gone.
- Restarted same temp userDir/port: `/flows` and `/nodes` loaded; `trial-1` rows retained exactly;
  `trial-fail` remained accepted/NULL grams; second SIGTERM exit code **0** at
  `09:06:08.536Z`.
- Cleanup: temp root removed, userDir removed, DB file removed, no listener, no real userDir
  referenced (`real_userdir_referenced=false`). DB text dump written to
  `evidence/final-trial.db-dump.txt`.

## 4. Evidence files

| File | SHA-256 |
|---|---|
| `evidence/final-trial.json` | `f75b1640d620909b98cfcdc3e600fd0a55df16a46421599a6f59bb0f48f3a3d5` |
| `evidence/final-trial.node-red.log` | `c80b01791f2c172a20593998a79755aaa6d8eb4391928e44336195201cd61a74` |
| `evidence/final-trial.results.jsonl` | `1ccc99a9b9d935cde6af99de63655cac68e8194c64c79fa1998bc6fbe6f6f779` |
| `evidence/final-trial.db-dump.txt` | `07c7a37acc4d53a94b9e3c12054822172c2ad1052d2aac3a8210b388614a5da4` |
| `evidence/final-trial.install.log` | `9776d699d688f49622df43d6715d86d50afd693caba07522a3d4abe112d40d98` |
| `evidence/final-trial.flows.json` | `7db3b11c27eacfd783580a7bb787ba10e1af71d440c0a2a89b2df786c3b4b0b6` |
| `evidence/final-trial.settings.js` | `a35b47e1ae06b112d429b668d699cce56e09359f7c07ef236e2f88041a848b76` |

`final-trial.flows.json` is the temp copy with trial drivers and temp paths; `settings.js` is the
generated loopback settings. Both are evidence only, not candidate files.

## 5. Failed attempts / fixes before the frozen run

1. `startServer` called `statSync` on the evidence log before the file existed → `ENOENT`; appended
   the start marker first, then captured the offset.
2. Node-RED skipped wrapper `.js` files because the local-node loader requires matching `.html`
   files; added minimal `.html` markers. `/nodes` then registered all custom types.
3. HTTP driver replies omitted the original `msg.res`, so `http response` logged `No response
   object` and the fetch hung; changed replies to `Object.assign({}, msg, { payload: ... })` and added
   fetch timeouts.
4. The harness read the evidence-sidecar result log instead of the temp runtime result log, so
   `trial-1` accepted timed out; switched waits/counts to the temp result path and copy it to evidence
   at cleanup.
5. Final run is clean and uses the actual `--out` evidence path; no prior evidence is reused.

## 6. Limits / not claimed

- Isolated real-server trial only; **not** promotion into the user's Node-RED runtime, not production
  safety or auth. `/flows`/`/nodes`/editor were loopback-only temporary; no external listener.
- No MQTT, Telegram, LAN, tunnel, UI, firmware, Wokwi, physical grams or browser/manual acceptance.
- The failure path is intentionally forced with the candidate test hook and `sql-fail` missing-table
  statement; it is not a natural device failure.
- Restart checks one process/userDir/DB persistence sequence only; no load, concurrency, power loss,
  migration or multi-user testing.
- Warnings `Projects disabled` and `Using unencrypted credentials` are expected temporary settings;
  no credentials were configured or copied. No secrets/private keys/tokens included.

## 7. Review checklist

- [ ] Pins §1 and old manifests **9/9…17/17** unchanged; candidate/flow/firmware untouched.
- [ ] `work/trial-nodered-20261026/TRIAL_MANIFEST.sha256` and task alias byte-identical; report/
      evidence hashes match.
- [ ] Run `node run-trial.mjs --out /tmp/<fresh>.json`; expect exit 0, 109/109, port loopback only,
      restart persistence, cleanup 0, no real userDir.
- [ ] Verify real Node-RED 5.0.8 (not helper), actual sqlite nodes/Catch, trial-only fail hook.
- [ ] Keep distinction: **trial PASS** vs promotion/MQTT/Telegram/UI/firmware/grams **NOT TESTED**.
