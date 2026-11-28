# REVIEW_UI_STAGE3_R2 — independent review of the round-five Stage 3 candidate

**Role:** Review, started by Control under D-29/D-31. Read-only. Write `REVIEW_UI_STAGE3_R2.md` (Vietnamese) and
`REVIEW_UI_STAGE3_R2_EVIDENCE.json` in `.agent/tasks/upgrade-mass-history-20261024/`. Scratch in a fresh dir
under /private/tmp/claude-501/. No edits under `work/`, no containers, no network, no Telegram/MQTT, never read
`mosquitto/private/`, no secrets, no commit. Never award MANUAL_PASS.

**Candidate:** `work/ui-stage3-20261116-r2/flows-stage3.json` sha256
`b9fad7c8346d164bb619c1589a2785d939e1fd1adfacaf6de6ce9f184fd99ddc`, 112 nodes, manifest 34 entries.
**Previous reviewed candidate (FAIL):** `work/ui-stage3-20261116/` `3eeb7ce9…`, review `REVIEW_UI_STAGE3.md`.
**Base:** `work/ui-datefix-20261115-r2/flows-datefix-r2.json` `6ba212c4…`. Production is still `9602245e…`.
**Read:** `IMPLEMENT_UI_STAGE3_PROMPT.md`, `IMPLEMENT_UI_STAGE3_CONTINUE.md`, `IMPLEMENT_UI_STAGE3_FIX4.md`,
`REVIEW_UI_STAGE3.md`, the candidate's `UI_STAGE3_REPORT.md`. Do not trust the report.

## Verify

1. **Integrity and delta.** Manifest, hashes, idempotent builder on a scratch copy. Delta vs base and vs
   `3eeb7ce9…` at raw-object level. Everything the first review found byte-identical must still be.
2. **`fn-build-cmd` wiring change (highest priority).** Its `func` must be byte-identical; only `wires[2]`
   gains `s3-correlate`. Establish what output 2 carries and where it went in the base; prove that adding a
   receiver cannot change any command, guard, pending state, ACK handling, Telegram reply or history write.
3. **S3-R2 correlation.** The token never enters the message to `fn-build-cmd` (byte-identical to base
   `btn-feed` output). Check the `_msgid` claim against the Node-RED function-node source actually used by the
   runtime in this repo (and note whether dashboard 3.6.6 or the function node can create a new `_msgid`, clone,
   or drop it on any path, including `node.send` from async callbacks and the block output). Context entries keyed
   by `_msgid` must be cleaned up; bounded size; no cross-socket leak (a reply goes only to the clicking page).
   Re-test: clock skew ±5 s, concurrent Telegram `/feed`, schedule firing during a click, blocked click during a
   concurrent completion, two tabs clicking, page reload mid-command, 15 s give-up.
4. **S3-R1.** No empty swap during a 30 s batch; open day detail survives refresh; late batch still dropped.
5. **P3 items S3-R3..R7** fixed or justified. Decide the open question: should a scheduled slot whose command
   ended `rejected_after_timeout` show "Lỡ bữa" or "Chưa rõ kết quả"? Base it on how the writer and `fn-ack`
   treat that status.
6. **Runtime and render.** Re-run all tests. Re-run the Node-RED runtime harness and the headless Chromium preview
   check yourself if possible offline; report the 390 px inner-scroll issue the Implement report mentions.
7. **Copy rules:** owner's voice, "cho ăn" not "xả", "Mới"/"Cũ", "Chưa cân", "Không có ghi nhận".

## Verdict

PASS / PASS WITH INFO / FAIL; findings with ID, P1/P2/P3, file:line, reason; whether this exact sha may be
promoted subject to user approval; promote order (backup flow + DB, flow-only deploy, writer/schema unchanged,
`/ui` 200, `/settings` 401, history batch complete, rollback file); what stays unproven.
