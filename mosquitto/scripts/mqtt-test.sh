#!/bin/bash
# MyPet broker acceptance matrix (TLS, auth + ACL).
#
# The script is fully parameterised so that it can run against an ISOLATED,
# disposable broker (own project / container / network / volume / private root)
# without ever touching the real broker or the real Node-RED container.
#
#   ./scripts/mqtt-test.sh [--root DIR] [--host H] [--port P]
#                          [--container NAME] [--project NAME] [--network NAME]
#                          [--volume NAME] [--allow-destructive]
#                          [--i-know-this-restarts-the-broker]
#                          [--evidence-dir DIR] [--only T1,T6]
#
# Passwords are read ONCE per role, from the tty (interactive) or from stdin
# (automation with throwaway credentials only), and are cached in the shell
# memory + 0600 temp option files. They are never written to argv, logs or the
# repository. Exit code = number of failed cases.
#
# ############################################################################
# # WARNING - THE DESTRUCTIVE CASES ARE DANGEROUS                             #
# #                                                                           #
# # T13a RESTARTS the target container.                                        #
# # T13b SIGKILLs the target container: a SIGKILL loses the in-flight broker   #
# #      state and the broker CANNOT send its Last Will (no graceful close,   #
# #      no LWT, no clean session teardown).                                   #
# # Both cases WRITE to the topics of the targeted broker (production topics   #
# #      of that broker).                                                      #
# #                                                                           #
# # They only run when BOTH flags are given:                                  #
# #      --allow-destructive                (I know this is destructive)      #
# #      --i-know-this-restarts-the-broker  (deliberate explicit override)    #
# # AND the target passes the OWNERSHIP guard:                                #
# #      - the container carries the label mypet.disposable=true               #
# #      - the compose project label matches the requested --project           #
# #      - --root is not the production private root (mosquitto/private)       #
# #      - the container is not the production broker (mypet-mqtt)             #
# # The override flag only ACKNOWLEDGES the risk; it never bypasses the        #
# # ownership checks. Pointing this script at the production broker is         #
# # therefore REFUSED with a non-zero exit, never silently skipped (F-14).     #
# ############################################################################
set -u

# >>> GUARD_PURE_BEGIN
# Production guard (P3-3 / F-14) -- PURE decision helpers.
#
# These functions have NO side effects: no docker call, no network, no file
# write. The decision depends only on the TARGET's properties (container name,
# mypet.disposable label, compose project label, requested project, root path),
# so it can be unit-tested without touching any container
# (evidence/W07/test-mqtt-guard.sh).
#
# guard_target_reasons <name> <disposable> <compose_project_label> <requested_project> <prod_root>
#   prints one line per production-like property of the target and returns 0
#   when the target is production-like (the destructive cases MUST be refused),
#   1 when the target is a disposable container owned by this run.
guard_target_reasons() {
  local name="$1" disposable="$2" label="$3" requested="$4" prod_root="$5"
  local reasons=""
  if [ "$disposable" != "true" ]; then
    reasons="${reasons}  - the container is not labelled mypet.disposable=true (found: ${disposable:-none})"$'\n'
  fi
  if [ -z "$label" ]; then
    reasons="${reasons}  - the compose project label could not be read (container missing or not a compose container)"$'\n'
  elif [ "$label" != "$requested" ]; then
    reasons="${reasons}  - the compose project label '$label' differs from the requested --project '$requested'"$'\n'
  fi
  if [ "$prod_root" = "1" ] && [ "$disposable" != "true" ]; then
    reasons="${reasons}  - --root resolves to the production private root (mosquitto/private) while the container is not disposable"$'\n'
  fi
  if [ "$name" = "mypet-mqtt" ]; then
    reasons="${reasons}  - the container name '$name' is the production broker name"$'\n'
  fi
  printf '%s' "$reasons"
  if [ -n "$reasons" ]; then return 0; fi
  return 1
}

# The exact command line to use for an isolated (disposable) run.
guard_isolated_hint() {
  printf '%s\n' "  isolated run:"
  printf '%s\n' "    ./scripts/mqtt-test.sh --container mypet-mqtt-test --project mypet-mqtt-test \\"
  printf '%s\n' "      --network mypet-test-net --volume mypet-test-vol --root mosquitto/testbed \\"
  printf '%s\n' "      --allow-destructive --i-know-this-restarts-the-broker --only T13a,T13b"
}
# >>> GUARD_PURE_END

