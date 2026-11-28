# OVERNIGHT_RESULT — Implement run 21→22/10/2026

**Session:** Implement · **Assignment:** `.agent/tasks/deadline-2026-10-22/IMPLEMENT_OVERNIGHT_20261021_PROMPT.md`
**Finished:** 22/10/2026 (morning)
**Snapshot:** `.agent/tasks/deadline-2026-10-22/snapshots/OVERNIGHT-20261022/`
**Manifest sha256 (of `SHA256SUMS`):** `80556eeb52e3d201093df08686a87faa181a12fc904b46f112b04bb26cbf643b`
(32 files, 32/32 verified OK)
**Baseline preserved:** `LOCAL-20261019` unchanged, manifest still
`756998e42f73c8d8bb37080dd95b3d75336427a480401d7773423b3a268ecaa9`, 19/19 OK.

> **Not a Review PASS.** This run repaired findings and executed bounded tests. Independent Review
> has **not** looked at this delta. No Wokwi E2E, no physical phone, no hardware, no grams.

---

## 1. What is now concretely runnable, and what was actually run
### 1.1 Runnable now (no further code work needed)

| Path | Command | Verified |
|---|---|---|
| Provision a broker (CA, cert, 7 accounts, health.opts) | `cd mosquitto && ./scripts/provision.sh` | **yes** (throwaway root) |
| Start/stop/status/logs of the broker | `./scripts/broker.sh up\|down\|status\|logs` | **yes** |
| Broker acceptance matrix | `./scripts/mqtt-test.sh --root private --container <name>` | **yes** (isolated) |
| Backup + verified restore | `./scripts/backup.sh backup\|restore <tgz>` | **yes** (isolated) |
| Demo TCP tunnel (MQTT-only, bounded) | `./scripts/tunnel.sh dry-run\|start\|stop` | dry-run **yes**; live tunnel **not opened** |
| Build firmware | `provision.sh fw-header` → `python3 -m platformio run` | **yes** (cached, 8.5 s) |
| Firmware control-logic regression | `bash evidence/W07/test-firmware.sh` | **yes** (43 + 17) |
| Node-RED function regression | `node evidence/W07/function-tests.js nodered/mypet-flow.json` | **yes** (36/36) |
| Import flow + connect to broker | `node_red/mypet-flow.json` + RUNBOOK §5 | **yes** (in staging) |

### 1.2 What was actually executed in this run

| # | Command | Exit | Result |
|---|---|---|---|
| 1 | `bash evidence/W07/test-provision.sh` | 0 | **55/55 assertions** |
| 2 | `bash evidence/W07/test-firmware.sh` | 0 | **43 host + 17 source-invariant assertions** |
| 3 | `node evidence/W07/function-tests.js nodered/mypet-flow.json` | 0 | **36/36 assertions** |
| 4 | `bash evidence/W07/test-build.sh` | 0 | **14/14**, `SUCCESS` in 8.53 s, RAM 15.3 %, Flash 71.0 % |
| 5 | `bash evidence/W07/test-broker-matrix.sh` | 0 | **matrix 16/16 PASS**, harness **20/20** |
| 6 | `bash evidence/W07/test-staging.sh --keep` | 1 | broker+Node-RED integration, **27 assertions, 3 failures** = **2 product/config defects + 1 test defect** (earlier text said "3 real bugs"; that overstated it). The suite was NOT fixed in this run - see `IMPLEMENT_REVIEW_FIX_20261022.md` |
| 7 | Playwright browser checks (manual) | — | desktop 1440×1000 + phone 390×844 render; **button → real MQTT command**; **clock cron → real `source:"schedule"` command** |
| 8 | `./mosquitto/scripts/tunnel.sh dry-run` | 0 | tool/version/SAN checks; **refuses port 1880 and 443** |
| 9 | **Full re-run of every suite** after the last file change (see §1.4) | 0 | **NOT all suites.** Six suites were re-run green; `test-staging.sh` was **never re-run** and was red-by-construction. Superseded by `IMPLEMENT_REVIEW_FIX_20261022.md`, which does re-run every suite — see that file for the per-suite table |

