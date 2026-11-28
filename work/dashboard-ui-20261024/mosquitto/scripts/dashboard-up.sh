#!/bin/bash
# MyPet dashboard front - THE operator entry point.
#
#   ./scripts/dashboard-up.sh cert [--host NAME] [--ip ADDR] [--force]
#   ./scripts/dashboard-up.sh htpasswd [--user NAME]
#   ./scripts/dashboard-up.sh up
#   ./scripts/dashboard-up.sh down
#   ./scripts/dashboard-up.sh status
#   ./scripts/dashboard-up.sh render
#
# WHAT THIS IS
#   A minimal TLS + HTTP Basic authentication front that publishes ONLY the
#   Node-RED dashboard on 8443 of the laptop LAN. The Node-RED editor, the
#   admin API (/flows, /auth/token, /settings, /nodes) and the MQTT broker are
#   NOT published: nginx answers 404 for every path except /ui.
#
# SAFETY RULES enforced by this script
#   * Passwords are typed at the prompt (never echoed, never in argv, never
#     printed) and the private keys are never printed either.
#   * The runtime directory is 0700, the credential file and the TLS key are
#     0600; `up` refuses to start when they are wider or missing.
#   * The upstream is reached over a real docker network route, by container
#     name. A container's 127.0.0.1 is NOT Node-RED.
#   * Only the front's own compose project is touched. Node-RED, the broker
#     and their containers are never modified.
#
# ENVIRONMENT (all optional)
#   MYPET_DASHBOARD_DIR       runtime directory (default: <mosquitto>/private/dashboard, 0700)
#   MYPET_DASHBOARD_UPSTREAM  Node-RED base URL (default: http://iot-nodered:1880)
#   MYPET_DASHBOARD_NETWORK   shared docker network (default: mypet-lan)
#   MYPET_DASHBOARD_PORT      published LAN port (default: 8443)
#   MYPET_DASHBOARD_PROJECT   compose project (default: mypet-dashboard)
#   MYPET_DASHBOARD_CONTAINER container name (default: mypet-dashboard)
#   MYPET_DASHBOARD_USER      default Basic-auth user (default: mypet)
#   MYPET_DASHBOARD_BCRYPT_COST bcrypt cost for the credential (default: 10)
set -eu
umask 077

BASE="$(cd "$(dirname "$0")/.." && pwd)"
COMPOSE="$BASE/docker-compose.dashboard.yml"
TEMPLATE="$BASE/dashboard/nginx.conf"

RUNTIME="${MYPET_DASHBOARD_DIR:-$BASE/private/dashboard}"
case "$RUNTIME" in /*) : ;; *) RUNTIME="$BASE/$RUNTIME" ;; esac
export MYPET_DASHBOARD_DIR="$RUNTIME"

PROJECT="${MYPET_DASHBOARD_PROJECT:-mypet-dashboard}"
CONTAINER="${MYPET_DASHBOARD_CONTAINER:-mypet-dashboard}"
PORT="${MYPET_DASHBOARD_PORT:-8443}"
NETWORK="${MYPET_DASHBOARD_NETWORK:-mypet-lan}"
UPSTREAM="${MYPET_DASHBOARD_UPSTREAM:-http://iot-nodered:1880}"
NODERED="${MYPET_DASHBOARD_NODERED_CONTAINER:-iot-nodered}"
BCRYPT_COST="${MYPET_DASHBOARD_BCRYPT_COST:-10}"
export MYPET_DASHBOARD_PROJECT="$PROJECT" MYPET_DASHBOARD_CONTAINER="$CONTAINER"
export MYPET_DASHBOARD_PORT="$PORT" MYPET_DASHBOARD_NETWORK="$NETWORK"

die() { echo "ERROR: $*" >&2; exit 1; }
need() { command -v "$1" >/dev/null 2>&1 || die "missing tool: $1"; }
usage() { sed -n '2,30p' "$0" | sed 's/^# \{0,1\}//'; }

mode_of() { stat -c '%a' "$1" 2>/dev/null || stat -f '%Lp' "$1" 2>/dev/null || echo "?"; }

require_private_file() {  # require_private_file <path> <label>
  local path="$1" label="$2" mode=""
  [ -f "$path" ] || die "$label is missing: $path"
  mode="$(mode_of "$path")"
  case "$mode" in
    600|400) : ;;
    *) die "$label must not be readable by anyone else (mode 0600 expected, found $mode): $path - run: chmod 0600 $path";;
  esac
}

validate_upstream() {
  case "$UPSTREAM" in
    http://*|https://*) : ;;
    *) die "the upstream must be an http(s) URL, got: $UPSTREAM";;
  esac
  local rest="${UPSTREAM#*://}"
  case "$rest" in
    *@*) die "the upstream must not carry credentials: $UPSTREAM";;
  esac
  case "$rest" in
    */*) die "the upstream must be scheme://host[:port] without a path: $UPSTREAM";;
  esac
  case "$rest" in
    127.0.0.1*|localhost*|0.0.0.0*|\[::1\]*) die "the upstream must not be a loopback address ($UPSTREAM): a container's 127.0.0.1 is not the Node-RED container - use the container name (e.g. http://iot-nodered:1880)";;
  esac
}

