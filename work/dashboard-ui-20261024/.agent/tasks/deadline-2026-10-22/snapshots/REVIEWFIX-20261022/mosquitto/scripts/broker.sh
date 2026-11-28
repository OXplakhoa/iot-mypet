#!/bin/bash
# MyPet broker control — ONE canonical entry point (F-20).
#
# Every path is resolved to an absolute path before Docker Compose is invoked,
# so the historical failure mode (a relative MYPET_PRIVATE without a leading
# "./" being interpreted as a NAMED volume) cannot happen from this script.
#
#   ./scripts/broker.sh up            # create/start the broker
#   ./scripts/broker.sh down          # stop and REMOVE the container (volume kept)
#   ./scripts/broker.sh down -v       # stop, remove container AND the data volume
#   ./scripts/broker.sh stop|start|restart
#   ./scripts/broker.sh logs          # follow broker logs
#   ./scripts/broker.sh status        # container + health + volume
#   ./scripts/broker.sh config        # rendered compose config (no secrets)
#
# Environment:
#   MYPET_PRIVATE  absolute path to the private material dir
#                  (default: <mosquitto>/private). Always exported absolute.
#   MYPET_PROJECT  compose project name (default: mypet-mqtt)
#   MYPET_CONTAINER container name  (default: mypet-mqtt)
set -u
BASE="$(cd "$(dirname "$0")/.." && pwd)"
COMPOSE="$BASE/docker-compose.mqtt.yml"

PRIV="${MYPET_PRIVATE:-$BASE/private}"
case "$PRIV" in /*) : ;; *) PRIV="$BASE/$PRIV" ;; esac
export MYPET_PRIVATE="$PRIV"

PROJECT="${MYPET_PROJECT:-mypet-mqtt}"
CONTAINER="${MYPET_CONTAINER:-mypet-mqtt}"
export MYPET_PROJECT="$PROJECT" COMPOSE_PROJECT_NAME="$PROJECT"

die() { echo "ERROR: $*" >&2; exit 1; }

compose() {
  command -v docker >/dev/null 2>&1 || die "docker CLI not found"
  docker compose -f "$COMPOSE" "$@"
}

case "${1:-help}" in
  up)      compose up -d ;;
  stop)    compose stop mqtt ;;
  start)   compose start mqtt ;;
  restart) compose restart mqtt ;;
  down)    shift; compose down "$@" ;;
  logs)    compose logs -f mqtt ;;
  config)  compose config ;;
  status)
    docker inspect -f 'container={{.Name}} state={{.State.Status}} health={{if .State.Health}}{{.State.Health.Status}}{{else}}none{{end}}' "$CONTAINER" 2>/dev/null \
      || echo "container $CONTAINER not found (run './scripts/broker.sh up')"
    echo "private root: $PRIV"
    [ -f "$PRIV/passwd" ] && echo "passwd: present" || echo "passwd: MISSING (run provision.sh)"
    [ -f "$PRIV/certs/ca.crt" ] && echo "ca: present" || echo "ca: MISSING (run provision.sh)"
    ;;
  *) sed -n '2,20p' "$0"; exit 0;;
esac
