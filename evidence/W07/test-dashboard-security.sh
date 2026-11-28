#!/bin/bash
# W07 - dashboard front (TLS + Basic auth) security test.
#
# ISOLATION RULES (this file never touches the operator's setup)
#   * its own throwaway docker network, its own stub upstream container, its
#     own front container and its own throwaway TLS material under a mktemp -d
#     directory (0700);
#   * the real `iot-nodered` container, the real mosquitto/private/ tree, the
#     operator's dashboard front and every production topic are untouched;
#   * cleanup removes ONLY the container names, the network and the temp
#     directory that this script created.
#
# WHAT IS PROVEN HERE
#   * the dashboard answers 401 without credentials and with wrong credentials,
#     200 with the right ones - for the pages AND for the Socket.IO transport
#     that carries the live values;
#   * the editor, the flows and the admin API answer 404 (with or without
#     credentials) even though the upstream does serve them;
#   * TLS verification is on by default: a client that does not know the CA
#     fails, and a name that is not in the SAN fails;
#   * two negative controls: a deliberately broken configuration (the
#     Socket.IO location without auth_basic) really does answer 200 without
#     credentials, so the 401 assertion above is not vacuous.
#
# The shipped files are used as they are: the nginx template
# (mosquitto/dashboard/nginx.conf) is rendered by the real
# mosquitto/scripts/dashboard-up.sh, with the stub's network alias as the
# upstream - the stub is a container, so the front must really use the docker
# network route instead of 127.0.0.1.
#
# Budget: whole file <= 300 s, every child bounded by deadline_run.
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
WS="$(cd "$HERE/../.." && pwd)"
if [ ! -f "$HERE/lib/harness.sh" ]; then
  echo "ERROR: the shared harness is missing: $HERE/lib/harness.sh" >&2
  exit 2
fi
. "$HERE/lib/harness.sh"
if [ -z "${HARNESS_LOG:-}" ] || [ "$HARNESS_LOG" = "/dev/null" ]; then
  HARNESS_LOG="$HERE/logs/test-dashboard-security.log"
fi
mkdir -p "$(dirname "$HARNESS_LOG")"

NGINX_IMAGE="nginx:1.27-alpine@sha256:65645c7bb6a0661892a8b03b89d0743208a18dd2f3f17a54ef4b76fb8e2f2a10"
DASH_SCRIPT="$WS/mosquitto/scripts/dashboard-up.sh"
COMPOSE_FILE="$WS/mosquitto/docker-compose.dashboard.yml"

STAMP="dash-$$-$(date +%s)"
NET="mypet-test-$STAMP"
STUB_C="mypet-stub-$STAMP"
FRONT_C="mypet-front-$STAMP"
BROKEN_C="mypet-front-broken-$STAMP"
STUB_ALIAS="stub-$STAMP"

TMPROOT="$(mktemp -d "${TMPDIR:-/tmp}/mypet-dash-XXXXXX")"
chmod 0700 "$TMPROOT"
assert_dir "the throwaway runtime directory was created" "$TMPROOT"
CACERT="$TMPROOT/tls/ca.crt"
CFGAUTH="$TMPROOT/curl-auth.cfg"
TEST_USER="dash-test"

cleanup() {
  # ONLY the resources this script created.
  docker rm -f "$FRONT_C" "$BROKEN_C" "$STUB_C" >/dev/null 2>&1 || true
  docker network rm "$NET" >/dev/null 2>&1 || true
  find "$TMPROOT" -mindepth 1 -delete 2>/dev/null || true
  rmdir "$TMPROOT" 2>/dev/null || true
}
trap cleanup EXIT INT TERM

free_port() {
  python3 -c 'import socket
s = socket.socket(); s.bind(("127.0.0.1", 0)); print(s.getsockname()[1]); s.close()'
}
PORT="$(free_port)"
PORT2="$(free_port)"
while [ "$PORT2" = "$PORT" ]; do
  PORT2="$(free_port)"
done

printf '== dashboard front security test ==\nnetwork=%s stub=%s(%s) front=%s:%s broken=%s:%s\n' \
  "$NET" "$STUB_C" "$STUB_ALIAS" "$FRONT_C" "$PORT" "$BROKEN_C" "$PORT2"

