# Port B candidate — per-cycle history with source

**Scope:** isolated candidate; no production flow/DB/container edits, no live Wokwi/feed, no hardware/grams.
Source flow is a read-only copy of production flow `3012a90f…` (132 nodes). Candidate adds one
`range-rows` SQL node, a source migration, source capture in the pending command path, and tests.
Full dashboard wiring is not deployed; `UI_MAPPING.md` + `ui/UI_SAMPLE.html` define it.

## Delta

| File | Purpose |
|---|---|
| `history/migration.sql` | `ALTER TABLE commands ADD COLUMN source TEXT` + indexes; legacy rows NULL |
| `history/migrate.mjs` | guarded/idempotent migration (`PRAGMA table_info`); safe to apply twice |
| `history/sql-router.cjs` | actual router copy used by dispatch test |
| `history/queries.sql` | `range-rows`: one row/cycle, half-open event range, source fallback `unknown`, grams NULL preserved |
| `history/history-writer.cjs` | candidate writer: pending accepts `source`, insert-command binds `$source` |
| `flow/build-portb.mjs` | copies source flow, adds `hist-sql-range-rows`, updates router + `fn-build-cmd` pending source |
| `flow/portb-flow.json` | generated candidate (133 nodes) |
| `tests/run.mjs` | temp DB migration/query tests + static candidate checks |
| `tests/dispatch.mjs` | actual writer → router → range-rows DB → writer result dispatch test |
| `UI_MAPPING.md`, `ui/UI_SAMPLE.html` | UI contract/sample; not production |

## Run tests

```bash
cd work/portb-20261027
node tests/run.mjs      # 29 checks: migration/query + static candidate
node tests/dispatch.mjs # 14 checks: actual writer/router/range-rows dispatch
```

Expected: both exit 0; temp DBs under `os.tmpdir()/mypet-portb-*` removed in finally.

## Design notes

- `source` is captured from `fn-build-cmd` for `pending`; accepted/terminal rows keep the pending row.
  Accepted-only or legacy rows have NULL/unknown source.
- `range-rows` uses `event_at_utc` half-open, excludes NULL event, orders newest first, returns every
  cycle (including rejected/timeout), never aggregates.
- `dispensed_g` is passed through; NULL stays NULL. No HX711/gram claim.
- Candidate flow uses the production history writer type; no runtime import/deployment.
- F1: `hist-router.outputs` is **24** (matching 24 order/wires); tests check it.
- F2: `history/migrate.mjs` checks `PRAGMA table_info`; second apply reports `changed:false`.
- **Production migration requires a backup first** of `/data/mypet/history.sqlite` and
  `/data/flows.json` (or the Node-RED volume); do not apply without Review/approval. No production
  migration was run.

## Limits

No production promotion, no dashboard runtime, no migration on production, no Wokwi. Step 3B/P3
not started.
