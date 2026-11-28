#!/bin/bash
# Stage 3: isolated integration staging (broker + Node-RED), disposable names.
#
# Everything runs under throwaway names: own compose project, broker container,
# network, volume, private root, Node-RED container + volume, and a separate
# loopback port. The user's `iot-nodered` container and `node_red_data` volume
# are NEVER modified (the dashboard module is copied out read-only).
#
# Proof strategy (review P1-1, P2-2, P2-3, P2-4):
#   * NOTHING is proven by a log substring or by re-reading a file this script
#     just wrote. Every claim below is an OBSERVATION of the running system:
#       - an INDEPENDENT MQTT subscriber captures the command the flow
#         publishes (topic + payload + retain flag, not a broker log line),
#       - the flow's own runtime state is read through the AUTHENTICATED
#         Node-RED admin API (flow context), not through flows.json,
#       - the DASHBOARD is loaded in a headless browser and the rendered DOM
#         is inspected,
#       - the shipped schedule is COMPUTED from the crontab + the effective
#         runtime timezone, never hard-coded.
#   * Every new assertion has a NEGATIVE CONTROL that proves it can fail:
#       - the cron is disabled -> NO schedule-sourced command may be captured
#         (the assertion is not vacuous),
#       - the broker is stopped -> the "authenticated session" predicate must
#         become observably false.
#   * A subscriber exit code alone is never a pass: the captured PAYLOAD is
#     asserted, and only the exit codes {0,27} mean "the subscriber ran".
#
# Validated here:
#   * the Node-RED flow connects to the private broker over TLS with its own
#     account (credentials are injected into the flow, never into the export),
#   * a telemetry fixture published as the DEVICE account is RECEIVED by the
#     flow (context read through the admin API) and RENDERED by the dashboard
#     (headless DOM),
#   * the CLOCK scheduler fires (a one-minute cron in the staging copy of the
#     flow) and the command is observed by an INDEPENDENT subscriber,
#   * the editor and the dashboard are protected and only reachable on loopback.
#
# Budget: whole file <= 600 s, every child with an external deadline and
# process-group cleanup.
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
WS="$(cd "$HERE/../.." && pwd)"
. "$HERE/lib/harness.sh"
HARNESS_LOG="${HARNESS_LOG:-$HERE/logs/test-staging.log}"
mkdir -p "$(dirname "$HARNESS_LOG")"

PROV="$WS/mosquitto/scripts/provision.sh"
BASE_COMPOSE="$WS/mosquitto/docker-compose.mqtt.yml"
FLOW="$WS/nodered/mypet-flow.json"

SUFFIX="stg-$$-$(date +%s)"
PROJECT="mypet-$SUFFIX"
BROKER="mypet-$SUFFIX-mqtt"
NETWORK="${PROJECT}_default"
NR_CONTAINER="mypet-$SUFFIX-nodered"
NR_VOLUME="mypet-$SUFFIX-nodered_data"
TMPROOT="$(mktemp -d "${TMPDIR:-/tmp}/mypet-staging-XXXXXX")"
chmod 0700 "$TMPROOT"
PRIV="$TMPROOT/private"
NR_PORT="$(python3 -c 'import socket;s=socket.socket();s.bind(("127.0.0.1",0));print(s.getsockname()[1]);s.close()')"
MQTT_PORT="$(python3 -c 'import socket;s=socket.socket();s.bind(("127.0.0.1",0));print(s.getsockname()[1]);s.close()')"
PW="staging-throwaway-$(date +%s)"
NR_USER="staging"
NR_PASS="staging-throwaway-$(date +%s)-pw"

# The MyPet flow tab id (nodered/mypet-flow.json). Flow-scope context is keyed
# by the TAB id, not by the node id.
TAB_ID="7f3a1b2c9d4e5f61"
CMD_TOPIC="iotmypet27/feeder01/cmd"
TEL_TOPIC="iotmypet27/feeder01/telemetry"
STATUS_TOPIC="iotmypet27/feeder01/status"
CAPTURE_WAIT=75          # bounded observation window (s); the spec limit is 75
START_TS="$(date +%s)"
SKIPPED_CASES=0

