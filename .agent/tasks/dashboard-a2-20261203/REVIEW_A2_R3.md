# REVIEW A2 R3: FIX2 (narrow)

Date: 04/12/2026. Review run (Claude Opus 5.5). Scratch copy only: `scratchpad/a2review3/a2/` (flows-a2.json sha
b700516a…, verified; pre-fix2 sha 5d5ec8b6…, verified). No edits to the workspace other than this file, no deploy,
no commit, no live feed click, no e2e run (stage e2e is the implementer's claim, not re-observed here).

## Verdict

**PASS (approve FIX2).** P2-R2-1 is **closed**. No P1/P2. Two P3 notes below; neither blocks.

## (1) Delta pre-fix2 → current (node/field diff, computed)

- ADD `a2-gate` (function, wires `[["a2-cache"]]`; func identical to `fn/a2-gate.js`).
- CHG `s3-template`: `wires` `[["s3-dispatch","a2-cache"]]` → `[["s3-dispatch","a2-gate"]]`; `format`: copy at
  `a2-template.html:289,291`, `toTop(r)` in `bind()` `:695`, `toTop` helper `:706`. Nothing else.
- CHG `a2-dev-template`: `format` only, `toTop` helper + call (`a2-dev.html:143,145`).
- CHG `a2-cache`: `func` only, comment + cap/TTL `trim()` + hello-budget reset on connect/lost (`fn/a2-cache.js:25-34`).
- No other node changed: guard, ACK, dedup, resolve, mongo, broker, TLS, topics untouched. Base-equality test also
  passes against `tests/fixtures/base-flow.json` (P3-R2-1 fixed; harness ran green in a moved copy).

## (2) Gate behaviour

- Forged frames: only `{a2hello:true, socketid[, _msgid]}` passes (`fn/a2-gate.js:7-11`), output is a fresh object
  (`:21`); `s3history`/`s3levelHistory`/`payload:'connect'|'lost'` from a client can no longer reach `a2-cache`.
  Client data cannot enter the cache. Closed.
- `socketid` is client-supplied in node-red-dashboard 3.6.6 (stage version; `ui.js:291`, `ui_template.js:81` copy
  `original.socketid` from the client frame), so the server-side membership check (`a2-gate.js:13`) is the real control,
  as the report says. A client that knows another live socket id can at most make the cache resend the same history to
  that socket, rate limited. Acceptable.
- Flood: ≥ 2 s and ≤ 3 per rolling 60 s per socket (`:16-18`); a flood from many self-opened sockets only answers
  each attacker socket. `a2Hello` is pruned to members of `a2Sockets` (`:15`), so it stays bounded.
- Socket set: cap 50 oldest-first, TTL 48 h on `seen||at`, `lost` deletes, connect resets budget
  (`fn/a2-cache.js:26-34`). Dev count reads `Object.keys(a2Sockets).length` (`fn/a2-dev-model.js:45`), so it stays
  truthful up to the cap.
- Deviation "3 per rolling 60 s" instead of "per connect": **acceptable and correct**. `s3-template` is `templateScope:
  local` and re-binds on every tab switch (`a2-template.html:700` hello per bind), so a per-connect cap would starve a
  long-lived page after three tab visits.

## (3) Tests are meaningful (mutations in a second scratch copy, `npm test` harness)

| Mutation | Result |
|---|---|
| drop socket-set check `a2-gate.js:13` | 68/1 FAIL `a2-gate: forged history/level/connect frames …` |
| drop key whitelist `a2-gate.js:9` | 68/1 FAIL same test |
| drop the 3/60 s cap `a2-gate.js:18` | 68/1 FAIL `a2-gate: hello flood is limited …` |
| drop the 50 cap `a2-cache.js:31` | 68/1 FAIL `a2-cache: the socket set is capped at 50 …` |
| drop `toTop(r)` owner | 68/1 FAIL `scroll: the owner tab opens scrolled to the top …` |
| drop `toTop(r)` Kỹ thuật | 68/1 FAIL `scroll: the Kỹ thuật tab opens scrolled to the top …` |
| rewire `s3-template → a2-cache` directly | 67/2 FAIL both flow/wire tests |

## (4) `npm test` in the copy

`HARNESS: 69 passed, 0 failed` (exit 0; copy needed a symlink to the workspace `node_modules`).

## Findings

- **P3-R3-1** `a2-template.html:700,734` + `fn/a2-gate.js:16-18`: a 4th owner-tab visit within 60 s drops the hello
  and both retries (4 s apart, `helloN<3`) can fall inside the same window, so history stays missing and the feed
  button is blocked (`canFeedNow` requires history ok) until the 30 s `hist-ui-tick` broadcast refills it. Bounded at
  ≤ 30 s, plausible for a developer toggling tabs. Optional fix: let the template keep the last history across
  re-binds (e.g. on `window`), or raise the cap to ~6/60 s.
- **P3-R3-2** `fn/a2-cache.js:29`: TTL is refreshed only by a hello (`a2-gate.js:20`) and trimmed only on connect; a
  dashboard sitting on one tab > 48 h is expired on the next connect elsewhere, so its later hellos are dropped (30 s
  broadcast recovers) and the dev count under-reports it. Also an attacker opening 50 sockets can evict a real one with
  the same bounded effect. Note only.

## P2-R2-1

**Closed.** The direct wire is gone, the gate admits only a sanitised hello from a server-seen socket, and tests
fail when any part of the gate or the wire is reverted.
