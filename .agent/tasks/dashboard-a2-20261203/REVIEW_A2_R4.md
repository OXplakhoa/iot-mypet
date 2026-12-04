# REVIEW A2 R4: FIX3 (Kỹ thuật tooltips + timeSync) and FIX4 (flow layout, groups, link nodes)

Reviewer: independent Review run (Claude Opus 5.5), 04/12/2026. Reviewed copy:
`scratchpad/a2review4/a2/` (`flows-a2.json` sha 858147db…). No edits to the reviewed copy's source, no deploy, no commit,
no MQTT/feed, no container touched. Running `npm test` rewrites the copy's `evidence/shots/*.png`, `evidence/dev-tooltip.png`
and `evidence/harness-result.txt` (the harness writes them), so those 25 manifest lines no longer match; every other
manifest entry still verifies.

## Verdict: **PASS** (no P0, P1 or P2; P3 polish only)

`npm test`: `HARNESS: 84 passed, 0 failed`.

## A. Blocking checks

### A1. Behaviour equivalence production (b700516a) → candidate (858147db): OK
My own script (`scratchpad/r4mine/equiv.cjs`, does not use the harness code) collapses each new link out → its link ins →
their targets, then compares every (source, port) target list with `flows-a2-pre-tooltips.json`:
- 105 → 149 nodes; 0 removed; added = 22 `link out` + 16 `link in` + 6 `group`, all `lo-/li-/grp-` ids; ids unique.
- Edges 97 = 97; multiset diff per port: none; **per-port wire order diff: none** (after collapsing).
- Config diff (everything except x/y/g/wires): only `a2-dev-template.format` and `a2-dev-model.func`. Against
  `flows-a2-pre-layout.json`: no config diff at all. Every node whose `wires` changed has a new link out in that port.
- New link outs: all `mode:"link"`, no own wires, each used by exactly one source port, `links` symmetric with the link
  ins, same tab, no chained link hops, no link in wired directly, and each link out's resolved targets equal exactly the
  crossing targets of its original port (none extra, none duplicated). The 8 pre-existing link nodes are byte-identical
  apart from x/y/g.
- Every node on MyPet / MyPet History is in a group; group ↔ `g` membership consistent; 0 wires cross a group; groups
  do not overlap; no node is outside its group box (by stored x/y/w/h).
- Rebuilding from a separate copy with `node build-a2.mjs` reproduces sha 858147db… (deterministic).

### A2. Node-RED 5.0.8 semantics of link nodes: no concrete risk
Source read: `work/history-s3b2-20261026/node_modules/@node-red/nodes/core/common/60-link.js` (5.0.8),
`@node-red/runtime/lib/flows/util.js:336-359`, `lib/nodes/Node.js:420-480`, `lib/flows/Flow.js:813-859`.
- Delivery: the runtime turns each link out's `links` into `wires=[targets]` (util.js:355-358); in mode "link" the link out
  does `send(msg)` (60-link.js:77-79), so delivery is the ordinary wire path. The `RED.events.emit("node:"+loId)` at
  60-link.js:62 has no listener (link ins listen on their own id, 60-link.js:35-41).
- Cloning: Node.send clones every recipient except the first (Node.js `cloneMessage: msgSent`, cloned before any receive,
  Flow.js:813). Original port [a, X] → [a, lo]: lo gets a clone; lo → [li1, li2…] gives li1 that clone and clones to the
  rest. So every final destination still gets its own object, as before.
- Ordering: each hop is one `setImmediate` (Flow.js:839-859, `runtimeSyncDelivery` not set). A link costs +2 hops. The only
  ports where a direct and a linked target share a port: `in-*`→[fn-*, a2-tap] (stats tap), `mp-ui-tick`→[mp-ui-model,
  refresh gate, a2-owner-feed], `s3-template`→[s3-dispatch, a2-gate], `hist-writer[1]`→[hist-debug, 3 linked]. In each the
  targets are independent (a2-gate only accepts `{a2hello,socketid}` and keeps its own rate-limit context; s3-dispatch
  keys tokens by `_msgid`, which clones and link nodes keep; the refresh gate result is read by mp-ui-model on the next
  tick anyway). Runtime fan-out order of `lo-hist-writer-1` = [fn-hist-ui-result, emqx-level-result, a2-db-tap], same as
  before.
- Synchronous paths are not cut: s3-dispatch → fn-build-cmd → emqx-feed-gate (persist before MQTT, in-node
  `mqtt.publish`) are all in group 2 with direct wires; ACK correlation in-ack → fn-ack is direct; a2-gate is direct. The
  linked feed-side edges (s3-template→s3-dispatch, a2-dev-template→s3-dispatch, tg-dispatch→fn-build-cmd,
  emqx-level-input→feed gate, gate→Telegram replies) only add 2 ticks of latency at the start or end of the path. The
  level sample's 15 s freshness check (history-writer-mongo.cjs:188-191) is unaffected.
