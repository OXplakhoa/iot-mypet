# IMPLEMENT: MyPet dashboard redesign A2 "Sân khấu máy" + developer route + E2E (03→04/12/2026)

You are the Implement run. Control (another session) wrote this prompt. Do only this prompt: do not start or
message other sessions, do not commit or push, never touch production, never print secrets.

## Context (read first, in this order)
1. `/Users/khoado/Documents/ChatGPT/IoT_MyPet/DESIGN.md` — tokens and rules. **§7 is the approved spec and overrides
   earlier sections.**
2. `/Users/khoado/Documents/ChatGPT/IoT_MyPet/PRODUCT.md` — honesty and voice rules (owner Vietnamese: "cho ăn" never
   "xả", "Mới"/"Cũ", "Chưa cân", "Chưa rõ kết quả", "Mất kết nối"; no AI/builder phrasing in owner UI).
3. `prototypes/mypet-redesign-20261203/variants/A2.html` — the chosen visual prototype (layout, header with Mun's eyes,
   stage illustration, motion). Port its look; follow §7 where it differs (no part labels on the machine, table history,
   chart tooltips, new owner features, dev route).
4. Skills to apply (read the files, follow them): `~/.claude/skills/impeccable/reference/craft-floor.md` (quality floor
   and bans, e.g. no one-sided colour bars), `~/.claude/skills/impeccable/reference/animate.md`,
   `~/.claude/skills/emil-design-eng/SKILL.md` (press feedback, interruptible transitions, tooltip timing, details).
5. Prior build pattern to copy: `work/ui-stage3-20261117-r3/` (`build-r3.mjs` replaces only named node fields while
   copying every other node's raw text; `tests/r3.mjs` renders ui_template with `tests/angular.min.js` in Chromium).

## Base
- Base flow: `work/emqx-mongo-20261203-r3/flows-emqx-mongo.json`, sha256
  `6971f51e7cfb66da5bde9c658d1a9b6489254174ae5db50cd94d6a06812b7cf1`, 93 nodes. Verify the sha before building.
- Relevant nodes: `ui_tab mytab`, `ui_group s3-group`, `ui_template s3-theme` (global CSS), `ui_template s3-template`
  (owner page, AngularJS 1.8, node-red-dashboard 3.6.6), function nodes feeding it (find them by wiring), `ui_toast`
  x2, `ui_chart` x1, mongo history nodes, EMQX broker `emqx-mongo-broker`. Topics `iotmypet27/feeder01/{cmd,ack,
  telemetry,status,event}`. Keep every existing message contract, the server-side feed guard (canFeed: offline,
  unknown previous, busy, stale, invalid/FAULT, level ≤ 5 %, history not ready), two-stage ACK, requestId dedup and
  the unresolved-request resolve path. You may ADD function/ui nodes (dev metrics, status/catch nodes, ui_ui_control
  for socket counts) and change template/theme/function code. Do not change the mongo nodes' config, broker/TLS
  config, credentials, or topic names. Leave the legacy `test.mosquitto.org` broker and `Env` tab untouched.
- Current device telemetry keys: `distanceCm levelPct lowFood msgSeq sensorValid state timeSync uptimeS` (status:
  `status`, event: `event reason`, ack: `requestId status duplicate`). A firmware update tomorrow MAY add `rssi`,
  `heapFree`, `chipTempC`, `fw`; the UI must show those when present and "Chưa có dữ liệu (firmware chưa gửi)" when
  absent. Never fabricate a value. No current sensor exists; do not show current.

## Deliverables (work dir `work/ui-a2-20261203/`, create it)
- Sources: `a2-template.html` (owner page), `a2-theme.html`, `a2-dev.html` (dev route template), any function code as
  `.js` files, and `build-a2.mjs` (idempotent, offline; base-sha check; writes `flows-a2.json` and
  `evidence/delta.json` listing added/changed node ids and fields).
- Owner page (tab "MyPet", existing route): A2 layout per DESIGN §7: ink header with Mun's eyes as connection light,
  stage illustration (bottle, gate, bowl; no part labels; level number on the kibble surface), answer sentence, next
  meal + countdown, feed button with reason sentence, 3-step progress; then owner features (§7.4), meal-history TABLE
  (§7.2, 7/30 day switch), charts with hover/focus tooltips (§7.3), toasts restyled (§5 Alert). Must hide the default
  Node-RED toolbar/blue chrome on this tab; laptop-first 1440×900 (answer, feed button above the fold), no horizontal
  overflow at 390 px. Integer percent. Grams "Chưa cân".
- Dev route: a NEW `ui_tab` "Kỹ thuật" with its own group and template, linked from a small header link on the owner
  page (and back). Contents per DESIGN §7.5, all fed by real data paths in the flow (status nodes on mqtt/mongo nodes,
  `ui_ui_control` connect/lost for socket count, function nodes with `libs` for `os` if needed, retained last payloads,
  command log). The resolve control for unresolved requests moves here (same server path as today).
- Motion per DESIGN §7.6; `prefers-reduced-motion` honoured; only transform/opacity/colour animate.
- Tests in `work/ui-a2-20261203/tests/`:
  1. **Harness tests** (offline, Chromium via Playwright, Angular stub like r3): render owner and dev templates and
     drive every state with injected messages: online, feeding(accepted), completed, unknown(timeout), low (≤20 %),
     blocked (≤5 %), stale, offline (LWT), fault/sensor invalid, empty history, history 30-day. Assert: correct copy,
     button enabled/disabled + reason, gate angle (open only on accepted), no NaN/undefined/null text, no horizontal
     overflow at 390 and 1440, chart tooltip appears on hover and on keyboard focus with the right values, table rows
     match input, reduced-motion disables roll/draw-in, no console errors. Screenshots of key states at 1440 and 390 to
     `evidence/`.
  2. **Live E2E against stage** `http://localhost:1881/ui/` (stage runs MOCK mode with a Python mock device connected;
     the real ESP32 is unplugged). Assert: page loads both tabs, eyes open/online, level shows, one feed end to end
     (click → Máy đã nhận → Đã cho ăn, history table gains a row, MOCK provenance visible in dev route), double-click
     sends one command, dev tab shows MQTT connected, DB ready, socket count ≥ 1, last telemetry age updates, no
     console errors. Keep live feeds ≤ 3 per run.
  - Playwright: install locally in the work dir (`npm i -D playwright@<pinned version that matches the cached
    chromium-1243 in ~/Library/Caches/ms-playwright>`; do not download new browsers if a cached one fits). Provide
    `npm test` (harness) and `npm run e2e` (live).
- Stage deploy (allowed, stage only): `docker cp flows-a2.json mypet-stage-nodered:/data/flows.json && docker restart
  mypet-stage-nodered`, then wait for healthy. Keep a copy of the pre-deploy stage flow
  (`docker cp mypet-stage-nodered:/data/flows.json evidence/stage-before.json`) for rollback. Do not change the
  container env/mode. Do not touch any other container, port 1880, or production files.
- `IMPLEMENT_REPORT.md`: what changed, node delta, test commands and results (counts, pass/fail verbatim), screenshots
  list, known gaps, anything unverified. `A2_MANIFEST.sha256` covering every file in the work dir except
  node_modules.

## Done means
`npm test` and `npm run e2e` both green, flow deployed on stage, report + manifest written. If something cannot be made
green, stop at the best honest state and report exactly what fails and why. Do not weaken a test to pass it.
