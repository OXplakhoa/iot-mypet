#!/bin/bash
# L-4 build verification (22/10/2026).
#
# Proves the repaired build chain end to end on a DISPOSABLE private root:
#   provision ca -> provision fw-header -> pio run (cached build) -> remove header
#   -> pio run MUST fail with a clear message.
# No real credential is involved: the CA used here is a throwaway CA created in a
# temporary directory and destroyed afterwards. The firmware binary is NOT kept.
#
# Budget: cached build <= 180 s, every child with an external wall-clock limit and
# process-group cleanup (evidence/W07/lib/harness.sh).
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
WS="$(cd "$HERE/../.." && pwd)"
. "$HERE/lib/harness.sh"
HARNESS_LOG="${HARNESS_LOG:-$HERE/logs/test-build.log}"
mkdir -p "$(dirname "$HARNESS_LOG")"

PROV="$WS/mosquitto/scripts/provision.sh"
FW="$WS/firmware/pet_feeder_esp32"
HEADER="$FW/src/ca_cert.h"
TMPROOT="$(mktemp -d "${TMPDIR:-/tmp}/mypet-build-XXXXXX")"
chmod 0700 "$TMPROOT"
PRIV="$TMPROOT/private"
BACKUP_HEADER="$TMPROOT/ca_cert.h.backup"
HAD_HEADER=0
[ -f "$HEADER" ] && { cp -p "$HEADER" "$BACKUP_HEADER"; HAD_HEADER=1; }

cleanup() {
  # Restore whatever header state existed before this test, then clean up.
  if [ "$HAD_HEADER" -eq 1 ]; then
    cp -p "$BACKUP_HEADER" "$HEADER"
  else
    rm -f "$HEADER"
  fi
  find "$TMPROOT" -mindepth 1 -delete 2>/dev/null || true
  rmdir "$TMPROOT" 2>/dev/null || true
}
trap cleanup EXIT INT TERM

printf '== L-4 build verification ==\n'

deadline_run 30 "provision a throwaway CA" -- "$PROV" --root "$PRIV" ca
assert_eq "provision ca exit 0" "0" "$LAST_RC"

deadline_run 30 "provision fw-header into a temp dir" -- \
  "$PROV" --root "$PRIV" fw-header "$TMPROOT/ca_cert.h"
assert_eq "fw-header exit 0" "0" "$LAST_RC"
assert_file "the generated header exists" "$TMPROOT/ca_cert.h"

# ---- build WITHOUT the header: must fail with a clear message --------------
rm -f "$HEADER"
deadline_run 180 "pio run without ca_cert.h (expected failure)" -- \
  python3 -m platformio run -d "$FW" -e esp32dev
MISSING_RC="$LAST_RC"
MISSING_OUT="$LAST_OUT"
assert_eq "a build without the CA header fails" "yes" "$([ "$MISSING_RC" -ne 0 ] && echo yes || echo no)"
assert_contains "the failure names the missing header" "ca_cert.h" "$MISSING_OUT"

# ---- build WITH the generated header: must succeed ------------------------
cp "$TMPROOT/ca_cert.h" "$HEADER"
deadline_run 180 "pio run with the generated CA header (cached build)" -- \
  python3 -m platformio run -d "$FW" -e esp32dev
BUILD_RC="$LAST_RC"
BUILD_OUT="$LAST_OUT"
assert_eq "the cached build succeeds" "0" "$BUILD_RC"
if [ "$BUILD_RC" -eq 0 ]; then
  printf '%s\n' "$BUILD_OUT" | grep -E "RAM:|Flash:|SUCCESS" | tail -3
  assert_contains "the build reports SUCCESS" "SUCCESS" "$BUILD_OUT"
fi
assert_file "firmware.bin was produced" "$FW/.pio/build/esp32dev/firmware.bin"

# ---- version pinning actually resolved those versions ---------------------
PIO_LIST="$(python3 -m platformio pkg list -d "$FW" -e esp32dev 2>/dev/null)"
case "$PIO_LIST" in
  *"ArduinoJson"*) _pass "the resolved dependency list names ArduinoJson";;
  *) _fail "the dependency list is empty";;
esac
for v in "7.4.3" "0.1.8" "3.2.1"; do
  case "$PIO_LIST" in
    *"$v"*) _pass "resolved version $v present";;
    *) _fail "resolved version $v missing from the dependency list";;
  esac
done

# ---- the header must never be part of the repository/snapshot ------------
if [ -f "$WS/.gitignore" ] && grep -q "ca_cert.h" "$WS/.gitignore"; then
  _pass "ca_cert.h is gitignored"
else
  _fail "ca_cert.h is not gitignored"
fi
if grep -q "ca_cert.h" "$FW/.gitignore" 2>/dev/null; then
  _pass "ca_cert.h is also ignored at the firmware level"
else
  _fail "the firmware .gitignore does not exclude ca_cert.h"
fi

harness_summary
