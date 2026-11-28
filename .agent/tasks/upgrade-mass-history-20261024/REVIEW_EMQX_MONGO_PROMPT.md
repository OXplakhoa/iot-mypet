# REVIEW_EMQX_MONGO — independent review of the offline EMQX + MongoDB candidate

**Role:** Review, started by Control under D-29/D-32. Read-only on everything except the two files you write:
`.agent/tasks/upgrade-mass-history-20261024/REVIEW_EMQX_MONGO.md` (Vietnamese) and `REVIEW_EMQX_MONGO_EVIDENCE.json`.
Work on real copies in a fresh scratch directory under /private/tmp/claude-501/ — never symlinks into `work/`
(a previous review overwrote production files that way). No network, no docker, no production, no Telegram/MQTT,
never read `mosquitto/private/`, no secrets, no commit. Never award MANUAL_PASS.

**Candidate:** `work/emqx-mongo-20261123/flows-emqx-mongo.json` sha256
`934ab12caa88b5de3b8bc3b5daecea48f25ea832a54b4d69d10f8b76c7395253`, 93 nodes, manifest `EMQX_MONGO_MANIFEST.sha256`.
**Base (production):** `work/ui-stage3-20261117-r3/flows-stage3.json` `605ad400…`, 112 nodes.
**Read:** `AGENTS.md`, `SOURCE_OF_TRUTH.md` D-29…D-33, `IMPLEMENT_EMQX_MONGO_PROMPT.md`, the candidate's
`DESIGN.md` and `IMPLEMENT_REPORT.md`. Do not trust the report.

Note from Control: the user may run MongoDB in a local Docker container on the laptop instead of Atlas. Judge
whether the design works unchanged for both (connection string, TLS on/off, auth) and say what would differ.

## Verify, in priority order

1. **Feed command safety.** The candidate changes `fn-build-cmd`, removes `out-cmd` and `link-pending`, and adds
   `emqx-feed-gate`, `emqx-base-blocked`, `emqx-gate-state`. Trace every path that can publish to
   `iotmypet27/feeder01/cmd` (dashboard, Telegram, both schedules, test-schedule). Prove: offline/stale still
   blocks; no double command; blocked commands are recorded honestly; nothing publishes a command when Mongo or
   the internet is down without the same guard; the dashboard click correlation (`s3-correlate`) still works.
   Run base and candidate side by side in the Node-RED runtime already in the repo
   (`work/history-s3b2-20261026`, see `work/ui-stage3-20261116-r2/tests/nodered-runtime.mjs` for how) with a
   stubbed broker and fake store, comparing outputs.
2. **Query equivalence.** Re-run the candidate tests; independently compare each Mongo aggregation with the SQLite
   writer on the same fixtures (VN midnight, month/year boundaries, NULL grams stay null, MOCK rows keep label,
   source manual/schedule, late ACK).
3. **Level samples and projection.** Throttle rule, retained/stale samples excluded, TTL/retention, projection
   shown only when the rule allows; copy follows the user's rules.
4. **Broker and security.** EMQX config node: TLS with the right CA, credentials from env only, client ids, LWT,
   retained handling; the ACL the user must set (feeder01 cannot publish `cmd`). No secret literal anywhere in
   the candidate (grep). Mosquitto fallback is a documented single switch.
5. **Firmware and mock.** Review `firmware/emqx-serverless.patch` and `mock_esp32_emqx.py`. Confirm or reject the
   Implement report's warning about `firmware/pet_feeder_esp32/src/main.cpp:558` (a `poll()` callback can open the
   servo and `drainOutbox()` can then wait for ACK in the same loop iteration) and rate it.
6. **Migration script.** Idempotent, dry-run by default, keeps MOCK label and NULL grams; maps all 6 current
   commands.
7. **Operations.** Behaviour when internet, EMQX or Mongo is down; journal/recovery claims; backup/export;
   rollback to Mosquitto + SQLite.

## Verdict

PASS / PASS WITH INFO / FAIL, findings ID + P1/P2/P3 + file:line + reason, whether this exact sha may proceed to a
stage test (it cannot be promoted before a live stage test with the user's broker and DB), and what is unproven.
