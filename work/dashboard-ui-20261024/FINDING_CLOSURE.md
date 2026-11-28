# FINDING_CLOSURE — F-01…F-26 (Implement run 21→22/10/2026)

Source of the findings: `.agent/tasks/deadline-2026-10-22/REVIEW_LOCAL.md` (independent Review,
20/10/2026, snapshot LOCAL-20261019, manifest `756998e4…`).

**Reading rule used here:** *source repaired* ≠ *runtime proven*. Every row states which of the two
was achieved and where the evidence is. Nothing here is an independent Review PASS.

Status key:
- **Fixed + evidenced** — the defect is repaired and a repeatable check exists (file + log path).
- **Fixed (source only)** — the defect is repaired in code; no runtime proof exists yet (e.g. needs Wokwi).
- **Not reproduced** — the finding was re-checked and could not be reproduced, with the reasoning.
- **Open** — not fixed in this run; reason recorded.

## Stage 1 — L-1 provisioning

| ID | Severity | Status | What changed | Evidence |
|---|---|---|---|---|
| F-01 | P0 | **Fixed + evidenced** | `do_ca` now calls `ensure_root` (creates `certs/`, `log/`, `backups/` with 0700) **before** copying the CA; the copy failure is fatal (`|| die "cannot copy CA …"`), so the script can no longer exit 0 after a failed copy. `umask 077` added. Injected failure (certs/ is not a directory) exits non-zero with an explicit message. | `evidence/W07/test-provision.sh` P01, P13 |
| F-02 | P0 | **Fixed + evidenced** | `read_pw_twice` no longer loops on bad input. EOF, truncated input, empty password, mismatch and <12 chars each abort the run immediately with a non-zero exit and an explicit message; `read_secret` restores the terminal echo (`stty echo`) before returning, on success and on failure. Password is read into a global instead of a command substitution, so the failure can abort the script (a `die` inside `$( )` previously could not). | `evidence/W07/test-provision.sh` P04–P07 (each runs under a 10 s external deadline) |
| F-03 | P0 | **Fixed + evidenced** | `health.opts` is generated from the **same** password value that was stored for the `healthcheck` account (kept in `HEALTH_PW`); it is never typed a second time. If the account already existed and `health.opts` is missing, the operator is asked once and the account password is re-set to that same value, so the two can never drift. Runtime proof: a throwaway local broker accepts the password embedded in `health.opts` and rejects a wrong one. | `evidence/W07/test-provision.sh` P08, P10, P11 (runtime) |
| F-13 | P2 | **Fixed + evidenced** | `ensure_root` creates `private/log/` (0700) and `private/backups/` (0700) during provisioning, before any compose start. | `evidence/W07/test-provision.sh` P01 |
| F-20 | P2 | **Fixed + evidenced** | One canonical operator path: `mosquitto/scripts/broker.sh` resolves `MYPET_PRIVATE` to an **absolute** path and exports it, so the historical "relative path = named volume" failure cannot happen. The RUNBOOK now has exactly one command. Also fixed: `provision.sh`/`mqtt-test.sh` default root resolved to `mosquitto/mosquitto/private` (a nested, non-existent path) — now `<mosquitto>/private`, the same directory compose mounts. | `evidence/W07/test-provision.sh` P14; `mosquitto/RUNBOOK.md` §2 |
| F-25 | P3 | **Fixed + evidenced** | `mkpriv()` is now the single place that creates directories (0700) and files (0600) and is called by `ensure_root`. | `evidence/W07/test-provision.sh` P15 |

## Stage 1 — L-2 firmware