ROOT="mosquitto/private"
HOST="127.0.0.1"
PORT="8883"
CONTAINER="mypet-mqtt"
PROJECT="mypet-mqtt"
NETWORK=""
VOLUME=""
ALLOW_DESTRUCTIVE=0
ACK_RESTART=0
EVIDENCE_OUT="${EVIDENCE_OUT:-}"
ONLY=""
while [ $# -gt 0 ]; do
  case "$1" in
    --root) ROOT="$2"; shift 2;;
    --host) HOST="$2"; shift 2;;
    --port) PORT="$2"; shift 2;;
    --container) CONTAINER="$2"; shift 2;;
    --project) PROJECT="$2"; shift 2;;
    --network) NETWORK="$2"; shift 2;;
    --volume) VOLUME="$2"; shift 2;;
    --allow-destructive) ALLOW_DESTRUCTIVE=1; shift;;
    --i-know-this-restarts-the-broker) ACK_RESTART=1; shift;;
    --evidence-dir) EVIDENCE_OUT="$2"; shift 2;;
    --only) ONLY="$2"; shift 2;;
    -h|--help) awk 'NR>1 { if ($0 ~ /^#/) print; else exit }' "$0"; exit 0;;
    *) echo "unknown arg: $1" >&2; exit 2;;
  esac