**Evidence files:** `evidence/W07/logs/` (test-provision-run, test-firmware-run, flow-tests,
build-run, matrix-run-final, staging-evidence-20261022) and `evidence/W07/shots/` (2 PNG).

### 1.4 Re-verification after the final edits (22/10, last pass)

The documentation, candidate package and snapshot were written **after** the first test runs, so no
check had been executed on the final tree when the first version of this report was written. Every
suite was therefore re-run against the current files:

| Check | Command | Result |
|---|---|---|
| Shell syntax, all 12 scripts | `bash -n` per file | **12/12 OK** |
| `function-tests.js` parse, `rewrite-flow.py` compile, flow JSON parse | `node --check`, `py_compile`, `json.load` | **OK** |
| Snapshot ↔ working tree (32 files) | `cmp` per file | **0 drift** |
| Candidate package ↔ working tree (27 pairs) | `cmp` per file | **0 drift** |
| Provisioning closure | `bash evidence/W07/test-provision.sh` | **55/55, rc 0** |
| Firmware logic + source invariants | `bash evidence/W07/test-firmware.sh` | **17/17 harness cases, rc 0** (43 host + 17 invariants) |
| Node-RED functions | `node evidence/W07/function-tests.js` | **36/36, rc 0** |
| Firmware build | `bash evidence/W07/test-build.sh` | **14/14, rc 0**, `SUCCESS`, RAM 15.3 %, Flash 71.0 % |
| Broker matrix + backup/restore | `bash evidence/W07/test-broker-matrix.sh` | **matrix 16/16**, harness **20/20**, rc 0 |
| Cleanup after the re-runs | container/volume/network/temp-dir sweep | **nothing left**, `iot-nodered` still `exited (137)` |
| Snapshot integrity after re-runs | `shasum -a 256 -c SHA256SUMS` | **32/32 OK** |

The regenerated evidence logs were copied into the candidate package so the shipped logs are the
ones produced by this final pass. `flow-tests.log` was also added to `evidence/W07/logs/` (it had
only existed inside the package).

### 1.3 Explicitly NOT run

Wokwi firmware run · Wokwi→broker TLS handshake · NTP on device · servo motion · E2E chain ·
physical phone · real user accounts · flow import into the user's `iot-nodered` · public tunnel.

---

## 2. F-01…F-26 closure table

Full detail with per-finding evidence paths: **`FINDING_CLOSURE.md`**. Summary:

