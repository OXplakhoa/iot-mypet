# Review prompt — Port B candidate (per-cycle ledger + source)

You are the independent Review session for IoT MyPet. Work read-only. Do not
start/stop production, broker, DB containers, Node-RED, Wokwi, or tunnel; do not
read secrets; do not edit the candidate; do not message other sessions.

## Context

Step 3A candidate only, not production. Source flow is the production Port A
flow 3012a90f… (132 nodes). Candidate adds a source migration, range-rows query,
writer source binding, a 133-node flow copy, UI mapping/sample and tests.
26/26 temp-DB assertions are claimed PASS. Port B is not deployed.

Read:

- work/portb-20261027/README.md
- work/portb-20261027/history/migration.sql
- work/portb-20261027/history/queries.sql
- work/portb-20261027/history/history-writer.cjs
- work/portb-20261027/flow/build-portb.mjs and portb-flow.json
- work/portb-20261027/tests/run.mjs
- work/portb-20261027/UI_MAPPING.md and ui/UI_SAMPLE.html
- .agent/tasks/upgrade-mass-history-20261024/IMPLEMENT_PORB.md

## Questions

1. Is the source flow exactly 3012a90f… (132 nodes) and candidate exactly +1
   node, with no production flow/DB/container edit?
2. Is migration additive/idempotent enough, preserving legacy rows with NULL
   source? Does range-rows use half-open event time, one row per cycle, include
   rejected/timeout, preserve NULL grams, fallback unknown for missing source,
   and order newest first? Any timezone off-by-one?
3. Does the writer bind source without breaking accepted/terminal logic? Are
   pending/accepted/legacy semantics clear?
4. Do the tests actually run on a temp DB and assert these cases, not only
   static strings? Rerun node tests/run.mjs and report the real result.
5. Is the UI mapping/sample honest about not being deployed? Any P1/P2 that
   would block a future slice?

## Output

Write REVIEW_PORTB.md and REVIEW_PORTB_EVIDENCE.json under
.agent/tasks/upgrade-mass-history-20261024/ with measured pins, rerun result,
findings, and PASS/PASS WITH INFO/FAIL. State explicitly that production
migration/runtime/promotion, hardware and grams are outside evidence. STOP.
