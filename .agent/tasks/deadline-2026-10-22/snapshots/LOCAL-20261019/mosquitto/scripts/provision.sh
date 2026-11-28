#!/bin/bash
# MyPet private broker — local provisioning (CA, server cert, users).
# Interactive: passwords are typed at a prompt, never argv/history/logs/repo.
# Idempotent: existing material is kept unless --force / --reset-users is given.
# macOS bash 3.2 compatible. Run from the workspace root or mosquitto/.
#
#   ./scripts/provision.sh [--root DIR] [--force] [--reset-users] [ca|server-cert|users|status|all]
#
# Outputs (all under ROOT, default mosquitto/private, mode 0700; files 0600):
#   ca.key ca.crt certs/server.key certs/server.csr certs/server.crt
#   passwd health.opts log/
set -u

ROOT="mosquitto/private"
FORCE=0
RESET_USERS=0
CMD="all"
FW_OUT=""

while [ $# -gt 0 ]; do
  case "$1" in
    --root) ROOT="$2"; shift 2;;
    --force) FORCE=1; shift;;
    --reset-users) RESET_USERS=1; shift;;
    ca|server-cert|users|status|all) CMD="$1"; shift;;
    fw-header) CMD="fw-header"; FW_OUT="${2:-}"; shift; [ -n "$FW_OUT" ] && shift;;
    -h|--help) sed -n '2,12p' "$0"; exit 0;;
    *) echo "unknown arg: $1" >&2; exit 2;;
  esac
done

USERS="healthcheck feeder01 nodered observer testpub feedertest testcmd"

die() { echo "ERROR: $*" >&2; exit 1; }
need() { command -v "$1" >/dev/null 2>&1 || die "missing tool: $1"; }
need openssl
need mosquitto_passwd
need docker

BASE="$(cd "$(dirname "$0")/.." && pwd)"
[ "${ROOT#/}" = "$ROOT" ] && ROOT="$BASE/$ROOT"

mkpriv() {  # mkpriv <path>: mkdir 0700 or file 0600
  if [ ! -e "$1" ]; then
    if [ "${1%.key}" != "$1" ] || [ "${1%.opts}" != "$1" ] || [ "${1%passwd}" != "$1" ] || [ "${1%.crt}" != "$1" ] || [ "${1%.csr}" != "$1" ]; then
      : > "$1"; chmod 0600 "$1"
    else
      mkdir -p "$1"; chmod 0700 "$1"
    fi
  fi
}

guard_overwrite() {  # guard_overwrite <label> <file...>: refuse unless --force
  local label="$1"; shift
  local existing=""
  for f in "$@"; do [ -e "$f" ] && existing="$existing $f"; done
  if [ -n "$existing" ] && [ "$FORCE" -ne 1 ]; then
    echo "KEEP  $label (exists:$existing) -- use --force to regenerate" >&2
    return 1
  fi
  return 0
}

# Password FD: interactive tty when available, else piped stdin (automation with
# throwaway credentials only — production passwords are always typed, never piped).
if [ -t 0 ]; then PW_IN=/dev/tty; else PW_IN=/dev/stdin; fi
prompt_to_tty() { [ "$PW_IN" = "/dev/tty" ] && printf '%s' "$*" >/dev/tty; }

read_pw_twice() {  # read_pw_twice <user>: prints password to stdout (caller redirects to fd, not log)
  local user="$1" pw1 pw2
  while :; do
    prompt_to_tty "password for $user: "
    if [ "$PW_IN" = "/dev/tty" ]; then stty -echo </dev/tty; fi
    IFS= read -r pw1 <$PW_IN
    if [ "$PW_IN" = "/dev/tty" ]; then stty echo </dev/tty; printf '\n' >/dev/tty; fi
    prompt_to_tty "repeat  for $user: "
    if [ "$PW_IN" = "/dev/tty" ]; then stty -echo </dev/tty; fi
    IFS= read -r pw2 <$PW_IN
    if [ "$PW_IN" = "/dev/tty" ]; then stty echo </dev/tty; printf '\n' >/dev/tty; fi
    if [ "$pw1" != "$pw2" ]; then prompt_to_tty "mismatch, try again\n"; continue; fi
    if [ "${#pw1}" -lt 12 ]; then prompt_to_tty "minimum 12 characters\n"; continue; fi
    if [ -z "$pw1" ]; then prompt_to_tty "empty not allowed\n"; continue; fi
    printf '%s' "$pw1"
    return 0
  done
}