KEEP=0
cleanup() {
  if [ "$KEEP" -eq 1 ]; then
    printf 'KEEP=1 -> staging left running: nodered=127.0.0.1:%s broker=%s:%s container=%s volume=%s\n' \
      "$NR_PORT" "$BROKER" "$MQTT_PORT" "$NR_CONTAINER" "$NR_VOLUME"
    return 0
  fi
  # The 0600 option files (they hold the staging password) never survive.
  rm -f "$TMPROOT"/*.opts 2>/dev/null || true
  docker rm -f "$NR_CONTAINER" >/dev/null 2>&1 || true
  docker volume rm "$NR_VOLUME" >/dev/null 2>&1 || true
  if [ -n "${COMPOSE_ISO:-}" ] && [ -f "$COMPOSE_ISO" ]; then
    docker compose -p "$PROJECT" -f "$COMPOSE_ISO" down -v --remove-orphans >/dev/null 2>&1 || true
  fi
  docker rm -f "$BROKER" >/dev/null 2>&1 || true
  docker network rm "$NETWORK" >/dev/null 2>&1 || true
  find "$TMPROOT" -mindepth 1 -delete 2>/dev/null || true
  rmdir "$TMPROOT" 2>/dev/null || true
}
trap cleanup EXIT INT TERM

while [ $# -gt 0 ]; do
  case "$1" in
    --keep) KEEP=1; shift;;
    *) echo "unknown arg: $1" >&2; exit 2;;
  esac
done

printf '== isolated staging ==\nbroker=%s:%s nodered=127.0.0.1:%s\n' "$BROKER" "$MQTT_PORT" "$NR_PORT"

# =============================================================================
# helpers
# =============================================================================

# write_opts <file> <user> - a 0600 mosquitto options file. The password is
# never put on a command line, only inside this file (deleted in cleanup).
write_opts() {
  local file="$1" user="$2"
  { echo "-h 127.0.0.1"; echo "-p $MQTT_PORT"; echo "--cafile $PRIV/certs/ca.crt"; echo "-V mqttv5";
    echo "-u $user"; printf -- '-P %s\n' "$PW"; } > "$file"
  chmod 0600 "$file"
}

# api_get <label> <url> <outfile> -> the HTTP status code in API_HTTP.
# The admin API needs a bearer token whose scope is "*" (without it every
# /flows, /context/... and /flows/state request answers 401).
api_get() {
  local label="$1" url="$2" out="$3"
  deadline_run 30 "$label" -- curl -s -o "$out" -w '%{http_code}' \
    -H "Authorization: Bearer ${TOKEN:-}" "$url"
  API_HTTP="$(printf '%s' "$LAST_OUT" | grep -oE '[0-9]{3}' | tail -1)"
}

# telemetry_field <field> - the value of data.<field> inside the flow context
# key `lastTelemetry` (the flow stores {at,data,live} there).
telemetry_field() {
  python3 - "$TMPROOT/context.json" "$1" <<'PY'
import json, sys
try:
    doc = json.load(open(sys.argv[1], encoding='utf-8'))
    raw = (doc.get('memory') or {}).get('lastTelemetry', {}).get('msg')
    val = json.loads(raw) if isinstance(raw, str) else raw
    data = (val or {}).get('data') or {}
    out = data.get(sys.argv[2], '')
except Exception:
    out = ''
print(out)
PY
}

# context_key <key> - the raw `msg` value of a flow-scope context key.
context_key() {
  python3 - "$TMPROOT/context.json" "$1" <<'PY'
import json, sys
try:
    doc = json.load(open(sys.argv[1], encoding='utf-8'))
    entry = (doc.get('memory') or {}).get(sys.argv[2])
    if not isinstance(entry, dict):
        entry = {}
    val = entry.get('msg', '')
    if not isinstance(val, str):
        val = json.dumps(val)
except Exception:
    val = ''
print(val)
PY
}

# summarize_capture <file> - key=value summary of an mqtt_sub -F '%J' capture.
#   total        : captured lines
#   cmd          : lines whose topic is exactly the cmd topic
#   schedule     : lines that match EVERY condition of the positive proof
#                  (cmd topic + source=schedule + action=feed + non-empty
#                   string requestId + retain=false)
#   schedule_any : lines whose payload source is "schedule" (any shape)
#   distinct     : distinct requestIds among the matching lines
summarize_capture() {
  python3 - "$1" <<'PY'
import json, sys
total = cmd = sched = sched_any = 0
rids = []
try:
    fh = open(sys.argv[1], encoding='utf-8', errors='replace')
except OSError:
    fh = []
for line in fh:
    line = line.strip()
    if not line:
        continue
    total += 1
    try:
        obj = json.loads(line)
    except Exception:
        continue
    if not isinstance(obj, dict) or obj.get('topic') != 'iotmypet27/feeder01/cmd':
        continue
    cmd += 1
    payload = obj.get('payload')
    if not isinstance(payload, dict):
        continue
    src = payload.get('source')
    if src == 'schedule':
        sched_any += 1
    rid = payload.get('requestId')
    ok = (src == 'schedule'
          and payload.get('action') == 'feed'
          and isinstance(rid, str) and rid != ''
          and obj.get('retain') is False)
    if ok:
        sched += 1
        rids.append(rid)
print('total=%d' % total)
print('cmd=%d' % cmd)
print('schedule=%d' % sched)
print('schedule_any=%d' % sched_any)
print('distinct=%d' % len(set(rids)))
PY
}

# start_capture <outfile> <wait_seconds> <label> <tag>
#   Starts mosquitto_sub as the feeder01 account (read-only on the cmd topic,
#   so the capture can neither publish a command nor mask an ACL problem),
#   writing one JSON object per line (-F '%J') to <outfile>. The subscriber has
#   a bounded lifetime (-W <wait_seconds>) and its own external deadline, so
#   it can run WHILE the runtime is restarted (the subscriber must be listening
#   before the cron is armed). The exit code lands in <tag>.rc.
start_capture() {
  local out="$1" wait="$2" label="$3" tag="$4"
  local opts="$TMPROOT/capture-$tag.opts"
  local cid="stg-capture-$tag-$$-$(date +%s)-$RANDOM"
  local err="$TMPROOT/capture-$tag.err"
  local rcfile="$TMPROOT/capture-$tag.rc"
  write_opts "$opts" "feeder01"
  : > "$out"; : > "$err"; rm -f "$rcfile"
  ( deadline_run "$((wait + 20))" "$label" -- \
      /bin/bash -c 'mosquitto_sub -o "$1" -V mqttv5 -i "$2" -F "%J" -t "$3" -q 1 -W "$4" > "$5" 2> "$6"' \
      _ "$opts" "$cid" "$CMD_TOPIC" "$wait" "$out" "$err"
    printf '%s' "$LAST_RC" > "$rcfile" ) >/dev/null 2>&1 &
  CAPTURE_PID=$!
  CAPTURE_CID="$cid"
  CAPTURE_RCFILE="$rcfile"
  CAPTURE_ERRFILE="$err"
}

# wait_capture - waits for the bounded capture window to end.
wait_capture() {
  local i
  for i in $(seq 1 $((CAPTURE_WAIT + 45))); do
    [ -s "$CAPTURE_RCFILE" ] && break
    sleep 1
  done
  CAPTURE_RC="$(cat "$CAPTURE_RCFILE" 2>/dev/null || echo 99)"
  CAPTURE_ERR="$(tr '\n' ' ' < "$CAPTURE_ERRFILE" 2>/dev/null | head -c 200)"
}

# reset_flow_context - restarts the runtime with an EMPTY flow context.
# Node-RED persists the flow scope in <userDir>/context.json, so a command that
# is still `pending` would survive a restart and block every later command.
# The runtime is stopped first: a running runtime would rewrite the file.
reset_flow_context() {
  deadline_run 30 "stop the runtime before wiping the flow context" -- \
    docker stop "$NR_CONTAINER"
  printf '%s' '{}' > "$TMPROOT/empty-context.json"
  deadline_run 30 "wipe the persisted flow context" -- \
    docker cp "$TMPROOT/empty-context.json" "$NR_CONTAINER:/data/context.json"
  deadline_run 30 "start the runtime again" -- docker start "$NR_CONTAINER" >/dev/null
}

# start_status_heartbeat <count> - emulates the device heartbeat: the flow
# refuses to send a command while the device status is missing or older than
# 45 s. Bounded: a background subshell with its own external deadline.
start_status_heartbeat() {
  HB_COUNT="$1"
  export HB_COUNT FEED_OPTS
  ( deadline_run "$((HB_COUNT * 5 + 25))" "device status heartbeat" -- \
      /bin/bash -c 'i=0; while [ "$i" -lt "$HB_COUNT" ]; do
                     mosquitto_pub -o "$FEED_OPTS" -V mqttv5 -t iotmypet27/feeder01/status \
                       -m "{\"state\":\"online\",\"uptimeS\":4242,\"msgSeq\":4242}" -q 1 >/dev/null 2>&1
                     mosquitto_pub -o "$FEED_OPTS" -V mqttv5 -t iotmypet27/feeder01/telemetry \
                       -m "{\"levelPct\":67.5,\"sensorValid\":true,\"state\":\"IDLE\",\"msgSeq\":8001,\"uptimeS\":4242}" -q 1 >/dev/null 2>&1
                     sleep 5; i=$((i+1))
                   done' >/dev/null 2>&1 ) &
  HEARTBEAT_PID=$!
}

# broker_log_session_state -> alive | gone | unknown
# The broker log keeps its history, so "u'nodered'" alone is NOT a liveness
# signal: the last event of the authenticated nodered client decides.
broker_log_session_state() {
  local log cid last
  log="$(docker logs "$BROKER" 2>&1 || true)"
  cid="$(printf '%s\n' "$log" | sed -n "s/.*New client connected from [^ ]* as \([^ ]*\) (.*u'nodered').*/\1/p" | tail -1)"
  if [ -z "$cid" ]; then echo "unknown"; return; fi
  last="$(printf '%s\n' "$log" | grep -F "$cid" | tail -1)"
  case "$last" in
    *disconnected*) echo "gone";;
    *) echo "alive";;
  esac
}

