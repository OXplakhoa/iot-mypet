# REVIEW: owner-editable feeding schedule (FIX5), 04/12/2026

Reviewer: Claude Opus 5.5 (Review run). Reviewed a real copy of `work/ui-a2-20261203/` in a scratch dir. No edits to the
work dir, no docker, no MQTT, no secrets opened.

## Verdict: PASS WITH FIXES

There are no P0 or P1 findings. The tick fires once per slot per day, works on VN time whatever the container TZ is,
does not catch up missed slots, and sends exactly `{payload:'schedule',topic:'source'}`. `fn-build-cmd` and all
config nodes are byte-identical to before. A missing or corrupt file falls back to 07:00/18:00, and that default
fires. Saves made through the real dashboard 3.6.6 do carry `socketid`.

What is still unproven at runtime: stage e2e was not run and nothing has been deployed. After promotion, do one
manual smoke check (see "Before / after promotion").

## Evidence

- sha256 `flows-a2.json` = `25f07faa25cfdff58a7d0df6fc65c18c7ff04a1174b18beadfa9bc3e0a45e803` (matches the expected value).
  `evidence/flows-a2-pre-fix5.json` = `858147db…` (matches).
- `npm test` (run by me in scratch), verbatim last line: `HARNESS: 110 passed, 0 failed`
- Adversarial scratch tests (`tests/rev-adv.mjs`, `rev-adv2.mjs` in scratch only), run against the real shipped
  function code from `flows-a2.json`:

| Case | Result |
|---|---|
| File missing | 07:00 and 18:00 fire |
| File is corrupt JSON | Default fires; `loadError: SyntaxError` |
| Versions in the file are invalid | Default fires |
| Read fails with EACCES | Default fires |
| Tick write fails | It fires; a second tick in the same process and minute does not fire. After a restart in the same minute it fires again (see P3-1) |
| Rename fails | It fires |
| Successful write, then restart in the same minute | No second fire |
| Save at 10:59:59 adding 11:00 | Fires at 11:00:01 |
| Slot removed and re-added within the minute after it fired | No second fire |
| Fired slot moved to the next minute | Fires again (P3-2) |
| 00:00 slot | Fires, and fires again the next day |
| `TZ=America/New_York` | 07:00 VN fires (the code uses only UTC math plus 7 h) |
| Tick at 06:59:50, then a stall until 07:01:05 | Slot skipped (documented) |
| Message keys | Exactly `payload` and `topic` |
| Telegram: `23:50 00:10` | Rejected (gap across midnight) |
| Telegram: `7h 12h 18h30`, `07:00;12:00,18:00` | Normalised |
| Telegram: object, `1e1` | Rejected |
| Dashboard: `null`, a string, `[1]`, 13-character item, more than 20 items, duplicates, `__proto__`, Arabic-Indic digits | Rejected |
| Dashboard: no socket, unknown socket | Rejected |
| Rate limit | 10 saves per minute, then refused |
| 30 saves | The file keeps 20 versions plus `base`, 2.5 KB |

## Check 1: node-by-node diff (pre-fix5 → new)

**Removed:** `sched-morning` and `sched-evening` (the cron injects). These are the only nodes that used to feed
`fn-build-cmd` on a schedule.

**Added** (all on tab `7f3a1b2c9d4e5f61`):

| Node | Purpose |
|---|---|
| `a2-sched-inject` | Repeats every 15 s; also runs once 2 s after start |
| `a2-sched-tick` | Fires into `fn-build-cmd` |
| `a2-sched-svc` | Schedule editor |
| `tg-sched-reply` | Sends the `/lich` reply |
| `lo-tg-dispatch-2`, `li-a2-sched-svc` | Telegram → editor |
| `lo-a2-sched-svc-0`, `li-s3-template` | Editor → owner page |
| `lo-a2-sched-svc-1`, `li-tg-sched-reply` | Editor → reply |

**Changed:**

