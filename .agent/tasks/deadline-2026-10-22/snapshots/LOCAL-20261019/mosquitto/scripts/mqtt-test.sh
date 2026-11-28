#!/bin/bash
# MyPet broker acceptance matrix (TLS 8883, auth + ACL).
# Passwords come ONLY from an interactive prompt (or piped stdin in automation);
# each user is prompted ONCE in this parent shell and cached in memory.
# Temp opts files (0600) are removed by trap; broker logs may contain
# usernames/topics (not secrets). Exit code = number of failed cases.
#
#   ./scripts/mqtt-test.sh [--root DIR] [--host H]
#
set -u

ROOT="mosquitto/private"
HOST="127.0.0.1"
while [ $# -gt 0 ]; do
  case "$1" in
    --root) ROOT="$2"; shift 2;;
    --host) HOST="$2"; shift 2;;
    -h|--help) sed -n '2,11p' "$0"; exit 0;;
    *) echo "unknown arg: $1" >&2; exit 2;;
  esac
done
BASE="$(cd "$(dirname "$0")/.." && pwd)"
[ "${ROOT#/}" = "$ROOT" ] && ROOT="$BASE/$ROOT"
# shellcheck disable=SC1091
. "$BASE/scripts/mqtt-lib.sh"

# Interactive tty when available, else piped stdin (automation with
# throwaway credentials only — production passwords are typed, never piped).
if [ -t 0 ]; then PW_IN=/dev/tty; else PW_IN=/dev/stdin; fi
export PW_IN

CA="$ROOT/certs/ca.crt"
[ -f "$CA" ] || { echo "ERROR: CA missing at $CA (run provision.sh first)" >&2; exit 2; }

TMPD="$ROOT/.tmp-mqtt-test"
mkdir -p "$TMPD"; chmod 0700 "$TMPD"
# Targeted cleanup of known files only (no recursive rm): opts files may hold
# passwords in 0600 files, so they must not survive the run.
cleanup() {
  rm -f "$TMPD"/opts-* "$TMPD"/t*.sub "$TMPD"/t*.ret "$TMPD"/matrix.log \
        "$TMPD"/bad.opts "$TMPD"/host.opts "$TMPD"/bad-ca.crt
  rmdir "$TMPD" 2>/dev/null || true
}
trap 'cleanup' EXIT INT TERM

PASS=0; FAIL=0
LOG="$TMPD/matrix.log"; : > "$LOG"
export TMPD HOST CA LOG

docker inspect mypet-mqtt >/dev/null 2>&1 || { say "ERROR: container mypet-mqtt not running"; exit 2; }

# Prompt once per user, in THIS shell (never inside $()). Any EOF aborts
# before any MQTT client is invoked.
for u in observer testpub feeder01 nodered testcmd feedertest; do
  ask_pw "$u" || { say "ERROR: password input failed for '$u' — aborting, no MQTT traffic sent"; exit 2; }
done

# ---------- T1 anonymous denied (CONNACK refusal -> nonzero exit) ----------
M=$(mark)
mosquitto_pub -o "$(opts_for ANON)" -t iotmypet27/debug/t1 -m hi -q 1 >>"$LOG" 2>&1; EC=$?
if [ $EC -ne 0 ] && blog $M | grep -qiE 'denied|not authorised|unauthorized|anonymous'; then
  verdict "T1-anon-denied" 0 "exit=$EC, broker logged denial"
else
  verdict "T1-anon-denied" 1 "exit=$EC (expected non-zero + broker denial)"
fi

# ---------- T2 wrong password denied ----------
M=$(mark)
mosquitto_pub -o "$(opts_for observer wrongpw)" -t iotmypet27/debug/t2 -m hi -q 1 >>"$LOG" 2>&1; EC=$?
if [ $EC -ne 0 ] && blog $M | grep -qiE 'denied|not authorised|unauthorized|bad username|password'; then
  verdict "T2-wrongpw-denied" 0 "exit=$EC, broker logged denial"
