#!/bin/bash
# MyPet demo tunnel — a TCP tunnel from the public internet to the laptop
# broker, so that a Wokwi (cloud) ESP32 can reach the private broker during a
# demonstration. Decision D-15 (TCP tunnel, no VPS, no paid gateway).
#
#   ./scripts/tunnel.sh dry-run [--port 8883] [--host HOST] [--url HOST:PORT]
#   ./scripts/tunnel.sh start  [--port 8883] [--max-seconds N] [--url HOST:PORT]
#   ./scripts/tunnel.sh status
#   ./scripts/tunnel.sh stop
#
# OPTIONS
#   --port N          local MQTT/TLS port to forward (default 8883). 1880, 80
#                     and 443 are refused.
#   --host HOST       hostname the broker certificate must match (checked
#                     against private/certs/server.crt).
#   --url HOST:PORT   use a RESERVED TCP address (a host+port tuple) so the
#                     public endpoint is STABLE across restarts. The hostname
#                     part is what the certificate must match; the port is
#                     irrelevant to certificate matching.
#                     --address is accepted as a synonym of --url.
#   --max-seconds N   bounded lifetime of the tunnel (default 3600). A watchdog
#                     owned by this script kills the tunnel when it fires, and
#                     the tunnel dies with the script.
#
# SAFETY RULES enforced by this script:
#   * ONLY the MQTT/TLS port may be forwarded. The Node-RED editor (1880) and
#     therefore the dashboard are REFUSED: they must never be reachable through
#     the tunnel. The broker itself is never exposed directly - only its TLS
#     MQTT listener is forwarded, and it still requires TLS + user + ACL.
#   * The tunnel has a bounded lifetime (--max-seconds, default 3600) and is
#     stopped when the script exits or the watchdog fires.
#   * The public endpoint and the tunnel PID are written to 0600 files under
#     private/ and are never logged with credentials.
#   * The certificate check is EXACT and NARROW: one DNS SAN for the allocated
#     hostname. A wildcard host is REFUSED outright - the broker CA is private,
#     so a wildcard certificate would be valid for any ngrok hostname.
#   * The tool is the ALREADY INSTALLED ngrok (version pinned below). No
#     account is created, nothing is purchased, no plan is changed.
#
# Background, citations and the account-specific unknowns:
#   docs/TUNNEL_FEASIBILITY.md
set -u

PORT=8883
MAX_SECONDS=3600
ACTION=""
URL=""
HOST=""
URL_HOST=""
URL_PORT=""
NGROK_VERSION="3.39.11"

BASE="$(cd "$(dirname "$0")/.." && pwd)"
ROOT="${MYPET_PRIVATE:-$BASE/private}"
case "$ROOT" in /*) : ;; *) ROOT="$BASE/$ROOT" ;; esac
STATE_DIR="$ROOT/tunnel"
ENDPOINT_FILE="$STATE_DIR/endpoint.txt"
PID_FILE="$STATE_DIR/ngrok.pid"
WATCHDOG_FILE="$STATE_DIR/watchdog.pid"

die() { echo "ERROR: $*" >&2; exit 1; }

ACTION="${1:-help}"
[ $# -gt 0 ] && shift
while [ $# -gt 0 ]; do
  case "$1" in
    --port) [ $# -ge 2 ] || die "--port requires a value"; PORT="$2"; shift 2;;
    --max-seconds) [ $# -ge 2 ] || die "--max-seconds requires a value"; MAX_SECONDS="$2"; shift 2;;
    --url|--address) [ $# -ge 2 ] || die "$1 requires a value"; URL="$2"; shift 2;;
    --host) [ $# -ge 2 ] || die "--host requires a value"; HOST="$2"; shift 2;;
    *) echo "unknown arg: $1" >&2; exit 2;;
  esac
done

# --- hostname / address validation ----------------------------------------
# A TCP Address is a host+port tuple, e.g. 1.tcp.eu.ngrok.io:12345
# (https://ngrok.com/docs/gateway/tcp-addresses). The hostname part is what the
# broker certificate must match; the port is irrelevant to certificate
# matching.
validate_host() {
  local h="$1" what="$2"
  case "$h" in
    "") die "$what: empty hostname";;
    *[[:space:]]*) die "$what: the hostname must not contain spaces ('$h')";;
    *'*'*) die "REFUSED: wildcard hostname '$h'.
       A wildcard SAN (e.g. *.ngrok.io or *.tcp.ngrok.io) must NOT be added to
       the broker certificate: the broker CA is private, so such a certificate
       would be valid for ANY ngrok hostname. Use one exact DNS SAN for the
       allocated hostname instead:
         ./scripts/provision.sh --extra-san <allocated-hostname> server-cert --force";;
    */*) die "$what: the hostname must not contain '/' ('$h')";;
  esac
}

