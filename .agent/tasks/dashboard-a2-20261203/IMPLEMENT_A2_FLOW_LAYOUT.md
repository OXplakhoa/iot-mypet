# IMPLEMENT: tidy Node-RED editor layout permanently (FIX4)

You are the Implement run. Do only this prompt. No commit/push, no deploy, no e2e, no production, never print secrets.
Base: `work/ui-a2-20261203/` AFTER FIX3 tooltips (read `IMPLEMENT_REPORT.md` FIX3 section for the current sha). Save the
current `flows-a2.json` as `evidence/flows-a2-pre-layout.json` first.

## Problem
The user's lecturer report needs Node-RED editor screenshots; the MyPet tab is a tangle ("dính chùm"): 63 nodes, long
wires crossing the whole canvas. Control prototyped a grouped layered layout in
`.agent/tasks/dashboard-a2-20261203/layout-a2.reference.cjs` (4 labelled groups on the MyPet tab, 2 on MyPet History;
only x/y, new `group` nodes and `g` change) and a link-node prototype in `linkify-a2.reference.cjs` (26 cross-group edges → 40 link nodes; Control verified 97/97 edges equivalent and 0 cross-group wires; screenshot `evidence/dashboard-a2-20261204/anh-giao-dien/04-nodered-flow-mypet.png`). Productionise both. The user asked for a permanent fix of the tangle; production promotion still needs their approval.

## Do
1. Add a build step (`layout-a2.cjs`, called at the end of `build-a2.mjs`) based on the reference: deterministic, ids
   `grp-*`, throws if a node is not assigned to a group (so new nodes cannot silently land outside).
2. Replace every wire that crosses group boundaries with a Node-RED `link out` → `link in` pair (mode "link", not
   "return"), named after the target (e.g. "→ Persist before MQTT"), placed at the right edge of the source group / left
   edge of the target group. Several sources to the same target share one `link in`. Do NOT change any function code,
   config node, ui_template, topic, or the guard. Cross-tab links that already exist stay as they are.
3. Tests (harness, `npm test`): keep all existing tests green, never weaken. Add:
   - graph equivalence: for every edge (src, port, dst) in the pre-layout flow there is exactly one path src→port→dst in
     the new flow, either a direct wire or exactly one link out→link in hop; no extra reachable edges;
   - only x, y, g, wires-to-link-nodes and the new group/link nodes differ from the pre-layout flow (`evidence/delta-layout.json`);
   - every node on the MyPet and MyPet History tabs belongs to a group; no wire crosses a group boundary;
   - message delivery through link nodes: run the existing offline runtime tests that exercise the feed path, ACK and
     history (if the harness can start Node-RED 5.0.8 in-process; otherwise say so) and confirm they pass unchanged.
4. Render the editor offline for evidence: start a throwaway Node-RED with env `NODE_RED_ENABLE_SAFE_MODE=true`
   (flows NOT started) on a free localhost port using a scratch userDir with the built flow (copy node_modules/pkg from
   the existing `work/` or stage materials as Control did; do not read env files), take Playwright screenshots of the
   three tabs with zoom-to-fit, palette and sidebar hidden, dialogs dismissed → `evidence/editor-*.png`. Stop it after.
5. Rebuild, regenerate `A2_MANIFEST.sha256`, append "FIX4 layout" to `IMPLEMENT_REPORT.md`.

Reply with: harness counts verbatim, new sha, number of link pairs added, groups, screenshots, anything not verified.