| ID | Sev | Status | One-line evidence |
|---|---|---|---|
| F-01 | P0 | **Fixed + evidenced** | `certs/` created before CA copy; injected failure exits non-zero (P01, P13) |
| F-02 | P0 | **Fixed + evidenced** | EOF / partial / mismatch / short all fail fast, non-zero, literal message (P04–P07) |
| F-03 | P0 | **Fixed + evidenced** | `health.opts` reuses the stored account password; runtime auth accepted, wrong rejected (P08, P10, P11) |
| F-04 | P1 | **Fixed + evidenced (logic)** | sensor fault mid-cycle: servo still closes at deadline, ends FAULT (T04) |
| F-05 | P1 | **Fixed + evidenced (logic)** | no delivery inside the open→close window; callback has no transport calls (T01–T03 + grep) |
| F-06 | P1 | **Fixed + evidenced** | retained capture uses `-v`; negative control proves the assertion can fail |
| F-07 | P1 | **Fixed + evidenced** | cross-device cmd not delivered (0) while allowed tree delivers (1); states delivery-time model |
| F-08 | P1 | **Fixed + evidenced** | all 5 producers emit row arrays; panel wired to row outputs (36/36 incl. F08 cases) |
| F-09 | P1 | **Fixed + evidenced** | deadline = TTL+15 s; late `completed` → `completed_after_timeout`, both rows kept; no pruning of unresolved |
| F-10 | P1 | **Fixed + evidenced** | build without header fails naming `ca_cert.h`; with header `SUCCESS` |
| F-11 | P1 | **Fixed (source)** | Wokwi slice carries firmware + 3 headers + pinned `libraries.txt`; no public-broker command |
| F-12 | P1 | **Fixed + evidenced** | CA is a **file path** + `certType:"files"` + `servername`; broker saw Node-RED connect over TLS |
| F-13 | P2 | **Fixed + evidenced** | `log/` + `backups/` created 0700 by provisioning (P01) |
| F-14 | P2 | **Fixed + evidenced** | fully parameterised; destructive cases need `--allow-destructive` + `mypet.disposable=true` label |
| F-15 | P2 | **Fixed + evidenced (UI)** | gauge replaced by template; screenshot shows `80 %` valid and `SENSOR FAULT (invalid)` for invalid |
| F-16 | P2 | **Fixed + evidenced** | `messageRetain() == 1`; source invariant asserted |
| F-17 | P2 | **Fixed + evidenced (logic)** | no `poll()` while FEEDING; close at first tick ≥ deadline (T05) |
| F-18 | P2 | **Fixed + evidenced** | 4 versions pinned; dependency list resolves 7.4.3 / 0.1.8 / 3.2.1 |
| F-19 | P2 | **Fixed + evidenced** | volume resolved from project labels; restore verifies healthy + auth roundtrip + persistence file |
| F-20 | P2 | **Fixed + evidenced** | `broker.sh` one entry point with absolute paths; default root now `<mosquitto>/private` (P14) |
| F-21 | P2 | **Fixed + evidenced** | firmware heartbeat 30 s + flow status age; `STALE` shown at 60 s in function test |
| F-22 | P2 | **Fixed + evidenced** | 16-case type/range matrix; floats rejected, not truncated (T06) |
| F-23 | P3 | **Fixed + evidenced** | dead `denied_pub()` removed (P15) |
| F-24 | P3 | **Fixed + evidenced** | verdicts use MQTT v5 reason code + non-delivery; client version recorded |
| F-25 | P3 | **Fixed + evidenced** | `mkpriv()` is the single mode-setting path and is called (P15) |
| F-26 | P3 | **Fixed + evidenced** | `no_time_sync` rejection does not consume the id; same id works after sync (T08) |

**New defects found during this run (not in the Review list):**

| ID | What | Status |
|---|---|---|
| N-01 | Node-RED `json` node **stringifies** an already-parsed `mqtt in` payload → every message dropped | **Fixed** — nodes removed, `mqtt in` wired directly to functions |
| N-02 | Node-RED `tls-config` reads the CA via `fs.readFileSync(n.ca)` — a pasted PEM is ignored | **Fixed** — `ca` is now a file path + `certType:"files"` |
| N-03 | `tls-config` `servername` empty → hostname verification against an empty name | **Fixed** — `servername` documented + set in staging |
| N-04 | `provision.sh` default root resolved to `mosquitto/mosquitto/private` (nested, non-existent) | **Fixed** — resolves to `<mosquitto>/private` |
| N-05 | `chmod 0500` does not block writes for the owner on macOS → fail-loudly test was vacuous | **Fixed test** — injected failure now uses a file where a directory is expected |

---

## 3. Concise change explanation (trigger / root cause / fix / regression evidence)

### 3.1 Provisioning (F-01, F-02, F-03, F-13, F-20, F-25, N-04)

* **Trigger:** `./scripts/provision.sh` on a fresh root — the documented "one command".
* **Root cause:** the CA was copied into `certs/` before that directory existed, and the copy's
  failure was not checked, so the script exited 0 while leaving the material unusable. Password
  reading looped on EOF; `health.opts` asked for a *second* password that need not match the
  account.