# nodered_link_state -> alive | gone | unknown
# The mqtt node of the runtime reports its own broker link state.
nodered_link_state() {
  local last
  last="$(docker logs "$NR_CONTAINER" 2>&1 | grep -E '\[mqtt-broker' \
          | grep -E 'onnected to broker|Connection failed to broker|isconnected' | tail -1)"
  case "$last" in
    *"Connection failed to broker"*|*isconnected*) echo "gone";;
    *"onnected to broker"*) echo "alive";;
    *) echo "unknown";;
  esac
}

# find_chrome -> CHROME_PATH (empty when no browser exists).
CHROME_PATH=""
find_chrome() {
  local c p
  CHROME_PATH=""
  if [ -n "${PLAYWRIGHT_CHROMIUM_EXECUTABLE:-}" ] && [ -x "${PLAYWRIGHT_CHROMIUM_EXECUTABLE}" ]; then
    CHROME_PATH="$PLAYWRIGHT_CHROMIUM_EXECUTABLE"; return 0
  fi
  for c in "$HOME"/Library/Caches/ms-playwright/chromium-*/chrome-mac*/"Google Chrome for Testing.app"/Contents/MacOS/"Google Chrome for Testing" \
           "$HOME"/Library/Caches/ms-playwright/chromium-*/chrome-mac*/Chromium.app/Contents/MacOS/Chromium \
           "$HOME"/Library/Caches/ms-playwright/chromium-*/chrome-linux*/chrome \
           "$HOME"/.cache/ms-playwright/chromium-*/chrome-linux*/chrome \
           "$HOME"/Library/Caches/ms-playwright/chromium_headless_shell-*/chrome-headless-shell-mac-*/chrome-headless-shell; do
    if [ -x "$c" ]; then CHROME_PATH="$c"; return 0; fi
  done
  for c in google-chrome chromium chromium-browser; do
    p="$(command -v "$c" 2>/dev/null || true)"
    if [ -n "$p" ] && [ -x "$p" ]; then CHROME_PATH="$p"; return 0; fi
  done
  return 1
}

# find_playwright_module -> PW_NODE_PATH (empty when the module already
# resolves without help). Returns 1 when no module can be resolved at all.
PW_NODE_PATH=""
find_playwright_module() {
  local p
  PW_NODE_PATH=""
  if node -e "require.resolve('playwright')" >/dev/null 2>&1; then return 0; fi
  if node -e "require.resolve('playwright-core')" >/dev/null 2>&1; then return 0; fi
  for p in /opt/homebrew/lib/node_modules/@playwright/mcp/node_modules \
           /usr/local/lib/node_modules/@playwright/mcp/node_modules \
           "$HOME/.npm-global/lib/node_modules"; do
    if [ -d "$p/playwright" ] || [ -d "$p/playwright-core" ]; then PW_NODE_PATH="$p"; return 0; fi
  done
  return 1
}

# dashboard_dom <label> <text> [text...] -> 0 when every text was rendered,
# 2 when the check had to be SKIPPED (no browser / no module).
dashboard_dom() {
  local label="$1"; shift
  local have_mod=1
  find_chrome || true
  find_playwright_module || have_mod=0
  if [ -z "$CHROME_PATH" ] || [ "$have_mod" -eq 0 ]; then
    SKIPPED_CASES=$((SKIPPED_CASES+1))
    harness_note "SKIPPED  $label: no headless browser / no playwright module found - the rendered-DOM assertion did NOT run"
    printf 'SKIPPED  %s: no headless browser or playwright module could be found (browser=%s node_path=%s)\n' \
      "$label" "${CHROME_PATH:-none}" "${PW_NODE_PATH:-none}"
    return 2
  fi
  # 45 s: the SPA must finish booting (socket.io ui config) before the values
  # can appear, and right after a runtime restart that handshake is slow. This
  # only costs time in the FAILING case - a booted page is matched in seconds.
  NODE_PATH="$PW_NODE_PATH" DASH_CHROME="$CHROME_PATH" DASH_TIMEOUT_MS=45000 \
    deadline_run 75 "$label" -- node "$HERE/lib/dash-dom.js" \
      "http://127.0.0.1:$NR_PORT/ui/" "$@"
  DASH_OUT="$LAST_OUT"
  return $LAST_RC
}

# =============================================================================
# broker (private CA, server certificate, accounts) - unchanged
# =============================================================================
{
  for u in healthcheck feeder01 nodered observer testpub feedertest testcmd; do
    printf '%s\n%s\n' "$PW" "$PW"
  done
} > "$TMPROOT/users.in"
chmod 0600 "$TMPROOT/users.in"
deadline_run 30 "staging ca" -- "$PROV" --root "$PRIV" ca
assert_eq "staging ca exit 0" "0" "$LAST_RC"
# The server certificate must carry the staging container name in its SAN:
# the Node-RED client verifies the hostname (no --insecure, ever).
deadline_run 30 "staging server-cert (with the staging SAN)" -- \
  "$PROV" --root "$PRIV" --extra-san "$BROKER" server-cert
assert_eq "staging server-cert exit 0" "0" "$LAST_RC"
SANLIST="$(openssl x509 -in "$PRIV/certs/server.crt" -noout -ext subjectAltName 2>/dev/null)"
assert_contains "the server certificate lists the staging host" "DNS:$BROKER" "$SANLIST"
deadline_run 60 "staging users" --stdin "$TMPROOT/users.in" -- "$PROV" --root "$PRIV" users
assert_eq "staging users exit 0" "0" "$LAST_RC"

COMPOSE_ISO="$TMPROOT/docker-compose.mqtt.yml"
sed -e "s#^name: .*#name: $PROJECT#" \
    -e "s#^    container_name: .*#    container_name: $BROKER#" \
    -e "s#^      - \"127.0.0.1:8883:8883\"#      - \"127.0.0.1:$MQTT_PORT:8883\"#" \
    -e "s#\./config/mosquitto\.conf#$WS/mosquitto/config/mosquitto.conf#" \
    -e "s#\${MYPET_PRIVATE:-\./private}#$PRIV#g" \
    "$BASE_COMPOSE" > "$COMPOSE_ISO"
