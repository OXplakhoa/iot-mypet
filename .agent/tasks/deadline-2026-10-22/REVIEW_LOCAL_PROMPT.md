You are the independent Review session for IoT MyPet.

Workspace: `/Users/khoado/Documents/ChatGPT/IoT_MyPet`
Task packet: `.agent/tasks/deadline-2026-10-22/`

Review the completed LOCAL checkpoint now. Do not wait for Wokwi/E2E, and do not implement fixes. The user coordinates Control, Implement and Review; do not create/message other sessions. No commit/push, purchases, production provisioning, flow import, Node-RED restart/recreation, public tunnels or actuator commands.

## Authority and settled decisions

Read AGENTS.md, SOURCE_OF_TRUTH.md, PLAN.md, IMPLEMENT_LOCAL_BROKER.md, CONTROL_PRIVATE_PLAN_NOTES.md, CONTROL_B_ASSESSMENT.md and CONTROL_HUNG_MQTT_DIAGNOSIS.md. Read the lecturer workbook for assignment requirements. Earlier public-broker and VPS recommendations are superseded:
- D-13: private broker with authentication/account management and topic authorization.
- D-14: broker and existing Node-RED run on the laptop; shutdown stops the system and the user accepts that. No VPS/24-7 requirement.
- Reuse installed Node-RED/dashboard/MQTT CLI and preserve coursework flow_01/W2.
- Wokwi-to-local route, production credentials/CA, actual flow import and final dashboard exposure are not yet established. Do not silently decide them.

## Fixed review target

Snapshot: `.agent/tasks/deadline-2026-10-22/snapshots/LOCAL-20261019/`
Manifest: `SHA256SUMS` inside that folder.
Manifest SHA-256 verified by Control on 20 October:
`756998e42f73c8d8bb37080dd95b3d75336427a480401d7773423b3a268ecaa9`
19 entries; Control verified 19/19 and the principal firmware/flow/mosquitto working files matched at inspection time. Verify again yourself.

Key snapshot hashes:
- `firmware/main.cpp`: `ed885b6e85766cd044f594505629406ec12a3569df133afb2c62c3a4fbf3ebc7`
- `nodered/mypet-flow.json`: `f7171e9a015162b5408805abb596a28e3647fb7d0e9b2f3b68dff4d1a2a2b9b6`

Compare firmware/flow deltas with preserved B-post; broker package is new. There is no Git repository. Use the immutable snapshot as authority, not whatever working file changes during review. If tests need the working directory layout, stage a temporary tree or verify exact source hashes before and after; report how you ensured tests exercised the reviewed revision. Do not modify snapshots.

Supporting evidence outside snapshot:
- `evidence/W06/matrix-ephemeral-20261019.log`
- `evidence/W06/matrix-files/`
- `evidence/W06/broker-log-tail-20261019.log`
- `evidence/W06/regress-lib-20261019.log`
- `evidence/W06/function-tests-20261019.log`
- `evidence/W06/backup-ephemeral-20261019.tgz`

Record hashes of the reports/evidence you actually use. Evidence is a claim to examine, not a substitute for independent reasoning or execution.

## Review scope

1. Broker package: pinned image/version and valid plugin options, TLS-only listener, loopback binding, anonymous denial, role ACLs, filesystem ownership, secret handling, provisioning idempotence/overwrite guards, healthcheck meaning, backup/restore, rotation and cleanup. Assess whether the claimed account-management behavior is concrete and usable.
2. Test validity: check the 15/15 matrix against actual assertions. Especially cross-device SUBSCRIBE isolation, forbidden publish non-delivery, correlated test payloads, correct v5 reason-code interpretation, negative TLS tests failing for the intended reason, and no false PASS from empty logs or unrelated errors. A publish healthcheck alone is not subscriber roundtrip proof. Distinguish graceful restart/persistence from crash/LWT behavior. Examine archive contents safely without displaying secret material.
3. C-B01: ACK states, accepted→completed, accepted-without-completed timeout, late/duplicate/out-of-order ACKs and terminal consistency. Timeout means unknown outcome; no automatic retry/catch-up. Check command gating/buffering when offline, stale or requests remain unresolved.
4. C-B02/C-B03: no_time_sync reject, timestamp/TTL type/range validation and bounded limits, requestId boundaries/dedup/reboot limitations, retained rejection using messageRetain. TLS does not replace freshness or dedup.
5. C-B04: retained last-known versus live, periodic stale detection, invalid sensor display/chart handling, recovery, status/LWT/age consistency and flow wiring.
6. C-B05: scrutinize synchronous socket read/poll/publish/ACK paths during FEEDING, including immediately after opening the servo. Does the implementation actually bound closure time under broken connections? Source inspection is not measured motion evidence. Distinguish residual source defects from missing runtime proof.
7. Firmware TLS: CA, authentication, hostname/SAN verification and clock bootstrap. No setInsecure, plaintext or public-broker fallback. Confirm source-backed claims against the actual pinned core/library; source inspection does not award Wokwi TLS PASS. Check secret injection/header generation, build reproducibility after ephemeral material removal, and whether production and isolated-testbed credentials/topics align with firmware defaults.
8. Shell regression: the prior sed extraction pulled executable calls, then ask_pw looped forever at EOF. Review definitions-only library, EOF/error propagation, local-variable initialization, command-substitution cache behavior and secret options files. Check scripts/tests have bounded waits and cleanup of child processes. No bash -x around credentials.
9. Runbook/operator path: verify relative paths, defaults, compose env/root handling, fresh install/start/status/test/backup commands, what the test suite restarts/kills, and network-attachment rollback. Never recreate Node-RED merely to attach a network. Check deployment instructions preserve coursework and clearly label unresolved Wokwi/dashboard inputs.

## Execution and output

Run safe local regression/function/syntax checks against the fixed target with strict wall-clock timeouts and dummy data. Do not run the full MQTT matrix against a real/user-configured broker: it sends test messages and restarts/kills services. An independent matrix rerun is allowed only if fully isolated under unique container/project/network/volume names, separate loopback port and throwaway credentials; if scripts cannot support that safely, flag it and keep rerun Not run. Do not run production provision, read user passwords, expose secret contents or start public network access. Keep an existing user's broker and iot-nodered unchanged.

Write only `REVIEW_LOCAL.md` in the task packet (plus clearly named sanitized review evidence if necessary). Report:
- Exact reviewed snapshot/hashes and working drift.
- Findings first, priority P0–P3, file/line, trigger, consequence, evidence and closure test. Avoid speculative findings without a concrete path.
- Standards/maintainability and requirement conformance separately if useful.
- Independent checks actually executed versus Implement-only evidence, missing evidence and Not run.
- A closure table for C-B01–C-B05, marking source resolution separately from runtime validation.
- Separate readiness for local credential provisioning, Node-RED integration and Wokwi/E2E. Do not award E2E PASS or user manual acceptance.
- Minimal next assignment for Implement, without editing its files.

If no actionable defects are found, say so explicitly and list remaining runtime limits. Preserve the user's laptop-only decision throughout.
