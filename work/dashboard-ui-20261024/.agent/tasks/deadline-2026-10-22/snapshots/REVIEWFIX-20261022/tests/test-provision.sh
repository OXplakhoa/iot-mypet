#!/bin/bash
# L-1 closure tests for mosquitto/scripts/provision.sh  (21->22/10/2026 night)
#
# Exercises the REAL script (no copied functions) with throwaway credentials on a
# disposable root. Covers F-01 (certs/ before CA copy), F-02 (EOF/partial/mismatch
# fail fast, non-zero), F-03 (health.opts uses exactly the account password),
# F-13 (log/ + backups/ created), F-20 (default root == the compose private dir),
# F-25 (mkpriv is used, no dead code) and fail-loudly behaviour (F-01).
#
# Budget: whole file <= 120 s; every child has its own wall-clock limit and
# process-group cleanup through evidence/W07/lib/harness.sh.
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
WS="$(cd "$HERE/../.." && pwd)"
. "$HERE/lib/harness.sh"
HARNESS_LOG="${HARNESS_LOG:-$HERE/logs/test-provision.log}"
mkdir -p "$(dirname "$HARNESS_LOG")"

PROV="$WS/mosquitto/scripts/provision.sh"
TMPROOT="$(mktemp -d "${TMPDIR:-/tmp}/mypet-prov-XXXXXX")"
chmod 0700 "$TMPROOT"
ROOT="$TMPROOT/private"
PW1="dummy-throwaway-0001"
PW2="dummy-throwaway-0002"
PW3="dummy-throwaway-0003"

cleanup() {
  # Targeted cleanup: only the exact files/directories this test created.
  # No recursive delete: every path is listed explicitly and directories are
  # removed with rmdir (which fails on a non-empty dir instead of wiping it).
  if [ "${KEEP_TMP:-0}" = "1" ]; then
    printf 'KEEP_TMP=1 -> temp root kept at %s\n' "$TMPROOT"
    return 0
  fi
  for f in \
    "$ROOT/ca.key" "$ROOT/ca.crt" "$ROOT/ca.srl" "$ROOT/openssl-ca.log" "$ROOT/openssl-server.log" \
    "$ROOT/certs/ca.crt" "$ROOT/certs/server.key" "$ROOT/certs/server.csr" "$ROOT/certs/server.crt" \
    "$ROOT/passwd" "$ROOT/health.opts" "$ROOT/acl" \
    "$TMPROOT/ca_cert.h" "$TMPROOT/users.in" "$TMPROOT/partial.in" "$TMPROOT/mismatch.in" \
    "$TMPROOT/short.in" "$TMPROOT/broker.conf" "$TMPROOT/broker.run.conf" "$TMPROOT/broker.log" \
    "$TMPROOT/health.local.opts" "$TMPROOT/health.bad.opts" "$TMPROOT/p12.sub" "$TMPROOT/p12.suberr" "$BADROOT/certs"; do
    [ -e "$f" ] && rm -f "$f"
  done
  rmdir "$ROOT/log" "$ROOT/backups" "$ROOT/certs" "$ROOT" "$TMPROOT" 2>/dev/null || true
}
trap cleanup EXIT INT TERM

printf '== L-1 provisioning closure tests ==\nroot=%s\n' "$ROOT"

# ---------------------------------------------------------------- F-01 / F-13
deadline_run 30 "P01 provision ca on a fresh root" -- \
  "$PROV" --root "$ROOT" ca
assert_eq "P01 ca exit 0" "0" "$LAST_RC"
assert_file "P01 CA created"           "$ROOT/ca.crt"
assert_file "P01 CA key created"       "$ROOT/ca.key"
assert_file "P01 certs/ca.crt copy exists (F-01)" "$ROOT/certs/ca.crt"
assert_mode "P01 certs/ca.crt mode 0600" "$ROOT/certs/ca.crt" "600"
assert_mode "P01 ca.key mode 0600"     "$ROOT/ca.key" "600"
assert_dir  "P01 log/ created (F-13)"  "$ROOT/log"
assert_dir  "P01 backups/ created"     "$ROOT/backups"
assert_mode "P01 root mode 0700"       "$ROOT" "700"
assert_mode "P01 log mode 0700"        "$ROOT/log" "700"