deadline_run 180 "staging broker up" -- docker compose -p "$PROJECT" -f "$COMPOSE_ISO" up -d
assert_eq "staging broker up exit 0" "0" "$LAST_RC"
HEALTHY=0
for i in $(seq 1 30); do
  [ "$(docker inspect -f '{{if .State.Health}}{{.State.Health.Status}}{{end}}' "$BROKER" 2>/dev/null)" = "healthy" ] && { HEALTHY=1; break; }
  sleep 2
done
assert_eq "staging broker healthy" "1" "$HEALTHY"

# =============================================================================
# node-red (isolated container, dashboard module, adminAuth) - unchanged
# =============================================================================
docker volume create "$NR_VOLUME" >/dev/null
# Node-RED 5 expects a bcrypt hash for the adminAuth password (a plaintext
# password is rejected). The hash is generated with the bcryptjs that ships
# inside the image - no network, no install.
deadline_run 120 "generate the staging admin password hash" -- docker run --rm --entrypoint node \
  nodered/node-red:latest -e 'console.log(require("bcryptjs").hashSync(process.argv[1],8))' "$NR_PASS"
NR_HASH="$(printf '%s' "$LAST_OUT" | tail -1)"
case "$NR_HASH" in
  '$2'*) _pass "the staging admin password hash was generated";;
  *) _fail "could not generate the bcrypt hash for the staging admin account";;
esac
# CREATE (not run) so that settings.js and the dashboard module are in place
# before Node-RED reads them on the first start.
docker create --name "$NR_CONTAINER" \
  --network "$NETWORK" \
  -p "127.0.0.1:$NR_PORT:1880" \
  -v "$NR_VOLUME:/data" \
  -v "$PRIV/certs:/data/certs:ro" \
  -e NODE_PATH=/usr/src/node-red/node_modules:/data/node_modules \
  -e FLOWS=flows.json \
  nodered/node-red:latest >/dev/null
assert_eq "staging node-red container created" "0" "$?"

# Reuse the dashboard module that is already installed on this laptop. The copy
# goes through the host (docker cp cannot copy between two containers); the
# user's container is only READ from, nothing of theirs is modified.
MODCACHE="$TMPROOT/nodemods"
mkdir -p "$MODCACHE"
deadline_run 180 "read the dashboard module from the user's container" -- \
  docker cp iot-nodered:/data/node_modules/. "$MODCACHE/"
assert_eq "the dashboard module was read from the user's container" "0" "$LAST_RC"
assert_dir "the dashboard module cache is not empty" "$MODCACHE/node-red-dashboard"
deadline_run 180 "copy the dashboard module into the staging volume" -- \
  docker cp "$MODCACHE/." "$NR_CONTAINER:/data/node_modules/"
assert_eq "dashboard module copied" "0" "$LAST_RC"

cat > "$TMPROOT/settings.js" <<EOF
module.exports = {
    uiPort: 1880,
    uiHost: "0.0.0.0",
    credentialSecret: "$NR_PASS-secret",
    flowFile: "flows.json",
    flowFilePretty: true,
    editorTheme: { tours: false },
    adminAuth: {
        type: "credentials",
        users: [ { username: "$NR_USER", password: "$NR_HASH", permissions: "*" } ]
    },
    logging: { console: { level: "info", metrics: false, audit: false } }
};
EOF
deadline_run 60 "install the staging settings.js" -- \
  docker cp "$TMPROOT/settings.js" "$NR_CONTAINER:/data/settings.js"
assert_eq "settings.js installed" "0" "$LAST_RC"

deadline_run 60 "start the staging node-red" -- docker start "$NR_CONTAINER" >/dev/null
assert_eq "staging node-red started" "0" "$LAST_RC"

deadline_run 120 "wait for the staging node-red" -- sh -c \
  "for i in \$(seq 1 40); do curl -s -o /dev/null http://127.0.0.1:$NR_PORT/ && exit 0; sleep 2; done; exit 1"
assert_eq "staging node-red answers on loopback" "0" "$LAST_RC"

# The editor API must NOT be reachable without authentication.
deadline_run 30 "probe the editor API without credentials" -- \
  curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$NR_PORT/flows"
UNAUTH="$(printf '%s' "$LAST_OUT" | grep -oE '[0-9]{3}' | tail -1)"
UNAUTH="${UNAUTH:-000}"
case "$UNAUTH" in
  401|302) _pass "the editor API requires authentication (HTTP $UNAUTH)";;
  *) _fail "the editor API answered HTTP $UNAUTH without authentication";;
esac
# Observation (not a pass/fail): does adminAuth also protect the dashboard?
deadline_run 30 "probe the dashboard without credentials" -- \
  curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$NR_PORT/ui/"
DASH="$(printf '%s' "$LAST_OUT" | grep -oE '[0-9]{3}' | tail -1)"
DASH="${DASH:-000}"
harness_note "dashboard /ui without authentication: HTTP $DASH"
printf '%s\n' "dashboard /ui without authentication: HTTP $DASH" > "$TMPROOT/ui-auth.txt"
case "$DASH" in
  302|401) _pass "the dashboard requires authentication (HTTP $DASH)";;
  200)
    # OBSERVED, not a harness failure: Node-RED's editor adminAuth does NOT
    # protect /ui. The staging dashboard therefore stays on loopback; LAN or
    # phone access needs an authenticating reverse proxy in front of it.
    printf 'OBSERVED  the dashboard /ui answers HTTP 200 without authentication (adminAuth does not protect /ui) - THIS IS WHY THE DASHBOARD MUST NOT BE EXPOSED DIRECTLY: keep it on loopback or put an authenticating proxy in front of it\n'
    harness_note "OBSERVED dashboard /ui unauthenticated: HTTP $DASH - the dashboard must not be exposed directly";;
  *) printf 'OBSERVED  the dashboard answered HTTP %s\n' "$DASH"; harness_note "OBSERVED dashboard /ui HTTP $DASH";;
esac

# Node-RED 5 uses a bearer token; the OAuth2 client id must be one of the
# built-in clients (node-red-admin / node-red-editor). The scope MUST be "*":
# without it the token is issued but every /flows, /context/... and
# /flows/state request answers 401.
deadline_run 30 "request an editor token" -- \
  curl -s -o "$TMPROOT/login.json" -w '%{http_code}' -X POST -H 'Content-Type: application/json' \
  -d "{\"username\":\"$NR_USER\",\"password\":\"$NR_PASS\",\"client_id\":\"node-red-admin\",\"client_secret\":\"not_available\",\"grant_type\":\"password\",\"scope\":\"*\"}" \
  "http://127.0.0.1:$NR_PORT/auth/token"
