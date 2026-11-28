#!/bin/bash
# build-candidate-reviewfix.sh — assemble the REVIEWFIX-20261022 candidate package.
#
# A reviewer must be able to (a) read every changed source, (b) re-run every
# suite, and (c) see BOTH the historical failing logs and the fresh green ones.
# Nothing secret is copied: mosquitto/private/, generated ca_cert.h and .pio/
# build output are excluded by construction (they are not in the map).
set -eu
HERE="$(cd "$(dirname "$0")" && pwd)"
WS="$(cd "$HERE/../../.." && pwd)"
PKG="$WS/outputs/mypet-reviewfix-20261022-candidate"

if [ -e "$PKG" ]; then
  echo "ERROR: $PKG already exists - refusing to overwrite a shipped package" >&2
  exit 2
fi
mkdir -p "$PKG"

MAP="$(cat <<'EOF'
broker/RUNBOOK.md	mosquitto/RUNBOOK.md
broker/config/acl	mosquitto/config/acl
broker/config/mosquitto.conf	mosquitto/config/mosquitto.conf
broker/config/san.cnf	mosquitto/config/san.cnf
broker/dashboard/README.md	mosquitto/dashboard/README.md
broker/dashboard/htpasswd.example	mosquitto/dashboard/htpasswd.example
broker/dashboard/nginx.conf	mosquitto/dashboard/nginx.conf
broker/docker-compose.dashboard.yml	mosquitto/docker-compose.dashboard.yml
broker/docker-compose.mqtt.yml	mosquitto/docker-compose.mqtt.yml
broker/scripts/backup.sh	mosquitto/scripts/backup.sh
broker/scripts/broker.sh	mosquitto/scripts/broker.sh
broker/scripts/dashboard-up.sh	mosquitto/scripts/dashboard-up.sh
broker/scripts/mqtt-lib.sh	mosquitto/scripts/mqtt-lib.sh
broker/scripts/mqtt-test.sh	mosquitto/scripts/mqtt-test.sh
broker/scripts/provision.sh	mosquitto/scripts/provision.sh
broker/scripts/tunnel.sh	mosquitto/scripts/tunnel.sh
docs/BOM_CHI_TIET.md	docs/BOM_CHI_TIET.md
docs/BOM_MOUNTING_CHECKLIST.md	docs/BOM_MOUNTING_CHECKLIST.md
docs/RUNTIME_TZ_CONTRACT.md	docs/RUNTIME_TZ_CONTRACT.md
docs/THIET_KE_3_PHAN.md	docs/THIET_KE_3_PHAN.md
docs/TUNNEL_FEASIBILITY.md	docs/TUNNEL_FEASIBILITY.md
firmware/ca_cert.h.example	firmware/pet_feeder_esp32/src/ca_cert.h.example
firmware/cmd_parser.h	firmware/pet_feeder_esp32/src/cmd_parser.h
firmware/diagram.json	firmware/pet_feeder_esp32/diagram.json
firmware/feed_controller.h	firmware/pet_feeder_esp32/src/feed_controller.h
firmware/main.cpp	firmware/pet_feeder_esp32/src/main.cpp
firmware/mqtt_outbox.h	firmware/pet_feeder_esp32/src/mqtt_outbox.h
firmware/platformio.ini	firmware/pet_feeder_esp32/platformio.ini
firmware/README.md	firmware/pet_feeder_esp32/README.md
firmware/wokwi.toml	firmware/pet_feeder_esp32/wokwi.toml
node_red/mypet-flow.json	nodered/mypet-flow.json
simulation/cmd_parser.h	simulation/wokwi_v2/cmd_parser.h
simulation/diagram.json	simulation/wokwi_v2/diagram.json
simulation/feed_controller.h	simulation/wokwi_v2/feed_controller.h
simulation/libraries.txt	simulation/wokwi_v2/libraries.txt
simulation/mqtt_outbox.h	simulation/wokwi_v2/mqtt_outbox.h
simulation/README.md	simulation/wokwi_v2/README.md
simulation/sketch.ino	simulation/wokwi_v2/sketch.ino
tools/function-tests.js	evidence/W07/function-tests.js
tools/lib/dash-dom.js	evidence/W07/lib/dash-dom.js
tools/lib/harness.sh	evidence/W07/lib/harness.sh
tools/test-broker-matrix.sh	evidence/W07/test-broker-matrix.sh
tools/test-build.sh	evidence/W07/test-build.sh
tools/test-dashboard-security.sh	evidence/W07/test-dashboard-security.sh
tools/test-firmware.cpp	evidence/W07/test-firmware.cpp
tools/test-firmware.sh	evidence/W07/test-firmware.sh
tools/test-mqtt-guard.sh	evidence/W07/test-mqtt-guard.sh
tools/test-provision.sh	evidence/W07/test-provision.sh
tools/test-staging.sh	evidence/W07/test-staging.sh
report/FINDING_CLOSURE.md	FINDING_CLOSURE.md
report/IMPLEMENT_REVIEW_FIX_20261022.md	IMPLEMENT_REVIEW_FIX_20261022.md
report/OVERNIGHT_RESULT.md	OVERNIGHT_RESULT.md
evidence/logs/flow-tests.log	evidence/W07/logs/flow-tests.log
evidence/logs/test-provision-run.log	evidence/W07/logs/test-provision-run.log
evidence/logs/test-firmware-run.log	evidence/W07/logs/test-firmware-run.log
evidence/logs/build-run.log	evidence/W07/logs/build-run.log
evidence/logs/test-mqtt-guard-run.log	evidence/W07/logs/test-mqtt-guard-run.log
evidence/logs/test-dashboard-security-run.log	evidence/W07/logs/test-dashboard-security-run.log
evidence/logs/matrix-run-REVIEWFIX-20261022.log	evidence/W07/logs/matrix-run-REVIEWFIX-20261022.log
evidence/logs/staging-run-REVIEWFIX-20261022.log	evidence/W07/logs/staging-run-REVIEWFIX-20261022.log
evidence/logs/historical-FAILED/staging-run.log	evidence/W07/logs/staging-run.log
evidence/logs/historical-FAILED/staging-run-FAILED1-20261022.log	evidence/W07/logs/staging-run-FAILED1-20261022.log
evidence/logs/historical-FAILED/staging-run-FAILED-20261022.log	evidence/W07/logs/staging-run-FAILED-20261022.log
evidence/logs/historical-FAILED/matrix-run-FAILED-20261022.log	evidence/W07/logs/matrix-run-FAILED-20261022.log
evidence/logs/historical-FAILED/test-dashboard-security-FAILED-20261022.log	evidence/W07/logs/test-dashboard-security-FAILED-20261022.log
evidence/logs/historical-FAILED/test-dashboard-security-FAILED2-20261022.log	evidence/W07/logs/test-dashboard-security-FAILED2-20261022.log
evidence/logs/historical-FAILED/staging-evidence-20261022.log	evidence/W07/logs/staging-evidence-20261022.log
evidence/shots/staging-dashboard-desktop.png	evidence/W07/shots/staging-dashboard-desktop.png
evidence/shots/staging-dashboard-phone-390x844.png	evidence/W07/shots/staging-dashboard-phone-390x844.png
EOF
)"

