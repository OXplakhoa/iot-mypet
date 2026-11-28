#!/bin/bash
# build-snapshot-reviewfix.sh — build the immutable REVIEWFIX-20261022 snapshot.
#
# The snapshot is a FLAT tree of copied files plus SHA256SUMS. Every entry has a
# documented source path in PATH_MAPPING.md, so a reviewer can prove each
# snapshot file is byte-identical to the workspace file it claims to be.
#
# Rules:
#   * never writes into an existing snapshot directory (immutability);
#   * copies only files; no private material is ever included (private/ is
#     git-ignored and excluded by construction);
#   * the manifest is generated from the copied files, so it cannot disagree
#     with the tree.
set -eu
HERE="$(cd "$(dirname "$0")" && pwd)"
WS="$(cd "$HERE/../../.." && pwd)"
SNAP="$HERE/snapshots/REVIEWFIX-20261022"

if [ -e "$SNAP" ]; then
  echo "ERROR: $SNAP already exists - snapshots are immutable, refusing to overwrite" >&2
  exit 2
fi
mkdir -p "$SNAP"

# snapshot-relative path <TAB> workspace-relative source path
MAP="$(cat <<'EOF'
docs/BOM_CHI_TIET.md	docs/BOM_CHI_TIET.md
docs/BOM_MOUNTING_CHECKLIST.md	docs/BOM_MOUNTING_CHECKLIST.md
docs/FINDING_CLOSURE.md	FINDING_CLOSURE.md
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
mosquitto/config/acl	mosquitto/config/acl
mosquitto/config/mosquitto.conf	mosquitto/config/mosquitto.conf
mosquitto/config/san.cnf	mosquitto/config/san.cnf
mosquitto/dashboard/README.md	mosquitto/dashboard/README.md
mosquitto/dashboard/htpasswd.example	mosquitto/dashboard/htpasswd.example
mosquitto/dashboard/nginx.conf	mosquitto/dashboard/nginx.conf
mosquitto/docker-compose.dashboard.yml	mosquitto/docker-compose.dashboard.yml
mosquitto/docker-compose.mqtt.yml	mosquitto/docker-compose.mqtt.yml
mosquitto/RUNBOOK.md	mosquitto/RUNBOOK.md
mosquitto/scripts/backup.sh	mosquitto/scripts/backup.sh
mosquitto/scripts/broker.sh	mosquitto/scripts/broker.sh
mosquitto/scripts/dashboard-up.sh	mosquitto/scripts/dashboard-up.sh
mosquitto/scripts/mqtt-lib.sh	mosquitto/scripts/mqtt-lib.sh
mosquitto/scripts/mqtt-test.sh	mosquitto/scripts/mqtt-test.sh
mosquitto/scripts/provision.sh	mosquitto/scripts/provision.sh
mosquitto/scripts/tunnel.sh	mosquitto/scripts/tunnel.sh
nodered/mypet-flow.json	nodered/mypet-flow.json
simulation/cmd_parser.h	simulation/wokwi_v2/cmd_parser.h
simulation/diagram.json	simulation/wokwi_v2/diagram.json
simulation/feed_controller.h	simulation/wokwi_v2/feed_controller.h
simulation/libraries.txt	simulation/wokwi_v2/libraries.txt
simulation/mqtt_outbox.h	simulation/wokwi_v2/mqtt_outbox.h
simulation/README.md	simulation/wokwi_v2/README.md
simulation/sketch.ino	simulation/wokwi_v2/sketch.ino
tests/function-tests.js	evidence/W07/function-tests.js
tests/lib/dash-dom.js	evidence/W07/lib/dash-dom.js
tests/lib/harness.sh	evidence/W07/lib/harness.sh
tests/test-broker-matrix.sh	evidence/W07/test-broker-matrix.sh
tests/test-build.sh	evidence/W07/test-build.sh
tests/test-dashboard-security.sh	evidence/W07/test-dashboard-security.sh
tests/test-firmware.cpp	evidence/W07/test-firmware.cpp
tests/test-firmware.sh	evidence/W07/test-firmware.sh
tests/test-mqtt-guard.sh	evidence/W07/test-mqtt-guard.sh
tests/test-provision.sh	evidence/W07/test-provision.sh
tests/test-staging.sh	evidence/W07/test-staging.sh
report/FINDING_CLOSURE.md	FINDING_CLOSURE.md
report/IMPLEMENT_REVIEW_FIX_20261022.md	IMPLEMENT_REVIEW_FIX_20261022.md
report/OVERNIGHT_RESULT.md	OVERNIGHT_RESULT.md
EOF
)"

# ---- copy ------------------------------------------------------------------
printf '%s\n' "$MAP" | while IFS='	' read -r rel src; do
  [ -n "$rel" ] || continue
  [ -f "$WS/$src" ] || { echo "ERROR: source missing: $src" >&2; exit 1; }
  mkdir -p "$SNAP/$(dirname "$rel")"
  cp "$WS/$src" "$SNAP/$rel"
done

# ---- path mapping document -------------------------------------------------
{
  echo "# PATH MAPPING — snapshot REVIEWFIX-20261022"
  echo
  echo "Every snapshot file is a byte-for-byte copy of the workspace file in column 2."
  echo "Verify any pair with:  cmp \"$SNAP/<snapshot path>\" \"<workspace path>\""
  echo
  echo "| # | snapshot path | workspace source |"
  echo "|---|---|---|"
  n=0
  printf '%s\n' "$MAP" | while IFS='	' read -r rel src; do
    [ -n "$rel" ] || continue
    n=$((n+1))
    printf '| %d | `%s` | `%s` |\n' "$n" "$rel" "$src"
  done
  echo
  echo "Excluded on purpose: \`mosquitto/private/\` (CA key, passwd, health.opts — never leaves the"
  echo "machine), generated \`ca_cert.h\`, \`firmware/pet_feeder_esp32/.pio/\` build output, and the"
  echo "Week-2 snapshot \`simulation/wokwi_week2/\` (frozen reference, unchanged by this pass)."
} > "$SNAP/PATH_MAPPING.md"

# ---- manifest (generated from the tree, sorted, snapshot-relative) ---------
( cd "$SNAP" && find . -type f ! -name SHA256SUMS | sed 's|^\./||' | sort | while read -r f; do
    printf '%s  ./%s\n' "$(shasum -a 256 "$f" | awk '{print $1}')" "$f"
  done ) > "$SNAP/SHA256SUMS"

echo "snapshot: $SNAP"
echo "entries : $(grep -c . "$SNAP/SHA256SUMS")"
echo "manifest: $(shasum -a 256 "$SNAP/SHA256SUMS" | awk '{print $1}')"