- Side effect: link out sets `msg._event = "node:<lo id>"` (60-link.js:61). No downstream node whitelists top-level msg
  keys (validateExternal checks `params` only, policy.cjs:89-115; a2-gate's key whitelist is on a direct wire). The
  existing hist-link-in path already carried `_event`. Not a risk.
- Not done: running the flow in a live Node-RED runtime (graph-level and source-level reasoning only, as the implementer
  also states).

### A3. Tooltips and timeSync: OK
Copy checked against firmware r3 and flow constants (all correct):
1. levelPct 100 % at 5 cm, 0 % at 25 cm: main.cpp:50-51, 150-154.
2. lowFood on < 20 %, off at ≥ 25 %: main.cpp:52-53, 368-375.
3. Feed blocked at ≤ 5 %: main.cpp:54, feed_controller.h:85 and :49; mp-ui-model `levelPct<=5`.
4. Telemetry every 5 s, status every 30 s: main.cpp:84-85.
5. Gate open about 0.8 s: main.cpp:58 (`FEED_OPEN_MS = 800`).
6. timeSync only in ack: main.cpp:257-262 (ack has it); telemetry main.cpp:297-301, status :312-314, event :241-246 do not.
7. distanceCm null when the reading is invalid: main.cpp:279-283.
8. sensorValid false also when PCA9685 does not ACK: main.cpp:350-351.
9. rssi only while Wi-Fi is connected: main.cpp:289-290. chipTempC uncalibrated: main.cpp:287. fw `r3-20261203`: main.cpp:82.
10. msgSeq +1 per telemetry/status/ack/event: main.cpp:239, 256, 296, 311.
11. Telemetry and status retained, offline will by the broker: main.cpp:303, 315, 531-534.
12. Reject reasons and `ok`: feed_controller.h:43-51, 195, 237.
13. TTL 30 s + 15 s grace: flow `fn-build-cmd` func line 34-35, `fn-sweep` line 24, 31.
14. 15 s telemetry / 45 s status staleness: `mp-ui-model`, `fn-build-cmd` func lines 16, 25.
15. Schedule 07:00 / 18:00: `sched-morning` `0 0 * * *` UTC, `sched-evening` `0 11 * * *`.
16. Broker disconnected → command refused, not queued: history-writer-mongo.cjs:169.
17. 60 s rate window and 12-row log: fn/a2-dev-model.js:9 and :41.
No hostnames, secrets or gram claims in `DEV_HELP` (a2-dev.html:57-123); "ước lượng" used for levelPct. The page's
"Máy chủ" value (masked host suffix) existed before and is not tooltip copy.

a11y and behaviour: one `role="tooltip"` node on `<body>` (a2-dev.html:240), `aria-describedby` set while open and removed on
close (270, 274), labels `tabindex=0`, wrappers for disabled buttons take focus only while disabled (234), Escape closes (285),
120 ms opacity/transform, reduced motion = none (6-11). Panel rewrite (142-151) moves focus only if it was already inside
that panel, so it does not take focus from elsewhere; the harness checks the tooltip stays open. dev-tooltip.png: no layout
break, tooltip does not cover its own value.

timeSync (fn/a2-dev-model.js:18-22, a2-dev.html:155): newest boolean across telemetry/status/ack/event, with source and age.
Correct for r3, where the source is always ack.

### A4. Tests: OK, not weakened
`HARNESS: 84 passed, 0 failed` (69 → 79 FIX3 → 84 FIX4). Compared with HEAD (f893f39): lib.mjs/page.mjs/e2e.mjs lose no
lines. harness.mjs loses 6 lines, and each is replaced by the same assertion on `logical`/`cur`: the delta test and the
`s3-template` wires check at ~560-570, and the `flows.length,105` / mp-ui-model / a2-gate wiring check at ~120.
`collapse()` (tests/lib.mjs:6-16) only expands `lo-*` hops and takes x/y/g from the pre-layout file. Function code,
templates and config still come from the real candidate. A wrong link target would appear as a wrong wire, and wire order
is still compared with deepEqual. Two theoretical blind spots: the `Set` dedup could hide a duplicated edge, and the x/y
override hides positions. The new graph-equivalence tests and my independent check both cover these.

## B. Non-blocking (editor screenshots)
The MyPet tab is now readable for a report: 4 labelled groups, named link nodes, no wire between groups. The remaining
crossings are inside groups 1 and 3.

## Findings
- P0: none. P1: none. P2: none.
- P3-1 a11y: the tooltip has `pointer-events:none` (a2-dev.html:6), so the pointer cannot move onto it (WCAG 1.4.13
  "hoverable"). `aria-describedby` is set only after the 400 ms delay (270), so a screen reader that announces on focus
  misses the description. The 1 s panel rewrite re-focuses a fresh node (146), which can make a screen reader re-announce
  the label every second. This matters little for a sighted developer on a laptop.
- P3-2 editor: the MyPet History group 2 label shows as "Đọc lịch sử cho dashboard" without "2.", and the box starts at
  the canvas edge (editor-history.png). Inject buttons and wide nodes push the group bounds left of x=14. Fix: raise
  `X0`/group x, or add left padding.
- P3-3 editor: several pre-existing link nodes have no label (`link-ack`, `link-resolve`, `link-timeout`, `s3-range-*`,
  `s3-history-*`, `hist-link-in`). In the screenshots they are bare arrows. Setting `l:true` and a name would make the
  report self-explanatory. This is cosmetic and does not change behaviour.
- P3-4 editor: the "Recovered Nodes" tab appears in the scratch instance. The candidate and production have the same
  13 nodes without `z`, and every `z` resolves. The likely origin is a config-type node the scratch editor did not
  register (e.g. `mypet-mongo-store`) or the tls-config node that carries x/y (`a1b2c3d4.ef567891`, x=120). It exists
  before FIX4 and is harmless, but it is not confirmed in the production editor. Check once before taking report
  screenshots from production.
- P3-5 copy: "khoảng 12 tin/phút" is slightly high, because firmware skips telemetry while FEEDING
  (main.cpp:274-275). The gap is negligible (0.8 s), but "khoảng" already covers it.
- P3-6 info: link hops add `msg._event` and 2 setImmediate ticks per linked edge. No current consumer depends on either.
  Future code that whitelists msg keys after a link must allow `_event`.
