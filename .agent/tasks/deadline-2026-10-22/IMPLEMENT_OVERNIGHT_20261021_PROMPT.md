# Implement — overnight completion run, 21→22 October 2026

Workspace: `/Users/khoado/Documents/ChatGPT/IoT_MyPet`
Task packet: `.agent/tasks/deadline-2026-10-22/`

The user is sending one assignment before going to sleep. Make sustained progress through all authorized implementation work in this prompt; do not stop after L-1 or after writing a plan. This is an immediate run, not an automation or a request to create other chats.

## Read and preserve

Read AGENTS.md, SOURCE_OF_TRUTH.md, REVIEW_LOCAL.md, CONTROL_REVIEW_TRIAGE_20261021.md, CONTROL_REVIEW_ABORT_CHECK.md, IMPLEMENT_LOCAL_BROKER.md and the two draft docs. The fixed baseline is snapshots/LOCAL-20261019, manifest hash `756998e42f73c8d8bb37080dd95b3d75336427a480401d7773423b3a268ecaa9`. Recheck baseline and any newer completed checkpoint before editing; do not overwrite another active session's changes. Preserve W2 and old snapshots/evidence.

The older L-1-only stop instruction is superseded FOR THIS RUN: fix L-1→L-5 sequentially, recording checkpoints but continuing independently to the next unblocked stage. Earlier protections for real-user credentials, independent Review and final acceptance remain: unattended staging is not production approval.

Control coordinates; you implement; the outside Review session remains independent. Do not create/message outside sessions or alter their reports. Do not edit shared SOURCE_OF_TRUTH.md or STATUS.md; report proposed status updates to Control. No commit/push, purchase, paid plan, native mobile app, VPS or new hardware feature.

## Settled architecture

- Private authenticated/authorized Mosquitto broker and Node-RED on the laptop; laptop shutdown stops the system. No 24/7 requirement.
- Reuse installed Node-RED/dashboard, MQTT CLI and toolchain; do not reinstall or upgrade them unnecessarily.
- Wokwi reaches the laptop broker via a TCP tunnel during demonstrations; preserve end-to-end MQTT TLS, hostname/SAN verification, per-role credentials and ACL. No public test broker/plaintext/setInsecure fallback. No paid Private Gateway or VPS decision to reopen.
- Dashboard: laptop presentation first, responsive authenticated phone-browser access on the same Wi-Fi if practical. No requirement for a native app or an Internet-public dashboard. Never expose the editor/dashboard through the MQTT tunnel. Editor adminAuth alone does not protect /ui.
- Schedule target is Vietnam local time, Asia/Ho_Chi_Minh. Node-RED is the only scheduler, no catch-up after downtime.
- Keep the minimal device scope: ESP32, HC-SR04, FEED/FAULT, servo, one hopper/outlet/bowl. HX711 is optional and must not expand this run.

## Progress and resource discipline

FIRST create OVERNIGHT_PROGRESS.md with current verified state and a checklist, then update after every stage. Write results before long commands. Keep a short meaningful commentary update at each completed stage or blocking discovery. Do not wait until all work is finished to save findings/artifacts.

Run tests sequentially. Use one build job initially; avoid Docker builds or dependency reinstalls if existing tools suffice. No uncontrolled agent fan-out, background stress loops, repeated full matrix runs, shell command substitution that prompts for a password, or bash -x around secrets.

Every spawned test MUST have an external wall-clock limit AND process-group cleanup that works on timeout/interruption. Suggested budgets: EOF/negative shell case 5–10s, function suite 30s, cached build 180s, isolated broker suite 180s. These are harness deadlines, not permission to retry forever. A timeout is an observed failure: terminate all harness-owned children, diagnose the cause and patch before rerunning that case. Do not treat head, a shell trap or sleep as the timeout mechanism. Capture/verify owned PIDs and resources; never pkill bash/node/docker or delete arbitrary /tmp/mypet-* resources. Do not delete another session's resources. Re-run tests only when fixes/failures justify it.

If a stage fails, make one focused diagnosis/fix/retest cycle, then try a materially different bounded solution if justified. If blocked by credentials, entitlement, networking or approval, record the exact missing input and continue independent code/docs/tests. No passive waits for the sleeping user or repeated permission prompts.

## Stage 1 — repair all Review findings

Maintain FINDING_CLOSURE.md with all F-01…F-26: fixed with evidence, not reproduced with reasoning, or still open. Do not equate source repair with runtime proof. Address blockers before cosmetic/dead-code cleanup; no broad rewrite beyond what the fixes need.

