#!/bin/sh
# Run one private production-topic Wokwi build. The token is sourced from the
# private env file; it is never printed or passed in argv.
set -eu
PROJECT="${1:?usage: run-wokwi-prod.sh <private-build-dir> [timeout-ms]}"
TIMEOUT_MS="${2:-420000}"
CLI="${WOKWI_CLI:-$HOME/.wokwi/bin/wokwi-cli-0.29.1}"
[ -d "$PROJECT" ] || { echo "project missing: $PROJECT" >&2; exit 2; }
[ -f "$PROJECT/wokwi.toml" ] || { echo "wokwi.toml missing" >&2; exit 2; }
[ -x "$CLI" ] || { echo "Wokwi CLI missing/executable" >&2; exit 2; }
if [ -z "${WOKWI_CLI_TOKEN:-}" ]; then
  [ -f "$HOME/.config/iot-mypet/wokwi.env" ] || { echo "private Wokwi env missing" >&2; exit 2; }
  . "$HOME/.config/iot-mypet/wokwi.env"
fi
[ -n "${WOKWI_CLI_TOKEN:-}" ] || { echo "WOKWI_CLI_TOKEN missing" >&2; exit 2; }
mkdir -p "$PROJECT/evidence"
exec "$CLI" "$PROJECT" --timeout "$TIMEOUT_MS" --serial-log-file "$PROJECT/evidence/serial.log"