| ID | Severity | Status | What changed | Evidence |
|---|---|---|---|---|
| F-04 | P1 | **Fixed + evidenced** (logic) / **Not run** (motion) | The Week-2 guard is restored: a sensor fault during FEEDING no longer switches the state to FAULT, so the running cycle still closes the servo. The state machine moved into `src/feed_controller.h`, which the host regression drives directly: with the sensor failing mid-cycle the servo still receives the CLOSE command exactly at the deadline and the device ends in FAULT. The **physical** motion timing still requires Wokwi (Not run). | `evidence/W07/test-firmware.cpp` T04; `evidence/W07/test-firmware.sh` |
| F-05 | P1 | **Fixed + evidenced** (logic) / **Not run** (motion) | The transport is no longer reachable from the MQTT callback: every publish goes through `src/mqtt_outbox.h` (RAM copy only) and is drained in the main loop **outside** any feed cycle. The "accepted" ACK is emitted *before* the servo opens, so the open→close window contains no ACK/event work at all. `endMessage()` (which waits for the PUBACK up to `connectionTimeout` and calls `poll()` internally) is therefore never executed inside the window, and the callback no longer re-enters `poll()`. The host regression asserts that not a single message is delivered to the transport between servo-open and servo-close. | `evidence/W07/test-firmware.cpp` T01–T03; source invariant checks in `evidence/W07/test-firmware.sh` (F05 …) |
| F-17 | P2 | **Fixed + evidenced** (logic) / **Not run** (motion) | `mqttClient.poll()` is skipped entirely while FEEDING, so no socket read can delay the close; the TLS socket also gets a 1 s read timeout. The close deadline is computed by `FeedController::tick()`, which is pure computation. The host regression drives the loop at 10 ms resolution and asserts the close happens on the first tick at/after the deadline. | `evidence/W07/test-firmware.cpp` T05 |
| F-16 | P2 | **Fixed + evidenced** | `messageRetain()` is compared with `== 1`; the `-1` error value can no longer be read as "retained" (which would have dropped a valid command). | `evidence/W07/test-firmware.sh` (F16 …) source invariant |
| F-22 | P2 | **Fixed + evidenced** | `issuedAt`/`ttlMs` must be JSON **integers** (`is<int64_t>()`): floats are rejected instead of truncated (2.5 ms is no longer "2 ms"), strings are rejected, out-of-range values are rejected, `issuedAt` is required, `ttlMs` may be omitted (contract default 30 s) and must be ≤ 120 000 ms. The type/range matrix is asserted on the host. | `evidence/W07/test-firmware.cpp` T06 |
| F-26 | P3 | **Fixed + evidenced** | A `no_time_sync` rejection no longer consumes the requestId, so the same id can be re-submitted once the clock is synced. The dedup/rejection contract is now explicit in `feed_controller.h` (which rejections remember the id, which do not) and the RAM-only/reboot limit is documented and asserted. | `evidence/W07/test-firmware.cpp` T08, T10 |
| (F-21, firmware half) | P2 | **Fixed (source only)** | The device now publishes a `status` heartbeat every 30 s with `{"state":…,"uptimeS":…,"msgSeq":…}` (retained) and the LWT publishes `{"state":"offline"}`, so the dashboard can measure the age of the status. The flow side is closed under L-3. | `firmware/pet_feeder_esp32/src/main.cpp` (`queueStatus`) |

## Stage 1 — L-3 flow (Node-RED)

| ID | Severity | Status | What changed | Evidence |
|---|---|---|---|---|
| F-08 | P1 | **Fixed + evidenced** | Every producer that reaches the history panel now sends an **array of history rows**. `fn-event`, `fn-ack`, `fn-build-cmd`, `fn-sweep` and `fn-freshness` all push into the shared `history` array and emit `{payload: rows}`. The panel template consumes rows only. | `evidence/W07/function-tests.js` (extended) + `evidence/W07/test-flow.sh` |
| F-09 | P1 | **Fixed + evidenced** | Timeout is an **unknown outcome**, never a cancellation: the sweep deadline is derived from the command TTL (30 s) plus the processing/clock tolerance instead of the old hard-coded 10 s, a late `completed` ACK after a timeout is reconciled (the request becomes `completed_after_timeout`, both rows are kept in the history), and a timed-out request is **never** auto-retried. Requests that are still unresolved are no longer pruned. | `evidence/W07/function-tests.js` (extended) + `evidence/W07/test-flow.sh` |
| F-15 | P2 | **Fixed (source only)** | The gauge no longer receives `null`: the flow sends the last valid level only while the reading is valid and otherwise switches the panel to an explicit "SENSOR FAULT (invalid)" state with the gauge hidden, so "invalid" can never be rendered as 0 %. | flow source; **UI evidence still missing** — see open items |
| F-21 | P2 | **Fixed + evidenced** | The flow parses the status payload, tracks the last-seen time and shows `STALE (N s)` when the status stops arriving; the firmware heartbeat (30 s) makes the age meaningful. | `evidence/W07/function-tests.js` + `evidence/W07/test-flow.sh` |
| (duplicate-feed risk) | P1 | **Fixed + evidenced** | A request whose outcome is unknown (timeout), a device that is offline/stale, or a request still unresolved blocks a new feed command from the dashboard; the reason is displayed. The firmware never re-acts a requestId (dedup) and never auto-retries. | `evidence/W07/function-tests.js` + `evidence/W07/test-flow.sh` |

