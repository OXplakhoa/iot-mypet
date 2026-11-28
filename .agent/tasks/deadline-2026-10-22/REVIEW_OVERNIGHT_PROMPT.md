# Independent delta Review — OVERNIGHT-20261022

You are the independent Review session for IoT MyPet. Use only opencode-go/minimax-m3.1-flash-free. Work in /Users/khoado/Documents/ChatGPT/IoT_MyPet. Read AGENTS.md and SOURCE_OF_TRUTH.md first. This is a Review assignment, not an implementation or production deployment assignment.

## Fixed target and evidence

Read OVERNIGHT_RESULT.md (including final re-verification §1.4), FINDING_CLOSURE.md, .agent/tasks/deadline-2026-10-22/REVIEW_LOCAL.md, and snapshots under the same packet. Locate snapshot OVERNIGHT-20261022 and its manifest, verify all 32 entries and mapped working files before reviewing. Expected manifest SHA256:
80556eeb52e3d201093df08686a87faa181a12fc904b46f112b04bb26cbf643b
The preserved LOCAL-20261019 baseline has 19 entries and manifest SHA256:
756998e42f73c8d8bb37080dd95b3d75336427a480401d7773423b3a268ecaa9
There is no assumed Git commit. Stop target drift, report it, and do not silently review a newer tree.

The candidate is outputs/mypet-deadline-20261022-candidate/. Review source, source-to-snapshot/package mapping, supporting W07 tests/logs, and final documents. Fingerprint relevant supporting files that are outside the 32-file manifest. Control verified snapshot32/32, baseline19/19 and snapshot-to-working32/32; Control has not rerun the test suites or independently verified all27 package pairs.

Implement reports provision55/55, firmware17 harness cases, flow36/36, build14/14, broker matrix16/16 + harness20/20, script syntax12/12 and package27 pairs without drift. Treat these as Implement evidence, not your own test results.

## Scope, in priority order

1. Independently close or reopen F-01 through F-26, prioritizing provisioning/EOF/healthcheck credential consistency; servo closure on sensor failure; bounded network activity during feeding, ACK outbox ordering/reentrancy, command deduplication/expiry/integer validation; retained-command rejection; ACL isolation and assertions which can actually fail. Review the extracted parser/controller/outbox headers and their use in production, not only host harnesses.
2. Review flow history arrays, pending/late terminal ACK lifecycle and uncertain outcomes. Prevent automatic retry or duplicate feeding after timeout. Check stale/offline/invalid UI and command gating, TLS CA file and hostname configuration, MQTT JSON parsing, and schedule timezone Asia/Ho_Chi_Minh with no catch-up feeding.
3. Reconcile evidence honestly: evidence/W07/logs/staging-run.log is an earlier failing run (27 assertions, 3 failures); staging-evidence-20261022.log is later observed browser/CLI evidence. Check which defects were fixed and which final automated staging assertions were actually rerun. The re-verification table does not itself show a fresh green test-staging.sh run. Interpret subscriber timeout after receiving a message using the actual test semantics. Do not label all integration tests green from screenshots/function tests alone.
4. Phone dashboard is already requested on the same Wi-Fi if feasible. Review report §6/§10: unauthenticated loopback /ui plus advice to bind 0.0.0.0 is not authenticated LAN delivery. adminAuth alone is insufficient. Identify the exact remaining implementation/security work, including protection of dashboard HTTP and live transport and keeping the editor private; do not ask the user to choose laptop vs phone again or expose an unprotected service.
5. Review TCP tunnel mechanism: laptop-owned TLS/auth/ACL end-to-end, certificate SAN/hostname match, endpoint changes, no plaintext credentials, bounded startup/cleanup, no accidental public editor/dashboard. Validate whether the proposed reserved ngrok TCP address is really necessary/available without a purchase; distinguish unresolved provider/account feasibility from a user-approved paid dependency. Do not open a tunnel or print credentials.
6. Verify package27 pairs and runnable paths, build layout, generated CA-header workflow, source/package RUNBOOK instructions (including actual firmware/pet_feeder_esp32 project), private path/compose/volume behavior, Wokwi slice dependencies and no real secrets. Evaluate whether the candidate can be reproduced from the shipped layout. Review 3P architecture and BOM labels against actual evidence, scope, dimensional assumptions and incomplete pricing; no hardware/gram claims.

## Lightweight execution safeguards

Start static-first and save findings immediately. Do not rerun the whole build/broker/staging matrix just to duplicate Implement. This machine previously overheated from orphaned shell loops. Use at most 30 minutes for this first pass; save partial findings and precise remaining work at the limit, rather than poll indefinitely.

Default to read-only source, hashes, logs and test assertions. If one targeted reproduction is essential, first save the suspected finding and exact bounded command. Limit it to 60 seconds with an external wallclock guard and owned process-group cleanup; run sequentially. No production Docker mutations, full broker matrix, restart/SIGKILL, real provisioning, runtime flow import, public tunnel or LAN exposure. Do not source interactive shell libraries or read private credentials. Do not bypass destructive/security approval warnings. No broad process cleanup. Do not modify implementation/tests/package/snapshot, commit or push.

## Deliverable

Write only .agent/tasks/deadline-2026-10-22/REVIEW_OVERNIGHT.md (start it early, update incrementally). Include target manifest and support fingerprints; finding ID/severity/file:line/trigger/impact/evidence/minimum fix; F01-F26 closure table distinguishing source verification from runtime claims; tests independently run versus logs inspected versus Not run; package reproducibility; and separate verdicts for source repair, provisioning readiness, isolated integration, authenticated LAN phone dashboard, tunnel/Wokwi E2E, and submission docs.

List the smallest concrete Implement follow-up grouped by ownership. Independent source PASS must not become E2E PASS or MANUAL_PASS. End with a short Vietnamese handoff: blockers, safe next step, and human-only inputs still required. Stop after writing the report; do not dispatch other sessions.
