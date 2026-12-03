# REVIEW R3: dashboard A2 FIX2 (narrow)

You are the Review run. Only this prompt; no edits, no deploy, no commit, no live feed clicks, never print secrets.
Copy: `/private/tmp/claude-501/-Users-khoado-Documents-ChatGPT-IoT-MyPet/c90d7a1c-ba3e-4067-99f2-ebde38235f7e/scratchpad/a2review3/a2/` (flows-a2.json sha b700516a…; previous build `evidence/flows-a2-pre-fix2.json` sha 5d5ec8b6…).
Inputs: `.agent/tasks/dashboard-a2-20261203/REVIEW_A2_R2.md`, `IMPLEMENT_A2_FIX2.md`, FIX2 section of
`IMPLEMENT_REPORT.md`.
Check only the FIX2 delta: (1) node/field diff pre-fix2 → current is limited to a2-gate, the rewire, a2-cache/socket
cap, scroll reset, copy and tests; guard/ACK/dedup/resolve/mongo/broker/TLS/topics untouched; (2) a2-gate really blocks
forged frames and floods, cannot drop legitimate hellos in normal use (tab switching, reconnect), socket cap/TTL/lost
eviction correct; the deviation "3 per rolling 60 s" instead of "per connect" is acceptable or not; (3) tests are
meaningful (revert one fix in a scratch copy if cheap); (4) `npm test` in the copy, counts verbatim.
Write `.agent/tasks/dashboard-a2-20261203/REVIEW_A2_R3.md`: verdict, findings with file:line, and whether P2-R2-1 is closed.
