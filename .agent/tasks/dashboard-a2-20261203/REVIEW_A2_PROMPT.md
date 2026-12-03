# REVIEW: dashboard A2 + Kỹ thuật route (independent)

You are the Review run. Do only this prompt. Do not edit the reviewed copy, do not deploy, do not commit, never print
secrets. You MAY open the live stage in a headless browser (Playwright from the copy's tests is fine, or the copy's
node_modules: install in a scratch dir if needed) at `http://localhost:1881/ui/#!/1` and `#!/2`; stage runs MOCK
mode with a Python mock device; the real ESP32 is unplugged. Do NOT click any feed or "Thử một cữ" button live.

Inputs (real copies, no symlinks):
- Candidate: `/private/tmp/claude-501/-Users-khoado-Documents-ChatGPT-IoT-MyPet/c90d7a1c-ba3e-4067-99f2-ebde38235f7e/scratchpad/a2review/a2/`
  (sources, `build-a2.mjs`, `flows-a2.json` sha dee21d5d8f43…, tests, evidence, IMPLEMENT_REPORT.md)
- Base flow: `.../a2review/base-flow.json` (sha 6971f51e…)
- Spec: `/Users/khoado/Documents/ChatGPT/IoT_MyPet/DESIGN.md` (§7 overrides), `PRODUCT.md`,
  `.agent/tasks/dashboard-a2-20261203/IMPLEMENT_A2_PROMPT.md`, skills `~/.claude/skills/impeccable/reference/craft-floor.md`
  and `~/.claude/skills/emil-design-eng/SKILL.md`.

## A. Safety and correctness (blocking)
1. Diff base→candidate (`evidence/delta.json`, then verify yourself): mongo/broker/TLS/topics untouched; server feed
   guard (offline, unknown previous, busy, stale, invalid/FAULT, level ≤5 %, history not ready) intact and still
   enforced server-side; two-stage ACK, requestId dedup, unresolved resolve path intact; removed toast nodes have no
   dangling wires; new function nodes cannot throw on missing fields; no secret or env value leaks to the browser
   (dev route!). The dev route "Thử một cữ theo lịch" button: confirm it existed in base and still goes through the
   same guard and a two-step arm.
2. Honesty: MOCK provenance visible; grams always "Chưa cân"; ACK never shown as grams; unknown ≠ success.
   Observed live by Control: schedule meals with no record are shown as "Chưa rõ" in the table while "Tuần này" counts
   0 "Chưa rõ" — decide the correct status for a past scheduled meal with no record (DESIGN §4: unknown = timeout of a
   sent command; a schedule with no record is a different thing) and require one consistent truth across table,
   "Tuần này", "Lịch cho ăn hôm nay" and the summary strip.
3. While history is still loading (first ~5–10 s), is the feed button visibly blocked with a reason? (guard "history
   not ready").
4. Re-run the harness (`npm test`) in the copy and report counts verbatim; read the e2e tests for weakened assertions.

## B. Product and design (the user will judge by eye in the morning; they asked for "wow")
Check against the user's asks: clear meal-history table; machine as a simulation without part labels; useful owner
features; readable charts with hover/focus tooltips; polished motion; dev route with every parameter the current
hardware/stack can report. Control's live observations to verify and turn into fixes:
- The 7-day level chart is almost empty in MOCK (one tick at "nay"); it needs an honest but informative state (e.g. use
  the in-session/today samples with time axis, or a clear empty state), not a blank grid.
- The summary dot strip above the table wraps many dots into "Nay" and looks noisy.
- Sensor box and servo box drawings remain on the machine; acceptable only if they read as product shapes, not
  diagram parts.
Produce a prioritised, concrete fix list (P0–P3) with file:line and the exact intended result, plus up to 8 "polish for
wow" items that respect DESIGN.md (tokens, operate mode, amber = live only, no decorative motion).

Write `.agent/tasks/dashboard-a2-20261203/REVIEW_A2.md` with verdict PASS / PASS WITH FIXES / FAIL, findings, the fix list
and the polish list, and `REVIEW_A2_EVIDENCE.json` (commands run, counts, screenshots you took).
