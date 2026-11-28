# IMPLEMENT_REVIEW_FIX_20261022 — findings → repairs → evidence

**Session:** Implement. **Date:** 22/10/2026.
**Baseline:** `OVERNIGHT-20261022`, manifest SHA256 `80556eeb52e3d201093df08686a87faa181a12fc904b46f112b04bb26cbf643b` (32 entries).
`LOCAL-20261019` (`756998e42f73c8d8bb37080dd95b3d75336427a480401d7773423b3a268ecaa9`, 19 entries) must stay unchanged.

**Status while this file is being written: IN PROGRESS.** Per-suite results, evidence and the
final manifest are appended as they are produced. Nothing here is a PASS claim for E2E, for the
physical phone, for real credentials or for real hardware.

---

## 0. Scope and boundaries honoured

- Source/docs/tests + disposable staging only. No real provisioning, no credential read, no
  import into `iot-nodered`, no public tunnel, no LAN binding, no editor exposure.
- `mosquitto/private/` is treated as **non-disposable**; all staging material is thrown away.
- No commit / no push. Review's report (`REVIEW_OVERNIGHT.md`) and Control's
  (`SOURCE_OF_TRUTH.md`, shared status) are **not** edited.
- Work is sequential and bounded: one staging container set at a time, every child process
  group owned and cleaned, external wall-clock deadline on every command.

---

## 1. Findings → repairs matrix (from `REVIEW_OVERNIGHT.md`)

| Review ID | Finding | Repair in this pass | Where |
|---|---|---|---|
| P1-1 | Scheduler assertion grepped the broker log for a topic; Mosquitto never logs PUBLISH at notice level ⇒ the case could never pass for a correct system | Assertion replaced by a **real MQTT subscription**: subscribe to `iotmypet27/feeder01/cmd` *before* the clock fires, count captured messages, require a payload with `"source":"schedule"` and a `requestId`, bound the observation window, and interpret the installed client's deadline exit code exactly (timeout ≠ success; connection/auth failure and empty output ≠ success). A **disabled-cron negative control** proves the assertion can fail | `evidence/W07/test-staging.sh` |
| P2-2 | `assert_contains "connected"` also matches `disconnected` | Replaced by *authenticated working flow-to-broker traffic*: the broker must log the Node-RED client as an **authenticated** session (`u'nodered'`), the flow must **receive** a published telemetry fixture, and the flow must **publish** a command observed by an independent subscriber. A **broker-unavailable negative control** (broker stopped) must flip the same predicate to "not working" | `evidence/W07/test-staging.sh` |
| P2-3 | "the imported flow is loaded" re-read the file the script had just copied (tautology) | Replaced by real **telemetry → runtime → UI** observation: a distinctive valid telemetry fixture is published; the value and its sequence number must appear in the **flow's runtime state** (admin API context read, authenticated) *and* in the **rendered dashboard**; a second fixture value must then appear, proving updates | `evidence/W07/test-staging.sh`, `evidence/W07/lib/harness.sh` |
| P1-2 | `RUNBOOK.md` §5 was the LOCAL-20261019 text: no import, no CA copy, no credential step ⇒ following it reproduces the staging TLS failure | §5 rewritten as a complete, reversible operator procedure for the **actual** runtime (real container/volume/network names, real cert paths, Node-RED 5 credential store, tab-scoped import, minimal deploy, independent subscriber verification, rollback) | `mosquitto/RUNBOOK.md` |
| P2-1 | `firmware/README.md` documents `--expect-text "IoT Pet Feeder - Week 2 Device Prototype"`; firmware prints `... V2 Networked Prototype` | Banner corrected, `ca_cert.h` generation made an explicit pre-compile step, and a **guard test** asserts README banner == firmware banner literal so the drift cannot come back | `firmware/pet_feeder_esp32/README.md`, `evidence/W07/test-firmware.sh` |
| P1-3 | Phone guidance exposed unauthenticated `0.0.0.0:1880` (dashboard **and** editor, plaintext) | Node-RED stays **loopback-only**. A pinned **nginx** front terminates TLS and enforces authentication for **dashboard paths only** (`/ui/`, `/ui/socket.io/`), using the real transport path read from the dashboard module, with a separate dashboard credential in a 0600 file. Editor/admin paths (`/flows`, `/auth`, `/settings`, `/nodes`, `/`) are **not** proxied. LAN publication of 8443 stays **gated** | `mosquitto/dashboard/`, `mosquitto/docker-compose.dashboard.yml`, `mosquitto/RUNBOOK.md` |
| P3-1 | Outbox saturation policy unspecified ⇒ a dropped terminal ACK looked like a device bug | Drop policy **documented explicitly** (bounded queue, drop-newest, drop counter) together with the end-to-end consequence (dropped ACK ⇒ UNKNOWN outcome at the flow ⇒ operator resolution, never a silent retry). Bounded/drop behaviour is pinned by a host regression | `firmware/pet_feeder_esp32/src/mqtt_outbox.h`, `firmware/pet_feeder_esp32/README.md`, `evidence/W07/test-firmware.cpp` |
| P3-2 | One ACK timeout blocked all feeding for up to 30 min with no operator path, and the 30-min prune silently deleted UNKNOWN records (automatic unlocking) | Explicit operator resolution action added: request-specific, requires a positive confirmation that the outcome was checked, writes an audit/history row, **never resends** and **never infers completion**. The prune no longer deletes UNKNOWN records (unsafe automatic unlocking removed). Resolution is reachable only through the authenticated dashboard front | `nodered/mypet-flow.json`, `evidence/W07/function-tests.js` |
| P3-3 | `mqtt-test.sh` could still restart/SIGKILL whatever container it was pointed at | Guard **before any destructive operation**: explicit override flag, disposable label, compose-project match, private-root ownership/isolation check, production-root refusal, warning text. Refusal is tested without touching production | `mosquitto/scripts/mqtt-test.sh`, `evidence/W07/test-mqtt-guard.sh` |
| P3-4 | Schedule mapping asserted, runtime timezone not | **One explicit contract**: crontabs stay in **UTC** (`0 0` / `0 11` UTC = 07:00 / 18:00 Asia/Ho_Chi_Minh) and the runtime TZ must be **UTC**. Effective runtime TZ is read from the running container and the mapping is *computed*, not hardcoded. Real 07:00/18:00 firing stays **Not run** unless actually observed | `mosquitto/RUNBOOK.md`, `evidence/W07/test-staging.sh` |
| P3-5 | "no secrets found" was worded more strongly than the facts | Corrected to name the exact files that contain `$7$` / `BEGIN CERTIFICATE` **as documentation or test literals**, and to state that no private key, password hash or `health.opts` content is present | `OVERNIGHT_RESULT.md`, `FINDING_CLOSURE.md`, package README |
| P2-4 | "all suites green" was true for 6 suites only; the integration suite was never re-run | Per-suite status table with exact command / deadline / exit / assertion count; the integration suite is re-run on the final tree and its own log is shipped | `IMPLEMENT_REVIEW_FIX_20261022.md`, package |
| — | "3 real bugs found and fixed" overstated the count | Corrected to **2 product/config defects + 1 test defect** | `OVERNIGHT_RESULT.md`, `FINDING_CLOSURE.md` |
| E | Tunnel assumed reserved/paid TCP endpoints are mandatory and that the hostname embeds the port | Corrected against the installed tool and current provider documentation, with citations; hostname-vs-port separation recorded; account-specific entitlement kept as an explicit unknown; smallest entitlement check delivered; no purchase, no login, no token inspection, no public listener | `mosquitto/scripts/tunnel.sh`, `mosquitto/RUNBOOK.md` |