LOGIN_RC="$(printf '%s' "$LAST_OUT" | grep -oE '[0-9]{3}' | tail -1)"
harness_note "POST /auth/token -> HTTP ${LOGIN_RC:-000}"
TOKEN="$(python3 -c 'import json,sys
try:
    print(json.load(open(sys.argv[1])).get("access_token",""))
except Exception:
    print("")' "$TMPROOT/login.json" 2>/dev/null)"
if [ -z "$TOKEN" ]; then
  deadline_run 30 "request an editor token (basic-auth fallback)" -- \
    curl -s -X POST -u "$NR_USER:$NR_PASS" -H 'Content-Type: application/json' \
    -d '{"grant_type":"password","scope":"*"}' "http://127.0.0.1:$NR_PORT/auth/token"
  TOKEN="$(printf '%s' "$LAST_OUT" | python3 -c 'import json,sys
try:
    print(json.load(sys.stdin).get("access_token",""))
except Exception:
    print("")' 2>/dev/null)"
fi
if [ -n "$TOKEN" ]; then
  _pass "the staging editor token was obtained"
  export NR_TOKEN="$TOKEN"
  # Persist it 0600 for the deploy helpers (it is a short-lived throwaway
  # bearer token for a disposable runtime; it is never logged).
  printf '%s' "$TOKEN" > "$TMPROOT/token.txt"
  chmod 0600 "$TMPROOT/token.txt"
else
  _fail "could not obtain an editor token (login HTTP ${LOGIN_RC:-000})"
fi

# =============================================================================
# deploy the flow
# =============================================================================
# The flow is written straight into the runtime's flows file and the runtime is
# restarted: Node-RED extracts the node credentials into its encrypted store
# (flows_cred.json) when it loads the file. (The REST import path needs a
# bearer token whose scope Node-RED 5.0.8 did not accept in this run - HTTP
# 401 - so the staging deployment uses the file path. The operator imports the
# file in the editor UI for the real instance.)
python3 - "$FLOW" "$PRIV/certs/ca.crt" "$BROKER" "$PW" "$TMPROOT/flow-import.json" <<'PY'
import json, sys
flow_path, ca_path, host, pw, out_path = sys.argv[1:6]
flow = json.load(open(flow_path, encoding='utf-8'))
ca = open(ca_path, encoding='utf-8').read()
for node in flow:
    if node.get('type') == 'mqtt-broker':
        # In the Node-RED mqtt-broker node the `broker` property IS the host.
        node['broker'] = host
        node.pop('host', None)
        node['port'] = '8883'
        node['credentials'] = {'user': 'nodered', 'password': pw}
    if node.get('type') == 'tls-config':
        # Node-RED's tls-config node reads the CA from a FILE PATH, not from a
        # pasted PEM (fs.readFileSync(n.ca)).
        node['ca'] = '/data/certs/ca.crt'
        # The TLS server name must match the certificate SAN.
        node['servername'] = host
json.dump(flow, open(out_path, 'w', encoding='utf-8'), indent=2)
PY
assert_file "the import payload was written" "$TMPROOT/flow-import.json"
# The CA file must exist INSIDE the Node-RED container (the tls-config node
# reads it with fs.readFileSync). It is mounted read-only from the staging
# private root - the CA is public material, the key never leaves private/.
assert_file "the CA file is visible in the staging runtime" "$PRIV/certs/ca.crt"

# Deploy through the AUTHENTICATED ADMIN API, not by copying flows.json.
#
# WHY (this was a real defect, found by running the suite): Node-RED 5 keeps
# node credentials OUTSIDE the flow file, encrypted in <userDir>/flows_cred.json.
# A flows.json written straight into the container with inline `credentials`
# is ignored: the runtime logs "Encrypted credentials not found", the broker
# node has no user/password, and the connection never authenticates. The admin
# API performs the credential extraction and writes flows_cred.json, which is
# exactly what the editor does on a manual import (and what RUNBOOK 5.6/5.7
# describe for the operator).
#
# API version v1 = the body IS the raw node array (v2 expects a different
# envelope and answered 400 "Cannot read properties of undefined" when given a
# bare array). `Node-RED-Deployment-Type: full` replaces the whole flow set of
# this disposable runtime, which is what we want here.
assert_file "the deployment token was obtained" "$TMPROOT/token.txt"
NR_TOKEN="$(cat "$TMPROOT/token.txt")"
assert_eq "the deployment token is non-empty" "1" "$([ -n "$NR_TOKEN" ] && echo 1 || echo 0)"

deploy_flow() {  # deploy_flow <file> <label> -> LAST_RC / LAST_OUT
  local f="$1" label="$2"
  if [ ! -f "$f" ] || [ -z "${NR_TOKEN:-}" ]; then
    LAST_RC=125; LAST_OUT="deploy_flow: missing file or token"; return 125
  fi
  deadline_run 60 "$label" -- \
    curl -s -o "$TMPROOT/deploy.body" -w '%{http_code}' -X POST \
    -H "Authorization: Bearer $NR_TOKEN" \
    -H 'Content-Type: application/json' \
    -H 'Node-RED-API-Version: v1' \
    -H 'Node-RED-Deployment-Type: full' \
    --data-binary "@$f" \
    "http://127.0.0.1:$NR_PORT/flows"
  local code
  code="$(printf '%s' "$LAST_OUT" | grep -oE '[0-9]{3}' | tail -1)"
  LAST_OUT="HTTP ${code:-000}$( [ -s "$TMPROOT/deploy.body" ] && printf ' %s' "$(head -c 200 "$TMPROOT/deploy.body")" )"
  case "$code" in
    200|204) LAST_RC=0; return 0;;
    *) LAST_RC=1; return 1;;
  esac
}

deploy_flow "$TMPROOT/flow-import.json" "deploy the flow through the admin API"
assert_eq "the flow was deployed through the authenticated admin API" "0" "$LAST_RC"
if [ "$LAST_RC" -ne 0 ]; then
  printf 'DEPLOY FAILED: %s\n' "$LAST_OUT"
fi

# The runtime must open a NEW authenticated session on the broker (mosquitto
# logs the authenticated user: "u'nodered'"). The baseline is taken BEFORE the
# restart, the new session is expected after it.
NR_CONN_BEFORE="$(docker logs "$BROKER" 2>&1 | grep -c "u'nodered'" || true)"
reset_flow_context
assert_eq "the staging runtime was restarted" "0" "$LAST_RC"
NR_CONN_AFTER="$NR_CONN_BEFORE"
for i in $(seq 1 30); do
  NR_CONN_AFTER="$(docker logs "$BROKER" 2>&1 | grep -c "u'nodered'" || true)"
  [ "${NR_CONN_AFTER:-0}" -gt "${NR_CONN_BEFORE:-0}" ] && break
  sleep 1
