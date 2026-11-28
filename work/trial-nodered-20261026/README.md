# Trial — real Node-RED 5.0.8 server, isolated temporary userDir

**Scope:** trial only. No promotion into the user's `~/.node-red`, no MQTT/Telegram/LAN/tunnel/UI/
firmware/Wokwi/physical grams. Candidate S3B.2 and every earlier slice are read-only inputs.

## What this proves

A **real Node-RED 5.0.8 child process** (candidate `node_modules/node-red/red.js`, not
`node-red-node-test-helper`) starts with a fresh `os.tmpdir()/mypet-trial-*` userDir, binds only
`127.0.0.1` on a verified-free port, loads the candidate flow plus trial-only drivers, loads the
candidate custom nodes through read-only wrappers, and uses **actual `node-red-node-sqlite` 2.0.1**
with SQLite 3.52.0. It drives accepted/completed and a forced failure through the real writer and
core Catch, queries the temp DB, restarts the same userDir, checks persistence, stops with
SIGTERM, and cleans only its own temp resources.

## Trial-only delta

- `build-trial-flow.mjs` copies the candidate `flow/test-flow.json` and replaces `db1.db` with the
  temp DB path. It adds HTTP-in triggers, function drivers, a manual inject node, HTTP responses,
  a JSONL result collector, and connects the writer's second output to the collector. The candidate
  flow file is never modified.
- `nodes/*.js` are wrappers that `require` the candidate `.cjs` nodes via
  `MYPET_TRIAL_CANDIDATE`; matching `.html` markers are required by Node-RED's local-node loader.
- `settings.template.js` sets `uiHost: '127.0.0.1'`, a selected port, `projects.enabled=false`,
  telemetry disabled, no external endpoints, and no credentials.
- `run-trial.mjs` installs the pinned sqlite nodes into the temp userDir using a copied candidate
  npm cache, starts/stops the real server, drives HTTP endpoints, reads results/DB, restarts, writes
  evidence, and removes only the owned temp root.

## Endpoints (loopback only)

- `GET /trial/accepted` — accepted for `trial-1`
- `GET /trial/completed` — completed for `trial-1`, `mass.status=ok`, `netDeltaG=9`,
  `accessMode=supervised`
- `GET /trial/fail` — accepted for `trial-fail`, then completed with the explicit trial-only
  `failAfter: 'after-command'` hook to force the candidate `sql-fail` step and core Catch/rollback.
- The unused manual inject node is present in the trial flow; it is not fired by the harness.

## Run

```bash
cd work/trial-nodered-20261026
node run-trial.mjs --out evidence/final-trial.json
```

Cap: 300 s. The command requires a fresh `--out` path. It creates sidecars next to the output:
`.node-red.log`, `.results.jsonl`, `.db-dump.txt`, `.install.log`, `.flows.json`, `.settings.js`.
It removes the temp userDir/cache/DB after copying evidence, and verifies the port/process are gone.
Final evidence must be generated fresh; no prior evidence is reused.

## Expected final checks

- Real server startup URL and loopback-only listener; no load/deploy errors.
- `/flows`: `tab1`, `db1`, `writer`, `sink`, trial drivers.
- `/nodes`: `mypet-history-writer`, `mypet-test-sink`, `mypet-sql-router`, `sqlite`/`sqlitedb`.
- `trial-1`: one command + one cycle, completed, `dispensed_g=9`, accepted times in both tables.
- `trial-fail`: accepted command/cycle after rollback, no grams/event; actual Catch trace includes
  `fail` + `rollback`; one final result.
- SIGTERM exit within 10 s, port closed, process gone; restart same temp userDir, `/flows` loads,
  `trial-1` persists; stop again; cleanup temp root/DB/userDir/cache and port.

## Limitations

This is an isolated real-server trial, not user-runtime promotion. It does not test MQTT, Telegram,
LAN/tunnel, UI, firmware, Wokwi, physical grams, auth, or a user browser. The editor/admin endpoints
are loopback-only and temporary; no production security configuration is claimed. The forced
failure uses the candidate test hook and is not a normal device failure path.
