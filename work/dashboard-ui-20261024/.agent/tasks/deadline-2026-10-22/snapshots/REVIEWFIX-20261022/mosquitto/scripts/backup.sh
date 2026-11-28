#!/bin/bash
# MyPet broker volume backup/restore (data only; secrets live in private/, not here).
#
#   ./scripts/backup.sh backup  [--project NAME] [--container NAME] [--root DIR]
#   ./scripts/backup.sh restore <tgz> [--project NAME] [--container NAME] [--root DIR]
#
# The volume name is RESOLVED from the compose project (never hardcoded), the
# staging directory is cleaned explicitly (dotfiles included), and a restore
# VERIFIES itself: the broker must come back healthy and accept authenticated
# traffic again, otherwise the command fails (F-19). Only the Docker volume is
# ever touched; no destructive host path is used.
set -u
BASE="$(cd "$(dirname "$0")/.." && pwd)"
COMPOSE="$BASE/docker-compose.mqtt.yml"
PROJECT="${MYPET_PROJECT:-mypet-mqtt}"
CONTAINER="${MYPET_CONTAINER:-mypet-mqtt}"
ROOT="${MYPET_PRIVATE:-$BASE/private}"
ACTION="${1:-}"
if [ $# -gt 0 ]; then shift; fi
ARCHIVE=""
if [ "$ACTION" = "restore" ]; then
  ARCHIVE="${1:-}"
  if [ $# -gt 0 ]; then shift; fi
fi
while [ $# -gt 0 ]; do
  case "$1" in
    --project) PROJECT="$2"; shift 2;;
    --container) CONTAINER="$2"; shift 2;;
    --root) ROOT="$2"; shift 2;;
    *) echo "unknown arg: $1" >&2; exit 2;;
  esac
done
case "$ROOT" in /*) : ;; *) ROOT="$BASE/$ROOT" ;; esac
STAGE="$ROOT/.stage"

die() { echo "ERROR: $*" >&2; exit 1; }

stage_clean() {  # explicit cleanup, dotfiles included; fails loudly if something remains
  find "$STAGE" -mindepth 1 -delete 2>/dev/null || true
  rmdir "$STAGE" 2>/dev/null || die "stage not empty after cleanup: $STAGE"
}

resolve_volume() {
  local vol
  vol="$(docker volume ls -q --filter "label=com.docker.compose.project=$PROJECT" \
        --filter "label=com.docker.compose.volume=mqtt_data" 2>/dev/null | head -1)"
  [ -n "$vol" ] || vol="${PROJECT}_mqtt_data"
  echo "$vol"
}

broker_image() {
  grep -E '^[[:space:]]*image:' "$COMPOSE" | head -1 | sed -e 's/.*image:[[:space:]]*//' -e 's/["'"'"']//g'
}

VOL="$(resolve_volume)"
IMAGE="$(broker_image)"
[ -n "$IMAGE" ] || die "cannot read the broker image from $COMPOSE"

cmd_backup() {
  docker inspect "$CONTAINER" >/dev/null 2>&1 || die "container $CONTAINER not found"
  mkdir -p "$ROOT/backups" "$STAGE"; chmod 0700 "$ROOT/backups" "$STAGE"
  TS="$(date +%Y%m%d-%H%M%S)"
  OUT="$ROOT/backups/mqtt-data-$TS.tgz"
  docker cp "$CONTAINER:/mosquitto/data/." "$STAGE/" >/dev/null || die "docker cp failed"
  tar -czf "$OUT" -C "$STAGE" . || die "tar failed"
  stage_clean
  chmod 0600 "$OUT"
  [ -s "$OUT" ] || die "the archive is empty"
  echo "BACKUP OK: $OUT ($(du -h "$OUT" | cut -f1)) volume=$VOL"
  tar -tzf "$OUT"
}

wait_healthy() {  # wait_healthy <seconds>
  local limit="$1" i=0
  while [ "$i" -lt "$limit" ]; do
    if [ "$(docker inspect -f '{{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}' "$CONTAINER" 2>/dev/null)" = "healthy" ]; then
      return 0
    fi
    sleep 2; i=$((i+2))
  done
  return 1
}

cmd_restore() {
  [ -n "$ARCHIVE" ] || { echo "usage: $0 restore <tgz>" >&2; exit 2; }
  [ -f "$ARCHIVE" ] || die "no such file: $ARCHIVE"
  mkdir -p "$STAGE"; chmod 0700 "$STAGE"
  tar -xzf "$ARCHIVE" -C "$STAGE" || die "tar extract failed"
  [ -n "$(find "$STAGE" -mindepth 1 -print -quit)" ] || die "the archive contains no data"
  echo "STOP broker $CONTAINER..."
  docker stop "$CONTAINER" >/dev/null 2>&1 || true
  echo "REPLACE volume $VOL content (inside a disposable container, volume only)..."
  docker run --rm -v "$VOL:/data" -v "$STAGE:/stage:ro" "$IMAGE" \
    sh -c 'find /data -mindepth 1 -delete && cp -a /stage/. /data/' >/dev/null || die "restore copy failed"
  echo "START broker $CONTAINER..."
  docker start "$CONTAINER" >/dev/null 2>&1 || die "start failed"
  stage_clean
  # --- verification (F-19): the restore must prove itself ------------------
  if ! wait_healthy 60; then
    die "restore verification failed: container $CONTAINER did not become healthy"
  fi
  if ! docker exec "$CONTAINER" mosquitto_pub -o /mosquitto/config/health.opts \
      -t iotmypet27/health/ping -m ok -q 1 >/dev/null 2>&1; then
    die "restore verification failed: the broker does not accept authenticated traffic"
  fi
  RESTORED="$(docker exec "$CONTAINER" sh -c 'ls -l /mosquitto/data' 2>/dev/null)"
  case "$RESTORED" in
    *mosquitto.db*) : ;;
    *) die "restore verification failed: no persistence file in the volume" ;;
  esac
  echo "RESTORE OK from $ARCHIVE (verified: healthy + authenticated roundtrip + persistence file present)"
  echo "$RESTORED"
}

case "$ACTION" in
  backup) cmd_backup;;
  restore) cmd_restore;;
  *) echo "usage: $0 {backup|restore <tgz>} [--project NAME] [--container NAME] [--root DIR]" >&2; exit 2;;
esac
