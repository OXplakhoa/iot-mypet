You are Implement for IoT MyPet. Perform one small DOCUMENT-ONLY follow-up to the independent S0 delta review, then stop. Control forwards this prompt with explicit human authorization on 25 October 2026. Preserve opencode-go/deepseek-v4.1-flash; do not change model/provider. Do not contact or create other sessions.

Workspace: /Users/khoado/Documents/ChatGPT/IoT_MyPet

READ FIRST
Read AGENTS.md, SOURCE_OF_TRUTH.md, this task's TASK.md, IMPLEMENT_S0_PROMPT.md, IMPLEMENT_S0.md, REVIEW_S0.md and CONTROL_REVIEW_S0_DISPOSITION.md. Read the eight reviewed candidate files in docs/purchase-20261024/revised-s0/ and inspect relevant original sources only as needed.

PIN THE INPUTS
REVIEW_S0.md SHA256: a8434e5f101165fd1969572b211b085c453a837b2e4798872fbe6287317067ba
S0_MANIFEST.sha256 SHA256: f298cdbed9e59d4923b4b6e42c6aaef11d7809a4ec7ac74d693e9c4884c95e2a
IMPLEMENT_S0.md SHA256: cd8e501852c3a66e193e636be86b58c70eea3d1362863562f049033097779b4f
Flow SHA256: e99dea6991a177fc7eec6ebf3a48bf66d815a2be2fe55cbef1bb44b561c6fb23
main.cpp SHA256: 36c00fff99ce5d68d7b59ee0f848acc4d59f9fc881e6fa0eb0bf0883464a8d07
Control checked the manifest 9/9 on 25 October 2026. Recheck before editing. If a target differs, report the exact drift; do not silently rebaseline. There is no Git repository; do not invent a branch/commit. SOURCE/STATUS have expected Control coordination updates outside that manifest.

WRITE ALLOWLIST
- docs/purchase-20261024/revised-s0-1/: eight documents derived from the reviewed revised-s0 candidate (README, PURCHASE_BRIEF, SHOPPING_LIST.csv, QUOTE_EVIDENCE.csv, TIN_NHAN_GUI_NGUOI_QUEN, MEASUREMENT_AND_HISTORY_PLAN, WOKWI_PLAN, UI_STAGE1).
- .agent/tasks/upgrade-mass-history-20261024/IMPLEMENT_S0_1.md
- .agent/tasks/upgrade-mass-history-20261024/S0_1_MANIFEST.sha256
If these outputs already exist, inspect and report their state before proceeding; do not overwrite an independently reviewed candidate.
Preserve all original and revised-s0 files, prior manifests/reports and shared coordination. Do not change product, firmware, flow, Week2/V2, tests/evidence, prototypes, runtime/private files or credentials.

REPAIRS
1. S0-R1: correct the sendable message's HX711/DOUT instruction. Do not presume the entire module uses 3.3 V. Align with the proposed A/B/D rail/interface options and M10: verify ADC/excitation rails and GPIO-side signal levels for the selected board/interface before GPIO connection. Distinguish DOUT before versus after level adaptation. Do not declare a module, circuit or physical measurement validated. This correction is required before the user sends the RFQ.
2. S0-R2: E-02 spare HC-SR04 note must distinguish the core basket A from basket B, where the spare is already included. Preserve historical quote observations and arithmetic; no new price or inventory claims.
3. S0-R3: populate accepted_time_source='receipt' on the normal accepted INSERT; align column/value counts, prose and T1 expectations. Preserve fallback_terminal provenance.
4. S0-R4: use Control's proposed interpretation: a timeout with unknown physical outcome has event_at_utc=NULL and no exact physical-event quality. Keep timeout/receipt timestamps in appropriate lifecycle fields. Hour/day completed-cycle aggregates must not count it as a completed cycle. A later terminal ACK updates the same row with its declared time provenance; manual UNKNOWN resolution alone supplies no fabricated completion time or grams. Keep unknown/timeout visibility in separate status counts and sync T3/T5 expectations and query labels. If the existing schema cannot express this coherently, document the precise problem rather than hiding it.
5. S0-R5: specify commands timeout sweep and operator resolution, including commands never accepted. Provide parameterized SQL or a precise existing-flow-to-DB mirror contract. Align with actual flow literals/lifecycle, transaction proposal, late/duplicate/rejected transitions, and commands/cycles consistency. A missing accepted row must not leave a command pending forever. No SQL execution or Node-RED integration this round.
6. S0-R6: use one documented canonical internal tare convention: empty weighing platform, with empty-bowl mass recorded separately. Distinguish internal gross/bowl-present readings from any bowl-subtracted UI value. Update baseline/calibration, sendable acceptance wording, examples and M11/T10 so an empty-bowl display of zero cannot conflict with bowl-presence logic. This is a proposed convention; thresholds/accuracy still require hardware validation. Preserve the M1/M2/M3 choice and default NULL dispensed mass when access is unverified.
7. S0-R7: do not edit the immutable IMPLEMENT_S0 report for a one-line reference error. Record the correction in IMPLEMENT_S0_1 with accurate new references; use stable section names as well as lines where useful.

CONSISTENCY AND SCOPE
Make only these bounded repairs and necessary cross-references. All eight new documents must link to the new candidate correctly. README must distinguish original, reviewed S0 and unreviewed S0.1. Keep original source dates and any unresolved seller/geometry/labor/tax questions explicit. No broad web research; Control owns it. Do not choose UI direction/framework, M1/M2/M3, parts, fabrication geometry or purchase terms for the human. Do not turn a declaration or stable endpoints into proof of no cat interference. Completed cycle is not evidence of dispensed grams or grams eaten.

Use lightweight sequential reads, SHA256, CSV parsing, arithmetic and link checks only. No installs/builds/SQL tests/services/Docker/provision/import/tunnel/MQTT/Telegram/LAN, process termination, purchases, commit or push. Do not read or print secrets, token contents, private keys, process environments or secret-bearing command lines. The old mock-process observation is historical; no process work is assigned.

OUTPUT AND STOP
IMPLEMENT_S0_1.md must contain old/new hash mapping, each R1-R7 disposition with exact new file:line, actual checks and results, unchanged product/source pins, remaining human/research/runtime questions, and a small independent delta Review checklist. Include exact CSV row/column counts and arithmetic if touched. Rehash after final edits; manifest covers all eight new documents plus the report, with relative paths from the workspace root. Preserve the original 9/9 manifest and recheck it after work.

Do not mark RFQ ready before R1 is corrected and independently checked. Do not mark ordering, implementation, E2E, hardware or MANUAL_PASS. Return a concise Vietnamese handoff with the candidate paths and STOP. S2 isolated DB testing is a later separate assignment; do not start it here.