L-1 provisioning: fix F-01/F-02/F-03/F-13/F-20. Fresh root directories/CA copy/ownership must be correct, failures propagate nonzero, password EOF/partial input/mismatch fail promptly with terminal echo restored, health.opts uses exactly the password used for its account, idempotence is safe, and operator/Compose paths are consistent. Exercise the actual script with dummy input and injected failures, not merely copied functions. Preserve any existing `mosquitto/private/`: its existence does not mean it is empty or disposable.

L-2 firmware: fix sensor-fault-during-FEEDING closure regression F-04. Remove blocking ACK/QoS1/socket work and callback reentrancy hazards from the time-critical open→closed path (F-05/F-17). Just moving a blocking publish elsewhere in the same callback is not sufficient. Preserve FEED/FAULT protections, record deterministic timing assertions using real controller code/stubs where possible, and reserve actual motion timing for Wokwi. Fix TTL/epoch integer validation, required fields/ranges and requestId bounds, retained flag semantics and explicit dedup/reboot/rejection behavior (F-16/F-22/F-26). No expiry bypass without time sync.

L-3 flow: fix history array delivery (F-08), missing/misleading timeout and late-ACK reconciliation (F-09), unresolved-request pruning and duplicate-feed risk. Distinguish timeout/unknown from cancellation; preserve late completion evidence and never auto retry feed. Define deadlines in relation to expiry, processing and clock/transport tolerance. Block misleading controls for offline/stale/unknown-outcome states as appropriate. Fix stale/LWT consistency and invalid gauge UI behavior (F-15/F-21). Do not claim UI correctness from a function test alone.

L-4 build/setup: repair CA/header/credential injection and Wokwi compile path F-10/F-11; pin actual tested platform/library versions F-18; update libraries/README and remove stale public-broker commands. No actual secret in source/public Wokwi project/exported binary/snapshot. Record build reproducibility and required private inputs. Document Node-RED CA, credentials, network and authentication setup F-12. Clock bootstrap for TLS and TTL must be explicit.

L-5 harness/backup: parameterize all container/project/port/root/volume references before running tests F-14/F-19. Destructive restart/kill tests must target disposable instances only and be explicit opt-in. Fix retained-topic capture with a test that first proves the old assertion fails F-06. Prove denied SUBSCRIBE delivery with a valid publisher and a positive control, not an empty idle subscriber F-07. Check reason-code interpretation against actual CLI version, remove misleading dead helpers F-23/F-24/F-25, verify backup/restore against the selected volume without destructive host paths. Do not blindly follow suggested rm commands in findings.

## Stage 2 — bounded automated validation

Run focused regressions and one corrected isolated broker matrix once ready. Use unique disposable project/container/network/volume names, a separate loopback port, temporary CA and machine-generated throwaway credentials stored in a private temporary directory. Never reuse real accounts or restart/kill existing broker/iot-nodered. No secrets, hashes or private keys in logs/reports/argv. Verify cleanup and record exit codes, versions, snapshot hashes and exact evidence.

If Docker is not running, finish all non-Docker work first. You may start the existing Docker Desktop as a reversible task needed for this run if tool permissions allow; do not install/update/reset Docker or bypass a denied action. Recheck daemon readiness for a bounded interval, then continue other work if unavailable. Docker starting is not proof Node-RED or a broker works.

## Stage 3 — prepare/run isolated integration, without bypassing Review

After local fixes/checks succeed, prepare an executable staging run path with disposable project-only credentials. You may run isolated staging services and validate MQTT/Node-RED integration without awaiting real passwords. Preserve the user's existing credentials, flows and volumes. Do not overwrite or directly deploy into iot-nodered before the independent Review gate. Reuse existing compatible image/package assets where practical; do not clone a volume wholesale containing flows_cred/private data or reinstall everything for convenience.

The staging dashboard should display level/state/freshness/history/ACK, provide manual/test-schedule commands and low-food/fault alerts, and behave correctly for late ACK/offline/invalid data. Make timezone behavior concrete and verify a test-schedule event (a button tagged source=schedule is not proof a clock scheduler fired). Protect dashboard and editor separately where needed. Produce a mobile layout and, if it can be done without changing user runtime, validate a phone-sized browser viewport; this does not award physical-phone PASS.

Keep staging loopback-bound unless authenticated LAN access has been explicitly configured and checked. For phone use supply the actual intended LAN URL and access setup; local machine/browser reachability is not proof the phone can reach it. Mark physical-phone verification for the user.

No real-user account provisioning until independent Review closes provisioning blockers. If unattended staging credentials need human use later, prepare a separate operator handoff/re-provision step; never leave passwords in final chat. Generated secret-bearing runtime files remain private and excluded from snapshots; declare their paths/purpose without values. Redacted configs/runbooks must remain sufficient to rebuild the setup.

## Stage 4 — Wokwi/TCP tunnel readiness and conditional execution

