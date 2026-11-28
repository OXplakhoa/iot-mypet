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

> **WARNING — the acceptance script is NOT read-only: it can restart and SIGKILL a
> broker.** Cases **T13a** (graceful container restart) and **T13b** (SIGKILL) act on the
> container the script is pointed at: they **restart** it (T13a) and **SIGKILL** it (T13b).
> They only run when `--allow-destructive` is given **AND** the target container carries the
> label `mypet.disposable=true`
> (check: `docker inspect -f '{{index .Config.Labels "mypet.disposable"}}' <container>`).
> The production broker `mypet-mqtt` does **not** carry that label — do not add it. If the
> label were ever present and the matrix were run with `--allow-destructive`, it would take
> the real broker down and it would write to the production topics of the tree it is pointed
> at. Run the destructive cases only against a disposable broker with its own
> project/container/network/volume/private root
> (`--root/--host/--port/--container/--project/--network/--volume`).

## 4. Backup / restore / rotation

```sh
./scripts/backup.sh backup                 # -> private/backups/mqtt-data-<ts>.tgz
./scripts/backup.sh restore <tgz>          # stop, replace volume, start, verify
./scripts/provision.sh --reset-users       # rotate all MQTT passwords (downtime: restart)
./scripts/broker.sh restart                # broker reloads the new passwd file
```

CA rotation (yearly): `--force` re-issue CA+server cert, redistribute `ca.crt` to
firmware/Node-RED/CLI trust stores, restart, revoke old by replacement.

## 5. Node-RED attachment to the private broker (reversible operator procedure)

Goal: the EXISTING runtime container `iot-nodered` (image `nodered/node-red:latest`, data
volume `node_red_data`) must reach the private broker `mypet-mqtt` (compose project
`mypet-mqtt`, compose network `mypet-mqtt_default`, TLS on `127.0.0.1:8883`) and must run
the MyPet flow of `nodered/mypet-flow.json` (tab `MyPet`, id `7f3a1b2c9d4e5f61`, plus the
two config nodes `brk-mypet27` mqtt-broker and `tls-local` tls-config).

Nothing here changes the broker, the CA or the accounts: steps 1-9 touch only the Node-RED
container and the Node-RED flow, and step 10 undoes all of it. Do it in ONE maintenance
window — steps 4 and 8 restart/redeploy Node-RED.

This section is the procedure; whether it is executed on the live runtime is an operator /
Control decision. The steps are written so they can be run unchanged once approved.

Current state to be aware of: `iot-nodered` was created with `-p 1880:1880`, i.e. the
Node-RED editor is published on ALL interfaces of the laptop. Step 4 removes that exposure.

### 5.1 Preflight and backup

Run every command of this section from the **repository root** (the directory that holds
`mosquitto/` and `nodered/`). Before touching anything, all of the following must be true:

```sh
./mosquitto/scripts/broker.sh status        # container mypet-mqtt running AND healthy
ls -l mosquitto/private/certs/ca.crt        # the PUBLIC CA of the private broker
./mosquitto/scripts/provision.sh status     # must list the 7 accounts:
                                           # healthcheck feeder01 nodered observer testpub feedertest testcmd
```

Back up the Node-RED data (flow file, credential store, settings) BEFORE any change:

```sh
mkdir -p backup
docker exec iot-nodered sh -c 'cd /data && tar czf /data/flows-backup-$(date +%Y%m%d-%H%M%S).tgz flows.json flows_cred.json settings.js 2>/dev/null || true'
docker cp iot-nodered:/data/flows.json ./backup/flows.json.$(date +%Y%m%d-%H%M%S)
```

`settings.js` carries the `credentialSecret`: never regenerate it, never edit it, never
copy it off the machine. If `flows_cred.json` does not exist yet, that is normal — no
credential has been entered in the editor yet.

Then verify the coursework flow and RECORD the current state (this is the rollback target):
open `http://localhost:1880`, confirm the coursework flow (`flow_01`) still loads and works,
and write down which tabs/nodes exist and whether `adminAuth` is active. The rollback in
5.10 restores exactly this state.

### 5.2 Attach the container to the broker network

```sh
docker network connect mypet-mqtt_default iot-nodered
docker network inspect mypet-mqtt_default --format '{{.Containers}}'
```

`docker network connect` is ADDITIVE: the container keeps its original network(s) and its
address on them, so the coursework flow on `http://localhost:1880` keeps working unchanged.
The inspect output must list `iot-nodered` next to the broker container.

### 5.3 Copy the PUBLIC CA into the container

```sh
docker exec iot-nodered mkdir -p /data/certs
docker cp mosquitto/private/certs/ca.crt iot-nodered:/data/certs/ca.crt
docker exec iot-nodered ls -l /data/certs/ca.crt
```

