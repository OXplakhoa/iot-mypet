# SPEC U1 — rewrite `evidence/W07/test-staging.sh` (Review P1-1, P2-2, P2-3, P2-4)

## Goal

Replace the three broken/unprovable assertions of the isolated staging suite with
assertions that can **pass for a correct system** and **fail for a broken one**.

You are editing exactly ONE file: `evidence/W07/test-staging.sh`.
Do not touch any other file. Do not run docker. Do not run the suite.

## Facts already verified empirically (trust these, re-verify nothing)

These were measured on this machine with mosquitto clients 2.1.2, Node-RED 5.0.8,
nginx 1.27-alpine. Use them verbatim.

### mosquitto_sub exit codes (client 2.1.2)

| situation | exit | stderr |
|---|---|---|
| `-W N` deadline reached, **messages were received** | **27** | `Timed out` |
| `-W N` deadline reached, **no messages** | **27** | `Timed out` |
| wrong password / not authorised | **5** | `Connection error: Connection Refused: not authorised` |
| connection refused (nothing listening) | **1** | `Error: Bad file descriptor` |
| killed by SIGTERM | **0** | – |

**Therefore: exit 27 alone is NOT a pass.** The suite must assert on the CAPTURED
PAYLOAD, and treat only exit codes `{0, 27}` as "the subscriber ran normally".
Any other exit code (1, 5, ...) is a hard FAILURE (connection/auth/protocol error).
An empty capture is a hard FAILURE.

### mosquitto_sub output formats

* `-v` → `topic payload` per line.
* `-F '%J'` → one JSON object per line with keys `tst, topic, qos, retain, payload`
  (`payload` is the decoded JSON when the payload is valid JSON, else a string).
  Verified output example:
  `{"tst":"2026-10-22T20:48:14.825686+0700","topic":"x/y","qos":0,"retain":false,"payloadlen":7,"payload":{"a":1}}`

### Node-RED 5.0.8 admin API

* `POST /auth/token` with JSON body
  `{"username":U,"password":P,"client_id":"node-red-admin","client_secret":"not_available","grant_type":"password","scope":"*"}`
  returns `{"access_token":"...","expires_in":...,"token_type":"Bearer"}`.
* **`"scope":"*"` is REQUIRED.** Without it the token is issued but every
  `/flows`, `/context/...` and `/flows/state` request returns **401**. This is a
  real trap — the current suite omits it and silently gets 401s.
* `GET /context/flow/<TAB_ID>` with `Authorization: Bearer <token>` returns
  `{"memory":{"<key>":{"msg":"<json-string>","format":"Object"}}}`.
  Flow-scope context is keyed by the **flow (tab) id**, not the node id.
* `GET /context/flow/<TAB_ID>` for a key set by `flow.set('k', v)` returns
  `{"memory":{"k":{"msg":"<json string of v>","format":"Object"}}}`.
* The MyPet tab id in `nodered/mypet-flow.json` is `7f3a1b2c9d4e5f61`.
* `fn-telemetry` does `flow.set('lastTelemetry', { at, data: t, live: live })`
  where `t` is the raw telemetry payload.
* `fn-ack` does `flow.set('lastAck', ack)`.

### Dashboard (node-red-dashboard 3.6.6) routes — real, measured

* Dashboard HTML/asset root: `GET /ui/` → 200. `GET /ui` → 301 to `/ui/`.
* `GET /ui/manifest.json` → 200.
* **Socket.IO transport path is `/ui/socket.io/`** (NOT `/socket.io/`).
  `GET /ui/socket.io/?EIO=4&transport=polling` → 200 with body
  `0{"sid":"...","upgrades":["websocket"],"pingInterval":25000,...}`.
  `GET /socket.io/?EIO=4&transport=polling` → **404**.
  The path is built in the module as `join(httpNodeRoot, settings.path, 'socket.io')`
  with `httpNodeRoot='/'` and `settings.path='ui'`.
* Editor/admin paths (must never be reachable through the dashboard front):
  `/flows`, `/auth/token`, `/settings`, `/nodes`, `/comms`, `/`.

### Node-RED container facts

* Image `nodered/node-red:latest` is Node-RED 5.0.8, Node 24.21.0.
* The container's effective timezone is **UTC** (`date +%Z` → `UTC`); `TZ` is unset.
* The dashboard module is NOT in the base image; the existing suite copies it
  read-only out of the user's `iot-nodered` container with
  `docker cp iot-nodered:/data/node_modules/. <tmp>/` then `docker cp <tmp>/. <ctr>:/data/node_modules/`.
  That copy is 13 MB and works. Keep using it.

