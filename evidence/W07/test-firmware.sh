#!/bin/bash
# Build + run the host-side firmware regression (21->22/10/2026 night).
#
# Compiles the REAL firmware sources (feed_controller.h / cmd_parser.h /
# mqtt_outbox.h) with ArduinoJson from the pinned .pio/libdeps and runs the
# stub-driven scenario suite. Also checks the source-level invariants that the
# host test cannot see (no blocking publish inside the MQTT callback, no
# setInsecure, retained handling, pinned versions).
#
# Budget: build <= 180 s, run <= 30 s (both with an external wall-clock limit
# and process-group cleanup through evidence/W07/lib/harness.sh).
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
WS="$(cd "$HERE/../.." && pwd)"
. "$HERE/lib/harness.sh"
HARNESS_LOG="${HARNESS_LOG:-$HERE/logs/test-firmware.log}"
mkdir -p "$(dirname "$HARNESS_LOG")"

FW="$WS/firmware/pet_feeder_esp32"
SRC="$FW/src"
ARDUINOJSON="$FW/.pio/libdeps/esp32dev/ArduinoJson/src"
BIN="$(mktemp "${TMPDIR:-/tmp}/mypet-fwtest-XXXXXX")"
cleanup() { [ -e "$BIN" ] && rm -f "$BIN"; }
trap cleanup EXIT INT TERM

printf '== firmware host regression ==\n'

if [ ! -d "$ARDUINOJSON" ]; then
  printf 'FAIL  ArduinoJson sources not found at %s\n' "$ARDUINOJSON"
  exit 1
fi

CXX="${CXX:-clang++}"
if ! command -v "$CXX" >/dev/null 2>&1; then CXX=g++; fi

deadline_run 180 "build firmware host regression" -- \
  "$CXX" -std=c++17 -O1 -Wall -Wextra -Wno-unused-parameter \
  -I "$SRC" -I "$ARDUINOJSON" "$HERE/test-firmware.cpp" -o "$BIN"
assert_eq "build exit 0" "0" "$LAST_RC"
if [ "$LAST_RC" -ne 0 ]; then
  printf '%s\n' "$LAST_OUT" | tail -30
  harness_summary
  exit 1
fi

deadline_run 30 "run firmware host regression" -- "$BIN"
RUN_OUT="$LAST_OUT"
printf '%s\n' "$RUN_OUT" | grep -E '^(PASS|FAIL|----)' || true
assert_eq "firmware regression exit 0" "0" "$LAST_RC"

# ---- source-level invariants ------------------------------------------------
MAIN="$SRC/main.cpp"
MAIN_SRC="$(cat "$MAIN")"

# F-05: the MQTT callback must not touch the transport (no beginMessage/endMessage).
CB="$(awk '/^void onMqttMessage/,/^}/' "$MAIN")"
assert_not_contains "F05 callback does not call endMessage" "endMessage" "$CB"
assert_not_contains "F05 callback does not call beginMessage" "beginMessage" "$CB"
assert_not_contains "F05 callback does not call poll" "poll(" "$CB"
assert_contains "F05 the firmware uses the outbox" "outbox.enqueue" "$MAIN_SRC"

# F-16: retained flag must be compared with == 1.
assert_contains "F16 retained flag compared with == 1" "messageRetain() == 1" "$MAIN_SRC"
assert_not_contains "F16 no bool cast of messageRetain" "bool retained = mqttClient.messageRetain();" "$MAIN_SRC"

# C-B03: a retained command delivery must be dropped before actuation.
assert_contains "C-B03 retained delivery is ignored" "retained delivery ignored" "$MAIN_SRC"

# TLS: never setInsecure (the call form, not the comment).
if grep -rn "setInsecure(" "$SRC" | grep -v "^Binary"; then
  _fail "TLS: setInsecure must never be used"
else
  _pass "TLS: no setInsecure call anywhere in the firmware"
fi
assert_contains "TLS: the private CA is set" "setCACert(MQTT_CA_CERT)" "$MAIN_SRC"

# C-B05/F-17: poll() must be skipped while FEEDING.
assert_contains "C-B05 poll is skipped while FEEDING" "state() != mypet::DeviceState::FEEDING" "$MAIN_SRC"

# F-18: the platform and the libraries must be pinned.
PIO_INI="$(cat "$FW/platformio.ini")"
assert_contains "F18 platform is pinned" "platform = espressif32@" "$PIO_INI"
assert_contains "F18 ArduinoJson is pinned" "ArduinoJson@7.4.3" "$PIO_INI"
assert_contains "F18 ArduinoMqttClient is pinned" "ArduinoMqttClient@0.1.8" "$PIO_INI"
assert_contains "F18 ESP32Servo is pinned" "ESP32Servo@" "$PIO_INI"

# The Wokwi slice must carry the same firmware source.
if cmp -s "$SRC/main.cpp" "$WS/simulation/wokwi_v2/sketch.ino"; then
  _pass "the Wokwi slice carries the same firmware source"
else
  _fail "the Wokwi slice is out of sync with the firmware source"
fi

# P2-1 (banner/doc drift guard): the banner string is taken from the firmware
# SOURCE, so the firmware and the two READMEs cannot drift apart again (the
# Week-2 banner stayed documented while the firmware had already moved to V2).
BANNER_EXPECTED="IoT Pet Feeder - V2 Networked Prototype"
BANNER_SRC="$(sed -n 's/.*Serial\.println("\(IoT Pet Feeder[^"]*\)").*/\1/p' "$MAIN" | head -1)"
assert_eq "banner extracted from the firmware source" "$BANNER_EXPECTED" "$BANNER_SRC"
assert_contains "the firmware source prints the V2 banner" "$BANNER_SRC" "$MAIN_SRC"
harness_note "firmware banner: ${BANNER_SRC:-<none found>}"

FW_README="$(cat "$FW/README.md")"
WOKWI_V2_README="$(cat "$WS/simulation/wokwi_v2/README.md")"
assert_contains "the firmware README documents the current banner" "$BANNER_SRC" "$FW_README"
assert_not_contains "the firmware README does not document the stale Week-2 banner" \
  "IoT Pet Feeder - Week 2 Device Prototype" "$FW_README"
assert_contains "the Wokwi V2 README documents the current banner" "$BANNER_SRC" "$WOKWI_V2_README"
assert_not_contains "the Wokwi V2 README does not document the stale Week-2 banner" \
  "IoT Pet Feeder - Week 2 Device Prototype" "$WOKWI_V2_README"

harness_summary
