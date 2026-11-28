# REVIEW_P3 — independent review of the "Lịch sử cân" polish candidate

**Role:** Review. Read-only. Do not edit the candidate, the base flow, the production container or
the database. Produce `REVIEW_P3.md` plus `REVIEW_P3_EVIDENCE.json` in
`.agent/tasks/upgrade-mass-history-20261024/`.

**Candidate:** `work/portA-p3-20261027/flows-p3.json` with `P3_REPORT.md`, `evidence/`,
`tests/check-p3.mjs` and `P3_MANIFEST.sha256` in the same directory.
**Base:** `work/hooks-stage-20261026/real-flows-range-ui-fixed.json` — must still hash to
`3012a90f6875d0fafb9f402335308a8d990c89e772f8a867e0fb9b43cf24de7b`, 132 nodes, i.e. the flow
running in production.

## What to verify

1. **Pins and scope.** Base and candidate sha256, node counts, and the changed-id list must match
   the report. Recompute the manifest yourself. Flag any node changed outside the declared scope.
2. **P3-1 hourly cap.** Read `fn-hist-range-query` and `fn-hist-ui-result` in full. Check: 48 h
   boundary (2 days inclusive/exclusive), the batch still completes when hourly is skipped, the
   skip cannot produce a false error banner, a stale batch id cannot resurrect an old skip, and the
   240-row cap keeps the newest rows. Trace what happens at exactly 48 h, 49 h, 366 days, and when
   only the hourly query fails.
3. **P3-2 labels.** Confirm what the stage actually proved: dynamic `msg.ui_control` labels or the
   neutral fallback. Verify the rendered strings in default and range mode are the ones claimed.
4. **P3-3 contrast and accessibility.** Recompute the WCAG ratios yourself from the token values;
   do not trust the report's arithmetic. Check every state (table, summary, empty, error), the
   `aria-live`/role wiring, captions, `scope`, and keyboard focus.
5. **P3-4 layout.** Verify from the screenshots and measurements that a one-row table leaves at
   most about one unit of empty band, seven rows neither clip nor push the footer out, sticky
   headers work inside the scroll area, and 390 px has no horizontal overflow.
6. **No collateral change.** Production flow must still be `3012a90f…`, production DB must still
   hold 2 commands / 2 cycles, `hist-ui-tick` repeat 30 s, batch guard, VN boundary, 366-day cap,
   NULL grams → "—", unchanged SQL text, unchanged writer, unchanged font stack, no external fonts.
7. **Evidence honesty.** Re-run `node work/portA-p3-20261027/tests/check-p3.mjs` yourself. State
   separately what you proved from files, what you re-ran, and what stays unproven (real dashboard
   runtime, E2E, grams, manual acceptance).

## Verdict

End with `PASS`, `PASS WITH INFO` or `FAIL`, list findings as P1/P2/P3 with file and reason, and
state explicitly whether the candidate may be promoted to production. Never award `MANUAL_PASS`.
Stop after the review files are written; do not fix anything.
