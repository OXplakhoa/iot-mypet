# IMPLEMENT_UI_DATEFIX — date-picker default (VN day) + raw text polish

**Role:** Implement. **Base (production, verified in the volume on 15/11/2026):**
`work/telegram-cmd-20261027/flows-telegram.json`
sha256 `9602245e05e8ad1a7753975fc2d038647968a49386959b1ca90b03d8c6ff29a2`, 142 nodes.
Work in a new directory `work/ui-datefix-20261115/`. Never edit the base, the runtime volume or production.

## Context (Control observation 15/11/2026 01:08 +07, not a reviewed finding)

- `ui-hist-from` / `ui-hist-to` (`ui_date_picker`, passthru true → `fn-hist-setrange`) have no node
  feeding them a default. node-red-dashboard 3.6.6 sets the default with
  `ddd: new Date().setUTCHours(0,0,0,0)` in `nodes/ui_date_picker.js`, evaluated **once when the flow
  starts** and in **UTC**. Observed: both pickers showed 14/11/2026 while VN time was 15/11 01:09 and
  the page header said 15/11.
- Effect: (a) 00:00–07:00 VN the picker shows yesterday; (b) after Node-RED has run across midnight the
  default stays on the start day; (c) with the pickers untouched, `fn-hist-range-query` falls back to
  VN today (correct) while the picker displays another day; (d) focusing and blurring a picker emits the
  stale default into `histFrom`/`histTo`.
- `parseVn` / `vnTodayStart` in `fn-hist-range-query` are correct; do not change their logic.

## Scope

1. **VN-today default for both pickers.** Add an inject (once shortly after start, plus a cron at
   00:00 Asia/Ho_Chi_Minh = `0 17 * * *` UTC; confirm the container TZ before choosing the cron) →
   small function that computes the VN calendar day and sends a timestamp to both pickers so the
   display and `histFrom`/`histTo` agree. Choose a timestamp that renders as the VN day in a browser
   set to UTC+7 and that `parseVn` maps to the same VN day; state the choice and why.
   The midnight refresh must **not** overwrite a range the user is currently viewing
   (`histRangeActive` true) — decide and document the rule.
2. **Raw text polish (display only):**
   - `text-event` format `{{msg.payload.event}} (lvl {{msg.payload.levelPct}})` renders "(lvl )" with
     no device; `text-status` format renders "(uptime s, seq )". Show a Vietnamese placeholder such as
     "Chưa có dữ liệu" when the fields are missing.
   - `fn-resolve-options`: `'khong co lenh nao chua biet ket qua'` and the `unknown:` prefix → proper
     Vietnamese with diacritics. Keep the request-id list format that the resolve dropdown relies on.
3. **Report only, do not change:** the legacy `mqtt-broker` config `b10k27test.mq0`
   (`test.mosquitto.org:1883`, autoConnect) still connects on every start, and the first dashboard tab is
   the old practice tab `Env` (order 1) before `MyPet` (order 2). List what uses them and what removing
   or reordering would touch; the user decides later.

## Hard constraints

- No production writes, no container start/stop, no live Telegram, no MQTT publish, no feed command.
- Do not touch `fn-build-cmd`, the Telegram nodes, SQL nodes, the writer module, schema, hourly cap,
  P3 labels/contrast or the ledger. No new dependencies; dashboard stays 3.6.6.
- No commit/push. Do not print secrets or read `mosquitto/private/`.

## Deliverables under `work/ui-datefix-20261115/`

- `flows-datefix.json`, `build-datefix.mjs` (idempotent from the base), `source-flow.json` (byte-identical base).
- `tests/datefix.mjs`: run the new function and `fn-hist-range-query` from the candidate with a faked
  clock at VN 00:00:01, 06:59:59, 07:00:00, 23:59:59 and across a month/year boundary; assert picker
  value → `parseVn` → the VN day; assert the midnight tick respects the active-range rule; assert the
  placeholder texts; assert every node outside the declared delta is byte-identical to the base.
- `evidence/tests.stdout.txt`, `evidence/DATEFIX_STAGE.json` (what ran, what did not).
- `UI_DATEFIX_REPORT.md` in Vietnamese: delta ids, the timestamp rule, item 3 findings, what is NOT
  proven (real browser render after midnight, typing a date by hand into the picker), promote order.
- `DATEFIX_MANIFEST.sha256`.

## Stop

Stop when report and evidence exist. Reply with candidate sha256, node count, delta ids and test totals.
Do not deploy. Timebox 45 minutes.
