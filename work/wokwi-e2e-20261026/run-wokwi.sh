#!/bin/sh
# Control-side Wokwi invocation helper. It never reads or prints the token:
# WOKWI_CLI_TOKEN must already be exported from ~/.config/iot-mypet/wokwi.env.
set -eu

PROJECT="${1:?usage: run-wokwi.sh <private-project-dir> [timeout-ms]}"
TIMEOUT_MS="${2:-300000}"
CLI="${WOKWI_CLI:-$HOME/.wokwi/bin/wokwi-cli-0.29.1}"

[ -d "$PROJECT" ] || { echo "project dir missing: $PROJECT" >&2; exit 2; }
[ -f "$PROJECT/wokwi.toml" ] || { echo "wokwi.toml missing: $PROJECT" >&2; exit 2; }
[ -x "$CLI" ] || { echo "wokwi CLI missing/executable: $CLI" >&2; exit 2; }
if [ -z "${WOKWI_CLI_TOKEN:-}" ]; then
  echo "WOKWI_CLI_TOKEN is not exported; source ~/.config/iot-mypet/wokwi.env locally" >&2
  exit 2
fi

mkdir -p "$PROJECT/evidence"
exec "$CLI" "$PROJECT" \
  --timeout "$TIMEOUT_MS" \
  --serial-log-file "$PROJECT/evidence/serial.log"