# ---------------------------------------------------------------- throwaway CA
mkdir -p "$TMPROOT/tls"
chmod 0700 "$TMPROOT/tls"
deadline_run 30 "throwaway test CA" -- openssl req -x509 -newkey rsa:2048 -sha256 -days 2 -nodes \
  -subj "/CN=MyPet Dashboard Test CA" -keyout "$TMPROOT/tls/ca.key" -out "$TMPROOT/tls/ca.crt"
assert_eq "the throwaway test CA was created" "0" "$LAST_RC"
chmod 0600 "$TMPROOT/tls/ca.key" "$TMPROOT/tls/ca.crt"

printf 'subjectAltName=DNS:dashboard.test,IP:127.0.0.1\nbasicConstraints=CA:FALSE\nkeyUsage=digitalSignature,keyEncipherment\nextendedKeyUsage=serverAuth\n' \
  > "$TMPROOT/tls/dashboard.ext"
deadline_run 30 "throwaway server key + CSR" -- openssl req -newkey rsa:2048 -nodes \
  -keyout "$TMPROOT/tls/dashboard.key" -out "$TMPROOT/tls/dashboard.csr" \
  -subj "/CN=dashboard.test/O=MyPet-dashboard-test"
assert_eq "the throwaway server key was created" "0" "$LAST_RC"
chmod 0600 "$TMPROOT/tls/dashboard.key"
deadline_run 30 "throwaway server certificate" -- openssl x509 -req \
  -in "$TMPROOT/tls/dashboard.csr" -CA "$TMPROOT/tls/ca.crt" -CAkey "$TMPROOT/tls/ca.key" \
  -CAserial "$TMPROOT/tls/ca.srl" -CAcreateserial -days 2 -sha256 \
  -extfile "$TMPROOT/tls/dashboard.ext" -out "$TMPROOT/tls/dashboard.crt"
assert_eq "the throwaway server certificate was signed" "0" "$LAST_RC"
chmod 0600 "$TMPROOT/tls/dashboard.crt"

# ---------------------------------------------------------------- stub upstream
# The stub mimics the dashboard routes (/ui/, /ui/manifest.json,
# /ui/socket.io/) AND the editor routes (/, /flows, /auth/token, /settings,
# /nodes). It is served by the same pinned nginx image, so the test needs no
# extra image pull and no network access to a registry.
mkdir -p "$TMPROOT/stub/ui/socket.io" "$TMPROOT/stub/auth"
assert_dir "the stub site directory was created" "$TMPROOT/stub"
printf 'STUB-DASHBOARD-BODY\n'                                        > "$TMPROOT/stub/ui/index.html"
printf '{"name":"stub-dashboard","short_name":"stub"}\n'               > "$TMPROOT/stub/ui/manifest.json"
printf '0{"sid":"stub-sid","upgrades":["websocket"],"pingInterval":25000,"pingTimeout":20000}\n' \
                                                                      > "$TMPROOT/stub/ui/socket.io/index.html"
printf 'STUB-EDITOR-ROOT\n'                                           > "$TMPROOT/stub/index.html"
printf 'STUB-EDITOR-FLOWS\n'                                          > "$TMPROOT/stub/flows"
printf 'STUB-EDITOR-TOKEN\n'                                          > "$TMPROOT/stub/auth/token"
printf 'STUB-EDITOR-SETTINGS\n'                                       > "$TMPROOT/stub/settings"
printf 'STUB-EDITOR-NODES\n'                                          > "$TMPROOT/stub/nodes"

deadline_run 30 "create the throwaway network" -- docker network create "$NET"
assert_eq "the throwaway network was created" "0" "$LAST_RC"

deadline_run 60 "start the stub upstream" -- docker run -d --name "$STUB_C" \
  --network "$NET" --network-alias "$STUB_ALIAS" \
  -v "$TMPROOT/stub:/usr/share/nginx/html:ro" "$NGINX_IMAGE"
assert_eq "the stub upstream was started" "0" "$LAST_RC"

