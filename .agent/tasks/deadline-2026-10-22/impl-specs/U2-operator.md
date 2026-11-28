# SPEC U2 — operator path: RUNBOOK §5 rewrite + firmware banner fix (Review P1-2, F-12, P2-1)

## Goal

Two operator-facing defects: the RUNBOOK's §5 does not contain the steps the
system actually needs, and the firmware README documents a banner string the
firmware no longer prints.

You own exactly these files:

* `mosquitto/RUNBOOK.md`
* `firmware/pet_feeder_esp32/README.md`
* `simulation/wokwi_v2/README.md`   (only if the banner/CA text needs the same fix)
* `evidence/W07/test-firmware.sh`   (add the banner guard assertion)

Do not run docker. Do not run the suite.

## Facts already verified (trust them)

* Broker container name: `mypet-mqtt`; compose project `mypet-mqtt`;
  compose file `mosquitto/docker-compose.mqtt.yml`; the compose network is
  therefore `mypet-mqtt_default`.
* Private material root: `mosquitto/private/` (mode 0700), created by
  `scripts/provision.sh`. Contains `ca.key ca.crt certs/ passwd health.opts acl
  log/ backups/`. The **public** CA is `mosquitto/private/certs/ca.crt`.
  `private/` is in `mosquitto/.gitignore` and must never be committed,
  snapshotted or logged.
* The user's Node-RED container is named **`iot-nodered`** (not "mypet-nodered").
  It runs image `nodered/node-red:latest` (Node-RED 5.0.8), was created with
  `docker run -d -p 1880:1880 -v node_red_data:/data --name iot-nodered
  --restart unless-stopped`, and its data volume is `node_red_data`.
  It currently publishes **`0.0.0.0:1880`** (all interfaces) — that is the
  unsafe exposure Review flagged; the new text must fix the *procedure* to
  publish on loopback instead.
* The flow file is `nodered/mypet-flow.json`. Its Node-RED node ids:
  * tab `7f3a1b2c9d4e5f61` (label `MyPet`)
  * `brk-mypet27` — mqtt-broker node, `broker: "mypet-mqtt"`, `port: "8883"`,
    `usetls: true`, `tls: "tls-local"`, `clientid: "iotmypet27-nodered-02"`,
    `credentials: {}` (empty on purpose — the export carries no secret).
  * `tls-local` — tls-config node, `verifyservercert: true`,
    `ca: "/data/certs/ca.crt"`, `certType: "files"`.
    **The `ca` value is a FILE PATH read inside the container with
    `fs.readFileSync`, not a pasted PEM.**
* Node-RED 5 stores node credentials **outside** the flow export in an
  encrypted credential store (`flows_cred.json`, keyed by `credentialSecret` in
  `settings.js`). In the Node-RED 5 editor the broker credentials are entered in
  the **Credentials** tab of the mqtt-broker node dialog, not in the node's
  properties.
* The broker accounts are: `healthcheck feeder01 nodered observer testpub
  feedertest testcmd`. The Node-RED flow must use the **`nodered`** account.
* The broker server certificate SAN (from `mosquitto/config/san.cnf`) contains
  `DNS.1 = mypet-mqtt`, `DNS.2 = host.docker.internal`, `DNS.3 = localhost`,
  `DNS.4 = host.wokwi.internal`, `IP.1 = 127.0.0.1`.
  The broker's cert is issued by `scripts/provision.sh server-cert` and can be
  extended with `--extra-san HOST` (repeatable) for extra DNS names, and
  `--force` to re-issue.
* `scripts/provision.sh fw-header [OUT]` writes the firmware `ca_cert.h` from
  `private/certs/ca.crt`. The default output is
  `firmware/pet_feeder_esp32/src/ca_cert.h`. The header is git-ignored
  (both at repo root and in `firmware/pet_feeder_esp32/.gitignore`).
