# SPEC U3 — authenticated phone dashboard front (Review P1-3)

## Goal

Ship a **minimal TLS + authentication front** that exposes ONLY the dashboard to
the phone on the laptop LAN (port 8443), while the Node-RED editor stays
private. Nothing about the editor, the admin API or `/flows` may be reachable.

You own exactly these files (all NEW except the last two):

* `mosquitto/dashboard/nginx.conf`      (new)
* `mosquitto/dashboard/README.md`        (new)
* `mosquitto/dashboard/htpasswd.example` (new)
* `mosquitto/docker-compose.dashboard.yml` (new)
* `mosquitto/scripts/dashboard-up.sh`    (new)
* `evidence/W07/test-dashboard-security.sh` (new)

Do not run docker. Do not run the suite. Do not modify `mosquitto/RUNBOOK.md`
(another unit owns it; it will reference your files by path).

## Facts already verified empirically (trust them)

Everything below was measured on this machine. Do not re-derive; design to it.

### The real dashboard routes (node-red-dashboard 3.6.6, Node-RED 5.0.8)

* `RED.httpNodeRoot` is `/`, the dashboard's `settings.path` is `ui`, so the
  dashboard is mounted at `/ui`.
* Dashboard HTML / static assets: `GET /ui/` → **200**. `GET /ui` → **301**
  (redirect to `/ui/`).
* `GET /ui/manifest.json` → 200.
* **The dashboard's Socket.IO transport path is `/ui/socket.io/`** — NOT
  `/socket.io/`. Verified: `GET /ui/socket.io/?EIO=4&transport=polling` → 200
  with body `0{"sid":"...","upgrades":["websocket"],"pingInterval":25000,...}`;
  `GET /socket.io/?EIO=4&transport=polling` → **404**.
  The module builds it as `join(httpNodeRoot, settings.path, 'socket.io')`.
* The dashboard is an Angular SPA: the values arrive over that Socket.IO
  connection, so **the WebSocket/polling transport must be protected too** —
  protecting only `/ui/` would leave the live data channel open.
* Editor / admin paths that must NEVER be reachable through the front:
  `/`, `/flows`, `/auth/token`, `/settings`, `/nodes`, `/comms`, `/ui` is the
  only dashboard entry.

### nginx behaviour that was actually measured

* `nginx:1.27-alpine` works; a `map $http_upgrade $connection_upgrade { default
  upgrade; '' close; }` block is REQUIRED at the top level (an
  `unknown "connection_upgrade" variable` error makes nginx refuse to start
  otherwise).
* `auth_basic` + `auth_basic_user_file` works; without credentials nginx
  answers **401**; with the wrong password **401**.
* `location / { return 404; }` makes every non-dashboard path **404** —
  including with valid credentials. That is how the editor stays private.
* TLS with a certificate whose SAN does not match the dialled name is
  **rejected** by the client (curl exit 60). A self-signed cert with
  `subjectAltName=DNS:...,IP:127.0.0.1` works for `https://127.0.0.1/`.
* Image digest to pin (verified pulled on this machine):
  `nginx:1.27-alpine@sha256:65645c7bb6a0661892a8b03b89d0743208a18dd2f3f17a54ef4b76fb8e2f2a10`
* `htpasswd -nbBC 4 <user> <pass>` produces a bcrypt entry
  (`user:$2y$04$...`). `htpasswd` is at `/usr/sbin/htpasswd` on this machine.
* **A proxy container's `127.0.0.1` is NOT the host and NOT the Node-RED
  container.** The front must reach Node-RED over a real private network
  route: put both containers on the same docker network and address Node-RED
  by its **container name / network alias** (e.g. `http://iot-nodered:1880`),
  never `127.0.0.1`.

### Certificate / trust facts

* The broker's private CA lives in `mosquitto/private/` (0700). Its **public**
  CA certificate is `mosquitto/private/certs/ca.crt`.
* `scripts/provision.sh` can issue a server certificate with extra SANs:
  `./scripts/provision.sh --extra-san <name> server-cert --force`
  (the flag is repeatable). `--extra-san` currently only adds **DNS** names —
  see the note below.
* The phone must be able to verify the certificate. Two workable options, both
  of which must be supported/documented:
  a. **Internal CA trust**: install `mosquitto/private/certs/ca.crt` on the
     phone as a trusted CA, and issue the dashboard certificate with a SAN for
     a name the phone can resolve.
  b. **LAN-IP SAN**: issue the dashboard certificate with the laptop's LAN IP
     in the SAN, and have the phone browse `https://<LAN-IP>:8443/`.
* **Never** require the user to disable verification or click through a
  certificate warning. The instructions must produce a *verified* connection.
* The CA **private key** must never be copied to the phone, to a container, or
  into the repository; only the public CA certificate is distributable.

## Required design

### 1. `mosquitto/dashboard/nginx.conf`

An nginx server block that:

* listens on **8443** with TLS (`ssl_certificate` / `ssl_certificate_key` from a
  mounted directory), `ssl_protocols TLSv1.2 TLSv1.3`;
