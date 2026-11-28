#!/bin/bash
# MyPet private broker — local provisioning (CA, server cert, users, health.opts).
# Interactive: passwords are typed at a prompt, never argv/history/logs/repo.
# Idempotent: existing material is kept unless --force / --reset-users is given.
# Fail-closed: every step either succeeds or exits non-zero with a clear message.
# macOS bash 3.2 compatible. Run from anywhere; paths are resolved against mosquitto/.
#
#   ./scripts/provision.sh [--root DIR] [--force] [--reset-users] [--extra-san HOST]... [ca|server-cert|users|status|all|fw-header [OUT]]
#
# Outputs (all under ROOT, default <mosquitto>/private, dir mode 0700; files 0600):
#   ca.key ca.crt certs/ca.crt certs/server.key certs/server.csr certs/server.crt
#   passwd health.opts acl log/ backups/
#
# Security notes:
#   * Passwords are read from a tty (or piped stdin for automation with throwaway
#     credentials only) and are NEVER written to argv, logs or the repository.
#   * EOF, truncated input, empty input and mismatched confirmation all abort the
#     run immediately with a non-zero exit; the terminal echo is always restored.
#   * health.opts embeds EXACTLY the password that was stored for the
#     `healthcheck` account, so the container healthcheck can never drift.
set -u
umask 077

ROOT="private"
FORCE=0
RESET_USERS=0
CMD="all"
FW_OUT=""
EXTRA_SANS=""

while [ $# -gt 0 ]; do
  case "$1" in
    --root) ROOT="${2:-}"; [ -n "$ROOT" ] || { echo "ERROR: --root needs a directory" >&2; exit 2; }; shift 2;;
    --force) FORCE=1; shift;;
    --reset-users) RESET_USERS=1; shift;;
    --extra-san) EXTRA_SANS="$EXTRA_SANS $2"; shift 2;;
    ca|server-cert|users|status|all) CMD="$1"; shift;;
    fw-header) CMD="fw-header"; FW_OUT="${2:-}"; shift; [ -n "$FW_OUT" ] && shift;;
    -h|--help) sed -n '2,20p' "$0"; exit 0;;
    *) echo "unknown arg: $1" >&2; exit 2;;
  esac
done

USERS="healthcheck feeder01 nodered observer testpub feedertest testcmd"

die() { echo "ERROR: $*" >&2; exit 1; }
need() { command -v "$1" >/dev/null 2>&1 || die "missing tool: $1"; }
need openssl
need mosquitto_passwd

BASE="$(cd "$(dirname "$0")/.." && pwd)"
# ROOT is always resolved against the mosquitto/ directory so that the script,
# the compose file and the runbook agree on one location (F-20).
case "$ROOT" in
  /*) : ;;
  *) ROOT="$BASE/$ROOT";;
esac

# mkpriv <path> — create a private directory (0700) or private file (0600).
# Single place where file modes are decided (was dead code, F-25).
mkpriv() {
  local p="$1"
  if [ -e "$p" ]; then
    [ -d "$p" ] && chmod 0700 "$p" 2>/dev/null || chmod 0600 "$p" 2>/dev/null
    return 0
  fi
  case "$p" in
    *.key|*.opts|*.passwd|*.crt|*.csr|*.db|*.log|*/passwd|*/acl)
      : > "$p" || die "cannot create $p"
      chmod 0600 "$p" || die "cannot chmod 0600 $p"
      ;;
    *)
      mkdir -p "$p" || die "cannot create directory $p"
      chmod 0700 "$p" || die "cannot chmod 0700 $p"
      ;;
  esac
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
prompt_to_tty() { [ "$PW_IN" = "/dev/tty" ] && printf '%s' "$*" >/dev/tty; return 0; }
prompt_msg() {  # operator-visible message, never contains a secret
  if [ "$PW_IN" = "/dev/tty" ]; then printf '%s' "$*" >/dev/tty; else printf '%s' "$*" >&2; fi
}

read_secret() {  # read_secret <varname>: read ONE line into <varname>; 1 on EOF/short read
  local __var="$1" __line="" __rc=0
  if [ "$PW_IN" = "/dev/tty" ]; then stty -echo </dev/tty 2>/dev/null || true; fi
  IFS= read -r __line <"$PW_IN"
  __rc=$?
  if [ "$PW_IN" = "/dev/tty" ]; then
    stty echo </dev/tty 2>/dev/null || true
    printf '\n' >/dev/tty 2>/dev/null || true
  fi
  if [ $__rc -ne 0 ]; then return 1; fi
  eval "$__var=\$__line"
  __line=""
  return 0
}