* `scripts/provision.sh` subcommands: `ca | server-cert | users | status | all |
  fw-header [OUT]`, flags `--root DIR`, `--force`, `--reset-users`,
  `--extra-san HOST`.
* `scripts/provision.sh users` reads each password twice interactively (min 12
  chars) and never echoes it.
* `scripts/broker.sh` is the canonical up/down/logs/status entry point; it
  resolves `MYPET_PRIVATE` to an absolute path.
* `scripts/mqtt-test.sh` is the acceptance matrix. **It restarts and SIGKILLs
  the container it is pointed at** in cases T13a/T13b. Those cases only run
  with `--allow-destructive` AND on a container labelled `mypet.disposable=true`.
  The new text must warn about this.
* The firmware prints its banner at `firmware/pet_feeder_esp32/src/main.cpp`
  line ~517: `Serial.println("IoT Pet Feeder - V2 Networked Prototype");`
* The firmware README currently says:
  `wokwi-cli . --timeout 10000 --expect-text "IoT Pet Feeder - Week 2 Device Prototype"`
  → the expected text is **wrong**; the firmware prints the V2 banner.
* `simulation/wokwi_v2/README.md` already says the expected serial banner is
  `IoT Pet Feeder - V2 Networked Prototype` — it is correct; keep it consistent.
* `simulation/wokwi_v2/` contains `sketch.ino` (a byte-identical copy of
  `firmware/pet_feeder_esp32/src/main.cpp`), `feed_controller.h`,
  `cmd_parser.h`, `mqtt_outbox.h`, `diagram.json`, `libraries.txt`.
  There is **no `ca_cert.h`** there — it must be generated locally and pasted
  into Wokwi (the Wokwi project needs it because the firmware `#include`s it).
* PlatformIO is invoked as `python3 -m platformio run -d firmware/pet_feeder_esp32 -e esp32dev`.
* `firmware/pet_feeder_esp32/platformio.ini` pins `platform = espressif32@...`
  and the three libraries.

## Part 1 — rewrite `mosquitto/RUNBOOK.md` §5

The current §5 is titled "Node-RED attachment (DOCUMENTED ONLY — not executed in
this checkpoint)" and contains only:

```sh
docker network connect mypet-mqtt_default iot-nodered   # attach, keep old networks
# verify: coursework flow_01 still works (http://localhost:1880), old routes intact
docker network disconnect mypet-mqtt_default iot-nodered  # rollback
```

That is not enough: it has no CA copy, no credential entry, no import, no
verification, no rollback of the import, and it does not mention that the
Node-RED container currently publishes 1880 on all interfaces.

Replace §5 with a complete, **reversible** operator procedure for attaching the
EXISTING runtime to the private broker and importing the MyPet flow. It must be
a numbered sequence with exact commands, using the real names above. It must
cover, in order:

1. **Preflight / backup.** State what must be true before starting (broker
   healthy, `private/certs/ca.crt` present, `scripts/provision.sh status`
   shows all users). Give the exact backup commands for the Node-RED data
   before touching anything:
   ```sh
   docker exec iot-nodered sh -c 'cd /data && tar czf /data/flows-backup-$(date +%Y%m%d-%H%M%S).tgz flows.json flows_cred.json settings.js 2>/dev/null || true'
   docker cp iot-nodered:/data/flows.json ./backup/flows.json.$(date +%Y%m%d-%H%M%S)
   ```
   Also say to verify the coursework flow still works and to record its current
   state.
2. **Attach the network.** `docker network connect mypet-mqtt_default iot-nodered`
   — and explain that this is additive: the container keeps its original
   networks, so the coursework flow on `http://localhost:1880` keeps working.
   Give the verification that the container is now on both networks
   (`docker network inspect mypet-mqtt_default --format '{{.Containers}}'`).
