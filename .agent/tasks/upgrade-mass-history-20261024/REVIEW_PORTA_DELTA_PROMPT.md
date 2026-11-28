# Delta Review prompt — Port A P2 closure

You are the independent Review session for IoT MyPet. Work read-only; no
services/broker/production/secrets/edits outside your review files. The human
authorized promotion after Review.

The first Port A Review delivered REVIEW_PORTA.md with PASS WITH INFO and two
P2 conditions. Control applied exactly those closures and needs a delta verdict
before promotion:

1. P2-1 (report baseline): PORTA_UI_REPORT.md now states that the base is the
   132-node UI range flow already reviewed PASS in REVIEW_UI_RANGE_FIX.md
   (6f9581f2…), not the older 126-node base. The 11 range-shell nodes are prior
   work, not new Port A work. The Port A delta is 5 nodes.
2. P2-2 (auto-refresh): hist-ui-tick is restored to repeat 30 s, name
   “history UI refresh 30s”, once true, onceDelay 2. The batch logic was
   already reviewed overlap-safe. No other node changed after the first review.

New candidate pin:

- work/hooks-stage-20261026/real-flows-range-ui-fixed-portA.json
  SHA-256 3012a90f6875d0fafb9f402335308a8d990c89e772f8a867e0fb9b43cf24de7b
- apply script work/portA-20261027/apply-portA.py
  SHA-256 73b78e2ba098a281ec54e2712d382c74b3ccf2ef0a26b62c2258213704496e55
- stage flow work/portA-20261027/stage-flows-portA.json
  SHA-256 e986e8236cf955c2fd6ca13ce99715f62e5aea6a26229604be3a6fe7e613c878

Read:

- .agent/tasks/upgrade-mass-history-20261024/REVIEW_PORTA.md
- .agent/tasks/upgrade-mass-history-20261024/PORTA_UI_REPORT.md
- evidence/PORTA_STAGE_EVIDENCE.json
- candidate source

## Questions

1. Confirm candidate vs base 132 changes only the five nodes
   (mp-theme, ui-hist-daily, ui-hist-hourly, fn-hist-ui-result, hist-ui-tick)
   and that hist-ui-tick is exactly repeat 30 / once true / onceDelay 2 /
   name “history UI refresh 30s”.
2. Confirm the report’s P2-1 correction accurately attributes the 132-node
   base to REVIEW_UI_RANGE_FIX.md PASS and does not claim the range shell is
   Port A work.
3. Confirm restoring 30 s refresh is safe with the existing batch/overlap
   logic and does not change SQL/schema/writer/feed/MQTT/topics or production.
4. Any new P1/P2 introduced by the delta? P3 hourly cap/labels/contrast/
   screen-reader remain known and non-blocking unless you find a concrete
   defect.
5. Is the candidate now ready for promotion under the stated limits
   (production not changed yet; no new E2E; no grams/manual)?

## Output

Write REVIEW_PORTA_DELTA.md and REVIEW_PORTA_DELTA_EVIDENCE.json under
.agent/tasks/upgrade-mass-history-20261024/ with measured pins, checks, and a
clear PROMOTE / DO NOT PROMOTE verdict. Then STOP.