---

## 2. Per-suite results (filled in as they run)

| Suite | Command | Deadline | Exit | Assertions | Log |
|---|---|---|---|---|---|
| Flow functions | `node evidence/W07/function-tests.js nodered/mypet-flow.json` | — | **0** | **64 pass / 0 fail** | `evidence/W07/logs/flow-tests.log` |
| Destructive guard | `evidence/W07/test-mqtt-guard.sh` | 120 s (child 10–20 s) | **0** | **21 / 0** | `evidence/W07/logs/test-mqtt-guard-run.log` |
| Dashboard security | `evidence/W07/test-dashboard-security.sh` | 300 s (measured ~150 s) | **0** | **51 / 0**, incl. 2 negative controls | `evidence/W07/logs/test-dashboard-security-run.log` |
| Firmware host + invariants | `evidence/W07/test-firmware.sh` | 240 s | **0** | **23 / 0** (43 host + 23 invariant) | `evidence/W07/logs/test-firmware-run.log` |
| Provisioning | `evidence/W07/test-provision.sh` | 600 s | **0** | **55 / 0** | `evidence/W07/logs/test-provision-run.log` |
| Build (PlatformIO + CA header) | `evidence/W07/test-build.sh` | 600 s | **0** | **14 / 0** | `evidence/W07/logs/build-run.log` |
| Broker matrix (isolated, destructive) | `evidence/W07/test-broker-matrix.sh` | 600 s | **0** | **22 / 0** (matrix itself 16/16) | `evidence/W07/logs/matrix-run-REVIEWFIX-20261022.log` |
| **Staging integration** | `evidence/W07/test-staging.sh` | 600 s (measured **206 s**) | **0** | **59 / 0**, **0 skipped** | `evidence/W07/logs/staging-run-REVIEWFIX-20261022.log` |