printf '%s\n' "$MAP" | while IFS='	' read -r rel src; do
  [ -n "$rel" ] || continue
  [ -f "$WS/$src" ] || { echo "ERROR: source missing: $src" >&2; exit 1; }
  mkdir -p "$PKG/$(dirname "$rel")"
  cp "$WS/$src" "$PKG/$rel"
done

# snapshot identity + manifest for the package itself
cp "$WS/.agent/tasks/deadline-2026-10-22/snapshots/REVIEWFIX-20261022/SHA256SUMS" "$PKG/SNAPSHOT_SHA256SUMS.txt"
cp "$WS/.agent/tasks/deadline-2026-10-22/snapshots/REVIEWFIX-20261022/PATH_MAPPING.md" "$PKG/SNAPSHOT_PATH_MAPPING.md"

{
  echo "# PACKAGE MAPPING — outputs/mypet-reviewfix-20261022-candidate"
  echo
  echo "Each package file is a byte-for-byte copy of the workspace file in column 2."
  echo
  echo "| # | package path | workspace source |"
  echo "|---|---|---|"
  printf '%s\n' "$MAP" | while IFS='	' read -r rel src; do
    [ -n "$rel" ] || continue
    printf '| %s | `%s` | `%s` |\n' "$(printf '%s' "$rel" | cksum | awk '{print $1}')" "$rel" "$src"
  done
} > "$PKG/PACKAGE_MAPPING.md"

echo "package: $PKG"
echo "files  : $(find "$PKG" -type f | wc -l | tr -d ' ')"
