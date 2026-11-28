#!/bin/sh
set -eu
HERE=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
ROOT=$(CDPATH= cd -- "$HERE/../../.." && pwd)
OUT="${1:-$ROOT/work/wokwi-e2e-20261026/evidence/firmware-wifi-retry-host-test.json}"
CXX="${CXX:-clang++}"
TMP=$(mktemp -d "${TMPDIR:-/tmp}/mypet-wifi-retry.XXXXXX")
trap 'rm -r "$TMP" 2>/dev/null || true' EXIT INT TERM
"$CXX" -std=c++17 -Wall -Wextra -Werror "$HERE/wifi-retry-test.cpp" -o "$TMP/wifi-retry-test"
mkdir -p "$(dirname -- "$OUT")"
"$TMP/wifi-retry-test" | tee "$OUT"

MAIN="$ROOT/firmware/pet_feeder_esp32/src/main.cpp"
SKETCH="$ROOT/simulation/wokwi_v2/sketch.ino"
WEEK2="$ROOT/simulation/wokwi_week2/sketch.ino"
if grep -q 'lastNetRetryMs' "$MAIN" "$SKETCH"; then
  echo 'STATIC_FAIL: old shared lastNetRetryMs remains' >&2
  exit 1
fi
if ! grep -q 'wifiRetry.shouldAttempt' "$MAIN" || ! grep -q 'wifiRetry.shouldAttempt' "$SKETCH"; then
  echo 'STATIC_FAIL: WiFi gate missing' >&2
  exit 1
fi
if ! grep -q 'mqttRetry.shouldAttempt' "$MAIN" || ! grep -q 'mqttRetry.shouldAttempt' "$SKETCH"; then
  echo 'STATIC_FAIL: MQTT gate missing' >&2
  exit 1
fi
if ! cmp -s "$MAIN" "$SKETCH"; then
  echo 'STATIC_FAIL: main.cpp and wokwi_v2 sketch.ino differ' >&2
  exit 1
fi
if [ "$(shasum -a 256 "$WEEK2" | cut -d' ' -f1)" != '4042376d2a2029ce7d926245dd54c184419441bd2ad46b3f50b35b518d5daf93' ]; then
  echo 'STATIC_FAIL: Week-2 snapshot changed' >&2
  exit 1
fi
printf '{"static_checks":"PASS","main_matches_v2_sketch":true,"week2_unchanged":true}\n' | tee -a "$OUT"
