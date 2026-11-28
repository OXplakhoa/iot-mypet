# IMPLEMENT_PORB — Port B candidate (per-cycle ledger + source), P3 fixes

**Ngày:** 27/10/2026 · **Scope:** isolated `work/portb-20261027/`; không sửa production
flow/DB/container, không live Wokwi/feed, không hardware/grams, không secrets.
**Kết quả:** candidate + temp-DB tests **PASS**: `tests/run.mjs` **29/29**, `tests/dispatch.mjs`
**14/14**; chưa promote/deploy.

## 1. Input / delta

- Source flow copy: `flow/source-flow.json` = production Port A flow
  **`3012a90f6875d0fafb9f402335308a8d990c89e772f8a867e0fb9b43cf24de7b`**, 132 node.
- Candidate flow: `flow/portb-flow.json`, **133 node**; `hist-router.outputs=24` khớp 24 order/wires.
- Migration: `history/migration.sql` thêm `commands.source` + indexes; `history/migrate.mjs` guarded
  bằng `PRAGMA table_info`, idempotent (apply lần 2 `changed:false`).
- Query: `history/queries.sql` `range-rows` — một row/cycle, `event_at_utc` half-open
  `[start,end)`, source fallback `unknown`, `dispensed_g` NULL giữ NULL.
- Candidate writer `history/history-writer.cjs`: pending nhận `source`, insert-command bind `$source`,
  query allowlist có `range-rows`.
- Candidate flow: `fn-build-cmd` gửi `source`; `hist-sql-insert-command` có source; router/SQL node
  `range-rows`; actual router copy `history/sql-router.cjs`.
- UI: `UI_MAPPING.md` + `ui/UI_SAMPLE.html` (test data, không production).

## 2. P3 closure

- **F1 CLOSED:** `hist-router.outputs` 23 → **24**, khớp 24 wires/order. Test static `router outputs
  matches 24 wires`.
- **F2 CLOSED:** `history/migrate.mjs` kiểm `PRAGMA table_info` trước `ALTER`; indexes IF NOT EXISTS;
  test apply twice (`first.changed=true`, `second.changed=false`) và legacy row giữ NULL.
  Trước migration production phải backup `/data/mypet/history.sqlite` + `/data/flows.json`
  (hoặc volume Node-RED); chưa chạy migration production.
- **F3 CLOSED:** `tests/dispatch.mjs` dùng **actual** `mypet-history-writer` + `mypet-sql-router`
  (module thật, RED tối thiểu), gửi query `range-rows`, router output index 23, query DB tạm, trả
  writer result: 14/14, 3 cycles, source manual/schedule/unknown, NULL gram.

## 3. Tests / evidence

Commands:
```bash
cd work/portb-20261027
node tests/run.mjs       # 29/29 PASS
node tests/dispatch.mjs  # 14/14 PASS
```
Temp DBs `os.tmpdir()/mypet-portb-*`, removed. Evidence:
`evidence/TEST_RUN.json`, `tests.stdout.txt`, `DISPATCH_RUN.json`, `dispatch.stdout.txt`.

Covered: pre-migration no source; migration/legacy; start inclusive/end exclusive; NULL event;
one row per cycle; source manual/schedule/empty/invalid/NULL → unknown; NULL gram; rejected status;
static 133-node/24-output checks; actual dispatch query.

## 4. Files / hashes

| File | SHA-256 |
|---|---|
| `flow/source-flow.json` | `3012a90f6875d0fafb9f402335308a8d990c89e772f8a867e0fb9b43cf24de7b` |
| `flow/portb-flow.json` | `05d6ac1fe8d87460b681d240ff2a30aa60a9bf902ac8742792ba66b167cb51ed` |
| `flow/build-portb.mjs` | `516911c9bb4649abd85350f6b917a5e6b1f7e292c52ba4094ac6ca9572d7852e` |
| `history/migration.sql` | `ac41199a45267406672eaca71c48fca1b21193c8808719c1c5e52130236a3abb` |
| `history/migrate.mjs` | `e9a928c062ae4c4a10173070db5117e3d924e9af1b84ec57850d8e4547a706b1` |
| `history/queries.sql` | `5e468e59f2bfa3f34c8881da1bea4f18fd0731a970f61ff7ee64fca17f4f1036` |
| `history/history-writer.cjs` | `68e752612aef25176dfba5b6439e0d946649a75a0580b6aa9a985585e2816272` |
| `history/sql-router.cjs` | `ee7f18cc0462da836678b326f7603ee840e3223f0387b566a8ce788fb43220b7` |
| `tests/run.mjs` | `33a724f0f5ba9e6fe305b2fcb23b02247d6a406cd72bc189715192d8742ede33` |
| `tests/dispatch.mjs` | `56434ec8f5a51d9c3a2f6e0d21e6fcc77b54af06ef1d6376788c5187127b7af5` |
| `UI_MAPPING.md` | `889d766441ebd0c13c24103dd0816751d794245a22980765a6e298dfbf5fa062` |
| `ui/UI_SAMPLE.html` | `d4a1de002315cfda1e0593bcb4156947aa8b60a53e1a6624a3a8e0f886591bce` |
| `README.md` | `92b47ac0895da0c69942e7cac162c52f4c387832dc983a9deab2ec98e6b6d44d` |
| `evidence/TEST_RUN.json` | `26c93c1de4df49abeb5fb1eeb27215e11dd62a38f627aa8a1b7e88c80428c9d9` |
| `evidence/tests.stdout.txt` | `e82096de3077de93dd0e66444d0268195e7f5cf8f9ead6f3d1acfaf6542b23a4` |
| `evidence/DISPATCH_RUN.json` | `8897e4f3293c1f372abefccc5ebea860114c82ef1b70402b07c2c507e51bf174` |
| `evidence/dispatch.stdout.txt` | `51e0a72b6035794e33d17dd4ce387c233300d150b4bb9a4d6a6fbfb03c0d180f` |
| `.agent/.../IMPLEMENT_PORB.md` | manifest contains final hash |

Manifest: `work/portb-20261027/PORTB_MANIFEST.sha256` (20 entries incl. report).

## 5. Limits / next

- **Not deployed**: no production migration/import/runtime, no UI wiring; sample only.
- Production migration requires backup and Review; accepted-only/legacy source stays `unknown`.
- No live Wokwi/feed/production DB write; no hardware/gram claims.
- Step 3B/P3 not started.

## 6. Không được suy ra

Candidate query/tests PASS ≠ production schema/UI promotion ≠ per-cycle production display ≠
hardware/grams. No `MANUAL_PASS`.