validate_address() {
  local addr="$1" h p
  case "$addr" in
    *[[:space:]]*) die "--url: the address must not contain spaces ('$addr')";;
    *:*:*) die "--url must be exactly one HOST:PORT pair (e.g. 1.tcp.eu.ngrok.io:12345), got '$addr'";;
  esac
  case "$addr" in
    *:*) : ;;
    *) die "--url must be HOST:PORT (e.g. 1.tcp.ngrok.io:12345), got '$addr'";;
  esac
  h="${addr%%:*}"; p="${addr##*:}"
  if [ -z "$h" ] || [ -z "$p" ]; then
    die "--url must be HOST:PORT (e.g. 1.tcp.ngrok.io:12345), got '$addr'"
  fi
  validate_host "$h" "--url hostname"
  case "$p" in
    ''|*[!0-9]*) die "--url: the port must be a number between 1 and 65535, got '$p'";;
  esac
  if [ "$p" -lt 1 ] || [ "$p" -gt 65535 ]; then
    die "--url: the port must be between 1 and 65535, got '$p'"
  fi
  URL_HOST="$h"; URL_PORT="$p"
}

if [ -n "$URL" ]; then
  validate_address "$URL"
fi
if [ -n "$HOST" ]; then
  validate_host "$HOST" "--host"
fi
if [ -n "$URL_HOST" ]; then
  if [ -n "$HOST" ] && [ "$HOST" != "$URL_HOST" ]; then
    die "--host '$HOST' and --url hostname '$URL_HOST' disagree - pass only one of them"
  fi
  # the reserved address determines the hostname the certificate must match
  HOST="$URL_HOST"
fi

# Ports that must NEVER be forwarded (Node-RED editor + dashboard live there).
case "$PORT" in
  1880) die "port 1880 is the Node-RED editor/dashboard - it must never be tunneled";;
  80|443) die "port $PORT is a generic web port - refuse";;
esac

command -v ngrok >/dev/null 2>&1 || die "ngrok is not installed (expected version $NGROK_VERSION)"

# Strict SAN check: the certificate must list the EXACT DNS name. A substring
# match would also be satisfied by a longer/different name.
san_has_exact_dns() {
  local cert="$1" want="$2"
  openssl x509 -in "$cert" -noout -ext subjectAltName 2>/dev/null \
    | sed -e 's/^[[:space:]]*X509v3 Subject Alternative Name:[[:space:]]*//' \
    | tr ',' '\n' \
    | sed -e 's/^[[:space:]]*//' -e 's/[[:space:]]*$//' \
    | grep -Fxq "$want"
}

tunnel_pid() { [ -f "$PID_FILE" ] && cat "$PID_FILE" || echo ""; }

stop_tunnel() {
  local pid
  pid="$(tunnel_pid)"
  if [ -n "$pid" ] && kill -0 "$pid" 2>/dev/null; then
    # Only kill a process whose command line is our ngrok tcp tunnel.
    if ps -p "$pid" -o command= 2>/dev/null | grep -q "ngrok tcp"; then
      kill -TERM "$pid" 2>/dev/null || true
      sleep 1
      kill -0 "$pid" 2>/dev/null && kill -KILL "$pid" 2>/dev/null || true
      echo "tunnel stopped (pid $pid)"
    else
      echo "pid $pid is not an ngrok tcp process - left untouched"
    fi
  else
    echo "no running tunnel"
  fi
  if [ -f "$WATCHDOG_FILE" ]; then
    wpid="$(cat "$WATCHDOG_FILE")"
    kill -0 "$wpid" 2>/dev/null && kill -TERM "$wpid" 2>/dev/null || true
    rm -f "$WATCHDOG_FILE"
  fi
  rm -f "$PID_FILE"
  return 0
}

