# Dashboard front (TLS + Basic auth) — operator guide

Publish **only** the Node-RED dashboard to the phone on the laptop LAN, over
TLS, behind HTTP Basic authentication, on port **8443**.

Files that make this up:

| File | Role |
|---|---|
| `dashboard/nginx.conf` | nginx **template** (server block + `map`). The upstream address is a placeholder that the script renders. |
| `dashboard/htpasswd.example` | Format example only — **not** a usable credential. |
| `docker-compose.dashboard.yml` | The front container (pinned nginx digest, read-only mounts, shared docker network). |
| `scripts/dashboard-up.sh` | **The** operator entry point: `cert`, `htpasswd`, `up`, `down`, `status`, `render`. |
| `../../evidence/W07/test-dashboard-security.sh` | Isolated test of the security properties (own network, own containers, own throwaway TLS material). |

Runtime material (never committed, mode 0700/0600):
`mosquitto/private/dashboard/{nginx.conf, htpasswd, tls/dashboard.crt, tls/dashboard.key, tls/ca.crt}`.

---

## 1. What this is — and what it is NOT

**IS:** a small nginx container that terminates TLS and HTTP Basic auth and
proxies **only** the dashboard paths (`/ui/`, `/ui/manifest.json`,
`/ui/socket.io/`) to the Node-RED container on the private docker network.

**IS NOT:**

* **NOT** the Node-RED editor. `/` is 404 through this front.
* **NOT** the Node-RED admin API. `/flows`, `/auth/token`, `/settings`,
  `/nodes` are 404 through this front — with *and* without credentials.
* **NOT** a way to reach the MQTT broker. The broker keeps its own TLS
  listener on loopback (8883); nothing here forwards to it.
* **NOT** a public endpoint. It listens on the laptop LAN only, and only
  while the laptop is on.

The dashboard is an Angular SPA: the live values arrive over the **Socket.IO
transport under `/ui/socket.io/`** (not `/socket.io/`). That transport is
authenticated exactly like the pages, otherwise the data channel would stay
open to anybody who reaches port 8443.

## 2. Prerequisites

* Node-RED running as a container (`iot-nodered` by default) and attached to
  the shared docker network (see §6).
* The broker CA already provisioned:
  `mosquitto/scripts/provision.sh ca` → `mosquitto/private/ca.crt`,
  `mosquitto/private/ca.key` and the public copy
  `mosquitto/private/certs/ca.crt`.
* `openssl`, `htpasswd` (`/usr/sbin/htpasswd` on macOS) and `docker`
  (with the `docker compose` plugin) installed.
* The phone and the laptop on the same Wi-Fi.

## 3. Certificate — the phone must be able to **verify** it

The dashboard certificate is issued by the **broker's own private CA**, so the
phone can verify it. Two supported options; **option A is the simpler one**.

### Option A — internal CA trust (recommended)

The phone installs the public CA certificate as a trusted CA; the dashboard
certificate carries a **DNS name** the phone can resolve.

```sh
cd mosquitto
# 1. CA on the phone (public material, safe to copy):
#    transfer mosquitto/private/certs/ca.crt to the phone and install it as a
#    trusted CA certificate (iOS: Settings > General > About > Certificate
#    Trust Settings; Android: Settings > Security > Encryption & credentials >
#    Install a certificate > CA certificate).

# 2. A name the phone can resolve (a local hostname or a mDNS name):
./scripts/dashboard-up.sh cert --host mypet-dashboard.local
```

The command prints the SAN list and the fingerprint. The private key stays in
`mosquitto/private/dashboard/tls/dashboard.key` (mode 0600) and is never
printed, never copied to the phone, never committed.

The SAN always contains `IP:127.0.0.1` in addition to the name you gave, so
that the operator can verify the front locally (`curl --cacert
mosquitto/private/dashboard/tls/ca.crt https://127.0.0.1:8443/ui/` → 401).

### Option B — LAN-IP SAN (no CA install, but the IP changes often)

The certificate carries the laptop's LAN IP, the phone browses
`https://<LAN-IP>:8443/ui/`, and the phone still has to trust the CA — the
SAN only fixes the *name*, never the trust. Install the CA as in option A.

```sh
cd mosquitto
LAN_IP="$(ipconfig getifaddr en0 || ipconfig getifaddr en1)"
echo "LAN IP: $LAN_IP"
./scripts/dashboard-up.sh cert --ip "$LAN_IP"
```

