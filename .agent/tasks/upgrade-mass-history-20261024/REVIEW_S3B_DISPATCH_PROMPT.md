You are independent Review for IoT MyPet. Human explicitly authorized S3B isolated Node-RED integration and review on 26 October 2026. Preserve opencode-go/muse-spark-1.3-contributor and reasoning setting. Do not message/create other sessions or send tmux input.

Read AGENTS.md, SOURCE_OF_TRUTH.md, task TASK.md, CONTROL_S3B_DISPOSITION.md, IMPLEMENT_S3B_PROMPT.md, REVIEW_S3A.md and its evidence. Prepare an I1-I10 independent checklist while Implement works. Do not review partial candidate or treat a WAITING report as completed review.

BASELINE (workspace /Users/khoado/Documents/ChatGPT/IoT_MyPet; no Git, exact hashes)
REVIEW_S3A=9de947260fa1858146bafbc3bf70897a12b2a1e05fda029c1a5712727124074e
Review evidence=bdf465194ea0d60339a1c299bbff7a7ab01470ca562f0f1d16ce9e544ba6f632
IMPLEMENT_S3A=bb0832a732fc0295b9a967e6be9044d9fb692f9d46ae3c13b7c5bfbe415d652f
S3A_MANIFEST=cb9c080bf2fee325ea79f003d57d5a4a9b34f1c08c7d8e06ef25f9bb9629b1a3
S3A_READY=e1449b4dc4db50c5742830fd161072e8cfe82bf4799cd8bb141d6af83fbbd5a2
Flow=e99dea6991a177fc7eec6ebf3a48bf66d815a2be2fe55cbef1bb44b561c6fb23
main.cpp=36c00fff99ce5d68d7b59ee0f848acc4d59f9fc881e6fa0eb0bf0883464a8d07
Recheck manifests S0/S0.1/S2/S3A=9/9,9/9,7/7,11/11 plus unchanged W2/V2/product. SOURCE/STATUS Control authorization updates expected.

READINESS
Check no faster than every 60 s, up to 30 minutes total. Require IMPLEMENT_S3B.md, S3B_MANIFEST.sha256 and S3B_READY.json complete; marker/report/manifest actual hashes agree; manifest covers every authored work/history-s3b-20261026/ code/flow/config/lock/provenance/README/frozen result file + report, not unexpected paths/private/DB artifacts. Dependency/cache exclusions need lock/source/native provenance. Rediscover impl pane read-only, same workspace and DeepSeek, NEW S3B handoff or explicit completed blocker and idle (no current Working/thinking), not old S3A done. No raw terminal or secret persistence. Require candidate hashes stable across two observations >=10 s apart after completion, then pin FULL hashes before/after. If not ready in 30 min, write only REVIEW_S3B_WAITING.md with concrete missing dependency and stop. No indefinite polling or auto next slice.

REVIEW THE REAL RUNTIME
Inspect candidate before running. Require genuine Node-RED runtime/test-helper (intended pins 5.0.8/0.3.6), actual SQLite node 2.0.1 + driver6.0.1, real core Catch and routing/cloning/context. A shim/error callback standing in for Catch is not sufficient. Confirm ephemeral loopback127.0.0.1 only, unique temp userDir/DB, no access to user runtime/1880/settings/credentials/context and no MQTT. Review new writer seam/ownership and actual flow JSON; all tested writes must pass through SQLite node handlers, not direct driver bypass.
Review I1-I10 against requirement, not test summary. Most important:
- Exact params/type allowlists distinguish missing vs legitimate NULL; no string interpolation or relying on []/RETURNING to prove guarded UPDATE matched.
- One transaction owner covers BEGIN/writes/read-back/COMMIT-or-ROLLBACK and job completion. Actual overlapping dispatch with deterministic barriers submits B/C while A active. Check trace ordering, two-table atomicity, errors/rollback from A cannot roll back B, overflow/backpressure and queue not stuck after failed job.
- Actual SQL errors reach a real core Catch with correct request correlation after Node-RED cloning. Validation errors are not disguised SQL success. Driver SQLITE_* retry classification finite/idempotent; never retry feed.
- Close/unload/reload with in-flight work tests bounded drain or atomic cancel, rejects new input, observes actual DB close and port/handle cleanup. S3A early done() defect is not silently patched; distinguish runtime-stop semantics vs explicit managed shutdown wrapper and state unsupported paths.
- Lifecycle duplicate/late/UNKNOWN, M3/legacy/error NULL, Vietnam boundaries, retained LAST-KNOWN and ACK-vs-history-error behavior remain faithful. Fixtures do not prove device connectivity or physical mass. UI/framework/M1-M3/late-hour/purchase choices remain open.
Review dependency/source hashes and non-trivial expected values, no test bypass/hardcode/skip. S3A-F1..F4 closure must be actual new code+tests or still open; do not bless a pattern merely because the probe previously observed it.

INDEPENDENT RUN AUTHORIZED
Run the complete bounded suite once on a private copy or documented nonmutating path with your own temp userDir/DB/runtime/results. Match candidate runtime/dependency pins; do not overwrite frozen evidence or candidate. Suite deadline 210 s, per-operation deadlines; if dependencies cannot be safely reused, one temp npm ci from same lock/cache with 300 s cap, no global/system/container changes. Only loopback127.0.0.1 port0 runtime/server permitted. Inspect address and cleanup via runtime/server APIs; no unrelated process kill, broad deletion or repeating a guard-blocked recursive delete. If cleanup is blocked, disclose residual exact owned path rather than bypass guard.
Capture real command, start/end/exit, runtime/native versions, group/assertion counts, actual overlap/error/rollback/close observations and cleanup. Small targeted checks only when a concrete concern remains; no broad reruns after pass unless target changes justify them. Classify source review, independent test reproduction and production-readiness separately. Preserve S2/S3A and their evidence.

WRITE ONLY
- Task REVIEW_S3B.md and REVIEW_S3B_EVIDENCE_20261026.json after readiness.
- Or REVIEW_S3B_WAITING.md on timeout.
No Implement/source/shared/product fixes. Report full hashes before/after; exact I1-I10 independent results/commands/provenance; prioritized findings with file:line, trigger, consequence and correction; S3A-F closure; separate verdicts for isolated real-Node-RED integration, concurrency/rollback/shutdown, actual user-runtime promotion, firmware/MQTT/Wokwi, physical grams and UI/manual. Only tested isolated scopes may PASS. Record limitations clearly; no MANUAL_PASS. Recommend smallest next repair/promotion prerequisite but do not execute or authorize production yourself. End with concise Vietnamese handoff and STOP.