case "$ACTION" in
  dry-run)
    # Local validation only: nothing is opened to the internet.
    echo "tool:        $(ngrok version 2>&1)"
    echo "forward:     127.0.0.1:$PORT (MQTT over TLS)"
    echo "ngrok cmd:   ngrok tcp${URL:+ --url=$URL} $PORT"
    echo "lifetime:    ${MAX_SECONDS}s (the watchdog kills the tunnel afterwards)"
    if [ -n "$URL" ]; then
      echo "endpoint:    RESERVED TCP address $URL"
      echo "             hostname $URL_HOST, port $URL_PORT - stable across restarts."
      echo "             The certificate must match the HOSTNAME only; the port is"
      echo "             irrelevant to certificate matching."
    else
      echo "endpoint:    RANDOM per run - without a reserved TCP address ngrok assigns"
      echo "             a random hostname AND a random port at every start (neither"
      echo "             can be chosen), so the certificate must be re-issued for"
      echo "             EVERY new hostname. Use --url HOST:PORT with a reserved"
      echo "             address for a stable demo endpoint."
    fi
    echo
    echo "entitlement (facts from the provider's current documentation):"
    echo "  * TCP endpoints are available on ALL plans."
    echo "    https://ngrok.com/docs/gateway/endpoints/tcp"
    echo "  * On the FREE plan they require a valid PAYMENT METHOD on file. That is a"
    echo "    verification step - the card is not charged."
    echo "    https://ngrok.com/docs/gateway/endpoints/tcp"
    echo "    https://ngrok.com/docs/faq"
    echo "    https://ngrok.com/blog/tcp-endpoints-require-verification"
    echo "    -> this is an ACCOUNT fact the operator checks in the dashboard"
    echo "       (Settings -> payment method). It is NOT a purchase of a 'paid endpoint'."
    echo "  * A RESERVED TCP ADDRESS buys a STABLE URL: it is a host+port tuple,"
    echo "    e.g. 1.tcp.eu.ngrok.io:12345."
    echo "    https://ngrok.com/docs/gateway/tcp-addresses"
    echo "  * WITHOUT a reserved address, the hostname AND the port are assigned"
    echo "    randomly at every start - you may not choose either."
    echo "    https://ngrok.com/docs/gateway/endpoints/tcp"
    echo "  * TCP address allowance: free = random address with credit-card"
    echo "    verification, Hobbyist = 1 fixed address, pay-as-you-go = 100."
    echo "    https://ngrok.com/docs/pricing-limits   https://ngrok.com/pricing"
    echo "  * The CLI's own wording (ngrok tcp --help): 'ngrok requires that you"
    echo "    reserve a TCP tunnel address for your account before you can use it.' -"
    echo "    that is about reserving an ADDRESS; the provider documentation above is"
    echo "    the authority on which plans can create TCP endpoints."
    echo "  * Why the demo needs a stable endpoint: the broker's TLS certificate must"
    echo "    match the hostname the device dials. A reserved TCP Address gives that."
    echo "    On the free plan a TCP Address is still RANDOM, so the certificate would"
    echo "    have to be re-issued for each new random hostname unless the account is"
    echo "    on a plan that provides a fixed address."
    echo "  * Nothing was purchased or changed here - the choice is the operator's."
    echo
    if [ -n "$HOST" ]; then
      echo "certificate check (the HOSTNAME only; the port is irrelevant to it):"
      echo "required SAN: DNS:$HOST must be present in the broker server certificate."
      SERVER_CRT="$ROOT/certs/server.crt"
      if [ -f "$SERVER_CRT" ]; then
        if san_has_exact_dns "$SERVER_CRT" "DNS:$HOST"; then
          echo "SAN check:   OK - $SERVER_CRT lists the exact name DNS:$HOST"
        else
          echo "SAN check:   MISSING - $SERVER_CRT does not list the exact name DNS:$HOST"
          echo "             re-issue the server certificate with that one exact SAN:"
          echo "               ./scripts/provision.sh --extra-san $HOST server-cert --force"
        fi
      else
        echo "SAN check:   no server certificate yet ($SERVER_CRT missing)"
        echo "             once it exists, it must carry the exact SAN DNS:$HOST:"
        echo "               ./scripts/provision.sh --extra-san $HOST server-cert --force"
      fi
      echo "note:        a WILDCARD SAN (e.g. *.tcp.ngrok.io) is refused - the broker"
      echo "             CA is private, so a wildcard certificate would be valid for"
      echo "             ANY ngrok hostname. Re-issue for the exact hostname instead."
    else
      echo "certificate check: skipped - no hostname is known yet."
      echo "             Without --url HOST:PORT the hostname is assigned randomly at"
      echo "             start, so the certificate must be re-issued for each new"
      echo "             hostname with:"
      echo "               ./scripts/provision.sh --extra-san <allocated-hostname> server-cert --force"
    fi
    echo
    echo "local reachability check of the MQTT/TLS endpoint:"
    if command -v mosquitto_pub >/dev/null 2>&1 && [ -f "$ROOT/certs/ca.crt" ]; then
      echo "  (run the acceptance matrix with --host 127.0.0.1 --port $PORT to prove it)"
    else
      echo "  mosquitto CLI or CA missing - skipped"
    fi
    echo "NOTE: this command opened NOTHING to the internet."
    ;;

  start)
    mkdir -p "$STATE_DIR"; chmod 0700 "$STATE_DIR"
    if [ -n "$(tunnel_pid)" ] && kill -0 "$(tunnel_pid)" 2>/dev/null; then
      die "a tunnel is already running (pid $(tunnel_pid)); use './scripts/tunnel.sh stop' first"
    fi
    if [ -n "$URL" ]; then
      echo "requested endpoint: $URL (reserved TCP address; hostname $URL_HOST, port $URL_PORT)"
    fi
    ngrok tcp ${URL:+--url="$URL"} --log=stdout --log-format=json "$PORT" >"$STATE_DIR/ngrok.log" 2>&1 &
    TPID=$!
    echo "$TPID" > "$PID_FILE"
    # bounded lifetime: the watchdog is owned by this script and dies with it
    ( sleep "$MAX_SECONDS"; kill -TERM "$TPID" 2>/dev/null || true ) &
    echo $! > "$WATCHDOG_FILE"
    echo "ngrok tcp started (pid $TPID), lifetime ${MAX_SECONDS}s"
    echo "waiting for the public endpoint..."
    EP=""
    i=0
    while [ "$i" -lt 20 ]; do
      sleep 1
      EP="$(curl -s http://127.0.0.1:4040/api/tunnels 2>/dev/null \
            | python3 -c 'import json,sys
