# IMPLEMENT FIX2: dashboard A2 after focused re-review

Same rules as `IMPLEMENT_A2_PROMPT.md` (no commit/push, no production, never print secrets, stage-only deploy, do not
touch mongo/broker/TLS/topics/server feed guard). Work in `work/ui-a2-20261203/` (current `flows-a2.json` sha 5d5ec8b6…,
deployed on stage, committed as c26b892). Save `evidence/flows-a2-pre-fix2.json` first.

Input: `.agent/tasks/dashboard-a2-20261203/REVIEW_A2_R2.md`.

## Do
1. P2-R2-1: add a server-side gate before `a2-cache` on the `s3-template → a2-cache` wire that forwards ONLY a
   well-formed `{a2hello:true}` from a real dashboard socket (use the `_client.socketId`/`socketid` node-red-dashboard
   sets, not a payload field), drops everything else, and rate-limits per socket (e.g. ≥ 2 s between hellos, max 3 per
   connect). Client-sent history/level data must never enter the cache. Cap the tracked socket set (e.g. 50, evict on
   `ui_ui_control` lost, TTL) so the dev socket count stays truthful. Tests: forged history frame is ignored; flood of
   hellos is limited; socket set stays capped.
2. P3-R2-1: the harness base-equality test must find the base flow robustly (copy the base flow into
   `work/ui-a2-20261203/tests/fixtures/base-flow.json` with its sha check) so it passes in a moved copy.
3. Kỹ thuật tab opens scrolled to the top when navigated to from the owner page (and vice versa).
4. Owner answer copy when there is no meal yet today: "Hôm nay Mun chưa ăn bữa nào" (keep "(dữ liệu thử)" rule).
   Update tests that assert the old sentence.
5. `npm test`, deploy stage (docker cp + restart, wait healthy), `npm run e2e` (≤ 2 live feeds). Both green; never weaken
   an assertion. Regenerate `A2_MANIFEST.sha256` after the last run. Append "FIX2" to `IMPLEMENT_REPORT.md`.

Reply with counts verbatim, new sha, deployed yes/no.
