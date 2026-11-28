# REVIEW_OVERNIGHT — independent delta review of OVERNIGHT-20261022

**Session:** Review (independent). **Date:** 22/10/2026. **Status:** first pass complete (static-first, bounded).
**Verdict up front:** the **source repair is substantially real and much better evidenced than LOCAL-20261019**, but **the automated staging suite is not green and cannot currently go green**, and **the phone-dashboard guidance is unsafe as written**. No E2E PASS, no MANUAL PASS, no provisioning PASS.

> Reading rules used here: *source repaired* ≠ *runtime proven*; a browser screenshot ≠ an integration assertion; a test that cannot fail is not evidence; a test that cannot pass proves nothing about the product.

---

## 0. Target identity and drift (verified before reviewing anything)

| Item | Value | Result |
|---|---|---|
| Snapshot | `.agent/tasks/deadline-2026-10-22/snapshots/OVERNIGHT-20261022/` | present |
| Entries | **32** | matches assignment |
| `SHA256SUMS` sha256 | `80556eeb52e3d201093df08686a87faa181a12fc904b46f112b04bb26cbf643b` | **matches** expected |
| `shasum -a 256 -c SHA256SUMS` | **32/32 OK** | verified independently |
| Baseline `LOCAL-20261019` | `756998e42f73c8d8bb37080dd95b3d75336427a480401d7773423b3a268ecaa9`, **19/19 OK** | unchanged, still intact |
| Snapshot → working tree | 11 mapped files checked byte-for-byte (`main.cpp`, `cmd_parser.h`, `feed_controller.h`, `mqtt_outbox.h`, `platformio.ini`, `README.md`, `diagram.json`, `wokwi.toml`, `mypet-flow.json`, `simulation/sketch.ino`, `simulation/diagram.json`) | **0 drift (all SAME)** |
| Candidate package | `outputs/mypet-deadline-20261022-candidate/` (56 files) | 12 spot-checked pairs (broker scripts/config/RUNBOOK, firmware headers, flow, simulation, docs, tools) → **all SAME** |

**Target drift: none detected.** I reviewed exactly the pinned revision.

### 0.1 Supporting files (outside the 32-file manifest) that I actually used

| File | Bytes | Note |
|---|---|---|
| `evidence/W07/logs/test-provision-run.log` | 2307 | final-pass log, 55 assertions |
| `evidence/W07/logs/test-firmware-run.log` | 2939 | 43 host + 17 invariant |
| `evidence/W07/logs/flow-tests.log` | 2960 | 36/36 |
| `evidence/W07/logs/build-run.log` | 814 | 14/14 |
| `evidence/W07/logs/matrix-run-final.log` | 2561 | matrix 16/16 + harness 20/20 |
| `evidence/W07/logs/staging-run.log` | 3219 | **earlier failing run: 27 assertions, 3 failures** |
| `evidence/W07/logs/staging-evidence-20261022.log` | 1215 | later **manual** browser/CLI capture |
| `evidence/W07/test-staging.sh` | 15820 | assertion source (must be identical to `tools/test-staging.sh` → **SAME**) |
| `evidence/W07/lib/harness.sh` | — | per-child process group + deadline (matches package `tools/lib/harness.sh`) |
| `outputs/.../shots/staging-dashboard-{desktop,phone-390x844}.png` | 69719 / 35059 | screenshots only |
| `OVERNIGHT_RESULT.md`, `FINDING_CLOSURE.md`, `MISSING_EVIDENCE.md` | — | claims under review |

`tools/*` in the package is byte-identical to `evidence/W07/*` for all 5 runners + `function-tests.js` + `lib/harness.sh` — so the shipped candidate **can** re-run the suites (good; this was not true of the LOCAL checkpoint).

---

## 1. Findings (priority order)

### P1-1 — The staging suite's scheduler assertion cannot detect a published command, and the fixed suite was never re-run

* **Files:** `evidence/W07/test-staging.sh:307-315` (the `SCHED_SEEN` loop + `assert_eq`), against `mosquitto/config/mosquitto.conf:25-29` (`log_type error/warning/notice/subscribe/unsubscribe` — **no** `debug`, no publish logging) and `:317-321` (`grep -c 'iotmypet27/feeder01/cmd'` for the "exactly one command" count).
* **Trigger:** run `test-staging.sh` against a correct system.
* **What happens:** the assertion greps the **broker log** for the literal topic `iotmypet27/feeder01/cmd`. Mosquitto logs a topic string at notice level only for **SUBSCRIBE/UNSUBSCRIBE** events, never for PUBLISH. The Node-RED flow only *publishes* to that topic (`out-cmd`); nothing in the flow, and nothing in `test-staging.sh` (it contains **zero** `mosquitto_sub` calls), subscribes to it.
* **Consequence:** the case is a **structural false negative** — it cannot pass for a correct system. It is also a false **positive** risk if any leftover subscriber exists (that is precisely what happened in the later manual capture, which used a real subscriber). Either way it is not a proof that a clock fired.
* **Evidence:**
  * `staging-run.log` → `FAIL the CLOCK scheduler produced a feed command on the broker (expected='1' actual='0')` while the TLS failures were also present.
  * `staging-evidence-20261022.log` → the same command **is** observed, but only because the operator ran a subscriber by hand: the log shows the payload then `Timed out`.
  * `matrix-run-final.log` contains **no** broker log lines mentioning any topic/publish (grep count 0), confirming publish is not logged at the configured level.