# ---------------------------------------------------------------- credential
# The throwaway password is generated here and NEVER printed. It is handed to
# curl through a 0600 config file, so it never shows up in the process table.
TEST_PASS="$(openssl rand -hex 12)"
printf '%s\n' "$TEST_PASS" | htpasswd -i -B -C 4 -c "$TMPROOT/htpasswd" "$TEST_USER" >/dev/null 2>&1
# Compatibility entry: SHA-512 crypt ($6$) is understood by every libc (musl
# in the alpine image included), bcrypt in crypt() is not everywhere available.
# nginx tries every line that matches the user name.
FALLBACK="$(printf '%s\n' "$TEST_PASS" | openssl passwd -6 -stdin 2>/dev/null || true)"
if [ -n "$FALLBACK" ]; then
  printf '%s:%s\n' "$TEST_USER" "$FALLBACK" >> "$TMPROOT/htpasswd"
fi
chmod 0600 "$TMPROOT/htpasswd"
# The curl config file carries the password to curl without putting it in
# argv (and it is 0600). It is removed with the temp directory.
printf 'user = "%s:%s"\n' "$TEST_USER" "$TEST_PASS" > "$CFGAUTH"
chmod 0600 "$CFGAUTH"
TEST_PASS=""
assert_file "the throwaway credential file was created" "$TMPROOT/htpasswd"
assert_mode "the throwaway credential file is 0600" "$TMPROOT/htpasswd" "600"
assert_mode "the curl config file is 0600" "$CFGAUTH" "600"

# ---------------------------------------------------------------- render
# The REAL template, rendered by the REAL script, with the stub's network
# alias as the upstream (never 127.0.0.1).
deadline_run 30 "render the shipped nginx template" -- env \
  MYPET_DASHBOARD_DIR="$TMPROOT" \
  MYPET_DASHBOARD_UPSTREAM="http://$STUB_ALIAS:80" \
  bash "$DASH_SCRIPT" render
assert_eq "the shipped template was rendered by the shipped script" "0" "$LAST_RC"
assert_file "the rendered config exists" "$TMPROOT/nginx.conf"
assert_eq "the rendered config has no placeholder left" "0" \
  "$(grep -c '__UPSTREAM__' "$TMPROOT/nginx.conf" 2>/dev/null || true)"
assert_contains "the rendered config points at the stub container" \
  "http://$STUB_ALIAS:80" "$(cat "$TMPROOT/nginx.conf")"
assert_contains "the rendered config protects the socket.io transport" \
  "location /ui/socket.io/" "$(cat "$TMPROOT/nginx.conf")"

# ---------------------------------------------------------------- the front
deadline_run 60 "start the front with the shipped config" -- docker run -d --name "$FRONT_C" \
  --network "$NET" -p "127.0.0.1:$PORT:8443" \
  -v "$TMPROOT/nginx.conf:/etc/nginx/conf.d/default.conf:ro" \
  -v "$TMPROOT/tls:/etc/nginx/tls:ro" \
  -v "$TMPROOT/htpasswd:/etc/nginx/htpasswd/dashboard.htpasswd:ro" \
  "$NGINX_IMAGE"
assert_eq "the front was started" "0" "$LAST_RC"

cat > "$TMPROOT/wait-front.sh" <<'WAITEOF'
#!/bin/bash
# Wait until the front answers 401 on /ui/ (TLS ok + Basic auth active).
port="$1"; cacert="$2"; want="$3"
for i in $(seq 1 60); do
  c=$(curl -s -o /dev/null -w '%{http_code}' --cacert "$cacert" "https://127.0.0.1:$port/ui/" 2>/dev/null)
  [ "$c" = "$want" ] && exit 0
  sleep 1
done
exit 1
WAITEOF
chmod 0700 "$TMPROOT/wait-front.sh"

deadline_run 90 "wait for the front" -- "$TMPROOT/wait-front.sh" "$PORT" "$CACERT" "401"
assert_eq "the front answers 401 on /ui/ without credentials" "0" "$LAST_RC"
if [ "$LAST_RC" -ne 0 ]; then
  printf '%s\n' "--- front log ---"; docker logs "$FRONT_C" 2>&1 | tail -20
fi

