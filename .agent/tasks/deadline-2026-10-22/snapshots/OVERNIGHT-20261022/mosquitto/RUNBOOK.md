# RUNBOOK — MyPet private broker (laptop, D-13/D-14)

Scope: laptop-hosted Mosquitto 2.1.2, TLS-only 8883 on loopback, 7 role accounts.
When the laptop is off the whole system stops (accepted, D-14). No VPS/tunnel/gateway
is provisioned by any session. Dashboard staging assumption: local-only, unconfirmed
as final scope.

## 0. Files (repo-safe: no secrets)

- `docker-compose.mqtt.yml` — pinned digest, loopback 8883 only, healthcheck via file.
- `config/mosquitto.conf` — 2.1 plugin auth/ACL, anonymous disabled, persistence on.
- `config/acl` — role matrix (production + isolated `testbed/` + read-only observer).
- `config/san.cnf` — SAN template (no keys).
- `scripts/provision.sh` — CA/server-cert/users, interactive passwords, idempotent.
- `scripts/broker.sh` — THE canonical up/down/logs/status entry point (F-20).
- `scripts/mqtt-test.sh` — T1..T13 acceptance matrix, sanitized log.
- `scripts/backup.sh` — volume backup/restore.
- `private/` — created locally ONLY (0700): `ca.key ca.crt certs/ passwd health.opts
  log/ backups/`. Never committed, snapshotted, screenshotted or pasted.

## 1. First provision (THE one command; operator runs locally)

```sh
cd /Users/khoado/Documents/ChatGPT/IoT_MyPet/mosquitto
./scripts/provision.sh
# type 7 passwords (twice each, min 12 chars) at the prompts; nothing echoes
./scripts/provision.sh status   # expect: all present, modes 600, 7 users listed
```

Expected sanitized output: `NEW CA ...`, `CA fingerprint (sha256): ...`,
`server cert SAN: DNS:mypet-mqtt, ... IP:127.0.0.1`, `NEW user <name>` x7,
`ownership (uid:gid): 0:0`. Passwords/keys never print.

Failure behaviour (fail-closed, verified 21/10/2026):
EOF / truncated input / empty password / mismatched confirmation / password shorter
than 12 characters abort the run immediately with a non-zero exit code and an
explicit message; the terminal echo is restored before the script exits. Nothing is
written to `passwd` in that case. `health.opts` always embeds exactly the password
stored for the `healthcheck` account, so the container healthcheck cannot drift
from the account (it can no longer be typed twice with two different values).

## 2. Start / stop / logs / health

```sh
./scripts/broker.sh up                       # THE command (absolute paths inside)
./scripts/broker.sh logs
./scripts/broker.sh status                   # container + health + private root
./scripts/broker.sh down                    # remove the container, KEEP the volume
./scripts/broker.sh down -v                 # DESTROYS the data volume (backup first!)
```

`./scripts/broker.sh` is the only supported way to start the broker: it resolves
`MYPET_PRIVATE` to an absolute path and exports it, so a relative path can never be
mistaken for a Docker named volume (the F-20 failure mode). The equivalent manual
command is `cd mosquitto && docker compose -f docker-compose.mqtt.yml up -d`
(compose resolves `./private` relative to the compose file).

Until `private/` is provisioned the container cannot start its listener and the
healthcheck fails — that is the expected fail-closed signal, not a bug.

## 3. Acceptance run (after provision)

```sh
./scripts/mqtt-test.sh
# prompts passwords once per user (memory + 0600 temp files only); exit = #failures
```

Covers: anonymous/wrong-password denial, read-only publish denial, feeder
permissions + cross-device isolation, testpub fencing, nodered cmd-allowed/debug-denied,
wrong-CA and hostname-mismatch TLS failure, client LWT on kill -9, broker-kill
recovery (no LWT possible, retained intact, no retained cmd), in-container healthcheck.

## 4. Backup / restore / rotation

```sh
./scripts/backup.sh backup                 # -> private/backups/mqtt-data-<ts>.tgz
./scripts/backup.sh restore <tgz>          # stop, replace volume, start, verify
./scripts/provision.sh --reset-users       # rotate all MQTT passwords (downtime: restart)
./scripts/broker.sh restart                # broker reloads the new passwd file
```

CA rotation (yearly): `--force` re-issue CA+server cert, redistribute `ca.crt` to
firmware/Node-RED/CLI trust stores, restart, revoke old by replacement.

## 5. Node-RED attachment (DOCUMENTED ONLY — not executed in this checkpoint)

```sh
docker network connect mypet-mqtt_default iot-nodered   # attach, keep old networks
# verify: coursework flow_01 still works (http://localhost:1880), old routes intact
docker network disconnect mypet-mqtt_default iot-nodered  # rollback
```

Recreate with the extra network is the later persistent form; needs Control approval.
Never restart/recreate Node-RED in this assignment.

## 6. Wokwi routes within laptop hosting (no purchase made)

- Available now: browser Wokwi (free, Public Gateway) + `wokwi-cli` (token pending).
  Neither reaches the laptop: Public Gateway has no localhost/LAN route
  (`host.wokwi.internal` works ONLY via paid Private Gateway).
- Concrete local option for user choice (interim M-tests, NOT final design):
  a free public TCP tunnel from the laptop (e.g. bore `bore local 8883 --to bore.pub`
  or equivalent) exposing 127.0.0.1:8883 as a public host:port; Wokwi Public Gateway
  connects to it with TLS+auth end-to-end (private-CA cert must list the tunnel
  hostname — re-issue server cert once the hostname is known; plaintext forbidden).
  Dependencies: user installs/runs the tunnel binary per M-test session; public port
  is discoverable (mitigated by TLS + per-user auth + testbed-only credentials for
  early tests); tunnel removed after M-tests. Cost: free tier (fair use).
- Final E2E transport still needs an explicit user/Control choice (paid Private
  Gateway vs accepted tunnel use vs other). Hosting stays laptop (D-14).

## 7. Troubleshooting

- `mosquitto --test-config -c config`: use `docker run --rm -v $PWD/config:/c:ro <img> mosquitto --test-config -c /c/mosquitto.conf`
  (2.1.x has no `-t`; full check needs private mounts — see evidence W06).
- Port 8883 busy: `netstat -an -p tcp | grep 8883`; compose binds 127.0.0.1 only.
- Auth fails for all: check `private/passwd` exists + 0600 + broker actually reloaded it
  (restart after any passwd change).
- TLS fails for all: check SAN vs dialed name, clock (cert validity), CA file path.
- Clock: broker cert validation on clients needs correct laptop clock (same NTP story
  as firmware C-B02: no valid clock, no trust).

## 8. Sanitization rule

Evidence/logs/snapshots must never contain passwords, private keys or `health.opts`
content. Allowed: usernames, topics, payloads, fingerprints, SAN lists, exit codes,
broker log lines about allow/deny/connect (client IDs are operational, keep them
only when needed for correlation).

## 9. Verified logging behavior (Mosquitto 2.1.2 source, v2.1.2 tag)

- Connect denials (anonymous/wrong password) are logged at notice level: visible
  in `docker logs` and the file log. T1/T2 verdicts use them.
- PUBLISH/SUBSCRIBE denials are logged at DEBUG level only
  (`MOSQ_LOG_DEBUG` in `src/handle_publish.c`, `src/handle_subscribe.c`).
  Production keeps notice level (debug would spam PINGs), so negative
  publish/subscribe verdicts use the broker-issued MQTT v5 reason code
  ("Not authorized" from PUBACK) plus authorized-subscriber non-delivery.
  Both are broker-sourced evidence. See evidence/W06 matrix log.
