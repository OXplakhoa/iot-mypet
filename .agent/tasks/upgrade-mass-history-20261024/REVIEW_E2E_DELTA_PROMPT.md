# Review prompt — Wokwi E2E harness delta (27/10/2026)

You are the independent Review session. The user will paste this prompt; do not
message other sessions. Work read-only against the files below. Do not start
Node-RED, the broker, a tunnel, a Wokwi simulation, MQTT clients, or Docker
containers. Do not read secrets or private credential files. Do not edit
production files, commit, or push.

## Context

Control reports a Wokwi testbed E2E PASS (30/30 checks) and two harness changes
made after the approved UI/firmware reviews. Your job is to verify that the
harness delta is stage-only, that it does not weaken the firmware guard or leak
into production, and that the PASS evidence is internally consistent.

Read first:

- .agent/tasks/upgrade-mass-history-20261024/CONTROL_WOKWI_E2E_PASS_20261027.md
- .agent/tasks/upgrade-mass-history-20261024/CONTROL_WOKWI_CLOCK_DIAG_20261027.md
- work/wokwi-e2e-20261026/README.md

## Artifacts to review

- work/wokwi-e2e-20261026/build-stage-flow.mjs — SHA-256 40dc01c8c5fd6d54de5078da96a0f785915cbc1ad3313084b4faa4793e1f0627
- work/wokwi-e2e-20261026/run-stage-e2e.mjs — SHA-256 95c0270f5f2b405ccf05567b9b196826a6019e27e588e4f8b148d7a29203e665
- work/wokwi-e2e-20261026/evidence/wokwi-cycle-20261027-1005-align-final.json — 7d145a41… (primary PASS)
- work/wokwi-e2e-20261026/evidence/control-wokwi-20261027-1005-align-final.log — 0f087063…
- work/wokwi-e2e-20261026/evidence/wokwi-cycle-20261027-0959-align-pass2.json — 8a2a4ed5… (second full PASS)
- work/wokwi-e2e-20261026/evidence/control-wokwi-20261027-55013-diag.log and …-55013-settle45.log (negative expired runs)

## Questions to answer with evidence

1. Is the new `stage-clock-align` node inserted only in the stage copy? Does
   the production flow remain 132 nodes with source hash 6f9581f2…? Does the
   default (no `--clock-align`) still produce 118 stage nodes?
2. Does the align node leave `fn-build-cmd`, `fn-ack`, the SQL writer, feed
   nodes, schedules and MQTT topics unchanged? Does the stage JSON grow only by
   that one node (119) with the expected wiring?
3. Is the boot estimate (`lastStatus.at - uptimeS`) sound given the evidence,
   and is the resulting `issuedAt` within the firmware's skew/TTL window?
   Could a stale `lastStatus` produce a wrong or unsafe timestamp?
4. Is the firmware guard/TTL/skew constant untouched in both source copies?
   Does the evidence keep the negative `expired` runs as proof the gate works?
5. Does `readContext` correctly unwrap Node-RED 5.0.8 context values without
   hiding a failure? Does the `history UI result` log-match accept the new
   label without masking a missing query?
6. Are the 30 checks consistent with the DB row, ACK sequence, UI batch lines,
   and the claimed limits? Any overclaim (grams, hardware, NTP, MANUAL_PASS)?
7. Is the testbed ACL change limited to testbed topics for `testcmd`, with no
   production grant? Is the recorded hash correct?

## Suggested bounded checks (no services)

- Run the builder twice in a temp Node process (no writes in production):
  default → 118 nodes; `clockAlign: true` → 119 nodes; compare node id sets,
  wiring, and production files untouched.
- Run any existing harness/function tests that do not need a device.
- Hash the reviewed files yourself; compare with the report and evidence.
- Inspect the evidence JSON: 30 checks, 0 failures, stage 119/132, DB 1/1,
  ACKs accepted→completed, clock_align age, retained-message handling.

## Output

Write `REVIEW_E2E_DELTA.md` and `REVIEW_E2E_DELTA_EVIDENCE.json` under
`.agent/tasks/upgrade-mass-history-20261024/` with: pins you measured, what you
reran, findings (P1/P2/P3), and a verdict PASS / PASS WITH INFO / FAIL for the
harness delta only. State explicitly that runtime UI, real hardware, grams,
real NTP and manual acceptance are outside your evidence.