# ---------------------------------------------------------------- F-10 header
deadline_run 20 "P02 fw-header" -- "$PROV" --root "$ROOT" fw-header "$TMPROOT/ca_cert.h"
assert_eq "P02 fw-header exit 0" "0" "$LAST_RC"
assert_file "P02 header written" "$TMPROOT/ca_cert.h"
HDR_CERTS="$(grep -c 'BEGIN CERTIFICATE' "$TMPROOT/ca_cert.h" 2>/dev/null || echo 0)"
assert_eq "P02 header has exactly one PEM block" "1" "$HDR_CERTS"
assert_not_contains "P02 header has no private key" "PRIVATE KEY" "$(cat "$TMPROOT/ca_cert.h")"

# ---------------------------------------------------------------- server cert
deadline_run 20 "P02b provision server-cert" -- "$PROV" --root "$ROOT" server-cert
assert_eq "P02b server-cert exit 0" "0" "$LAST_RC"
assert_file "P02b server.crt created" "$ROOT/certs/server.crt"
assert_mode "P02b server.key mode 0600" "$ROOT/certs/server.key" "600"
assert_contains "P02b SAN contains the broker name" "DNS:mypet-mqtt" "$(openssl x509 -in "$ROOT/certs/server.crt" -noout -ext subjectAltName 2>/dev/null)"

# ---------------------------------------------------------------- idempotence
CA_BEFORE="$(shasum -a 256 "$ROOT/ca.crt" | cut -d' ' -f1)"
deadline_run 30 "P03 provision ca again (idempotent)" -- "$PROV" --root "$ROOT" ca
assert_eq "P03 second ca exit 0" "0" "$LAST_RC"
CA_AFTER="$(shasum -a 256 "$ROOT/ca.crt" | cut -d' ' -f1)"
assert_eq "P03 CA not regenerated" "$CA_BEFORE" "$CA_AFTER"
assert_contains "P03 reports KEEP" "KEEP" "$LAST_OUT"

# ---------------------------------------------------------------- F-02 EOF
deadline_run 10 "P04 users with EOF on the first prompt" --stdin /dev/null -- \
  "$PROV" --root "$ROOT" users
assert_eq "P04 EOF exit is non-zero" "yes" "$([ "$LAST_RC" -ne 0 ] && echo yes || echo no)"
assert_not_contains "P04 EOF did not time out" "124" "$LAST_RC"
assert_contains "P04 EOF message is explicit" "input exhausted" "$LAST_OUT"
assert_no_file "P04 no passwd file was created" "$ROOT/passwd"

# ---------------------------------------------------------------- F-02 partial
printf '%s\n' "$PW1" > "$TMPROOT/partial.in"
deadline_run 10 "P05 users with truncated input (1 line then EOF)" --stdin "$TMPROOT/partial.in" -- \
  "$PROV" --root "$ROOT" users
assert_eq "P05 partial exit is non-zero" "yes" "$([ "$LAST_RC" -ne 0 ] && echo yes || echo no)"
assert_contains "P05 partial message is explicit" "input exhausted" "$LAST_OUT"
assert_no_file "P05 no passwd file was created" "$ROOT/passwd"

# ---------------------------------------------------------------- F-02 mismatch
printf '%s\n%s\n' "$PW1" "$PW2" > "$TMPROOT/mismatch.in"
deadline_run 10 "P06 users with mismatched confirmation" --stdin "$TMPROOT/mismatch.in" -- \
  "$PROV" --root "$ROOT" users
assert_eq "P06 mismatch exit is non-zero" "yes" "$([ "$LAST_RC" -ne 0 ] && echo yes || echo no)"
assert_contains "P06 mismatch message is explicit" "mismatch" "$LAST_OUT"
assert_no_file "P06 no passwd file was created" "$ROOT/passwd"

# ---------------------------------------------------------------- F-02 short pw
printf '%s\n%s\n' "short" "short" > "$TMPROOT/short.in"
deadline_run 10 "P07 users with a too-short password" --stdin "$TMPROOT/short.in" -- \
  "$PROV" --root "$ROOT" users
