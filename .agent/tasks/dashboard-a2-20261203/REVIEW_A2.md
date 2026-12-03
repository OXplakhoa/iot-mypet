# REVIEW A2 "Sân khấu máy" + route Kỹ thuật (independent Review, 03/12/2026 ~23:15)

Candidate: scratchpad copy `a2review/a2/` (`flows-a2.json` sha `dee21d5d8f43…ab45`), base `base-flow.json` sha `6971f51e…f1`.
Stage `mypet-stage-nodered` `/data/flows.json` sha = `dee21d5d…ab45` (the candidate is the live stage flow).
Rebuild check: `build-a2.mjs` run offline on a copy against the base produces the identical sha `dee21d5d…` (reproducible).
Nothing was edited in the reviewed copy, nothing deployed, no feed or "Thử một cữ" button pressed (0 `stage3` frames sent by
the review browser).

## Verdict: PASS WITH FIXES

There are no safety or correctness blockers. The server-side guard, two-stage ACK, requestId dedup and resolve path are
byte-identical to the base. Three P1 items must be fixed before the 05/12 demo: history on page open, one truth for
schedule slots that have no record, and the near-empty level chart. Each P1 needs a re-run of harness + e2e and a short
re-review.

## A. Safety and correctness

1. **Diff (verified independently, node by node, every field).** 13 added, 2 removed (`toast-alert`, `toast-recover`),
   13 changed. That matches `evidence/delta.json`.
   - Unchanged: `emqx-mongo-broker`, `emqx-mongo-tls`, `emqx-mongo-store`, `emqx-feed-gate`, `fn-build-cmd` (the canFeed
     guard: unresolved/busy, unknown previous, no status, offline/stale status, stale telemetry, invalid/FAULT, FEEDING,
     level ≤ 5), `fn-ack`, `fn-sweep`, `fn-resolve`, `s3-dispatch`, `s3-correlate`, `emqx-gate-state`
     (`mypetHistoryReady`), `mp-ui-model` code (only its wires), legacy `test.mosquitto.org` broker and the `Env` tab.
     The four `mqtt in` nodes changed only their `wires`, adding the read-only `a2-tap`. Topics are untouched.
   - Dangling wires: none. `fn-event` outputs 1 and 2, the only base wires into the removed toasts, now go to `a2-toast`.
     `fn-telegram` still gets output 1.
   - New function nodes are guarded against missing fields (`typeof` checks, defaults, `try` around `fs`). None mutates a
     message it receives: `a2-tap`, `a2-st-fn` and `a2-db-tap` return null, and `a2-toast` builds a new object.
   - Browser exposure on the dev route: mode, DB name, journal size, process memory, Node-RED/Node versions, socket-id
     tails, the EMQX **client id** and a masked host suffix. No password, URI, token or user name. `MYPET_EMQX_USER`,
     `MONGO_URI` and `TELEGRAM_BOT_TOKEN` are not read; only a boolean "Telegram configured" is sent. Acceptable. Client
     id plus host suffix is P3 (see the fix list).
   - "Thử một cữ theo lịch": it existed in base (`s3test` → `{stage3:'test'}`). The new button sends the same message
     → `s3-dispatch` → `{topic:'source',payload:'schedule'}` → the unchanged `fn-build-cmd` guard → `emqx-feed-gate`.
     The two-step arm (click → "Bấm lại để gửi thật", 5 s) is client-side only. The server guard is the real gate. OK.
   - Resolve: same path as before (`select` on change, then `resolve` with `confirm:true` into `fn-resolve`).
     `fn-resolve-options` now feeds only the dev template, so the owner page has no resolve control (intended).