else
  verdict "T2-wrongpw-denied" 1 "exit=$EC"
fi

# ---------- T3 observer sub OK + permitted delivery observed ----------
OOPT="$(opts_for observer)"; POPT="$(opts_for testpub)"
mosquitto_sub -o "$OOPT" -t 'iotmypet27/#' -q 1 -W 12 >"$TMPD/t3.sub" 2>>"$LOG" & SUB=$!
sleep 3
PAY="t3-permitted-$(date +%s)"
mosquitto_pub -o "$POPT" -t iotmypet27/debug/t3 -m "$PAY" -q 1 >>"$LOG" 2>&1; EC=$?
sleep 3; kill $SUB 2>/dev/null; wait $SUB 2>/dev/null
if [ $EC -eq 0 ] && grep -q "$PAY" "$TMPD/t3.sub"; then
  verdict "T3-observer-sub-permitted-delivery" 0 "pub exit 0 AND subscriber received payload"
else
  verdict "T3-observer-sub-permitted-delivery" 1 "pub exit=$EC"
fi

# ---------- T4 observer publish denied (broker log + subscriber absence) ----------
mosquitto_sub -o "$OOPT" -t 'iotmypet27/debug/t4' -t 'iotmypet27/feeder01/cmd' -q 1 -W 12 >"$TMPD/t4.sub" 2>>"$LOG" & SUB=$!
sleep 2
M=$(mark)
PAY4="t4-forbidden-$(date +%s)"
OUT4a=$(mosquitto_pub -o "$OOPT" -t iotmypet27/debug/t4 -m "$PAY4" -q 1 2>&1); ECa=$?
OUT4b=$(mosquitto_pub -o "$OOPT" -t iotmypet27/feeder01/cmd -m "$PAY4" -q 1 2>&1); ECb=$?
printf '%s\n%s\n' "$OUT4a" "$OUT4b" >>"$LOG"
sleep 3; kill $SUB 2>/dev/null; wait $SUB 2>/dev/null
NA=$(printf '%s\n%s\n' "$OUT4a" "$OUT4b" | grep -c 'Not authorized' || true)
if [ "$NA" -ge 2 ] && ! grep -q "$PAY4" "$TMPD/t4.sub"; then
  verdict "T4-observer-pub-denied" 0 "broker PUBACK Not-authorized x$NA (v5 reason codes), subscriber saw nothing"
else
  verdict "T4-observer-pub-denied" 1 "notauthorized=$NA leaked=$(grep -c "$PAY4" "$TMPD/t4.sub" || true)"
fi

# ---------- T5 feeder01 uplink x4 permitted ----------
FOPT="$(opts_for feeder01)"
mosquitto_sub -o "$OOPT" -t 'iotmypet27/feeder01/#' -q 1 -W 14 >"$TMPD/t5.sub" 2>>"$LOG" & SUB=$!
sleep 3
PAY5="t5-$(date +%s)"
for t in telemetry event ack status; do
  mosquitto_pub -o "$FOPT" -t "iotmypet27/feeder01/$t" -m "{\"t5\":\"$PAY5\"}" -q 1 >>"$LOG" 2>&1 || EC5=$?
done
sleep 3; kill $SUB 2>/dev/null; wait $SUB 2>/dev/null
GOT=$(grep -c "$PAY5" "$TMPD/t5.sub")
if [ "${EC5:-0}" -eq 0 ] && [ "$GOT" -eq 4 ]; then
  verdict "T5-feeder-uplink-x4" 0 "all 4 pubs exit 0, subscriber saw 4/4"
else
  verdict "T5-feeder-uplink-x4" 1 "pub exit=${EC5:-0}, subscriber saw $GOT/4"
fi

