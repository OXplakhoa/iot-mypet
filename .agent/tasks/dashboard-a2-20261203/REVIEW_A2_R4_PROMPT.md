# REVIEW R4: FIX3 (Kỹ thuật tooltips + timeSync) and FIX4 (flow layout, groups, link nodes)

You are the Review run. Do only this prompt. Do not edit the reviewed copy, do not deploy, do not commit, never print
secrets. Do not touch docker containers/volumes `iot-nodered*`, `mypet-stage-nodered*`, `node_red_data`,
`mypet_stage_data` (production is live on the real ESP32). Never send MQTT or feed commands.

Inputs (real copy, no symlinks):
`/private/tmp/claude-501/-Users-khoado-Documents-ChatGPT-IoT-MyPet/c90d7a1c-ba3e-4067-99f2-ebde38235f7e/scratchpad/a2review4/a2/`
- `flows-a2.json` sha 858147db… (candidate), `evidence/flows-a2-pre-tooltips.json` (= production b700516a…),
  `evidence/flows-a2-pre-layout.json` (FIX3 only, 3ef455eb…), `IMPLEMENT_REPORT.md` FIX3 + FIX4 sections,
  `layout-a2.cjs`, `build-a2.mjs`, `a2-dev.html`, `fn/a2-dev-model.js`, `tests/`, `evidence/editor-*.png`,
  `evidence/dev-tooltip.png`, delta files.
- Prompts: `.agent/tasks/dashboard-a2-20261203/IMPLEMENT_A2_DEV_TOOLTIPS.md`, `IMPLEMENT_A2_FLOW_LAYOUT.md`.
- Firmware r3 source for checking tooltip facts: `work/fw-port-20261203-r3/pet_feeder_esp32/src/` (do not open
  secrets.h / ca_cert.h).

## A. Blocking
1. Behaviour equivalence production→candidate: write your own independent check (do not reuse the implementer's test
   code) that collapses link out→link in hops and compares the edge multiset and per-port wire order with
   `flows-a2-pre-tooltips.json`; only `a2-dev-template` and `a2-dev-model` may differ in config, all other nodes differ
   only in x/y/g/wires-to-link-nodes. Confirm link nodes are `mode:"link"`, ids unique, `links` arrays symmetric, all on
   the same tab as their peers, and no link out targets more than the intended link ins.
2. Node-RED semantics of link nodes: message delivery, cloning on fan-out (a link out with several targets clones like
   multiple wires?), ordering, and whether any path relies on synchronous delivery (e.g. guard → persist-before-MQTT →
   cmd, ACK correlation, hello gate rate-limit). State concrete risk or none, citing Node-RED 5.0.8 source if available in
   `a2/node_modules` (or reason from documented behaviour and say so).
3. Tooltips: copy accuracy against firmware/flow constants (spot-check at least 12 with file:line), no hostnames /
   secrets / gram claims, a11y (role=tooltip, aria-describedby, focusable labels, Escape), no layout break, the 1 s panel
   rebuild doesn't flicker or steal focus. timeSync: correct source.
4. Run `npm test` in the copy; report counts verbatim; look for weakened assertions in the diff of `tests/` vs the
   previous harness (the implementer introduced a "logical" view for old tests — confirm it does not hide regressions).

## B. Non-blocking
Editor screenshots: is the MyPet tab readable for a lecturer report (groups, link labels)? Any group overlap, clipped
labels, "Recovered Nodes" tab origin (is it in production too, harmless?). Up to 5 polish items.

Write `.agent/tasks/dashboard-a2-20261203/REVIEW_A2_R4.md` (verdict PASS / PASS WITH FIXES / FAIL, findings P0–P3 with
file:line) and `REVIEW_A2_R4_EVIDENCE.json`.
