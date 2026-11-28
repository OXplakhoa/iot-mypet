#!/bin/bash
# Regression for the mqtt-test.sh PRODUCTION GUARD (P3-3 / F-14).
#
# It proves that the destructive cases are refused against a production-like
# target, WITHOUT starting, stopping, restarting or killing any container and
# without writing to any topic:
#   * the guard's decision is a PURE function of the target's properties
#     (container name, mypet.disposable label, compose project label, root),
#     so it is exercised here with a fake target description;
#   * the script itself is only ever asked to REFUSE (it exits before any MQTT
#     client is invoked and before any password is read).
#
# No broker is started, no container is created, no real topic is written.
# Budget: <= 120 s.
set -u

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
GUARD="$REPO_ROOT/mosquitto/scripts/mqtt-test.sh"
HARNESS="$SCRIPT_DIR/lib/harness.sh"

if [ ! -f "$GUARD" ]; then
  echo "ERROR: guard script not found: $GUARD" >&2
  exit 2
fi

# --- shared harness ----------------------------------------------------------
# The shared harness is REQUIRED (it provides the external wall-clock limit and
# the process-group cleanup). Its API is:
#   deadline_run <secs> <label> -- <cmd> [args...]
#   assert_eq        <label> <expected> <actual>
#   assert_contains  <label> <needle> <haystack>
#   harness_summary                                   -> exit code = failures
if [ ! -f "$HARNESS" ]; then
  echo "ERROR: shared harness not found: $HARNESS" >&2
  exit 2
fi
# shellcheck disable=SC1091
. "$HARNESS"
HARNESS_LOG="${HARNESS_LOG:-$SCRIPT_DIR/logs/test-mqtt-guard.log}"
mkdir -p "$(dirname "$HARNESS_LOG")"

# The harness assertions are used directly (no local wrappers), so the verdict
# counters of the harness and the exit code always agree.

TMPD="$(mktemp -d 2>/dev/null || echo /tmp/mqtt-guard-test.$$)"
mkdir -p "$TMPD"
cleanup() {
  rm -f "$TMPD/guard-pure.sh"
  rmdir "$TMPD" 2>/dev/null || true
}
trap 'cleanup' EXIT INT TERM

echo "== mqtt-test.sh production guard (P3-3 / F-14) =="
echo "   guard script: $GUARD"

# ---------------------------------------------------------------------------
# 1. The script REFUSES the production target without the override flag.
# ---------------------------------------------------------------------------
deadline_run 20 "guard refuses the production target" -- \
  "$GUARD" --container mypet-mqtt --allow-destructive --only T13a
OUT="$LAST_OUT"
EC="$LAST_RC"
if [ "$EC" -ne 0 ]; then NONZERO=yes; else NONZERO=no; fi
assert_eq "the production target is refused with a non-zero exit (exit=$EC)" "yes" "$NONZERO"
assert_contains "the refusal names the override flag" "--i-know-this-restarts-the-broker" "$OUT"
assert_contains "the refusal names the ownership condition" "mypet.disposable=true" "$OUT"
assert_contains "the refusal prints the isolated command line" "isolated run" "$OUT"

# ---------------------------------------------------------------------------
# 2. The override flag does NOT bypass the ownership check: a target that is
#    still not disposable is refused anyway (the two checks are independent).
# ---------------------------------------------------------------------------
deadline_run 20 "guard refuses even with the override flag" -- \
  "$GUARD" --container mypet-mqtt --allow-destructive \
  --i-know-this-restarts-the-broker --only T13a
OUT2="$LAST_OUT"
EC2="$LAST_RC"
if [ "$EC2" -ne 0 ]; then NONZERO2=yes; else NONZERO2=no; fi
assert_eq "with the override flag a non-disposable target is still refused (exit=$EC2)" "yes" "$NONZERO2"
assert_contains "the ownership check is real: the disposable label is required" "mypet.disposable=true" "$OUT2"
assert_contains "the production container name is refused" "production broker name" "$OUT2"