do_ca() {
  mkdir -p "$ROOT"; chmod 0700 "$ROOT"
  if guard_overwrite "CA" "$ROOT/ca.key" "$ROOT/ca.crt"; then
    # Pipe is used so the key never touches argv; subject is fixed, not secret.
    openssl req -x509 -newkey rsa:2048 -sha256 -days 365 -nodes \
      -subj "/CN=MyPet Local CA/O=IoT-MyPet-27" \
      -keyout "$ROOT/ca.key" -out "$ROOT/ca.crt" 2>"$ROOT/openssl-ca.log" \
      || die "openssl CA failed (see $ROOT/openssl-ca.log)"
    chmod 0600 "$ROOT/ca.key" "$ROOT/ca.crt"
    # ca.crt is public (distributable per CONTROL note 7); keep a copy next to
    # the server chain so every consumer uses one certs/ directory.
    cp "$ROOT/ca.crt" "$ROOT/certs/ca.crt"; chmod 0600 "$ROOT/certs/ca.crt"
    echo "NEW   CA: $ROOT/ca.crt (+ certs/ copy)"
  fi
  echo "CA fingerprint (sha256, safe to share):"
  openssl x509 -in "$ROOT/ca.crt" -noout -fingerprint -sha256
}

do_server_cert() {
  [ -f "$ROOT/ca.crt" ] || die "CA missing, run '$0 ca' first"
  mkdir -p "$ROOT/certs"; chmod 0700 "$ROOT/certs"
  if guard_overwrite "server cert" "$ROOT/certs/server.key" "$ROOT/certs/server.crt"; then
    openssl req -newkey rsa:2048 -nodes \
      -keyout "$ROOT/certs/server.key" -out "$ROOT/certs/server.csr" \
      -config "$BASE/config/san.cnf" 2>"$ROOT/openssl-server.log" \
      || die "openssl server key failed"
    chmod 0600 "$ROOT/certs/server.key" "$ROOT/certs/server.csr"
    openssl x509 -req -in "$ROOT/certs/server.csr" \
      -CA "$ROOT/ca.crt" -CAkey "$ROOT/ca.key" -CAcreateserial \
      -days 825 -sha256 -extfile "$BASE/config/san.cnf" -extensions ext \
      -out "$ROOT/certs/server.crt" 2>>"$ROOT/openssl-server.log" \
      || die "openssl sign failed"
    chmod 0600 "$ROOT/certs/server.crt"
    rm -f "$ROOT/ca.srl"
    echo "NEW   server cert: $ROOT/certs/server.crt"
  fi
  echo "server cert SAN (safe to share):"
  openssl x509 -in "$ROOT/certs/server.crt" -noout -ext subjectAltName
}