### The shipped schedule (in `nodered/mypet-flow.json`, NOT modified by this unit)

* `sched-morning` crontab `0 0 * * *`, name `Lich 07:00 VN (00:00 UTC)`.
* `sched-evening` crontab `0 11 * * *`, name `Lich 18:00 VN (11:00 UTC)`.

## What the current file does wrong (all three must be fixed)

1. **Scheduler assertion** greps the *broker log* for the literal topic
   `iotmypet27/feeder01/cmd`. Mosquitto never logs PUBLISH at notice level, so
   this can never pass for a correct system. Replace it with a real MQTT capture.
2. **`assert_contains "node-red shows the broker connection" "connected"`** matches
   `disconnected` too. Replace it.
3. **`FLOWS="$(docker exec ... cat /data/flows.json)"; assert_contains ... "MyPet Feeder"`**
   re-reads the file the script itself just copied — a tautology. Replace it.

## Required new assertions

Keep the existing broker/provision/Node-RED bring-up, the flow deployment, the
cleanup, and the harness usage (`source evidence/W07/lib/harness.sh`,
`deadline_run`, `assert_eq`, `assert_contains`, `assert_file`, `assert_mode`,
`assert_dir`, `assert_no_file`, `harness_summary`) exactly as they are today.
Everything below is *additional or replacement* logic.

### A. Replace the scheduler assertion with a real MQTT capture

The flow's `fn-build-cmd` publishes the command on `iotmypet27/feeder01/cmd`
as a **non-retained** MQTT v5 QoS-1 message whose payload is JSON like:

```json
{"requestId":"...","action":"feed","source":"schedule","issuedAt":1792659180041,"ttlMs":30000}
```

`source` is `"schedule"` when it came from a cron, `"manual"` when it came from
the dashboard button. The device account `feeder01` may **read** that topic
(ACL `user feeder01 / topic read iotmypet27/feeder01/cmd`) but only the
`nodered` account may **write** it.

Implement a helper function in the script, e.g.

```sh
# capture_cmd_messages <outfile> <wait_seconds>
#   Starts mosquitto_sub BEFORE the event, as the feeder01 account (read-only on
#   the cmd topic), writing one JSON object per line (-F '%J') to <outfile>.
#   Returns the subscriber's exit code in CAPTURE_RC.
```

Requirements:
* The subscriber must be started **before** the schedule is armed, and must be
  given a bounded lifetime (`-W <wait_seconds>`), so the observation interval is
  explicit and finite. Use a client id that is unique per run.
* Use the **`feeder01`** account (NOT `observer`, NOT `nodered`) so the capture
  cannot itself publish a command and cannot mask an ACL problem.
* Never write the password on the command line: use a `0600` opts file
  (`-h`, `-p`, `--cafile`, `-V mqttv5`, `-u feeder01`, `-P <pw>`) like the
  existing `OBS_OPTS` pattern in the file. `chmod 0600` it and delete it in
  `cleanup`.
* After the wait, read the captured file and extract, for every line, the
  `topic` and the `payload` (payload may be a JSON object or a string).
* **PASS requires all of:**
  * subscriber exit code ∈ {0, 27} (it ran and hit its deadline / was stopped);
  * at least one captured message whose `topic` is exactly
    `iotmypet27/feeder01/cmd`;
  * that message's payload parses as JSON with `source == "schedule"`,
    a non-empty string `requestId`, and `action == "feed"`;
  * `retain` is false for it (the flow must not use a retained command).
* **FAIL** when the exit code is not in {0,27}, when the capture is empty, or
  when no message matches all the conditions above. Print the captured count and
  the exit code in the failure message so the log is diagnostic.
* Count matching messages and assert the count is ≥ 1. Also assert that the
  number of *distinct* `requestId`s among the matching messages equals the
  number of matching messages (a duplicate `requestId` would be a bug).

### B. Negative control for A — the assertion must be able to fail

Deploy a second copy of the flow in which the cron is **disabled**
(`sched-morning` and `sched-evening` get `crontab: ""` and `repeat: ""`),
restart the runtime, and repeat exactly the same capture with the same bounded
wait. Assert that **no** message with `source == "schedule"` is captured
(count of schedule-sourced commands == 0).

