You are the independent Review session for IoT MyPet in `/Users/khoado/Documents/ChatGPT/IoT_MyPet`. Read AGENTS.md, SOURCE_OF_TRUTH.md, `.agent/tasks/deadline-2026-10-22/PLAN.md`, the lecturer workbook, current STATUS/REVIEW and evidence first. The user coordinates the sessions; do not message or create other sessions. Do not change Implement files, service state, firmware, shared decisions or status. No commit/push.

FIRST checkpoint: independently audit the baseline and acceptance criteria while Implement prepares its audit. Write only `.agent/tasks/deadline-2026-10-22/REVIEW_BASELINE.md`.

The confirmed target for Thursday 22 October 2026 is a real firmware-in-Wokwi E2E demo through MQTT, Node-RED and dashboard, a three-part design, and a detailed BOM for future hardware. Nothing has been purchased; physical hardware is not required by that date. Do not confuse the temp/humid coursework flows recorded on 17 October with a verified MyPet implementation. Read-only checks are permitted; no actuator commands during the baseline audit. Never expose secrets/hashes.

Produce a compact acceptance matrix for:
- Reuse of the user's existing local Node-RED and MQTT CLI. Verify the CLI identity/version and separate broker/CLI checks from Node-RED integration and actual firmware E2E evidence; do not infer installation failure from restricted tool access.
- Uplink from simulated HC-SR04 through actual ESP32 firmware to dashboard, including validity and freshness.
- Dashboard command and scheduler independently producing exactly one servo cycle in Wokwi with correlated device ACK; no grams claim from servo timing alone.
- Low-food alert/recovery, sensor fault/feed rejection, busy, duplicate/expired/malformed/retained commands, reconnect, offline/stale data, timeout and restart/no catch-up behavior. Identify which failure modes are required versus additional resilience proposals.
- Three-part design consistent with source/flow/topic map and mapping to four IoT layers; editable source plus readable output.
- BOM completeness: correct component variants, power/wiring/connectors, mounting layout, screws/nuts/washers/spacers by position, included accessories, installed versus purchase/spare quantities, missing dimensions, current price evidence and arithmetic. No definitive fit claims from unmeasured dimensions.
- Submission evidence: source, simulation project, flow export, topic/payload map, diagrams, setup steps, test report and normal/error video.

Separate executed checks, existing evidence, expected behavior, proposals and Not run. Flag stale/conflicting documentation with exact paths. No implementation checkpoint has yet been assigned for acceptance: baseline review is not implementation PASS. For later review require an immutable snapshot plus SHA-256 manifest (workspace currently has no Git repository), then report findings against that exact snapshot; changed files need a delta review. For each finding give severity, trigger, evidence, consequence and test to close it. Manual acceptance belongs to the user. Return the baseline report and the highest-risk questions for Control.