2. **Honesty.** Grams are always "Chưa cân". ACK is never shown as grams. Unknown (timeout) stays a static `unk` chip
   and is never success. MOCK is labelled in the table notes, the forecast card, the chart tooltip and the dev route.
   Gaps:
   - The hero answer and "Hoạt động gần đây" present MOCK feeds as real ("Mun vừa được cho ăn thêm · Lúc 23:04").
     See P2-1.
   - **Schedule slot with no record (Control's observation, confirmed live).** Today the table and "Lịch cho ăn hôm nay"
     show `Chưa rõ · Không có ghi nhận` for 07:00 and 18:00. The strip shows two `unk` (indigo) dots. "Tuần này" counts
     0 Chưa rõ. The answer says "Mun vừa được cho ăn thêm" (or "Chưa có ghi nhận bữa sáng" in other branches). That is
     four surfaces with three truths.
   - **Decision:** "Chưa rõ" is reserved for a command that was sent and has no final result (DESIGN §4: timeout of a
     sent command). A past slot with no ledger row means no command is on record. Node-RED may have been down, or the
     guard refused the scheduled command: `fn-build-cmd` blocks without writing a ledger row, so a guard-refused schedule
     leaves no trace. Such a slot is neither "Chưa rõ" nor "Lỡ bữa". "Lỡ bữa" stays reserved for a recorded refusal,
     server label S3-R4.
   - The correct status is **"Không có ghi nhận"**: neutral chip `mute` (ink-400 outline), strip dot = dashed ink-400
     ring. It is counted in its own "Không ghi nhận" bucket in "Tuần này". The answer sentence names it. Fix: P1-2.
3. **History loading vs feed button: No, the button is not blocked.** Measured live (7 fresh page loads):
   - `a2-cache` sends the cached `s3history` frame to the new socket about 200 ms after connect. The frame reaches the
     browser (seen on the websocket), but the template's `$watch` is not registered yet, so it is dropped.
   - History therefore appears only with the next 30 s `hist-ui-tick`: after 1.7–2.2 s, 16.8 s, or more than 25 s in
     one trial.
   - During that window the answer reads "Đang tải lịch bữa ăn…" and the table reads "Đang tải lịch sử bữa ăn…", but
     **the feed button is enabled with no reason**. Observed for 12–25 s.
   - The server guard "history not ready" (`mypetHistoryReady`, store readiness) is intact and enforced, so this is not
     a safety bypass. It is still an owner-honesty gap: the owner can feed without seeing whether Mun already ate.
     Fix: P1-1.
4. **Harness re-run** (copy in scratch, `npm ci`, playwright 1.63.0, cached chromium-1243):
   `HARNESS: 40 passed, 0 failed` (verbatim).
   - E2E was not re-run: every run performs one real feed and the prompt forbids live feed clicks. The Implement
     evidence says `E2E: 5 passed, 0 failed`.
   - Test weaknesses found:
     - `tests/e2e.mjs:18` "history table fills (cached on connect)" waits up to 45 s, so it passes on the 30 s refresh
       and does not prove the cache. The name over-claims.
     - `tests/harness.mjs:352` "base fields untouched" asserts only that the nodes exist, not that their fields are
       unchanged. The independent diff above covers it.
     - `tests/e2e.mjs` console filter drops every message matching `404 (Not Found)`. The response listener still
       catches non-loading.html 404s, so the effect is small.
     - The harness has no state for "history not loaded yet" and none for the no-record schedule slot, the two defects
       above.
   - `A2_MANIFEST.sha256` is stale for 14 screenshots. The harness and e2e re-ran after the manifest was written
     (23:04:45 vs 23:05). P3.

## B. Product and design (live stage, MOCK, 1440×900 and 390)

What works:
- The ink header with the eyes (they read as cat eyes when zoomed) and the toolbar hidden on both tabs.
- Answer and feed button above the fold (button bottom 403 px of 900).
- An integer level with a Mới chip on the kibble line.
- Gate and pile follow ACK, covered by the harness.
- A clean table with sticky day headers.
- Chart tooltips on hover, focus and tap.
- No horizontal page overflow at 390.
- The dev route is dense and honest, with real MQTT, DB, socket, raw and command-log data.

Defects found by eye:
- **The level chart is almost blank.** Stored points: 85 % (02/12 23:25), 75 % and 40 % (03/12 22:55 and 23:10), plus
  the live 40 %. On a 7-day axis they pack into the last ~3 % of width. Sample dots are `opacity:0` until hover, and an
  isolated sample is a `h.01` stub, so the 02/12 sample is invisible. The result is a grid with a 1 px sliver at "nay".
- **The summary strip is noisy and overflows.** Today has 15 dots in one flex row (13 diamonds for extra meals plus 2
  `unk` dots). The row runs past the 1400 px container edge (to about x=1418) because `.dots` does not wrap and the
  grid cell is about 190 px. The diamond shape for "extra" is not in the legend.
- **The machine has two diagram parts.**
  - Bottle-base box: a rectangle with two transducer circles and two "label" lines. It reads as an HC-SR04 module, or as
    a second pair of eyes that competes with Mun's.
  - Servo box: a rectangle with two screw dots on a pole, which reads like a robot face on a stick.
  - These fail §7.1 "calm product illustration".
- Bars: y-ticks 0 / 7 / 13 are not round numbers.
- "Hoạt động gần đây": 8 identical "Đã cho ăn thêm" lines with no MOCK marker.
- At 390 the "Loại" column is hidden, so Theo lịch vs Cho thêm is lost on mobile.
- Hero at 1440: about 220 px of dead paper between the level number and the action column.
- "Dự báo" and "Sức khỏe máy" cards are mostly empty space.

## Fix list (prioritised)

Paths are relative to the candidate dir (`work/ui-a2-20261203/`).

| # | P | Where | Exact intended result |
|---|---|---|---|
| P1-1 | P1 | `fn/a2-cache.js:15` + `a2-template.html:627` `bind()` + flow wires | Cache-on-connect must reach a template that is ready. In `bind()`, after the first successful bind, call `scope.send({a2hello:true})`. Wire `s3-template` output to `a2-cache` as well as `s3-dispatch`; `s3-dispatch` already ignores unknown messages. `a2-cache` answers `msg.a2hello` with the cached `s3history` + `s3levelHistory`, using the incoming `msg.socketid`. Keep `connect` handling for socket counting only. Result: history fills within about 1 s of opening, every time. |
| P1-1b | P1 | `a2-template.html:199` `canFeedNow()` + `:285` `reasonText()` | While `!S.hist` or `S.hist.days` is empty (not an error), the button stays disabled. The reason line reads "Đang tải lịch sử bữa ăn, chờ vài giây." On error it reads "Chưa đọc được lịch sử bữa ăn nên chưa cho ăn được." The server guard is unchanged. Add harness states "history not loaded" and "history error" (button disabled plus that sentence) at 1440 and 390. |
| P1-2 | P1 | `a2-template.html:231` (dayRows), `:244` dotClass, `:277–283` answer, `:412` weekCounts, `:447` schedule card | **One model for schedule slots.** Write one `slotModel(day)` used by table, strip, "Tuần này", "Lịch cho ăn hôm nay", answer and bar tooltip. States: `done` Đã cho ăn, `miss` Lỡ bữa (recorded schedule refusal), `unk` Chưa rõ (sent, no result, incl. Đang chờ only while pending), `due` Sắp tới, `none` **Không có ghi nhận** (past slot, no record). `none` uses chip `mute`, strip dot = 12 px dashed `--ink-400` ring, and "Tuần này" gets a fifth count "Không ghi nhận". The answer gets a clause when a past slot is `none`, e.g. h "Mun vừa được cho ăn thêm", s "Lúc 23:04. Bữa 07:00 và 18:00 không có ghi nhận." Legend stays ≤ 4: Đã cho ăn · Chưa rõ · Lỡ bữa · Không ghi nhận. "Sắp tới" is explained by its "Sắp tới" chip in the table. The `fk` rule (only from the first day with data) stays for the table and strip. Harness asserts identical counts across the four surfaces for one fixture. |
| P1-3 | P1 | `a2-template.html:481` lvlPoints, `:492–520` renderLevelChart, `a2-theme.html:183` | **Honest, informative sparse chart.** (a) If the sample span is under 48 h, the x-domain becomes `[firstSample − 1 h, now]` with hourly or 3-hourly ticks ("22:00", "23:00", "nay"). The caption reads "Chỉ có dữ liệu từ 23:25 02/12 · N mẫu" plus "· Dữ liệu thử (MOCK)" when `mode==='mock'`. A 7-day domain returns automatically once the span is ≥ 48 h. (b) Sample dots are always visible: r 3.5, `--amber-500` fill, 1.5 px `--card` stroke. The live point is an amber ring. Isolated samples draw as dots, not `h.01`. (c) A gap over 6 h is a dashed `--line-strong` connector, not a jump. (d) With 0–1 samples, keep the §5 empty state, and if a live value exists show it as one labelled dot ("Bây giờ 40%"). Never a blank grid. |
| P2-1 | P2 | `fn/a2-owner-feed.js` + `a2-template.html:280` answer, `:453–456` activity, header | **MOCK visible where claims are made.** Add `mode: env.get('MYPET_DEVICE_MODE')` to the `a2` owner message (no secret). When it is mock, the header shows a small `mute` chip "Máy giả lập" after the status text. The answer sub ends with "(dữ liệu thử)" when the meal it cites has `mock:true`. Activity items from mock meals get "· thử". |
| P2-2 | P2 | `a2-template.html:385` strip + `a2-theme.html:144–153` | **Calm strip.** Per day: at most 2 slot dots (07:00, 18:00) from the P1-2 model, then extra meals as one text badge "+13" in `--t-micro` `--ink-600`. Diamonds are removed. `.dots` gets `flex-wrap:nowrap; max-width:100%`. Each column has fixed height, so nothing wraps or overflows at 1440 or 390. The strip tooltip/aria per day reads "T4 02/12: 0/2 theo lịch, 2 cho thêm". |
| P2-3 | P2 | `a2-template.html:42–44` (servo post + box), `:57–60` (sensor box, transducer circles, label lines) | **Product shapes, not parts.** The bottle base gets one rounded cap/dome (e.g. `path` 196→264 wide, 14 px tall, r 7, `--card` fill, ink 1.5 px). No circles, no lines. The servo box and pole are replaced by a slim collar around the bottle mouth (rounded rect 76×14 at y≈378) that carries the gate pivot, plus one quiet stand: two thin uprights from the floor line to the collar, symmetric about the bottle axis. No faces, no screws, no dots. Gate and pile behaviour stay unchanged. Check the 1440 and 390 screenshots for "nothing reads as a label or a face". |
| P2-4 | P2 | `tests/e2e.mjs:18`, `tests/harness.mjs:352` | Rename the e2e step or make it real: assert history is filled within 3 s of `goto` (valid after P1-1). Make the flow test assert deep equality of every base node not in the delta list (ignoring `x`/`y` only if the builder changed them; it did not). |
| P2-5 | P2 | `a2-template.html:458` activity | Group runs of the same kind within 30 min into one line: "Đã cho ăn thêm 7 lần · 22:58–23:04". Keep ≤ 6 lines. |
| P3-1 | P3 | `a2-template.html:566` bars | Nice ticks: step ∈ {1, 2, 5, 10}, 3 ticks max (0, 5, 10 → max 15 for 13). |
| P3-2 | P3 | `a2-theme.html:285` | At ≤ 600 px, do not hide "Loại": render it as a `--t-micro` second line under the time ("Theo lịch" / "Cho thêm"). |
| P3-3 | P3 | `a2-dev.html:59` | The no-data reason follows the mode: "thiết bị giả lập chưa gửi" when mode is mock, "firmware chưa gửi" otherwise (e.g. `timeSync` in MOCK). |
| P3-4 | P3 | `a2-dev.html:159` | Do not reset `S.sig` every second. Re-render only the age cells, so the raw `<pre>` blocks keep text selection while a developer copies JSON. |
| P3-5 | P3 | `fn/a2-dev-model.js` (`clientId`, `host`) | Show only the client-id suffix (`…-stage`) or remove it. The masked host is fine. The dashboard has no per-route auth, so the dev route is as public as the owner page. |
| P3-6 | P3 | `a2-template.html:291` reason (unknown) | Point the owner to the dev route: "Chưa rõ lần cho ăn trước ra sao. Kiểm tra máy rồi xác nhận ở trang Kỹ thuật." (resolve moved there). |
| P3-7 | P3 | `A2_MANIFEST.sha256` | Regenerate the manifest after the final test run (14 screenshot hashes are stale). |
| P3-8 | P3 | follow-up slice (server, needs its own Review) | Record a guard-refused **scheduled** command as a ledger row (status `blocked`, reason). History can then show "Lỡ bữa · Máy mất kết nối" instead of "Không có ghi nhận". Not in A2 scope: it touches the guard/ledger path. |

## Polish for "wow" (≤ 8, within DESIGN.md: tokens, operate mode, amber = live only, no decorative motion)

1. **Hero balance at 1440:** grid `minmax(0,1fr) 440px` with the stage right-aligned to the action column (gap 56).
   This closes the ~220 px dead band so the bottle and the answer read as one unit.
2. **Reorder for the owner's question:** hero → "Cho Mun" cards (Lịch hôm nay, Tuần này, Dự báo, Sức khỏe) → history
   table → charts. Today's answers then sit just below the fold instead of after 15+ table rows.
3. **Table density:** drop the repeated "Ngày" cell (the sticky day header already carries it). Collapse each day to
   its scheduled rows plus a "+N lần cho thêm" disclosure row when extras > 3. Expanding it is a 200 ms opacity
   crossfade.
4. **Live level dot on the chart:** the "nay" point is the only amber-ring point, with a 1 px amber hairline to the
   kibble number. Amber then stays strictly "live", with no pulse loop.
5. **Step line polish:** align the 3-step progress under the button using the button width (today the circles are
   inset and the first label floats). Fill the connector between done steps with `--ok-600` over `--d-base`.
6. **Card fill:** "Dự báo" with no forecast shows a small level-trend sparkline from the same points with "Chưa đủ dữ
   liệu để dự báo". "Sức khỏe máy" adds "Đã chạy 39 phút" (uptimeS) and "Tin gần nhất 2 giây trước", both data the
   system already has.
7. **Tooltip micro-detail:** tooltip enters 120 ms opacity + 4 px, never moves on data refresh (already true). Add the
   gap hint "Không có mẫu 22 giờ" when hovering inside a dashed gap (P1-3c).
8. **Header:** keep "Bữa tới 07:00" in the header only at ≥ 1024 px, and drop the duplicate "Bữa tới" block label in
   the hero at that width. Show the countdown ("còn 7 giờ 51 phút") as the hero line under the answer. One fact, one
   place.

## Re-review scope after fixes

P1-1/1b, P1-2, P1-3 and P2-1..P2-3:
- harness at 1440 and 390, including the new states: history not loaded, history error, no-record slot consistency,
  sparse chart.
- one e2e run: ≤ 1 feed, history within 3 s.
- screenshots: hero, strip, chart in MOCK.
- diff confirming no change outside `s3-template`, `s3-theme`, `a2-*` nodes and the new `s3-template → a2-cache` wire.
