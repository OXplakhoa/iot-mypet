# REVIEW A2 R2: dashboard A2 FIX1 (focused re-review, 04/12/2026 ~02:30)

Candidate: scratchpad copy `a2review2/a2/` (`flows-a2.json` sha `5d5ec8b6…f836d`, identical to
`work/ui-a2-20261203/flows-a2.json`). Rollback `evidence/flows-a2-pre-fix1.json` sha `dee21d5d…ab45`. Base sha `6971f51e…f1`.
Stage `mypet-stage-nodered` `/data/flows.json` sha = `5d5ec8b6…` (candidate is live on stage).
Nothing edited in the reviewed copy, nothing deployed, nothing committed, no feed / "Thử một cữ" clicked
(read-only stage view: 0 `stage3` frames sent by the review browser).

## Verdict: PASS WITH INFO

All P1/P2 items of REVIEW_A2.md are fixed and covered by tests that fail when the fix is reverted. Guard, ACK, dedup,
resolve, mongo/broker/TLS/topics are unchanged from base. One new P2 from the new `s3-template → a2-cache` wire
(cache poisoning / socket-count inflation by a crafted dashboard client). It cannot trigger commands or Mongo load,
so it does not block commit or leaving the build on stage; it must be fixed before any production promotion.

**Commit + leave on stage for the morning check: yes** (commit only when the user asks). Production promotion: not
before P2-R2-1 is fixed and re-checked.

## 1. Review items really fixed (code + failing-without-fix test)

| Item | Code | Test | Revert spot-check (scratch copy `rev/`) |
|---|---|---|---|
| P1-1 hello on bind | `a2-template.html:695-705` `bind()`→`hello()`, retry `:732` (≤3, 4 s apart); `fn/a2-cache.js:14-20` | `history not loaded … a2hello asked once, retried` (1440/390), `a2-cache: hello …`; e2e `history table is filled within 3 s` | removed `hello()` in `bind()` → 2 FAIL (62/2) |
| P1-1b button blocked while history loading/error | `a2-template.html:193` `canFeedNow()` requires `histState()==='ok'` | `history not loaded`, `… (screenshot state)`, `history error` (both widths) | removed `histState()==='ok'&&` → 6 FAIL (58/6) |
| P1-2 one slot model, "Không có ghi nhận" | `a2-template.html:218-233` `slotModel`, used by `dayRows`, `dayCounts`, `stripCell`, `slotStates`/`answer` | `no-record slot …same counts`, `no-record slot today …`, week regex now strict | `none`→`unk` in slotModel → 10 FAIL (54/10) |
| P1-3 sparse level chart | renderLevelChart | `level chart with 3 stored samples` (both), `7-day domain returns …` | not reverted (covered by strip/chart failures above); live caption "Chỉ có dữ liệu từ 23:25 02/12 · 7 mẫu · Dữ liệu thử (MOCK)" |
| P2-1 MOCK visible | `fn/a2-owner-feed.js:7` `mode` (env, no secret); header chip | `MOCK: …`, `MOCK header chip …` | live: header shows "Máy giả lập" |
| P2-2 calm strip | `stripCell` ≤2 dots + `+N` | `strip: at most 2 slot dots …` | — |
| P2-3 machine shapes | template SVG | `machine drawing …` | live 1440 screenshot: cap, collar, stand; no faces |
| P2-4 weak tests | e2e asserts ≤3 s + one hello frame; harness deep-equals base | `flow: every base node outside the delta is deep-equal …` | — |
| P2-5 grouped activity | activity renderer | `activity: a run …` | — |

Live stage (read-only): history filled 836 ms (1440) / 244 ms (390) after `goto`, exactly 1 `a2hello` frame, no
console errors, no horizontal overflow. "Tuần này" = 4 Không ghi nhận, consistent with "Lịch cho ăn hôm nay" and table.

## 2. New wire `s3-template → a2-cache`

- Cannot trigger commands: `a2-cache` output goes only to `s3-template` (`wires [["s3-template"]]`); `s3-dispatch`
  (unchanged) still only maps `stage3` feed/test/select/resolve/range and ignores `a2hello`.
- No Mongo/Atlas load: `a2hello` reads flow context only (`fn/a2-cache.js:16-19`); no query, no link-out. There is no
  server-side rate limit, but each hello costs only a context read and ≤2 frames to one socket, so it is not a
  Mongo/Atlas flood vector. (The pre-existing `stage3 range` path is unchanged and out of scope.)
- Replies to one socket: frames carry `socketid` (dashboard `emitSocket` → `io.to(socketid)`). Note `socketid` is set by
  the browser client, so a crafted client can direct the cached frames to another socket; they are the same data that
  socket would get anyway.
