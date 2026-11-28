# IMPLEMENT_EMQX_MONGO — move broker to EMQX Cloud Serverless and history to MongoDB Atlas (offline phase)

**Role:** Implement, started by Control under D-29/D-32. Read `AGENTS.md`, `SOURCE_OF_TRUTH.md` decisions D-26…D-33
and the 17/11 entries, `mosquitto/RUNBOOK.md`, `docs/migration-claude-code-20261115/CONTEXT.md`.

**Base (production since 17/11):** `work/ui-stage3-20261117-r3/flows-stage3.json`
sha256 `605ad4000a3bbccb2c22f3cdff08f3025cf3b729d960867ca74c49a34de815b3`, 112 nodes; writer
`work/portb-20261027-rebase/history/history-writer.cjs` (deployed as `/data/nodes/mypet-history-writer.js`,
sha `68e75261…`); migration reference `work/portb-20261027-rebase/history/migrate.mjs`; firmware
`firmware/pet_feeder_esp32/src/`; mock device `simulation/mock_esp32_local.py`. Verify the flow hash first.
**Work dir:** `work/emqx-mongo-20261123/`. Never edit the base, the runtime volume or production.

## Decisions already made (do not reopen)

- Broker: EMQX Cloud **Serverless** (public, TLS on 8883, username/password auth, topic ACL in the EMQX console).
  The ESP32 at a friend's home and Node-RED on the laptop both connect to it over the internet.
- Database: **MongoDB Atlas free tier**. **Node-RED stays the only writer** and keeps all command/guard/ACK logic.
  EMQX rule engine is not used.
- Hopper-level history becomes a Mongo collection in this slice (no SQLite table).
- Mosquitto + SQLite stay as the fallback until the new stack is promoted and stable.
- Accounts and credentials are created by the user later. You have **no network**: design and build against
  configuration placeholders read from environment variables, never literal secrets.

## Phase 1 — design (write `DESIGN.md` first, in Vietnamese, before code)

1. Mongo data model: collections for commands, cycles and `level_samples` mapped from the SQLite schema the
   writer creates today (read it from the writer and `migrate.mjs`). Field names, types, indexes (including a TTL
   or retention rule for level samples), the idempotency key that replaces the SQLite primary keys, and how NULL
   grams stay null.
2. Every query the dashboard and Telegram use today (writer whitelist: daily, hourly, range, unknown, request, all,
   range-rows, …) and its Mongo equivalent (aggregation pipeline), with VN-day boundaries preserved.
3. Level sampling rule: when Node-RED stores a sample (e.g. only live, valid, non-retained telemetry; at most one
   per N minutes or on change ≥ X %), the 7-day query, and the "đủ cho Mun khoảng N ngày" projection rule with its
   honesty limits (show nothing until enough samples).
4. How Node-RED talks to Mongo: check the local npm cache (`~/.npm/_cacache`) offline for a `mongodb` driver or a
   Node-RED Mongo node (`node-red-node-mongodb`, `node-red-contrib-mongodb4`). Prefer porting the existing writer
   module to the official `mongodb` driver behind the same message interface so the flow changes stay small. If
   the package is not in the cache, design for it, write the code, and list the exact package and version Control
   must install in the container; do not install anything.
5. Broker switch: what changes in the `mqtt-broker` config node (host, port, TLS with public CA, client id,
   credentials from env), the topic names (keep `iotmypet27/feeder01/*`), retained/LWT behaviour, and the EMQX ACL
   rules the user must set (per user: feeder01 may publish status/telemetry/ack/event and subscribe cmd; nodered
   the opposite; no wildcard publish). Keep the Mosquitto config node for fallback and make switching a single,
   documented change.
6. Firmware: what changes for EMQX Cloud (broker host, TLS root CA used by EMQX Serverless, credentials from a
   local `secrets.h` that is not committed). Same for the mock device.
7. Data migration: one-off script that copies the current SQLite rows (6 commands incl. MOCK rows, keep the MOCK
   label) into Mongo, idempotent, dry-run by default.
8. Security and operations: secrets layout under `mosquitto/private/` style (env file, never in flow JSON),
   Atlas IP access list, what happens when internet or Atlas is down (commands must still be blocked/recorded
   honestly; no silent loss), backup/export.
9. Rollout and rollback plan, and the user's manual steps (create EMQX deployment, users, ACL; create Atlas
   cluster, DB user, network access; where to put the credentials).

## Phase 2 — build (after DESIGN.md)

- `flows-emqx-mongo.json` + `build-emqx-mongo.mjs` (idempotent from the base) + `source-flow.json`.
- Ported writer `history/history-writer-mongo.cjs` with the same whitelist semantics; level-sample write and
  query; projection.
- Dashboard: hopper card shows the 7-day level line and the projection when the rule allows.
- `migrate-sqlite-to-mongo.mjs`, firmware and mock config changes (placeholders only), `ENV.example`.
- Tests with an in-process fake or the driver against a stub (no network): query equivalence against the SQLite
  writer on the same fixtures (including VN midnight, month/year boundaries, NULL grams, MOCK rows), idempotency,
  level sampling throttle, projection honesty, and that `fn-build-cmd`, `tg-*`, `s3-correlate` and the guard
  paths are byte-identical to the base unless DESIGN.md justifies a change.
- `IMPLEMENT_REPORT.md` (Vietnamese): delta, what is proven offline, what needs the user's accounts and a live
  stage test, dependency list, manifest `EMQX_MONGO_MANIFEST.sha256`.

## Hard constraints

No network, no docker or container commands, no production or runtime volume, no Telegram, no MQTT publish, no
feed command, never read `mosquitto/private/` or print secrets, no commit/push. Write only under
`work/emqx-mongo-20261123/`. Do not change copy rules on the dashboard (owner's voice, "cho ăn", "Mới"/"Cũ",
"Chưa cân"). Timebox 120 minutes; if short on time, deliver DESIGN.md complete plus the writer port and tests,
and list what is left.

## Stop

Reply with: candidate sha256 (if built), node count, delta ids, new dependencies, test totals, and the list of
user manual steps.