| Node | Change |
|---|---|
| `tg-dispatch` | `/lich` branch added after the existing allowlist check, plus `/help` text, a third output and wiring |
| `tg-menu` | `lich` command added to the bot menu |
| `mp-ui-model` | `ui.nextMeal` comes from flow `a2Sched`; adds `ui.sched` |
| `a2-dev-model` | Kỹ thuật schedule card (pure part of the lib) |
| `s3-template` (format) | Editor dialog and live schedule model |
| `s3-theme` (format) | Editor styles |
| `a2-dev-template` (format) | Kỹ thuật card |
| `lo-s3-template-0` | Also links to the editor (name changed too) |
| `li-s3-template` | Also receives from the editor |
| `grp-7f3a1b-2`, `grp-7f3a1b-4` | Group membership and height |
| `sweep-tick`, `fn-sweep`, `inject-resolve-refresh`, `fn-resolve-options`, `s3-correlate`, `emqx-refresh-gate`, `emqx-gate-state`, `lo-fn-resolve-options-0`, `li-emqx-refresh-gate`, `lo-s3-correlate-0`, `li-emqx-feed-gate` | Layout `y` only |

**Unchanged (byte-identical):** `fn-build-cmd` (guard, persist, ACK, timeout), broker, Mongo and TLS config,
topics, dedup, the history writer (`hist-writer`), `s3-history`, `fn-hist-ui-result`.

`s3-dispatch` also receives the new `a2sched` messages through `lo-s3-template-0`. It ignores them because it only
acts on `msg.stage3`, so a schedule save cannot become a feed.

The report's "4 removed" counts against the base flow (the two toasts were already removed in earlier A2 work).
Against pre-fix5 only 2 nodes are removed. That is a wording difference, not a defect.

## Check 5: socket id

Confirmed in the node-red-dashboard 3.6.6 source (the backup copy under `~/IoT_MyPet_backups/.../node-red-dashboard`):

- The client `app.min.js` sets `t.socketid=e.id` on every emit.
- `ui.js:291` keeps it: `toSend.socketid = toSend.socketid || msg.socketid`.
- `nodes/ui_template.js:78-82` (`beforeSend`) sets `om.socketid = original.socketid`.
- `a2-uictl` has `events:"all"`, so `a2-cache` records connects.

The FIX2 hello gate already in production depends on the same membership check, so a real save will not be rejected.
I did not check the version installed in the production image; the hello gate working in production is the indirect
evidence.

## Check 3: validation and authorisation

- Validation runs on the server for both dashboard and Telegram, and the client uses the same rules.
- Telegram `/lich` is handled after `if (!allowed.has(chatId)) continue;` (`tg-dispatch`, new lines 37 and 69-70).
  That is the same gate `/feed` uses, so no new chat can change the schedule.

## Check 8: rollback and default

- With the file missing, the default fires at 07:00 the next day (tested).
- The tick also runs once 2 s after start, so `a2Sched` is published for the pages.
- Rollback is the pre-fix5 file. The schedule file in `/data` is then simply unused.

## Findings

### P0

None.

### P1

None.

### P2

**P2-1: A save that fails to write the file still reports success.**
Location: `fn/a2-sched-svc.js:20`, `fn/a2-sched-svc.js:34`.
`apply()` ignores the `persist()` return value. The owner (or Telegram) sees "Đã lưu lịch cho ăn", but after a
Node-RED restart the old schedule comes back silently. Only the Kỹ thuật card shows `writeError`.
Fix: if `persist` returns false, return `ok:true` with a visible note ("chưa ghi được, sẽ mất khi khởi động lại"),
or refuse the save. The risk is low while `/data` is writable.

**P2-2: Runtime behaviour is unproven.**
Location: `IMPLEMENT_REPORT.md`, FIX5 "Stage" section.
Stage e2e was not run because stage is in device mode, not MOCK. Not yet shown in a real container:

- `/data` is writable by the node-red user for tmp + rename. Reads via `libs` fs are already proven by
  `a2-dev-model`.
