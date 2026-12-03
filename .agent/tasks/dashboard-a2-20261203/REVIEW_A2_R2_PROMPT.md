# REVIEW R2: dashboard A2 FIX1 (focused)

You are the Review run. Do only this prompt; no edits to the reviewed copy, no deploy, no commit, no live feed clicks,
never print secrets. Candidate copy: `/private/tmp/claude-501/-Users-khoado-Documents-ChatGPT-IoT-MyPet/c90d7a1c-ba3e-4067-99f2-ebde38235f7e/scratchpad/a2review2/a2/` (flows-a2.json sha 5d5ec8b6…; previous reviewed build kept at
`evidence/flows-a2-pre-fix1.json`, sha dee21d5d…). Base flow `/private/tmp/claude-501/-Users-khoado-Documents-ChatGPT-IoT-MyPet/c90d7a1c-ba3e-4067-99f2-ebde38235f7e/scratchpad/a2review2/base-flow.json`. Previous review:
`.agent/tasks/dashboard-a2-20261203/REVIEW_A2.md`; fix prompt `IMPLEMENT_A2_FIX1.md`; report section FIX1 in
`IMPLEMENT_REPORT.md`.

Check, concisely:
1. Each P1/P2 from REVIEW_A2.md is really fixed (code + a test that would fail without the fix). Spot-check by
   reverting one fix in a scratch copy where cheap.
2. The new wire s3-template → a2-cache (history hello): cannot trigger commands, cannot be abused to flood Mongo/Atlas
   (rate/attempt limits server-side, not only client-side), replies only to the requesting socket, no secret in reply.
3. Feed guard, ACK, dedup, resolve path, mongo/broker/TLS/topics still byte-identical to base.
4. No test assertion weakened beyond what the FIX1 report lists; judge whether those listed changes are legitimate.
5. Re-run `npm test` in the copy (install deps in the copy if needed, playwright pinned) and report counts verbatim.
6. Optionally view `http://localhost:1881/ui/#!/1` and `#!/2` read-only for regressions.
Write `.agent/tasks/dashboard-a2-20261203/REVIEW_A2_R2.md`: verdict PASS / PASS WITH INFO / FAIL, findings P0–P3 with
file:line, and whether the build may be committed and left on stage for the user's morning check.