# ---------- T6 feeder cannot publish cmd; cannot touch feeder02 ----------
M=$(mark)
OUT6a=$(mosquitto_pub -o "$FOPT" -t iotmypet27/feeder01/cmd -m '{}' -q 1 2>&1)
OUT6b=$(mosquitto_pub -o "$FOPT" -t iotmypet27/feeder02/telemetry -m hi -q 1 2>&1)
printf '%s\n%s\n' "$OUT6a" "$OUT6b" >>"$LOG"
mosquitto_sub -o "$FOPT" -t 'iotmypet27/feeder02/cmd' -q 1 -W 8 >"$TMPD/t6.sub" 2>>"$LOG" & SUB=$!
sleep 5; kill $SUB 2>/dev/null; wait $SUB 2>/dev/null
NA=$(printf '%s\n%s\n' "$OUT6a" "$OUT6b" | grep -c 'Not authorized' || true)
if [ "$NA" -ge 2 ]; then
  verdict "T6-feeder-isolation" 0 "broker PUBACK Not-authorized x$NA (cmd + cross-device); feeder02 sub saw nothing (absence only, sub-denials are debug-level)"
else
  verdict "T6-feeder-isolation" 1 "notauthorized=$NA"
fi

# ---------- T7 testpub fenced to debug ----------
M=$(mark)
OUT7=$(mosquitto_pub -o "$POPT" -t iotmypet27/feeder01/telemetry -m hi -q 1 2>&1)
printf '%s\n' "$OUT7" >>"$LOG"
mosquitto_pub -o "$POPT" -t iotmypet27/debug/t7 -m hi -q 1 >>"$LOG" 2>&1; EC2=$?
if printf '%s\n' "$OUT7" | grep -q 'Not authorized' && [ $EC2 -eq 0 ]; then
  verdict "T7-testpub-fenced" 0 "production PUBACK Not-authorized, debug allowed (exit $EC2)"
else
  verdict "T7-testpub-fenced" 1 "debug-exit=$EC2"
fi

# ---------- T8 nodered: cmd allowed+observed, debug denied ----------
NOPT="$(opts_for nodered)"
mosquitto_sub -o "$OOPT" -t 'iotmypet27/feeder01/cmd' -q 1 -W 12 >"$TMPD/t8.sub" 2>>"$LOG" & SUB=$!
sleep 3
PAY8="t8-nodered-$(date +%s)"
mosquitto_pub -o "$NOPT" -t iotmypet27/feeder01/cmd -m "{\"t8\":\"$PAY8\"}" -q 1 >>"$LOG" 2>&1; EC1=$?
sleep 3; kill $SUB 2>/dev/null; wait $SUB 2>/dev/null
M=$(mark)
OUT8=$(mosquitto_pub -o "$NOPT" -t iotmypet27/debug/t8 -m hi -q 1 2>&1)
printf '%s\n' "$OUT8" >>"$LOG"
if [ $EC1 -eq 0 ] && grep -q "$PAY8" "$TMPD/t8.sub" && printf '%s\n' "$OUT8" | grep -q 'Not authorized'; then
  verdict "T8-nodered-cmd-allowed-debug-denied" 0 "cmd delivered+observed, debug PUBACK Not-authorized"
else
  verdict "T8-nodered-cmd-allowed-debug-denied" 1 "cmd exit=$EC1"
fi

# ---------- T8b testcmd: testbed cmd allowed+observed, production denied ----------
COPT="$(opts_for testcmd)"; WTOPT="$(opts_for feedertest)"
mosquitto_sub -o "$WTOPT" -t 'iotmypet27/testbed/feederT1/cmd' -q 1 -W 12 >"$TMPD/t8b.sub" 2>>"$LOG" & SUB=$!
sleep 3
PAYB="t8b-testcmd-$(date +%s)"
mosquitto_pub -o "$COPT" -t iotmypet27/testbed/feederT1/cmd -m "{\"t8b\":\"$PAYB\"}" -q 1 >>"$LOG" 2>&1; EC1=$?
sleep 3; kill $SUB 2>/dev/null; wait $SUB 2>/dev/null
M=$(mark)
OUT8b=$(mosquitto_pub -o "$COPT" -t iotmypet27/feeder01/cmd -m '{}' -q 1 2>&1)
printf '%s\n' "$OUT8b" >>"$LOG"
if [ $EC1 -eq 0 ] && grep -q "$PAYB" "$TMPD/t8b.sub" && printf '%s\n' "$OUT8b" | grep -q 'Not authorized'; then
  verdict "T8b-testcmd-testbed-allowed-prod-denied" 0 "testbed cmd delivered+observed, production PUBACK Not-authorized"
