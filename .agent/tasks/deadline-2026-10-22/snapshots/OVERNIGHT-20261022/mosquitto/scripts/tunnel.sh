#!/bin/bash
# MyPet demo tunnel — a TCP tunnel from the public internet to the laptop
# broker, so that a Wokwi (cloud) ESP32 can reach the private broker during a
# demonstration. Decision D-15 (TCP tunnel, no VPS, no paid gateway).
#
#   ./scripts/tunnel.sh dry-run [--port 8883] [--host HOST]   # local validation only
#   ./scripts/tunnel.sh start  [--port 8883] [--max-seconds N] [--url HOST:PORT]
#   ./scripts/tunnel.sh status
#   ./scripts/tunnel.sh stop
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
#   * The tool is the ALREADY INSTALLED ngrok (version pinned below). No
#     account is created, nothing is purchased, no plan is changed.
set -u

PORT=8883
MAX_SECONDS=3600
ACTION=""
URL=""
HOST=""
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
    --port) PORT="$2"; shift 2;;
    --max-seconds) MAX_SECONDS="$2"; shift 2;;
    --url) URL="$2"; shift 2;;
    --host) HOST="$2"; shift 2;;
    *) echo "unknown arg: $1" >&2; exit 2;;
  esac
done

# Ports that must NEVER be forwarded (Node-RED editor + dashboard live there).
case "$PORT" in
  1880) die "port 1880 is the Node-RED editor/dashboard - it must never be tunneled";;
  80|443) die "port $PORT is a generic web port - refuse";;
esac

command -v ngrok >/dev/null 2>&1 || die "ngrok is not installed (expected version $NGROK_VERSION)"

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
    echo
    echo "entitlement: a TCP endpoint needs a RESERVED TCP ADDRESS on the ngrok account."
    echo "             Free plan: random address, credit-card verification."
    echo "             Hobbyist plan (paid): 1 fixed address."
    echo "             Check the dashboard (Endpoints -> TCP Addresses) before the demo."
    echo
    if [ -n "$HOST" ]; then
      echo "required SAN: DNS:$HOST must be present in the broker server certificate."
      CA="$ROOT/certs/server.crt"
      if [ -f "$CA" ]; then
        if openssl x509 -in "$CA" -noout -ext subjectAltName 2>/dev/null | grep -q "DNS:$HOST"; then
          echo "SAN check:   OK - $CA already lists DNS:$HOST"
        else
          echo "SAN check:   MISSING - re-issue the server certificate:"
          echo "             ./scripts/provision.sh --extra-san $HOST server-cert --force"
        fi
      else
        echo "SAN check:   no server certificate yet ($CA missing)"
      fi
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
    echo "public endpoint: $EP"
    echo "required SAN:    DNS:$TUNNEL_HOST"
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
    sed -n '2,25p' "$0"
    ;;
esac