render_config() {
  [ -f "$TEMPLATE" ] || die "the nginx template is missing: $TEMPLATE"
  validate_upstream
  mkdir -p "$RUNTIME"
  chmod 0700 "$RUNTIME"
  local esc out="$RUNTIME/nginx.conf"
  esc="$(printf '%s' "$UPSTREAM" | sed -e 's/[\\&|]/\\&/g')"
  sed -e "s|__UPSTREAM__|$esc|g" "$TEMPLATE" > "$out" || die "cannot render $out"
  chmod 0600 "$out"
  if grep -q '__UPSTREAM__' "$out"; then
    die "the rendered config still contains the __UPSTREAM__ placeholder: $out"
  fi
  echo "RENDER $out (upstream: $UPSTREAM)"
}

cmd_cert() {
  local host="" ip="" force=0
  while [ $# -gt 0 ]; do
    case "$1" in
      --host)  host="${2:-}"; [ -n "$host" ] || die "--host needs a name"; shift 2;;
      --ip)    ip="${2:-}";   [ -n "$ip" ]   || die "--ip needs an address"; shift 2;;
      --force) force=1; shift;;
      -h|--help) usage; exit 0;;
      *) die "unknown argument: $1";;
    esac
  done
  if [ -z "$host" ] && [ -z "$ip" ]; then
    die "give at least one of --host <name> or --ip <addr>: the phone must reach the dashboard under a name that is in the certificate SAN"
  fi

  local ca_crt="$BASE/private/ca.crt" ca_key="$BASE/private/ca.key"
  [ -f "$ca_crt" ] || ca_crt="$BASE/private/certs/ca.crt"
  [ -f "$ca_crt" ] || die "CA certificate not found under $BASE/private - run: mosquitto/scripts/provision.sh ca"
  [ -f "$ca_key" ] || die "CA key not found: $ca_key - run: mosquitto/scripts/provision.sh ca"

  mkdir -p "$RUNTIME/tls"
  chmod 0700 "$RUNTIME" "$RUNTIME/tls"

  local key="$RUNTIME/tls/dashboard.key" crt="$RUNTIME/tls/dashboard.crt"
  if [ -e "$key" ] || [ -e "$crt" ]; then
    [ "$force" -eq 1 ] || die "a dashboard certificate already exists in $RUNTIME/tls - re-issue with --force"
  fi

  local cn="$host" san_list=""
  if [ -z "$cn" ]; then cn="$ip"; fi
  if [ -n "$host" ]; then san_list="DNS:$host"; fi
  if [ -n "$ip" ]; then
    if [ -n "$san_list" ]; then san_list="$san_list,IP:$ip"; else san_list="IP:$ip"; fi
  fi
  # 127.0.0.1 is always added: it lets the operator verify the front locally
  # with the CA (curl --cacert) without exposing anything else.
  san_list="$san_list,IP:127.0.0.1"

  local cnf="$RUNTIME/tls/dashboard.cnf" csr="$RUNTIME/tls/dashboard.csr"
  cat > "$cnf" <<EOF
# Generated locally by scripts/dashboard-up.sh - do not commit.
[ req ]
distinguished_name = dn
prompt = no

[ dn ]
CN = $cn
O = IoT-MyPet-27