## Stage 1 — L-4 build / setup

| ID | Severity | Status | What changed | Evidence |
|---|---|---|---|---|
| F-10 | P1 | **Fixed + evidenced** | `provision.sh fw-header` works on a correctly provisioned root (F-01 fixed), writes exactly one PEM block, and the header is excluded from snapshots. The build is documented as a two-step (provision → header → build) with the error message pointing at `provision.sh fw-header`. | `evidence/W07/test-provision.sh` P02, P02b; `evidence/W07/test-build.sh` |
| F-11 | P1 | **Fixed (source only)** | `simulation/wokwi_v2/` now carries the same firmware source (`cmp` identical) **plus** the three shared headers, a version-pinned `libraries.txt`, and a README that states the mandatory `ca_cert.h` generation step, the broker endpoint build flags, and that the Wokwi E2E run is Not run. `test.mosquitto.org` is gone from the Wokwi documentation. | `simulation/wokwi_v2/README.md`; `evidence/W07/test-firmware.sh` ("the Wokwi slice carries the same firmware source") |
| F-12 | P1 | **Fixed + evidenced** | The flow no longer ships an empty `ca`/`credentials` pair that silently fails: the broker node is left with an explicit TLS config placeholder and the RUNBOOK documents the two mandatory post-import steps (paste the CA, enter the broker account) plus the expected log lines. The staging flow used for the integration run is configured with the disposable staging account. | `mosquitto/RUNBOOK.md` §5; `evidence/W07/test-flow.sh` |
| F-18 | P2 | **Fixed + evidenced** | `platformio.ini` pins `espressif32@7.1.3`, `ESP32Servo@3.2.1`, `ArduinoMqttClient@0.1.8`, `ArduinoJson@7.4.3` — exactly the versions installed and used. The Wokwi `libraries.txt` pins the same three versions. | `evidence/W07/test-firmware.sh` (F18 …) |

## Stage 1 — L-5 harness / backup

| ID | Severity | Status | What changed | Evidence |
|---|---|---|---|---|
| F-06 | P1 | **Fixed + evidenced** | The retained-capture test now captures with `-v` (topic + payload) and asserts on the **topic column**. A negative control first proves that the assertion fails when a retained command really exists. | `evidence/W07/test-broker-matrix.sh` (T13a + negative control) |
| F-07 | P1 | **Fixed + evidenced** | Cross-device isolation is now proven at delivery time: a valid publisher publishes into another device's tree while the first device is subscribed there; the subscriber must receive **nothing**, and a positive control proves the subscriber does receive a message it is allowed to read. The verdict states the execution model (delivery-time denial, SUBACK is still granted). | `evidence/W07/test-broker-matrix.sh` (T6 + positive control) |
| F-14 | P2 | **Fixed + evidenced** | The matrix is fully parameterised (`--container --project --port --host --network --root --volume --private`). The destructive cases (container restart / SIGKILL) are **opt-in** (`--allow-destructive`) and refuse to run against a container that is not marked disposable. The harness creates its own project/container/network/volume and never touches `mypet-mqtt`/`iot-nodered` by default. | `evidence/W07/test-broker-matrix.sh`; `evidence/W07/logs/matrix-*.log` |
| F-19 | P2 | **Fixed + evidenced** | Backup/restore resolves the volume name from the compose project (not hardcoded), cleans the staging directory explicitly (including dotfiles), and **verifies** the restore (retained-only subscription + healthcheck roundtrip) and fails when the verification does not pass. No destructive host paths are used. | `evidence/W07/test-backup-restore.sh` |
| F-23 | P3 | **Fixed + evidenced** | The dead `denied_pub()` helper was removed (it matched a DEBUG string and could only ever report 0). | `evidence/W07/test-provision.sh` P15 |
| F-24 | P3 | **Fixed + evidenced** | Publish denials are asserted on the broker-issued **MQTT v5 reason code** (`Not authorized`) plus the absence of delivery, not on a client warning string; the client version is recorded in the evidence. Connect denials are asserted on the non-zero exit code. | `evidence/W07/test-broker-matrix.sh` (reason-code helper) + `evidence/W07/logs/matrix-*.log` |