* requires HTTP Basic authentication **for the dashboard paths only**:
  * `location = /ui` and `location /ui/` → proxy to Node-RED;
  * the WebSocket/polling transport under `/ui/socket.io/` must also be
    authenticated **and** must support the WebSocket upgrade
    (`proxy_http_version 1.1; proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection $connection_upgrade;`). Put the
    `map $http_upgrade $connection_upgrade` block at the top of the file;
* **denies everything else** with `location / { return 404; }` — no catch-all
  reverse proxy, no `/flows`, no `/auth`, no `/settings`, no `/nodes`, no
  editor;
* passes `X-Forwarded-Proto` and `Host` to the upstream so the SPA builds
  correct URLs;
* does **not** log credentials, and does not enable access logging of the
  Basic-auth header (nginx never logs it by default; do not add
  `log_format` that includes `$http_authorization`).

The upstream address must be configurable, not hard-coded to one host. Use an
`envsubst`-style template placeholder that the startup script substitutes, e.g.
`__UPSTREAM__`, and have `dashboard-up.sh` render the final config from the
template into the runtime directory. Document that.

### 2. `mosquitto/dashboard/README.md`

The operator procedure. It must cover:

* **What this is and what it is not**: it publishes ONLY the dashboard; it does
  NOT publish the Node-RED editor, the admin API, or the MQTT broker.
* **Prerequisites**: Node-RED running and reachable on the private docker
  network; the broker CA public certificate available; `openssl`, `htpasswd`,
  `docker` present.
* **Certificate issuance for the dashboard.** Give the exact commands using the
  existing tooling. Because the phone needs to *verify* the certificate, give
  the two supported options (internal-CA trust and LAN-IP SAN) and say which
  is simpler. For the LAN-IP option the operator needs the laptop's LAN IP:
  `ipconfig getifaddr en0` (also try `en1`). Note that `provision.sh
  --extra-san` currently adds DNS names only, so for an IP SAN the operator
  must either use a **DNS name** the phone resolves (e.g. a local hostname) or
  issue the dashboard certificate with a small, explicit `openssl` command
  that includes `IP:<LAN-IP>` in the SAN — give that exact command, using the
  CA key from `mosquitto/private/` (0600, never copied anywhere), and state
  that the resulting key file must be chmod 0600 and must live only in the
  runtime directory, never in the repository.
  Give the **renewal** procedure for when the LAN IP changes (re-issue with the
  new IP; the phone trust of the CA does not need to be redone) and the
  **trust removal** procedure (delete the CA from the phone's trusted
  credentials).
* **Credential creation**: a command that creates the dashboard's own Basic
  auth user with `htpasswd` into a **0600** file inside the runtime directory.
  State that this credential is **separate** from the MQTT accounts and from
  the Node-RED `adminAuth` credential, and that it must not be a shared or
  default password (generate or choose a unique one; do not ship a
  pre-computed hash of a known password as if it were usable).
* **Start / stop / status** via `mosquitto/scripts/dashboard-up.sh`.
* **Port binding**: the front publishes **8443** on the laptop LAN
  (`0.0.0.0:8443` is the intent for phone access), while Node-RED itself stays
  bound to `127.0.0.1:1880`. Explain WHY the editor must not be published and
  what breaks if it is.
* **What the operator sees on the phone**: open
  `https://<host-or-ip>:8443/ui/`, accept the Basic-auth prompt with the
  dashboard credential, and the dashboard renders.
* **Rollback**: stop and remove the front; Node-RED keeps running untouched;
  the certificate and credential files stay on the laptop.
* An explicit statement that **no certificate warning may be bypassed** and
  that if the browser shows a warning, the certificate or the SAN is wrong.

### 3. `mosquitto/dashboard/htpasswd.example`

A 3–6 line commented EXAMPLE file showing the format (`user:$2y$...`) with a
placeholder hash — clearly marked as a placeholder that must be replaced, never
a usable credential. Do not put a real password anywhere.

### 4. `mosquitto/docker-compose.dashboard.yml`

A compose file for the front that:

* uses the pinned nginx digest (see the facts above);
* mounts the rendered nginx config, the TLS material and the htpasswd file
  **read-only** from the runtime directory;
* joins the **same docker network as Node-RED** and reaches Node-RED by
  container name (never `127.0.0.1`);
* publishes `8443:8443`;
* has `restart: unless-stopped`;
* contains **no secret** (no inline password); the credential lives only in the
  mounted htpasswd file.

Use a distinct compose project name (e.g. `mypet-dashboard`) so it can never
collide with the broker's project.

### 5. `mosquitto/scripts/dashboard-up.sh`

The operator entry point. Subcommands:

* `cert`   — issue/renew the dashboard TLS certificate into the runtime
  directory (0600 key), using the CA in `mosquitto/private/`. It must NOT
  print the private key or the CA key. It should support `--host <name>` and
  `--ip <addr>` (both optional, at least one required) and `--force`.