This is the proof that assertion A can fail. Use a distinct client id for the
second capture.

Order matters: run the **positive** capture first (one-minute cron deployed),
then the **negative** control (cron disabled). Both must be inside the overall
600 s budget of the file; keep each bounded wait ≤ 75 s.

### C. Replace the `connected` substring assertion

The requirement is *proof of authenticated working flow-to-broker traffic*, not
a log substring. Assert these instead:

1. The broker log contains an **authenticated** Node-RED session, i.e. a line
   matching `u'nodered'` (Mosquitto logs the authenticated username for a
   successfully authenticated client). Assert with a regex, e.g.
   `docker logs "$BROKER" 2>&1 | grep -Eq "u'nodered'"`.
2. The flow **received** a telemetry fixture: after publishing a valid
   telemetry message to `iotmypet27/feeder01/telemetry` as the `feeder01`
   account, the flow's own runtime state must contain it. Read it through the
   **authenticated admin API** (see the facts above), NOT by reading
   `flows.json`:
   * obtain the token with `scope":"*"`;
   * `GET /context/flow/7f3a1b2c9d4e5f61`;
   * parse the JSON and read `memory.lastTelemetry.msg`, then parse THAT as
     JSON and check `data.msgSeq` equals the fixture's `msgSeq` and
     `data.levelPct` equals the fixture's `levelPct`.
   Use `python3` for the JSON parsing (it is available). Print a short
   diagnostic on failure.
3. The flow **published** a command that an independent subscriber observed:
   use the capture helper from (A) — the schedule-sourced command is exactly
   that proof (flow → broker → independent subscriber).

Do **not** keep any assertion of the form `assert_contains ... "connected"`.

### D. Negative control for C — broker unavailable

With the broker stopped, the same "authenticated session" predicate must become
false. Implement:
* after the positive checks, `docker stop "$BROKER"`;
* poll for up to ~20 s for the broker log to no longer show `u'nodered'`
  (the session is gone) — assert that within the bounded window the predicate
  `grep -Eq "u'nodered'"` on the broker log is **false**;
* then `docker start "$BROKER"` and wait for it to become healthy again
  (reuse the existing health-poll loop) so the cleanup step is unaffected.

If the broker log still shows `u'nodered'` after the stop (e.g. the log line
survives because the container was only stopped, not removed), then instead
assert on the **Node-RED** side: the Node-RED log must show the broker
connection dropped/failed. Implement the check so it is a genuine negative
control: the predicate must be observable to become false. Use whichever
signal is actually reliable, and say which one in the log line
(`harness_note`).

Make sure the broker is healthy again before `harness_summary`, so a later
"user's container untouched" assertion and the cleanup are not affected.

### E. Replace the `flows.json` tautology with a real telemetry → runtime → UI observation

Publish a **distinctive valid telemetry fixture** (values that cannot occur by
accident), for example:

```json
{"distanceCm":12.5,"levelPct":62.5,"sensorValid":true,"lowFood":false,"state":"IDLE","msgSeq":4242,"uptimeS":4242}
```

publish it as the **`feeder01`** account to `iotmypet27/feeder01/telemetry`
(QoS 1, **not** retained) — `observer` may not publish, and using the wrong
account would silently fail the ACL.

Then assert, in this order:

1. **Runtime state** (see C.2): the admin-API context read shows
   `lastTelemetry.data.msgSeq == 4242` and `lastTelemetry.data.levelPct == 62.5`.
2. **Rendered dashboard**: load `http://127.0.0.1:$NR_PORT/ui/` in a headless
   browser and assert the DOM contains the value `62.5` and the sequence
   `4242`. The dashboard is an Angular SPA that receives values over
   `/ui/socket.io/`, so this really is end-to-end UI evidence.
   * Find a browser without assuming a fixed absolute path. Look for, in order:
     `$PLAYWRIGHT_CHROMIUM_EXECUTABLE`, then
     `~/Library/Caches/ms-playwright/chromium-*/chrome-mac*/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing`
     (also `chrome-linux*/chrome`), then `google-chrome`/`chromium`/`chromium-browser`
     on `PATH`. If the `playwright`/`playwright-core` node module cannot be
     resolved, try `NODE_PATH=/opt/homebrew/lib/node_modules/@playwright/mcp/node_modules`.
   * Write a small Node script under `evidence/W07/lib/` (new file is allowed —
     name it `dash-dom.js`) that launches Chromium headless with the resolved
     `executablePath`, sets `ignoreHTTPSErrors: true` (the dashboard in staging
     is plain HTTP on loopback, but the flag also covers the TLS proxy case),
     navigates to the given URL, waits for the text to appear (poll
     `document.body.innerText` for up to ~20 s), and prints the matched
     snippets. Exit non-zero when the expected text is absent.
   * Run it through `deadline_run` so it has an external wall-clock limit.
   * **If no browser and no node module can be found**, do NOT silently pass.
     Print an explicit `SKIPPED` harness note stating that the rendered-DOM
     assertion could not run because no browser was found, and record it in a
     dedicated counter (e.g. `SKIPPED_CASES`) that is printed in the final
     summary line and in `harness_note`. The suite must not report a green
     "rendered dashboard" assertion in that case.