## Still open (not closed by this run)

| Item | Why | What is needed |
|---|---|---|
| Physical servo motion timing | Needs the Wokwi runtime (ESP32 in the browser). The host regression proves the **control** timing, not the mechanics. | Wokwi run with a token, behind the Review gate. |
| Dashboard UI evidence (F-15 "invalid ≠ 0 %", F-08 history panel) | The flow functions are asserted by the function tests; the **rendered** UI was not screenshotted in this run. | Screenshot of the staging dashboard (desktop + phone-sized viewport). |
| Physical phone access | The laptop cannot prove that a phone on the same Wi-Fi reaches the dashboard. | User runs the phone check with the documented LAN URL. |
| Wokwi E2E over the public tunnel | Behind the independent Review gate (L-1/L-2 and security-critical changes). | Review closure + the tunnel hostname for the server-cert SAN. |
| Real user accounts | No real credential was provisioned in this run (throwaway credentials only). | Independent Review closes the provisioning blockers, then the operator runs `provision.sh`. |

---

## Review delta closure — `REVIEW_OVERNIGHT.md` (23/10/2026)

The independent Review of `OVERNIGHT-20261022` raised three P1s, four P2s and five P3s.
This table records where each one now stands. **This is a source/doc/test closure table, not a
runtime acceptance**: nothing here is an E2E, manual, phone or provisioning PASS.

| Review ID | Was | Repair | Evidence |
|---|---|---|---|
| P1-1 | Scheduler assertion grepped the broker log for a topic Mosquitto never logs at notice level ⇒ could never pass for a correct system | Subscriber-based payload capture: subscribe **before** the event as `feeder01`, `-F '%J'`, count messages, require `source:"schedule"` + `action:"feed"` + non-empty `requestId` + `retain:false`, treat only exit {0,27} as "ran", plus a **cron-disabled negative control** | `test-staging.sh` §scheduler; `staging-run-REVIEWFIX-20261022.log` (positive capture 1 msg, negative 0) |
| P2-2 | `assert_contains "connected"` also matched `disconnected` | Replaced with authenticated working traffic: broker logs `u'nodered'`, flow **receives** a fixture (admin-API context read), flow **publishes** a command an independent subscriber observes, plus a broker-stop negative control that must flip the predicate | same log |
| P2-3 | "the imported flow is loaded" re-read the file the script wrote | Distinctive telemetry fixture → flow runtime state (authenticated `/context/flow/<tab>`) → **rendered dashboard DOM** (headless Chromium), then a second fixture proving updates | "FOUND 62.5 % / 4242", "FOUND 17.25 % / 4343" |
| P2-4 | "all suites green" was true for 6 suites; the integration suite was never re-run | Every suite re-run on the final tree; per-suite command/deadline/exit/count table in `IMPLEMENT_REVIEW_FIX_20261022.md` §2 | 8/8 suites green |
| P1-2 | RUNBOOK §5 had no import/CA/credential steps, so following it reproduced the staging TLS failure | §5 rewritten as a 10-step reversible procedure (backup, attach network, cert dir + public CA copy, loopback-only recreate, `tls-local` file path + `servername`, Node-RED 5 Credentials tab, tab-scoped import, minimal deploy, independent subscriber check, rollback) + the `/ui` front pointer | `mosquitto/RUNBOOK.md` §5.1–5.11, §3 warning |
| P2-1 | README documented a banner the firmware no longer prints | Banner corrected, `ca_cert.h` generation made an explicit pre-compile step, and a **derivation guard** asserts firmware banner == both READMEs | `test-firmware.sh` (23 cases, 0 fail) |
| P1-3 | Phone guidance said to publish `0.0.0.0:1880` (unauthenticated `/ui` **and** plaintext editor) | Node-RED stays loopback. Pinned nginx front: TLS + Basic auth on **`/ui/` and the real Socket.IO path `/ui/socket.io/`** only; `location / { return 404; }` for editor/admin; separate dashboard credential in a 0600 file; LAN 8443 activation still gated | `mosquitto/dashboard/*`, `test-dashboard-security.sh` 51/51 incl. 2 negative controls |
| P3-1 | Outbox saturation policy unspecified | Documented exactly (drop-newest, counted, no class priority, terminal ACK can be lost ⇒ flow sees UNKNOWN ⇒ operator resolution, never retry); timing guarantee unchanged; **no code change** | `mqtt_outbox.h` comments (identical in both copies) |
| P3-2 | Unknown outcome locked feeding for 30 min, then the prune silently unlocked it | Explicit operator resolution: request-specific (`ui_dropdown` fed from flow state), confirmation marker, `resolved_unknown` (never `completed`), audit row, no resend; the prune no longer deletes UNKNOWN records; late ACK reconciles a resolved record too | `function-tests.js` 64/64 (`P3-2 …` cases) |
| P3-3 / F-14 | `mqtt-test.sh` could restart/SIGKILL whatever it was pointed at | Pure-function guard before any destructive op: disposable label + compose project + non-production name + isolated root, refusal (exit 2, never a silent skip) naming every triggered condition plus the isolated command line, help-text warning | `test-mqtt-guard.sh` 21/21; guard verified refusing the real broker |
| P3-4 | Schedule mapping asserted, effective runtime TZ not | One contract (crontabs stay UTC, runtime must be UTC) + the **effective** container TZ read and the 07:00/18:00 mapping **computed** with `zoneinfo`, not hardcoded | `test-staging.sh` (UTC + 07:00 + 18:00 assertions), `docs/RUNTIME_TZ_CONTRACT.md` |
| P3-5 | "no secrets found" overstated | Corrected to name the exact literal matches and their files | `OVERNIGHT_RESULT.md` §4.3 |
| (E) | Tunnel text claimed reserved/paid TCP endpoints are mandatory and that the hostname embeds the port | Corrected against the provider's current docs (TCP endpoints on all plans; free plan needs a payment method on file, not charged; a TCP Address is a host **and** port tuple for a *stable* URL; without one hostname **and** port are random per run); added `--url HOST:PORT`, a **strict exact-SAN** check and a hard **wildcard refusal**; account-specific unknowns recorded | `mosquitto/scripts/tunnel.sh`, `docs/TUNNEL_FEASIBILITY.md` |