# Reads the password twice into the GLOBAL PW_OUT (no command substitution, so a
# failure aborts the whole run instead of being swallowed by a subshell).
read_pw_twice() {  # read_pw_twice <user>
  local user="$1" pw1="" pw2=""
  prompt_msg "password for $user: "
  if ! read_secret pw1; then
    die "input exhausted while reading password for '$user' (nothing was written)"
  fi
  prompt_msg "repeat  for $user: "
  if ! read_secret pw2; then
    die "input exhausted while reading the confirmation for '$user' (nothing was written)"
  fi
  if [ -z "$pw1" ]; then
    die "empty password for '$user' (nothing was written)"
  fi
  if [ "$pw1" != "$pw2" ]; then
    die "password mismatch for '$user' (nothing was written)"
  fi
  if [ "${#pw1}" -lt 12 ]; then
    die "password for '$user' is shorter than 12 characters (nothing was written)"
  fi
  PW_OUT="$pw1"
  pw1=""; pw2=""
  return 0
}

# ---- directory layout --------------------------------------------------------

ensure_root() {
  mkdir -p "$ROOT" || die "cannot create root $ROOT"
  chmod 0700 "$ROOT" || die "cannot chmod 0700 $ROOT"
  # log/ must exist before the broker starts: mosquitto.conf writes
  # `log_dest file /mosquitto/log/mosquitto.log` and Docker would otherwise
  # create the bind-mount as root:root (F-13).
  mkpriv "$ROOT/log"
  mkpriv "$ROOT/backups"
  mkpriv "$ROOT/certs"
}

do_ca() {
  ensure_root
  if guard_overwrite "CA" "$ROOT/ca.key" "$ROOT/ca.crt"; then
    # Pipe is used so the key never touches argv; subject is fixed, not secret.
    openssl req -x509 -newkey rsa:2048 -sha256 -days 365 -nodes \
      -subj "/CN=MyPet Local CA/O=IoT-MyPet-27" \
      -keyout "$ROOT/ca.key" -out "$ROOT/ca.crt" 2>"$ROOT/openssl-ca.log" \
      || die "openssl CA failed (see $ROOT/openssl-ca.log)"
    chmod 0600 "$ROOT/ca.key" "$ROOT/ca.crt" || die "cannot chmod CA files"
    # ca.crt is public (distributable per CONTROL note 7); keep a copy next to
    # the server chain so every consumer uses one certs/ directory. The directory
    # is created by ensure_root() — copying before mkdir was F-01.
    cp "$ROOT/ca.crt" "$ROOT/certs/ca.crt" || die "cannot copy CA to $ROOT/certs/ca.crt"
    chmod 0600 "$ROOT/certs/ca.crt" || die "cannot chmod $ROOT/certs/ca.crt"
    echo "NEW   CA: $ROOT/ca.crt (+ certs/ copy)"
  fi
  echo "CA fingerprint (sha256, safe to share):"
  openssl x509 -in "$ROOT/ca.crt" -noout -fingerprint -sha256 || die "cannot read CA fingerprint"
}

# The SAN template is copied and extended with the extra host names the
# operator needs (a staging container name, a tunnel hostname, ...). The
# template in the repository stays canonical; the copy lives in private/.
build_san_cnf() {
  local out="$ROOT/server.cnf"
  cp "$BASE/config/san.cnf" "$out" || die "cannot copy the SAN template"
  local n=5 host
  for host in $EXTRA_SANS; do
    printf 'DNS.%s = %s\n' "$n" "$host" >> "$out"
    n=$((n+1))
  done
  chmod 0600 "$out"
  echo "$out"
}

do_server_cert() {
  [ -f "$ROOT/ca.crt" ] || die "CA missing, run '$0 ca' first"
  mkpriv "$ROOT/certs"
  SAN_CNF="$(build_san_cnf)"
  if guard_overwrite "server cert" "$ROOT/certs/server.key" "$ROOT/certs/server.crt"; then
    openssl req -newkey rsa:2048 -nodes \
      -keyout "$ROOT/certs/server.key" -out "$ROOT/certs/server.csr" \
      -config "$SAN_CNF" 2>"$ROOT/openssl-server.log" \
      || die "openssl server key failed"
    chmod 0600 "$ROOT/certs/server.key" "$ROOT/certs/server.csr" || die "cannot chmod CSR/key"
    openssl x509 -req -in "$ROOT/certs/server.csr" \
      -CA "$ROOT/ca.crt" -CAkey "$ROOT/ca.key" -CAcreateserial \
      -days 825 -sha256 -extfile "$SAN_CNF" -extensions ext \
      -out "$ROOT/certs/server.crt" 2>>"$ROOT/openssl-server.log" \
      || die "openssl sign failed"
    chmod 0600 "$ROOT/certs/server.crt" || die "cannot chmod server.crt"
    rm -f "$ROOT/ca.srl"
    echo "NEW   server cert: $ROOT/certs/server.crt"
  fi
  echo "server cert SAN (safe to share):"
  openssl x509 -in "$ROOT/certs/server.crt" -noout -ext subjectAltName || die "cannot read SAN"
  for host in $EXTRA_SANS; do
    openssl x509 -in "$ROOT/certs/server.crt" -noout -ext subjectAltName 2>/dev/null \
      | grep -q "DNS:$host" || die "the requested SAN '$host' is not in the issued certificate"
  done
}

