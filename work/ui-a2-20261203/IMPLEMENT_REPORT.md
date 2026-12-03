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
