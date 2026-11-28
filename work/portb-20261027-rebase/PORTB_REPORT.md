# Port B rebase on P3 — per-cycle dashboard card + migration proof

**Trạng thái:** candidate isolated; **PASS 50 checks + migration copy proof**, chưa promote.
Base P3: `work/hooks-stage-20261026/real-flows-range-ui-fixed-p3.json` =
`ce1462055f90cc34f7bd44fb35eec45cc00c04022a7c5addda4c90d748555421` (132 node). Candidate
`flow/portb-flow.json` = **134 node**, sha `fb381b55…`. Không sửa production/live DB/`/data`/1880.

## 1. Rebase / delta

- `flow/source-flow.json` là bản copy byte-identical của P3 base; hash `ce146205…`.
- Candidate chỉ thêm/sửa Port B; delta ids:
  - new: `hist-sql-range-rows`, `ui-hist-ledger`.
  - changed: `fn-build-cmd`, `hist-router`, `hist-sql-insert-command`,
    `fn-hist-query`, `fn-hist-range-query`, `fn-hist-ui-result`.
- `hist-router`: order/wires/outputs **24**, `range-rows` index 23.
- `fn-build-cmd`: pending params thêm `source: src`; `hist-sql-insert-command` bind `$source`.
- `fn-hist-query`/`fn-hist-range-query`: enqueue `range-rows`; `expected` thêm `rows`; range >48h vẫn
  skip hourly, batch complete.
- `fn-hist-ui-result`: 7th output maps ledger; source/status/gram/note; cap **120** newest; on ledger
  failure uses last-known `histLedgerLast` + error, never zero rows.
- `ui-hist-ledger`: “Từng cữ”, group `hist-db-group`, order 6, width 24, height 5, after hourly and
  before error; flex/scroll P3, caption/scope/aria-live; NULL → “—” + “Thiếu số đo”.

## 2. Migration proof on production snapshot copy

Source snapshot `/Users/khoado/IoT_MyPet_backups/portA-p3-20261027-141146/history-before-p3.sqlite`
(sha `b2435dc3…`, 2 commands/2 cycles). Copied to a temp file; `migrate.mjs` applied **twice**:
`changed:true` then `changed:false`; after: commands **2**, cycles **2**, `source` column added,
`source IS NULL` **2**; `range-rows` returns 2 cycles, source `unknown`, `dispensed_g NULL`.
Temp file deleted in `finally`; no production/live DB access. Evidence:
`evidence/MIGRATION_COPY_PROOF.json`.

## 3. Tests (actual totals)

```bash
node tests/run.mjs              # 30/30
node tests/dispatch.mjs         # 14/14
node tests/batch.mjs            # 6/6
node tests/migration-proof.mjs  # PASS
```
Total **50/50 checks** + migration proof; temp DBs cleaned. Evidence:
`evidence/tests.stdout.txt`, `dispatch.stdout.txt`, `batch.stdout.txt`, `migration.stdout.txt`,
`MIGRATION_COPY_PROOF.json`.

`batch.mjs` covers: rows expected both modes, >48h hourly skip + rows, source fallback, NULL gram,
ledger cap 120, last-known on failure; `run.mjs` covers temp DB half-open/source/null; dispatch uses
actual writer/router modules + `range-rows` SQL.

## 4. Not proven / promote order

- **Not proven:** real browser dashboard render of the new card (no stage runtime run), E2E/MQTT/
  feed/Wokwi, hardware/grams, production migration/promotion.
- Promote order recommendation: backup `/data`/DB → apply guarded migration via `migrate.mjs` only
  after Review → deploy writer/query changes → render/validate stage card (1-row/7-row, 120 cap) →
  promote flow; keep rollback snapshot. Do **not** run raw `migration.sql` twice.
- No `MANUAL_PASS`, no production write, no commit/push.
