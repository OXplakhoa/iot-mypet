# Independent UI/flow review — 2026-10-24

Scope: the current 67-node `nodered/mypet-flow.json` plus the corresponding
`ui/*.html`, `ui/model.js`, and `ui/chart.js`. The flow SHA-256 reviewed is
`730b73ae5ef57bdc27b4841ded93d5f08d15af33ce32c7247c16ec22b0d496b5`.
This was a source-only review. No Docker, browser, MQTT, Telegram, or network
check was run, and no source file was changed.

## Findings

### P1 — The feed command can bypass the dashboard gate

- `ui/model.js:9-15` computes the visible `canFeed` decision, but
  `nodered/mypet-flow.json:523` (`fn-build-cmd`) does not recheck telemetry
  freshness, `sensorValid`, the numeric level range, `FAULT`, or the low-level
  cutoff. It checks only pending/unknown requests and the device status.
- The scheduled injects connect directly to `fn-build-cmd`
  (`nodered/mypet-flow.json:459-485` and `:489-515`), and both action buttons do
  the same (`:407-455`). They never pass through `mp-ui-model`.
- `mp-ui-model` starts 0.5 s after deployment and then updates every 2 s
  (`nodered/mypet-flow.json:1127-1146`). Before its first `enabled` output, or in
  the two-second window after state changes, the button can still be clicked.
  Browser-side disabling cannot protect the MQTT publish path.

An isolated execution of the actual function bodies confirmed that a fresh
telemetry message with `sensorValid:true`, `levelPct:50`, and `state:'FAULT'`
produces `canFeed:false` from `mp-ui-model`, while `fn-build-cmd` publishes a
new `feed` command. The same happens with live-but-old telemetry.

Minimum fix: make `fn-build-cmd` the authoritative gate. Before adding the
request to `pending`, require a fresh live telemetry record (at most 15 s old), a
valid finite `levelPct` in `[0,100]`, `state !== 'FAULT'`, and the agreed low-level
threshold, while retaining its existing pending, unknown-outcome, status-stale,
offline, and no-status checks. Return a `blocked` history row for each rejected
case. Leave the UI `enabled` output as presentation feedback.

### P1 — A retained status is invalidated in flow state but the UI ignores that invalidation

- `nodered/mypet-flow.json:717` correctly sets `statusStale=true` and
  `deviceOnline=false` when a retained status arrives.
- `ui/model.js:3` (`nodered/mypet-flow.json:1153`) instead derives `online` only
  from `lastStatus.at` and `lastStatus.state`. It reads neither flag.

If a retained status arrives while the previous live status is less than 45 s
old, the header still says the device is online and the feed buttons can be
enabled, even though `fn-status` has explicitly invalidated the status. The
command node will later block on `statusStale`, but the UI presents a false
ready state and creates a clickable action that must fail.

Minimum fix: include the stored flags in the model, for example:

```js
const statusStale = flow.get('statusStale') === true;
const deviceOnline = flow.get('deviceOnline') === true;
const online = !statusStale && deviceOnline &&
  !!st && st.state === 'online' && now - st.at <= 45000;
```

### P2 — Out-of-range telemetry is accepted as valid and can overwrite the validated level panel

- `nodered/mypet-flow.json:67` (`fn-telemetry`) treats any finite number as
  valid; it omits the `>= 0` and `<= 100` bounds used by `ui/model.js:5` and
  `ui/chart.js:2`.
- `nodered/mypet-flow.json:71-74` sends that result directly to `tpl-level`,
  while `mp-ui-model` also sends the level panel at `:1155-1161`.
- `ui/level.html:3-5` renders `levelValid` and uses `level` in the displayed
  percentage and CSS width. The direct telemetry message does not contain the
  `ui` object that `ui/level.html:2,6-8` expects.

A reading such as `levelPct:150` with `sensorValid:true` is shown as `150%` and
produces a width above 100% until the next UI tick replaces it. An invalid
reading can likewise briefly show the no-data message rather than the sensor
fault message because the direct message has no `msg.ui`.

Minimum fix: use the same finite/range validation as `mp-ui-model` and
`mp-chart-value` in `fn-telemetry`, and remove the direct `fn-telemetry` to
`tpl-level` wire so the level panel has one validated source through
`mp-ui-model`. If immediate sensor updates are required, merge the complete UI
state into every telemetry update instead of overwriting it with a partial
message.

