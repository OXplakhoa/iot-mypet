#!/bin/bash
# MyPet broker volume backup/restore (data only; secrets live in private/, not here).
# Staging uses ONE fixed directory with explicit non-recursive cleanup only.
#   ./scripts/backup.sh backup            -> private/backups/mqtt-data-<ts>.tgz
#   ./scripts/backup.sh restore <tgz>     -> stop, replace volume, start, verify
set -u
BASE="$(cd "$(dirname "$0")/.." && pwd)"
ROOT="${MYPET_PRIVATE:-$BASE/private}"
[ "${ROOT#/}" = "$ROOT" ] && ROOT="$BASE/$ROOT"
COMPOSE="$BASE/docker-compose.mqtt.yml"
VOL="mypet-mqtt_mqtt_data"
STAGE="$ROOT/.stage"

die() { echo "ERROR: $*" >&2; exit 1; }
stage_clean() {  # explicit, non-recursive; fails loudly if anything unexpected remains
  rm -f "$STAGE"/*
  rmdir "$STAGE" 2>/dev/null || die "stage not empty after cleanup: $STAGE"
}

cmd_backup() {
  docker inspect mypet-mqtt >/dev/null 2>&1 || die "container mypet-mqtt not found"
  mkdir -p "$ROOT/backups" "$STAGE"; chmod 0700 "$ROOT/backups" "$STAGE"
  TS="$(date +%Y%m%d-%H%M%S)"
  OUT="$ROOT/backups/mqtt-data-$TS.tgz"
  docker cp "mypet-mqtt:/mosquitto/data/." "$STAGE/" >/dev/null \
    || die "docker cp failed"
  tar -czf "$OUT" -C "$STAGE" . || die "tar failed"
  stage_clean
  chmod 0600 "$OUT"
  echo "BACKUP OK: $OUT ($(du -h "$OUT" | cut -f1))"
  tar -tzf "$OUT"
}

cmd_restore() {
  [ $# -ge 1 ] || { echo "usage: $0 restore <tgz>" >&2; exit 2; }
  [ -f "$1" ] || die "no such file: $1"
  mkdir -p "$STAGE"; chmod 0700 "$STAGE"
  tar -xzf "$1" -C "$STAGE" || die "tar extract failed"
  echo "STOP broker..."
  docker compose -f "$COMPOSE" stop mqtt >/dev/null 2>&1 || docker stop mypet-mqtt >/dev/null 2>&1 || true
  echo "REPLACE volume $VOL content..."
  docker run --rm -v "$VOL:/data" -v "$STAGE:/stage:ro" \
    eclipse-mosquitto@sha256:38c0da4f2ef84284d47b3b3eeea1cb3bdeabe81ee10caf0cd5c5ff61ee3ea408 \
    sh -c 'rm -f /data/* && cp -a /stage/. /data/' || die "restore copy failed"
  echo "START broker..."
  docker compose -f "$COMPOSE" start mqtt >/dev/null 2>&1 || docker start mypet-mqtt >/dev/null \
    || die "start failed"
  stage_clean
  echo "RESTORE OK from $1 (verify with retained-only sub + healthcheck)"
}

case "${1:-}" in
  backup) cmd_backup;;
  restore) shift; cmd_restore "$@";;
  *) echo "usage: $0 {backup|restore <tgz>}" >&2; exit 2;;
esac