- A real save round trip.
- Exactly one command plus `completed`.

Required: the smoke check after promotion (see "Before / after promotion").

### P3

**P3-1: Write failure + restart within the same minute = double feed.**
Location: `fn/a2-sched-tick.js:7-10`.
The tick fires even when the write fails. That is the right choice: a lost write only matters if Node-RED restarts
within the same minute, and `pending` in flow context is cleared on restart, so `fn-build-cmd` would not block the
second fire. Acceptable; keep as documented.

**P3-2: Moving a slot that just fired can feed again.**
Location: `fn/a2-sched-svc.js:11-22`.
The 30-minute gap is checked only within one schedule, not across versions. Example: 11:00 fires, the owner moves it
to 11:01, and 11:01 fires too. This is owner-driven, and the `fn-build-cmd` guard still applies. Worth knowing before
the demo if the presenter edits times live.

**P3-3: The save rate limit is shared by dashboard and Telegram.**
Location: `fn/a2-sched-svc.js:29`, `fn/a2-sched-svc.js:44`.
Any connected dashboard socket can use up the 10 saves per minute and block `/lich` for 60 s.

**P3-4: Failed save results go to every open page.**
Location: `fn/a2-sched-svc.js:26`.
Failure results are broadcast (no `socketid`). This is harmless: other pages ignore a foreign token.

**P3-5: Old history days are approximated after 20 versions.**
Location: `fn/a2-sched-svc.js:18`, `fn/a2-sched-lib.js:50`.
After more than 20 versions, days before the oldest kept version are judged by the single folded `base`. On load,
`cleanVersions` trims to 20 without folding the dropped ones into `base`; this cannot happen with files the editor
writes. It only matters with heavy editing inside the 30-day history window.

**P3-6: A corrupt schedule file is overwritten without a backup.**
Location: `fn/a2-sched-lib.js:61`, `fn/a2-sched-lib.js:72`.
The next fire or save overwrites it, with no `.bak` kept. Its contents were unreadable anyway; this only loses
forensic evidence.

**P3-7: A page left open more than 48 h may need a reload to save.**
Location: `fn/a2-cache.js:26-33`.
The socket map's 48 h TTL is refreshed only by a hello and trimmed on the next connect. A page that stays open longer
may get "Tải lại trang" when saving. The message is honest and recoverable.

**P3-8: A meal that fired just before its slot was removed shows as an extra.**
If a slot is removed in its own minute after it fired, that day's meal shows as an extra "Theo lịch" row, not a slot.
This is honest, and nothing is fabricated.

## Check 6 / 7: history and UI

- **History:** `daySlots` and `mealsAt` judge each past slot by the version in force at day start + slot time.
  MOCK and "Chưa cân" notes are unchanged. "Đã cho ăn" appears only when the record's `kindOf` is `done`.
- **UI copy:** uses "Lịch cho ăn", "Bữa sáng/chiều/tối", "+ Thêm bữa", "Lưu", "Hủy", "Sửa lịch", with no technical
  words on the owner page.
- **Screenshots:** in `schedule-editor-1440.png` and `-390.png` the dialog is centred and fits 390 px. The backdrop
  covering only the first viewport is a full-page capture artifact (fixed overlay), not a bug.

## Before / after promotion (needs the user's approval; Control promotes)

1. Promote with docker cp `flows-a2.json` + restart. Rollback = `evidence/flows-a2-pre-fix5.json`.
2. On Kỹ thuật, check that the "Lịch cho ăn" card shows 07:00, 18:00, the path `/data/mypet-schedule.json`, and no
   load or write error.
3. Save the same schedule plus one harmless far-away meal, then restore 07:00/18:00. Check the toast and that the
   file exists. Do not add a slot within the next minutes unless you intend a real feed.
4. Send `/lich` from the authorised chat and check the reply.
5. Next day, the 07:00 schedule fires once. Check Kỹ thuật "last fired key" and that history shows one "Theo lịch"
   record.
