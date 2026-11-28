# IMPLEMENT — Local private broker (checkpoint LOCAL, 19/10/2026)

D-13 (private authenticated broker) + D-14 (laptop hosting, no VPS/24-7).
Supersedes pending-hosting language; no purchase/provisioning of VPS, domain,
paid Wokwi plan or managed subscription was made. No import/deploy of MyPet flows,
no Node-RED restart/recreate, no new public endpoints, no commit/push.

## 1. Files created/changed (snapshot LOCAL-20261019 + SHA256SUMS)

| File | Change |
|---|---|
| `mosquitto/docker-compose.mqtt.yml` | NEW. Pin `eclipse-mosquitto@sha256:38c0da…` (2.1.2, local image). Loopback-only `127.0.0.1:8883`. No plaintext listener. File-based password healthcheck, no argv. |
| `mosquitto/config/mosquitto.conf` | NEW. 2.1 plugin auth/ACL directives (paths verified in image), anonymous disabled on all listeners, persistence on, connection/subscribe logging. |
| `mosquitto/config/acl` | NEW. Role matrix: healthcheck (1 ping topic), feeder01 (own subtree only), nodered (uplink-sub + cmd-pub, no debug), observer (read-only `#`), testpub (debug only), feedertest/testcmd (isolated `testbed/feederT1/` incl. `lwt`). |
| `mosquitto/config/san.cnf` | NEW. SAN template: mypet-mqtt, host.docker.internal, localhost, host.wokwi.internal, 127.0.0.1. |
| `mosquitto/scripts/provision.sh` | NEW. Interactive CA/server-cert/users/health.opts/fw-header, idempotent, `--force`/`--reset-users` guards, 0700/0600, secrets never printed/logged. |
| `mosquitto/scripts/mqtt-test.sh` | NEW. T1–T13 + T8b acceptance matrix, sanitized log, evidence copy. |
| `mosquitto/scripts/mqtt-lib.sh` | NEW. Definitions-only helpers (safe to source). EOF returns 2, propagated; no prompting inside `$()`. |
| `mosquitto/scripts/backup.sh` | NEW. Volume backup/restore (verified, §4). |
| `mosquitto/RUNBOOK.md` | NEW. One-command provision, run matrix, backup/rotation, `docker network connect` doc-only, Wokwi routes, debug-level logging finding (§5). |
| `firmware/.../src/main.cpp` | C-B02/C-B03/C-B05 + TLS (WiFiClientSecure, setCACert, no setInsecure, auth, build-flag endpoint). |
| `firmware/.../src/ca_cert.h.example` | NEW placeholder. Real header is local-only (provision `fw-header`), excluded from snapshots/repo. |
| `nodered/mypet-flow.json` | C-B01/C-B04: terminal ACK machine, timeout=unknown/no-retry, retained-vs-live, invalid≠0%, stale banner; broker → local TLS placeholder; TZ note. NOT imported. |
| `evidence/W06/regress-lib.sh`, `function-tests.js` | NEW. Rerunnable regression (fake data, timeout-guarded). |
| `docs/BOM_MOUNTING_CHECKLIST.md` | NEW. Mounting slots M-ESP…M-PWR with owner/method/due; no invented numbers. |
| `.gitignore` | NEW. Excludes `mosquitto/private/`, generated `ca_cert.h`. |
| `IMPLEMENT_AUDIT.md` | Appended dated C-B03 correction (messageRetain exists); history preserved. |

## 2. Commands run (exit codes) and observed results

- `sh -n` all scripts + `docker compose config` → OK.
- `mosquitto --test-config` in 2.1.2 image → "Configuration file is OK", exit 0.
- Ephemeral provision (`--root /tmp/mypet-eph-*`, throwaway passwords, destroyed after):
  CA + server cert (SAN verified) + 7 users + health.opts, all 0600, exit 0.
- Broker `up -d` → healthy (in-container file-based healthcheck, exit 0, no argv).
- **Matrix 15/15 PASS** (`evidence/W06/matrix-ephemeral-20261019.log` + `matrix-files/`):
  anon/wrong-pw denied (exit 135 + broker log); permitted deliveries observed on both
  ends; publish-denials via broker-issued MQTT-v5 "Not authorized" + subscriber
  non-delivery; wrong-CA/hostname TLS fail; LWT fires on keepalive-timeout death;
  graceful restart keeps retained + zero cmd-retained; SIGKILL → no phantom will,
  service recovers. PUBACK-alone lesson recorded: v3.1.1 PUBACK lies, v5 warns with
  exit 0 — verdicts never rely on PUBACK/exit codes for publish-denials.
- Backup → `mqtt-data-*.tgz` (4 KB) → restore → healthy → retained message survived.
- Regression `regress-lib.sh` 5/5 (EOF→2 promptly, no-timeout hangs; uncached→error).
- Function tests 7/7 incl. OLD-ack bug repro (accepted sticks) vs NEW machine.
- `pio run` with ephemeral CA header → SUCCESS (RAM 14.5%, Flash 70.8%); header
  deleted after build. `wokwi-cli lint` → 1 pre-existing info.
- Cleanup: `compose down -v`, ephemeral root destroyed file-by-file (verified gone),
  only `iot-nodered` running (untouched), no secrets in evidence (grep-checked).

## 3. Nine CONTROL notes — how each is fixed

1. No Node-RED recreate: `docker network connect` documented only, rollback included.
2. ESP32 hostname verification: core source verified (`VERIFY_REQUIRED` + SNI hostname
   check when CA set, no setInsecure). M-test with wrong-SAN cert still required to
   confirm end-to-end (Not run).
