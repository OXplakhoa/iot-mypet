#!/bin/bash
# Stage 2: isolated broker matrix + backup/restore verification.
#
# Everything happens in a DISPOSABLE sandbox: its own compose project, container,
# network, volume, private root and loopback port. The real broker (mypet-mqtt)
# and the real Node-RED container (iot-nodered) are never touched. The
# credentials are machine-generated throwaway values in a private temporary
# directory; they never leave the machine and are never written to the evidence.
#
# Budget: whole file <= 600 s. Every child runs with an external wall-clock
# limit and process-group cleanup (evidence/W07/lib/harness.sh).
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
WS="$(cd "$HERE/../.." && pwd)"
. "$HERE/lib/harness.sh"
HARNESS_LOG="${HARNESS_LOG:-$HERE/logs/test-broker-matrix.log}"
mkdir -p "$(dirname "$HARNESS_LOG")"

PROV="$WS/mosquitto/scripts/provision.sh"
MATRIX="$WS/mosquitto/scripts/mqtt-test.sh"
BACKUP="$WS/mosquitto/scripts/backup.sh"
BASE_COMPOSE="$WS/mosquitto/docker-compose.mqtt.yml"

SUFFIX="onb-$$-$(date +%s)"
PROJECT="mypet-$SUFFIX"
CONTAINER="mypet-$SUFFIX"
NETWORK="mypet-$SUFFIX-net"
VOLUME="${PROJECT}_mqtt_data"
TMPROOT="$(mktemp -d "${TMPDIR:-/tmp}/mypet-iso-XXXXXX")"
chmod 0700 "$TMPROOT"
PRIV="$TMPROOT/private"
PORT="$(python3 -c 'import socket;s=socket.socket();s.bind(("127.0.0.1",0));print(s.getsockname()[1]);s.close()')"
PW="throwaway-$(date +%s)-a1b2c3"

cleanup() {
  # Only the resources this script created are removed.
  if [ -n "${COMPOSE_ISO:-}" ] && [ -f "$COMPOSE_ISO" ]; then
    docker compose -p "$PROJECT" -f "$COMPOSE_ISO" down -v --remove-orphans >/dev/null 2>&1 || true
  fi
  docker rm -f "$CONTAINER" >/dev/null 2>&1 || true
  docker network rm "$NETWORK" >/dev/null 2>&1 || true
  docker volume rm "$VOLUME" >/dev/null 2>&1 || true
  find "$TMPROOT" -mindepth 1 -delete 2>/dev/null || true
  rmdir "$TMPROOT" 2>/dev/null || true
}
trap cleanup EXIT INT TERM

printf '== isolated broker matrix ==\nproject=%s container=%s port=%s\n' "$PROJECT" "$CONTAINER" "$PORT"

# ---------------------------------------------------------------- provisioning
{
  for u in healthcheck feeder01 nodered observer testpub feedertest testcmd; do
    printf '%s\n%s\n' "$PW" "$PW"
  done
} > "$TMPROOT/users.in"
chmod 0600 "$TMPROOT/users.in"

deadline_run 30 "provision ca" -- "$PROV" --root "$PRIV" ca
assert_eq "provision ca exit 0" "0" "$LAST_RC"
deadline_run 30 "provision server-cert" -- "$PROV" --root "$PRIV" server-cert
assert_eq "provision server-cert exit 0" "0" "$LAST_RC"
deadline_run 60 "provision users" --stdin "$TMPROOT/users.in" -- "$PROV" --root "$PRIV" users
assert_eq "provision users exit 0" "0" "$LAST_RC"
assert_file "private passwd exists" "$PRIV/passwd"
assert_file "private health.opts exists" "$PRIV/health.opts"

# ---------------------------------------------------------------- compose file
COMPOSE_ISO="$TMPROOT/docker-compose.mqtt.yml"
sed -e "s#^name: .*#name: $PROJECT#" \
    -e "s#^    container_name: .*#    container_name: $CONTAINER#" \
    -e "s#^      - \"127.0.0.1:8883:8883\"#      - \"127.0.0.1:$PORT:8883\"#" \
    -e "s#\./config/mosquitto\.conf#$WS/mosquitto/config/mosquitto.conf#" \
    -e "s#\${MYPET_PRIVATE:-\./private}#$PRIV#g" \
    "$BASE_COMPOSE" > "$COMPOSE_ISO"
# The disposable marker: the matrix may only run its destructive cases here.
printf '    labels:\n      mypet.disposable: "true"\n' >> /dev/null
python3 - "$COMPOSE_ISO" <<'PY'
import sys
path = sys.argv[1]
text = open(path).read()
text = text.replace('    restart: unless-stopped\n',
                    '    restart: unless-stopped\n    labels:\n      mypet.disposable: "true"\n')
open(path, 'w').write(text)
PY
assert_contains "the isolated compose points at the disposable private root" "$PRIV" "$(cat "$COMPOSE_ISO")"
assert_contains "the isolated compose binds a separate loopback port" "127.0.0.1:$PORT:8883" "$(cat "$COMPOSE_ISO")"

deadline_run 30 "compose config renders" -- docker compose -p "$PROJECT" -f "$COMPOSE_ISO" config
assert_eq "compose config exit 0" "0" "$LAST_RC"
if [ "$LAST_RC" -ne 0 ]; then printf '%s\n' "$LAST_OUT" | tail -20; fi

