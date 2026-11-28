# REVIEW_UI_STAGE3 — independent review of the Stage 3 dashboard port

**Role:** Review, started by Control under D-29. Read-only. Write `REVIEW_UI_STAGE3.md` (Vietnamese) and
`REVIEW_UI_STAGE3_EVIDENCE.json` in `.agent/tasks/upgrade-mass-history-20261024/`. Scratch goes in TMPDIR.
Do not edit anything under `work/`, do not start containers, no network, no Telegram/MQTT, no secrets, no commit.

**Candidate:** `work/ui-stage3-20261116/flows-stage3.json` sha256
`3eeb7ce96be0994045787c800b4e38f7980be833b2e90958d0fbfafdb7a0c709`, 111 nodes, manifest `STAGE3_MANIFEST.sha256`.
**Base:** `work/ui-datefix-20261115-r2/flows-datefix-r2.json` `6ba212c4…` (144 nodes, Review r2 PASS WITH INFO,
not promoted). Production is still `9602245e…`.
**Read first:** `IMPLEMENT_UI_STAGE3_PROMPT.md`, `IMPLEMENT_UI_STAGE3_CONTINUE.md` (Control gap decisions),
`IMPLEMENT_UI_STAGE3_FIX1..3.md`, the candidate's `DATA_MAP.md` and `UI_STAGE3_REPORT.md`. Do not trust the
report; re-derive.

## What to verify

1. **Integrity and delta.** Manifest, hashes, builder idempotent on a TMPDIR copy. Node-level diff vs base: 9
   added, 15 changed, 42 removed. For every removed node say what it did and what replaces it. Confirm
   byte-identical (raw object slices): `fn-build-cmd`, all `tg-*`, SQL/writer-facing nodes, `hist-router`,
   ledger rules, MQTT in/out and broker configs, schedule injects, the old `Env` tab and `b10k27test.mq0`.
2. **Safety paths (highest priority).**
   - The new feed and test-schedule controls emit to `fn-build-cmd` exactly what `btn-feed` / `btn-testsched`
     emitted in the base (`{topic:'source',payload:'manual'}` etc.). No other path can emit a feed command.
     A double click or repeated message cannot send two commands without the backend guard deciding.
   - Offline/stale guard still lives in `fn-build-cmd`; the UI disable is extra only.
   - Unknown-outcome resolve still reaches `fn-resolve` with the same request-id values.
   - The kibble-drop animation and "Đã cho ăn" step only follow a real completed ACK for the tracked request;
     timeout shows "Chưa rõ kết quả".
3. **Data honesty.** NULL grams never 0 g; "Chưa cân" when no measured value; retained/stale level is "Cũ";
   "Lỡ bữa" only from a recorded failure, otherwise "Không có ghi nhận"; the ±30 min schedule matching is
   labelled as approximate; no days-left projection; today's future slot is never drawn as eaten.
4. **History path.** 7/30 toggle goes through the existing request path, `hist-router`, batch id and late-drop.
   Ranges map to correct VN days (fake clocks around VN midnight, month and year boundaries). State whether
   DATEFIX-F2 still applies or is superseded.
5. **AngularJS runtime.** Bootstrap the template with AngularJS 1.8.3 (the bundled copy or the dashboard 3.6.6
   package from the local npm cache), run digests over all preview fixtures and over live-shaped messages from
   the flow's own functions; no `infdig` or exceptions. All expressions valid under `$parse` (CSP on and off).
   Check how `ui_template` delivers `msg` and how `send` reaches the wires.
6. **Tests honesty.** Re-run the tests; judge whether they would catch a regression in the safety paths.
7. **Control observation, for you to confirm or reject:** in the preview, today's future 18:00 slot has class
   `future` but computed background transparent and no box-shadow, so it is invisible instead of the dashed
   "Chưa tới" outline. Also note copy against the user's rules (owner's voice; "cho ăn" not "xả"; "Mới"/"Cũ").

## Verdict

PASS / PASS WITH INFO / FAIL, findings P1/P2/P3 with file and reason, whether this exact sha may be promoted
subject to user approval, the promote order (backup `/data/flows.json` + DB, deploy flow only, writer and
schema unchanged, check `/ui` 200, `/settings` 401, history batch complete, rollback file) and what stays
unproven (real dashboard render, Node-RED runtime, device, real feed). Never award MANUAL_PASS.
