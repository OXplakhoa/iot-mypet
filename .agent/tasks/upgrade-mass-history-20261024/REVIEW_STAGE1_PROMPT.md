You are the independent Review session for IoT MyPet. Review CHECKPOINT A ONLY: discovery documents, purchasing readiness, measurement/history design, Wokwi plan and UI Stage 1. You are not the Implement session. The human is forwarding this prompt; do not message/create other sessions.

WORKSPACE
/Users/khoado/Documents/ChatGPT/IoT_MyPet

READ FIRST
1. AGENTS.md and SOURCE_OF_TRUTH.md, including the 24 October decisions and role refinement.
2. .agent/tasks/upgrade-mass-history-20261024/TASK.md
3. .agent/tasks/upgrade-mass-history-20261024/IMPLEMENT_STAGE1_PROMPT.md
4. .agent/tasks/upgrade-mass-history-20261024/IMPLEMENT_A.md
5. All seven checkpoint documents under docs/purchase-20261024/:
   PURCHASE_BRIEF.md; SHOPPING_LIST.csv; QUOTE_EVIDENCE.csv; TIN_NHAN_GUI_NGUOI_QUEN.md;
   MEASUREMENT_AND_HISTORY_PLAN.md; WOKWI_PLAN.md; UI_STAGE1.md.
6. The actual user UI brief:
   /Users/khoado/.codex/attachments/c818b0f5-4510-47a7-b1ec-976901321117/Pasted text.txt
7. CONTROL_RESEARCH_A.md and CONTROL_RESEARCH_A_SUPPLEMENT.md in this task directory.
   Treat these as Control research/advisory material, NOT Review conclusions.
8. Current flow/firmware and relevant saved evidence only as needed to test specific claims.
   Consult the lecturer workbook when assignment requirements are material; do not exhaustively re-audit the entire project.

ROLES / AUTHORIZATION
Control owns broad web research, current quotes, official docs and synthesis; Implement owns code/config/flow and execution evidence; you independently check correctness and evidence. Do not repeat broad vendor/reference hunting. Use precise primary-source checks only if a finding depends on it; otherwise record a targeted question for Control.
This checkout has previously reported no Git repository: verify locally, and if absent use exact file hashes, not invented branch/commit identities.
Read-only review. Write ONLY .agent/tasks/upgrade-mass-history-20261024/REVIEW_A.md.
Do not modify product files, checkpoint documents, shared SOURCE/STATUS, purchase files, mock logs or prototype.
Do not install modules, build firmware, run suites requiring services, start Docker/Node-RED/MQTT/DB/tunnel, provision accounts, import flows, publish MQTT, send Telegram, open LAN, purchase, commit or push.
Use lightweight sequential commands: hashes, source reads, CSV/JSON parsing, arithmetic, small read-only checks. No new test harness or long loops. Do not read/print secrets, tokens, private keys or process environments.

PIN THE TARGET
Control observed all seven checkpoint document hashes match IMPLEMENT_A.md, plus current flow and firmware match its source hashes. Independently recheck.
IMPLEMENT_A.md SHA256 at dispatch:
3eaea21f63595a07d8da37954f589c1fa863eb543d18b08b8a8d65145e21be72
Current flow:
e99dea6991a177fc7eec6ebf3a48bf66d815a2be2fe55cbef1bb44b561c6fb23
Current main.cpp:
36c00fff99ce5d68d7b59ee0f848acc4d59f9fc881e6fa0eb0bf0883464a8d07
Record full SHA256 for every reviewed checkpoint document; compare before/after.
SOURCE_OF_TRUTH.md changed after checkpoint A to record the human's role refinement and Control research allocation. It is a live coordination document: identify its current hash and distinguish expected coordination drift from product/document drift.
Control found SHOPPING_LIST.csv = 51 data rows, 17 columns; QUOTE_EVIDENCE.csv = 13 data rows, 10 columns. IMPLEMENT_A's own CSV-count table differs: assess factual reporting consistency without inventing a parser failure.

CONFIRMED USER SCOPE
- Highest priority: usable list to send to a mechanical/IoT acquaintance before shopping next week.
- Budget target approximately 500,000 VND, core functions first; labor/fabrication inclusion and owned components remain unconfirmed.
- ESP32, one hopper targeting 2–2.5 kg dry food, one gate/bowl.
- Add load cell + HX711; metric is grams dispensed into the bowl, NOT grams eaten.
- Hour/day aggregation and chosen date range only. No schedule/portion editing or closed-loop target-gram dispensing this round.
- Laptop-only private authenticated MQTT TLS broker; laptop-off acceptable; existing Node-RED/MQTT CLI/coursework preserved.
- TCP tunnel for Wokwi demo, authenticated same-Wi-Fi phone dashboard, editor loopback.
- W2 remains frozen; any new weighing behavior belongs in a separate slice.
- Original user UI brief says Stage 1 only; no direction approved yet. The interrupted Control prototype is unapproved, incomplete and not acceptance evidence.

REVIEW AREAS