Implement the selected TCP-tunnel route as a concrete configurable script/runbook rather than another options table. Use official documentation to select a compatible no-purchase tool, pin its version, validate host/port and matching TLS SAN, preserve verification and revocable testbed credentials. Check existing installed tunnel tooling first. Do not silently add a paid service or expose the broker public interface directly. A tunnel should forward only the intended TLS MQTT endpoint, and close on harness exit/timeout.

Actual public tunnel/Wokwi execution remains behind the independent Review gate for L-1/L-2 and security-critical changes. Prepare the path and local handshake/test fixtures; do not bypass that gate or open a public tunnel overnight merely to manufacture E2E completion. If a valid newer independent Review has already closed the relevant blockers, verify its exact snapshot/delta and proceed only within its and the user's existing authorization. Otherwise mark REVIEW_GATE and leave the ready-to-run command for the next step, while completing every independent item.

Check token presence without printing it; an env export in another terminal is not inherited by an existing agent. Do not search credential stores or other chats for tokens. If the tool cannot run Wokwi without user input, provide a token-bearing local runner and a browser alternative that keeps real credentials out of a public project. No CLI client may stand in for Wokwi firmware in a claimed E2E demo. NTP/TLS/command/ACK/retained/reconnect/servo timing tests must be recorded only when actually run. No hardware/grams claims from simulated servo timing.

## Stage 5 — finish technical documents and submission package

Update 3P design to the actual repaired contract, authenticated laptop broker, TCP-tunnel route, Vietnam scheduler and laptop/phone-LAN dashboard scope. Include editable architecture source plus a readable rendered view if available, exact GPIO/wiring/source/flow references and a minimal reproducible operator guide. Label implemented, verified, staging-only, not run and user-action-required accurately. Do not call a candidate document FINAL while mandatory requirements remain unverified.

Complete the BOM as a proposed physical-build design, not a claim of purchased/assembled hardware. Correct A1 ESP32 mounting-hole assumptions and M3/2.54mm incompatibility, A3 assumed servo threads and A5 unproved torque/lever sufficiency. Select explicit candidate SKUs and use manufacturer drawings where available, or mark unresolved dimensions. Provide a coherent proposed mounting layout with fastening counts tied to assumptions; unknown quantities/lengths remain explicit. Do not ask the sleeping user to measure unpurchased hardware. Keep hopper capacity, grain volume and mechanics unverified where data is missing. Check current sources/prices where possible, date them, account for VAT/shipping/package sizes and prevent accessory double counting. The old 356,640đ partial sum is not a full verified build budget. Mark unavailable quotes and avoid making up prices/fit/grams. Update expired dates to actionable next steps rather than implying missed measurements happened.

Create `outputs/mypet-deadline-20261022-candidate/` with source/simulation project, flow export without credentials, broker config/scripts/examples, topic contract, wiring/architecture, 3P/BOM docs, test report, startup/shutdown/rollback guide and a short demo script for normal/manual/scheduled/alert/fault cases. Include an explicit missing-evidence checklist for Review/runtime/video/mobile. No secrets, generated private headers/keys/password hashes, credential-bearing binaries or giant caches. Reuse existing slides/report assets if useful but do not expand into a full presentation redesign tonight. A video plan is not a recorded video.

## Deliver before ending

Write OVERNIGHT_RESULT.md with:
1. What is now concretely runnable and what was actually run.
2. F-01…F-26 closure table and remaining blockers.
3. Concise change explanation: trigger, root cause, fix and regression evidence for each significant bug group.
4. Commands/exits, versions, sanitized evidence and test budgets/timeouts.
5. New immutable `OVERNIGHT-20261022` snapshot with complete SHA-256 manifest and baseline diff summary; preserve earlier snapshots.
6. Files/URLs/run commands for laptop staging; intended phone URL and physical verification steps.
7. Wokwi/tunnel/production integration status, exact next operator commands and specific missing input/gate; never paste a real token/password.
8. One focused read-only Review handoff tied to the new manifest, with changed files and closure tests; do not message the Review session yourself or mark your own verification independent Review PASS.
9. Final inventory of processes/containers/tunnels you created: remove test workers and disposable resources. Stop demo tunnels. Do not leave CPU-heavy shells or services merely to keep the overnight run alive. Preserve user-owned processes/services unchanged. A staged demo service may be left available only if healthy, bounded and clearly identified; otherwise stop it and provide startup instructions.

Do not finish merely because one checkpoint is done, a tool needs credentials, or a previous prompt said stop after L-1. Complete all remaining independent authorized work. If a real blocking input/gate remains, deliver the maximum finished reviewable candidate with an honest short action list. Do not promise complete E2E, mobile manual acceptance or production readiness that you could not verify.