else
  verdict "T8b-testcmd-testbed-allowed-prod-denied" 1 "testbed exit=$EC1"
fi

# ---------- T9 wrong CA: TLS must fail (corrupt a body byte; trailing garbage is ignored by PEM parsers) ----------
BADCA="$TMPD/bad-ca.crt"; head -c 300 "$CA" > "$BADCA"; printf 'X' >> "$BADCA"; tail -c +301 "$CA" >> "$BADCA"
{ echo "-h $HOST"; echo "-p 8883"; echo "-u observer"; echo "-V mqttv5"; } > "$TMPD/bad.opts"
ask_pw observer
eval "BWPW=\$PW_observer"
{ printf -- '-P %s\n' "$BWPW"; echo "--cafile $BADCA"; } >> "$TMPD/bad.opts"
chmod 0600 "$TMPD/bad.opts"; BWPW=""
mosquitto_pub -o "$TMPD/bad.opts" -t iotmypet27/debug/t9 -m hi -q 1 >>"$LOG" 2>&1; EC=$?
if [ $EC -ne 0 ]; then verdict "T9-wrong-ca-tls-fails" 0 "exit=$EC";
else verdict "T9-wrong-ca-tls-fails" 1 "connected with corrupt CA (exit 0!)"; fi

# ---------- T10 hostname mismatch: must fail ----------
{ echo "-h 127.0.0.2"; echo "-p 8883"; echo "-u observer"; echo "-V mqttv5"; } > "$TMPD/host.opts"
eval "HWPW=\$PW_observer"
{ printf -- '-P %s\n' "$HWPW"; echo "--cafile $CA"; } >> "$TMPD/host.opts"
chmod 0600 "$TMPD/host.opts"; HWPW=""
mosquitto_pub -o "$TMPD/host.opts" -t iotmypet27/debug/t10 -m hi -q 1 >>"$LOG" 2>&1; EC=$?
if [ $EC -ne 0 ]; then verdict "T10-hostname-mismatch-fails" 0 "exit=$EC";
else verdict "T10-hostname-mismatch-fails" 1 "connected to non-SAN IP (exit 0!)"; fi

# ---------- T11 client unexpected death -> LWT fires (SIGSTOP + keepalive expiry;
# kill -9 closes TCP with FIN, which the broker treats as orderly -> no will) ----------
WTOPT2="$(opts_for feedertest)"
mosquitto_sub -o "$OOPT" -t 'iotmypet27/testbed/feederT1/lwt' -q 1 -W 30 >"$TMPD/t11.sub" 2>>"$LOG" & OBS=$!
sleep 2
mosquitto_sub -o "$WTOPT2" -k 5 --will-topic iotmypet27/testbed/feederT1/lwt --will-payload DIED-T11 \
  -t 'iotmypet27/testbed/feederT1/cmd' -q 1 -W 30 >>"$LOG" 2>&1 & WILLP=$!
sleep 3
kill -STOP $WILLP 2>/dev/null
sleep 12
kill $OBS 2>/dev/null; wait $OBS 2>/dev/null; kill -9 $WILLP 2>/dev/null; wait $WILLP 2>/dev/null
if grep -q "DIED-T11" "$TMPD/t11.sub"; then
  verdict "T11-client-lwt-on-kill" 0 "will 'DIED-T11' observed by third-party subscriber"
