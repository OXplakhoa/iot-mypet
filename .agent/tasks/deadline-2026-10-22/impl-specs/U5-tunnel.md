# SPEC U5 — tunnel feasibility preparation, without opening a tunnel (Review §7 / task part E)

## Goal

Correct the tunnel documentation and script where they assert things that the
provider's current documentation does not support, and deliver the **smallest
account/entitlement check** for the selected TCP path — without logging in,
without purchasing anything, without inspecting the private authtoken, and
without opening any public listener.

You own exactly these files:

* `mosquitto/scripts/tunnel.sh`
* `docs/TUNNEL_FEASIBILITY.md`   (new)

Do not run the tunnel. Do not start ngrok. Do not log in. Do not purchase
anything. Do not read or print the authtoken.

## Facts already verified (trust them)

* `ngrok` 3.39.11 is installed at `/opt/homebrew/bin/ngrok`.
* `ngrok version` → `ngrok version 3.39.11`.
* `ngrok config check` → `Valid configuration file at
  /Users/khoado/Library/Application Support/ngrok/ngrok.yml`.
  (This is the ONLY ngrok command that may be run, and it is run by the
  operator, not by this unit. It prints no secret.)
* `ngrok tcp --help` states verbatim: *"Any services which require a stable
  public address should use the --url option. **ngrok requires that you
  reserve a TCP tunnel address for your account before you can use it.**"*
  and its EXAMPLES show `ngrok tcp --url=1.tcp.ngrok.io:27210 3389`.
* The existing `mosquitto/scripts/tunnel.sh`:
  * refuses to forward ports `1880`, `80`, `443`;
  * has a `dry-run` subcommand that prints the tool version, the forward
    target, the lifetime, and an "entitlement" paragraph;
  * has `start` (with a watchdog killing it after `--max-seconds`, default
    3600), `status`, `stop`;
  * stores the endpoint in `private/tunnel/endpoint.txt` (0600) and the pid in
    `private/tunnel/ngrok.pid`;
  * `start` reads the assigned endpoint from `http://127.0.0.1:4040/api/tunnels`
    (the local agent API) and writes it to the endpoint file;
  * it has NO `--url`/reserved-address support today, and it tells the
    operator *"a TCP endpoint needs a RESERVED TCP ADDRESS on the ngrok
    account. Free plan: random address, credit-card verification. Hobbyist
    plan (paid): 1 fixed address."*
  * it also prints a SAN check that greps the broker's server certificate for
    `DNS:$HOST` and, on mismatch, tells the operator to re-issue with
    `./scripts/provision.sh --extra-san $HOST server-cert --force`.

### Provider documentation (read during preparation — cite these)

* **TCP Agent Endpoints** — https://ngrok.com/docs/gateway/endpoints/tcp
  * "Public TCP endpoints are assigned randomly on an ngrok-controlled hostname
    with a **randomly assigned port**. You may not choose the hostname and you
    may not select the port."
  * "If you would like a public TCP endpoint to have a static URL, you must
    first create a TCP Address... When you create a TCP address, **a random
    hostname and port will be assigned to you**, for example
    `1.tcp.ngrok.io:12345`."
  * "**TCP endpoints are only available on a free plan after adding a valid
    payment method to your account.**" (the payment method is a verification
    step; the card is not charged for free-tier TCP use — see the FAQ.)
  * "There is no standard scheme for TCP URLs so ngrok renders them as
    `tcp://`."
* **TCP Addresses** — https://ngrok.com/docs/gateway/tcp-addresses
  * "TCP Addresses enable you to create public TCP Endpoints on a fixed
    address. TCP Addresses are a **host and port tuple**, for example
    `1.tcp.eu.ngrok.io:12345`."
  * A CNAME to the assigned hostname is possible, but "all ports on that
    hostname, even those provisioned to other accounts will then be available
    on your domain" — i.e. a CNAME widens exposure; do not recommend it.