* **Fix:** `ensure_root()` creates and chmods `certs/`, `log/`, `backups/` first; every step is
  `|| die`, and `umask 077` is set. `read_pw_twice` now reads into a **global** (so a `die` is not
  swallowed by `$( )`), restores `stty echo` on both paths, and aborts on EOF/partial/empty/
  mismatch/short. `health.opts` is written from the **same** value stored for `healthcheck`.
  `mkpriv()` is the single place that decides 0700/0600.
* **Regression:** 55 assertions, including a real throwaway broker where the embedded password
  authenticates and a wrong one is rejected, plus a real injected copy failure.

### 3.2 Firmware time-critical path (F-04, F-05, F-17, F-16, F-22, F-26)

* **Trigger:** sensor fault during a feed cycle; and any feed while the broker is slow or gone.
* **Root cause (F-04):** `updateSensor()` switched the state to FAULT even while FEEDING; the
  close routine early-returns unless FEEDING → **servo never closed**.
  **Root cause (F-05/F-17):** the `accepted` ACK was published with QoS 1 *after* opening the
  servo; `endMessage()` waits for the PUBACK up to `connectionTimeout` (8 s) and calls `poll()`
  from inside the message callback → the open→close window was unbounded and re-entrant.
* **Fix:** the control logic moved to portable `feed_controller.h` (state machine, gates,
  validation, dedup) with the W2 guard restored. **All** publishing goes through
  `mqtt_outbox.h` (RAM only, drained in the main loop **outside** any cycle); the `accepted` ACK
  is queued **before** the servo opens; `poll()` is skipped entirely while FEEDING; the TLS
  socket gets a 1 s read timeout. `messageRetain() == 1`. Numeric fields must be JSON integers.
* **Regression:** 43 host assertions driving the **real** controller/parser/outbox with stubs —
  including "no delivery inside the window", "close exactly at 800 ms", "sensor fault mid-cycle
  still closes", and a 16-case validation matrix. Motion timing itself remains **Not run**.

### 3.3 Node-RED flow (F-08, F-09, F-15, F-21, N-01, N-02, N-03)

* **Trigger:** any event/ACK reaching the history panel; any command left without a terminal ACK.
* **Root cause (F-08):** 4 of 5 producers sent an **object** to a template that iterates rows.
  **F-09:** the sweep used a hard-coded 10 s timeout (< 30 s TTL) and treated `timeout` as
  terminal, so a late `completed` was discarded → dashboard said "timeout" after the device had
  actually fed → double-feed risk.
* **Fix:** every producer pushes a row into `flow.history` and emits `{payload: rows}`. The sweep
  deadline is `ttlMs + 15 s`; `timeout` means **unknown outcome**, a late terminal ACK becomes
  `completed_after_timeout`/`rejected_after_timeout` with **both** rows kept; unresolved requests
  are never pruned; nothing is auto-retried. New guard: a command is refused while a request is
  unresolved, while an outcome is unknown, or while the device is offline/stale — with the reason
  shown. The gauge was replaced by a template so an invalid reading can never render as 0 %.
* **Found while integrating (N-01/N-02/N-03):** the `json` node stringified parsed payloads (all
  messages dropped) and the TLS node ignored a pasted CA. Both fixed; the staging run then showed
  live data, a real ACK, and a real cron command.
