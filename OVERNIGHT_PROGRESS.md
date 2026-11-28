# OVERNIGHT_PROGRESS — Implement run 21→22/10/2026

**Session:** Implement (this session). **Started:** 21/10/2026 (night).
**Assignment:** `.agent/tasks/deadline-2026-10-22/IMPLEMENT_OVERNIGHT_20261021_PROMPT.md`
**Baseline:** `.agent/tasks/deadline-2026-10-22/snapshots/LOCAL-20261019`
manifest sha256 `756998e42f73c8d8bb37080dd95b3d75336427a480401d7773423b3a268ecaa9` (verify before editing).

> This file is written incrementally: current verified state + checklist. It is a working log, not
> evidence of runtime. Every claim here must be backed by a log/command in `evidence/`.

## 0. Verified starting state (read-only inspection, 21/10 night)

| Item | Observed | Source |
|---|---|---|
| Baseline snapshot manifest | 19/19 files, hash matches Control's value | `shasum -a 256 -c SHA256SUMS` in snapshot dir |
| Working tree drift vs baseline | `firmware/.../src/main.cpp`, `nodered/mypet-flow.json`, `firmware/.../platformio.ini`, `evidence/W06/*` SAME; `simulation/wokwi_v2/sketch.ino` ≡ `firmware/main.cpp` | REVIEW_LOCAL.md §1, re-checked |
| Review findings to repair | F-01 … F-26 (3×P0, P1 firmware/flow/build/harness, P2/P3) | `REVIEW_LOCAL.md` |
| Docker daemon | **not running** at start (socket missing) | `docker version` → connect error |
| Docker CLI / compose | 29.0.1 / v2.40.3-desktop.1 present | `docker --version`, `docker compose version` |
| PlatformIO | `~/.platformio` present (packages/platforms) but no `pio` on PATH; `~/.platformio/penv` absent | `ls ~/.platformio` |
| mosquitto CLI | `mosquitto_pub` 2.1.2 / libmosquitto 2.1.0 (brew), `mosquitto_passwd` present | `mosquitto_pub --help` |
| MQTT CLI | `mqttx` (brew) present | `which mqttx` |
| Node-RED | not on PATH, no `~/.node-red` (runs as Docker container `iot-nodered`) | `which node-red`, `ls ~/.node-red` |
| Wokwi CLI | `/Users/khoado/bin/wokwi-cli` v0.27.1 present; `~/.wokwi/user.tok` exists (**contents never read**) | `wokwi-cli --version` |
| Tunnel tooling | `ngrok` 3.39.11 installed, valid config file present (authtoken **not printed**) | `ngrok --version`, `ngrok config check` |
| Private broker material | `mosquitto/private/` exists and contains only `log/mosquitto.log` — **no** CA/users provisioned | `find mosquitto -type f` |
| node | v26.7.0 | `node --version` |

## 1. Checklist (updated as work completes)

### Stage 1 — repair all Review findings
- [x] **L-1 provisioning** (F-01, F-02, F-03, F-13, F-20) — `mosquitto/scripts/provision.sh`
- [x] **L-2 firmware** (F-04, F-05, F-17, F-16, F-22, F-26) — `firmware/pet_feeder_esp32/src/main.cpp`
- [x] **L-3 flow** (F-08, F-09, F-15, F-21) — `nodered/mypet-flow.json`
- [x] **L-4 build/setup** (F-10, F-11, F-12, F-18) + docs
- [x] **L-5 harness/backup** (F-06, F-07, F-14, F-19, F-23, F-24, F-25)
- [x] `FINDING_CLOSURE.md` maintained (F-01…F-26)

### Stage 2 — bounded automated validation
- [x] Shell regression `regress-lib.sh` (bounded, cleanup-safe)
- [x] Node-RED function tests `function-tests.js` (bounded)
- [x] Provisioning closure tests on throwaway root (dummy passwords, injected failures)
- [x] Isolated broker matrix (disposable project/container/network/volume) — Docker
- [x] Backup/restore verification against the selected volume

### Stage 3 — isolated integration staging
- [x] Staging broker + Node-RED on disposable names; flow import in staging only
- [x] Dashboard behaviour: level/state/freshness/history/ACK, manual/test-schedule, alerts
- [x] Mobile layout + phone-sized viewport check (no physical-phone PASS)
- [x] Phone LAN URL + access steps documented (user action)

### Stage 4 — Wokwi / TCP tunnel readiness
- [x] TCP-tunnel route implemented as a concrete script/runbook (no paid service)
- [x] Local handshake/test fixtures; Wokwi slice compiles with CA header
- [x] Public tunnel / real Wokwi run → **REVIEW_GATE** (independent Review closed after this run)

### Stage 5 — documents + submission candidate
- [x] `docs/THIET_KE_3_PHAN.md` updated to repaired contract (editable source + text view)
- [x] `docs/BOM_CHI_TIET.md` proposed physical build (A1/A3/A5 corrected, dated prices)
- [x] `outputs/mypet-deadline-20261022-candidate/` package (56 files, no secrets)
- [x] `OVERNIGHT_RESULT.md` + `snapshots/OVERNIGHT-20261022` + SHA-256 manifest (32/32)

