# Tunnel feasibility — TCP path for the Wokwi demo (preparation only)

## 1. Purpose and status

This document records what is **known** about the ngrok TCP path for the MyPet
demo, and what is **still unknown** because it depends on a specific ngrok
account.

Status: **preparation only.**

* No tunnel was opened, and no public listener was created.
* No ngrok account was logged into, and no plan was changed.
* Nothing was purchased.
* The private authtoken was never read, printed, copied or inspected, and the
  contents of the ngrok configuration file were never printed.
* The tunnel work stays **gated on the independent delta Review**. This
  document is an input to that review, not a green light to start a tunnel.

It replaces the earlier wording that claimed "a TCP endpoint needs a RESERVED
TCP ADDRESS on the ngrok account / a paid endpoint". That claim is not
supported by the provider's current documentation (see §3).

## 2. What the tunnel is for

The Wokwi device (an ESP32 simulated **in the cloud**) must reach the broker
that runs **on the operator's laptop**, over TLS. The laptop is not reachable
directly from the cloud, so a TCP tunnel is used for the demo (decision D-15:
a TCP tunnel over the public internet, no VPS, no private gateway).

Scope of the tunnel, and nothing beyond it:

* **Only the MQTT/TLS port (8883 by default) is ever forwarded.**
* The **Node-RED editor is never tunneled** — port 1880 is refused by the
  script, because the editor is a control surface.
* The **dashboard front is never tunneled** either; it stays local to the
  laptop (and to a phone on the same Wi-Fi, if that is used).
* The broker is never exposed directly: the tunnel carries the TLS MQTT
  listener only, and the broker still requires TLS + username + password +
  ACL.

## 3. Verified facts

These come from the provider's current documentation (read during preparation)
and from the installed agent's own help text. They are **facts about the
provider**, not about any particular account.

* **TCP endpoints are available on all plans.**
  <https://ngrok.com/docs/gateway/endpoints/tcp>
* **On the free plan, TCP endpoints require a valid payment method on the
  account.** This is a *verification* step: "the card will not be charged"
  (FAQ). It is **not** a purchase of a "paid endpoint".
  <https://ngrok.com/docs/gateway/endpoints/tcp> ·
  <https://ngrok.com/docs/faq> ·
  <https://ngrok.com/blog/tcp-endpoints-require-verification>
* **A reserved TCP Address buys a stable, static URL.** A TCP Address is a
  **host and port tuple**, for example `1.tcp.eu.ngrok.io:12345`.
  <https://ngrok.com/docs/gateway/tcp-addresses>
* **Without a reserved address, the hostname *and* the port are assigned
  randomly at every run** — "You may not choose the hostname and you may not
  select the port."
  <https://ngrok.com/docs/gateway/endpoints/tcp>
* **The hostname does not embed the port.** The two are separate parts of the
  tuple; the port is chosen independently of the name.
  <https://ngrok.com/docs/gateway/tcp-addresses>
* **Certificate matching is about the HOSTNAME only.** The broker's server
  certificate must carry `DNS:<hostname>` for the hostname the device dials.
  The **port is irrelevant** to certificate matching — a certificate is never
  matched against a port number.
* **TCP address allowance per plan:** free = "Random with credit card
  verification"; Hobbyist = 1 fixed address; pay-as-you-go = 100. TCP
  *endpoints* (as opposed to addresses) are available on all plans.
  <https://ngrok.com/docs/pricing-limits> · <https://ngrok.com/pricing>
* **The agent's own wording** (`ngrok tcp --help`): *"ngrok requires that you
  reserve a TCP tunnel address for your account before you can use it."* —
  that is the CLI's wording about reserving an *address* (used with
  `--url`); the provider documentation above is the authority on which plans
  can create TCP endpoints.
* **A CNAME to the assigned hostname is not recommended here:** the provider
  notes that "all ports on that hostname, even those provisioned to other
  accounts will then be available on your domain", which widens exposure.
  <https://ngrok.com/docs/gateway/tcp-addresses>

**Corrected statement of the constraint.** The demo needs a **stable**
endpoint, because the broker's TLS certificate must match the hostname the
device dials. A reserved TCP Address provides that. On the free plan a TCP
Address is still **random** (so the certificate would need re-issuing for each
new random hostname) unless the account is on a plan that provides a fixed
address. The free-tier payment-method requirement is a **separate,
account-level fact** that the operator must check — not a purchase of a paid
endpoint.

## 4. Consequences for the certificate

* The broker's server certificate needs **one exact DNS SAN** for the
  allocated tunnel hostname: `DNS:<allocated-hostname>`.
  The **port is irrelevant** to certificate matching, so changing the port
  alone never invalidates the certificate; changing the **hostname** does.