* **Pricing / limits** — https://ngrok.com/docs/pricing-limits and
  https://ngrok.com/pricing
  * Free users: **"TCP Addresses: Random with credit card verification"**;
    Hobbyist: 1; Pay-as-you-go: 100.
  * TCP endpoints are available on all plans.
* **FAQ** — https://ngrok.com/docs/faq
  * "Why am I required to add a payment method to use TCP endpoints on the
    free tier? ... the card will not be charged."
* **Blog** — https://ngrok.com/blog/tcp-endpoints-require-verification

## What must be corrected

The current text in `tunnel.sh` (and the wording it repeats elsewhere) makes
two claims that the current documentation does not support:

1. **"Reserved/paid TCP endpoints are mandatory."** Not true as stated:
   * TCP endpoints themselves are available on **all** plans; on the free plan
     they require a **valid payment method on file** (verification only — the
     card is not charged).
   * What a *reserved TCP Address* buys is a **stable, static URL** (a fixed
     host **and** port tuple). Without one, the endpoint's hostname **and**
     port are **randomly assigned per run**.
   * So the accurate statement is: "the Wokwi demo needs a **stable** endpoint,
     because the broker's TLS certificate must match the hostname the device
     dials. A reserved TCP Address gives that. On the free plan a TCP Address
     is still *random* (so the certificate would need re-issuing for each new
     random hostname) unless the account is on a plan that provides a fixed
     address."
   * The **payment-method requirement** on the free tier is a separate,
     account-level fact that the operator must check — it is not a purchase of
     a "paid endpoint".
2. **"The hostname embeds the assigned port" / "the hostname would have to be
   re-issued every run".** The hostname does **not** embed the port: a TCP
   Address is a *host and port tuple* (`1.tcp.eu.ngrok.io:12345`), and the
   hostname part (`1.tcp.eu.ngrok.io`) is what the TLS certificate must match.
   What changes per run **without** a reserved address is BOTH the hostname and
   the port — so the certificate would need re-issuing for each new random
   hostname. Correct the wording and state the distinction precisely.

Also correct/clarify:

3. **The certificate/SAN requirement is about the HOSTNAME only.** The broker's
   server certificate needs `DNS:<hostname>` for the tunnel hostname; the port
   is irrelevant to certificate matching. Say this explicitly, and keep the
   existing re-issue command
   (`./scripts/provision.sh --extra-san $HOST server-cert --force`).
4. **Re-issuance is the safe path** — the task says to "consider safe
   certificate reissuance for an allocated hostname before device use" and to
   "**Do not adopt a broad wildcard as a shortcut**". So: state that the
   wildcard `*.ngrok.io` (or `*.tcp.ngrok.io`) must **NOT** be added to the
   broker certificate, because the broker CA is private and the wildcard would
   be valid for any ngrok hostname; the correct approach is a **single exact
   DNS SAN** for the allocated hostname, re-issued when the hostname changes.
   Keep the existing exact-hostname SAN check in the script and make it strict
   (it must match the *whole* hostname, not a substring).
5. **The smallest entitlement check.** Deliver, as a documented command the
   operator runs on their own machine (no login, no purchase, no token
   inspection by us):
   * `ngrok config check` — confirms the agent is configured (prints no
     secret);
   * the account's TCP-address entitlement and payment-method state must be
     checked **in the ngrok dashboard** (Endpoints → TCP Addresses, and
     Settings → payment method) — this is an **account-specific unknown** that
     cannot be determined from the repository or from the agent binary, and it
     must be recorded as such, not guessed.
   * Record both the *facts we verified from the documentation* and the
     *account-specific unknowns* separately.
6. **Do not ask the user to purchase a reservation.** Say what the options are
   and let the operator decide; the tunnel work stays gated on the independent
   delta Review.

## Required changes to `mosquitto/scripts/tunnel.sh`

* Rewrite the `dry-run` "entitlement" paragraph with the corrected facts and
  with **citations** (the doc URLs above).