- No secret: reply holds only cached `s3history` / `s3levelHistory`.
- **Finding P2-R2-1 (below):** the wire forwards *every* template message to `a2-cache`, including arbitrary fields a
  crafted client puts in `scope.send`.

## 3. Unchanged paths

Node diff base → candidate: same 13 added / 2 removed / 13 changed as REVIEW_A2 (`evidence/delta.json`).
Diff pre-FIX1 → FIX1: only `s3-theme` (format), `s3-template` (format, wires), `a2-dev-template` (format),
`a2-owner-feed`, `a2-cache`, `a2-dev-model` (func). `fn-build-cmd`, `fn-ack`, `fn-sweep`, `fn-resolve`, `s3-dispatch`,
`s3-correlate`, `emqx-gate-state`, `emqx-mongo-*`, `emqx-feed-gate`, legacy broker, all mqtt topics: byte-identical
to base. Harness test `flow: every base node outside the delta is deep-equal …` also passes against the base file
(sha-checked).

## 4. Test assertion changes (pre-FIX1 tests from `a2review/a2/tests` vs now)

All changes are those listed in the FIX1 report or are stricter:
- unknown sentence → new P3-6 copy; dev no-data → mode-aware P3-3 copy; client id → suffix only + `doesNotMatch` full id
  (P3-5). Legitimate copy changes from review items.
- activity fixture offline event 24 h → 5 h ago (listed); keeps the 6-line cap test meaningful. Legitimate.
- `#a2-fc-week` regex: old had an `|Tuần này \d+ Theo lịch` fallback (weak); new is exact incl. "4 Không ghi nhận". Stricter.
- e2e cache step: 45 s wait → ≤3 s + exactly one hello frame. Stricter.
- `empty history` test renamed to include no-record rows; `mp-ui-model` wires assertion kept and extended.
No assertion was weakened.

## 5. Harness re-run (copy, `npm ci`, playwright 1.63.0)

- First run: `HARNESS: 63 passed, 1 failed` — the base-equality test reads `../emqx-mongo-20261203-r3/flows-emqx-mongo.json`
  relative to the copy (ENOENT in scratch). Environment only (P3-R2-1).
- After placing the base (same sha `6971f51e…`) at that relative path: **`HARNESS: 64 passed, 0 failed`** (verbatim).
- E2E not re-run (every run performs one live feed; prompt forbids feed clicks). Implement evidence: `E2E: 5 passed, 0 failed`.

## Findings

- **P2-R2-1** `fn/a2-cache.js:6-12` and `:21-24` with the new wire (`build-a2.mjs:39`): a crafted dashboard client
  (`scope.send` from the console) can send `{s3history:<fake>}` / `{s3levelHistory:<fake>}` and the cache stores it;
  every page opened afterwards gets the fake history/level on hello until the next 30 s `hist-ui-tick` refresh (the
  attacker can repeat). It can also send `{payload:'connect',socketid:<random>}` repeatedly: `a2Sockets` grows without
  bound (PoC: 5000 fake entries) and the dev route socket count lies; `lost` can delete real entries. Reproduced with
  `runFn` on the shipped function. Not a command path, no Mongo, output is escaped, so not P1. Fix: put a gate between
  `s3-template` and `a2-cache` that emits only a fresh `{a2hello:true,socketid}` when `msg.a2hello===true` (drop
  everything else), or in `a2-cache` handle `s3history`/`s3levelHistory`/`connect`/`lost` only from messages without
  template origin; cap `a2Sockets` (e.g. 200 entries, drop oldest). Add a harness case: template-origin `s3history`
  and `payload:'connect'` do not change the cache.
- **P3-R2-1** `tests/harness.mjs:509`: base-equality test depends on a sibling directory; fails (ENOENT) in any relocated
  copy. Copy the base into `evidence/` (sha-checked) or take the path from an env var.
- **P3-R2-2** `a2-template.html:732` / `fn/a2-cache.js:14`: no server-side limit on `a2hello`; harmless today (context
  read only). Keep it that way: do not add a Mongo query to the hello path without a per-socket limit.
- **INFO** Skips are reasonable: P3-8 (guard/ledger slice, needs own Review), Polish 3 (design call), Polish 8 (header
  and hero still both say "Bữa tới 07:00"; also the answer sub repeats "Bữa tới lúc 07:00." — minor redundancy visible live).
- **INFO** `emqx-level-result` func differs from base; pre-existing A2 change, untouched by FIX1, listed in delta.