assert_eq "P07 short password exit is non-zero" "yes" "$([ "$LAST_RC" -ne 0 ] && echo yes || echo no)"
assert_contains "P07 short password message is explicit" "12 characters" "$LAST_OUT"

# ---------------------------------------------------------------- F-03 success
{
  for u in healthcheck feeder01 nodered observer testpub feedertest testcmd; do
    printf '%s\n%s\n' "$PW1" "$PW1"
  done
} > "$TMPROOT/users.in"
deadline_run 30 "P08 users with valid dummy input" --stdin "$TMPROOT/users.in" -- \
  "$PROV" --root "$ROOT" users
assert_eq "P08 users exit 0" "0" "$LAST_RC"
assert_file "P08 passwd created" "$ROOT/passwd"
assert_mode "P08 passwd mode 0600" "$ROOT/passwd" "600"
assert_mode "P08 acl mode 0600" "$ROOT/acl" "600"
assert_file "P08 health.opts created" "$ROOT/health.opts"
assert_mode "P08 health.opts mode 0600" "$ROOT/health.opts" "600"
USERS_N="$(cut -d: -f1 "$ROOT/passwd" | wc -l | tr -d ' ')"
assert_eq "P08 seven accounts created" "7" "$USERS_N"
# The health.opts password must be the one stored for the healthcheck account.
HOPTS_PW="$(grep '^-P ' "$ROOT/health.opts" | sed 's/^-P //')"
HOPTS_USER="$(grep '^-u ' "$ROOT/health.opts" | sed 's/^-u //')"
assert_eq "P08 health.opts uses the healthcheck account" "healthcheck" "$HOPTS_USER"
if [ "$HOPTS_PW" = "$PW1" ]; then _pass "P08 health.opts embeds the account password";
else _fail "P08 health.opts password differs from the stored one"; fi
assert_not_contains "P08 health.opts has no stray extra -P" "-P -P" "$(cat "$ROOT/health.opts")"

# ---------------------------------------------------------------- idempotence 2
deadline_run 20 "P09 users again must not prompt" --stdin /dev/null -- \
  "$PROV" --root "$ROOT" users
assert_eq "P09 second users exit 0 without input" "0" "$LAST_RC"
assert_contains "P09 second users keeps everything" "KEEP" "$LAST_OUT"

