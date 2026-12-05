# A2 "Sân khấu máy" + route Kỹ thuật: Implement report (03/12/2026)

Work dir: `work/ui-a2-20261203/`. Base: `work/emqx-mongo-20261203-r3/flows-emqx-mongo.json` (sha 6971f51e…, 93 nodes, verified by the builder). Result: `flows-a2.json`, 104 nodes (13 added, 13 changed, 2 removed). Not committed, not promoted; stage only.

## What changed
- Owner page (`s3-template`, `s3-theme`): A2 layout (ink header with Mun's eyes as connection light, stage illustration without part labels, answer sentence, next meal + countdown, feed button with reason, 3-step progress), 7-day dot strip, meal-history TABLE (7/30 switch, sticky day headers), level line chart and meals-per-day bars with hover/focus/tap tooltips, owner features (forecast, this week, schedule, recent activity, machine health), in-page toasts, default Node-RED toolbar/footer hidden on both tabs via `:has()`. Dashboard-injected white backgrounds and blue path fill are overridden.
- New tab "Kỹ thuật" (`a2-tab-dev`, route `#!/2`; owner is `#!/1`), template `a2-dev-template`: device, raw payloads, MQTT, database, Node-RED, dashboard sockets, command log, guard, resolve control (same `s3-dispatch` -> `fn-resolve` path) and a two-click "Thử một cữ theo lịch".
- Data paths added: `a2-tap` (extra wire from the four mqtt-in nodes: counts, rate, raw payload, activity), `a2-owner-feed` (2 s), `a2-cache` + `a2-uictl` (socket count; fills a newly opened page at once), `a2-st-node`/`a2-st-fn` (MQTT/history node status), `a2-db-tap` (history writer replies), `a2-dev-tick`/`a2-dev-model` (libs os, process, fs), `a2-toast`.
- Changed: `emqx-level-result` (adds `points`, hourly, for chart tooltips), wires of `fn-event`, `fn-resolve-options`, `mp-ui-model`, `mp-ui-tick`, `in-telemetry/status/event/ack`, `s3-history-in`, `hist-writer`. Removed: `toast-alert`, `toast-recover` (replaced by in-page toasts). Mongo/broker/TLS config, topics, guard, ACK, dedup untouched. Full list: `evidence/delta.json`.

## Tests
- `npm test` (offline, Chromium, real AngularJS, fixtures produced by the REAL function code): `HARNESS: 40 passed, 0 failed`. Covers online, feeding(accepted), completed, unknown, low, blocked, stale, offline, fault, empty, 30-day, tooltips (hover, keyboard, tap), reduced motion, copy, overflow at 1440 and 390, dev route states, flow wiring.
- `npm run e2e` (live stage, MOCK): `E2E: 5 passed, 0 failed` (run 4 times; one real feed per run; one earlier flaky assertion was fixed by sampling the age several times).
- Screenshots: `evidence/shots/` (owner-*, dev-* at 1440 and 390, e2e-owner-1440, e2e-dev-1440, owner-chart-tooltip-390).

## Stage
Deployed (`docker cp` + restart, healthy). Pre-deploy flow: `evidence/stage-before.json` (sha 6971f51e…) for rollback.

## Known gaps / unverified
- Gate/pile animation visually verified only through computed styles and one screenshot; no physical device (ESP32 unplugged). `rssi/fw/heapFree/chipTempC` paths verified with fixtures only; real firmware not tested.
- Activity list (connection, low food, refill, fault) is memory only: cleared on Node-RED restart; first status after start is a baseline, not logged.
- Toasts from events appear only on the MyPet tab (stock ui_toast showed on any tab). Not triggered live on stage (low-food event not provoked).
- Forecast is empty in MOCK mode by design (server returns days only for real device mode).
- Meal "Ghi chú" grams are always "Chưa cân" (no scale). Past scheduled slots with no record show "Chưa rõ / Không có ghi nhận" only from the first day that has data.
- Level-chart "Mới/Cũ": only the live reading can be Mới; stored samples are Cũ.
- E2E ignores the stock `/ui/loading.html` 404 (present before this work). Google Font link needs internet; falls back to system font offline.
- Not run: Safari/Firefox, `:has()` needs a current browser. Mobile 390 checked in Chromium emulation only.

## FIX1 (after REVIEW_A2.md, 03/12/2026)
Rollback copy of the previous build: `evidence/flows-a2-pre-fix1.json` (sha dee21d5d…ab45). New `flows-a2.json` sha256 `5d5ec8b61e151d3917b11257f099e9da6c999d2eb5a69ae9da7dfa11f0bf836d` (104 nodes; the only added wire is `s3-template -> a2-cache`). Deployed to stage (docker cp + restart, healthy, stage sha matches). Not committed, not promoted.

Counts (verbatim): `HARNESS: 64 passed, 0 failed` · `E2E: 5 passed, 0 failed` (one live feed this run).

| Item | Status | Test |
|---|---|---|
| P1-1 history on open: template sends `a2hello` once it binds (retry at most twice, 4 s apart, while history is missing); `a2-cache` answers only that socket; `connect` only counts sockets | done | `history not loaded ...` (1440, 390), `a2-cache: hello ...`, e2e `history table is filled within 3 s ...` |
| P1-1b button blocked "Đang tải lịch sử bữa ăn, chờ vài giây." / error sentence; server guard untouched | done | `history not loaded`, `history error`, `history not loaded (screenshot state)` |
| P1-2 one `slotModel` (done/miss/unk/due/none/na) for table, strip, Tuần này (5th count "Không ghi nhận"), schedule card, answer clause, bar tooltip; legend 4 items | done | `no-record slot: ... same counts`, `no-record slot today ...`, week text assertion |
| P1-3 level chart: hourly domain under 48 h, caption "Chỉ có dữ liệu từ … · N mẫu · Dữ liệu thử (MOCK)", always-visible dots (when ≤ 60 samples; denser series show only the live ring), live amber ring, dashed gap connector + gap hint, one sample = labelled dot | done | `level chart with 3 stored samples` (1440, 390), `7-day domain returns ...`, empty-history test |
| P2-1 MOCK chip "Máy giả lập", answer "(dữ liệu thử)", activity "· thử" | done | `MOCK: ...`, `MOCK header chip ...` (both widths) |
| P2-2 calm strip: ≤2 slot dots + "+N", fixed column height, no diamonds | done | `strip: at most 2 slot dots ...` (both widths) |
| P2-3 machine: plain cap, collar at the mouth, two-upright stand; no faces/boxes | done | `machine drawing ...` |
| P2-4 weak tests: e2e step now really asserts ≤ 3 s + one hello frame; flow test deep-compares every untouched base node and every unlisted field of changed nodes | done | `flow: every base node outside the delta is deep-equal ...` |
| P2-5 grouped activity (≤ 6 lines, time range) | done | `activity: a run ...` |
| P3-1 nice bar ticks (0 5 10) | done | `P3: nice bar ticks ...` |
| P3-2 mobile keeps Loại under the time (CSS `::after` from `data-type`) | done | same P3 test |
| P3-3 dev no-data reason follows the mode | done | `P3 dev: no-data reason ...` |
| P3-4 dev raw panel keeps text selection and is not rebuilt every second | done | same |
| P3-5 dev client id shown as suffix `…-stage` | done | dev route tests |
| P3-6 unknown-result sentence points to the Kỹ thuật page | done | `unknown (timeout)` |
| P3-7 manifest regenerated after the last test run | done | n/a |
| P3-8 record guard-refused scheduled command in the ledger | skipped: server guard/ledger slice, needs its own Review |  |
| Polish 1 hero as one unit (two 440 px columns centred, gap 72) | done | `hero reads as one unit ...` |
| Polish 2 order: hero, Cho Mun, history, charts | done | same |
| Polish 4 live level dot = only amber-ring point | done (hairline to the number skipped) | sparse chart test |
| Polish 5 steps line up with the button width, connectors fill with ok-600 | done | `hero ...` |
| Polish 6 forecast sparkline, "Đã chạy" uptime | done | `forecast card ...` |
| Polish 7 gap hint in tooltip | done | sparse chart test |
| Polish 3 table density / "+N lần cho thêm" disclosure | skipped: DESIGN §7.2 keeps the Ngày column; larger change, needs a design call |  |
| Polish 8 header/hero next-meal dedupe | skipped: ambiguous, both blocks are asserted and above the fold |  |

Test fixture changes (not assertion weakening): the activity fixture's disconnect event moved from 24 h ago to 5 h ago so it stays inside the 6 grouped lines; dev no-data and unknown-sentence assertions updated to the new copy; client id assertion now expects the suffix.
Unverified: real Node-RED dashboard `socketid` on `scope.send` (relied on by s3-dispatch already; e2e shows the hello round trip works on stage).

## FIX2 (04/12/2026, after REVIEW_A2_R2)

Pre-fix rollback copy: `evidence/flows-a2-pre-fix2.json` (sha 5d5ec8b6…). New `flows-a2.json` sha `b700516a32fe92706483fde1335137ab1298e08458060b0bcf7726893b66b53a`, 105 nodes (14 added, 13 changed, 2 removed), deployed on stage only (docker cp + restart, healthy, `/data/flows.json` sha matches).

| Item | Status | Test |
|---|---|---|
| P2-R2-1 new function node `a2-gate` on `s3-template -> a2-gate -> a2-cache` (the direct wire is gone). Forwards only `{a2hello:true, socketid}` with no other keys and with a `socketid` that `ui_ui_control` itself saw connect (this dashboard version has no `_client`; the client-sent `socketid` is only trusted when it is in the server-built socket set). Emits a fresh object. Rate limit per socket: >= 2 s apart, at most 3 per rolling 60 s (rolling window instead of "3 per connect", because the dashboard re-creates the owner template on every tab switch and a per-connect cap would stop history loading after three visits). Socket set capped at 50 (oldest evicted), 48 h TTL, `lost` removes, connect resets hello budget. | done | `a2-gate: forged history/level/connect frames ... never reach or change the cache`, `a2-gate: hello flood is limited ...`, `a2-cache: the socket set is capped at 50 ...`; wire assertions updated |
| P3-R2-1 base copied to `tests/fixtures/base-flow.json` (sha 6971f51e…), used by `build-a2.mjs` and the base-equality test; no sibling directory needed | done | `flow: every base node outside the delta is deep-equal ...` |
| Kỹ thuật tab (and owner tab) opens scrolled to the top: on bind of a new view root both templates reset scrollTop of the root's ancestors and the window | done | harness `scroll: the owner / Kỹ thuật tab opens scrolled to the top ...` (fail when the call is removed), e2e `tabs open scrolled to the top ...` |
| Owner answer with no meal yet: "Hôm nay Mun chưa ăn bữa nào" (before 07:00 and for the no-record fallback; "(dữ liệu thử)" rule unchanged) | done | updated assertion in the next-meal test |

Test changes: one sentence assertion updated to the new copy; wire assertions point to `a2-gate`; node count 104 -> 105; nothing weakened. Not covered: real Node-RED forged-client attempt against stage (the gate is exercised through `runFn` on the shipped function and live hello still passes via the gate in e2e).

## FIX3 tooltips (04/12/2026, after bench; Kỹ thuật page + timeSync P3)

Pre-fix rollback copy: `evidence/flows-a2-pre-tooltips.json` (sha b700516a…, the version live on production). Diff in `evidence/delta-tooltips.json`: 105 nodes before and after, nothing added or removed, only `a2-dev-template` (`format`) and `a2-dev-model` (`func`) changed. Not deployed, e2e not run, no server guard / owner route / `a2-gate` / mongo / broker / TLS / topic change.

| Item | Status | Test |
|---|---|---|
| Info tooltip on every row label of every Kỹ thuật card (Thiết bị, MQTT incl. topic table headers and the five topic rows, Cơ sở dữ liệu, Node-RED, Dashboard, Điều kiện cho ăn), the four raw-packet headings, Nhật ký lệnh column headers, Lệnh chưa rõ kết quả block, "Thử một cữ theo lịch". Copy in one map `DEV_HELP` (exposed as `scope.a2dHelp`); an unknown key renders a plain label | done | `tooltips: every label ... non-empty tooltip entry` (65 labels counted per card), `copy is plain Vietnamese ...` |
| Copy checked against firmware r3 + flow: levelPct 100 % at 5 cm, 0 % at 25 cm; lowFood on < 20 %, off at >= 25 %; feed blocked at <= 5 % (firmware and server); telemetry 5 s (12/min), status 30 s (2/min), telemetry stale > 15 s, status stale > 45 s; FEED_OPEN 0.8 s; command TTL 30 s + 15 s grace; ack reasons from `feed_controller.h`; "ước lượng", no grams, no hostnames or secrets | done | regex assertions on the map |
| Interaction: hover and keyboard focus (labels are `tabindex=0`, dotted underline), `role=tooltip`, `aria-describedby` set while open, 400 ms first delay, instant no-animation switch while open or within 250 ms of closing, fast exit, Escape closes, opacity + 4 px transform only (120 ms in, 80 ms out), reduced motion = none, flips above/below and clamps, never over the label or the value cell, max width 320 px, one element on `<body>` with `position:fixed` so cards and the dashboard shell cannot clip it, no external library | done | role/aria/Escape/blur test, delay/instant test, reduced-motion test, per-label geometry test at 1440 and 390 |
| Panels rebuild every second (age text): focus, hover target and an open tooltip are carried to the new node | done | `stay open and keep keyboard focus while the panel is rewritten` |
| Disabled buttons: wrapper takes the pointer and (when disabled) focus so the explanation is reachable by hover and keyboard | done | `disabled test-feed button ...`, geometry loop |
| P3 timeSync: firmware r3 sends `timeSync` only in `ack` payloads (main.cpp `hookEmitAck`; telemetry, status and event do not carry it). The model now scans telemetry, status, ack and event and the page shows the newest boolean with its source and age, e.g. "true · từ ack, 3 phút 0 giây trước"; "Chưa có dữ liệu (firmware chưa gửi)" only when never seen | done | `timeSync: shown from ack (or status) ...` |

Screenshot: `evidence/dev-tooltip.png` (distanceCm tooltip open at 1440). Test changes: none of the 69 earlier tests or assertions modified; 10 tests added (harness 69 -> 79).
Unverified: real Node-RED dashboard 3.6.6 shell (the harness reproduces its CSS rules and AngularJS 1.8, but a transformed ancestor or a different `z-index` stack in the real shell is not covered; the tooltip is on `<body>` to avoid this); touch devices (tooltips are a laptop hover/focus feature, no long-press); timeSync from a physical ESP32 (fixture payloads only, field name taken from main.cpp).

## FIX4 layout (04/12/2026, tidy Node-RED editor layout)

Pre-layout copy: `evidence/flows-a2-pre-layout.json` (sha 3ef455eb..., the FIX3 flow). New `flows-a2.json` sha `858147db3f52427e50f96ef2c639599b869edf0ed954c3151ffb45738b6efa4b`, 149 nodes = 105 + 6 `grp-*` groups + 22 `lo-*` link out + 16 `li-*` link in. Not deployed, e2e not run, no stage/production change.

- `layout-a2.cjs` (deterministic, called at the end of `build-a2.mjs`): 4 groups on MyPet (Nhận dữ liệu từ máy, Lệnh cho ăn, Dashboard, Telegram), 2 on MyPet History. A node on a laid-out tab that matches no group throws. The 22 link outs replace 25 cross-group edges; several sources share one `link in` per target; names are "→ <target name>"; `l:true` so the editor shows the label. Wire order inside each port is kept (the link takes the slot of the first crossing target). Existing cross-tab links (link-ack, s3-range-*, s3-history-*) untouched; `s3-range-out` moved into the dispatch group so it needs no extra hop.
- Only x, y, g and wires-to-link-nodes change on existing nodes (79 nodes touched; `evidence/delta-layout.json`). No function code, config node, ui_template, topic or guard change (asserted byte-equal).
- Tests added (harness 79 -> 84): graph equivalence (every pre-layout edge exactly once, direct or one hop), reachability per output port, only-x/y/g/wires delta, group membership + no wire crosses a group + link node naming/positions, layout deterministic + throws on an unassigned node. Older tests that read the flow now use `logical` (link hops collapsed back, x/y/g from the pre-layout file) so their assertions are unchanged.
- Editor evidence: throwaway Node-RED 5.0.8 in safe mode (flows not started) on a scratch userDir, `evidence/editor-mypet.png`, `editor-history.png`, `editor-flow01.png` (zoom-to-fit, palette and sidebar hidden, dialogs closed). Container and scratch dir removed.
Unverified: delivery through link nodes in a running Node-RED (the harness runs function code in a vm, not the Node-RED runtime; delivery is proven at graph level only; a link hop adds one async tick, no ordering-sensitive guard/persist edge is cross-group). The editor shows a "Recovered Nodes" tab in the scratch instance (nodes without flow id, same base flow); not investigated.

## FIX5 schedule editor (04/12/2026 night)

Rollback copy: `evidence/flows-a2-pre-fix5.json` (sha 858147db..., FIX4, live on production). New `flows-a2.json` sha `25f07faa25cfdff58a7d0df6fc65c18c7ff04a1174b18beadfa9bc3e0a45e803`, 156 nodes (107 logical + 6 groups + 25 link out + 18 link in). `evidence/delta.json`: 18 added, 15 changed, 4 removed (`sched-morning`, `sched-evening`, plus the two old toasts). The builder now also writes `evidence/flows-a2-pre-layout.json` (the FIX4 one is kept as `flows-a2-pre-layout-fix4.json`). Not deployed anywhere.

What changed
- Schedule = 1-8 meals "HH:MM" (VN), sorted, unique, >= 30 min apart (also across midnight). Default 07:00/18:00. Default names by time (sáng < 11:00, trưa < 15:00, chiều < 19:00, tối), repeated names numbered.
- `fn/a2-sched-lib.js` (shared logic, pasted by the builder into `schedule tick`, `schedule editor`, and its pure part into the dev model). File `/data/mypet-schedule.json` (env `MYPET_SCHEDULE_FILE` overrides), atomic tmp+rename, holds versions `{from, meals, old, source}` (<= 20, oldest folded into `base`), `lastFired`, `rev`.
- `a2-sched-inject` (15 s, once at start) -> `schedule tick` -> `fn-build-cmd` with `{payload:'schedule',topic:'source'}`. Key `YYYY-MM-DD HH:MM` is saved before the message leaves. No catch-up. fn-build-cmd guard/ACK/persist untouched.
- `schedule editor` (from `s3-template`, `tg-dispatch` output 3): checks socket id, shape, size, rate (1 s apart, 10/min), validates, saves, broadcasts `a2sched` to the owner page, records the change in the activity list. Mongo is not involved (history-writer record skipped, the file keeps old/new/source).
- Owner page: "Sửa lịch" button on the schedule card opens a dialog (time inputs, + Thêm bữa, ×, Lưu/Hủy, inline reasons, existing toast on success, Escape, focus trap, fits 390 px). Next meal, countdown, header, answer sentence ("đã ăn đủ N bữa"), today list, strip (dense dots above 4 meals), Tuần này, bar tooltip all use the live schedule. `mp-ui-model` `ui.nextMeal` and `ui.sched` follow it.
- Telegram: `/lich` shows it, `/lich 07:00 12:00 18:30` replaces it (also `7h30`, commas), reply through new `tg-sched-reply`; `/help` and the bot menu list `/lich`. Only chats already allowed by tg-dispatch.
- Kỹ thuật: new card "Lịch cho ăn" (schedule, file path, last fired key, next fire, last change, file errors) with tooltips.

Decisions
- 0 meals: NOT allowed (min 1; the last row cannot be removed, server refuses an empty list).
- History: full version approach. A slot time T on day D is expected only if the version in force at that moment (D + T) contained T; before the first saved version the 07:00/18:00 default applies. A version takes effect from the start of the saving minute (so a slot added in its own minute still fires and is judged). Past days are never re-judged with a later schedule.
- Unsorted input is sorted, not rejected.

Tests: `npm test` -> `HARNESS: 110 passed, 0 failed` (84 earlier + 26 new: validation, names, tick x6 incl. VN midnight / 23:59 / restart same minute / added or removed just before / persistence / file states, editor x5, Telegram x2, mp-ui-model, dev model, shared lib, flow delta, client-vs-server validation, live schedule with 1 and 4 meals, history change mid-week, editor at 1440 and 390, sched sync, Kỹ thuật card). Three existing assertions were updated only for the new node count (105 -> 107) and the extra `s3-template` wire. Screenshots: `evidence/shots/schedule-editor-1440.png`, `schedule-editor-390.png`.
`npm run e2e`: NOT RUN. A schedule step was added to `tests/e2e.mjs` (syntax checked only).

Stage: not deployed, e2e not run. Reason: container `mypet-stage-nodered` now has `MYPET_DEVICE_MODE=device` on the real EMQX broker (client id ...-stage), not MOCK as in earlier A2 runs, so a schedule command from it could reach the real ESP32 (forbidden by the prompt). I started it only to read its env and stopped it again (state restored: Exited). Control must provide a MOCK stage, or run the e2e step by hand.

Known gaps
- Stage e2e (save a slot 1-2 min ahead, one command + completed, restore) unverified; real dashboard `socketid` on `scope.send` for the save message (the editor refuses messages without a known socket) unverified in a real Node-RED. If missing, saving shows "Tải lại trang".
- Not recorded in the Mongo history writer. Telegram blocked-schedule notification out of scope.
- 15 s tick: a stalled event loop spanning a whole minute skips that slot. Corrupt file = default schedule with a load error on Kỹ thuật (the next save overwrites it).
- Time input shows 12 h or 24 h by browser locale (value is always 24 h).

### FIX5b (after REVIEW_SCHEDULE, P2-1 and P3-3)
New `flows-a2.json` sha `c804399b4d101337159527106bb75a3d3b1fe883884f151398bbf2f41b4dd054` (rollback `evidence/flows-a2-pre-fix5.json` kept). Not deployed, e2e not run.
- P2-1: the schedule editor uses the result of `persist`. A failed file write keeps the change in memory (tick keeps firing until restart) and returns `ok:true` plus a warning ("Đã đổi lịch, nhưng chưa ghi được vào máy chủ — lịch sẽ quay về như cũ nếu Node-RED khởi động lại."). The owner page closes the dialog with a sticky amber toast (not green); the Telegram reply starts "Đã đổi lịch cho ăn: ..." and adds the warning. Tests: `FIX5b failed write ...`, `FIX5b owner page ...`.
- P3-3: separate rate buckets for the dashboard and Telegram (tested both ways).
- `npm test`: `HARNESS: 112 passed, 0 failed`.