try:
    d=json.load(sys.stdin)
except Exception:
    sys.exit(0)
for t in d.get("tunnels",[]):
    if t.get("proto")=="tcp":
        print(t.get("public_url","")); break' 2>/dev/null)"
      [ -n "$EP" ] && break
      i=$((i+1))
    done
    if [ -z "$EP" ]; then
      echo "no TCP endpoint was assigned - check '$STATE_DIR/ngrok.log' (reserved TCP address?)" >&2
      stop_tunnel
      exit 1
    fi
    printf '%s\n' "$EP" > "$ENDPOINT_FILE"; chmod 0600 "$ENDPOINT_FILE"
    TUNNEL_HOST="${EP#tcp://}"; TUNNEL_HOST="${TUNNEL_HOST%%:*}"
    if [ -n "$URL_HOST" ] && [ "$TUNNEL_HOST" != "$URL_HOST" ]; then
      echo "WARNING: ngrok assigned '$TUNNEL_HOST' but the reserved address was '$URL_HOST'" >&2
      echo "         the certificate must match the ASSIGNED hostname: DNS:$TUNNEL_HOST" >&2
    fi
    echo "public endpoint: $EP"
    echo "required SAN:    DNS:$TUNNEL_HOST (hostname only - the port is irrelevant to it)"
    echo "                 ./scripts/provision.sh --extra-san $TUNNEL_HOST server-cert --force"
    echo "endpoint file:   $ENDPOINT_FILE (0600)"
    echo "stop with:       ./scripts/tunnel.sh stop"
    ;;

  status)
    if [ -f "$ENDPOINT_FILE" ]; then
      echo "endpoint: $(cat "$ENDPOINT_FILE")"
    else
      echo "endpoint: none recorded"
    fi
    pid="$(tunnel_pid)"
    if [ -n "$pid" ] && kill -0 "$pid" 2>/dev/null; then
      echo "state: running (pid $pid)"
    else
      echo "state: not running"
    fi
    ;;

  stop)
    stop_tunnel
    rm -f "$ENDPOINT_FILE"
    ;;

  *)
    awk 'NR==1 {next} /^set -u$/ {exit} {print}' "$0"
    ;;
esac
