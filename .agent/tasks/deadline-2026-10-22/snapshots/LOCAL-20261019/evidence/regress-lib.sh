#!/bin/bash
# Regression for mqtt-lib.sh password handling (fake data only, no real secrets).
# Guards every case with a watchdog: exit 137 = TIMEOUT (the bug), 2 = clean EOF.
# Rerunnable: ./regress-lib.sh ; echo $?
set -u
LIB="$(cd "$(dirname "$0")/../../mosquitto/scripts" && pwd)/mqtt-lib.sh"
[ -f "$LIB" ] || { echo "lib not found: $LIB"; exit 2; }

RDIR="${TMPDIR:-/tmp}/mypet-regress-tmp"
mkdir -p "$RDIR"; chmod 0700 "$RDIR"
# Targeted cleanup of known files only (no recursive rm).
cleanup() {
  rm -f "$RDIR"/log* "$RDIR"/in*
  for d in "$RDIR"/t1 "$RDIR"/t2 "$RDIR"/t3 "$RDIR"/t4 "$RDIR"/t5; do
    if [ -d "$d" ]; then rm -f "$d"/*; rmdir "$d"; fi
  done
  rmdir "$RDIR" 2>/dev/null || true
}
trap 'cleanup' EXIT INT TERM

RPASS=0; RFAIL=0
rok()  { RPASS=$((RPASS+1)); echo "REGRESSION-PASS  $1"; }
rfail() { RFAIL=$((RFAIL+1)); echo "REGRESSION-FAIL  $1"; }

with_deadline() {  # with_deadline <secs> <inputfile> <cmd...>: 137 on timeout.
  # Python supervisor: backgrounding in shell detaches stdin, so the deadline
  # is enforced here while stdin is delivered intact from a file.
  local dl="$1" inf="$2"; shift 2
  python3 - "$dl" "$inf" "$@" <<'PYEOF'
import subprocess, sys
dl = float(sys.argv[1]); data = open(sys.argv[2], 'rb').read()
try:
    p = subprocess.run(sys.argv[3:], input=data, timeout=dl,
                       stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    sys.stdout.buffer.write(p.stdout or b'')
    sys.exit(p.returncode)
except subprocess.TimeoutExpired as e:
    sys.stdout.buffer.write(e.stdout or b'')
    sys.exit(137)
PYEOF
}

lib_env() {
  export TMPD="$RDIR/t$1"; mkdir -p "$TMPD"; chmod 0700 "$TMPD"
  export HOST=127.0.0.1 CA=/nonexistent-ca.crt LOG="$RDIR/log$1" PASS=0 FAIL=0
  export PW_IN=/dev/stdin
  : > "$LOG"
}

echo "--- R1: empty stdin -> ask_pw returns 2 promptly (not hang)"
lib_env 1
: > "$RDIR/in1"
with_deadline 5 "$RDIR/in1" bash -c '. "$0"; ask_pw ghost1' "$LIB"; EC=$?
[ "$EC" -eq 2 ] && rok "R1 EOF->2 (exit=$EC)" || rfail "R1 exit=$EC (want 2; 137=HANG)"

echo "--- R2: opts_for without cached password -> error, no file"
lib_env 2
: > "$RDIR/in2"
with_deadline 5 "$RDIR/in2" bash -c '. "$0"; opts_for ghost2 >/dev/null' "$LIB"; EC=$?
if [ "$EC" -ne 0 ] && [ ! -e "$RDIR/t2/opts-ghost2" ]; then rok "R2 uncached->error exit=$EC, no file";
else rfail "R2 exit=$EC file=$([ -e "$RDIR/t2/opts-ghost2" ] && echo yes || echo no)"; fi

echo "--- R3: cached password -> opts file has expected structure"
lib_env 3
printf 'fakepw-R3-line\n' > "$RDIR/in3"
with_deadline 5 "$RDIR/in3" bash -c '
  . "$0"
  ask_pw r3user || exit 3
  P="$(opts_for r3user)" || exit 4
  [ "$(grep -c "^-h 127.0.0.1$" "$P")" -eq 1 ] || exit 5
  [ "$(grep -c "^-u r3user$" "$P")" -eq 1 ] || exit 6
  [ "$(grep -c "^-P " "$P")" -eq 1 ] || exit 7
  exit 0' "$LIB"; EC=$?
[ "$EC" -eq 0 ] && rok "R3 opts file structure OK" || rfail "R3 exit=$EC"

echo "--- R4: subshell assignment does not leak to parent (why parent prompting)"
lib_env 4
: > "$RDIR/in4"
with_deadline 5 "$RDIR/in4" bash -c '
  . "$0" >/dev/null 2>&1
  ( PW_subshell_only="x" )
  [ -z "${PW_subshell_only:-}" ] || exit 8
  exit 0' "$LIB"; EC=$?
[ "$EC" -eq 0 ] && rok "R4 subshell does not leak" || rfail "R4 exit=$EC"

echo "--- R5: short input (1 line, 2 users) -> first OK, second EOF=2"
lib_env 5
printf 'only-one-line\n' > "$RDIR/in5"
with_deadline 5 "$RDIR/in5" bash -c '
  . "$0" >/dev/null 2>&1
  ask_pw first5 || exit 9
  ask_pw second5 && exit 10
  [ "$?" -eq 2 ] || exit 11
  exit 0' "$LIB"; EC=$?
[ "$EC" -eq 0 ] && rok "R5 partial input handled" || rfail "R5 exit=$EC"

echo "--- summary: RPASS=$RPASS RFAIL=$RFAIL"
exit $RFAIL