deadline_run 180 "compose up (isolated broker)" -- docker compose -p "$PROJECT" -f "$COMPOSE_ISO" up -d
assert_eq "compose up exit 0" "0" "$LAST_RC"
if [ "$LAST_RC" -ne 0 ]; then printf '%s\n' "$LAST_OUT" | tail -20; fi

# wait for healthy (bounded)
HEALTHY=0
for i in $(seq 1 30); do
  ST="$(docker inspect -f '{{if .State.Health}}{{.State.Health.Status}}{{end}}' "$CONTAINER" 2>/dev/null)"
  [ "$ST" = "healthy" ] && { HEALTHY=1; break; }
  sleep 2
done
assert_eq "the isolated broker became healthy" "1" "$HEALTHY"

# ---------------------------------------------------------------- the matrix
{
  for u in observer testpub feeder01 nodered testcmd feedertest; do
    printf '%s\n' "$PW"
  done
} > "$TMPROOT/matrix.in"
chmod 0600 "$TMPROOT/matrix.in"

# RUN-SCOPED evidence directory. The assertions below read the matrix's own
# log, so it must belong to THIS run: a fixed path let a previous run's
# matrix.log satisfy them (stale evidence that could pass even when the matrix
# never ran). The stamp ties the log to this run's container name.
EVID="$HERE/logs/matrix-files-$SUFFIX"
mkdir -p "$EVID"
deadline_run 300 "broker acceptance matrix" --stdin "$TMPROOT/matrix.in" -- \
  "$MATRIX" --root "$PRIV" --host 127.0.0.1 --port "$PORT" \
  --container "$CONTAINER" --project "$PROJECT" --network "$NETWORK" --volume "$VOLUME" \
  --allow-destructive --i-know-this-restarts-the-broker --evidence-dir "$EVID"
MATRIX_RC="$LAST_RC"
printf '%s\n' "$LAST_OUT" | grep -E '^(PASS|FAIL|----)' || true
assert_eq "the acceptance matrix has no failing case" "0" "$MATRIX_RC"

# The negative control must have run (T13a) - otherwise the retained check is
# not proven to be able to fail.
assert_file  "this run's matrix log exists (fresh evidence, not a stale one)" "$EVID/matrix.log"
MATRIX_LOG="$(cat "$EVID/matrix.log" 2>/dev/null || true)"
# The log must name THIS run's container, otherwise it is another run's file.
assert_contains "the matrix log belongs to this run" "$CONTAINER" "$MATRIX_LOG"
assert_contains "the retained negative control ran" "T13a-negative-control" "$MATRIX_LOG"
assert_contains "the cross-device isolation case ran" "T6-feeder-isolation" "$MATRIX_LOG"
assert_contains "the matrix skipped no destructive case" "T13b-kill-no-lwt-recovery" "$MATRIX_LOG"

# ---------------------------------------------------------------- backup / restore
deadline_run 120 "backup the isolated volume" -- \
  "$BACKUP" backup --project "$PROJECT" --container "$CONTAINER" --root "$PRIV"
assert_eq "backup exit 0" "0" "$LAST_RC"
BACKUP_FILE="$(ls -t "$PRIV"/backups/mqtt-data-*.tgz 2>/dev/null | head -1)"
assert_file "the archive exists" "$BACKUP_FILE"

# publish a retained marker AFTER the backup, then restore -> the marker must be gone.
# The marker is published with the `testpub` account (the observer may only READ).
OPTS="$TMPROOT/obs.opts"
{ echo "-h 127.0.0.1"; echo "-p $PORT"; echo "--cafile $PRIV/certs/ca.crt"; echo "-V mqttv5";
  echo "-u observer"; printf -- '-P %s\n' "$PW"; } > "$OPTS"
PUB_OPTS="$TMPROOT/pub.opts"
{ echo "-h 127.0.0.1"; echo "-p $PORT"; echo "--cafile $PRIV/certs/ca.crt"; echo "-V mqttv5";
  echo "-u testpub"; printf -- '-P %s\n' "$PW"; } > "$PUB_OPTS"
chmod 0600 "$OPTS" "$PUB_OPTS"
mosquitto_pub -o "$PUB_OPTS" -V mqttv5 -t iotmypet27/debug/backupprobe -m "marker-$$" -q 1 -r >/dev/null 2>&1
sleep 1
mosquitto_sub -o "$OPTS" -V mqttv5 -v -t 'iotmypet27/#' -q 1 --retained-only -W 4 2>/dev/null | grep -c 'iotmypet27/debug/backupprobe' > "$TMPROOT/marker.count"
MARKER_BEFORE="$(cat "$TMPROOT/marker.count")"
assert_eq "the retained marker is visible before the restore" "1" "${MARKER_BEFORE:-0}"

deadline_run 240 "restore the isolated volume" -- \
  "$BACKUP" restore "$BACKUP_FILE" --project "$PROJECT" --container "$CONTAINER" --root "$PRIV"
assert_eq "restore exit 0 (the restore verifies itself)" "0" "$LAST_RC"
assert_contains "the restore reports that it verified itself" "RESTORE OK" "$LAST_OUT"

sleep 2
mosquitto_sub -o "$OPTS" -V mqttv5 -v -t 'iotmypet27/#' -q 1 --retained-only -W 4 2>/dev/null | grep -c 'iotmypet27/debug/backupprobe' > "$TMPROOT/marker.count2"
MARKER_AFTER="$(cat "$TMPROOT/marker.count2")"
assert_eq "the retained marker is gone after the restore" "0" "${MARKER_AFTER:-0}"

harness_summary