* `htpasswd` — create/rotate the dashboard Basic-auth user in the runtime
  directory (0600). Read the password from the tty **without echo** (use
  `read -s`) and never echo it, never put it in argv.
* `up`     — render the config from the template with the real upstream
  address, then `docker compose -p mypet-dashboard -f
  mosquitto/docker-compose.dashboard.yml up -d`.
* `down`   — stop and remove the front (keep the runtime files).
* `status` — show whether it is running and on which port.
* `render` — print the effective nginx config without starting anything
  (useful for review).

Requirements:
* `set -eu`; resolve paths relative to the script location so it works from
  anywhere; `MYPET_DASHBOARD_DIR` may override the runtime directory
  (default `mosquitto/private/dashboard`, mode 0700).
* Never print a password or a private key. Never echo the Basic-auth password.
* Refuse to start if the htpasswd file is missing or has mode wider than 0600
  (print a clear message).
* Refuse to start if the TLS key is missing or has mode wider than 0600.
* No `docker rm -f` of anything that is not the front's own container.

### 6. `evidence/W07/test-dashboard-security.sh`

An **isolated, disposable** integration test of the front. It must:

* create its OWN throwaway network, its OWN nginx container and its OWN
  throwaway TLS material under a `mktemp -d` directory (0700). It must NOT
  touch the operator's real dashboard, the real `iot-nodered` container, the
  real `mosquitto/private/`, or any production topic;
* bring up a **stub upstream** that mimics the dashboard routes
  (`/ui/`, `/ui/manifest.json`, `/ui/socket.io/`) and mimics the editor routes
  (`/flows`, `/auth/token`, `/settings`, `/nodes`, `/`) — the stub may be a
  tiny `python3 -m http.server`-style script or a small node script; it must be
  started as a container on the same network so the "container 127.0.0.1 is not
  the upstream" rule is genuinely exercised (address the stub by its network
  alias, not by 127.0.0.1);
* use the **real** `mosquitto/dashboard/nginx.conf` template and the **real**
  `mosquitto/scripts/dashboard-up.sh` rendering path (render the template with
  the stub's alias as the upstream) so the test covers the shipped config, not
  a copy;
* assert the security properties with `curl`:
  | request | expected |
  |---|---|
  | `GET /ui/` **without** credentials | **401** |
  | `GET /ui/` with **wrong** credentials | **401** |
  | `GET /ui/` with **correct** credentials | **200** and the stub's dashboard body |
  | `GET /ui/manifest.json` without credentials | **401** |
  | `GET /ui/socket.io/?EIO=4&transport=polling` **without** credentials | **401** |
  | `GET /ui/socket.io/?EIO=4&transport=polling` with correct credentials | **200** and a body starting with `0{` (the Socket.IO handshake) |
  | `GET /flows` with correct credentials | **404** |
  | `GET /auth/token` with correct credentials | **404** |
  | `GET /settings` with correct credentials | **404** |
  | `GET /nodes` with correct credentials | **404** |
  | `GET /` with correct credentials | **404** |
  | `GET /flows` without credentials | **404** |
* also assert the **TLS** properties:
  * `curl --cacert <the test CA> https://127.0.0.1:<port>/ui/` succeeds;
  * `curl` **without** `--cacert` against the self-signed cert **fails**
    (non-zero exit) — i.e. verification is on by default and cannot be
    silently bypassed;
  * dialling a name that is **not** in the certificate's SAN **fails**
    (use `curl --resolve` to force a different SNI/host) — this proves the
    hostname is actually verified;
  * the certificate's SAN contains the expected name (assert with `openssl
    x509 -noout -ext subjectAltName`).
* **negative controls**: run one assertion against a deliberately broken
  configuration and show it fails. Concretely: start a second nginx instance
  whose config omits `auth_basic` on the socket.io location, and assert that
  the socket.io endpoint then answers **200 without credentials** — proving
  that the "401 without credentials" assertion can actually fail. Print both
  results in the log.
* use the shared harness `evidence/W07/lib/harness.sh` exactly like the other
  suites: `source` it, use `deadline_run` for every child (external wall-clock
  limit + process-group cleanup), use `assert_eq`/`assert_contains`/
  `assert_file`/`assert_dir`, and end with `harness_summary`.
* total wall-clock budget ≤ 300 s; every child bounded.
* cleanup must remove ONLY the resources it created (its own container names,
  its own network, its own temp dir). Never `docker rm -f` an unknown name;
  never `docker system prune`; never touch `iot-nodered`.
* **No password in the log**: the test's throwaway Basic-auth password is
  generated by the test itself and must never be printed. The `curl -u` form
  puts it in argv — that is acceptable for a throwaway test credential, but
  make sure the script does not echo the command line, and use a 0600 curl
  config file (`curl -K`) or `--netrc`-style file where practical so it does
  not appear in the process table.

## Deliverable

Report in one paragraph per file, plus the list of security properties the
test asserts and the two negative controls it runs.