3. Crash vs LWT split: T11 (keepalive-timeout death → will fires) vs T13b (broker
   SIGKILL → no will possible, recovery asserted). SIGKILL may lose unflushed state
   (autosave 300s) — documented expectation. Persistence ≠ app dedup (noted).
4. Healthcheck: dedicated least-privilege user + mounted 0600 opts file (no argv,
   no config-dump exposure); observer untouched. Test feeder/publisher isolated.
5. "Signed requestId" language removed from contract docs; authN/Z attributed to
   broker/TLS/ACL. (Flow tab info rewritten accordingly.)
6. Dashboard local-only stated as staging assumption only (§7).
7. Secrets: 0600 + numeric-ownership logging; `-o` opts-file format reverse-engineered
   and documented (`-X` single-char, `--xxx` multi-char); passwords never in argv
   (healthcheck uses mounted file; tests use 0600 temp files); public CA distributable;
   sim credential revocable per-user; `grep` check is support, not proof (stated).
   Password-file auth + ACL-file plugin paths verified inside pinned image.
8. No hosting numbers quoted as confirmed (Hetzner/LE figures stay in the superseded
   plan only). LE short-lived IP cert noted as option with 6-day renew burden.
9. Private-gateway-vs-CLI-headless kept separate: CLI uses Public Gateway only;
   `host.wokwi.internal` needs the paid Private Gateway (user entitlement unverified).

## 4. C-B01–C-B05 deltas (source-level, runtime Wokwi tests still Not run)

- C-B01: `fn-ack` terminal machine (accepted nonterminal; completed/rejected/timeout
  settle; late/duplicate/out-of-order never corrupt); `fn-sweep` times out pending
  AND accepted>10s, outcome UNKNOWN, no retry; prune settled. Verified 7/7 in vm.
- C-B02: remote feed requires synced clock (`no_time_sync` reject); issuedAt/ttlMs
  type-checked (ArduinoJson `is<>()`), ttl range 1..120000 ms; duplicates never actuate.
  Local button unchanged. NTP doubles as TLS-validity clock.
- C-B03: `messageRetain()` drops retained cmd deliveries before actuation; contract
  corrected in audit; isolated-namespace retained/reconnect/reboot tests are scripted
  for the Wokwi phase (testbed tree), Not run.
- C-B04: retained≠fresh (msg.retain), invalid sensor → gauge null + FAULT text
  (never 0%), 5 s freshness ticker with STALE>15 s banner + once-only history.
- C-B05: no (re)connect or telemetry publish while FEEDING; poll() only. Worst-case
  added latency ≈ one poll() socket read; measured servo-timing proof needs Wokwi
  (Not run). `updateFeeding()` runs before the network block every loop.

## 5. Wokwi→local route within D-14 (no purchase made, entitlement unverified)

Available now: browser Wokwi (free Public Gateway) + `wokwi-cli` (no token in env);
neither reaches the laptop. Concrete local option for user choice: interim public
TCP tunnel laptop:8883 → public host:port, Wokwi Public Gateway → tunnel, TLS+auth
end-to-end (server cert must list the tunnel hostname → re-issue at setup, never
`--insecure`/plaintext). Dependencies: user installs/runs the tunnel binary per
M-test session; public port is discoverable (mitigated by TLS + per-user auth +
testbed-only credentials for early tests); removed after M-tests. NOT the final
design. Final E2E transport still needs an explicit user/Control choice (paid
Private Gateway vs accepted tunnel use). Broker auth/ACL hold regardless of laptop
uptime; scheduler dies with the laptop (D-14 accepted).

## 6. What is NOT done (precise inputs needed locally)

1. **Production provision** (one command, operator terminal):
   `cd mosquitto && ./scripts/provision.sh` (+ `status`), then
   `MYPET_PRIVATE=mosquitto/private docker compose -f docker-compose.mqtt.yml up -d`,
   `./scripts/mqtt-test.sh`. No real users/CA exist yet — the 15/15 used throwaway
   ephemeral credentials, fully destroyed.
2. **Wokwi route choice** (§5) + token-bearing run path for M-tests/E2E.
3. **Flow import** (Control approval, after endpoint/CA ready + Review of this snapshot).
4. **Dashboard scope decision** (local-only is staging assumption, not approval).
5. `nodered` debug-publish right (default: deny; Control decision pending).

## 7. Rollback

- Broker: `docker compose -f mosquitto/docker-compose.mqtt.yml down [-v]` (volume
  holds retained/persistence; `-v` only after backup). Node-RED untouched throughout.
- Firmware/flow: B-post snapshot intact; this checkpoint adds LOCAL-20261019 without
  altering B-pre/B-post. Generated `ca_cert.h` deleted; only `.example` remains.

## 8. Snapshot + manifest

`.agent/tasks/deadline-2026-10-22/snapshots/LOCAL-20261019/` — 19 files + SHA256SUMS
(hashes in tool output above; e.g. `main.cpp=ed885b6e…`, `mqtt-test.sh=d52b6fd9…`).
Excludes: `mosquitto/private/`, generated headers, ephemeral material (destroyed).

## 9. Readiness for Review

Reviewable now: package, ACL matrix vs tests, C-B diffs, regression + matrix evidence,
sanitization (grep-verified). Not reviewable as PASS: Wokwi runtime (no token/route),
flow import/dashboard, production provision. Local broker PASS ≠ E2E PASS.
