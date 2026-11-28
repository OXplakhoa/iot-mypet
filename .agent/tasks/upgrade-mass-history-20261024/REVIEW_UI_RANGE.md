# REVIEW_UI_RANGE — Independent review: date-range + query-error-banner delta
Date: 2026-10-26. Reviewer: independent Review (Muse 1.3 Contributor).
Scope: UI date-range/error-banner delta only, read-only. Bounded source +
function tests on /tmp copies. No broker, no network/services, no secrets,
no Docker mutations, no feed, no source fixes, no commit/push,
no messaging other sessions.
## 0. Pins (self-measured via sha256sum + jq)
- before: work/hooks-stage-20261026/real-flows-before-range-ui.json
  SHA-256 0cae36813e89454a87849dc1f61d8e7c691ce218f997951c2ca9e68074f11ba4,
  126 nodes
- after: work/hooks-stage-20261026/real-flows-range-ui-final.json
  SHA-256 d3bd502e036217a2e84970b73d42031b01ae4d074fb267d1743f9b55bba446b3,
  132 nodes
- intermediate (superseded, provenance only):
  work/hooks-stage-20261026/real-flows-range-ui.json, SHA-256
  ad26efe770efae8d3f04a7da7c727c7ef45385acd42971dfe3aacf642b17bb91
- tabs (unchanged, 3): flow_01, MyPet (7f3a1b2c9d4e5f61), MyPet History
- CONTROL docs read: CONTROL_UI_RANGE_WOKWI.md +
  CONTROL_UI_RANGE_WOKWI_EVIDENCE.json (pins match self-measured)
- parent verdict: REVIEW_UI.md (f08038ab), UI-F1 P3 (failed query round
  silent) is the defect this delta addresses
## 1. Delta (before -> after)
Added 6 nodes, removed 0:
- fn-hist-setrange (function, outputs 0, wires [])
- fn-hist-range-query (outputs 2, wires [[hist-writer],[ui-hist-error]])
- ui-hist-error (ui_text, label Trang thai doc lich su, wires [])
- ui-hist-from, ui-hist-to (ui_date_picker, topics hist-from/hist-to)
- ui-hist-range-btn (ui_button Xem khoang -> fn-hist-range-query)
Modified 4 nodes (every other id byte-identical by id-diff):
- fn-hist-query: +1 line flow.set histRangeActive false at top
- fn-hist-ui-result: 5 -> 6 outputs; fail path returns banner on 6th output,
  all success paths append banner-clear payload on 6th output
- hist-ui-tick: repeat 30 -> once-only (no more 30 s auto-refresh overwrite)
- ui-hist-refresh: label Lam moi thong ke -> Lam moi 7 ngay (reset default)
Unchanged: hist-writer config (queueCapacity 2, maxAttempts 3, backoffMs 20,
allowTestHooks false), SQL text (half-open >= start AND < end, +25200 VN
bucketing), no stage/sreal nodes added. Two stage/test-ish id hits are
pre-existing and untouched: mqtt-broker test.mosquitto.org, ui_button
btn-testsched. Added 6 nodes scanned clean for secret patterns.
## 2. Bounded function tests (copies in /tmp, stubbed flow/node/timers)
- T1 wiring: parser 6 outputs map 1:1 daily/hourly/today/week/unknown/error;
  range-query output1 -> writer, output2 -> error-clear; setrange sink 0 outputs
- T2 setrange + range-query: valid from/to stored; bad payload/topic ignored;
  25-26/10 -> start VN-midnight 25/10, end VN-midnight 27/10 (range/daily/
  unknown, flag true, error cleared); reversed 26,25 identical; single day
  [26,27); missing/invalid -> todayStart default; oversized 2020-2026
  (2491 days) accepted no cap; from=0 stored valid; midday inputs un-floored
- T3 parser routing: all 4 prefixes map to correct outputs; label prefix
  follows live flag; fail (ok!==true, incl. missing error) -> nulls + banner;
  malformed rows -> null no crash; unknown prefix -> null
- T4 batch/flag/tick: one ts per batch shared; parser matches prefix only;
  range batch has NO hourly; tick once-only; default resets flag
- T6 full modified-node diff; T10 writer config + only UI fns produce query
  actions; T11 func equality except reset line
