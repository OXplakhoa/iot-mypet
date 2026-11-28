# Review prompt — Port A Lịch sử cân

You are the independent Review session for IoT MyPet. Work read-only. Do not
start Node-RED, the broker, a tunnel, Wokwi, or Docker containers. Do not read
secrets or private credentials. Do not edit flow/candidate, commit, or push.
Do not message other sessions; the human will relay your report.

## Context

The human approved Hướng C and asked for **Port A**: restyle the existing
aggregate history table for readability, no schema change, before Port B
(source + range-rows). A stage render with the real one-cycle testbed DB was
captured; production is not promoted.

Read:

- .agent/tasks/upgrade-mass-history-20261024/PORTA_UI_REPORT.md
- evidence/PORTA_STAGE_EVIDENCE.json
- prototypes/mypet-warm-tech-stage2/FONT_CHECK.md
- evidence/portA-stage-history-20261027.jpg
- evidence/portA-stage-tables-20261027.jpg

## Artifacts / pins

- work/hooks-stage-20261026/real-flows-range-ui-fixed-portA.json
  SHA-256 a0e5f7a85c257ec00dc45f6b3dbc9f0ca2c8804c7fed6fdb855508bec701b346
- work/portA-20261027/apply-portA.py
  SHA-256 9c83373342a7a5f635a4009ed5f66c7ba0c61c7954b5cf2a758bf4ad3a318afd
- stage flow work/portA-20261027/stage-flows-portA.json
  SHA-256 702dc4490d60538ff4dbce76a78030b0be600e7e57c26e6a56983dfa90718f7d
- font check prototypes/mypet-warm-tech-stage2/visual-qa/font-check.json
- prototype index prototypes/mypet-warm-tech-stage2/index.html

## Questions

1. Confirm only mp-theme, ui-hist-daily, ui-hist-hourly and fn-hist-ui-result
   differ from the 132-node reviewed base. No SQL, schema, writer, feed,
   schedule, MQTT, broker or topic change.
2. Confirm the daily/hourly templates are valid AngularJS for Node-RED 3.6.6:
   ng-repeat/ng-if/ng-class, number formatting, caption/scope, mobile CSS.
3. Confirm missing grams are NULL -> “—” and are never rendered as 0 g; check
   grams_text, gramsOf, and the summary Hôm nay/7 ngày. Does the summary use
   today’s daily row (VN) rather than all hourly rows?
4. Confirm the date/hour labels use VN +07 with no DST and are stable at
   16:59:59Z/17:00:00Z.
5. Confirm font stack: Avenir Next Regular/Medium/Demi/Bold and
   Georgia/Times/Arial are full for 178 Vietnamese characters; no Iowan/
   Palatino primary; no weight 720/750 that could select Avenir Next Heavy.
6. Does the stage evidence honestly distinguish a UI render seeded from the
   saved real cycle DB from a new E2E run? Any overclaim or missing limitation?
7. Any P1/P2 in readability, accessibility, mobile, or regression to the
   existing batch/stale/error behavior?

## Bounded checks

- Run the static prototype check and font check:
  node prototypes/mypet-warm-tech-stage2/tests/check-prototype.mjs
  python3 prototypes/mypet-warm-tech-stage2/tests/check-fonts.py
- Recompute hashes and diff the four nodes against the base.
- Inspect stage images and report whether the table is readable at desktop and
  whether the summary/table math is consistent.
- No services, no production, no broker, no secret files.

## Output

Write REVIEW_PORTA.md and REVIEW_PORTA_EVIDENCE.json under
.agent/tasks/upgrade-mass-history-20261024/: measured pins, checks rerun,
findings P1/P2/P3, verdict PASS/PASS WITH INFO/FAIL for the Port A candidate.
State explicitly that production, new E2E, real grams and manual acceptance
are outside your evidence.