# The refusal happens BEFORE any MQTT traffic, any password prompt and any
# destructive operation.
if printf '%s' "$OUT2" | grep -qi 'password'; then PW=yes; else PW=no; fi
assert_eq "the guard refuses before any password is read" "no" "$PW"
if printf '%s' "$OUT2" | grep -q 'DESTRUCTIVE CASE'; then RAN=no; else RAN=yes; fi
assert_eq "no destructive case was started" "yes" "$RAN"

# ---------------------------------------------------------------------------
# 3. The guard DECISION is a pure function of the target's properties: a fake,
#    disposable container owned by this run is ACCEPTED. No container is
#    created and no broker is started for this check.
# ---------------------------------------------------------------------------
sed -n '/# >>> GUARD_PURE_BEGIN/,/# >>> GUARD_PURE_END/p' "$GUARD" > "$TMPD/guard-pure.sh"
if [ ! -s "$TMPD/guard-pure.sh" ]; then
  echo "FAIL  the pure guard section could not be extracted from $GUARD" >&2
  _fail "the pure guard section could not be extracted from the guard script"
else
  # shellcheck disable=SC1091
  . "$TMPD/guard-pure.sh"
  if command -v guard_target_reasons >/dev/null 2>&1; then
    # fake DISPOSABLE container, right compose project label, isolated root
    guard_target_reasons mypet-mqtt-test true mypet-mqtt-test mypet-mqtt-test 0 >/dev/null
    RC=$?
    assert_eq "the guard accepts a fake disposable container owned by this run" "1" "$RC"
    REASONS="$(guard_target_reasons mypet-mqtt-test true mypet-mqtt-test mypet-mqtt-test 0)"
    assert_eq "the accepted target produces no refusal reason" "" "$REASONS"

    # same container, but NOT disposable -> refused
    guard_target_reasons mypet-mqtt-test false mypet-mqtt-test mypet-mqtt-test 0 >/dev/null
    RC=$?
    assert_eq "the guard refuses a fake container without the disposable label" "0" "$RC"
    REASONS="$(guard_target_reasons mypet-mqtt-test false mypet-mqtt-test mypet-mqtt-test 0)"
    assert_contains "the refusal names the missing disposable label" "mypet.disposable=true" "$REASONS"

    # compose project label mismatch -> refused
    REASONS="$(guard_target_reasons mypet-mqtt-test true other-project mypet-mqtt-test 0)"
    assert_contains "a compose project mismatch is refused" "compose project label" "$REASONS"

    # production container name -> refused
    REASONS="$(guard_target_reasons mypet-mqtt true mypet-mqtt mypet-mqtt 0)"
    assert_contains "the production container name is refused" "production broker name" "$REASONS"

    # production private root + not disposable -> refused
    REASONS="$(guard_target_reasons mypet-mqtt-test false mypet-mqtt-test mypet-mqtt-test 1)"
    assert_contains "the production private root is refused" "production private root" "$REASONS"

    # the decision function must not contain any docker side effect
    if grep -qE 'docker[[:space:]]+(restart|kill|stop|start|rm|run)' "$TMPD/guard-pure.sh"; then
      PURE_DOCKER=1
    else
      PURE_DOCKER=0
    fi
    assert_eq "the guard decision function has no docker side effect" "0" "$PURE_DOCKER"
  else
    echo "FAIL  guard_target_reasons is missing from the pure guard section" >&2
    _fail "the pure guard section could not be extracted from the guard script"
  fi
fi

# ---------------------------------------------------------------------------
# 4. The help text warns about the destructive risk and names the override.
# ---------------------------------------------------------------------------
deadline_run 10 "read the help text" -- "$GUARD" --help
HELP="$LAST_OUT"
assert_contains "the help text names the override flag" "--i-know-this-restarts-the-broker" "$HELP"
assert_contains "the help text warns about the SIGKILL case" "SIGKILL" "$HELP"
assert_contains "the help text warns that the broker cannot send its Last Will" "Last Will" "$HELP"
assert_contains "the help text warns about the restart case" "RESTARTS" "$HELP"

harness_summary