Only the **public** CA certificate is copied. The CA **private key**
(`mosquitto/private/ca.key`) and the broker key (`mosquitto/private/certs/server.key`) stay
on the laptop: they are NEVER copied into Node-RED, never mounted into the container, never
committed and never logged (`mosquitto/private/` is git-ignored). The CA certificate is a
trust anchor — public by design, safe to distribute.

### 5.4 Fix the exposed editor port (recreate the container)

The container currently publishes `1880` on all interfaces — that exposes the Node-RED editor
to the whole LAN. Recreate it with the same name, the same volume and the same image, bound
to loopback only:

```sh
docker stop iot-nodered
docker rm iot-nodered
docker run -d --name iot-nodered --restart unless-stopped \
  -p 127.0.0.1:1880:1880 \
  -v node_red_data:/data \
  -e NODE_PATH=/usr/src/node-red/node_modules:/data/node_modules \
  -e FLOWS=flows.json \
  nodered/node-red:latest
```

- Do **NOT** use `-p 1880:1880` (all interfaces) — that is exactly the exposure this step
  removes.
- Do **NOT** publish the dashboard as a second port: the dashboard front (5.11) is the only
  intended LAN path.
- The volume `node_red_data` is reused, so the coursework flow and the credential store
  survive the recreate.
- Check the flow file name BEFORE recreating so the coursework runtime keeps loading the same
  file: `docker inspect iot-nodered --format '{{json .Config.Env}}'` and
  `docker exec iot-nodered ls /data`. If the coursework runtime uses another flow file name,
  keep that name in `FLOWS=`.

A recreated container loses its extra networks, so attach it again:

```sh
docker network connect mypet-mqtt_default iot-nodered
docker ps --format '{{.Names}} {{.Ports}}' | grep iot-nodered   # expect 127.0.0.1:1880->1880/tcp
```

This step restarts Node-RED: do it in the same maintenance window as the import (5.7).

### 5.5 Configure the TLS node (`tls-local`)

The tls-config node `tls-local` of the MyPet flow must have:

| property | value |
|---|---|
| `ca` | `/data/certs/ca.crt` (a FILE PATH) |
| `certType` | `files` |
| `verifyservercert` | `true` |
| `servername` | `mypet-mqtt` (the name being verified) |

- The `ca` value is a **file path** that Node-RED reads inside the container
  (`fs.readFileSync`), not a pasted PEM. Do not paste the PEM text there.
- The name being verified must be in the broker certificate SAN. The broker cert has
  `DNS.1 = mypet-mqtt` (see `config/san.cnf`), and the mqtt-broker node `brk-mypet27`
  dials `mypet-mqtt` on port `8883` — so the name to verify is `mypet-mqtt`.
- The `servername` property must equal the name being verified: set it explicitly to
  `mypet-mqtt` so the handshake has a name to check against the SAN.

If the operator has to use a different name (an alias for the broker), re-issue the server
certificate with that name in the SAN and then set the same name in the node:

```sh
./mosquitto/scripts/provision.sh --extra-san <name> server-cert --force
./mosquitto/scripts/broker.sh restart        # the broker must serve the new certificate
```

Then update the `servername` property of `tls-local` to the same `<name>` (and the `broker`
property of `brk-mypet27` if the dialled host changes). If the CA itself was re-issued, copy
the new public CA into the container again:
`docker cp mosquitto/private/certs/ca.crt iot-nodered:/data/certs/ca.crt`.

### 5.6 Enter the broker credentials (locally, never echoed)

The mqtt-broker node `brk-mypet27` must use the **`nodered`** account and its password — one
of the 7 accounts listed by `./mosquitto/scripts/provision.sh status`.

Node-RED 5 procedure:

1. Open the editor at `http://127.0.0.1:1880`.
2. Double-click the broker node `MyPet private broker (local)` (`brk-mypet27`).
3. Open the **Credentials** tab of the node dialog — in Node-RED 5 the account is NOT a node
   property, it lives in the node's credential store.
4. Set *user* = `nodered`, type the password of that account, click **Done**, then
   **Deploy**.

Rules for that password:

- It is typed into the editor ONLY. It is NEVER written into `nodered/mypet-flow.json`
  (that export must keep `"credentials": {}`), never into a shell command line, never into a
  log, a screenshot or the repository.
- Node-RED 5 stores it outside the flow export, encrypted, in the credential store
  `/data/flows_cred.json`, keyed by the `credentialSecret` from `settings.js`. The export in
  the repo therefore carries no secret and stays safe to commit.
- A `flows_cred.json` produced on another machine will not decrypt here unless the
  `credentialSecret` matches — a headless import therefore still has to be followed by
  entering the credential in the editor.

### 5.7 Import the MyPet flow without touching the coursework flow

`nodered/mypet-flow.json` contains ONE tab (`MyPet`, id `7f3a1b2c9d4e5f61`) plus the two
config nodes (`brk-mypet27` mqtt-broker and `tls-local` tls-config).

