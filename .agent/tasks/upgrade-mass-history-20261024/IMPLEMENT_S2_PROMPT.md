You are Implement for IoT MyPet. The human has explicitly asked Control to continue delegating after both S0.1 agents finished. Perform S2 ISOLATED SQLITE SOFTWARE TESTS, then stop for independent Review. Preserve opencode-go/deepseek-v4.1-flash and your existing reasoning setting. Do not contact/create other sessions.

WORKSPACE / READ FIRST
/Users/khoado/Documents/ChatGPT/IoT_MyPet
Read AGENTS.md, SOURCE_OF_TRUTH.md, this task TASK.md, CONTROL_S2_DISPOSITION.md, REVIEW_S0_1.md, IMPLEMENT_S0_1.md and the reviewed docs/purchase-20261024/revised-s0-1/MEASUREMENT_AND_HISTORY_PLAN.md, especially sections 4.3, 5, 6 and 8. Inspect actual flow lifecycle functions only as needed; do not edit the flow.

BASELINE PINS
REVIEW_S0_1.md = 7078f30aeaefaa2a5e7beed803549c2d7c1141b014777571e6edbefc53e8c82f
IMPLEMENT_S0_1.md = e86af6f76c61c0e2504f19896b177baa33b8e2d81fc158898a5f9365121907b1
S0_1_MANIFEST.sha256 = 893519fc929fdea875bf66c8c55d02b51e60e3a2d725a66c776708a00a5b8737
MEASUREMENT_AND_HISTORY_PLAN.md = d19144fe809c105e6a59e37e6d15b46b0fa0bfc8756b5cc405256d3c5705665c
Flow = e99dea6991a177fc7eec6ebf3a48bf66d815a2be2fe55cbef1bb44b561c6fb23
main.cpp = 36c00fff99ce5d68d7b59ee0f848acc4d59f9fc881e6fa0eb0bf0883464a8d07
Verify S0 and S0.1 manifests remain 9/9 before/after. Preserve originals, all reviewed candidates/reports and W2/V2. No Git repository; use file hashes. SOURCE/STATUS have expected Control coordination changes.

WRITE ALLOWLIST
- work/history-s2-20261025/: isolated adapter/harness, schema/query assets, tests, README and final bounded test outputs.
- .agent/tasks/upgrade-mass-history-20261024/IMPLEMENT_S2.md
- .agent/tasks/upgrade-mass-history-20261024/S2_MANIFEST.sha256
- .agent/tasks/upgrade-mass-history-20261024/S2_READY.json
Inspect any existing output before proceeding; do not overwrite reviewed work. No production code or existing tests/evidence/docs may be changed. DB files must use a uniquely owned temporary directory outside the workspace; close and remove only your own database/WAL/SHM files even on failure. No live DB access, arbitrary /tmp cleanup or broad process cleanup.

IMPLEMENTATION
Build the smallest isolated reusable adapter for the proposed command/cycle/event persistence, mass policy and hour/day/range queries. Use real file-backed SQLite, not a JS Map or fake SQL interpreter. Node CLI observed v26.7.0; inspect locally available SQLite support first, prefer existing built-in/runtime support without installing packages. If unavailable, report a precise blocker; do not install or silently switch away from SQLite. Node-RED module compatibility is a separate future concern.

Keep SQL parameterized, transactions bounded, close/reopen semantics real, time supplied as deterministic fixture values. Do not start an HTTP server, MQTT client, worker daemon, scheduler, Node-RED or Docker. An isolated ACK callback/event sink proves only harness behavior, never actual Node-RED/MQTT ACK handling.

Implement the documented lifecycle including pending commands with no accepted ACK, accepted->completed, rejected, timeout, operator-resolved UNKNOWN and late terminal outcomes. Terminal duplicates/conflicts must not regress or overwrite known results or double-count mass; duplicate rejected ACK must not regress accepted. Transactions must keep command/cycle changes atomic. If literal proposed SQL is incomplete or flawed when executed, make the smallest justified correction inside this isolated slice, record the original and corrected behavior in your report and tests, and leave reviewed documents unchanged. Do not force tests to accept a defect merely to get 10/10.

