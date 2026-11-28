# Review prompt — production demo row (Wokwi on production topics)

You are the independent Review session for IoT MyPet. Work read-only. Do not
start/stop services, broker, production, Wokwi, tunnel, or Docker; do not read
secrets; do not edit flow/evidence; do not message other sessions.

## Context

The human approved a production demo with real data. Control ran a Wokwi
simulated ESP32 on the actual production topics (iotmypet27/feeder01/*) through
the production TLS broker. Because the Wokwi RTC is not wall-synced, Control
temporarily added a production-flow clock-align shim for one command, then
restored the exact production flow. The firmware source was unchanged; the
temporary Wokwi build only added a 10 ms loop yield and private credentials.

Read:

- evidence/PRODUCTION_DEMO_ROW_20261027.json
- evidence/CONTROL_PORTA_PROMOTION.json
- evidence/portA-production-live-20261027.jpg
- work/production-demo-20261027/prod-clock-align-flow.json
- work/production-demo-20261027/control-wokwi-production-56329-clock-align.log
- work/hooks-stage-20261026/real-flows-range-ui-fixed.json

## Questions

1. Verify final production flow hash 3012a90f… and 132 nodes; no
   prod-clock-align node remains; temp flow b36d0c10… has 133 nodes and exactly
   that one temporary node/rewire. Confirm production source main.cpp remains
   b4c00740…; temp build deleted; tunnel closed.
2. Verify the accepted/completed command mvq8kebbsuvpi6 and completed cycle in
   the production DB; one rejected expired mvq8hfzp9nc8rt is guard evidence,
   not a completed feed. Confirm dispensed_g null/not_reported and dashboard
   Hôm nay 1 cữ · — · thiếu 1.
3. Is the temporary clock-align honest and disclosed? Does it avoid fake
   DB/ACK, seed, hardware/gram claims? Was the shim removed?
4. Any P1/P2 in the production evidence, secrets/log hygiene, or final flow
   restoration? P3 limitations can be noted.
5. Verdict for the production demo evidence only (not hardware/grams/manual).

## Output

Write REVIEW_PRODUCTION_DEMO.md and REVIEW_PRODUCTION_DEMO_EVIDENCE.json under
.agent/tasks/upgrade-mass-history-20261024/ with measured pins/checks, findings,
and PASS/PASS WITH INFO/FAIL. Then STOP.