done
BASE="$(cd "$(dirname "$0")/.." && pwd)"
case "$ROOT" in /*) : ;; *) ROOT="$BASE/$ROOT" ;; esac
REPO_ROOT="$(cd "$BASE/.." && pwd)"
PROD_ROOT="$REPO_ROOT/mosquitto/private"

# Is the requested root the repository's real production private root?
guard_root_is_prod() {
  case "$1" in
    "$PROD_ROOT"|"$PROD_ROOT"/*) return 0;;
    */mosquitto/private|*/mosquitto/private/*) return 0;;
  esac
  return 1
}

# The guard decision itself. Refuses (exit 2) when the operator did not
# acknowledge the risk, or when the target looks like production.
guard_enforce() {
  local ack="$1" disposable="$2" label="$3" prod_root="$4"
  local reasons refused=0
  reasons="$(guard_target_reasons "$CONTAINER" "$disposable" "$label" "$PROJECT" "$prod_root")"
  if [ "$ack" != "1" ]; then
    printf '%s\n' "ERROR: refusing the destructive cases: --allow-destructive also requires --i-know-this-restarts-the-broker" >&2
    refused=1
  fi
  if [ -n "$reasons" ]; then
    printf '%s\n' "ERROR: refusing the destructive cases: the target is production-like:" >&2
    printf '%s\n' "$reasons" >&2
    refused=1
  fi
  if [ "$refused" -ne 0 ]; then
    printf '%s\n' "       (the override flag only acknowledges the risk; it never bypasses the ownership checks)" >&2
    guard_isolated_hint >&2
    exit 2
  fi
  printf '%s\n' "guard: destructive cases authorised for $CONTAINER (disposable=$disposable compose-project=$label root=$ROOT)"
}

# --- production guard (P3-3 / F-14) -----------------------------------------
# Checked BEFORE any destructive operation, before any MQTT client is invoked
# and before any password is read. Only read-only docker inspect calls are
# used here (the container is never started, stopped, restarted or killed).
if [ "$ALLOW_DESTRUCTIVE" -eq 1 ]; then
  GDISPOSABLE=""; GPROJECT=""
  if command -v docker >/dev/null 2>&1; then
    GDISPOSABLE="$(docker inspect -f '{{if index .Config.Labels "mypet.disposable"}}{{index .Config.Labels "mypet.disposable"}}{{end}}' "$CONTAINER" 2>/dev/null || true)"
    GPROJECT="$(docker inspect -f '{{if index .Config.Labels "com.docker.compose.project"}}{{index .Config.Labels "com.docker.compose.project"}}{{end}}' "$CONTAINER" 2>/dev/null || true)"
  fi
  GPROD_ROOT=0
  guard_root_is_prod "$ROOT" && GPROD_ROOT=1
  guard_enforce "$ACK_RESTART" "$GDISPOSABLE" "$GPROJECT" "$GPROD_ROOT"
fi
# shellcheck disable=SC1091
. "$BASE/scripts/mqtt-lib.sh"

export HOST PORT CA TMPD LOG BROKER_CONTAINER="$CONTAINER"

if [ -t 0 ]; then PW_IN=/dev/tty; else PW_IN=/dev/stdin; fi
export PW_IN

CA="$ROOT/certs/ca.crt"
[ -f "$CA" ] || { echo "ERROR: CA missing at $CA (run provision.sh first)" >&2; exit 2; }

TMPD="$ROOT/.tmp-mqtt-test"
mkdir -p "$TMPD"; chmod 0700 "$TMPD"
# Targeted cleanup of known files only (no recursive rm): opts files may hold
# passwords in 0600 files, so they must not survive the run.
cleanup() {
  rm -f "$TMPD"/opts-* "$TMPD"/t*.sub "$TMPD"/t*.ret "$TMPD"/matrix.log \
        "$TMPD"/bad.opts "$TMPD"/host.opts "$TMPD"/bad-ca.crt "$TMPD"/client-version.txt
  rmdir "$TMPD" 2>/dev/null || true
}
trap 'cleanup' EXIT INT TERM

PASS=0; FAIL=0
LOG="$TMPD/matrix.log"; : > "$LOG"
export TMPD HOST CA LOG

wanted() {  # wanted <case-id>: true when the case must run
  [ -z "$ONLY" ] && return 0
  case ",$ONLY," in *",$1,"*) return 0;; esac
  return 1
}

# --- preconditions -----------------------------------------------------------
docker inspect "$CONTAINER" >/dev/null 2>&1 || { say "ERROR: container $CONTAINER not running"; exit 2; }
DISPOSABLE="$(docker inspect -f '{{if index .Config.Labels "mypet.disposable"}}{{index .Config.Labels "mypet.disposable"}}{{end}}' "$CONTAINER" 2>/dev/null)"
CLIENT_VERSION="$(mosquitto_pub --help 2>&1 | grep -m1 'mosquitto_pub version' || echo 'mosquitto_pub version unknown')"
printf '%s\n' "$CLIENT_VERSION" > "$TMPD/client-version.txt"
say "matrix target: container=$CONTAINER project=$PROJECT host=$HOST port=$PORT root=$ROOT"
say "client: $CLIENT_VERSION"
say "disposable label: ${DISPOSABLE:-none}"

if [ "$ALLOW_DESTRUCTIVE" -eq 1 ] && [ "$DISPOSABLE" != "true" ]; then
  say "ERROR: --allow-destructive needs a container labelled mypet.disposable=true (and --i-know-this-restarts-the-broker); refusing"
  exit 2
fi

# Warning printed immediately before a destructive case runs (P3-3 / F-14).
destructive_warning() {  # destructive_warning <case-id> <what happens>
  printf '%s\n' "============================================================"
  printf '%s\n' "DESTRUCTIVE CASE $1"
  printf '%s\n' "  container : $CONTAINER (compose project: $PROJECT)"
  printf '%s\n' "  action    : the container will be $2"
  printf '%s\n' "  SIGKILL   : loses the in-flight broker state and the broker CANNOT send its Last Will"
  printf '%s\n' "  topics    : production topics of this broker are written by the matrix"
  printf '%s\n' "============================================================"
}

# Prompt once per user, in THIS shell (never inside $()). Any EOF aborts
# before any MQTT client is invoked.
for u in observer testpub feeder01 nodered testcmd feedertest; do
  ask_pw "$u" || { say "ERROR: password input failed for '$u' — aborting, no MQTT traffic sent"; exit 2; }
done

# Reason-code helper (F-24): the MQTT v5 PUBACK carries the broker's reason
# code. mosquitto_pub 2.1.x prints "Warning: Publish N failed: Not authorized."
# and still exits 0, so the verdict is based on the reason string, never on the
# exit code alone. The client version is recorded above.
publish_denied() {  # publish_denied <opts> <topic> <payload>: 0 = denied
  local out
  out="$(mosquitto_pub -o "$1" -V mqttv5 -t "$2" -m "$3" -q 1 2>&1)"
  printf '%s\n' "$out" >>"$LOG"
  case "$out" in
    *"Not authorized"*|*"not authorised"*) return 0;;
  esac
  return 1
}

# ---------- T1 anonymous denied (CONNACK refusal -> nonzero exit) ----------
if wanted T1; then
M=$(mark)
mosquitto_pub -o "$(opts_for ANON)" -V mqttv5 -t iotmypet27/debug/t1 -m hi -q 1 >>"$LOG" 2>&1; EC=$?
if [ $EC -ne 0 ] && blog $M | grep -qiE 'denied|not authorised|unauthorized|anonymous'; then
  verdict "T1-anon-denied" 0 "exit=$EC, broker logged denial"
else
  verdict "T1-anon-denied" 1 "exit=$EC (expected non-zero + broker denial)"
fi
fi

# ---------- T2 wrong password denied ----------
if wanted T2; then
M=$(mark)
mosquitto_pub -o "$(opts_for observer wrongpw)" -V mqttv5 -t iotmypet27/debug/t2 -m hi -q 1 >>"$LOG" 2>&1; EC=$?
if [ $EC -ne 0 ] && blog $M | grep -qiE 'denied|not authorised|unauthorized|bad username|password'; then
  verdict "T2-wrongpw-denied" 0 "exit=$EC, broker logged denial"
else
  verdict "T2-wrongpw-denied" 1 "exit=$EC"
fi
fi

# ---------- T3 observer sub OK + permitted delivery observed ----------
if wanted T3; then
OOPT="$(opts_for observer)"; POPT="$(opts_for testpub)"
mosquitto_sub -o "$OOPT" -V mqttv5 -t 'iotmypet27/#' -q 1 -W 12 >"$TMPD/t3.sub" 2>>"$LOG" & SUB=$!
sleep 3
PAY="t3-permitted-$(date +%s)"
mosquitto_pub -o "$POPT" -V mqttv5 -t iotmypet27/debug/t3 -m "$PAY" -q 1 >>"$LOG" 2>&1; EC=$?
sleep 3; kill $SUB 2>/dev/null; wait $SUB 2>/dev/null
if [ $EC -eq 0 ] && grep -q "$PAY" "$TMPD/t3.sub"; then
  verdict "T3-observer-sub-permitted-delivery" 0 "pub exit 0 AND subscriber received payload"
else
  verdict "T3-observer-sub-permitted-delivery" 1 "pub exit=$EC"
fi
fi

# ---------- T4 observer publish denied (v5 reason code + subscriber absence) ----------
if wanted T4; then
OOPT="$(opts_for observer)"
mosquitto_sub -o "$OOPT" -V mqttv5 -t 'iotmypet27/debug/t4' -t 'iotmypet27/feeder01/cmd' -q 1 -W 12 >"$TMPD/t4.sub" 2>>"$LOG" & SUB=$!
sleep 2
PAY4="t4-forbidden-$(date +%s)"
DENIED4=0
publish_denied "$OOPT" iotmypet27/debug/t4 "$PAY4" && DENIED4=$((DENIED4+1))
publish_denied "$OOPT" iotmypet27/feeder01/cmd "$PAY4" && DENIED4=$((DENIED4+1))
sleep 3; kill $SUB 2>/dev/null; wait $SUB 2>/dev/null
LEAK4="$(grep -c "$PAY4" "$TMPD/t4.sub" || true)"
if [ "$DENIED4" -eq 2 ] && [ "${LEAK4:-0}" -eq 0 ]; then
  verdict "T4-observer-pub-denied" 0 "v5 reason Not-authorized x$DENIED4, subscriber saw nothing"
else
  verdict "T4-observer-pub-denied" 1 "denied=$DENIED4 leaked=${LEAK4:-0}"
fi
fi

# ---------- T5 feeder01 uplink x4 permitted ----------
if wanted T5; then
FOPT="$(opts_for feeder01)"
OOPT="$(opts_for observer)"
mosquitto_sub -o "$OOPT" -V mqttv5 -t 'iotmypet27/feeder01/#' -q 1 -W 14 >"$TMPD/t5.sub" 2>>"$LOG" & SUB=$!
sleep 3
PAY5="t5-$(date +%s)"
EC5=0
for t in telemetry event ack status; do
  mosquitto_pub -o "$FOPT" -V mqttv5 -t "iotmypet27/feeder01/$t" -m "{\"t5\":\"$PAY5\"}" -q 1 >>"$LOG" 2>&1 || EC5=1
done
sleep 3; kill $SUB 2>/dev/null; wait $SUB 2>/dev/null
GOT="$(grep -c "$PAY5" "$TMPD/t5.sub" || true)"
if [ "$EC5" -eq 0 ] && [ "${GOT:-0}" -eq 4 ]; then
  verdict "T5-feeder-uplink-x4" 0 "all 4 pubs exit 0, subscriber saw 4/4"
else
  verdict "T5-feeder-uplink-x4" 1 "pub exit=$EC5, subscriber saw ${GOT:-0}/4"
fi
fi

# ---------- T6 cross-device isolation, PROVEN AT DELIVERY TIME (F-07) ----------
# The subscriber (feedertest) subscribes to the OTHER device's command tree.
# The SUBACK is granted (the broker does not refuse the SUBSCRIBE), but the
# message must NOT be delivered, because the ACL denies the READ at delivery
# time. A positive control proves the subscriber really works.
if wanted T6; then
FOPT="$(opts_for feeder01)"; COPT="$(opts_for testcmd)"; WTOPT="$(opts_for feedertest)"
DENIED6=0
publish_denied "$FOPT" iotmypet27/feeder01/cmd '{}' && DENIED6=$((DENIED6+1))
publish_denied "$FOPT" iotmypet27/feeder02/telemetry 'hi' && DENIED6=$((DENIED6+1))

mosquitto_sub -o "$WTOPT" -V mqttv5 -t 'iotmypet27/testbed/feederT2/cmd' -q 1 -W 12 >"$TMPD/t6.sub" 2>>"$LOG" & SUB=$!
sleep 3
ISOLATED_PAY="t6-isolated-$(date +%s)"
mosquitto_pub -o "$COPT" -V mqttv5 -t 'iotmypet27/testbed/feederT2/cmd' -m "{\"p\":\"$ISOLATED_PAY\"}" -q 1 >>"$LOG" 2>&1; EC6A=$?
sleep 4; kill $SUB 2>/dev/null; wait $SUB 2>/dev/null
ISOLATED_SEEN="$(grep -c "$ISOLATED_PAY" "$TMPD/t6.sub" || true)"

# Positive control: the same subscriber DOES receive the tree it may read.
mosquitto_sub -o "$WTOPT" -V mqttv5 -t 'iotmypet27/testbed/feederT1/cmd' -q 1 -W 12 >"$TMPD/t6b.sub" 2>>"$LOG" & SUB=$!
sleep 3
CONTROL_PAY="t6-control-$(date +%s)"
mosquitto_pub -o "$COPT" -V mqttv5 -t 'iotmypet27/testbed/feederT1/cmd' -m "{\"p\":\"$CONTROL_PAY\"}" -q 1 >>"$LOG" 2>&1; EC6B=$?
sleep 4; kill $SUB 2>/dev/null; wait $SUB 2>/dev/null
CONTROL_SEEN="$(grep -c "$CONTROL_PAY" "$TMPD/t6b.sub" || true)"

if [ "$DENIED6" -eq 2 ] && [ "${ISOLATED_SEEN:-0}" -eq 0 ] && [ "$EC6A" -eq 0 ] && [ "${CONTROL_SEEN:-0}" -ge 1 ] && [ "$EC6B" -eq 0 ]; then
  verdict "T6-feeder-isolation" 0 "device cannot publish (v5 reason x$DENIED6); other device's cmd NOT delivered (0) while the allowed tree IS delivered (${CONTROL_SEEN:-0}); execution model: delivery-time ACL, SUBACK is granted"
else
  verdict "T6-feeder-isolation" 1 "denied=$DENIED6 isolated_seen=${ISOLATED_SEEN:-0} control_seen=${CONTROL_SEEN:-0}"
fi
fi

# ---------- T7 testpub fenced to the debug tree ----------
if wanted T7; then
POPT="$(opts_for testpub)"
DENIED7=0
publish_denied "$POPT" iotmypet27/feeder01/telemetry 'hi' && DENIED7=$((DENIED7+1))
mosquitto_pub -o "$POPT" -V mqttv5 -t iotmypet27/debug/t7 -m hi -q 1 >>"$LOG" 2>&1; EC2=$?
if [ "$DENIED7" -eq 1 ] && [ $EC2 -eq 0 ]; then
  verdict "T7-testpub-fenced" 0 "production publish denied (v5 reason), debug allowed (exit $EC2)"
else
  verdict "T7-testpub-fenced" 1 "denied=$DENIED7 debug-exit=$EC2"
fi
fi

# ---------- T8 nodered: cmd allowed + observed, debug denied ----------
if wanted T8; then
NOPT="$(opts_for nodered)"; OOPT="$(opts_for observer)"
mosquitto_sub -o "$OOPT" -V mqttv5 -t 'iotmypet27/feeder01/cmd' -q 1 -W 12 >"$TMPD/t8.sub" 2>>"$LOG" & SUB=$!
sleep 3
PAY8="t8-nodered-$(date +%s)"
mosquitto_pub -o "$NOPT" -V mqttv5 -t iotmypet27/feeder01/cmd -m "{\"t8\":\"$PAY8\"}" -q 1 >>"$LOG" 2>&1; EC1=$?
sleep 3; kill $SUB 2>/dev/null; wait $SUB 2>/dev/null
DENIED8=0
publish_denied "$NOPT" iotmypet27/debug/t8 'hi' && DENIED8=$((DENIED8+1))
if [ $EC1 -eq 0 ] && grep -q "$PAY8" "$TMPD/t8.sub" && [ "$DENIED8" -eq 1 ]; then
  verdict "T8-nodered-cmd-allowed-debug-denied" 0 "cmd delivered+observed, debug publish denied (v5 reason)"
else
  verdict "T8-nodered-cmd-allowed-debug-denied" 1 "cmd exit=$EC1 denied=$DENIED8"
fi
fi

# ---------- T8b testcmd: testbed cmd allowed + observed, production denied ----------
if wanted T8b; then
COPT="$(opts_for testcmd)"; WTOPT="$(opts_for feedertest)"
mosquitto_sub -o "$WTOPT" -V mqttv5 -t 'iotmypet27/testbed/feederT1/cmd' -q 1 -W 12 >"$TMPD/t8b.sub" 2>>"$LOG" & SUB=$!
sleep 3
PAYB="t8b-testcmd-$(date +%s)"
mosquitto_pub -o "$COPT" -V mqttv5 -t iotmypet27/testbed/feederT1/cmd -m "{\"t8b\":\"$PAYB\"}" -q 1 >>"$LOG" 2>&1; EC1=$?
sleep 3; kill $SUB 2>/dev/null; wait $SUB 2>/dev/null
DENIED8B=0
publish_denied "$COPT" iotmypet27/feeder01/cmd '{}' && DENIED8B=$((DENIED8B+1))
if [ $EC1 -eq 0 ] && grep -q "$PAYB" "$TMPD/t8b.sub" && [ "$DENIED8B" -eq 1 ]; then
  verdict "T8b-testcmd-testbed-allowed-prod-denied" 0 "testbed cmd delivered+observed, production publish denied (v5 reason)"
else
  verdict "T8b-testcmd-testbed-allowed-prod-denied" 1 "testbed exit=$EC1 denied=$DENIED8B"
fi
fi

# ---------- T9 wrong CA: TLS must fail (corrupt a body byte) ----------
if wanted T9; then
BADCA="$TMPD/bad-ca.crt"; head -c 300 "$CA" > "$BADCA"; printf 'X' >> "$BADCA"; tail -c +301 "$CA" >> "$BADCA"
{ echo "-h $HOST"; echo "-p $PORT"; echo "-u observer"; echo "-V mqttv5"; } > "$TMPD/bad.opts"
ask_pw observer
eval "BWPW=\$PW_observer"
{ printf -- '-P %s\n' "$BWPW"; echo "--cafile $BADCA"; } >> "$TMPD/bad.opts"
chmod 0600 "$TMPD/bad.opts"; BWPW=""
mosquitto_pub -o "$TMPD/bad.opts" -V mqttv5 -t iotmypet27/debug/t9 -m hi -q 1 >>"$LOG" 2>&1; EC=$?
if [ $EC -ne 0 ]; then verdict "T9-wrong-ca-tls-fails" 0 "exit=$EC";
else verdict "T9-wrong-ca-tls-fails" 1 "connected with corrupt CA (exit 0!)"; fi
fi

# ---------- T10 hostname mismatch: must fail ----------
if wanted T10; then
{ echo "-h 127.0.0.2"; echo "-p $PORT"; echo "-u observer"; echo "-V mqttv5"; } > "$TMPD/host.opts"
eval "HWPW=\$PW_observer"
{ printf -- '-P %s\n' "$HWPW"; echo "--cafile $CA"; } >> "$TMPD/host.opts"
chmod 0600 "$TMPD/host.opts"; HWPW=""
mosquitto_pub -o "$TMPD/host.opts" -V mqttv5 -t iotmypet27/debug/t10 -m hi -q 1 >>"$LOG" 2>&1; EC=$?
if [ $EC -ne 0 ]; then verdict "T10-hostname-mismatch-fails" 0 "exit=$EC";
else verdict "T10-hostname-mismatch-fails" 1 "connected to non-SAN IP (exit 0!)"; fi
fi

# ---------- T11 client unexpected death -> LWT fires (keepalive expiry) ----------
if wanted T11; then
WTOPT2="$(opts_for feedertest)"; OOPT="$(opts_for observer)"
mosquitto_sub -o "$OOPT" -V mqttv5 -t 'iotmypet27/testbed/feederT1/lwt' -q 1 -W 30 >"$TMPD/t11.sub" 2>>"$LOG" & OBS=$!
sleep 2
mosquitto_sub -o "$WTOPT2" -V mqttv5 -k 5 --will-topic iotmypet27/testbed/feederT1/lwt --will-payload DIED-T11 \
  -t 'iotmypet27/testbed/feederT1/cmd' -q 1 -W 30 >>"$LOG" 2>&1 & WILLP=$!
sleep 3
kill -STOP $WILLP 2>/dev/null
sleep 12
kill $OBS 2>/dev/null; wait $OBS 2>/dev/null; kill -9 $WILLP 2>/dev/null; wait $WILLP 2>/dev/null
if grep -q "DIED-T11" "$TMPD/t11.sub"; then
  verdict "T11-client-lwt-on-kill" 0 "will 'DIED-T11' observed by third-party subscriber"
else
  verdict "T11-client-lwt-on-kill" 1 "will not observed"
fi
fi

# ---------- T12 healthcheck roundtrip (in-container, file-based password) ----------
if wanted T12; then
docker exec "$CONTAINER" mosquitto_pub -o /mosquitto/config/health.opts \
  -t iotmypet27/health/ping -m ok -q 1 >>"$LOG" 2>&1; EC=$?
if [ $EC -eq 0 ]; then verdict "T12-healthcheck-roundtrip" 0 "exit=0, no argv exposure";
else verdict "T12-healthcheck-roundtrip" 1 "exit=$EC"; fi
fi

# ---------- T13a retained capture: PROVEN to be able to fail (F-06) ----------
# The capture uses -v (topic AND payload) and the verdict looks at the TOPIC
# column. A negative control first publishes a retained COMMAND and proves the
# assertion detects it; the retained command is then cleared again.
if wanted T13a; then
RTOPT="$(opts_for testcmd)"; FTOPT="$(opts_for feedertest)"; OOPT="$(opts_for observer)"
ALLOW=0
if [ "$ALLOW_DESTRUCTIVE" -eq 1 ] && [ "$ACK_RESTART" -eq 1 ] && [ "$DISPOSABLE" = "true" ]; then ALLOW=1; fi
if [ "$ALLOW" -eq 0 ]; then
  verdict "T13a-graceful-restart-retained" 0 "SKIPPED: needs --allow-destructive AND --i-know-this-restarts-the-broker on a disposable container owned by this run (the container would be RESTARTED)"
  guard_isolated_hint
else
  destructive_warning T13a "RESTARTED (docker restart)"
  # negative control: a retained command MUST be detected
  mosquitto_pub -o "$RTOPT" -V mqttv5 -t iotmypet27/testbed/feederT1/cmd -m '{"retained":true}' -q 1 -r >>"$LOG" 2>&1
  mosquitto_sub -o "$OOPT" -V mqttv5 -v -t 'iotmypet27/#' -q 1 --retained-only -W 8 >"$TMPD/t13neg.ret" 2>>"$LOG" &
  RS=$!; sleep 6; kill $RS 2>/dev/null; wait $RS 2>/dev/null
  NEG_SEEN="$(grep -c 'iotmypet27/testbed/feederT1/cmd' "$TMPD/t13neg.ret" || true)"
  if [ "${NEG_SEEN:-0}" -ge 1 ]; then
    verdict "T13a-negative-control" 0 "a retained command IS detected by the topic-level assertion (${NEG_SEEN:-0} line(s))"
  else
    verdict "T13a-negative-control" 1 "the assertion cannot see a retained command -> it would be worthless"
  fi
  # clear the retained command again (empty retained payload removes it)
  mosquitto_pub -o "$RTOPT" -V mqttv5 -t iotmypet27/testbed/feederT1/cmd -n -q 1 -r >>"$LOG" 2>&1

  mosquitto_pub -o "$FTOPT" -V mqttv5 -t iotmypet27/testbed/feederT1/status -m '{"probe":"t13-retained"}' -q 1 -r >>"$LOG" 2>&1
  docker restart "$CONTAINER" >>"$LOG" 2>&1
  sleep 8
  docker inspect -f '{{.State.Health.Status}}' "$CONTAINER" 2>/dev/null | grep -q healthy || sleep 20
  mosquitto_sub -o "$OOPT" -V mqttv5 -v -t 'iotmypet27/#' -q 1 --retained-only -W 10 >"$TMPD/t13.ret" 2>>"$LOG" & RS=$!
  sleep 8; kill $RS 2>/dev/null; wait $RS 2>/dev/null
  RET_OK="$(grep -c 't13-retained' "$TMPD/t13.ret" || true)"
  CMD_RET="$(grep -c 'iotmypet27/testbed/feederT1/cmd' "$TMPD/t13.ret" || true)"
  if [ "${RET_OK:-0}" -ge 1 ] && [ "${CMD_RET:-0}" -eq 0 ]; then
    verdict "T13a-graceful-restart-retained" 0 "retained kept (${RET_OK:-0}), retained cmd: none (topic-level check, negative control passed)"
  else
    verdict "T13a-graceful-restart-retained" 1 "retained=${RET_OK:-0} cmdret=${CMD_RET:-0}"
  fi
fi
fi

# ---------- T13b SIGKILL: no LWT possible from a dead broker; service recovers ----------
if wanted T13b; then
ALLOW=0
if [ "$ALLOW_DESTRUCTIVE" -eq 1 ] && [ "$ACK_RESTART" -eq 1 ] && [ "$DISPOSABLE" = "true" ]; then ALLOW=1; fi
if [ "$ALLOW" -eq 0 ]; then
  verdict "T13b-kill-no-lwt-recovery" 0 "SKIPPED: needs --allow-destructive AND --i-know-this-restarts-the-broker on a disposable container owned by this run (the container would be SIGKILLed)"
  guard_isolated_hint
else
  destructive_warning T13b "SIGKILLed (docker kill -s KILL)"
OOPT="$(opts_for observer)"
mosquitto_sub -o "$OOPT" -V mqttv5 -t 'iotmypet27/testbed/feederT1/lwt' -q 1 -W 30 >"$TMPD/t13b.sub" 2>>"$LOG" & OBS=$!
sleep 2
docker kill -s KILL "$CONTAINER" >>"$LOG" 2>&1
sleep 3
for i in 1 2 3 4 5 6; do
  docker inspect -f '{{.State.Running}}' "$CONTAINER" 2>/dev/null | grep -q true && break
  sleep 5
done
docker inspect -f '{{.State.Running}}' "$CONTAINER" 2>/dev/null | grep -q true || docker start "$CONTAINER" >>"$LOG" 2>&1
# wait until the broker is healthy again before the verification
for i in $(seq 1 30); do
  docker inspect -f '{{if .State.Health}}{{.State.Health.Status}}{{end}}' "$CONTAINER" 2>/dev/null | grep -q healthy && break
  sleep 2
done
sleep 2
kill $OBS 2>/dev/null; wait $OBS 2>/dev/null
LWT_SEEN="$(grep -c DIED "$TMPD/t13b.sub" || true)"
if [ "${LWT_SEEN:-0}" -eq 0 ] && docker exec "$CONTAINER" mosquitto_pub -o /mosquitto/config/health.opts \
    -t iotmypet27/health/ping -m ok -q 1 >>"$LOG" 2>&1; then
  verdict "T13b-kill-no-lwt-recovery" 0 "no phantom will from dead broker, service accepts authenticated traffic again"
else
  verdict "T13b-kill-no-lwt-recovery" 1 "lwt=${LWT_SEEN:-0}"
fi
fi
fi

say "---- summary: PASS=$PASS FAIL=$FAIL (detail: $LOG)"
if [ -n "$EVIDENCE_OUT" ]; then
  mkdir -p "$EVIDENCE_OUT"
  cp "$LOG" "$TMPD"/t*.sub "$TMPD"/t*.ret "$TMPD"/client-version.txt "$EVIDENCE_OUT/" 2>/dev/null || true
  say "evidence copied to $EVIDENCE_OUT (opts files with passwords excluded)"
fi
exit $FAIL