3. **Ensure the destination certificate directory exists inside the container**
   and then **copy the PUBLIC CA** into it:
   ```sh
   docker exec iot-nodered mkdir -p /data/certs
   docker cp mosquitto/private/certs/ca.crt iot-nodered:/data/certs/ca.crt
   ```
   State explicitly: only the **public** CA certificate is copied; the CA
   **private key** (`private/ca.key`) and the broker's `server.key` stay on the
   laptop and are never copied into Node-RED. Show the verification
   (`docker exec iot-nodered ls -l /data/certs/ca.crt`).
4. **Fix the exposed port.** The container currently publishes `1880` on all
   interfaces. Give the exact recreate command that keeps the same volume and
   name but binds loopback only:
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
   plus the `docker network connect` again afterwards (a recreated container
   loses its extra networks). Emphasise: **do not** use `-p 1880:1880`
   (all interfaces) and **do not** publish the dashboard separately; the
   dashboard front (see the note below) is the only intended LAN path.
   Note that this step restarts Node-RED, so it must be done in the same
   maintenance window as the import.
5. **Configure the TLS node.** The `tls-local` node in the flow must point at
   the container path `/data/certs/ca.crt`, with `certType: files` and
   `verifyservercert: true`. Explain that this is a **file path**, not a pasted
   PEM, and that the certificate's hostname must match what the client dials
   (`mypet-mqtt` — the DNS name in the broker certificate SAN). If the
   operator must use a different name, give the re-issue command:
   `./scripts/provision.sh --extra-san <name> server-cert --force` and say to
   then update the `servername` field of the `tls-local` node to the same name.
   Mention the `servername` property of the tls-config node explicitly: it
   must equal the name being verified.
6. **Enter the broker credentials locally, without echo.** The `brk-mypet27`
   mqtt-broker node must use the **`nodered`** account and its password.
   Give the Node-RED 5 steps: open the node → **Credentials** tab → set
   *user* `nodered` and the password → Deploy. Emphasise: the password is
   **typed into the editor only**, is never written into `nodered/mypet-flow.json`
   (which must keep `credentials: {}`), never into a shell command line, never
   into a log, and never into the repository. Add the alternative for a
   headless import (the credential is still entered via the editor afterwards;
   a `flows_cred.json` produced elsewhere will not decrypt unless the
   `credentialSecret` matches).
7. **Import only the MyPet tab, with no coursework overwrite.** The flow
   export contains ONE tab (`MyPet`) plus the two config nodes. Give the
   safe editor procedure: Import → Clipboard → the file contents → and
   **choose "import into a new tab / new flow"** so the coursework tab is not
   touched; then confirm that the coursework tab and its nodes are still
   present before deploying. Warn explicitly against pasting into the
   coursework flow and against "replace current flow". If importing by the
   REST API, give the endpoint and the required scope
   (`POST /flows` with a bearer token whose scope is `*`) and note that the
   REST path replaces the whole flow set, so it must only be used on a
   runtime whose flows file you have backed up.
8. **Minimal deploy.** Deploy only the MyPet tab's nodes (Node-RED's
   "Deploy" with the tab selected, or the modified-nodes deploy). Verify the
   deploy list contains only the MyPet nodes before clicking Deploy.
9. **Independent verification.** Give commands that do NOT depend on the
   dashboard: subscribe with the **observer** account to the feeder topic
   tree and publish a probe with the `feeder01` account, e.g.
   ```sh
   mosquitto_sub -h 127.0.0.1 -p 8883 --cafile mosquitto/private/certs/ca.crt \
     -u observer -P '<observer password>' -t 'iotmypet27/feeder01/#' -v
   ```
   and the corresponding `mosquitto_pub` for `feeder01`. State the expected
   result (the telemetry message appears) and that the broker log must show
   the authenticated Node-RED session.
10. **Rollback.** Give the exact reverse steps, in order: undo the import
    (delete the MyPet tab in the editor and Deploy), restore the backed-up
    `flows.json`/`flows_cred.json` if needed, `docker network disconnect
    mypet-mqtt_default iot-nodered`, and how to get back to the previous port
    publishing. State that the broker data, CA and accounts are untouched by
    any of this.