do_users() {
  mkdir -p "$ROOT"; chmod 0700 "$ROOT"
  # Deploy the reviewed ACL template with strict perms (broker 2.1+ demands it).
  cp "$BASE/config/acl" "$ROOT/acl"; chmod 0600 "$ROOT/acl"
  echo "DEPLOY acl <- config/acl"
  if [ "$RESET_USERS" -eq 1 ]; then
    rm -f "$ROOT/passwd" "$ROOT/health.opts"
    echo "RESET passwd + health.opts removed"
  fi
  if [ -e "$ROOT/passwd" ]; then
    echo "KEEP  passwd exists; missing users will be added (--reset-users to redo all)"
  fi
  first=0; [ -e "$ROOT/passwd" ] || first=1
  for u in $USERS; do
    # existence check without printing hashes:
    if [ -e "$ROOT/passwd" ] && grep -q "^$u:" "$ROOT/passwd" 2>/dev/null; then
      echo "KEEP  user $u"
      continue
    fi
    pw="$(read_pw_twice "$u")"
    # Password via stdin pipe (never argv). mosquitto_passwd reads its two
    # prompts from stdin, so piping is safe and non-interactive-friendly.
    if [ "$first" -eq 1 ]; then
      printf '%s\n%s\n' "$pw" "$pw" | mosquitto_passwd -c "$ROOT/passwd" "$u" >/dev/null 2>&1 \
        || die "mosquitto_passwd failed for $u"
      first=0
    else
      printf '%s\n%s\n' "$pw" "$pw" | mosquitto_passwd "$ROOT/passwd" "$u" >/dev/null 2>&1 \
        || die "mosquitto_passwd failed for $u"
    fi
    pw=""; echo "NEW   user $u"
  done
  chmod 0600 "$ROOT/passwd"
  # health.opts for the in-container HEALTHCHECK (container paths, 0600).
  # Password is written by redirect, never argv; file stays in private/.
  if [ ! -e "$ROOT/health.opts" ] || [ "$RESET_USERS" -eq 1 ] || [ "$FORCE" -eq 1 ]; then
    prompt_to_tty "health.opts must embed the healthcheck password once.\n"
    pw="$(read_pw_twice "healthcheck")"
    {
      echo "-h 127.0.0.1"; echo "-p 8883"; echo "-u healthcheck"
      printf -- '-P %s\n' "$pw"
      echo "--cafile /mosquitto/certs/ca.crt"
    } > "$ROOT/health.opts"
    chmod 0600 "$ROOT/health.opts"
    pw=""; echo "NEW   health.opts (container paths)"
  else
    echo "KEEP  health.opts"
  fi
  # Broker runs as user `mosquitto` (drops privileges at startup — observed in
  # container log). Bind-mounted 0600 files owned by the host user stay readable
  # through Docker Desktop's sharing layer; if a future setup runs `user mosquitto`
  # with direct mounts, re-check numeric ownership (recorded by provision.sh).
}

do_status() {
  echo "root: $ROOT"
  for f in ca.key ca.crt certs/server.key certs/server.crt passwd health.opts acl; do
    if [ -e "$ROOT/$f" ]; then
      echo "present  $f  ($(stat -f '%Lp' "$ROOT/$f" 2>/dev/null || stat -c '%a' "$ROOT/$f"))"
    else
      echo "missing  $f"
    fi
  done
  if [ -f "$ROOT/passwd" ]; then
    echo "users: $(cut -d: -f1 "$ROOT/passwd" | tr '\n' ' ')"
    echo "ownership passwd (uid:gid): $(stat -f '%u:%g' "$ROOT/passwd" 2>/dev/null || stat -c '%u:%g' "$ROOT/passwd")"
  fi
}

do_fw_header() {  # do_fw_header [OUT]: emit ca_cert.h for the firmware build (local only)
  local out="$1"; [ -z "$out" ] && out="$BASE/../firmware/pet_feeder_esp32/src/ca_cert.h"
  [ -f "$ROOT/certs/ca.crt" ] || die "CA missing, run '$0 ca' first"
  {
    echo '#pragma once'
    echo '// GENERATED LOCALLY by provision.sh fw-header — DO NOT COMMIT.'
    echo '// Source: mosquitto/private/certs/ca.crt (private CA, distributable cert).'
    echo 'const char MQTT_CA_CERT[] PROGMEM = R"PEM('
    cat "$ROOT/certs/ca.crt"
    echo ')PEM";'
  } > "$out"
  chmod 0600 "$out"
  echo "WROTE firmware CA header: $out (local only, excluded from snapshots)"
}

case "$CMD" in
  ca) do_ca;; server-cert) do_server_cert;; users) do_users;; status) do_status;;
  fw-header) do_fw_header "$FW_OUT";;
  all) do_ca; do_server_cert; do_users;;
esac