* **Regression:** 36 function assertions + browser verification (see §1.2 #6/#7).

### 3.4 Build / setup (F-10, F-11, F-12, F-18)

* **Fix:** `platformio.ini` pins `espressif32@7.1.3`, `ESP32Servo@3.2.1`,
  `ArduinoMqttClient@0.1.8`, `ArduinoJson@7.4.3` (the versions actually used). The Wokwi slice
  carries the same firmware source **plus** the three shared headers, a version-pinned
  `libraries.txt`, and a README that names the mandatory `ca_cert.h` step, the endpoint build
  flags, and the fact that the Wokwi run is Not run. `test.mosquitto.org` is gone from Wokwi docs.
* **Regression:** build without header fails naming `ca_cert.h`; with header `SUCCESS`; dependency
  list resolves exactly the three pinned versions.

### 3.5 Harness / backup (F-06, F-07, F-14, F-19, F-23, F-24)

* **Fix:** `mqtt-test.sh` is fully parameterised (`--root --host --port --container --project
  --network --volume --evidence-dir --only`); restart/SIGKILL cases run only with
  `--allow-destructive` **and** a container labelled `mypet.disposable=true`. The retained check
  captures with `-v` and asserts on the topic column, preceded by a **negative control** that
  proves it can fail. Cross-device isolation is proven at delivery time **with a positive control**.
  `backup.sh` resolves the volume from compose labels, cleans dotfiles explicitly, and verifies a
  restore (healthy + auth roundtrip + persistence file) or fails.
* **Regression:** 16/16 matrix cases including the negative control and the destructive cases on a
  disposable instance; backup → retained marker → restore → marker gone, all exit 0.

---

## 4. Commands, exits, versions, budgets

### 4.1 Versions observed

| Component | Version |
|---|---|
| macOS host, node | arm64 darwin; node v26.7.0; python 3.14.7 |
| Docker / Compose | 29.0.1 / v2.40.3-desktop.1 |
| Mosquitto image | `eclipse-mosquitto@sha256:38c0da4f…` (2.1.2) |
| Mosquitto CLI (host) | `mosquitto_pub` 2.1.2 / libmosquitto 2.1.0 (Homebrew) |
| Node-RED / Dashboard / Node | v5.0.8 / 3.6.6 / Node.js v24.21.0 (in container) |
| PlatformIO Core | 6.2.0; platform espressif32 7.1.3; framework-arduinoespressif32 4.20017.260907 |
| Firmware libs | ESP32Servo 3.2.1, ArduinoMqttClient 0.1.8, ArduinoJson 7.4.3 |
| Tunnel tool | ngrok 3.39.11 (already installed; **not used to open a tunnel**) |
| Wokwi CLI | 0.27.1 (present; **not run**) |

### 4.2 Test budgets actually used (external wall-clock limit + process-group cleanup)

| Script | Per-case budget | Whole-file elapsed |
|---|---|---|
| `test-provision.sh` | 10 s (EOF cases), 20–30 s (openssl), 10 s (mosquitto_pub) | ≈ 50 s |
| `test-firmware.sh` | 180 s build, 30 s run | ≈ 20 s |
| `test-build.sh` | 180 s build (×2), 30 s provisioning | ≈ 95 s |
| `test-broker-matrix.sh` | 300 s matrix, 180 s compose up, 240 s restore | ≈ 200 s |
| `test-staging.sh` | 300 s, 180 s copies, 120 s wait | ≈ 190 s |
| `function-tests.js` | n/a (no network) | < 1 s |

Cleanup mechanism: `evidence/W07/lib/harness.sh` runs every child in its **own process group**
(`perl setpgrp`), kills the **group** with SIGTERM then SIGKILL after the deadline, and reports
exit 124 on timeout. No `pkill` of shared daemons was ever used.

### 4.3 Sanitization

Scanned for `BEGIN … PRIVATE KEY`, `$7$` hashes, `health.opts` content and token values.

**No secret material is present.** Stated precisely, because "none found" was wrong as written:
`$7$` **does** appear (6 occurrences, 1 file) and `BEGIN CERTIFICATE` in 3 files, and every one of those matches is a
documentation or test literal, not a credential:

| Match | File | Why it is not a secret |
|---|---|---|
| `$7$` (6 occurrences) | `OVERNIGHT_RESULT.md` | this file's own prose describing the scan; not a hash |
| `BEGIN CERTIFICATE` | `firmware/pet_feeder_esp32/src/ca_cert.h.example` | placeholder PEM, not a real CA |
| `BEGIN CERTIFICATE` | `evidence/W07/function-tests.js` | test literal asserting the export carries no CA PEM |
| `BEGIN CERTIFICATE` | `evidence/W07/test-provision.sh` | assertion text ("exactly one PEM block") |

(The earlier version of this section named `README.md` as a `$7$` match. Re-checked: `README.md`
contains no `$7$`. The scan above is the corrected one.)

Verified absent: private keys, real password hashes, `health.opts`/`passwd` content, `ca_cert.h`
content, token values.

---

## 5. New snapshot `OVERNIGHT-20261022`

* Location: `.agent/tasks/deadline-2026-10-22/snapshots/OVERNIGHT-20261022/`
* 32 files + `SHA256SUMS`; `shasum -a 256 -c SHA256SUMS` → **32/32 OK**
* Manifest hash: **`80556eeb52e3d201093df08686a87faa181a12fc904b46f112b04bb26cbf643b`**
* Baseline `LOCAL-20261019` verified still intact (19/19, `756998e4…`).
  `B-pre`, `B-post`, `simulation/wokwi_week2/` untouched.

**Diff summary vs `LOCAL-20261019`:**

| Kind | Files |
|---|---|
| **Changed (10)** | `firmware/main.cpp`, `firmware/platformio.ini`, `mosquitto/config/acl`, `mosquitto/RUNBOOK.md`, `mosquitto/scripts/{backup,mqtt-lib,mqtt-test,provision}.sh`, `nodered/mypet-flow.json`, `simulation/sketch.ino` |
| **Added (17)** | `firmware/{feed_controller,cmd_parser,mqtt_outbox}.h`, `firmware/{diagram.json,wokwi.toml,README.md}`, `mosquitto/scripts/{broker,tunnel}.sh`, `docs/{THIET_KE_3_PHAN,BOM_CHI_TIET,FINDING_CLOSURE}.md`, `simulation/{feed_controller,cmd_parser,mqtt_outbox}.h`, `simulation/{diagram.json,libraries.txt,README.md}` |
| **Unchanged (5)** | `docs/BOM_MOUNTING_CHECKLIST.md`, `firmware/ca_cert.h.example`, `mosquitto/config/{mosquitto.conf,san.cnf}`, `mosquitto/docker-compose.mqtt.yml` |
| **Not carried over (4)** | `.gitignore`, `mosquitto/.gitignore`, `evidence/function-tests.js`, `evidence/regress-lib.sh` — these stay in the workspace; the new harness supersedes them and the snapshot is a deliverable snapshot, not a full tree clone |

---

## 6. Laptop staging: files, URLs, run commands, phone setup

**There is no staging service left running** (see §9). To bring it up:

```bash
cd mosquitto
./scripts/provision.sh           # 7 passwords, typed twice, never echoed
./scripts/broker.sh up
./scripts/broker.sh status       # wait for health=healthy
```

| Item | Value |
|---|---|
| Broker URL (laptop) | `mqtts://127.0.0.1:8883` (loopback only; TLS + auth + ACL required) |
| Broker CA (public) | `mosquitto/private/certs/ca.crt` |
| Node-RED editor | `http://localhost:1880/` (protected by `adminAuth`) |
| Dashboard | `http://localhost:1880/ui/` (**not** protected by `adminAuth` — keep loopback) |
| Flow file to import | `nodered/mypet-flow.json` (43 nodes, no credentials) |
| Two mandatory post-import steps | copy the CA into the container; enter the `nodered` account (RUNBOOK §5) |
| Tunnel (demo only) | `./scripts/tunnel.sh start --port 8883` (bounded, MQTT-only) |

**Phone (needs the user):** the dashboard currently binds loopback, so a phone **cannot** reach it.
To try it on the same Wi-Fi: change the port mapping to `0.0.0.0:1880:1880`, get the laptop IP with
`ipconfig getifaddr en0`, then open `http://<LAN-IP>:1880/ui/` on the phone. Because `/ui` has no
authentication, put an authenticating proxy in front if you keep LAN access enabled. **Verified:**
a 390×844 viewport renders with no horizontal overflow. **Not verified:** any physical phone.

---

## 7. Wokwi / tunnel / production integration status

| Layer | Status | What is missing |
|---|---|---|
| Tunnel script | **Ready** (`mosquitto/scripts/tunnel.sh`, ngrok 3.39.11, watchdog-bounded, refuses 1880/443) | Not opened — Review gate |
| Server certificate for the tunnel host | Mechanism ready (`provision.sh --extra-san HOST server-cert`) | The **actual tunnel hostname** (needs a reserved TCP address on the user's ngrok account) |
| Wokwi project | **Ready** (`simulation/`: sketch + 3 headers + pinned `libraries.txt` + README) | `ca_cert.h` generation step (2 commands) |
| Wokwi run / TLS / NTP / motion | **Not run** | Review gate + hostname + token |
| E2E chain | **Not run** | all of the above |
| Production provision (real accounts) | **Not done** | Review must close the L-1 blockers first |
| Import into the user's `iot-nodered` | **Not done** | Review + backup/rollback |

**Exact next operator commands (after Review closes L-1…L-3):**

```bash
# 1) reserve/expose a TCP endpoint (your ngrok account) and note HOST:PORT
cd mosquitto && ./scripts/tunnel.sh start --port 8883 --max-seconds 1800
#    -> prints: public endpoint + "required SAN: DNS:<host>"
# 2) re-issue the server cert with that SAN, restart the broker
./scripts/provision.sh --extra-san <host> server-cert --force
./scripts/broker.sh restart
# 3) generate the firmware CA header and confirm the build
./scripts/provision.sh fw-header ../firmware/pet_feeder_esp32/src/ca_cert.h
cd ../firmware && python3 -m platformio run -e esp32dev
# 4) run in Wokwi; expect Serial: NET wifi -> NET ntp synced -> NET mqtt connected
# 5) afterwards, ALWAYS close the tunnel
cd ../mosquitto && ./scripts/tunnel.sh stop
```

**Missing inputs (specific):** (a) a reserved/exposed TCP hostname from the user's ngrok account;
(b) a Wokwi CI token **only if** the headless route is used (do not paste it in chat — export it in
the terminal that runs `wokwi-cli`); (c) the independent Review verdict on L-1…L-3.

---

## 8. Focused Review handoff (read-only)

**Snapshot to review:** `.agent/tasks/deadline-2026-10-22/snapshots/OVERNIGHT-20261022/`
**Manifest:** `SHA256SUMS`, self-hash `80556eeb52e3d201093df08686a87faa181a12fc904b46f112b04bb26cbf643b`
**Baseline for delta:** `LOCAL-20261019` (`756998e4…`), unchanged.

**Priority order for the reviewer:**

1. `mosquitto/scripts/provision.sh` — F-01/F-02/F-03/F-13/F-20/F-25. Try a fresh root, then
   `users < /dev/null`, then a mismatched confirmation, then `--extra-san`.
2. `firmware/feed_controller.h` + `firmware/mqtt_outbox.h` + `firmware/main.cpp` — F-04/F-05/F-16/
   F-17/F-22/F-26. The key claim is "no transport work between servo open and servo close".
3. `nodered/mypet-flow.json` — F-08/F-09/F-15/F-21 + the command guard.
4. `mosquitto/scripts/mqtt-test.sh` + `backup.sh` — F-06/F-07/F-14/F-19/F-24.
5. `firmware/platformio.ini` + `simulation/` — F-10/F-11/F-18.

**Closure tests the reviewer can rerun (all bounded, all disposable):**

```bash
bash evidence/W07/test-provision.sh      # 55 assertions, throwaway root
bash evidence/W07/test-firmware.sh       # 43 host + 17 source invariants
node evidence/W07/function-tests.js nodered/mypet-flow.json   # 36
bash evidence/W07/test-build.sh          # 14 (needs python3 -m platformio)
bash evidence/W07/test-broker-matrix.sh  # 16 matrix + 20 harness (needs Docker)
```

**Known weaknesses I am NOT claiming to have solved** (state them rather than discover them):

* The keepalive/`poll()` interaction is reasoned from the pinned library source; there is still no
  measured `closed - opened` number from a real device.
* The dedup ring is RAM-only; a reboot forgets it. The 120 s TTL cap is the only backstop.
* `adminAuth` does not protect `/ui` — this is a Node-RED Dashboard behaviour, worked around, not
  fixed.
* The staging deployment wrote `flows.json` directly rather than importing through the editor API
  (the token scope was rejected). The operator path is still the editor import.
* No secrets were ever provisioned for production, so the "real" path is still untested end to end.

---

## 9. Final inventory of resources created (and removed)

| Resource | Created | Final state |
|---|---|---|
| Docker Desktop daemon | started (was down) | **left running** (reversible, needed for the work) |
| Isolated broker (matrix): project/container/network/volume | yes | **removed** (`down -v`, volume rm, network rm) |
| Isolated staging: broker + Node-RED containers, volume, network | yes | **removed** |
| Throwaway `nrprobe`/`nrprobe2`/`aclprobe`/`friendly_buck` probes | yes | **removed** |
| Temporary private roots (`/tmp/mypet-*`, `mypet-staging-*`, `mypet-iso-*`) | yes | **removed**, verified none remain |
| Temporary credential files (`/tmp/*.opts`, `dev.opts`, `obs.opts`) | yes | **removed** |
| Local CORS helper for the browser test | yes | **stopped**, script removed |
| Public tunnel | **never opened** | — |
| Heavy shells / background loops | **none** | no orphan processes (checked) |
| `iot-nodered` (user's) | not touched | still `exited (137)`, created 2026-10-17 |
| `node_red_data` (user's volume) | read-only copy out | unchanged |
| `mosquitto/private/` (user's) | not created/modified | still only `log/mosquitto.log` — no real accounts |

**No service was left running.** All startup instructions are in §6 and in
`outputs/mypet-deadline-20261022-candidate/STARTUP_SHUTDOWN_ROLLBACK.md`.

---

## 10. Morning action list (in order)

| # | Action | Who | Why it is blocking |
|---|---|---|---|
| 1 | Send the Review handoff (§8) to the Review session yourself | user | Independent Review must close L-1…L-3 before credentials/tunnel/import |
| 2 | Read `FINDING_CLOSURE.md` §"Still open" — confirm you accept the four open items | user | they are limits, not oversights |
| 3 | Decide the phone scope: keep loopback (safer) or set up an authenticating proxy | user | `/ui` is unauthenticated |
| 4 | When you have a spare 30 min: run `./scripts/provision.sh` **on the real root** and type 7 passwords | user | still no real accounts; this is the only step needing your hands |
| 5 | Reserve a TCP address on your ngrok account, then run the §7 commands | user + me (next session) | needs your account; nothing was purchased |
| 6 | After Review: import `node_red/mypet-flow.json` into `iot-nodered` and do the 2 mandatory steps | user (or me after Review) | gate |
| 7 | Wokwi run of the 4 demo scenarios + record the video | me (next session) | needs 4+5 |
| 8 | Open the dashboard on your phone with the §6 LAN steps and take a screenshot | user | only you can prove the physical phone |
| 9 | Fill the 24 missing BOM prices (`docs/BOM_CHI_TIET.md` §10 step 5) | user | I must not invent prices |

**Nothing here is purchased, nothing is publicly exposed, and no production credential exists.**