3. **Second value proves updates**: publish a second, different fixture
   (e.g. `levelPct 17.25`, `msgSeq 4343`) the same way, then assert the runtime
   state now shows `msgSeq == 4343` and `levelPct == 17.25` **and** the
   rendered dashboard now shows `17.25` / `4343` (the old value must no longer
   be the current one — assert the new value is present).

### F. Schedule mapping and effective runtime timezone (real, not a one-minute cron)

Add assertions that verify the **shipped** schedule and the **effective runtime
timezone**, computed rather than hard-coded:

1. Read the **shipped** `nodered/mypet-flow.json` from the workspace
   (`$WS/nodered/mypet-flow.json`) and assert its `sched-morning` crontab is
   exactly `0 0 * * *` and `sched-evening` is exactly `0 11 * * *`.
2. Read the **effective** timezone of the running Node-RED container, e.g.
   `docker exec "$NR_CONTAINER" date +%Z` (or read `/etc/timezone`), and assert
   it is `UTC`. If it is not UTC, the crontab interpretation changes and the
   suite must FAIL with a clear message (the shipped crontabs assume UTC).
3. **Compute** the local wall-clock instants those two UTC crontabs correspond to
   in `Asia/Ho_Chi_Minh` (UTC+7, no DST) and assert they are 07:00 and 18:00.
   Do this with `python3` (`zoneinfo`), e.g. compute for a reference date and
   assert hour==7 and hour==18. Show the computed values in the log line.
4. State plainly in the log that the **real 07:00/18:00 firing was NOT observed**
   — this suite only proves (a) the mapping is correct and (b) the clock
   dispatch mechanism works (via the one-minute cron). Emit a `harness_note`
   saying exactly that, e.g.
   `NOTE real 07:00/18:00 Asia/Ho_Chi_Minh firing was NOT observed in this run; the mapping is computed and the clock dispatch is proven by the one-minute cron`.

### G. Keep the existing good assertions

Keep: CA/server-cert/user provisioning checks, the SAN check, the broker health
check, the dashboard-module copy check, the settings.js install check, the
Node-RED loopback check, the editor-API-requires-auth check, the CA-file
visibility check, the flow-file deployment checks, and the final
"the user's node-red container was not touched" assertion
(`exited (137)`). Keep the `OBSERVED ... /ui answers HTTP 200 without
authentication` observation for the dashboard, but make sure the message states
that this is why the dashboard must not be exposed directly.

## Style and constraints

* Keep the file's existing header comment style and update it to describe the
  new proof strategy.
* `set -u` at the top, `trap cleanup EXIT INT TERM`.
* Every child process goes through `deadline_run` (which enforces the external
  wall-clock limit and kills the whole process group). Never use a bare
  background `&` for a long-lived child without a bounded lifetime.
* Total runtime of the file must stay ≤ 600 s. Keep each bounded capture ≤ 75 s.
* Never print a password. Passwords live in 0600 opts files or shell variables
  only. Never write a password into a log line.
* Do not `docker rm -f` the user's `iot-nodered`; never touch it.
* The isolated names (`mypet-$SUFFIX-*`), the isolated compose project, the
  isolated network/volume/ports and the disposable private root must stay as
  they are today.
* Add a final `harness_note` printing the counts: assertions, failures, skipped.
* Make the script print, at the very end, one line with the summary that
  includes the SKIPPED count if non-zero, so a reviewer cannot miss it.

## Deliverable

Only `evidence/W07/test-staging.sh` (plus the new helper
`evidence/W07/lib/dash-dom.js`). Do not run docker. Do not run the suite.
Report in one paragraph which assertions replaced which, and list anything you
could not implement and why.