# ---------------------------------------------------------------- helpers
# fetch <port> <path> <none|good|bad> -> LAST_OUT = body + code, LAST_RC set
fetch() {
  local port="$1" path="$2" mode="$3" cmd=""
  case "$mode" in
    none) cmd="curl -s -w '\n%{http_code}' --cacert '$CACERT' 'https://127.0.0.1:$port$path'";;
    good) cmd="curl -s -w '\n%{http_code}' --cacert '$CACERT' -K '$CFGAUTH' 'https://127.0.0.1:$port$path'";;
    bad)  cmd="curl -s -w '\n%{http_code}' --cacert '$CACERT' -u '$TEST_USER:wrong-password' 'https://127.0.0.1:$port$path'";;
    *)    cmd="curl -s -w '\n%{http_code}' --cacert '$CACERT' 'https://127.0.0.1:$port$path'";;
  esac
  deadline_run_sh 15 "GET $path [$mode]" -- "$cmd"
}
code_of() { printf '%s\n' "$LAST_OUT" | tail -1 | tr -cd '0-9'; }
body_of() { printf '%s\n' "$LAST_OUT" | sed '$d'; }

# ---------------------------------------------------------------- HTTP rules
fetch "$PORT" "/ui/" none
assert_eq "GET /ui/ without credentials -> 401" "401" "$(code_of)"

fetch "$PORT" "/ui/" bad
assert_eq "GET /ui/ with wrong credentials -> 401" "401" "$(code_of)"

fetch "$PORT" "/ui/" good
assert_eq "GET /ui/ with correct credentials -> 200" "200" "$(code_of)"
assert_contains "GET /ui/ returns the dashboard body" "STUB-DASHBOARD-BODY" "$(body_of)"

fetch "$PORT" "/ui" none
assert_eq "GET /ui without credentials -> 401 (the exact entry point is protected too)" "401" "$(code_of)"

fetch "$PORT" "/ui/manifest.json" none
assert_eq "GET /ui/manifest.json without credentials -> 401" "401" "$(code_of)"

fetch "$PORT" "/ui/socket.io/?EIO=4&transport=polling" none
assert_eq "GET /ui/socket.io/ without credentials -> 401" "401" "$(code_of)"

fetch "$PORT" "/ui/socket.io/?EIO=4&transport=polling" good
assert_eq "GET /ui/socket.io/ with correct credentials -> 200" "200" "$(code_of)"
SIO_BODY="$(body_of)"
assert_eq "GET /ui/socket.io/ returns the Socket.IO handshake" "0{" "$(printf '%s' "$SIO_BODY" | cut -c1-2)"

fetch "$PORT" "/flows" good
assert_eq "GET /flows with correct credentials -> 404" "404" "$(code_of)"

fetch "$PORT" "/auth/token" good
assert_eq "GET /auth/token with correct credentials -> 404" "404" "$(code_of)"

fetch "$PORT" "/settings" good
assert_eq "GET /settings with correct credentials -> 404" "404" "$(code_of)"

fetch "$PORT" "/nodes" good
assert_eq "GET /nodes with correct credentials -> 404" "404" "$(code_of)"

fetch "$PORT" "/" good
assert_eq "GET / with correct credentials -> 404" "404" "$(code_of)"

fetch "$PORT" "/flows" none
assert_eq "GET /flows without credentials -> 404" "404" "$(code_of)"

# ---------------------------------------------------------------- TLS rules
deadline_run_sh 20 "TLS: a client that knows the CA" -- \
  "curl -s -o /dev/null --cacert '$CACERT' 'https://127.0.0.1:$PORT/ui/'"
assert_eq "TLS: curl --cacert <test CA> succeeds" "0" "$LAST_RC"

deadline_run_sh 20 "TLS: a client that does not know the CA" -- \
  "curl -s -o /dev/null 'https://127.0.0.1:$PORT/ui/'"
assert_eq "TLS: curl without --cacert fails (verification is on by default)" "nonzero" \
  "$([ "$LAST_RC" -ne 0 ] && echo nonzero || echo zero)"

deadline_run_sh 20 "TLS: a name that is not in the SAN" -- \
  "curl -s -o /dev/null --cacert '$CACERT' --resolve wrong-name.invalid:$PORT:127.0.0.1 'https://wrong-name.invalid:$PORT/ui/'"
assert_eq "TLS: dialling a name outside the SAN fails" "nonzero" \
  "$([ "$LAST_RC" -ne 0 ] && echo nonzero || echo zero)"

