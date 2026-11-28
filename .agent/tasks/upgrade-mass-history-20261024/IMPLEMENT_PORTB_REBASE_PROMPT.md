# IMPLEMENT_PORTB_REBASE — Port B on top of the promoted P3 flow, with a real per-cycle card

**Role:** Implement. **New base (production):** `work/hooks-stage-20261026/real-flows-range-ui-fixed-p3.json`
sha256 `ce1462055f90cc34f7bd44fb35eec45cc00c04022a7c5addda4c90d748555421`, 132 nodes.
Copy it; never edit it in place. Work in a **new directory** `work/portb-20261027-rebase/`; leave
`work/portb-20261027/` untouched as the historical candidate.

## What already exists (reuse, do not re-invent)

`work/portb-20261027/` holds a proven data layer: `history/migration.sql` (`ALTER TABLE commands ADD
COLUMN source TEXT` + two indexes), `history/migrate.mjs` (guarded, idempotent, reports
`changed:false` on the second apply), `history/queries.sql` (`range-rows`: one row per cycle,
half-open on `event_at_utc`, newest first, source fallback `unknown`, `dispensed_g` NULL preserved),
`history/sql-router.cjs`, `history/history-writer.cjs`, `flow/build-portb.mjs`, `tests/run.mjs`
(29 checks), `tests/dispatch.mjs` (14 checks), `UI_MAPPING.md`, `ui/UI_SAMPLE.html`.
Carry that work over, re-point it at the new base, and keep the same guarantees.

## Scope

1. **Rebase the flow.** Build `work/portb-20261027-rebase/flow/source-flow.json` as a byte-identical
   copy of the P3 base (record the sha), then regenerate the candidate so the only flow delta is
   Port B: `hist-sql-range-rows` node, router output `range-rows` (order/wires/outputs all consistent),
   `source` captured in `fn-build-cmd` pending params, and `source` bound in
   `hist-sql-insert-command`. The production builder already defines `src`
   (`schedule|schedule_minute → schedule`, otherwise `manual`), so keep that anchor.
2. **Wire the ledger into the dashboard.** Add one card `ui-hist-ledger` ("Từng cữ") in group
   `hist-db-group`, width 24, height 5, ordered after `ui-hist-hourly` and before `ui-hist-error`.
   Extend `fn-hist-ui-result` with a seventh output that maps `range-rows` results to display rows:
   `Thời gian` (Asia/Ho_Chi_Minh, newest first), `Nguồn` (manual → "Thủ công", schedule → "Theo lịch",
   anything else → "Không rõ"), `Trạng thái` (completed / completed_after_timeout / rejected + reason /
   timeout / resolved_unknown), `Gram đo` (NULL → "—" with the words "Thiếu số đo", never `0 g`),
   and `Ghi chú` (`mass_status`, "ACK muộn" when `late_ack=1`). Cap at 120 newest rows and say so in
   the card. Keep the P3 flex/scroll pattern and the same Warm Tech tokens so the footer can never
   be clipped; add `caption`, `scope`, and `aria-live` for the empty/error state.
3. **Batch wiring.** `fn-hist-query` (7-day default) and `fn-hist-range-query` (selected range) must
   both enqueue the `range-rows` query and add `rows` to `expected`, without breaking the P3 hourly
   cap, the stale-batch guard or the "skip does not fail the batch" rule. If the ledger query fails,
   keep the last-known table and show the error text; never zero the rows.
4. **Migration proof on a copy.** Copy the production DB snapshot
   (`/Users/khoado/IoT_MyPet_backups/portA-p3-20261027-141146/history-before-p3.sqlite`, 2 commands /
   2 cycles) into a temp file, run `migrate.mjs` on the copy, record `commands=2 cycles=2`,
   `source IS NULL` for both legacy rows, `changed:true` then `changed:false` on the second apply,
   and delete the temp file in `finally`. Never touch `iot-nodered`, `/data`, port 1880 or the live
   DB.

## Hard constraints

- No production writes of any kind; no MQTT publish, no feed, no Wokwi, no Telegram.
- No change to the P3 semantics already shipped: hourly cap >48h, 240-hour cap, "Tóm tắt" labels,
  `role="status"`, flex card layout, VN day boundary, 366-day cap, NULL grams → "—", font stack,
  no external fonts/CDN.
- Do not run DDL on any DB other than a temp copy.
- No commit/push; no slide/video work.

## Deliverables under `work/portb-20261027-rebase/`

- `flow/source-flow.json` (P3 base copy), `flow/build-portb.mjs` (idempotent), `flow/portb-flow.json`.
- `history/` (migration, migrate, queries, router, writer, schema before/after).
- `tests/run.mjs`, `tests/dispatch.mjs`, plus `tests/batch.mjs` covering: ledger kind present in both
  modes, hourly-skip path still completes, ledger cap 120, source fallback, NULL grams, half-open range.
- `evidence/MIGRATION_COPY_PROOF.json`, `evidence/tests.stdout.txt`, `evidence/batch.stdout.txt`.
- `UI_MAPPING.md` updated for the shipped card (labels in Vietnamese, no "sample only" caveat).
- `PORTB_REPORT.md` in Vietnamese: delta ids, rebase proof, migration proof, test totals, what is
  still not proven (real browser render, E2E, hardware grams) and the promote order you recommend.
- `PORTB_MANIFEST.sha256` over the whole directory.

## Stop

Stop after the report, evidence and manifest exist. Do not migrate or deploy production. Reply with
the candidate sha256, node count, the delta id list, and the test totals. Timebox 75 minutes; if the
ledger UI cannot be wired cleanly, ship the data layer plus an honest blocker note instead of a
half-wired card.
