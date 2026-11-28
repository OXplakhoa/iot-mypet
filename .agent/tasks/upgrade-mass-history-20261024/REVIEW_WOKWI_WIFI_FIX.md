# REVIEW_WOKWI_WIFI_FIX - independent POST-FIX review (source-level, read-only)
Date: 2026-10-27. Reviewer: independent Review (Muse 1.3 Contributor).
Scope: exact fixed source + pre-fix diff + independent bounded host test
rerun. No broker/network/services, no secrets, no firmware writes, no
Docker, no commit/push, no messaging other sessions. Wokwi actual rerun is
prepared by Control separately; source-level verdict only.
## 0. Pins (self-measured: sha256sum, diff, cmp, grep)
- firmware/pet_feeder_esp32/src/main.cpp: b4c00740...f3f30 MATCHES packet
- simulation/wokwi_v2/sketch.ino: b4c00740...f3f30 MATCHES; cmp: byte-identical
- net_retry.h both copies: 4d405436...983fc50 MATCHES (both paths)
- simulation/wokwi_week2/sketch.ino: 4042376d...b35b518d5daf93 UNCHANGED
- pre-fix hash from packet: 36c00fff...3464a8d07 (copies in pre-fix/)
- diff reviewed: evidence/firmware-wifi-fix.diff (net_retry.h include +
  RetryGate swap in ensureWifi/ensureMqtt; nothing else)
## 1. Fix assessment (exact source, lines as pinned)
ensureWifi now: connected -> reset + return; otherwise single gate
wifiRetry.shouldAttempt(millis(), 5000) with NO status exception (old
WL_IDLE bypass removed). ensureMqtt now: own gate mqttRetry with
independent clock; not-connected MQTT -> reset+return; WiFi down -> reset
MQTT gate + return (immediate attempt after re-link, never inherits WiFi
clock). Raw diff shows lastNetRetryMs eliminated from both (grep: zero
hits). net_retry.h is pure uint32_t arithmetic, no Arduino dependency,
default-constructed gates start unattempted so boot/disconnect first try is
immediate. This answers all four review questions YES except Q2 nuance
below.
Regression call-chain verified by reading loop(): ensureWifi runs every
iteration but is now gate-throttled; connected branch gates MQTT; MQTT
syscalls (poll/drain/telemetry) remain inside the FEEDING exclusion
(C-B05/F-05/F-17 held: no connect/poll/publish while FEEDING).
## 2. Independent bounded host rerun (own /tmp build, production header)
Compiled the shipped wifi-retry-test.cpp against the pinned production
net_retry.h with Apple clang++ 17 (-Wall -Wextra -Werror) in
/tmp/mypet-review-20261027: PASS 16/16, failures 0, wifi_begins_60s 13,
mqtt_connects 3 - exact match to packet expectation incl. legacy-bypass
discriminator, 60 s storm bound, immediate first attempt, 5 s spacing,
reset-on-connect, immediate post-disconnect, separate MQTT clock,
rollover. ALSO independently strengthened the one gap the task names:
wraparound 32-bit Arduino vs Mac64. sizeof check: ESP32 unsigned long is
32-bit, Mac unsigned long is 64-bit (measured 8), header uses explicit
uint32_t so behavior is identical; supplemental wrap-check forced a 64-bit
timestamp through uint32_t truncation (0xFFFFFF00 -> +4096 blocked,
+5000 allowed) at the real rollover boundary: WRAPCHECK PASS.
## 3. Fresh defect run: safe rejection vs runner readiness (read-only notes)
Control reports the b4c fix now reaches MQTT in real Wokwi; the first stage
auto-trigger fired before NTP sync and was safely rejected (no_time_sync).
Verified in source: handleCommand passes timeSynced into the controller
(main.cpp ~line 363); feed_controller.h kNoTimeSync exists (~line 45) and
the rejection log path (~line 151) is present in BOTH pinned copies;
F-26 comment notes the rejected requestId is NOT consumed. Rejection is
therefore firmware-correct behavior, never a bypass. The too-early trigger
is a runner readiness gap (runner gated on status+telemetry, not
timeSync), owned by Implement runner fix requiring timeSync===true. No
firmware bypass is approved or needed. Regression expectation added:
R-FIX7 runner must require timeSync===true before triggering.
## 4. Stage-runner safety scan (read-only; flagged, not blocking)
S1 (info): run-stage-e2e posts testcmd credential via loopback admin API
into flows_cred.json; acceptable by design for an ephemeral stage userDir,
but every stage tree must be deleted after the run (keep=false default ok).
S2 (low): NODE_ENV production is set for the stage child; harmless here
but keep it out of any production-adjacent config. No PROD-prefix MQTT
references remain: build-stage-flow rewrites iotmypet27/feeder01 to
testbed/feederT1 with hard count checks (5 MQTT nodes, bad-string filter
incl. test.mosquitto.org), stage-only inject enters genuine fn-build-cmd
without clicking production UI. Fix verdict is NOT held for E2E evidence.
## 5. Verdicts
- POST-FIX source review: PASS. Exact gate semantics correct; shared-clock
  eliminated; reset-on-connected safe (rearms flag, never calls begin);
  5 s spacing preserved; FEEDING network exclusion intact; net_retry.h seam
  minimal, pure, host-testable, byte-identical in both sources.
- Independent rerun: 16/16 PASS reproduced + supplemental wrap check PASS.
  W2 untouched. No P1/P2. No MANUAL_PASS.
- Open, non-blocking: Wokwi actual rerun + serial flood absence (Control);
  R-FIX7 runner readiness (timeSync===true) owned by Implement;
  E2E scripts/evidence review is a separate gate, claims not merged here.
## 6. Handoff (Vietnamese)
Control than men - da review xong fix WiFi tren source that, chay lai
16/16 PASS doc lap + kiem wrap-around bo sung PASS. Loi bypass cu da
duoc thay bang cong 5 s cho moi trang thai, tach dong ho MQTT rieng.
Tu choi no_time_sync la firmware dung, loi trigger som thuoc runner
(thieu timeSync), Implement da nhan. W2 nguyen, khong P1/P2, khong
MANUAL_PASS. Cho rerun Wokwi thuc te va evidence E2E rieng. Dung tai day.