* Add support for a **reserved TCP address** so the operator can actually use a
  stable endpoint: a `--url HOST:PORT` option (or an `--address` option) that
  is passed to `ngrok tcp --url=...`. Validate the value: it must look like
  `HOST:PORT` (host without spaces, port 1–65535). When it is given, the
  script must derive the **hostname** (the part before the colon) for the SAN
  check, and it must tell the operator the exact re-issue command for that
  hostname. Keep the existing behaviour when no address is given (random
  endpoint) but change the wording so it is clear the hostname AND port are
  then random per run and the certificate must be re-issued for each.
* Make the **SAN check strict**: the certificate must contain the exact DNS
  name. Implement it by extracting the SAN list with
  `openssl x509 -noout -ext subjectAltName` and checking for an exact
  `DNS:<host>` entry — not a substring match that could be satisfied by a
  longer/other name. Keep the helpful "re-issue with --extra-san" message.
* **Refuse to widen the SAN**: if the operator passes a wildcard host (containing
  `*`), the script must refuse with a clear explanation (wildcards are not
  acceptable for a private broker CA). This is a hard refusal, not a warning.
* Add the `--url`/`--address` option to the usage/help text and mention the
  destructive/lifetime semantics already present (the watchdog).
* Keep all the existing safety rules: only the MQTT/TLS port may be forwarded,
  `1880`/`80`/`443` are refused, the tunnel has a bounded lifetime, the
  endpoint file is 0600, no credential is written to argv or logged.
* Do not change the `start`/`stop`/`status` behaviour beyond the new option.
* Do not print the authtoken. Do not print the contents of the ngrok config
  file.

## Required new file `docs/TUNNEL_FEASIBILITY.md`

A short, factual document (English) with these sections:

1. **Purpose and status** — preparation only; nothing was opened, no account
   was logged into, nothing was purchased; the tunnel remains gated on the
   independent delta Review.
2. **What the tunnel is for** — the Wokwi device (in the cloud) must reach the
   laptop broker over TLS. Only the MQTT/TLS port is ever forwarded; the
   dashboard front and the Node-RED editor are never tunneled.
3. **Verified facts** (with the doc URLs as citations) — the bullet list from
   "What must be corrected" above: TCP endpoints on all plans; free plan needs
   a payment method (not charged); a reserved TCP Address = host+port tuple
   giving a static URL; without one, hostname AND port are random per run;
   the certificate must match the HOSTNAME only; the port is irrelevant to
   certificate matching.
4. **Consequences for the certificate** — exact SAN needed
   (`DNS:<allocated hostname>`), the re-issue command, why a wildcard is
   refused, and that re-issuance is safe because it only replaces the broker's
   own certificate (the CA is unchanged and the device only needs the CA).
5. **Account-specific unknowns (must be checked by the operator)** — a table:
   | unknown | how to check | why it cannot be checked here |
   |---|---|---|
   | Is a valid payment method on file? | ngrok dashboard → Settings | requires account access; we must not log in |
   | Does the account have a TCP Address / how many? | ngrok dashboard → Endpoints → TCP Addresses | account-specific; free tier gets a *random* address |
   | Is the assigned hostname/port stable across restarts? | create one endpoint and compare with the next | requires starting a tunnel (not done here) |
   Make clear these are **unknowns, not blockers for the source work** — they
   are inputs for the operator.
6. **The smallest entitlement check** — the exact commands the operator runs
   (`ngrok version`, `ngrok config check`, and the dashboard page to open),
   with the note that `ngrok config check` prints no secret and that **no
   private token must be pasted anywhere**.
7. **What was deliberately NOT done** — no tunnel opened, no public listener,
   no account login, no purchase, no token read, no wildcard SAN.
8. **Safety rules that stay** — only the MQTT/TLS port; refuse 1880/80/443;
   bounded lifetime; 0600 state files; the certificate must match the
   hostname.

## Deliverable

Report in one paragraph what you changed in `tunnel.sh` (the new option, the
strict SAN check, the wildcard refusal, the rewritten entitlement text) and
the section list of the new document.