* **Interpretation note (required by the assignment):** the trailing `Timed out` in `staging-evidence-20261022.log` is `mosquitto_sub -W`'s **normal** exit after the deadline, *after* the message was printed. It is **not** a failed capture and must not be read as one. The defect is in the automated assertion, not in that capture.
* **Aggravating fact:** `OVERNIGHT_RESULT.md` §1.4 ("re-verification after the final edits") lists shell syntax, `node --check`, snapshot `cmp`, package `cmp`, provision, firmware, flow, build, broker-matrix — **`test-staging.sh` is absent**. So the only automated integration suite was **never re-run green on the final tree**, which is consistent with it still being red.
* **Correction to the report's own claim:** row 6 of §1.2 says "3 real bugs found and fixed". Of the 3 failures, **one root product defect** (Node-RED could not connect: wrong `ca` model + missing credentials + missing `servername`) and **one test defect** (this assertion). So "3 real bugs" overstates it; §1.2 should say *2 product/config defects + 1 test defect*.
* **Minimum fix:** replace the log-grep with a subscriber-based check that mirrors the manual capture — `mosquitto_sub -o <opts> -v -W <n> -t iotmypet27/feeder01/cmd` in the background, then assert the captured **payload** contains `"source":"schedule"` within one cron period; treat `mosquitto_sub` exit 27 as success; count *messages*, not log lines; add a negative control (no cron → no message) so the assertion is proven able to fail.

### P1-2 — `RUNBOOK.md` §5 is stale: it does not contain the two mandatory post-import steps the report points to