- No broker/network/services/secrets/Docker/runtime writes; production untouched
## 3. Focus findings
(a) Inclusive VN dates -> half-open UTC: CORRECT for midnight inputs.
start=min(from,to), end=max+86400000 gives [00:00 D1 VN, 00:00 D2+1 VN),
matching SQL half-open filters. Verified 25-26/10, reversed, single-day,
missing-default. Assumption: picker emits local-midnight ms (browser in VN);
not row-proven here (DB 0/0). INFO (R-UI5).
(b) Reversed normalized via min/max. Verified correct. Acceptable.
(c) R-UI1 (P3): no lower bound / no max span. from=0 stored valid;
2491-day span accepted end-to-end (writer only checks safe-int + end>start).
Unbounded read scan as DB grows; no write/feed risk. Fix: reject
non-positive, cap span (e.g. 62/93 days) with banner.
(d) Missing/invalid pickers silently default to todayStart; intermediate
Chon-du guard removed in final. CONTROL documents default as intended.
Display-only. INFO (R-UI4).
(e) Non-midnight values not floored to day. Pickers normally emit midnight.
INFO.
(f) Stale display after failed query: FIXED (parent UI-F1 CLOSED). Fail ->
nulls + banner with log line; every success clears banner. Verified T3.
(g) R-UI2 (P3) concurrency mixing: parser routes by prefix only, ts suffix
ignored; histRangeActive is global read at arrival time. Overlapping batches
(rapid double-click / refresh-during-range, ~1.5-2 s flight from 500 ms
stagger) interleave: late default results render under Khoang da chon and
vice versa. Writer serializes (capacity 2), no corruption; display-only
mislabel. Fix: per-batch id check, in-flight disable, blank-or-include hourly.
(h) Safe parser output routing: CORRECT with noted scope gap. 6 outputs
wired 1:1. setrange sink stores flow context only. range-query output1 ->
writer, output2 -> immediate error-clear; per-query send routes correctly.
(i) R-UI3 (P3/INFO): hourly table not refreshed in range mode (range batch
sends range/daily/unknown only); hourly + Hom nay retain previous values
while summary says Khoang da chon. Fix: include hourly or clear hourly.
(j) Queue/validation: 3 queries per range batch vs 4 default, same 500 ms
spacing under capacity 2: no new overflow. end>start always for finite
inputs. Truly invalid ranges reach VALIDATION -> ok:false -> parser banner.
## 4. Findings table
- R-UI1 (P3): unbounded span + epoch-zero accepted. Fix: bound + cap + banner.
- R-UI2 (P3): concurrency mixing via prefix-only routing + arrival-time flag.
  Fix: batch-id check + in-flight disable.
- R-UI3 (P3/INFO): hourly table stale in range mode. Fix: include/blank hourly.
- R-UI4 (INFO): missing/invalid pickers silently default to today. Optional.
- R-UI5 (INFO): no floor-to-VN-midnight; picker-epoch row-level unproven.
No P1/P2. No feed/schedule/SQL/writer/firmware touched. No secrets added.
## 5. Verdicts
- UI range delta source/function: PASS WITH P3s + INFOs. Half-open mapping,
  reversed normalization, fail-banner fix, tick/refresh discipline, safe
  routing verified on temp copies. Open items display-only/robustness.
- Parent UI-F1 (failed query round silent): CLOSED by this delta.
- NOT TESTED: Wokwi feed, real feed/hardware, grams, UI auth/LAN/phone,
  production runtime visual, auth-front dashboard. No MANUAL_PASS.
  Wokwi evidence review pending separate handoff per Control.
## 6. Handoff (Vietnamese)
Control than men — Review UI range xong tren ban sao, khong cham production,
khong broker/mang/dich vu, khong secret. Pins: truoc 0cae3681 (126 node),
sau d3bd502e (132 node, +6/0 xoa). Dung half-open VN, dao ngay chuan hoa,
loi query hien banner va tu xoa (dong UI-F1 cu), bo auto-refresh 30 s.
Con 3 P3 hien thi-only + 2 INFO. Khong P1/P2, khong dung feed/SQL/writer.
Feed that/Wokwi/UI-auth chua test, khong MANUAL_PASS. Cho evidence Wokwi.
Dung tai day.
