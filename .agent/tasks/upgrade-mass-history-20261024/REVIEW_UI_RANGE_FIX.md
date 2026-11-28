# REVIEW_UI_RANGE_FIX - independent delta review (read-only, temp tests)
Date: 2026-10-27. Reviewer: independent Review (Muse 1.3 Contributor).
Scope: candidate 6f9581f2 vs final d3bd502e; bounded temp function tests.
No services, private, secrets, production writes, commits, or model switch.
Firmware source review already PASS; not repeated here.
## 0. Pins (self-measured: sha256sum, jq, cmp, grep)
- candidate: work/hooks-stage-20261026/real-flows-range-ui-fixed.json
  SHA-256 6f9581f26a2a3b1d5dfb43abd5bd64c3c770ad71097c4f6acd2617c9b53f33ab,
  132 nodes (matches UI_RANGE_FIX_READY.json)
- source final: d3bd502e036217a2e84970b73d42031b01ae4d074fb267d1743f9b55bba446b3,
  132 nodes; source before: 0cae36813e89454a87849dc1f61d8e7c691ce218f997951c2ca9e68074f11ba4, 126 nodes
- id sets final vs candidate: identical (diff RC=0); node count unchanged
- unchanged SQL/writer/portal internals verified byte-identical:
  hist-writer, hist-sql-range/daily/hourly/unknown, fn-build-cmd, fn-ack,
  fn-telemetry, btn-feed, sched-morning, sched-evening
- extracted function bodies match candidate funcs byte-for-byte
  (fn-hist-query/range-query/ui-result/setrange extracts in ui-range-fix/)
## 1. Implement packet check (read-only)
UI_RANGE_FIX_READY.json + IMPLEMENT_UI_RANGE_FIX.md read. Implement test
node work/wokwi-e2e-20261026/ui-range-fix/test.mjs rerun independently:
exit 0; test-result.json sha still
01e0b49e5385d256ba9a996c02c6d5f067b86f46ac0269628c4e83de054d224f
(224/224). Rerun wrote same evidence path; content hash unchanged.
Function pins in READY match extracted fn-hist-*.js files (sha256sum).
UI templates today/week/range-btn labels + tooltip + generic empty text
verified in candidate.
## 2. Independent bounded tests (temp copies only, no services)
Harness on /tmp copies of the 4 fn bodies with stubbed flow/node/timers.
- PART1 12/12: VN floors (16:59:59Z stays 25/10, 17:00:00Z flips 26/10),
  non-midnight floored, reversed + single-day half-open, unset/one-sided
  defaults to today, epoch-0/garbage/impossible-date banners, 366d allowed
  (end=start+366d), 367d rejected with 366 banner, setrange empty->null.
- PART2/3: stale/duplicate/wrong-batch dropped; batch-start clears tables
  with loading text; failure latch renders tables empty + texts dash + keeps
  banner (later same-batch success cannot clear; new batch required);
  all-ok renders 4 tables+texts and clears banner; range batch includes
  hourly with Trong khoang label; default keeps Hom nay / 7 ngay labels;
  overlapping old-batch results dropped; out-of-order waits for all 4.
- Old SQL half-open +25200 grouping, writer queueCapacity 2 / 500 ms
  staggering, feed/schedule/MQTT nodes: unchanged (verified byte-identical).
## 3. Findings
- R-UI1 CLOSED: epoch-zero/garbage now bannered; 366d inclusive cap enforced
  (367 rejected). No unbounded scan via UI path.
- R-UI2 CLOSED: monotonic batch counter in requestIds; parser ignores
  stale/duplicate/wrong-batch/out-of-order; atomic render only when all
  expected kinds arrive; recorded mode label (no live-flag relabel).
- R-UI3 CLOSED: range batch adds hourly + Trong khoang label; daily/hourly
  empty text generic.
- R-UI4 CLOSED (documented behavior): unset/one-sided default to today;
  tooltip documents default; silent-default retained by design.
- R-UI5 CLOSED: fixed VN UTC+7 extraction + flooring; no server/browser
  local-time APIs in new logic.
- Residual INFO: stale tables persist only behind explicit error banner +
  dash texts (by design); late overlapping batches dropped, not merged.
- No P1/P2. No feed/SQL/writer/firmware/schedule/MQTT/production touched.
## 4. Wokwi context (Control note, not merged as Review evidence)
Actual Wokwi now wifi+MQTT+NTP success noted by Control. First cmd safely
no_time_sync (firmware-correct rejection, R-FIX7 runner readiness gap owned
by Implement). Second safely expired (simulated clock slower than wall).
Control handles simulator performance via temp build only, no guard bypass.
This UI verdict does not depend on Wokwi evidence.
## 5. Verdict
UI range candidate 6f9581f2: PASS WITH INFO-ONLY residual. Prior R-UI1..R-UI5
closed on source + independent temp tests. No P1/P2.
NOT TESTED: Node-RED runtime render, dashboard visual/auth/LAN/phone,
real feed/hardware, grams, production, MANUAL_PASS. Wokwi rerun separate.
## 6. Handoff (Vietnamese)
Control than men - da review xong UI fix tren ban sao, chay lai test
224/224 PASS + kiem doc lap (concurrent/failure-latch/VN-floor/cap366).
Pins khop, SQL/feed/writer khong doi. Khong P1/P2, khong MANUAL_PASS.
Cho Wokwi rerun va evidence E2E rieng. Dung tai day.
