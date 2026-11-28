#!/bin/bash
# Shared test harness for the overnight run (21->22/10/2026).
#
# Rules implemented here (assignment: "every spawned test MUST have an external
# wall-clock limit AND process-group cleanup that works on timeout/interruption"):
#   * every child runs in its OWN process group (perl setpgrp), so we can kill
#     the whole group, not just the direct child;
#   * the wall-clock limit is enforced by the PARENT (not by a sleep/trap inside
#     the child), SIGTERM -> 1s -> SIGKILL on the group;
#   * exit code 124 = timeout, 125 = harness error;
#   * no pkill of node/bash/docker: only the process groups this harness owns.
#
# Public API:
#   deadline_run <secs> <label> [--stdin FILE] -- <cmd> [args...]
#     -> sets LAST_RC, LAST_OUT (stdout+stderr merged), returns the child's rc
#        (124 on timeout).
#   deadline_run_sh <secs> <label> [--stdin FILE] -- <shell string>
#   harness_note <text>            -> append a sanitized line to the case log
#   assert_eq <label> <expected> <actual>
#   assert_contains <label> <needle> <haystack>
#   assert_file <label> <path>
#   assert_mode <label> <path> <mode>
#   assert_no_file <label> <path>

HARNESS_FAILURES=0
HARNESS_CASES=0
# NOTE: this must stay a NON-fatal empty default. If the harness set
# "/dev/null" here, a caller that assigns its own HARNESS_LOG *after* sourcing
# would never win ("${HARNESS_LOG:-...}" does not override a set value), and the
# case log would be silently discarded. Empty means "not configured yet";
# harness_note() only writes when a caller has set it.
HARNESS_LOG="${HARNESS_LOG:-}"

LAST_RC=0
LAST_OUT=""

harness_note() {
  [ -n "$HARNESS_LOG" ] || return 0
  printf '%s\n' "$*" >>"$HARNESS_LOG"
}

_pass() { HARNESS_CASES=$((HARNESS_CASES+1)); printf 'PASS  %s\n' "$1"; harness_note "PASS  $1"; }
_fail() {
  HARNESS_CASES=$((HARNESS_CASES+1)); HARNESS_FAILURES=$((HARNESS_FAILURES+1))
  printf 'FAIL  %s\n' "$1"; harness_note "FAIL  $1"
}

assert_eq() {  # assert_eq <label> <expected> <actual>
  if [ "$2" = "$3" ]; then _pass "$1 ($2)"; else _fail "$1 (expected='$2' actual='$3')"; fi
}

assert_contains() {  # assert_contains <label> <needle> <haystack>
  case "$3" in
    *"$2"*) _pass "$1" ;;
    *) _fail "$1 (missing '$2' in: $(printf '%s' "$3" | head -c 400))" ;;
  esac
}

assert_not_contains() {
  case "$3" in
    *"$2"*) _fail "$1 (unexpectedly found '$2')" ;;
    *) _pass "$1" ;;
  esac
}

assert_file() {
  if [ -f "$2" ]; then _pass "$1"; else _fail "$1 (missing file: $2)"; fi
}

assert_no_file() {
  if [ -e "$2" ]; then _fail "$1 (file should not exist: $2)"; else _pass "$1"; fi
}

assert_mode() {  # assert_mode <label> <path> <expected mode>
  local m=""
  m="$(stat -f '%Lp' "$2" 2>/dev/null || stat -c '%a' "$2" 2>/dev/null)"
  if [ "$m" = "$3" ]; then _pass "$1 ($m)"; else _fail "$1 (expected mode $3, got '$m' for $2)"; fi
}

assert_dir() {
  if [ -d "$2" ]; then _pass "$1"; else _fail "$1 (missing dir: $2)"; fi
}

deadline_run() {  # deadline_run <secs> <label> [--stdin FILE] -- <cmd> [args...]
  local secs="$1" label="$2"; shift 2
  local stdin_file=""
  if [ "${1:-}" = "--stdin" ]; then stdin_file="$2"; shift 2; fi
  [ "${1:-}" = "--" ] && shift
  if [ $# -eq 0 ]; then LAST_RC=125; LAST_OUT="harness: no command"; return 125; fi

  local out rc waited=0 pid
  out="$(mktemp "${TMPDIR:-/tmp}/harness.XXXXXX")" || { LAST_RC=125; return 125; }

  if [ -n "$stdin_file" ]; then
    perl -e 'setpgrp; exec { $ARGV[0] } @ARGV' -- "$@" >"$out" 2>&1 <"$stdin_file" &
  else
    perl -e 'setpgrp; exec { $ARGV[0] } @ARGV' -- "$@" >"$out" 2>&1 </dev/null &
  fi
  pid=$!

  while kill -0 "$pid" 2>/dev/null; do
    if [ "$waited" -ge "$secs" ]; then
      kill -TERM "-$pid" 2>/dev/null
      sleep 1
      kill -KILL "-$pid" 2>/dev/null
      wait "$pid" 2>/dev/null
      LAST_RC=124
      LAST_OUT="$(cat "$out")"
      rm -f "$out"
      harness_note "TIMEOUT ${secs}s: $label"
      printf 'TIMEOUT %ss: %s\n' "$secs" "$label" >&2
      return 124
    fi
    sleep 1
    waited=$((waited+1))
  done
  wait "$pid"; rc=$?
  LAST_OUT="$(cat "$out")"
  rm -f "$out"
  harness_note "exit=$rc  $label"
  LAST_RC=$rc
  return $rc
}

deadline_run_sh() {  # deadline_run_sh <secs> <label> [--stdin FILE] -- <shell string>
  local secs="$1" label="$2"; shift 2
  local stdin_file=""
  if [ "${1:-}" = "--stdin" ]; then stdin_file="$2"; shift 2; fi
  [ "${1:-}" = "--" ] && shift
  deadline_run "$secs" "$label" ${stdin_file:+--stdin "$stdin_file"} -- /bin/bash -c "$1"
}

harness_summary() {  # harness_summary -> exit code (0 = all passed)
  printf '\n---- harness: %s case(s), %s failure(s)\n' "$HARNESS_CASES" "$HARNESS_FAILURES"
  harness_note "---- harness: $HARNESS_CASES case(s), $HARNESS_FAILURES failure(s)"
  [ "$HARNESS_FAILURES" -eq 0 ]
}