`provision.sh --extra-san <name> server-cert --force` adds **DNS names only**
(no IP SAN), so for an IP SAN use the explicit command below (this is exactly
what `dashboard-up.sh cert --ip` runs):

```sh
cd mosquitto
LAN_IP="$(ipconfig getifaddr en0 || ipconfig getifaddr en1)"
mkdir -p private/dashboard/tls && chmod 700 private/dashboard private/dashboard/tls

openssl req -newkey rsa:2048 -nodes \
  -keyout private/dashboard/tls/dashboard.key \
  -out     private/dashboard/tls/dashboard.csr \
  -subj    "/CN=mypet-dashboard/O=IoT-MyPet-27"

cat > private/dashboard/tls/dashboard.ext <<EOF
basicConstraints = CA:FALSE
keyUsage = digitalSignature, keyEncipherment
extendedKeyUsage = serverAuth
subjectAltName = DNS:mypet-dashboard, IP:${LAN_IP}, IP:127.0.0.1
EOF

openssl x509 -req -in private/dashboard/tls/dashboard.csr \
  -CA private/ca.crt -CAkey private/ca.key -CAcreateserial \
  -days 825 -sha256 -extfile private/dashboard/tls/dashboard.ext \
  -out private/dashboard/tls/dashboard.crt

chmod 0600 private/dashboard/tls/dashboard.key private/dashboard/tls/dashboard.crt
rm -f  private/dashboard/tls/dashboard.csr private/dashboard/tls/dashboard.ext
```

* The **CA private key** (`private/ca.key`, mode 0600) is used here and
  **nowhere else**. It is never copied to the phone, never copied into a
  container, never committed.
* The generated **dashboard key** stays only in the runtime directory
  (`mosquitto/private/dashboard/tls/`), mode 0600, and is mounted read-only
  into the container.

### Renewal when the LAN IP changes

The LAN IP changes whenever the laptop joins another network. Re-issue the
certificate with the new IP and restart the front — **the CA trust on the
phone does not have to be redone**, the CA is the same:

```sh
cd mosquitto
LAN_IP="$(ipconfig getifaddr en0 || ipconfig getifaddr en1)"
./scripts/dashboard-up.sh cert --ip "$LAN_IP" --force   # --force replaces the old certificate
./scripts/dashboard-up.sh up                            # re-render + restart the front
```

### Removing the trust from the phone

Delete the installed CA certificate from the phone's *trusted credentials*
(iOS: Settings > General > About > Certificate Trust Settings > delete the
MyPet CA; Android: Settings > Security > Encryption & credentials > User
credentials > delete the MyPet CA). After that the phone no longer trusts
this dashboard certificate — and nothing else changes on the laptop.

## 4. The dashboard credential (separate from everything else)

```sh
cd mosquitto
./scripts/dashboard-up.sh htpasswd --user mypet
# type the password twice (never echoed, never in argv, never logged)
```

* The password is stored **only** as a hash in
  `mosquitto/private/dashboard/htpasswd` (mode 0600).
* This credential is **separate** from the MQTT accounts (broker `passwd`) and
  from the Node-RED `adminAuth` account. It is not shared with them and it is
  not reused anywhere else.
* Choose a **unique** password (at least 12 characters). It is the only thing
  between the LAN and the dashboard. Do not use a default or a shared
  password, and do not treat a hash from `dashboard/htpasswd.example` as a
  credential — that file is a *format* example with a placeholder.
* The file contains two entries for the same user: a bcrypt entry (what
  `htpasswd` produces, the documented format) and a SHA-512 crypt entry.
  nginx verifies a Basic-auth hash with the libc `crypt()` of the image, and
  bcrypt is not implemented by every libc (musl, used by the alpine image,
  included). nginx tries every line that matches the user name, so the login
  works on any libc.

Rotate it any time with the same command; `up` refuses to start when the file
is missing or wider than 0600.

**Troubleshooting:** if the phone gets **HTTP 500** (not 401) the nginx
worker could not read the credential file. On Docker Desktop (macOS) the
0600 file is readable through the file-sharing layer, exactly like the
broker's own `private/passwd`. On a plain Linux docker host the worker runs
as uid 101 and cannot read a 0600 file owned by the operator: give the file
to that uid (`chown 101:101 mosquitto/private/dashboard/htpasswd`) or keep
the front on Docker Desktop. `dashboard-up.sh status` shows the answer of
`https://127.0.0.1:8443/ui/` so this is visible at once.