## 2. Stage log

| # | Time | Item | Result |
|---|---|---|---|
| 1 | 21/10 night | Read packet: AGENTS/SOURCE_OF_TRUTH/REVIEW_LOCAL/triage/abort-check/IMPLEMENT_LOCAL_BROKER + code | baseline recon done |
| 2 | 21/10 night | Baseline manifest re-verified (19/19 OK) | pass |
| 3 | 21/10 night | Docker daemon down → started Docker Desktop (reversible, needed for Stage 2/3) | started, awaited readiness |
| 4 | 21/10 night | **L-1** provisioning fixed (F-01/F-02/F-03/F-13/F-20/F-25) + `broker.sh` canonical entry point | 55/55 closure assertions pass (`evidence/W07/logs/test-provision-run.log`) |
| 5 | 21/10 night | **L-2** firmware fixed: portable `feed_controller.h` + `cmd_parser.h` + `mqtt_outbox.h`; main.cpp rewritten around them | 43/43 host regression + 17/17 source invariants pass (`evidence/W07/logs/test-firmware-run.log`) |
| 6 | 21/10 night | **L-3** flow fixed (F-08/F-09/F-15/F-21 + guardrails), `rewrite-flow.py` kept for reproducibility | 35/35 function assertions pass (`evidence/W07/function-tests.js`) |
| 7 | 21/10 night | **L-4** build/setup fixed: pinned versions, Wokwi slice synced (sketch + 3 headers + pinned libraries.txt + README) | asserted by the firmware test |
| 8 | 21/10 night | **L-5** harness fixed: parameterised matrix, opt-in destructive cases, retained negative control, delivery-time isolation test, verifying backup/restore | see §3 |
| 9 | 21/10 night | Stage 2: isolated broker matrix + backup/restore on disposable names | 16/16 matrix cases, 20/20 harness assertions |
| 10 | 21/10 night | Stage 3: isolated Node-RED staging (disposable) | see §3 |
| 11 | 21/10 night | Stage 4: `mosquitto/scripts/tunnel.sh` (ngrok 3.39.11, bounded, MQTT-only) | script + dry-run validation; public tunnel NOT opened (Review gate) |
| 12 | 21/10 night | Stage 5: docs, candidate package, snapshot + manifest | see §3 |

## 3. Evidence index

| File | What it shows |
|---|---|
| `evidence/W07/logs/test-provision-run.log` | L-1: 55/55 assertions (CA copy, EOF/partial/mismatch fail-fast, health.opts == account password, log/backups dirs, idempotence, injected failure) |
| `evidence/W07/logs/test-firmware-run.log` | L-2/L-4: 43/43 host assertions (F-04 sensor fault during FEEDING, F-05 no transport in the open→close window, F-17 close deadline, F-22 type matrix, F-26 no_time_sync) + 17 source invariants |
| `evidence/W07/logs/flow-tests.log` | L-3: 35/35 function assertions (history rows, timeout=unknown, late-ACK reconcile, no pruning, gauge invalid, status age, guardrails, timezone) |
| `evidence/W07/logs/matrix-run-final.log` | Stage 2: isolated broker matrix 16/16 + backup/restore verification |
| `evidence/W07/logs/matrix-files/` | sanitized matrix artefacts (client version, per-case captures) |
| `evidence/W07/logs/staging-*.log` | Stage 3: staging Node-RED + broker integration |
| `FINDING_CLOSURE.md` | F-01…F-26 closure table with the evidence path for each row |
| `OVERNIGHT_RESULT.md` | final report (what runs, what is proven, what is not) |

## 4. Things that are NOT proven by this run

- Wokwi runtime (ESP32 in the browser): **Not run** (no public tunnel opened, no token used).
- Wokwi → broker end-to-end over the tunnel: **Not run** (behind the independent Review gate).
- Physical phone access to the dashboard: **Not run** (the user must repeat the check on the phone).
- Physical servo motion / grams dispensed: **Not run** (Wokwi / real hardware).
- Production credentials: **not provisioned** (throwaway credentials only).

## 5. Completion state (22/10/2026 morning)

All five stages complete. Final artefacts:

| Artefact | Location | Verified |
|---|---|---|
| Final report | `OVERNIGHT_RESULT.md` | 10 sections, all deliverables |
| Finding closure | `FINDING_CLOSURE.md` | F-01…F-26 + 5 new defects |
| Fixed snapshot | `snapshots/OVERNIGHT-20261022/` | 32 files, **32/32 OK**, manifest `80556eeb…` |
| Baseline preserved | `snapshots/LOCAL-20261019/` | still `756998e4…`, 19/19 OK |
| Candidate package | `outputs/mypet-deadline-20261022-candidate/` | 56 files, 600 KB, secret scan clean |
| Design doc | `docs/THIET_KE_3_PHAN.md` | CANDIDATE (not FINAL) |
| BOM | `docs/BOM_CHI_TIET.md` | proposed build, 24 lines without price |

Resource state: no staging/broker containers, volumes, networks, temp dirs or background shells
remain. The user's `iot-nodered` and `node_red_data` are untouched. No tunnel was opened.