Safe editor procedure:

1. Open the editor at `http://127.0.0.1:1880`.
2. Menu → **Import** → **Clipboard** → paste the whole content of `nodered/mypet-flow.json`.
3. In the import dialog choose **New Flows** (import into a NEW flow/tab). Do NOT choose
   *Current Flows* — that merges the nodes into the tab that happens to be open, which is how
   the coursework flow gets overwritten.
4. Before deploying, check in the sidebar that the coursework tab is still there with its
   nodes, and that a new `MyPet` tab has been added next to it.
5. NEVER paste into the coursework tab and NEVER use "replace current flow".

REST alternative (headless) — only on a runtime whose flows file is already backed up
(5.1), because the REST path replaces the WHOLE flow set:

```sh
curl -X POST http://127.0.0.1:1880/flows \
  -H "Authorization: Bearer <access-token>" \
  -H "Content-Type: application/json" \
  --data-binary @nodered/mypet-flow.json
```

The access token is created in the editor (menu → *Manage tokens*) and its scope must be
`*`. Even after a REST import the broker credential still has to be entered in the editor
(5.6) — the export carries no secret.

### 5.8 Minimal deploy

1. Select the `MyPet` tab.
2. Open the deploy list (the dropdown next to the **Deploy** button) and check that it
   contains ONLY the MyPet nodes (the two config nodes + the MyPet tab nodes). The coursework
   nodes must NOT be in the list.
3. Click **Deploy**. Node-RED then restarts only the changed nodes.

### 5.9 Independent verification (without the dashboard)

Subscribe with the read-only `observer` account:

```sh
mosquitto_sub -h 127.0.0.1 -p 8883 --cafile mosquitto/private/certs/ca.crt \
  -u observer -P '<observer password>' -t 'iotmypet27/feeder01/#' -v
```

(Omit `-P` so the client prompts for the password — then nothing lands in the shell history.
Never put a password into a script, a log or the repo.)

Publish a probe with the `feeder01` account in a second terminal:

```sh
mosquitto_pub -h 127.0.0.1 -p 8883 --cafile mosquitto/private/certs/ca.crt \
  -u feeder01 -P '<feeder01 password>' \
  -t 'iotmypet27/feeder01/telemetry' -m '{"state":"probe","levelPct":0}'
```

Expected result: the telemetry line appears in the subscriber output. That proves the broker,
the CA, the accounts and the ACL work. To prove that NODE-RED itself is connected, look for
the authenticated Node-RED session (client id `iotmypet27-nodered-02`) in the broker log:

```sh
./mosquitto/scripts/broker.sh logs | grep -i 'iotmypet27-nodered-02'
```

Note: the probe is written into the PRODUCTION `feeder01` tree. If no production traffic is
wanted, use the isolated testbed accounts (`feedertest` / `testcmd`) on
`iotmypet27/testbed/feederT1/#` — they cannot touch the production tree.

### 5.10 Rollback (reverse order)

1. Undo the import: in the editor select the `MyPet` tab, delete the tab (and the two config
   nodes if they are left behind), then **Deploy**. The coursework flow must be back to the
   state recorded in 5.1.
2. If the flows file itself is damaged, restore the backup:
   ```sh
   docker stop iot-nodered
   docker cp ./backup/flows.json.<timestamp> iot-nodered:/data/flows.json
   docker start iot-nodered
   ```
   The credential store (`flows_cred.json`) is restored from the tar backup inside `/data`
   and MUST be decrypted by the same `credentialSecret` — never regenerate `settings.js` to
   "fix" a credential error, that would invalidate the whole store.
3. Detach the container from the broker network:
   ```sh
   docker network disconnect mypet-mqtt_default iot-nodered
   ```
4. Restore the previous port publishing if the old exposure is wanted back: recreate the
   container with the original `-p 1880:1880` (all interfaces) and the same volume
   `node_red_data`. Keeping the safer `127.0.0.1:1880:1880` binding is the recommended end
   state — LAN access to the dashboard then goes through the front of 5.11.
5. Nothing else to undo: the broker data (volume), the CA and the 7 accounts are NOT touched
   by any step of this section. Only the Node-RED container and its flow file changed.

### 5.11 Phone dashboard front (reference only)

The intended LAN path to the dashboard is a **TLS + authenticated reverse proxy** that
exposes ONLY the dashboard paths on port **8443**, while Node-RED itself stays on
`127.0.0.1:1880`.

Operator-visible outcome: on the same Wi-Fi, the phone opens
`https://<laptop-lan-ip>:8443/ui`, gets an authenticated session and sees the dashboard,
while the Node-RED **editor** (`http://<laptop-lan-ip>:1880`) is no longer reachable from
the LAN. The full procedure (proxy CA, credentials, firewall rules) is documented in
`mosquitto/dashboard/README.md` (written by the dashboard unit); only the outcome is
described here.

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
