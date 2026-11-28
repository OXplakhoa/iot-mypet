# REVIEW_PORTB_REBASE — independent review of Port B on top of the P3 flow

**Role:** Review. Read-only. Write `REVIEW_PORTB_REBASE.md` and `REVIEW_PORTB_REBASE_EVIDENCE.json` in
`.agent/tasks/upgrade-mass-history-20261024/`. Do not edit the candidate, the base, production or any DB.

**Candidate:** `work/portb-20261027-rebase/` (flow, history, tests, evidence, report, manifest).
**Base:** `work/hooks-stage-20261026/real-flows-range-ui-fixed-p3.json`, must still hash to
`ce1462055f90cc34f7bd44fb35eec45cc00c04022a7c5addda4c90d748555421`, 132 nodes — the flow running in
production.

## What to verify

1. **Rebase integrity.** `flow/source-flow.json` must be byte-identical to the P3 base. The candidate
   delta must be Port B only: the `range-rows` SQL node, router `order`/`wires`/`outputs` kept
   consistent (expect 24), `source` captured in `fn-build-cmd` pending params, `source` bound in
   `hist-sql-insert-command`, the ledger card and the batch wiring. Flag anything else.
2. **P3 regression.** Confirm the shipped P3 behaviour survives: hourly query only when ≤48h, 240-hour
   cap, "Tóm tắt" labels, `role="status"`/`aria-live`, flex card layout, VN boundary, 366-day cap,
   NULL grams → "—", font stack, no external fonts.
3. **Ledger data path.** Read `range-rows` fully: half-open `event_at_utc`, newest first with a stable
   tiebreaker, source fallback, NULL `dispensed_g` preserved, one row per cycle, no aggregation.
   Trace what happens when the query fails, when the batch is stale, and when hourly is skipped.
4. **Batch wiring.** Both default and range modes must enqueue `range-rows` and expect `rows`; the
   batch must still complete when hourly is skipped; the ledger cap (120) must keep the newest rows and
   say so; a late result from an old batch must be dropped.
5. **Ledger UI.** Angular template validity; Vietnamese labels; `NULL` → "—" plus "Thiếu số đo" (never
   `0 g`); source labels; status labels incl. `rejected` + reason; `late_ack` note; caption/scope;
   keyboard focus; 390px behaviour from the CSS; footer cannot be clipped at any row count.
6. **Migration.** Re-run the copy proof yourself if feasible: apply `migrate.mjs` to a temp copy of
   `/Users/khoado/IoT_MyPet_backups/portA-p3-20261027-141146/history-before-p3.sqlite`, confirm 2/2
   rows, legacy `source IS NULL`, `changed:true` then `changed:false`, indexes present. Confirm no DDL
   touched the live DB (production DB still has no `source` column until promotion).
7. **Tests and evidence honesty.** Re-run `tests/run.mjs`, `tests/dispatch.mjs`, `tests/batch.mjs`
   and `shasum -c PORTB_MANIFEST.sha256` from the repo root. State what you proved, what you re-ran,
   and what remains unproven (real browser render, E2E feed, hardware grams).

## Verdict

End with `PASS`, `PASS WITH INFO` or `FAIL`, findings as P1/P2/P3 with file and reason, and say
explicitly whether Port B may be promoted. State the required promote order (backup → migrate the live
DB on a copy-checked path → deploy the flow → verify), and anything that must be checked after deploy.
Never award `MANUAL_PASS`. Stop after the review files; do not fix anything.