TEST CONTRACT — TEN TOP-LEVEL GROUPS T1–T10
Write behavioral expectations from the reviewed requirement before running each scenario. Tests must execute real SQL through the same adapter/query paths under test. Keep top-level groups and nested assertions separate in reported counts.
T1: store accepted/completed 24.7 g with receipt provenance, close DB, reopen same file and verify durable commands/cycles, exact row counts, status/time/mass.
T2: normal completed path and three repeated terminal ACKs: exactly one row and unchanged grams. Include duplicate accepted, conflicting terminal ACK, firmware duplicate-rejected during active command, resolved-UNKNOWN then late completed/rejected, and pending->terminal without accepted fallback. Assert actual row/state/query results, not just no exception.
T3: accepted timeout first has event_at_utc NULL/unknown_outcome, no invented grams; late completed updates same row to completed_after_timeout/late provenance. Also verify pending-never-accepted timeout exists only in commands and manual resolve creates neither completion time nor grams. No command retry or catch-up.
T4: interference NULL, M3 default NULL while retaining raw net delta, proposed 2.0 g no-food floor with 1.2 g fixture NULL, legacy absent mass NULL/not_reported. Test all-NULL SUM remains NULL plus explicit measured/missing/unverified counts; no COALESCE to misleading zero. M1/M2 are test fixtures only, not chosen physical architecture or proof of exclusion. Unknown mode/access evidence cannot silently become verified mass. Reject malformed/nonfinite inputs safely and report your policy without inventing measured data.
T5: Vietnam half-open day and hour boundaries, including end exactly 17:00:00Z, exact epoch-ms handling and date-range filters. Timeout excluded from completed/grams/hour terminal counts; UNKNOWN separate. Late ACK excluded from hour under the plan's provisional policy, included in day with approximate-time count; preserve this as unchosen display policy. Add S01-N3: command created day 1 then timeout/resolved day 2 grouped by documented COALESCE(ended,created), no claim this is dispense time.
T6: real SQLite write failure (read-only connection or equally deterministic actual DB failure), isolated ACK callback remains observable, persisted commands not falsely advanced, no fabricated 0 g, bounded DB-only retries (at most 3, injectable clock/backoff avoids 15 s sleeps), no command resend. Inject a failure between command/cycle writes and prove rollback with DB reads; label integration limits clearly. Do not invoke external services to simulate failure.
T7: retained telemetry only yields LAST-KNOWN presentation metadata in harness and no cycle/command/statistical count; never treated as fresh device evidence. No actual UI behavior is tested here.
T8: schema v1 initialization twice is idempotent, one version record and existing data retained; test backed by actual SQLite reads.
T9: event dedup uses boot_id/msg_seq/event; same boot+sequence duplicate ignored, different boot sequence reset not conflated, missing bootId stays display-only and creates no false cycle or duplicate statistics.
T10: no_bowl status and absent-bowl gross reading yield NULL mass with separate presentation state, not 0 g food. Address S01-N1 with deterministic light-bowl fixtures (e.g. 50 g), absent 0 g and present bowl; the old emptyBowlMassG-100 lower bound must be shown insufficient. Use a documented conservative proposed positive lower bound (e.g. max(empty-100, empty/2)) in the isolated predicate, preserving empty-platform tare and bowl-subtracted display separation. This is software logic only; physical presence/threshold accuracy remains unvalidated.

Keep no-food/other thresholds explicitly experimental. Never infer no cat interference from stable endpoints. Do not choose UI direction/framework, M1/M2/M3, schedule/portion editing or target-gram control. No broad web shopping research.

CHECKS / FINAL ARTIFACTS
One documented command must run the complete bounded suite with meaningful nonzero exit on failure, no secrets or external dependencies. Run with an overall deadline (e.g. 120 s) and finish/close your own handles; do not kill unrelated processes. Save exact runtime/SQLite versions, command, exit code, top-level and subcase/assertion totals, short results and cleanup verification. Do not rerun broadly after success unless a new change/failure justifies it.
IMPLEMENT_S2.md: exact input/output hashes, files changed, T1–T10 results, actual failures and corrections, plan-vs-adapter deltas, S01-N1/N2/N3 disposition, setup/run command, tests actually run vs not run, persistence/query/rollback evidence and limits. Clearly separate isolated test PASS from Node-RED integration, firmware, MQTT/Wokwi and physical grams, which remain untested. Record remaining human decisions and targeted Control research. Stop rather than starting an integration slice.

After final test/report/output edits, S2_MANIFEST.sha256 must cover every authored source/schema/query/test/README/final result file under your slice plus IMPLEMENT_S2.md, using workspace-relative paths (no DB binaries, caches, private data or self-hash). Recheck all entries, baseline manifests and product/W2/V2 pins. LAST, write S2_READY.json with candidate_complete=true, manifest_sha256, report_sha256, completed_at_utc and truthful test status. The marker means a finished reviewable candidate, not acceptance; do not publish it for partial work. If blocked, give a bounded explicit blocker report instead of fabricating readiness. No further candidate edits after readiness unless Control assigns repairs.

No installs, production changes, services/provision/import/tunnel/LAN/Telegram/process termination/purchases/commit/push. Do not inspect secrets, private keys, token contents or process environments. Finish with concise Vietnamese handoff and STOP for independent Review.