deadline_run 15 "read the certificate SAN" -- \
  openssl x509 -in "$TMPROOT/tls/dashboard.crt" -noout -ext subjectAltName
assert_eq "the certificate SAN could be read" "0" "$LAST_RC"
assert_contains "the certificate SAN contains the dashboard name" "DNS:dashboard.test" "$LAST_OUT"
assert_contains "the certificate SAN contains the loopback address" "IP Address:127.0.0.1" "$LAST_OUT"

# ---------------------------------------------------------------- negative control
# A deliberately broken configuration: the auth_basic lines are removed from
# the socket.io location only. If the "401 without credentials" assertion could
# not fail, this instance would answer 401 as well.
awk '
  /^[ \t]*location[ \t]+\/ui\/socket\.io\// { in_sio = 1 }
  in_sio && /^[ \t]*location[ \t]/ && $0 !~ /socket\.io/ { in_sio = 0 }
  in_sio && /auth_basic/ { next }
  { print }
' "$TMPROOT/nginx.conf" > "$TMPROOT/nginx-broken.conf"
assert_file "the broken configuration was written" "$TMPROOT/nginx-broken.conf"

deadline_run 60 "start the broken front" -- docker run -d --name "$BROKEN_C" \
  --network "$NET" -p "127.0.0.1:$PORT2:8443" \
  -v "$TMPROOT/nginx-broken.conf:/etc/nginx/conf.d/default.conf:ro" \
  -v "$TMPROOT/tls:/etc/nginx/tls:ro" \
  -v "$TMPROOT/htpasswd:/etc/nginx/htpasswd/dashboard.htpasswd:ro" \
  "$NGINX_IMAGE"
assert_eq "the broken front was started" "0" "$LAST_RC"
deadline_run 90 "wait for the broken front" -- "$TMPROOT/wait-front.sh" "$PORT2" "$CACERT" "401"
assert_eq "the broken front answers 401 on /ui/ (the breakage is limited to socket.io)" "0" "$LAST_RC"

fetch "$PORT" "/ui/socket.io/?EIO=4&transport=polling" none
PROTECTED_SIO="$(code_of)"
fetch "$PORT2" "/ui/socket.io/?EIO=4&transport=polling" none
BROKEN_SIO="$(code_of)"

printf 'NEGATIVE CONTROL  protected front: GET /ui/socket.io/ without credentials -> %s\n' "$PROTECTED_SIO"
printf 'NEGATIVE CONTROL  broken front:    GET /ui/socket.io/ without credentials -> %s\n' "$BROKEN_SIO"
harness_note "NEGATIVE CONTROL protected=$PROTECTED_SIO broken=$BROKEN_SIO"

assert_eq "negative control 1: without auth_basic on socket.io the transport answers 200" "200" "$BROKEN_SIO"
assert_eq "negative control 2: the 401-without-credentials assertion fails on the broken config" "not-401" \
  "$([ "$BROKEN_SIO" != "401" ] && echo not-401 || echo is-401)"
assert_eq "the protected front still answers 401 on socket.io" "401" "$PROTECTED_SIO"

# ---------------------------------------------------------------- shipped compose file
assert_file "the shipped compose file exists" "$COMPOSE_FILE"
COMPOSE_TXT="$(cat "$COMPOSE_FILE" 2>/dev/null)"
assert_contains "the compose file pins the nginx digest" \
  "sha256:65645c7bb6a0661892a8b03b89d0743208a18dd2f3f17a54ef4b76fb8e2f2a10" "$COMPOSE_TXT"
assert_contains "the compose file publishes the dashboard port on the LAN" \
  "8443}:8443" "$COMPOSE_TXT"
assert_contains "the compose file defaults the published port to 8443" \
  "MYPET_DASHBOARD_PORT:-8443" "$COMPOSE_TXT"
assert_contains "the compose file restarts unless stopped" "restart: unless-stopped" "$COMPOSE_TXT"
assert_contains "the compose file uses its own project name" "mypet-dashboard" "$COMPOSE_TXT"
assert_eq "the compose file carries no inline password" "0" \
  "$(grep -ciE '^[ \t]*(password|passwd|pass)[ \t]*[:=]' "$COMPOSE_FILE" 2>/dev/null || true)"

harness_summary