* Re-issue command (unchanged, still the only supported way to add a SAN):

  ```sh
  ./scripts/provision.sh --extra-san <allocated-hostname> server-cert --force
  ```

* **Re-issuance is the safe path.** It only replaces the broker's *own*
  server certificate. The private CA is unchanged, the device only needs the
  CA, and no other certificate in the system is touched.
* **A broad wildcard must NOT be used as a shortcut.** `*.ngrok.io` or
  `*.tcp.ngrok.io` must not be added to the broker certificate: the broker CA
  is private, so such a certificate would be valid for **any** ngrok hostname,
  which defeats the point of a private CA. Use a single exact DNS SAN for the
  allocated hostname and re-issue it when the hostname changes.
  `mosquitto/scripts/tunnel.sh` therefore **refuses** a wildcard host
  (`*`) as a hard error, not a warning.
* `mosquitto/scripts/tunnel.sh` checks the certificate strictly: it extracts
  the SAN list with `openssl x509 -noout -ext subjectAltName` and requires an
  **exact** `DNS:<hostname>` entry. A substring match is not accepted, so
  `DNS:1.tcp.ngrok.io.evil.example` does **not** satisfy a requirement for
  `DNS:1.tcp.ngrok.io`.

## 5. Account-specific unknowns (must be checked by the operator)

These are **unknowns, not blockers for the source work**: they are inputs the
operator supplies. Nothing in the repository, and nothing in the agent binary,
can answer them without touching the account.

| unknown | how to check | why it cannot be checked here |
|---|---|---|
| Is a valid payment method on file? | ngrok dashboard → Settings | requires account access; we must not log in |
| Does the account have a TCP Address / how many? | ngrok dashboard → Endpoints → TCP Addresses | account-specific; free tier gets a *random* address |
| Is the assigned hostname/port stable across restarts? | create one endpoint and compare with the next | requires starting a tunnel (not done here) |

Options, for the operator to decide — no purchase is requested here:

1. **Use a random endpoint** (no reservation): works on any plan with TCP
   endpoints, but the hostname *and* port change per run, so the broker
   certificate must be re-issued for every new hostname before the device
   dials.
2. **Reserve a TCP Address** on an account that provides one: the endpoint
   becomes stable, the certificate is issued once, and `--url HOST:PORT` can
   be used with `mosquitto/scripts/tunnel.sh`.

## 6. The smallest entitlement check

Run by the operator, on their own machine:

```sh
ngrok version        # expect: ngrok version 3.39.11
ngrok config check   # expect: Valid configuration file at .../ngrok/ngrok.yml
```

Then open the ngrok dashboard:

* **Endpoints → TCP Addresses** — does the account have an address, and is it
  a fixed one or a random one?
* **Settings → payment method** — is a valid payment method on file (needed
  for TCP endpoints on the free plan)?

Notes:

* `ngrok config check` **prints no secret**. It is the only ngrok command
  needed for this check.
* **No private token may be pasted anywhere** — not into a chat, a ticket, a
  document, a screenshot, or a shell history. Nothing in this workflow reads
  the authtoken.

The script supports the reserved-address case directly:

```sh
./scripts/tunnel.sh dry-run --url 1.tcp.eu.ngrok.io:27210
```

`--url HOST:PORT` (or `--address`) is passed to `ngrok tcp --url=...`; the
hostname part is derived automatically and used for the strict SAN check, and
the script prints the exact re-issue command for that hostname.

## 7. What was deliberately NOT done

* No tunnel was opened, and no public listener was created.
* No ngrok account was logged into; no dashboard page was read on the
  operator's behalf.
* Nothing was purchased and no plan was changed.
* The private authtoken was never read or printed, and the ngrok
  configuration file was never printed.
* No wildcard SAN (`*.ngrok.io`, `*.tcp.ngrok.io`) was added to the broker
  certificate, and the script refuses one.
* No Wokwi run, no device handshake and no end-to-end acceptance claim is
  implied by this document.

## 8. Safety rules that stay

* **Only the MQTT/TLS port is forwarded** — the dashboard front and the
  Node-RED editor are never tunneled.
* **Ports 1880, 80 and 443 are refused** by `mosquitto/scripts/tunnel.sh`.
* **Bounded lifetime**: the tunnel is killed by the script's watchdog after
  `--max-seconds` (default 3600) and dies with the script.
* **0600 state files**: the public endpoint is written to
  `private/tunnel/endpoint.txt` with mode 0600, the pid to
  `private/tunnel/ngrok.pid`.
* **The certificate must match the hostname** (exact DNS SAN); the port is
  irrelevant to certificate matching.
* **No credential is written to argv or logged**; the tunnel carries TLS
  end-to-end and the MQTT credentials stay in the MQTT layer.