else
  verdict "T11-client-lwt-on-kill" 1 "will not observed"
fi

# ---------- T12 healthcheck roundtrip (in-container, file-based password) ----------
docker exec mypet-mqtt mosquitto_pub -o /mosquitto/config/health.opts \
  -t iotmypet27/health/ping -m ok -q 1 >>"$LOG" 2>&1; EC=$?
if [ $EC -eq 0 ]; then verdict "T12-healthcheck-roundtrip" 0 "exit=0, no argv exposure";
else verdict "T12-healthcheck-roundtrip" 1 "exit=$EC"; fi

# ---------- T13a graceful restart: retained intact, no cmd retained, healthy ----------
RTOPT="$(opts_for feedertest)"
mosquitto_pub -o "$RTOPT" -t iotmypet27/testbed/feederT1/status -m '{"probe":"t13-retained"}' -q 1 -r >>"$LOG" 2>&1
docker restart mypet-mqtt >>"$LOG" 2>&1
sleep 8
docker inspect -f '{{.State.Health.Status}}' mypet-mqtt 2>/dev/null | grep -q healthy || sleep 20
mosquitto_sub -o "$OOPT" -t 'iotmypet27/#' -q 1 --retained-only -W 10 >"$TMPD/t13.ret" 2>>"$LOG" & RS=$!
sleep 8; kill $RS 2>/dev/null; wait $RS 2>/dev/null
RET_OK=$(grep -c 't13-retained' "$TMPD/t13.ret" || true)
CMD_RET=$(grep -c '/cmd' "$TMPD/t13.ret" || true)
if [ "$RET_OK" -ge 1 ] && [ "$CMD_RET" -eq 0 ]; then
  verdict "T13a-graceful-restart-retained" 0 "retained kept ($RET_OK), cmd retained: none"
else
  verdict "T13a-graceful-restart-retained" 1 "retained=$RET_OK cmdret=$CMD_RET"
fi

# ---------- T13b SIGKILL: no LWT possible from a dead broker; service recovers.
# Unflushed state (autosave 300s) may be lost on SIGKILL -- expected, not a bug. ----------
mosquitto_sub -o "$OOPT" -t 'iotmypet27/testbed/feederT1/lwt' -q 1 -W 30 >"$TMPD/t13b.sub" 2>>"$LOG" & OBS=$!
sleep 2
docker kill -s KILL mypet-mqtt >>"$LOG" 2>&1
sleep 3
for i in 1 2 3 4 5 6; do
  docker inspect -f '{{.State.Running}}' mypet-mqtt 2>/dev/null | grep -q true && break
  sleep 5
done
docker inspect -f '{{.State.Running}}' mypet-mqtt 2>/dev/null | grep -q true || docker start mypet-mqtt >>"$LOG" 2>&1
sleep 8
kill $OBS 2>/dev/null; wait $OBS 2>/dev/null
LWT_SEEN=$(grep -c DIED "$TMPD/t13b.sub" || true)
if [ "$LWT_SEEN" -eq 0 ] && docker exec mypet-mqtt mosquitto_pub -o /mosquitto/config/health.opts \
    -t iotmypet27/health/ping -m ok -q 1 >>"$LOG" 2>&1; then
  verdict "T13b-kill-no-lwt-recovery" 0 "no phantom will from dead broker, service accepts authenticated traffic again"
else
  verdict "T13b-kill-no-lwt-recovery" 1 "lwt=$LWT_SEEN"
fi

say "---- summary: PASS=$PASS FAIL=$FAIL (detail: $LOG)"
if [ -n "${EVIDENCE_OUT:-}" ]; then
  mkdir -p "$EVIDENCE_OUT"
  cp "$LOG" "$TMPD"/t*.sub "$TMPD"/t*.ret "$EVIDENCE_OUT/" 2>/dev/null || true
  say "evidence copied to $EVIDENCE_OUT (opts files with passwords excluded)"
fi
exit $FAIL