[ ext ]
basicConstraints = CA:FALSE
keyUsage = digitalSignature, keyEncipherment
extendedKeyUsage = serverAuth
subjectAltName = $san_list
EOF
  chmod 0600 "$cnf"

  openssl req -newkey rsa:2048 -nodes -keyout "$key" -out "$csr" -config "$cnf" \
    >/dev/null 2>&1 || die "openssl could not create the dashboard key/CSR"
  chmod 0600 "$key"

  openssl x509 -req -in "$csr" -CA "$ca_crt" -CAkey "$ca_key" \
    -CAserial "$RUNTIME/tls/ca.srl" -CAcreateserial -days 825 -sha256 \
    -extfile "$cnf" -extensions ext -out "$crt" >/dev/null 2>&1 \
    || die "openssl could not sign the dashboard certificate"
  chmod 0600 "$crt"
  rm -f "$csr" "$cnf"

  # The public CA certificate is distributable (it goes to the phone); the CA
  # private key stays in mosquitto/private/ and is never copied anywhere.
  cp "$ca_crt" "$RUNTIME/tls/ca.crt" || die "cannot copy the CA certificate"
  chmod 0644 "$RUNTIME/tls/ca.crt"

  echo "NEW   dashboard certificate: $crt"
  echo "NEW   dashboard key:         $key (mode 0600, never printed, never copied)"
  openssl x509 -in "$crt" -noout -ext subjectAltName | sed 's/^/      /'
  openssl x509 -in "$crt" -noout -fingerprint -sha256 | sed 's/^/      /'
  echo "      the phone must trust this CA: $RUNTIME/tls/ca.crt"
}

cmd_htpasswd() {
  local user=""
  while [ $# -gt 0 ]; do
    case "$1" in
      --user) user="${2:-}"; [ -n "$user" ] || die "--user needs a name"; shift 2;;
      -h|--help) usage; exit 0;;
      *) die "unknown argument: $1";;
    esac
  done
  if [ -z "$user" ]; then user="${MYPET_DASHBOARD_USER:-mypet}"; fi
  need htpasswd
  need openssl
  mkdir -p "$RUNTIME"
  chmod 0700 "$RUNTIME"

  local pw1="" pw2=""
  printf 'Password for the dashboard user %s (min 12 chars, typed blindly): ' "$user" >&2
  if ! IFS= read -r -s pw1; then
    echo "" >&2
    die "no password was read - nothing was written"
  fi
  echo "" >&2
  printf 'Repeat the password: ' >&2
  if ! IFS= read -r -s pw2; then
    echo "" >&2
    die "no password was read - nothing was written"
  fi
  echo "" >&2
  [ -n "$pw1" ] || die "the password is empty - nothing was written"
  [ "$pw1" = "$pw2" ] || die "the two passwords differ - nothing was written"
  [ "${#pw1}" -ge 12 ] || die "the password must be at least 12 characters long"

  local file="$RUNTIME/htpasswd"
  # The password is piped (never in argv, never in a log, never echoed).
  printf '%s\n' "$pw1" | htpasswd -i -B -C "$BCRYPT_COST" -c "$file" "$user" >/dev/null 2>&1 \
    || die "htpasswd failed - nothing was written"
  chmod 0600 "$file"

  # Compatibility entry: SHA-512 crypt ($6$). nginx verifies a Basic-auth
  # hash with the libc crypt() of the image; bcrypt ($2y$) is not implemented
  # by every libc (musl in the alpine image included). nginx tries every line
  # that matches the user name, so the second entry makes the login work on
  # any libc while the bcrypt entry keeps the documented htpasswd format.
  local fallback="" salt=""
  fallback="$(printf '%s\n' "$pw1" | openssl passwd -6 -stdin 2>/dev/null || true)"
  if [ -z "$fallback" ]; then
    salt="$(LC_ALL=C tr -dc 'A-Za-z0-9' </dev/urandom | head -c 8 || true)"
    fallback="$(printf '%s\n' "$pw1" | openssl passwd -6 -salt "$salt" 2>/dev/null || true)"
  fi
  if [ -n "$fallback" ]; then
    printf '%s:%s\n' "$user" "$fallback" >> "$file"
  else
    echo "WARN  could not add the SHA-512 fallback entry - check that 'openssl passwd -6' works here" >&2
  fi
  chmod 0600 "$file"

  pw1=""
  pw2=""
  echo "OK    dashboard Basic-auth user '$user' stored in $file (mode 0600)"
  echo "      This credential is separate from the MQTT accounts and from the Node-RED adminAuth account."
  echo "      Use a unique password: it is the only thing between the LAN and the dashboard."
}

ensure_network() {
  if ! docker network inspect "$NETWORK" >/dev/null 2>&1; then
    echo "INFO  creating the shared docker network '$NETWORK'"
    docker network create "$NETWORK" >/dev/null || die "cannot create the docker network '$NETWORK'"
  fi
}