### P3 — The resolve button stays enabled after the unknown outcome is resolved

- `nodered/mypet-flow.json:1153` enables `btn-resolve` for either `timeout` or
  `resolved_unknown`.
- `fn-resolve-options` at `:803` also offers `resolved_unknown` entries, while the
  explicit confirm branch of `fn-resolve` accepts only `timeout`.

After an operator resolves a request, the unresolved record remains for the
30-minute retention window. During that time the button remains enabled and
the dropdown remains populated, but every confirmation returns “khong con
unknown … khong resolve”. The feed buttons are not affected.

Minimum fix: enable `btn-resolve` only when at least one record has status
`timeout`. Either omit `resolved_unknown` from the selectable options or render
those entries as read-only history/status information.

### P3 — Timeout history is labelled as a device response

- `fn-sweep` records a timeout with `kind:'ack'` at
  `nodered/mypet-flow.json:601`.
- `ui/history.html:3` maps `ack` to **Phản hồi** (“Response”), so an UNKNOWN
  timeout is presented under a response label even though its summary says
  `outcome UNKNOWN`.

Minimum fix: emit `kind:'timeout'` and add a corresponding label such as
**Hết thời gian phản hồi**, or map the timeout summary explicitly in the
history template.

## Checks that passed

- **Passthru / unintended feed:** `sel-resolve` has `passthru:true`, so the
  five-second options refresh does reach `fn-resolve`. The refreshed payload is
  a descriptive `unknown: …` string, not a valid request id, and `fn-resolve`
  has no MQTT output. The refresh therefore cannot publish a feed command. The
  new UI tick only feeds four templates and three buttons, so dashboard input
  messages cannot trigger a command through passthrough wiring. This remains a
  fragile path: setting `sel-resolve.passthru:false` is safe hardening, but it
  is not currently a command-feeding defect.
- **Chart conversion:** `ui/chart.js:1-3` rejects invalid values and returns the
  numeric `levelPct` as `msg.payload`, with a numeric timestamp. The chart is
  configured for 0–100 and a time x-axis. No chart-side conversion defect was
  found.
- **Angular interpolation / XSS:** all dynamic values in `header.html`,
  `level.html`, `control.html`, `schedule.html`, and `history.html` use escaped
  Angular interpolation. No `ng-bind-html`, inner HTML sink, or dynamic
  template compilation was found. `ng-class` does not insert HTML.
- **Mobile CSS scope:** dashboard layout overrides are gated by
  `body.mypet-active`; component rules use the `mp-` namespace, and the class is
  removed from `body` on template destruction. The global `:root` block only
  declares `--mp-*` variables. Coursework selectors are not overridden.
- **History timezone and empty state:** producers store ISO timestamps and
  `history.html:3` formats them with `date:'HH:mm:ss':'+0700'`. An empty array
  produces the intended empty message. The remaining display defect is the
  timeout label above, not the timezone conversion.
- **Telegram secret boundary:** the flow contains no Telegram-token-shaped
  literal. `fn-telegram` reads `MYPET_TELEGRAM_BOT_TOKEN` and
  `MYPET_TELEGRAM_CHAT_ID` through `env.get`; `mp-ui-model` only checks whether
  both are configured. No credential value was read or reported.

## Readiness

The source gate is **NOT PASS** because of the two P1 gating defects. Command
publication can occur without the UI's freshness/fault/level checks, and a
retained status can leave the UI falsely enabled. Re-review the changed flow at
a new SHA after the minimum fixes. Browser rendering, mobile layout, live MQTT,
actuator motion, and user acceptance remain **Not run**.

## Delta review — `d8cf5556`

Target: `work/dashboard-ui-20261024/nodered/mypet-flow.json`, SHA-256
`d8cf55563f7a4aefa1da6e31ae99baf35fb29dd21e8619969958ff6b86196bc2`.