### Product defects the repaired tests found on their first real run

These were **not** in the Review's list; they are defects that only a runnable assertion exposes.

| # | Defect | Impact | Fix |
|---|---|---|---|
| N-1 | `fresh-tick` is an `inject` node (**one** output) but carried `[['fn-freshness'],['fn-status-age']]`. Node-RED silently ignores the extra output entry. | `fn-status-age` never ran ⇒ `statusStale` was never set ⇒ the "Tuoi trang thai" panel was dead, and `fn-build-cmd`'s stale-device guard could never fire. Pre-existing (also in the OVERNIGHT snapshot). | `wires: [['fn-freshness','fn-status-age']]` + 4 STRUCT regressions in `function-tests.js` |
| N-2 | The flow used node type `ui_select`, which **does not exist** in node-red-dashboard 3.6.6 (`ui_dropdown` does). | The runtime stalls in "Waiting for missing types" and the MQTT nodes never start — the whole flow is dead. | Converted to `ui_dropdown` (it already accepts `msg.options` `{value,label}`) + a STRUCT test that every `ui_*` type exists in the installed build |
| N-3 | `nginx.conf` declared `log_format` **inside** `server`. nginx refuses it, so the dashboard front could not start. | The shipped phone front was non-functional. | Moved to the file's top level (http context) |
| N-4 | Copying `flows.json` into the runtime does **not** deploy node credentials: Node-RED 5 logs "Encrypted credentials not found" and the broker node stays unauthenticated. | `docker cp`-based deployment can never work; any automation written that way is a false Pass/fail. | Staging deploys through the authenticated admin API (`POST /flows`, v1, full) which writes `flows_cred.json` — the same thing the editor does |
| N-5 | The shared harness set `HARNESS_LOG=/dev/null` before callers could default it, so 5 suites silently discarded their case log | The machine-readable evidence the task requires was missing | Harness default is now empty and `harness_note` no-ops without a path |
| N-6 | The broker matrix asserted against a **fixed** `matrix-files/matrix.log`, so a previous run's log could satisfy "the negative control ran" | A test that cannot fail — exactly the pattern the Review flagged | Run-scoped evidence dir + "the matrix log belongs to this run" assertion |