Also:
* Add a short subsection (or a pointer) about the **phone dashboard front**: a
  TLS + authenticated reverse proxy that exposes ONLY the dashboard paths to
  the LAN on port 8443 while Node-RED itself stays on `127.0.0.1:1880`. Keep it
  factual and short; the full procedure lives in
  `mosquitto/dashboard/README.md` (another unit is writing it — reference it by
  path and describe the operator-visible outcome only).
* Add a warning in §3 (the acceptance-matrix section) that `scripts/mqtt-test.sh`
  **restarts and SIGKILLs** the broker container it is pointed at (cases
  T13a/T13b), that these only run with `--allow-destructive` on a container
  labelled `mypet.disposable=true`, and that pointing it at `mypet-mqtt` would
  take the real broker down and write to production topics.
* Keep the rest of the RUNBOOK intact and consistent (the file is referenced by
  the candidate package). Do not delete other sections. Keep the language
  plain and operational; the file is mostly English, keep English.
* Do not invent commands that do not exist. If you are unsure of a flag, state
  the check to run instead.

## Part 2 — fix the firmware README banner (P2-1)

In `firmware/pet_feeder_esp32/README.md`:
* Change the documented `wokwi-cli` smoke command so its `--expect-text`
  matches what the firmware actually prints:
  `"IoT Pet Feeder - V2 Networked Prototype"`.
* The README also describes an old Week-2 workflow (build, `wokwi-cli lint`,
  `wokwi-cli . --interactive`, HiveMQ/T2 test cases). Update it so it is
  accurate for the CURRENT firmware:
  * the project builds with `python3 -m platformio run -d firmware/pet_feeder_esp32 -e esp32dev`;
  * the firmware needs a **generated** `ca_cert.h` (from
    `mosquitto/scripts/provision.sh fw-header`) before it will compile, and
    that file is git-ignored and must never be committed;
  * the firmware connects to the **private** broker over TLS with per-user
    credentials — there is no `test.mosquitto.org` any more;
  * the expected serial output starts with the V2 banner, then
    `NET wifi connecting ...`, `NET ntp synced`, `NET mqtt connected`.
  Keep the existing "Công cụ cần có" / structure of the file but make the
  content correct. Keep it in the same language style as the file (Vietnamese
  prose with English commands) — the file is currently Vietnamese; keep that.
* `simulation/wokwi_v2/README.md`: make sure it states that `ca_cert.h` MUST be
  generated with `provision.sh fw-header` and pasted into the Wokwi project
  before the sketch compiles, and that the expected banner is the V2 banner. It
  mostly does this already; tighten only if needed and do not remove content.

## Part 3 — add a guard so the banner/doc drift cannot come back

In `evidence/W07/test-firmware.sh`, add source-level assertions (in the style
of the existing `assert_contains` / `assert_not_contains` source-invariant
block, which runs after the host regression):

* The firmware source contains the banner literal
  `IoT Pet Feeder - V2 Networked Prototype`.
* `firmware/pet_feeder_esp32/README.md` contains that same banner string, and
  does **not** contain the stale `IoT Pet Feeder - Week 2 Device Prototype`.
* `simulation/wokwi_v2/README.md` also contains the V2 banner and does not
  contain the stale Week-2 banner.

Derive the expected string from the firmware source rather than hard-coding it
twice, so the test fails if either side changes: e.g. extract the banner from
`main.cpp` with `grep`/`sed` into a variable and compare. Use `assert_eq` with
the extracted value, and `assert_contains`/`assert_not_contains` for the READMEs.

Use the harness helpers that already exist in that file
(`assert_eq`, `assert_contains`, `assert_not_contains`, `harness_note`). Do not
change the existing assertions; only add new ones. Keep the file's
`set -u` / deadline / cleanup conventions.

## Deliverable

Report in one paragraph what you changed per file, plus the exact new assertion
names you added to `evidence/W07/test-firmware.sh`.
