#!/bin/bash
# mqtt-lib.sh — DEFINITIONS ONLY. Safe to source (no top-level executable code).
# Password handling rules:
#  - ask_pw caches per-user passwords in the CALLER shell (never inside $()).
#  - EOF/short input -> ask_pw returns 2; opts_for and callers must propagate
#    the failure instead of invoking MQTT clients.
#  - Passwords live in shell memory + 0600 temp files only. Never log them.
# Requires caller to set: TMPD (0700 dir), HOST, CA, LOG, PASS, FAIL.

ask_pw() {  # ask_pw <user>: prompt once in caller shell; 2 on EOF/empty
  local u="$1"
  local var="PW_$u"
  local cur=""
  eval "cur=\"\${$var:-}\""
  if [ -n "$cur" ]; then return 0; fi
  local p1=""
  if ! IFS= read -r p1 <"$PW_IN"; then
    echo "ERROR: input exhausted while reading password for '$u'" >&2
    return 2
  fi
  if [ -z "$p1" ]; then
    echo "ERROR: empty password for '$u'" >&2
    return 2
  fi
  eval "$var=\"\$p1\""
  p1=""
  return 0
}

opts_for() {  # opts_for <user>|ANON [wrongpw]: 0600 opts file; never prompts
  local u="$1"
  if [ -z "$u" ]; then echo "ERROR: opts_for called without user" >&2; return 1; fi
  local f="$TMPD/opts-$u"
  { echo "-h $HOST"; echo "-p ${PORT:-8883}"; echo "--cafile $CA"; echo "-V mqttv5"; } > "$f"
  if [ "$u" != "ANON" ]; then
    if [ "${2:-}" = "wrongpw" ]; then
      { echo "-u $u"; echo "-P __WRONG__"; } >> "$f"
    else
      local pw=""
      eval "pw=\"\${PW_$u:-}\""
      if [ -z "$pw" ]; then
        echo "ERROR: no cached password for '$u' (call ask_pw first)" >&2
        rm -f "$f"
        return 1
      fi
      { echo "-u $u"; printf -- '-P %s\n' "$pw"; } >> "$f"
      pw=""
    fi
  fi
  chmod 0600 "$f"
  printf '%s' "$f"
  return 0
}

say()  { echo "$@" | tee -a "$LOG"; }
verdict() {  # verdict <name> <0=PASS|1=FAIL> <evidence>
  if [ "$2" -eq 0 ]; then PASS=$((PASS+1)); say "PASS  $1 -- $3";
  else FAIL=$((FAIL+1)); say "FAIL  $1 -- $3"; fi
}

blog() { docker logs "${BROKER_CONTAINER:-mypet-mqtt}" 2>&1 | tail -n +"$1"; }  # broker lines since mark
mark() { docker logs "${BROKER_CONTAINER:-mypet-mqtt}" 2>&1 | wc -l | tr -d '[:space:]'; }  # no padding: BSD tail chokes on 'tail -n +  142'
# NOTE: a former helper `denied_pub()` was removed (F-23): it was never called
# and matched the DEBUG string 'Denied PUBLISH', so it could only ever report 0.
# Publish denials are asserted from the MQTT v5 reason code returned to the
# client (see mqtt-test.sh) plus the broker log, never from a DEBUG string.