A. Purchasing readiness
Check item completeness, installed/spare/pack counts and arithmetic, alternatives vs additive lines, included accessories, VAT assumptions, in-stock vs out-of-stock vs unknown, historical estimates vs current listed prices, shipping/labor/calibration/fabrication exclusions, and whether a sendable request-for-quote is wrongly framed as final ready-to-order BOM.
Check ESP32 board/header/mounting assumptions; servo exact positional variant, horn and screw compatibility; load-cell capacity/threads/mounting; overload protection and assembly clearances; HC-SR04 Echo adaptation; HX711 logic/power compatibility; servo power distribution and connector/wire sizing.
Do not accept "14 AWG is wrong" categorically: oversized wire may be unnecessary but actual suitability depends on connector/length/load. Distinguish over-specific design assertions from evidence.
Do not infer hopper liters from kg without actual kibble bulk density. Distinguish provisional fastener packs from measured final installation counts.
Do not assume a universal 10% tax rate or free labor/reused materials.

B. Measurement and history design
Most important: can this design honestly support the claimed metric?
Stable before/after endpoints and heuristic jump/slope detection do NOT prove the cat did not consume food between them. Examine whether access is physically controlled or whether an explicit human-supervised limitation/alternative weighing arrangement is needed. Do not let "we detect interference" become a guarantee from a single load cell.
Check tare/calibration consistency (platform vs bowl tare), bowl presence despite leftover food, negative/zero deltas, no-food delivery, sensor fault, overload-stop detectability without an additional sensor, calibration persistence and scope.
Classify all accuracy/settling/sample rate/geometry thresholds as proposed acceptance targets vs verified properties; flag instructions that simply average more to fix calibration/nonlinearity.
Check command/measurement lifecycle: completed-cycle ACK versus delayed mass result, closure/servo timing, new-command blocking while baseline/settling, late/duplicate/conflicting ACKs, UNKNOWN manual resolution and no auto retry.
Check SQLite schema/unique keys/UPSERT state transitions, boot/seq reset, legacy firmware, transaction boundaries, DB write failures, out-of-order events and device timestamps versus receipt time. Hour/day/date filtering must use Vietnam semantics and half-open ranges. NULL mass is unknown, not zero; duplicate MQTT must not inflate totals; missing mass must remain visible.
Verify durable file path/volume, restart/backup/migration/rollback feasibility; no extra DB server assumed necessary. Native SQLite module compatibility must be tested later on the actual target environment.

C. Wokwi plan
Separate observed log facts from universal claims: a captured 6-second Wi-Fi stall proves that run did not demonstrate connection, not that all Wokwi runs never connected.
Check generated CA/header/build prerequisites without requiring real secrets for isolated compilation. Token file existence is not validity; do not inspect its contents.
Verify host AND external TCP port override, TLS hostname/CA verification and temporary endpoint handling; no insecure mode or public test-broker substitution.
Check separate V3 preserves W2/V2, explicit scale-input scenarios and calibration assumptions. Simulator raw span/quantization does not establish physical accuracy.
Keep compile/lint, simulator runtime, broker delivery, full Wokwi E2E, and physical grams separate.

D. UI Stage 1
Check three structurally distinct directions, recommendation/tradeoffs and source-faithful capabilities.
Keep existing Telegram user-provided delivery confirmation, while not claiming changed-flow live delivery.
Do not judge current themed/mobile/auth runtime from old 22 October screenshots alone. Missing settings.js in this checkout does not prove actual runtime contextStorage. Distinguish current source findings, prior runtime evidence and unverified current state.
Review explicit controls/states for offline, stale, pending, accepted, completed cycle, rejected, UNKNOWN, invalid/unavailable grams, empty history, date validation and DB failure. Do not equate completed cycle with grams delivered or grams eaten.
Check Vietnamese terminology, desktop/mobile priorities, keyboard/focus/contrast/reduced-motion plans, and user-safe UNKNOWN resolution.
Dashboard 3.6.6 is deprecated: retaining it may be a scoped compatibility choice, not a maintained long-term architecture claim. Assess migration tradeoffs; do not choose/migrate on the user's behalf.
Do not reopen settled hour/day/date-range scope or introduce schedule editing. Separate technical recommendations from choices needing the human's approval.

E. Evidence integrity
Mock process reported by Implement is not independently confirmed by Control. Do NOT kill it or read its secret-bearing command line. Do not package evidence in this checkpoint. If a live log is relevant, label it mutable, record metadata or exclude it; do not treat it as Wokwi evidence.
Do not stop the review just because unrelated evidence is changing; freeze/hash only the actual reviewed static targets.
Differentiate direct observations, Implement reports, Control research, proposed plans and execution evidence.

OUTPUT: REVIEW_A.md
- Exact target hashes, drift assessment and concise commands actually executed.
- Findings ordered by severity, each with ID, exact file:line, concrete trigger/consequence, evidence and correction/acceptance criterion. Merge duplicates; no stylistic padding.
- Separate verdicts:
  1. purchasing: ready to discuss/quote vs ready to order,
  2. measurement/history design: ready for scoped implementation or blocked,
  3. Wokwi plan: ready for bounded execution or blocked,
  4. UI Stage 1: ready for human direction choice or missing essentials.
- Separate actionable repairs for Implement, targeted research requests for Control, and unavoidable measurements/decisions for the user/acquaintance.
- Smallest safe next implementation slice and tests, without executing it.
- End with a short Vietnamese handoff to Control.
A sound plan can be READY FOR NEXT GATE; it is not implemented/E2E/hardware/MANUAL_PASS.
Stop after this review; do not repair or dispatch further work.