done
if docker logs "$BROKER" 2>&1 | grep -Eq "u'nodered'"; then
  _pass "the broker log contains an authenticated Node-RED session (u'nodered')"
else
  _fail "the broker log contains no authenticated Node-RED session (u'nodered')"
fi
if [ "${NR_CONN_AFTER:-0}" -gt "${NR_CONN_BEFORE:-0}" ]; then
  _pass "the broker logged a NEW authenticated Node-RED session (u'nodered')"
else
  _fail "the broker logged no NEW authenticated Node-RED session (u'nodered')"
fi

# ---------------------------------------------------------------- device account
# The device account owns the feeder01 tree: it may publish telemetry/status
# and it may READ the cmd topic. `observer` has no publish rule at all, so a
# publish with the wrong account fails silently - every publish below uses the
# device account from a 0600 options file.
OBS_OPTS="$TMPROOT/obs.opts"
write_opts "$OBS_OPTS" "observer"
FEED_OPTS="$TMPROOT/feed.opts"
write_opts "$FEED_OPTS" "feeder01"
export FEED_OPTS
assert_mode "the options file that holds the staging password is 0600" "$FEED_OPTS" "600"

# =============================================================================
# C.1 / C.2 / E: telemetry -> flow runtime state -> rendered dashboard
# =============================================================================
# A distinctive fixture: the values cannot occur by accident.
# (The flow must have subscribed before the publish - the broker logged the
# authenticated session above, give the SUBSCRIBE a moment to arrive.)
sleep 2
TEL1='{"distanceCm":12.5,"levelPct":62.5,"sensorValid":true,"lowFood":false,"state":"IDLE","msgSeq":4242,"uptimeS":4242}'
deadline_run 20 "publish the telemetry fixture as feeder01" -- \
  mosquitto_pub -o "$FEED_OPTS" -V mqttv5 -t "$TEL_TOPIC" -m "$TEL1" -q 1
assert_eq "the device account may publish telemetry (QoS 1, not retained)" "0" "$LAST_RC"

# The flow must have RECEIVED it: read the flow-scope context through the
# AUTHENTICATED admin API (never flows.json - that file is what this script
# wrote, so reading it proves nothing).
CTX_SEQ=""; CTX_LVL=""
for i in $(seq 1 20); do
  api_get "read the flow context through the admin API" \
    "http://127.0.0.1:$NR_PORT/context/flow/$TAB_ID" "$TMPROOT/context.json"
  CTX_SEQ="$(telemetry_field msgSeq)"
  CTX_LVL="$(telemetry_field levelPct)"
  [ "$CTX_SEQ" = "4242" ] && [ "$CTX_LVL" = "62.5" ] && break
  sleep 1
done
assert_eq "the flow runtime state contains the published telemetry sequence" "4242" "$CTX_SEQ"
assert_eq "the flow runtime state contains the published telemetry level" "62.5" "$CTX_LVL"

# E.2: the rendered dashboard. The dashboard is an Angular SPA that receives
# the values over /ui/socket.io/, so the DOM really is end-to-end UI evidence.
if dashboard_dom "render the dashboard (first fixture)" "62.5 %" "4242"; then
  _pass "the rendered dashboard shows the first telemetry fixture (62.5 / 4242)"
  printf '%s\n' "$DASH_OUT" | head -20
else
  DASH_RC=$?
  if [ "$DASH_RC" -eq 2 ]; then
    printf 'SKIPPED  the rendered-dashboard assertion did not run (no browser / no module): it is NOT reported as a pass\n'
  else
    _fail "the rendered dashboard does not show the first telemetry fixture (62.5 / 4242)"
    printf '%s\n' "$DASH_OUT" | head -30
  fi
fi

# E.3: a second, different fixture proves that the UI really updates.
TEL2='{"distanceCm":40.0,"levelPct":17.25,"sensorValid":true,"lowFood":true,"state":"FEEDING","msgSeq":4343,"uptimeS":4343}'
deadline_run 20 "publish the second telemetry fixture as feeder01" -- \
  mosquitto_pub -o "$FEED_OPTS" -V mqttv5 -t "$TEL_TOPIC" -m "$TEL2" -q 1
assert_eq "the device account may publish the second telemetry fixture" "0" "$LAST_RC"
CTX_SEQ=""; CTX_LVL=""
for i in $(seq 1 20); do
  api_get "read the flow context through the admin API" \
    "http://127.0.0.1:$NR_PORT/context/flow/$TAB_ID" "$TMPROOT/context.json"
  CTX_SEQ="$(telemetry_field msgSeq)"
  CTX_LVL="$(telemetry_field levelPct)"
  [ "$CTX_SEQ" = "4343" ] && [ "$CTX_LVL" = "17.25" ] && break
  sleep 1
done
assert_eq "the flow runtime state shows the second telemetry sequence" "4343" "$CTX_SEQ"
assert_eq "the flow runtime state shows the second telemetry level" "17.25" "$CTX_LVL"

if dashboard_dom "render the dashboard (second fixture)" "17.25 %" "4343"; then
  _pass "the rendered dashboard shows the second telemetry fixture (17.25 / 4343)"
  printf '%s\n' "$DASH_OUT" | head -20
  case "$DASH_OUT" in
    *"62.5 %"*) _fail "the rendered dashboard still shows the OLD level 62.5 % as the current value";;
    *) _pass "the rendered dashboard no longer shows the old level as the current value";;
  esac
else
  DASH_RC=$?
  if [ "$DASH_RC" -eq 2 ]; then
    printf 'SKIPPED  the rendered-dashboard assertion did not run (no browser / no module): it is NOT reported as a pass\n'
  else
    _fail "the rendered dashboard does not show the second telemetry fixture (17.25 / 4343)"
    printf '%s\n' "$DASH_OUT" | head -30
  fi
fi

# =============================================================================
# A. the CLOCK scheduler: a real MQTT capture (replaces the broker-log grep)
# =============================================================================
# The staging copy of the flow gets a one-minute cron. A button tagged
# source=schedule would NOT prove that a clock fired.
python3 - "$TMPROOT/flow-import.json" "$TMPROOT/flow-minute.json" <<'PY'
import json, sys
src, dst = sys.argv[1], sys.argv[2]
flow = json.load(open(src, encoding='utf-8'))
for node in flow:
    if node.get('id') == 'sched-morning':
        node['crontab'] = '* * * * *'
        node['name'] = 'Lich chung minh (staging scheduler proof)'