# Write a password into the mosquitto password file. Never in argv.
set_user_pw() {  # set_user_pw <user> <password> [create]
  local u="$1" pw="$2" create="${3:-0}"
  if [ "$create" -eq 1 ]; then
    printf '%s\n%s\n' "$pw" "$pw" | mosquitto_passwd -c "$ROOT/passwd" "$u" >/dev/null 2>&1 \
      || die "mosquitto_passwd failed for $u"
  else
    printf '%s\n%s\n' "$pw" "$pw" | mosquitto_passwd "$ROOT/passwd" "$u" >/dev/null 2>&1 \
      || die "mosquitto_passwd failed for $u"
  fi
  pw=""
}

do_users() {
  ensure_root
  # Deploy the reviewed ACL template with strict perms (broker 2.1+ demands it).
  cp "$BASE/config/acl" "$ROOT/acl" || die "cannot deploy acl"
  chmod 0600 "$ROOT/acl" || die "cannot chmod 0600 $ROOT/acl"
  echo "DEPLOY acl <- config/acl"
  if [ "$RESET_USERS" -eq 1 ]; then
    rm -f "$ROOT/passwd" "$ROOT/health.opts"
    echo "RESET passwd + health.opts removed"
  fi
  if [ -e "$ROOT/passwd" ]; then
    echo "KEEP  passwd exists; missing users will be added (--reset-users to redo all)"
  fi
  local first=0; [ -e "$ROOT/passwd" ] || first=1
  local HEALTH_PW=""
  for u in $USERS; do
    # existence check without printing hashes:
    if [ -e "$ROOT/passwd" ] && grep -q "^$u:" "$ROOT/passwd" 2>/dev/null; then
      echo "KEEP  user $u"
      continue
    fi
    read_pw_twice "$u"
    set_user_pw "$u" "$PW_OUT" "$first"
    first=0
    if [ "$u" = "healthcheck" ]; then HEALTH_PW="$PW_OUT"; fi
    PW_OUT=""
    echo "NEW   user $u"
  done
  [ -e "$ROOT/passwd" ] && chmod 0600 "$ROOT/passwd"

  # health.opts for the in-container HEALTHCHECK (container paths, 0600).
  # It MUST embed exactly the password stored for the `healthcheck` account
  # (F-03): we never ask for a second, different password.
  if [ ! -e "$ROOT/health.opts" ] || [ "$RESET_USERS" -eq 1 ] || [ "$FORCE" -eq 1 ]; then
    if [ -z "$HEALTH_PW" ]; then
      # The account already existed (idempotent re-run) so the password is not
      # recoverable: ask once, re-set the account and reuse the SAME value.
      prompt_msg "health.opts must embed the healthcheck password once.\n"
      read_pw_twice "healthcheck"
      HEALTH_PW="$PW_OUT"; PW_OUT=""
      set_user_pw "healthcheck" "$HEALTH_PW" 0
      echo "RESET healthcheck account password to match health.opts"
    fi
    {
      echo "-h 127.0.0.1"; echo "-p 8883"; echo "-u healthcheck"
      printf -- '-P %s\n' "$HEALTH_PW"
      echo "--cafile /mosquitto/certs/ca.crt"
    } > "$ROOT/health.opts" || die "cannot write health.opts"
    chmod 0600 "$ROOT/health.opts" || die "cannot chmod 0600 health.opts"
    HEALTH_PW=""
    echo "NEW   health.opts (container paths, same password as the healthcheck account)"
  else
    echo "KEEP  health.opts"
  fi
  # Broker runs as user `mosquitto` (drops privileges at startup — observed in
  # container log). Bind-mounted 0600 files owned by the host user stay readable
  # through Docker Desktop's sharing layer; numeric ownership is printed by
  # `status` so the operator can check it.
}

do_status() {
  echo "root: $ROOT"
  for f in ca.key ca.crt certs/ca.crt certs/server.key certs/server.crt passwd health.opts acl log backups; do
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
  } > "$out" || die "cannot write $out"
  chmod 0600 "$out" || die "cannot chmod 0600 $out"
  echo "WROTE firmware CA header: $out (local only, excluded from snapshots)"
}

case "$CMD" in
  ca) do_ca;;
  server-cert) do_server_cert;;
  users) do_users;;
  status) do_status;;
  fw-header) do_fw_header "$FW_OUT";;
  all) do_ca; do_server_cert; do_users;;
  *) die "unknown command: $CMD";;
esac
