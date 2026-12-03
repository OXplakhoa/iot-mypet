# IMPLEMENT FIX1: dashboard A2 after Opus review

You are the Implement run (same rules as `IMPLEMENT_A2_PROMPT.md` in this folder: no commit/push, no production,
never print secrets, stage-only deploy, do not touch mongo/broker/TLS/topics or the server feed guard).

Input: `.agent/tasks/dashboard-a2-20261203/REVIEW_A2.md` (verdict PASS WITH FIXES) with file:line references.
Work in `work/ui-a2-20261203/` (current build `flows-a2.json` sha dee21d5d…, deployed on stage). Before editing,
copy the current `flows-a2.json` to `evidence/flows-a2-pre-fix1.json` for rollback.

## Do
1. All P1 items exactly as the review decides (history hello/replay to the connecting socket + button blocked with
   "Đang tải lịch sử bữa ăn, chờ vài giây." until history arrives; one shared slot model where a past scheduled meal
   with no record is "Không có ghi nhận" everywhere — table, Tuần này (own count), Lịch hôm nay, summary strip, answer
   sentence; level chart span/dots/caption/gaps).
2. All P2 items (MOCK chip "Máy giả lập" in header + "(dữ liệu thử)" notes, strip ≤2 dots/day + "+N", machine drawing
   as product shapes — plain cap, collar at the mouth, stand; no faces, no diagram boxes — fix the two weak tests so they
   assert what they claim, group repeated activity lines).
3. P3 items where each is cheap and safe; list skipped ones with reason.
4. Polish-for-wow items from the review, applying `~/.claude/skills/emil-design-eng/SKILL.md` and
   `~/.claude/skills/impeccable/reference/craft-floor.md` + `animate.md`. Respect DESIGN.md (§7 overrides): amber only
   for live/food, no decorative loops, transform/opacity only, reduced-motion honoured.
5. Add tests for every fix (harness), keep all existing ones. Then `npm test`, deploy to stage (same docker cp +
   restart method, wait healthy), `npm run e2e` (≤ 3 live feeds total for this run). Both must be green; never weaken
   an assertion.
6. Regenerate `A2_MANIFEST.sha256` AFTER the last test run (so screenshots match). Append a "FIX1" section to
   `IMPLEMENT_REPORT.md`: each review item → done/skipped + test name; counts verbatim; new flows-a2.json sha.

Reply with: counts verbatim (harness, e2e), new sha, stage deployed yes/no, skipped items.