| Prior finding | Delta result | Evidence at target hash |
|---|---|---|
| P1 authoritative feed gate | **Closed in source** | `nodered/mypet-flow.json:523` now requires live telemetry no older than 15 s, valid finite `levelPct` in `[0,100]`, `sensorValid:true`, neither `FAULT` nor `FEEDING`, and `levelPct > 5`, in addition to the existing pending, UNKNOWN, status-age, and offline guards. |
| P1 retained-status false readiness | **Closed in source** | `nodered/mypet-flow.json:1153` (`mp-ui-model`) now reads `statusStale` and `deviceOnline`, and rejects future or older-than-45 s status timestamps. |
| P2 out-of-range level / double panel feed | **Closed in source** | `fn-telemetry` at `:63` applies the 0–100 range check, and its level output at `:71-74` now feeds `mp-ui-model` instead of the level panel directly. The panel receives one model-generated state. |
| P3 resolve action for settled unknowns | **Closed in source** | `fn-resolve-options` at `:799` lists only `timeout`; the third `mp-ui-model` output at `:1153` enables the button only for `timeout`. |
| P3 timeout history label | **Closed in source** | `tpl-history` at `:637` renders timeout ACK summaries as **Hết thời gian chờ**. |

The replacement theme script at `nodered/mypet-flow.json:1035` is now an IIFE
using `window.__mypetObserver`; it no longer references the undefined npm-style
`scope` variable. It disconnects an earlier observer and keeps
`body.mypet-active` synchronized with the presence of `.mp-brand`.

### Delta validation

A small in-memory execution of the exported function bodies, using no broker or
runtime, produced these results:

- Valid online/live state: command output allowed.
- Telemetry 16 s old: blocked as stale.
- `FAULT`: blocked.
- `FEEDING`: blocked.
- `levelPct:5`: blocked as too low.
- `levelPct:101`: blocked as sensor error.
- Retained-status invalidation flags: `mp-ui-model` returned `online:false` and
  button `enabled:false`.
- Telemetry range: `-1` and `101` invalid; `0` and `100` valid.
- Resolve button: disabled for `resolved_unknown`, enabled for `timeout`.

**Source delta: PASS for all five findings plus the scoped theme-script repair.**
The parent-reported isolated staging result of 59/59 is recorded as
Implement-reported evidence, not independently rerun here. The parent is still
performing final browser, button, and MQTT checks against the same isolated
runtime. Independent browser rendering, live command delivery, actuator motion,
mobile access, and user acceptance remain **Not run / not awarded**.

## Final narrow delta — `e99dea69`

Target: `work/dashboard-ui-20261024/nodered/mypet-flow.json`, SHA-256
`e99dea6991a177fc7eec6ebf3a48bf66d815a2be2fe55cbef1bb44b561c6fb23`.

The following source changes since `d8cf5556` were rechecked narrowly:

- **Mobile card layout — pass by inspection.** The 650 px mobile block at
  `nodered/mypet-flow.json:1035` now makes dashboard card panels relative and
  full-width, and gives contained `md-card` elements auto height with explicit
  chart/text/button minimum heights. This addresses the clipped-card layout at
  a 390 px viewport. The rules remain under `body.mypet-active` and the
  namespaced `mp-` selectors.
- **Header order — pass.** `mp-header-group` at `:957` has `order: 1`.
- **Exact freshness boundary — pass.** `mp-ui-model` at `:1153` computes
  `fresh` with `now - last.at >= 0` and `<= 15000`, matching the command
  builder's authoritative 15,000 ms check rather than a rounded-down seconds
  value.
- **Successful command clears the old block notice — pass.** `fn-build-cmd` at
  `:523` emits `{payload:''}` on its existing blocked-notice output on success;
  blocked outcomes continue to emit explanatory text on that output.
- **Empty native ACK label — pass.** `text-ack` at `:330` renders
  **Chưa có lệnh nào** when there is no ACK payload, instead of an empty/null
  completed label.

The source hash remained exactly the requested target hash during this narrow
inspection. **Final source delta: PASS.**

Parent-reported final browser evidence, recorded as Implement evidence rather
than independently reproduced here: **22/22 passed**, covering manual command to
MQTT and ACK, schedule injection, direct-schedule blocking during `FAULT`,
low-food/fault/offline/busy/range states, canvas, desktop/390 px mobile layout,
stale data, and zero JavaScript errors. The earlier 59/59 staging run was made
before the last logic change; the parent plans a final staging rerun with a
heartbeat fixture that also refreshes telemetry to satisfy the authoritative
gate. That rerun was not awaited here.

Remaining boundary: no independent browser/MQTT execution was performed in this
review, and no real actuator, dispensed grams, hardware, or user acceptance is
established. These are acceptance/evidence gates, not an open source finding in
the reviewed UI/flow delta.