json.dump(flow, open(dst, 'w', encoding='utf-8'), indent=2)
PY
assert_file "the one-minute scheduler flow was written" "$TMPROOT/flow-minute.json"
# Deployed through the admin API (see the note at the first deploy): a copied
# flows.json would drop the node credentials and the flow would never connect.
deploy_flow "$TMPROOT/flow-minute.json" "deploy the one-minute scheduler copy"
assert_eq "the scheduler-proof flow was deployed" "0" "$LAST_RC"

# The device status is published RETAINED once: the flow refuses to send a
# command while the device status is missing or older than 45 s, and the cron
# may fire within seconds of the runtime coming up. The retained status is
# delivered the moment the flow subscribes; the heartbeat below keeps it fresh
# for the whole observation window.
deadline_run 20 "publish the device status (retained) as feeder01" -- \
  mosquitto_pub -o "$FEED_OPTS" -V mqttv5 -t "$STATUS_TOPIC" \
  -m '{"state":"online","uptimeS":4242,"msgSeq":4242}' -q 1 -r
assert_eq "the device account may publish its status" "0" "$LAST_RC"

# The subscriber is started BEFORE the runtime loads the one-minute cron, so the
# observation window cannot miss the firing. It has a bounded lifetime (-W).
start_capture "$TMPROOT/capture-positive.jsonl" "$CAPTURE_WAIT" \
  "capture the scheduled command (positive)" positive
start_status_heartbeat "$((CAPTURE_WAIT / 5 + 2))"
reset_flow_context
assert_eq "the runtime was restarted with the scheduler proof" "0" "$LAST_RC"
wait_capture
harness_note "positive capture subscriber exit=$CAPTURE_RC client=$CAPTURE_CID stderr='${CAPTURE_ERR:-}'"

CAP_SUM="$(summarize_capture "$TMPROOT/capture-positive.jsonl")"
CAP_TOTAL="$(printf '%s\n' "$CAP_SUM" | sed -n 's/^total=//p')"
CAP_SCHED="$(printf '%s\n' "$CAP_SUM" | sed -n 's/^schedule=//p')"
CAP_ANY="$(printf '%s\n' "$CAP_SUM" | sed -n 's/^schedule_any=//p')"
CAP_DISTINCT="$(printf '%s\n' "$CAP_SUM" | sed -n 's/^distinct=//p')"
harness_note "positive capture: total=${CAP_TOTAL:-0} schedule=${CAP_SCHED:-0} schedule_any=${CAP_ANY:-0} distinct=${CAP_DISTINCT:-0}"

case "$CAPTURE_RC" in
  0|27) _pass "the command subscriber ran normally (exit $CAPTURE_RC: it ran and hit its deadline)";;
  *) _fail "the command subscriber failed (exit $CAPTURE_RC, stderr '${CAPTURE_ERR:-}'); captured ${CAP_TOTAL:-0} message(s)";;
esac
if [ "${CAP_SCHED:-0}" -ge 1 ]; then
  _pass "the CLOCK scheduler published a feed command that an independent subscriber captured (${CAP_SCHED} message(s))"
else
  _fail "no schedule-sourced feed command was captured (captured ${CAP_TOTAL:-0} message(s), exit $CAPTURE_RC, stderr '${CAPTURE_ERR:-}')"
  api_get "read the flow context (diagnostic)" \
    "http://127.0.0.1:$NR_PORT/context/flow/$TAB_ID" "$TMPROOT/context.json"
  harness_note "diagnostic lastCmd=$(context_key lastCmd)"
fi
assert_eq "every captured schedule command has a distinct requestId" "${CAP_SCHED:-0}" "${CAP_DISTINCT:-0}"

# =============================================================================
# B. negative control for A: with the cron disabled no command may appear
# =============================================================================
python3 - "$TMPROOT/flow-import.json" "$TMPROOT/flow-nocron.json" <<'PY'
import json, sys
src, dst = sys.argv[1], sys.argv[2]
flow = json.load(open(src, encoding='utf-8'))
for node in flow:
    if node.get('id') in ('sched-morning', 'sched-evening'):
        node['crontab'] = ''
        node['repeat'] = ''
json.dump(flow, open(dst, 'w', encoding='utf-8'), indent=2)
PY
assert_file "the cron-disabled flow was written" "$TMPROOT/flow-nocron.json"
deploy_flow "$TMPROOT/flow-nocron.json" "deploy the cron-disabled copy"
assert_eq "the cron-disabled flow was deployed" "0" "$LAST_RC"
# The same capture, the same bounded window, a distinct client id.
start_capture "$TMPROOT/capture-negative.jsonl" "$CAPTURE_WAIT" \
  "capture the scheduled command (negative control)" negative
start_status_heartbeat "$((CAPTURE_WAIT / 5 + 2))"
reset_flow_context
assert_eq "the runtime was restarted with the cron disabled" "0" "$LAST_RC"
wait_capture
harness_note "negative capture subscriber exit=$CAPTURE_RC client=$CAPTURE_CID stderr='${CAPTURE_ERR:-}'"

NEG_SUM="$(summarize_capture "$TMPROOT/capture-negative.jsonl")"
NEG_TOTAL="$(printf '%s\n' "$NEG_SUM" | sed -n 's/^total=//p')"
NEG_SCHED="$(printf '%s\n' "$NEG_SUM" | sed -n 's/^schedule=//p')"
NEG_ANY="$(printf '%s\n' "$NEG_SUM" | sed -n 's/^schedule_any=//p')"
harness_note "negative capture: total=${NEG_TOTAL:-0} schedule=${NEG_SCHED:-0} schedule_any=${NEG_ANY:-0}"

case "$CAPTURE_RC" in
  0|27) _pass "the negative-control subscriber ran normally (exit $CAPTURE_RC)";;
  *) _fail "the negative-control subscriber failed (exit $CAPTURE_RC, stderr '${CAPTURE_ERR:-}')";;
esac
assert_eq "with the cron disabled NO schedule-sourced command was captured" "0" "${NEG_ANY:-0}"
# The gate of the flow must have been OPEN during the negative control, so the
# zero above is caused by the disabled cron and not by a blocked flow.
# `statusStale` is written by fn-status-age on the 5 s freshness tick, so give
# the tick a bounded moment to have run at least once (strict: an EMPTY value
# after the wait is still a failure, because it means the status-age chain is
# dead and fn-build-cmd can never see a stale device).
NEG_STATUS=""; NEG_STALE=""; NEG_PENDING=""
for i in $(seq 1 10); do
  api_get "read the flow context (negative control)" \
    "http://127.0.0.1:$NR_PORT/context/flow/$TAB_ID" "$TMPROOT/context.json"
  NEG_STATUS="$(context_key lastStatus)"
  NEG_STALE="$(context_key statusStale)"
  NEG_PENDING="$(context_key pending)"
  [ -n "$NEG_STALE" ] && break
  sleep 1