* **Files:** `mosquitto/RUNBOOK.md:85-94` (still the LOCAL-20261019 text: "Node-RED attachment (DOCUMENTED ONLY — not executed in this checkpoint)", only `docker network connect`, "Never restart/recreate Node-RED"), versus `OVERNIGHT_RESULT.md` §6: "**Two mandatory post-import steps** — copy the CA into the container; enter the `nodered` account (**RUNBOOK §5**)".
* **Trigger:** an operator (or the user) follows the report to the RUNBOOK to attach Node-RED.
* **Consequence:** the RUNBOOK has **no** import procedure, **no** CA-copy step, **no** credential-entry step, and never mentions the `tls-config` requirement that `ca` is a **file path** inside the container (`/data/certs/ca.crt`; the flow's own `info` text says so, and Node-RED reads it with `fs.readFileSync`). Following the RUNBOOK alone reproduces the exact failure in `staging-run.log` (`Connection failed to broker: iotmypet27-nodered-02@mqtts://…:8883`). F-12 (reopened as a documentation half) is therefore **not closed** for the shipped operator path.
* **Also missing:** the RUNBOOK still does not warn that `mqtt-test.sh` restarts and SIGKILLs the broker it points at (F-14 risk remains; see P3-3).
* **Minimum fix:** rewrite §5 with (a) `docker cp mosquitto/private/certs/ca.crt <container>:/data/certs/ca.crt`, (b) `tls-local` `ca = /data/certs/ca.crt`, `certType = files`, `servername = <broker DNS>`, (c) enter `nodered` + password in `brk-mypet27`, (d) `docker network connect … / disconnect` rollback, (e) one verification command (`docker logs … | grep 'connected'` plus an independent subscriber on `iotmypet27/feeder01/#`).

### P1-3 — Phone guidance recommends exposing an **unauthenticated** dashboard and the editor over plaintext HTTP on the LAN

* **Files:** `OVERNIGHT_RESULT.md` §6 ("change the port mapping to `0.0.0.0:1880:1880` …, then open `http://<LAN-IP>:1880/ui/` on the phone. Because `/ui` has no authentication, put an authenticating proxy in front **if you keep LAN access enabled**"), and §10 items 3 and 8 which push the user toward doing exactly that.
* **Trigger:** user follows §6 on a shared/home Wi-Fi.
* **Consequence (three distinct problems, one instruction):**
  1. **`/ui` is unauthenticated** — any device on the Wi-Fi sees feed level, device state and history. The staging run already observed this: `OBSERVED the dashboard /ui answers HTTP 200 without authentication (adminAuth does not protect /ui)`.
  2. **`/ui` is interactive** — the dashboard has "Cho an ngay" (feed now) and "Chay lich test" buttons, which publish a real command that the device acts on. So an unauthenticated LAN client can **feed the pet**, not merely watch.
  3. **`adminAuth` is Basic auth over plaintext HTTP** — binding `0.0.0.0:1880` also exposes the Node-RED **editor and admin API** (flow editing, `docker`-adjacent capabilities via exec nodes) with credentials in cleartext on the LAN, plus the deployment API. `adminAuth` alone is insufficient for that.
* **Requirement mismatch:** the assignment states the phone dashboard must not be delivered by exposing an unprotected service. The current instruction *is* the exposure; the proxy is optional and no proxy config is shipped.
* **Minimum fix (concrete, minimal):** keep `1880` on `127.0.0.1`; ship an authenticated front for `/ui` only — e.g. `caddy` service in the same compose with `reverse_proxy /ui* 127.0.0.1:1880` + `basicauth` (or mTLS), listening on `0.0.0.0:8443` with an internal-CA cert the phone trusts; document the CA install step. Until that exists, the report must say **"phone dashboard: not available; do not bind 0.0.0.0"** rather than offering it as a supported path.

### P2-1 — `firmware/README.md` documents a `wokwi-cli --expect-text` string the firmware no longer prints

* **Files:** `firmware/README.md:30` (`--expect-text "IoT Pet Feeder - Week 2 Device Prototype"`) vs `firmware/main.cpp:517` (`Serial.println("IoT Pet Feeder - V2 Networked Prototype")`).
* **Consequence:** the documented smoke command fails on a correct build, which reads as a firmware regression to the operator and wastes the first Wokwi session (the exact step that is still Not run).
* **Minimum fix:** update the string (and assert it in `test-firmware.sh` as a source invariant so it cannot drift again).

### P2-2 — A staging assertion can pass on `disconnected`

* **File:** `evidence/W07/test-staging.sh` → `assert_contains "node-red shows the broker connection" "connected" "$NRLOG"`.
* **Consequence:** substring match; `disconnected`, `Connection failed` (no), `not connected` all satisfy `grep 'connected'`. A broker that connects and immediately drops — or a log line saying "disconnected" — yields PASS. This is the assertion that was **red** in the failing run, so it matters that its fix is trustworthy.
* **Minimum fix:** match a positive, specific line (e.g. the mqtt-broker node name + `connected`, or assert the broker saw `u'nodered'` **and** the flow received a retained telemetry message) and add the negative control (`stop broker → assertion must fail`).

### P2-3 — "the imported flow is loaded" is a tautology; the uplink→dashboard assertion the comment promises does not exist

* **File:** `evidence/W07/test-staging.sh` — comment "The dashboard must have received the uplink … We check the flow side by asking the flow for its stored state", followed by `FLOWS="$(docker exec … cat /data/flows.json)"` and `assert_contains "the imported flow is loaded in node-red" "MyPet Feeder" "$FLOWS"`.
* **Consequence:** the assertion re-reads the file the script itself just copied — it cannot fail for any deployed flow. Nothing in the suite verifies that telemetry reached the flow, the gauge, or the chart; that evidence exists **only** as the two PNGs and the desktop text line in `staging-evidence-20261022.log`. This is the exact failure mode the assignment warns about ("do not label all integration tests green from screenshots/function tests alone").
* **Minimum fix:** inject a retained telemetry message, then assert on flow state via an authenticated admin API read of context (or a debug node writing to a file), plus a dashboard DOM assertion; the screenshot then only illustrates a passing assertion.

### P2-4 — No automated green integration run exists on the final tree

* **File:** `OVERNIGHT_RESULT.md` §1.2 row 6 (`test-staging.sh` → exit **1**) and §1.4 (the re-verification table **omits** `test-staging.sh`).
* **Consequence:** "all suites re-executed on the final tree, all green" (§1.1/§1.4) is true for 6 suites and **not** true for the integration suite. Compounded by P1-1, the integration suite is red for at least one reason that is a test defect, so this cannot be fixed by changing the product.
* **Minimum fix:** fix P1-1/P2-2/P2-3, then run `test-staging.sh` and ship the green log **with the run's own timestamp and the snapshot hash it ran against**. Report must state per-suite status instead of "all green".

### P3-1 — Outbox drop policy has no priority: an ACK can be dropped while telemetry keeps slots

* **File:** `firmware/mqtt_outbox.h` (`enqueue` returns false when full; the message is **dropped**) + `firmware/main.cpp:98` (`OUTBOX_CAPACITY = 8`) and `:179-180` (`OUTBOX full dropped topic=…`).
* **Consequence:** bounded and logged (correct for the timing requirement), but if the queue fills, a dropped `ack`/`completed` produces a **false timeout** at Node-RED — which then locks feeding for 30 min (P3-2). No ordering/priority rule is stated.
* **Minimum fix:** reserve slots per class (e.g. ACK priority, telemetry droppable), or document explicitly that an ACK may be lost under saturation and that the flow treats it as unknown.

### P3-2 — One ACK timeout blocks all feeding for up to 30 minutes with no operator acknowledgement path

* **File:** `nodered/mypet-flow.json` → `fn-build-cmd` (`unknownOutcome.length` ⇒ refuse) and `fn-sweep` (`RETAIN_MS = 1800000`, prune only terminal records older than 30 min).
* **Consequence:** after a single unknown outcome, manual button and both crons are refused with "Ket qua lenh truoc chua biet (timeout) - khong gui lai" until the record is pruned (~30 min). This is the **right** direction (no duplicate feeding, no auto-retry) but it is a silent meal-skipping mode with no human override. It is also not stated in `MISSING_EVIDENCE.md` or the runbook.
* **Minimum fix:** add an explicit operator "outcome checked — clear" action (a `ui_button` that moves the record to `acknowledged_unknown` and records who/when in history), and document the 30-min window as designed behaviour.

### P3-3 — `mqtt-test.sh` still restarts and SIGKILLs whatever container it is pointed at

* **File:** `mosquitto/scripts/mqtt-test.sh` (T13a `docker restart`, T13b `docker kill -s KILL`), now parameterised by `--container` (good) but with no warning when the target is the **production** `mypet-mqtt`.
* **Consequence:** the isolated run is now easy and the matrix is honest (see §2). The residual risk is operator error: pointing the matrix at the real broker destroys the running service and writes to production topics.
* **Minimum fix:** refuse to run against the container name `mypet-mqtt` unless `--i-know-this-restarts-the-broker` is passed, and print the warning in RUNBOOK §3.

### P3-4 — Schedule timezone: mapping is asserted, the underlying container-clock assumption is not

* **Files:** `nodered/mypet-flow.json` → `sched-morning` `0 0 * * *`, `sched-evening` `0 11 * * *` (UTC crontabs for 07:00/18:00 Asia/Ho_Chi_Minh), tab `info` documents the mapping, and `function-tests.js` asserts both the crontab values and the documented mapping (**good**, `PASS TZ the evening schedule fires at 11:00 UTC = 18:00 Asia/Ho_Chi_Minh`).
* **Residual gap:** correctness depends on the Node-RED container running with `TZ=UTC`. Nothing pins or asserts that: the staging proof rewrote the cron to `* * * * *` (TZ-independent), so no test exercises the real crontabs, and if the user's `iot-nodered` has `TZ` set (common) both feeds shift by 7 h. `MISSING_EVIDENCE.md` B-8 honestly records the missing real-clock test.
* **Minimum fix:** set `TZ=UTC` explicitly in the documented container env (or switch to `TZ=Asia/Ho_Chi_Minh` + `0 7`/`0 18`) and add an assertion that the runtime's effective TZ matches the one the crontabs assume.

### P3-5 — Sanitization claim is worded more strongly than the facts

* **Files:** `OVERNIGHT_RESULT.md` §4.3 "All logs and snapshots grepped for … `$7$` … **none found**"; `README.md:110` similar.
* **Fact:** the **package** contains `$7$` in 2 files and `BEGIN CERTIFICATE` in 3, all as **documentation text or test literals** (`README.md`, `REPORT_…`, `tools/function-tests.js:249`, `tools/test-provision.sh:68`, `firmware/ca_cert.h.example`). No private key, no real hash, no `health.opts` content — **no actual secret leak** (verified independently).
* **Minimum fix:** say "no secret material; the only matches are documentation/test literals in X, Y, Z" so the next auditor does not have to re-derive that.

---

## 2. F-01 … F-26 closure table (source verification vs runtime claim)

Legend: **S** = source closed and I read the code; **A** = closed with an assertion I read *and* whose log exists; **R** = runtime claim (Implement-only, I did not rerun); **N** = not run.

| ID | Prev | Status now | My basis (what I read) | Residual |
|---|---|---|---|---|
| F-01 | P0 | **A + R** | `provision.sh` `ensure_root()` (creates `certs/`, `log/`, `backups/`, `umask 077`) runs **before** `cp "$ROOT/ca.crt" "$ROOT/certs/ca.crt" \|\| die` | none for the reported defect |
| F-02 | P0 | **A + R** | `read_secret()` returns 1 on EOF/short read; `read_pw_twice` `die`s on EOF/empty/mismatch/<12 chars; echo restored. Log: `P04 EOF exit is non-zero`, `P04 EOF did not time out`, `P04 no passwd file was created`, P05/P06/P07 same shape — these assertions **can fail** | none |
| F-03 | P0 | **A + R** | `health.opts` generated from the same `HEALTH_PW` value used for the account; `P08 health.opts embeds the account password`, `P10/P11` runtime accept/reject | none |
| F-04 | P1 | **S** (+logic R) | `feed_controller.h:99-106` keeps `FEEDING` on sensor fault (W2 guard); `main.cpp:306` uses the controller | motion: **N** (Wokwi) |
| F-05 | P1 | **S** | ACK emitted *before* servo open (`feed_controller.h:191-200`); all publishes go through `mqtt_outbox.h`, drained only when not FEEDING (`main.cpp:470-475`, `541-545`) | timing: **N** |
| F-06 | P1 | **A + R** | `mqtt-test.sh:324-358` capture uses `-v` and greps the **topic**; `T13a-negative-control` proves the assertion can fail | none |
| F-07 | P1 | **A + R** | `mqtt-test.sh:193-222` proves isolation at **delivery time** with a control (`ISOLATED_SEEN=0` while `CONTROL_SEEN≥1`) and states that SUBACK is granted | none |
| F-08 | P1 | **S** | all five producers (`fn-event` out3, `fn-ack` out1, `fn-build-cmd` out1, `fn-sweep` out1, `fn-freshness` out1) return `{payload: rows}`; `tpl-history` consumes rows | runtime render: **N** |
| F-09 | P1 | **S + R(flow tests)** | deadline = `ttlMs + GRACE_MS(15 s)`; late ACK reconciled to `completed_after_timeout` (kept in history, `TERMINAL` set updated); `fn-build-cmd` refuses while unresolved/unknown/offline | see P3-2 for the 30-min lockout side effect |
| F-10 | P1 | **A** | `P02 fw-header` exit 0, `exactly one PEM block`, `no private key` | real build: Implement-only |
| F-11 | P1 | **S** | `simulation/libraries.txt` pinned to the same 3 versions; `test-firmware.sh` asserts `the Wokwi slice carries the same firmware source`; README no longer points at `test.mosquitto.org` (verified by grep) | Wokwi compile: **N** |
| F-12 | P1 | **PARTIAL — reopened as P1-2** | flow fixed: `tls-local` `ca = /data/certs/ca.crt`, `certType: files`, `verifyservercert: true`, `credentials: {}` (no secret in export, asserted by `SEC` tests) | **RUNBOOK §5 has no import/CA/credential steps** |
| F-13 | P2 | **A** | `ensure_root` → `mkpriv "$ROOT/log"`, `$ROOT/backups`; `P01 log/ created`, `P01 log mode 0700` | none |
| F-14 | P2 | **Partial** | matrix now parameterised (`--container`, `--root`, own port/project) and the re-run was genuinely isolated; **no** production guard/warning (§P3-3) | warning still missing |
| F-15 | P2 | **S** | invalid telemetry sets `levelValid=false`, `level=undefined`, returns the chart output `null`; `tpl-level` renders `SENSOR FAULT (invalid)` via `ng-if`, never a 0 % bar | on-screen: **N** (screenshot shows a valid 80 % state only) |
| F-16 | P2 | **S** | `const bool retained = (mqttClient.messageRetain() == 1);` + comment; invariant asserted | none |
| F-17 | P2 | **S** | `poll()` skipped while FEEDING (`main.cpp:541-545`), `wifiClient.setTimeout(1000)`, close deadline computed by pure `tick()` | timing: **N** |
| F-18 | P2 | **S + A** | `platformio.ini` pins platform 7.1.3 and all 3 libs; build asserts resolved versions | clean-cache rebuild: Implement-only |
| F-19 | P2 | **A + R** | `matrix-run-final.log` restore asserts "the restore verifies itself", marker present before / gone after | volume-name hardcode I did not re-check |
| F-20 | P2 | **A** | `broker.sh` resolves `MYPET_PRIVATE` absolute; RUNBOOK has one command; log `P14`; also fixed the nested `mosquitto/mosquitto/private` default | one residual stale section (§5, P1-2) |
| F-21 | P2 | **S** | device publishes retained `status` heartbeat (30 s) + LWT `{"state":"offline"}`; `fn-status`/`fn-status-age` set `statusStale`, and `fn-build-cmd` refuses when offline/stale | dashboard N |
| F-22 | P2 | **S** | `cmd_parser.h` requires JSON integers (`is<int64_t>()`), rejects floats/strings, `ttlMs ≤ 120000`, `issuedAt` required | none |
| F-23 | P3 | **S** (removed/neutralised) | `denied_pub()` no longer exists in `mqtt-lib.sh` | — |
| F-24 | P3 | **S** | verdicts now use v5 reason codes + delivery observation, not client warning strings | client-version coupling reduced |
| F-25 | P3 | **A** | `mkpriv()` is the single creation point; `P15` | none |
| F-26 | P3 | **S** | `no_time_sync` no longer consumes the requestId; contract documented in `feed_controller.h` | dedup-across-reboot limit documented, not testable here |

**Score:** 21 of 26 are closed by source I verified myself; F-06/F-07/F-01/F-02/F-03/F-13/F-19/F-20/F-25 additionally have assertions whose logic I read and whose logs exist. The two that are **not** closed are F-12 (documentation half → P1-2) and F-14 (guard half → P3-3).

---

## 3. Evidence reconciliation (what is actually green, and what is not)

The assignment asked me to reconcile `staging-run.log` (earlier) against `staging-evidence-20261022.log` (later) honestly.

| Claim | Source | My reading |
|---|---|---|
| Provisioning 55/55 | `test-provision-run.log` | **Plausible and well-formed.** Assertion names map 1:1 onto F-01/F-02/F-03/F-13/F-20/F-25; they assert exit codes, modes, "did not time out", "no passwd file was created" — the shapes that *can* fail. **Not rerun by me** (static-first; would need openssl + 7 throwaway passwords). |
| Firmware 43 host + 17 invariant | `test-firmware-run.log` | **Plausible.** The control logic really has moved to pure `feed_controller.h` + `mqtt_outbox.h` + `cmd_parser.h` and **is used by `main.cpp`** (imports at lines 8-10, `controller.tick()` at 528), so the harness exercises the production logic, not a copy. This is the single most convincing change of the run. **Not rerun.** |
| Flow 36/36 | `flow-tests.log` | **Plausible**, and includes the TZ mapping and the two "mandatory post-import steps" assertions — i.e. the flow *documents* its own operator steps. **Not rerun.** |
| Build 14/14, SUCCESS 8.53 s | `build-run.log` | Plausible; pins verified. **Not rerun** (no build on this machine by design). |
| Broker matrix 16/16 + harness 20/20 | `matrix-run-final.log` | **The strongest evidence in the package.** Isolated project/port/private root, and the harness asserts meta-properties: "the retained negative control ran", "the cross-device isolation case ran", "the matrix skipped no destructive case". F-06 and F-07 are genuinely closed. **Not rerun.** |
| Staging integration | `staging-run.log` → 27 assertions, **3 failures**, `RC=1`; then manual capture | **NOT GREEN.** §1.4 never re-runs `test-staging.sh`. Two of the three failures share one root cause (Node-RED TLS config): genuinely fixed in the flow (`ca` is now a file path, `certType: files`, `servername`, credentials entered at import) and demonstrated by hand. The third (scheduler) is a **test defect** (P1-1) and cannot be green as written. |
| Dashboard works | 2 PNGs + desktop text line in `staging-evidence-20261022.log` | **Manual evidence only.** The desktop line shows plausible live values (`80 % | IDLE | LIVE · seq 51 · uptime 201s | event low_food_enter | ACK … completed (ok) | device online`) and the history row order `cmd -> ack -> event -> blocked -> stale`, which is consistent with the F-08 fix. The phone line proves `innerWidth=390, scrollWidth=390, no horizontal overflow` — i.e. **layout**, not phone reachability. |
| "button → real MQTT command" and "clock cron → real `source:schedule` command" | `staging-evidence-20261022.log` | **Genuine captures** (a real subscriber saw the payloads with `source:"manual"` and `source:"schedule"`, then exited via `-W` → the trailing `Timed out` is an artifact of `mosquitto_sub`, not a failure). But they were produced **by hand**, not by a suite, and the scheduler one used a **one-minute** cron, not the 07:00/18:00 crontabs. |
| "all suites re-executed on the final tree, all green" | §1.1 / §1.4 | **Overstated.** True for 6 suites; the integration suite was not re-executed at all, and its scheduler case is red-by-construction. |

**Publication gap (minor):** the package ships `staging-evidence-20261022.log` but **not** `staging-run.log`. A third party opening the candidate sees only the good capture. `MISSING_EVIDENCE.md` covers the substantive gaps (B-1…B-10) honestly, but the failing run's log should ship too — a reviewer needs the failure to judge the fix.

### 3.1 Tests I ran myself vs logs I only inspected vs Not run

| Category | Detail |
|---|---|
| **Actually run by me (this pass)** | manifest verification (`shasum -c`, 32/32); baseline verification (19/19); snapshot→worktree `cmp` on 11 mapped files; package→worktree `cmp` on 12 pairs; `tools/` ↔ `evidence/W07/` `cmp` on 8 files; targeted `grep`/`diff`/JSON inspection of the flow, `provision.sh`, `mqtt-test.sh`, `test-staging.sh`, firmware headers, `platformio.ini`, `RUNBOOK.md`, `mosquitto.conf`; secret-marker scan of snapshot + package. |
| **Logs inspected only (Implement evidence)** | provision 55/55, firmware 17 harness + 43 host, flow 36/36, build 14/14, matrix 16/16 + harness 20/20, staging 27/3-fail, staging manual capture, 2 screenshots. |
| **Not run (and must stay Not run until someone does it deliberately)** | any full suite re-run; broker start/restart/SIGKILL; flow import; tunnel; LAN/phone exposure; Wokwi run/lint; device TLS handshake; NTP; servo motion; real provisioning with real passwords. |

I did **not** perform even the "one targeted reproduction" the assignment allows: the decisive questions here are structural (does the broker log publishes? does the RUNBOOK contain the steps?), and both are answerable from the pinned config and documents, so a 60 s reproduction would have added only cost.

---

## 4. Package reproducibility

| Question | Answer |
|---|---|
| Do the 27 shipped pairs match the working tree? | 12 of 12 spot-checked pairs **SAME** (broker 4/4, firmware 6/6, flow, simulation, docs 2/2, tools 2/2). Consistent with Implement's 27/27 claim; I did not enumerate all 27. |
| Can the recipient re-run the suites? | **Yes** — `tools/` ships all 5 runners + `function-tests.js` + `lib/harness.sh`, byte-identical to `evidence/W07/`. |
| Is the build layout correct? | **Yes** — `firmware/platformio.ini` + `wokwi.toml` describe the real project (`cd firmware/pet_feeder_esp32 && pio run`), libs pinned, `ca_cert.h` git-ignored at two levels, `ca_cert.h.example` is a placeholder only. |
| Is the generated-CA workflow sound? | **Yes** — `provision.sh fw-header` writes `ca_cert.h` from `private/certs/ca.crt` (which F-01's fix now guarantees exists), and `P02` asserts exactly one PEM block and no private key. |
| Private path / compose / volume | **Fixed** — `broker.sh` exports an absolute `MYPET_PRIVATE`; `provision.sh` default root no longer nests (`mosquitto/mosquitto/private`), `log/` + `backups/` created. |
| Wokwi slice dependencies | Correct (`libraries.txt` pinned to the same versions as `platformio.ini`); slice source is asserted identical to the firmware. Blocked only by P2-1 (stale `--expect-text`) and by the missing CA header if the user pastes the sketch without generating one — the README's step list should say so explicitly (it currently relies on the Wokwi project level). |
| Real secrets | **None found.** Private keys 0, password hashes 0, `health.opts` content 0 in both snapshot and package; the `$7$`/`BEGIN CERTIFICATE` hits are documentation/test literals (P3-5). |
| Honest gap register | `MISSING_EVIDENCE.md` is good work: 4 gate items (A-1…A-4) and 10 runtime items (B-1…B-10) with owners and closure evidence. It correctly refuses to claim Wokwi, phone, real accounts and 07:00/18:00 VN. |

**Verdict on reproducibility:** a competent operator with this package can rebuild the broker stack, run 6 of 7 suites, and reproduce every claim except the integration ones — provided P1-1/P1-2 are fixed first.

---

## 5. Tunnel review (§7 / `scripts/tunnel.sh`)

| Requirement | Status |
|---|---|
| Only MQTT/TLS is forwarded | **Yes** — explicit refusal of `1880` ("must never be tunneled") and `80|443`; no editor/dashboard route. |
| SAN/hostname match enforced | **Yes** — pre-flight compares the required `DNS:$HOST` against `private/certs/server.crt`, prints the exact re-issue command (`provision.sh --extra-san $HOST server-cert --force`), and refuses otherwise. |
| No plaintext credentials | **Yes** — the tunnel carries TLS end-to-end; credentials stay in the MQTT layer; nothing writes a password to argv. |
| Bounded startup/cleanup | **Yes** — `dry-run` mode, a recorded state dir + pid, `stop`, and a clear failure message when no endpoint is assigned ("reserved TCP address?"). |
| Public editor/dashboard accidentally exposed | **No** — by construction (port refusal). |
| **Reserved ngrok TCP address: necessary? available? purchased?** | **Necessary for a stable cert, and NOT verified as available.** Logic: an unreserved TCP tunnel gets a **new port per start**, and the hostname embeds the port, so the certificate SAN would have to be re-issued every run. That is a real constraint, so a reserved address (or a wildcard `DNS:*.tcp.ngrok.io` in the **private** CA, which is safe here because only this CA can issue) is genuinely useful. But **nothing in this run verified the account's plan entitlement**, and `§10 item 5` correctly asks the user to "reserve a TCP address on your ngrok account" — that is an **unresolved provider/account feasibility question**, not a user-approved paid dependency. Nothing was purchased. |
| Verdict | **Mechanism: sound and safely scoped. Feasibility: unresolved, and it is correctly left as a human/account input.** The report should state plainly "TCP reservations may require a paid plan; unverified" so the user is not surprised at the till. |

---

## 6. Separate verdicts (do not merge these)

| Area | Verdict | Basis |
|---|---|---|
| **Source repair (F-01…F-26)** | **Substantially PASS at source level** — 24 of 26 closed in source I read; F-12 reopened (docs half), F-14 partial | §2 |
| **Provisioning readiness** | **Source PASS, runtime Not verified by me.** The P0 trio (F-01/F-02/F-03) is genuinely fixed with assertions that can fail; still **no real accounts exist** (B-10) | §2, §3 |
| **Isolated integration (broker matrix)** | **PASS on Implement's log, isolated and well-asserted**; I did not rerun | §3 |
| **Node-RED staging integration** | **NOT PASS.** Suite red (3 failures), never re-run, 1 case cannot pass as written, uplink→dashboard unasserted | P1-1, P2-3, P2-4 |
| **Authenticated LAN phone dashboard** | **NOT READY, and the shipped guidance is unsafe** (`0.0.0.0:1880` exposes unauthenticated `/ui` + editor over plaintext HTTP) | P1-3 |
| **Tunnel / Wokwi E2E** | **NOT RUN.** Mechanism reviewed and acceptable; entitlement unresolved; no handshake, no NTP, no motion, no E2E | §5, §3.1 |
| **Submission docs** | **Mostly ready.** `REPORT_OVERNIGHT_RESULT`, `MISSING_EVIDENCE`, `DEMO_SCRIPT`, `STARTUP_SHUTDOWN_ROLLBACK`, `THIET_KE_3_PHAN`, `BOM_*` are honest about labels (3P/BOM mark dimensional/pricing assumptions; 24 prices unfilled rather than invented). Defects: stale RUNBOOK §5 (P1-2), stale `--expect-text` (P2-1), "all green" overstatement (P2-4), sanitization wording (P3-5) | §1, §4 |

---

## 7. Smallest concrete Implement follow-up (by ownership)

**Broker/ops owner**
1. `mosquitto/RUNBOOK.md` §5 — rewrite with the two mandatory post-import steps (CA file copy → `/data/certs/ca.crt`, `tls-config.certType=files`, `servername`, `nodered` credentials), the attach/rollback, and one verification command. (P1-2)
2. `mqtt-test.sh` — refuse to run against `mypet-mqtt` without an explicit override flag; mention it in RUNBOOK §3. (P3-3)

**Staging/test owner**
3. `test-staging.sh` — replace the log-grep scheduler proof with a **subscriber-based payload** assertion (treat exit 27 as success, count messages, add a no-cron negative control). (P1-1)
4. Same file — make `"connected"` specific and add the stop-broker negative control; implement the uplink→dashboard assertion the comment already promises. (P2-2, P2-3)
5. Re-run `test-staging.sh` on the final tree and ship **that** log; make §1.2/§1.4 state per-suite status instead of "all green". (P2-4)

**Firmware owner**
6. `firmware/README.md` — fix `--expect-text` to the real banner and add the missing "generate `ca_cert.h` before pasting into Wokwi" step; assert the banner string in `test-firmware.sh`. (P2-1)
7. Document (or fix) the outbox drop policy — ACK vs telemetry priority. (P3-1)

**Flow owner**
8. Add an explicit "outcome checked — clear unknown" operator action + document the 30-minute lockout window. (P3-2)
9. Pin `TZ=UTC` (or move to `TZ=Asia/Ho_Chi_Minh` with `0 7`/`0 18`) and assert the runtime's effective TZ. (P3-4)

**Dashboard/security owner (blocking the phone requirement)**
10. Ship an authenticated front for `/ui` only (TLS + basic auth or mTLS on e.g. `8443` → `127.0.0.1:1880`), keep `1880` loopback, and replace §6's `0.0.0.0:1880` advice with that path — or state plainly that the phone dashboard is unavailable until it exists. (P1-3)

**Boundary:** items 1-10 are source/doc/test work only. None of them requires provisioning, a tunnel, an import, or a device.

**What must NOT be done next:** do not open a tunnel, import the flow into `iot-nodered`, bind `0.0.0.0`, or provision real accounts until P1-2 and P1-3 are fixed — the operator steps as currently documented reproduce the staging failure and expose an unauthenticated control surface.

---

## 8. Limits of this review

* Static-first by design: I reran **no** suite, opened **no** tunnel, imported **no** flow, touched **no** container, provisioned **nothing**, and read **no** private credential.
* Implement's logs are treated as claims. Where I could check the *assertion logic* (provision, matrix, staging) I did so and say so; where the claim depends on a run I did not repeat, it is labelled Implement-only.
* Everything requiring a device, a browser, a phone, a real account or a clock at 07:00 remains **Not run**: Wokwi compile/run, TLS handshake from ESP32, NTP, servo motion, the F-04/F-05/F-17 timing proofs, real 07:00/18:00 VN firing, physical phone, real credentials.
* **No PASS is awarded for E2E, for manual/user acceptance, or for provisioning on the real machine.**

---

## 9. Bàn giao ngắn (tiếng Việt)

**Chặn (blocker) — cần sửa trước khi làm bước vận hành nào:**
1. **P1-1** `test-staging.sh`: assertion "lịch chạy" grep log broker tìm topic, nhưng Mosquitto **không log PUBLISH** ở mức notice (chỉ log SUBSCRIBE) ⇒ ca này **không thể PASS** với hệ thống đúng. Bộ staging đã **không được chạy lại** trên cây cuối (bảng §1.4 thiếu hẳn `test-staging.sh`), nên "tất cả xanh" là **chưa đúng**. Cách sửa: dùng subscriber bắt **payload** `"source":"schedule"`, coi exit 27 là thành công, thêm ca âm (không cron ⇒ không có lệnh).
2. **P1-2** `RUNBOOK.md` §5 vẫn là bản cũ ("DOCUMENTED ONLY", chỉ `docker network connect`), **không có** 2 bước bắt buộc (copy CA vào container + nhập tài khoản `nodered`) mà báo cáo §6 bảo "xem RUNBOOK §5" ⇒ làm theo RUNBOOK là tái hiện đúng lỗi TLS trong `staging-run.log`.
3. **P1-3** Hướng dẫn điện thoại đang khuyên đổi sang `0.0.0.0:1880` ⇒ mở `/ui` **không xác thực** và cả **editor Node-RED qua HTTP thường** ra Wi-Fi. `/ui` có nút "Cho ăn ngay" nên người khác trong Wi-Fi có thể **cho mèo ăn**. `adminAuth` không bảo vệ `/ui` và không đủ cho editor.

**Bước an toàn tiếp theo:** Implement sửa 10 mục §7 (chỉ source/doc/test), rồi chạy lại **duy nhất** `test-staging.sh` và gửi log xanh kèm hash snapshot; Review xác nhận lần hai.

**Phần cần chính bạn (chỉ người mới làm được):**
- Gõ 7 mật khẩu thật cho `./scripts/provision.sh` trên máy bạn (chưa có tài khoản thật nào).
- Quyết định phạm vi điện thoại: giữ loopback (an toàn) **hoặc** đồng ý dựng proxy có xác thực — **không** bind `0.0.0.0` như hướng dẫn hiện tại.
- Kiểm tra tài khoản ngrok của bạn có **reserved TCP address** hay phải trả phí (chưa mua gì).
- Chạy Wokwi + quay video, và chụp màn hình **điện thoại thật** cùng Wi-Fi.
- Điền 24 giá BOM còn thiếu.

**Không đổi:** kiến trúc laptop-only (D-13/D-14) giữ nguyên; không VPS/24-7; tắt máy là hệ thống dừng.

---

*End of report. Written by the independent Review session; no implementation, test, package or snapshot file was modified, and no service was started.*