# ---------------------------------------------- F-03 runtime proof (local broker)
# Start a THROWAWAY broker with the provisioned material and check that the
# password embedded in health.opts is the one the broker accepts.
# NOTE ON CONFIG SYNTAX: the production config (mosquitto/config/mosquitto.conf)
# uses the 2.1 `plugin` directives and is validated against the PINNED Docker
# image in the Stage-2 isolated matrix. The Homebrew build of mosquitto 2.1.2
# on macOS registers the acl-check callback only for the legacy
# `password_file`/`acl_file` directives (the external mosquitto_acl_file.so
# loads but does not take over acl-check), so the LOCAL throwaway broker below
# uses the legacy spelling to make the ACL assertions meaningful here.
BROKER_RC=0
LOCAL_CONF="$TMPROOT/broker.conf"
cat > "$LOCAL_CONF" <<EOF
listener 18883
protocol mqtt
certfile $ROOT/certs/server.crt
keyfile $ROOT/certs/server.key
allow_anonymous false
listener_allow_anonymous false
password_file $ROOT/passwd
acl_file $ROOT/acl
persistence false
log_dest stdout
log_type error
log_type warning
log_type notice
EOF
cp "$LOCAL_CONF" "$TMPROOT/broker.run.conf"
/opt/homebrew/sbin/mosquitto -c "$TMPROOT/broker.run.conf" >"$TMPROOT/broker.log" 2>&1 &
BROKER_PID=$!
sleep 2
if kill -0 "$BROKER_PID" 2>/dev/null; then
  # same password line as health.opts, only host/port/CA path differ (container path)
  sed -e 's#^--cafile .*#--cafile '"$ROOT"'/certs/ca.crt#' -e 's#^-p 8883#-p 18883#' "$ROOT/health.opts" > "$TMPROOT/health.local.opts"
  chmod 0600 "$TMPROOT/health.local.opts"
  deadline_run 10 "P10 health.opts publish against the local broker" -- \
    mosquitto_pub -o "$TMPROOT/health.local.opts" -V mqttv5 -t iotmypet27/health/ping -m ping -q 1
  assert_eq "P10 health.opts password authenticates (F-03)" "0" "$LAST_RC"
  # wrong password must fail
  sed -e 's#^--cafile .*#--cafile '"$ROOT"'/certs/ca.crt#' -e 's#^-p 8883#-p 18883#' -e 's#^-P .*#-P wrong-password-here#' "$ROOT/health.opts" > "$TMPROOT/health.bad.opts"
  chmod 0600 "$TMPROOT/health.bad.opts"
  deadline_run 10 "P11 wrong password must be rejected" -- \
    mosquitto_pub -o "$TMPROOT/health.bad.opts" -V mqttv5 -t iotmypet27/health/ping -m ping -q 1
  assert_eq "P11 wrong password rejected" "yes" "$([ "$LAST_RC" -ne 0 ] && echo yes || echo no)"
  # ACL: healthcheck must not be able to publish elsewhere.
  # MQTT v5 returns the reason code in a PUBACK; mosquitto_pub 2.1.2 prints a
  # warning and still exits 0, so the assertion is on the broker-issued reason
  # string (F-24: never on the exit code alone) AND on the absence of delivery
  # to a legitimate subscriber (positive control, F-07 methodology).
  mosquitto_sub -h 127.0.0.1 -p 18883 -V mqttv5 -u observer \
    -P "$PW1" --cafile "$ROOT/certs/ca.crt" -t 'iotmypet27/feeder01/telemetry' -q 1 -W 4 \
    > "$TMPROOT/p12.sub" 2>"$TMPROOT/p12.suberr" &
  SUBPID=$!
  sleep 2
  deadline_run 10 "P12 healthcheck ACL is fenced" -- \
    mosquitto_pub -o "$TMPROOT/health.local.opts" -V mqttv5 -t iotmypet27/feeder01/telemetry -m "leak-probe" -q 1
  assert_contains "P12 healthcheck publish to telemetry is denied by ACL" "Not authorized" "$LAST_OUT"
  wait "$SUBPID" 2>/dev/null
  LEAK="$(grep -c 'leak-probe' "$TMPROOT/p12.sub" 2>/dev/null || true)"
  LEAK="${LEAK:-0}"
  assert_eq "P12 nothing was delivered to the subscriber" "0" "$LEAK"
else
  _fail "P10 local throwaway broker did not start (see $TMPROOT/broker.log)"
  BROKER_RC=1
fi
kill -TERM "$BROKER_PID" 2>/dev/null
wait "$BROKER_PID" 2>/dev/null

# ---------------------------------------------------------------- fail loudly
# Inject a failure: `certs` is a regular FILE, so the CA copy MUST fail and the
# script must exit non-zero instead of reporting success (F-01 "fail loudly").
BADROOT="$TMPROOT/broken"
mkdir -p "$BADROOT"
: > "$BADROOT/certs"
deadline_run 30 "P13 injected failure: certs/ is not a directory" -- \
  "$PROV" --root "$BADROOT" ca
assert_eq "P13 injected failure exit is non-zero" "yes" "$([ "$LAST_RC" -ne 0 ] && echo yes || echo no)"
assert_contains "P13 injected failure message mentions the copy" "cannot copy CA" "$LAST_OUT"

# ---------------------------------------------------------------- F-20 paths
deadline_run 20 "P14 default root resolution" -- "$PROV" status
assert_eq "P14 status exit 0" "0" "$LAST_RC"
assert_contains "P14 default root is <mosquitto>/private" "IoT_MyPet/mosquitto/private" "$LAST_OUT"

# ---------------------------------------------------------------- F-25 dead code
if grep -q "mkpriv()" "$PROV" && [ "$(grep -c 'mkpriv ' "$PROV")" -ge 3 ]; then
  _pass "P15 mkpriv is used (not dead code)"
else
  _fail "P15 mkpriv looks unused"
fi
if grep -q "^denied_pub()" "$WS/mosquitto/scripts/mqtt-lib.sh"; then
  _fail "P15 denied_pub() dead helper still present"
else
  _pass "P15 denied_pub() dead helper removed (F-23)"
fi

harness_summary