warn_nodered() {
  if ! docker inspect "$NODERED" >/dev/null 2>&1; then
    echo "WARN  the Node-RED container '$NODERED' was not found - the dashboard will answer 502 until it runs" >&2
    return 0
  fi
  if docker inspect -f '{{range $k, $v := .NetworkSettings.Networks}}{{$k}} {{end}}' "$NODERED" 2>/dev/null \
      | grep -q "$NETWORK"; then
    echo "INFO  Node-RED '$NODERED' is attached to the shared network '$NETWORK'"
  else
    echo "WARN  Node-RED '$NODERED' is NOT attached to the network '$NETWORK'." >&2
    echo "WARN  attach it once (it keeps running, nothing is recreated):" >&2
    echo "WARN    docker network connect $NETWORK $NODERED" >&2
  fi
}

cmd_up() {
  need docker
  require_private_file "$RUNTIME/htpasswd" "the Basic-auth file"
  require_private_file "$RUNTIME/tls/dashboard.key" "the TLS private key"
  [ -f "$RUNTIME/tls/dashboard.crt" ] || die "no TLS certificate: $RUNTIME/tls/dashboard.crt - run: $0 cert --host <name> --ip <addr>"
  render_config
  ensure_network
  warn_nodered
  docker compose -p "$PROJECT" -f "$COMPOSE" up -d || die "docker compose could not start the front"
  echo "OK    the front is starting on port $PORT (dashboard only, TLS + Basic auth)"
  echo "      the phone opens: https://<host-or-lan-ip>:$PORT/ui/  (the name must be in the certificate SAN)"
  echo "      the editor, /flows and the admin API answer 404 through this front"
}

cmd_down() {
  need docker
  docker compose -p "$PROJECT" -f "$COMPOSE" down || die "docker compose could not stop the front"
  echo "OK    the front was stopped and removed."
  echo "      Node-RED keeps running untouched; the certificate and the credential stay in $RUNTIME."
  echo "      the shared network '$NETWORK' was NOT removed (Node-RED may be attached to it)"
}

cmd_status() {
  echo "project:    $PROJECT"
  echo "container:  $CONTAINER"
  echo "runtime:    $RUNTIME"
  echo "network:    $NETWORK"
  echo "upstream:   $UPSTREAM"
  echo "published:  0.0.0.0:$PORT -> 8443 (the dashboard only)"
  if ! command -v docker >/dev/null 2>&1; then
    echo "state:      unknown - the docker CLI is not installed"
  elif docker inspect "$CONTAINER" >/dev/null 2>&1; then
    docker inspect -f 'state:      {{.State.Status}} (started {{.State.StartedAt}})' "$CONTAINER" 2>/dev/null || true
  else
    echo "state:      not running - start it with: $0 up"
  fi
  local f
  for f in nginx.conf htpasswd tls/dashboard.crt tls/dashboard.key tls/ca.crt; do
    if [ -e "$RUNTIME/$f" ]; then
      echo "present:    $f (mode $(mode_of "$RUNTIME/$f"))"
    else
      echo "missing:    $f"
    fi
  done
  if [ -f "$RUNTIME/tls/dashboard.crt" ]; then
    echo "SAN:"
    openssl x509 -in "$RUNTIME/tls/dashboard.crt" -noout -ext subjectAltName 2>/dev/null | tail -n +2 | sed 's/^/      /'
  fi
  if command -v curl >/dev/null 2>&1 && [ -f "$RUNTIME/tls/ca.crt" ] && [ -f "$RUNTIME/tls/dashboard.crt" ]; then
    local code=""
    code="$(curl -s -o /dev/null -w '%{http_code}' --cacert "$RUNTIME/tls/ca.crt" \
            "https://127.0.0.1:$PORT/ui/" 2>/dev/null || true)"
    case "$code" in
      401) echo "check:      TLS + Basic auth OK (https://127.0.0.1:$PORT/ui/ -> 401 without credentials)";;
      000|"") echo "check:      nothing answers on https://127.0.0.1:$PORT/ - is the front running?";;
      *) echo "check:      https://127.0.0.1:$PORT/ui/ answered HTTP $code (expected 401 without credentials)";;
    esac
  fi
}

cmd_render() {
  render_config
  cat "$RUNTIME/nginx.conf"
}

case "${1:-help}" in
  cert)     shift; cmd_cert "$@";;
  htpasswd) shift; cmd_htpasswd "$@";;
  up)       shift; cmd_up "$@";;
  down)     shift; cmd_down "$@";;
  status)   shift; cmd_status "$@";;
  render)   shift; cmd_render "$@";;
  -h|--help|help) usage;;
  *) echo "ERROR: unknown command: $1" >&2; usage; exit 2;;
esac