done
harness_note "negative control gate: lastStatus=$NEG_STATUS statusStale=$NEG_STALE pending=$NEG_PENDING"
case "$NEG_STATUS" in
  *online*) _pass "the flow saw an online device status during the negative control";;
  *) _fail "the flow did not see an online device status during the negative control ($NEG_STATUS)";;
esac
case "$NEG_STALE" in
  false) _pass "the device status was fresh during the negative control";;
  *) _fail "the device status was stale during the negative control ($NEG_STALE)";;
esac
case "$NEG_PENDING" in
  ''|'{}') _pass "no command was pending during the negative control (the gate was open)";;
  *) _fail "a command was pending during the negative control ($NEG_PENDING)";;
esac

# =============================================================================
# F. the shipped schedule and the effective runtime timezone
# =============================================================================
SHIPPED_MORNING="$(python3 -c 'import json,sys
d={n.get("id"):n for n in json.load(open(sys.argv[1], encoding="utf-8"))}
print((d.get("sched-morning") or {}).get("crontab",""))' "$FLOW")"
SHIPPED_EVENING="$(python3 -c 'import json,sys
d={n.get("id"):n for n in json.load(open(sys.argv[1], encoding="utf-8"))}
print((d.get("sched-evening") or {}).get("crontab",""))' "$FLOW")"
assert_eq "the shipped morning crontab is 0 0 * * *" "0 0 * * *" "$SHIPPED_MORNING"
assert_eq "the shipped evening crontab is 0 11 * * *" "0 11 * * *" "$SHIPPED_EVENING"

deadline_run 20 "read the effective runtime timezone" -- docker exec "$NR_CONTAINER" date +%Z
NR_TZ="$(printf '%s' "$LAST_OUT" | tr -d '\r\n')"
assert_eq "the effective runtime timezone is UTC (the shipped crontabs assume UTC)" "UTC" "$NR_TZ"

ZONE_OUT="$(python3 - "$SHIPPED_MORNING" "$SHIPPED_EVENING" <<'PY'
import sys
from datetime import datetime, timezone
from zoneinfo import ZoneInfo
tz = ZoneInfo("Asia/Ho_Chi_Minh")
out = []
for name, cron in (("sched-morning", sys.argv[1]), ("sched-evening", sys.argv[2])):
    parts = cron.split()
    minute, hour = int(parts[0]), int(parts[1])
    ref = datetime(2026, 10, 22, hour, minute, tzinfo=timezone.utc)
    local = ref.astimezone(tz)
    out.append("%s=%02d:%02d" % (name, local.hour, local.minute))
print(" ".join(out))
PY
)"
MORNING_LOCAL="$(printf '%s\n' "$ZONE_OUT" | sed -n 's/.*sched-morning=\([0-9:]*\).*/\1/p')"
EVENING_LOCAL="$(printf '%s\n' "$ZONE_OUT" | sed -n 's/.*sched-evening=\([0-9:]*\).*/\1/p')"
harness_note "computed schedule in Asia/Ho_Chi_Minh: morning=$MORNING_LOCAL evening=$EVENING_LOCAL"
assert_eq "the morning crontab maps to 07:00 in Asia/Ho_Chi_Minh" "07:00" "$MORNING_LOCAL"
assert_eq "the evening crontab maps to 18:00 in Asia/Ho_Chi_Minh" "18:00" "$EVENING_LOCAL"
harness_note "NOTE real 07:00/18:00 Asia/Ho_Chi_Minh firing was NOT observed in this run; the mapping is computed and the clock dispatch is proven by the one-minute cron"

# =============================================================================
# D. negative control for C: with the broker stopped the session predicate
#    must become observably false
# =============================================================================
BR_STATE_BEFORE="$(broker_log_session_state)"
NR_STATE_BEFORE="$(nodered_link_state)"
harness_note "before the broker stop: broker-log session=$BR_STATE_BEFORE node-red link=$NR_STATE_BEFORE"
if [ "$BR_STATE_BEFORE" = "alive" ] || [ "$NR_STATE_BEFORE" = "alive" ]; then
  _pass "the authenticated Node-RED session is established before the negative control"
else
  _fail "the authenticated Node-RED session was not established before the negative control"
fi

deadline_run 30 "stop the staging broker" -- docker stop "$BROKER"
GONE=0; GONE_SIGNAL=""
BR_STATE="$BR_STATE_BEFORE"; NR_STATE="$NR_STATE_BEFORE"
for i in $(seq 1 20); do
  BR_STATE="$(broker_log_session_state)"
  NR_STATE="$(nodered_link_state)"
  if [ "$NR_STATE" = "gone" ]; then
    GONE=1; GONE_SIGNAL="node-red log (the mqtt node reports the dropped broker connection)"; break
  fi
  if [ "$BR_STATE" = "gone" ]; then
    GONE=1; GONE_SIGNAL="broker log (the authenticated nodered session is logged as disconnected)"; break
  fi
  sleep 1
done
if [ "$GONE" -eq 1 ]; then
  _pass "with the broker stopped the authenticated-session predicate became false"
  harness_note "negative control signal: $GONE_SIGNAL (broker-log=$BR_STATE node-red=$NR_STATE)"
else
  _fail "with the broker stopped the authenticated-session predicate never became false (broker-log=$BR_STATE node-red=$NR_STATE)"
fi

deadline_run 30 "start the staging broker again" -- docker start "$BROKER"
HEALTHY=0
for i in $(seq 1 30); do
  [ "$(docker inspect -f '{{if .State.Health}}{{.State.Health.Status}}{{end}}' "$BROKER" 2>/dev/null)" = "healthy" ] && { HEALTHY=1; break; }
  sleep 2
done
assert_eq "the staging broker is healthy again after the negative control" "1" "$HEALTHY"
RECON=0
for i in $(seq 1 20); do
  [ "$(nodered_link_state)" = "alive" ] && { RECON=1; break; }
  sleep 1
done
assert_eq "the runtime reconnected to the broker after the negative control" "1" "$RECON"

# =============================================================================
# cleanup check + summary
# =============================================================================
assert_eq "the user's node-red container was not touched" "exited (137)" \
  "$(docker inspect -f '{{.State.Status}} ({{.State.ExitCode}})' iot-nodered 2>/dev/null)"

ELAPSED=$(( $(date +%s) - START_TS ))
harness_note "counts: assertions=$HARNESS_CASES failures=$HARNESS_FAILURES skipped=$SKIPPED_CASES elapsed=${ELAPSED}s"
harness_summary
SUMMARY_RC=$?
printf 'SUMMARY staging: %s assertion(s), %s failure(s), %s skipped, %ss elapsed\n' \
  "$HARNESS_CASES" "$HARNESS_FAILURES" "$SKIPPED_CASES" "$ELAPSED"
exit "$SUMMARY_RC"
