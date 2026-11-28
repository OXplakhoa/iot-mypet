# IMPLEMENT_UI_STAGE3 — port the approved Stage 3 design onto the MyPet dashboard tab

**Role:** Implement, started by Control under D-29. **User approved the port on 16/11/2026** (design only;
production promotion is a separate user decision).

**Base:** `work/ui-datefix-20261115-r2/flows-datefix-r2.json`
sha256 `6ba212c403125ff8e2ab1b7f2e3c85711ba9547a44476a2d1e84ba9215d01271`, 144 nodes (Review r2 PASS WITH INFO,
not yet promoted; production is still `9602245e…`). Verify the hash first; stop if it differs.
**Design source:** `prototypes/mypet-stage3/index.html` (static, sample data) and its screenshots in
`prototypes/mypet-stage3/visual-qa/`. Read `SOURCE_OF_TRUTH.md` D-29, D-30 and the 15/11 DATEFIX entry first.
**Work dir:** `work/ui-stage3-20261116/`. Never edit the base, the runtime volume or production.

## Goal

Replace the look and layout of the `mytab` (MyPet) dashboard tab with the Stage 3 design while every existing
behaviour keeps working. The cat's name is **Mun**. node-red-dashboard stays 3.6.6 (AngularJS). No new
dependencies, no Dashboard 2.0.

## Phase 0 — data map (write it before coding)

For every element of the prototype, find the real source in the flow and record it in the report:
hero sentence and next meal (schedule crons 07:00/18:00 VN, today's cycles), connection chip (status/freshness),
hopper % and Mới/Cũ (telemetry level, freshness, retained handling), "Hôm nay" amount, feed button and its
three steps (command → ACK → done/timeout path), meal calendar 7/30 days (Port B `range-rows` via `hist-router`,
source manual/schedule, NULL grams), hopper line and "đủ khoảng N ngày" (what level history actually exists:
`chart-level` is in-memory; say what survives a restart), developer panel (state, seq, uptime, freshness,
blocked commands, unknown outcomes, resolve dropdown + button, test-schedule button).
Where the flow has no honest source, do **not** invent one: show the element in its empty/unknown state, or drop
it, and list it as a gap. In particular: no projection or "N ngày" unless derived from stored data with a stated
rule; no grams without a measured value; NULL grams render "Chưa cân", never 0 g.

## Scope

1. New `ui_template` node(s) on `mytab` rendering the hero (Mun, sentence, feed button with steps, feeder
   cross-section canvas, hopper % and today's amount), the meal calendar with 7/30 toggle and per-day detail,
   the hopper card, and the closed "Dành cho nhà phát triển" panel. One theme template for tokens/fonts.
   Light only is acceptable for this slice if dark mode would need dashboard-wide theme work; say which.
2. **Behaviour must be preserved exactly:**
   - The feed button sends to `fn-build-cmd` a message identical in shape to what `btn-feed` sends today
     (topic/payload/fields); same for the test-schedule button. Offline/stale guard stays in `fn-build-cmd`;
     the UI also disables the button when the device is offline, but never as the only guard.
   - Unknown-outcome resolve (`sel-resolve` + `btn-resolve` → `fn-resolve`) still works, now inside the
     developer panel, with the same request-id values.
   - History queries go through the existing request path, `hist-router` and batch/late-drop logic. The 7/30
     toggle replaces the two date pickers for this tab; reuse `parseVn`/VN-day rules from the datefix slice.
     Keep the 30 s auto refresh behaviour; DATEFIX-F2 becomes moot only if the toggle owns the range, say so.
   - Retained/last-known values are never shown as fresh ("Cũ", greyed).
3. Old widgets on `mytab` that the new templates replace: remove them or move them to a hidden group; list each
   id and what replaced it. Do not touch the old practice tab `Env` or `b10k27test.mq0`.
4. Copy rules (user decision, strict): owner's voice, short. "cho ăn" not "xả"; "Mới"/"Cũ"; "Lỡ bữa";
   "Mất kết nối"; "Chưa cân". Technical words only inside the developer panel. Vietnamese with full diacritics.
5. Fonts: Be Vietnam Pro via Google Fonts link is allowed with the full fallback stack; the page must stay
   correct when offline (fallback font).
6. Motion: only the user-triggered kibble drop and step progress; honour `prefers-reduced-motion`.

## Hard constraints

Do not change `fn-build-cmd` logic, any `tg-*` node, SQL/writer module, schema, MQTT topics or broker configs,
schedule crons, ledger rules. No container start/stop, no network, no Telegram, no MQTT publish, no feed command,
no secrets (`mosquitto/private/` off limits), no commit/push.

## Deliverables under `work/ui-stage3-20261116/`

- `flows-stage3.json`, `build-stage3.mjs` (idempotent from the base), `source-flow.json` (byte-identical base).
- `DATA_MAP.md` (Phase 0), `UI_STAGE3_REPORT.md` in Vietnamese: delta ids (added/changed/removed), data map
  summary, gaps, what is NOT proven (real render, Angular runtime, device), promote order (flow only, writer and
  schema unchanged, backup + rollback).
- `tests/stage3.mjs`: run every new/changed function node with fake inputs; assert the feed/test-schedule/resolve
  messages are identical to the base widgets' output; NULL grams never become 0; offline disables feed in UI;
  retained values marked old; 7/30 ranges map to correct VN days; every node outside the declared delta is
  byte-identical to the base (raw object slices, not JSON.stringify). Evaluate any Angular template expressions
  with AngularJS `$parse` from the dashboard 3.6.6 package in the local npm cache if available offline; otherwise
  say so.
- `preview/stage3-preview.html`: a standalone page that renders the new template markup with sample data so
  Control can screenshot it (no Node-RED needed; a tiny shim for the template's `msg`/`send` is fine).
- `evidence/tests.stdout.txt`, `evidence/STAGE3_STAGE.json`, `STAGE3_MANIFEST.sha256`.

## Stop

Reply with candidate sha256, node count, delta ids, gaps and test totals. Do not deploy. Timebox 75 minutes.