**8 of 8 suites green on one source tree.** That is the specific claim Review P2-4 said was not
true before, and it is now backed by a log per suite rather than an assertion about logs.

### 2.1 Repairs the tests themselves forced (found, not predicted)

| # | Defect found by running | Fix |
|---|---|---|
| T-1 | The shipped `mosquitto/dashboard/nginx.conf` declared `log_format` **inside** the `server` block. nginx refuses it (`"log_format" directive is not allowed here`), so the front would not start at all. | Moved the directive to the file's top level (http context when included from `conf.d`). The suite now starts the real rendered config, so this class of defect cannot ship again. |
| T-2 | `evidence/W07/test-mqtt-guard.sh` (unit output) shipped its own fallback `deadline_run`/`assert_eq`/`assert_contains` with **different argument orders** than the shared harness, so 18 of 21 assertions reported failure while printing `PASS`. A test that cannot fail cleanly is not evidence. | Replaced the fallback layer with a hard requirement on the shared harness and converted every call site to the harness's real API (`assert_eq <label> <expected> <actual>`). |
| T-3 | The same suite asserted the literal compose port `8443:8443`, but the shipped compose file intentionally uses `${MYPET_DASHBOARD_PORT:-8443}:8443` (the variable is real: `dashboard-up.sh` exports it). | Corrected the **assertion** (not the compose file) to check the LAN publication and the 8443 default. |

---

## 3. Evidence index (filled in as it is produced)

_Appended below._

---

## 4. Remaining blockers and human-only inputs

_Appended at the end._

---

## 3. Evidence index

| Kind | Where | What it proves |
|---|---|---|
| Fresh green logs (8) | `evidence/W07/logs/{flow-tests,test-mqtt-guard-run,test-dashboard-security-run,test-firmware-run,test-provision-run,build-run,matrix-run-REVIEWFIX-20261022,staging-run-REVIEWFIX-20261022}.log` | every suite on the final tree |
| **Historical failing logs, kept** | `evidence/W07/logs/historical-FAILED/` (staging ×3, matrix ×1, dashboard-security ×2, plus the 22/10 manual capture) | the defects were real; the tests were red before they were green |
| Harness case logs | `evidence/W07/logs/test-staging.log` (226 lines), `test-dashboard-security.log`, `test-broker-matrix.log` | machine-readable per-case record (this was silently `/dev/null` before N-5) |
| Positive scheduler proof | `staging-run-REVIEWFIX-20261022.log`: "the CLOCK scheduler published a feed command that an independent subscriber captured (1 message(s))", "every captured schedule command has a distinct requestId (1)" | P1-1 repair, positive case |
| **Negative control** (cron disabled) | same log: "with the cron disabled NO schedule-sourced command was captured (0)" + "the flow saw an online device status", "the device status was fresh", "no command was pending (the gate was open)" | the P1-1 assertion **can fail**, and the zero is not caused by a blocked flow |
| Broker-unavailable negative control | same log: "the authenticated Node-RED session is established before the negative control", "the staging broker is healthy again after the negative control", "the runtime reconnected to the broker after the negative control (1)" | P2-2 repair |
| Telemetry → runtime → UI | same log: "the flow runtime state contains the published telemetry sequence (4242)", `FOUND "62.5 %"`, then `FOUND "17.25 %"` / `FOUND "4343"` and "no longer shows the old level" | P2-3 repair: two values, real DOM |
| TZ contract | same log: "the effective runtime timezone is UTC", "maps to 07:00 in Asia/Ho_Chi_Minh", "maps to 18:00 in Asia/Ho_Chi_Minh" | P3-4 repair, computed not hardcoded |
| Dashboard security | `test-dashboard-security-run.log`: 401 without/with wrong credentials on `/ui/`, `/ui`, `/ui/manifest.json` **and** `/ui/socket.io/?EIO=4&transport=polling`; 200 with credentials incl. handshake body `0{`; 404 on `/flows`, `/auth/token`, `/settings`, `/nodes`, `/`; TLS rejects unknown CA and out-of-SAN names | P1-3 repair |
| Dashboard negative controls | same log: "NEGATIVE CONTROL protected front: … -> 401" vs "broken front: … -> 200", "negative control 2: the 401-without-credentials assertion fails on the broken config" | the security assertion can fail |
| Destructive guard | `test-mqtt-guard-run.log`: 21/21, incl. "the production target is refused with a non-zero exit", "with the override flag a non-disposable target is still refused", "the guard decision function has no docker side effect" | P3-3 / F-14 |
| Flow regressions | `flow-tests.log`: 64/64 incl. all `P3-2 …` and the new `STRUCT …` cases | P3-2 + N-1/N-2 |
| Firmware | `test-firmware-run.log`: 43 host cases + 23 invariants incl. the banner-drift guard | P2-1, P3-1 documentation |
| Isolation / cleanup | every suite log ends with its own cleanup; `docker ps -a` after the pass shows no `mypet-*` leftovers; `iot-nodered` still `Exited (137)` | owned resources were removed, shared ones untouched |