## 5. Start / stop / status

```sh
cd mosquitto
./scripts/dashboard-up.sh up       # render + start the front on 8443
./scripts/dashboard-up.sh status   # container, port, file modes, SAN, self-check
./scripts/dashboard-up.sh render   # print the effective nginx config (nothing starts)
./scripts/dashboard-up.sh down     # stop + remove the front (runtime files stay)
```

`up` refuses to start when:

* `private/dashboard/htpasswd` is missing or has a mode wider than 0600;
* `private/dashboard/tls/dashboard.key` is missing or has a mode wider than
  0600;
* the certificate is missing.

The script resolves every path from its own location, so it works from any
directory. `MYPET_DASHBOARD_DIR` overrides the runtime directory (default
`mosquitto/private/dashboard`); `MYPET_DASHBOARD_UPSTREAM`,
`MYPET_DASHBOARD_NETWORK`, `MYPET_DASHBOARD_PORT` and
`MYPET_DASHBOARD_PROJECT` override the upstream, the shared network, the
published port and the compose project.

## 6. Port binding — why the editor must stay private

* The front publishes **`0.0.0.0:8443`** — that is the phone's door.
* **Node-RED itself stays bound to `127.0.0.1:1880`** (loopback only). The
  front reaches it *inside* the docker network, by container name
  (`http://iot-nodered:1880`), never by `127.0.0.1`: a container's loopback is
  the container itself, not the host and not another container.

Both containers must share one docker network:

```sh
docker network inspect mypet-lan >/dev/null 2>&1 || docker network create mypet-lan
docker network connect mypet-lan iot-nodered    # once; Node-RED keeps running
```

`dashboard-up.sh up` creates the network if it is missing, warns when Node-RED
is not attached and prints the exact `docker network connect` line. It never
recreates or restarts Node-RED.

**If the editor were published (1880 on the LAN), then:**

* anybody on the Wi-Fi could open the editor, and the editor's own
  `adminAuth` is the only thing between them and the flows (the flows hold
  the MQTT credentials of the `nodered` account);
* the flows can be *changed* — a wrong flow can command the feeder;
* the dashboard's transport (`/ui/socket.io/`) would be reachable without the
  Basic-auth layer this front adds, so the live data channel would be open;
* the `/flows`, `/auth/token`, `/settings`, `/nodes` endpoints would answer
  with the editor's session cookie instead of 404.

That is why this front answers **404 for everything except `/ui`**, and why
1880 stays on loopback.

## 7. What the operator sees on the phone

1. The phone and the laptop are on the same Wi-Fi.
2. The phone opens **`https://<host-or-lan-ip>:8443/ui/`** — the name must be
   one of the certificate's SANs (`dashboard-up.sh status` prints them).
3. The browser asks for the Basic-auth credential: type the dashboard user
   and the password from §4.
4. The dashboard renders and the live values update (the values come over the
   authenticated `/ui/socket.io/` transport).

**No certificate warning may be bypassed.** Do not accept a warning, do not
"continue anyway", do not turn verification off in the browser. If the
browser shows a warning, the certificate or the SAN is wrong:

* the SAN must contain the exact name/IP the phone dialled (§3) — a name that
  is *not* in the SAN is rejected by the client;
* the phone must trust the CA (`mosquitto/private/certs/ca.crt`);
* the laptop clock must be right (a certificate outside its validity window
  is rejected).

A **verified** connection is the only acceptable outcome.

## 8. Rollback

```sh
cd mosquitto
./scripts/dashboard-up.sh down
```

The front is stopped and removed; **Node-RED keeps running untouched**, the
broker keeps running, and the certificate plus the credential stay on the
laptop in `mosquitto/private/dashboard/` (delete that directory to remove the
credential as well). The shared docker network is not deleted (Node-RED may be
attached to it). Nothing else has to be undone.

## 9. Evidence

`../../evidence/W07/test-dashboard-security.sh` proves the properties above in an
isolated sandbox (its own network, its own containers, its own throwaway CA
and credential): 401 without/with wrong credentials, 200 with the right
credential, 404 for `/`, `/flows`, `/auth/token`, `/settings`, `/nodes`, TLS
verification on by default, hostname/SAN verification, and two negative
controls (a deliberately broken configuration that leaves the Socket.IO
transport unauthenticated).