---

## 4. Cleanup verification

* After the pass: no `mypet-stg-*`, `mypet-onb-*`, `mypet-test-*`, `dash-*` container, network or
  volume remains (checked explicitly, listed below in the handover).
* `iot-nodered` was never started, stopped, restarted or modified; it is still `Exited (137)`,
  which the staging suite itself asserts.
* No `docker system prune`, no `pkill` of shared daemons, no wildcard removal. Only explicitly
  named, self-created resources were removed; the suites do it themselves in their `trap`.

---

## 5. New snapshot and candidate package

| Item | Value |
|---|---|
| Snapshot | `.agent/tasks/deadline-2026-10-22/snapshots/REVIEWFIX-20261022/` |
| Entries | **54** (`SHA256SUMS`), `shasum -a 256 -c` → **54/54 OK** |
| Manifest SHA256 | **not written here on purpose** — this report lives *inside* the snapshot, so naming the snapshot's own manifest hash would be circular (the manifest covers this file). The authoritative value is `.agent/tasks/deadline-2026-10-22/snapshots/REVIEWFIX-20261022/SHA256SUMS`; its hash is quoted in the handover message and in the package's `SNAPSHOT_SHA256SUMS.txt`. Verify with `shasum -a 256 SHA256SUMS` |
| Path mapping | `PATH_MAPPING.md` in the snapshot — 53 source pairs, verified identical |
| Builder | `.agent/tasks/deadline-2026-10-22/build-snapshot-reviewfix.sh` (refuses to overwrite) |
| Candidate package | `outputs/mypet-reviewfix-20261022-candidate/` — 72 files, `PACKAGE_MAPPING.md` 69 pairs verified identical |
| Package builder | `.agent/tasks/deadline-2026-10-22/build-candidate-reviewfix.sh` |
| **Prior snapshots unchanged** | `OVERNIGHT-20261022` = `80556eeb52e3d201093df08686a87faa181a12fc904b46f112b04bb26cbf643b` (32), `LOCAL-20261019` = `756998e42f73c8d8bb37080dd95b3d75336427a480401d7773423b3a268ecaa9` (19) — both re-verified |

### 5.1 Secret scan of the snapshot (exact, not "none found")

| Pattern | Result |
|---|---|
| `BEGIN … PRIVATE KEY` | 1 hit, `report/OVERNIGHT_RESULT.md` — prose describing the scan |
| real bcrypt hash | 0. `mosquitto/dashboard/htpasswd.example` has a **commented, inert placeholder** (`# mypet:$2y$04$PLACEHOLDER…`) |
| `$7$` | 6 hits, all in `report/OVERNIGHT_RESULT.md` (its own table) |
| `health.opts` / `passwd` content | 0 |
| `ca_cert.h` (generated) | absent |
| `mosquitto/private/` | absent |

---

## 6. Remaining blockers and human-only inputs

**Blocking the next step (Review, not Implement):** independent delta review of
`785fc844…` — specifically (a) that all ten Review §7 items are genuinely closed, (b) that the two
newly found flow defects (N-1 single-output `inject`, N-2 non-existent `ui_select`) are fixed
without regression, and (c) that the dashboard front opens no editor path before anything is
published to the LAN.

**Human-only inputs (nothing here is a technical gap):**

1. Type the 7 real MQTT passwords into `./scripts/provision.sh` (no real account exists yet).
2. Choose a **separate** dashboard credential for `dashboard-up.sh htpasswd`.
3. Decide whether to publish 8443 on the LAN — after the delta review.
4. Check the ngrok account for a payment method on file and a TCP Address
   (`docs/TUNNEL_FEASIBILITY.md` §5). **Nothing was purchased.**
5. Run Wokwi, record the demo video, photograph a real phone on the same Wi-Fi.
6. Fill the 24 missing BOM prices.

**Still Not run, and not claimed:** Wokwi compile/run, ESP32 TLS handshake, NTP, servo motion,
grams, real 07:00/18:00 firing, real phone, real credentials, flow import into `iot-nodered`,
public tunnel, LAN activation.

**This is not E2E PASS, not MANUAL PASS, and not an independently reviewed source.**
