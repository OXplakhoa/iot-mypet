# IMPLEMENT: owner-editable feeding schedule (FIX5, 04/12/2026 night)

You are the Implement run. Do only this prompt. Do not commit/push, do not touch production `iot-nodered`
(Control promotes after review and user approval), never print secrets (Mongo URI, EMQX/Telegram tokens, Wi-Fi),
never open real `secrets.h`. Do not send MQTT/feed commands to the real ESP32 (production broker topic
`iotmypet27/feeder01/cmd` from stage is forbidden unless stage is already wired to MOCK as in previous A2 runs —
read `work/ui-a2-20261203/IMPLEMENT_REPORT.md` and `tests/e2e.mjs` to see how stage MOCK works and keep that).
The defense demo is tomorrow morning: prefer small, well-tested changes over cleverness.

## Context
- Work dir: `work/ui-a2-20261203/`. Builder `build-a2.mjs` turns the sha-pinned base flow
  (`tests/fixtures/base-flow.json`) into `flows-a2.json` (production now runs this file). Offline tests `npm test`
  (`HARNESS: N passed`), live stage tests `npm run e2e` against container `mypet-stage-nodered` (currently stopped;
  start it with `docker start mypet-stage-nodered`, deploy with docker cp + restart as earlier runs did, keep
  `evidence/` rollback copies).
- Read `SOURCE_OF_TRUTH.md` (top + entries of 03–04/12) and the user's UI-copy memory: say "cho ăn", "Bữa", short,
  professional; technical terms only on the Kỹ thuật route.
- Today the schedule is two cron injects `sched-morning` (00:00 UTC = 07:00 VN) and `sched-evening` (11:00 UTC =
  18:00 VN), both send `payload:'schedule', topic:'source'` into `fn-build-cmd` (guard, persist-before-MQTT, ACK
  correlation — DO NOT change the guard/ACK/persist logic). Fixed 07:00/18:00 is also hard-coded in: `mp-ui-model`
  (`ui.nextMeal`), `a2-template.html` (`SLOTS`, next meal, "Lịch cho ăn hôm nay", slot model for history table /
  7-day strip / Tuần này / bar tooltip), `a2-dev.html`, possibly `fn-hist-ui-result` and `s3-history`. Find all.

## Requirement (user's words: the owner decides how many meals and at what time each)
1. Schedule = list of 1–8 meals, each `{t:"HH:MM"}` in Vietnam time (Asia/Ho_Chi_Minh), sorted, unique, at least
   30 min apart (reject otherwise with a clear Vietnamese reason). Optional short name per meal is nice-to-have;
   default names by time (Bữa sáng < 11:00, Bữa trưa < 15:00, Bữa chiều < 19:00, Bữa tối otherwise) are enough.
   Empty schedule is NOT allowed (keep ≥ 1) — or, if you allow 0, the UI must say clearly "Chưa đặt lịch".
   Pick one and state it. Default when nothing saved: 07:00, 18:00 (current behaviour).
2. Persistence that survives Node-RED restart without Atlas: a JSON file in the container's `/data` volume, e.g.
   `/data/mypet-schedule.json` (write atomically: tmp + rename), via function-node `libs` `fs` like `a2-dev-model`.
   Also record each change (time, old, new, source dashboard/telegram) in memory activity and, if cheap, in the
   history tab's Mongo writer; Mongo failure must never block saving.
3. Scheduler: replace the two cron injects with one inject every 15 s → function "schedule tick" that computes VN
   HH:MM and fires `fn-build-cmd` with exactly the same message shape as today (`payload:'schedule', topic:'source'`)
   once per slot per day. Dedup key `YYYY-MM-DD HH:MM` stored in the same file (so a restart within the same
   minute does not double-fire). No catch-up of slots missed while Node-RED was down. Changing the schedule at
   10:59 to include 11:00 must fire at 11:00; removing a slot before it fires must prevent it.
4. Owner dashboard (`a2-template.html`): a "Lịch cho ăn" editor in the existing schedule card or a dialog from it:
   list of meals with time inputs, add (+), remove, Save / Cancel, validation messages inline, saved state confirmed
   with the existing toast. Laptop-first, must also fit 390 px. Next meal / countdown / "Lịch cho ăn hôm nay" /
   answer sentence ("đã ăn đủ N bữa") / slot model must use the live schedule, not constants.
   History honesty: past days must not be re-judged with a schedule that did not exist then. Keep a small list of
   schedule versions with `effectiveFrom` (ms) in the file; evaluate each past slot against the version in force
   that day (before any saved version: 07:00/18:00 default). If that is too big for tonight, evaluate only from the
   first saved version onward and show older days with their actual records only — state which you did.
5. Telegram (`tg-dispatch`): `/lich` shows the schedule; `/lich 07:00 12:00 18:30` replaces it (same validation,
   reply with the result). Only from the chat(s) already authorised by the existing logic. Update `/help` and the
   bot menu text if one exists.
6. Kỹ thuật route: show the stored schedule, file path, last fired key, next fire time.
7. Telegram blocked-schedule notification is out of scope (do not add).

## Tests (must add, keep all existing ones passing)
- Pure unit tests of the tick (VN midnight, 23:59→00:00, duplicate within minute, restart same minute, slot added
  just before, removed just before, DST-free +07:00) and validation (format, <30 min gap, >8, duplicates, unsorted).
- Harness UI tests for the editor (add/remove/save/invalid) at 1440 and 390, next-meal/today list with 1 and 4
  meals, history with a schedule change mid-week.
- Builder: delta shows sched-morning/sched-evening removed and new nodes added; no dangling wires; production
  config nodes (broker, mongo, TLS, topics) untouched.
- Stage E2E (MOCK as before): save a schedule with a slot 1–2 minutes ahead and observe exactly one schedule
  command and its completed result; then restore the default schedule on stage.

## Deliverables
- Updated builder/templates/fn files, new `flows-a2.json`, `evidence/delta.json`, rollback copy of the previous
  `flows-a2.json` as `evidence/flows-a2-pre-fix5.json`, refreshed `A2_MANIFEST.sha256`, screenshots of the editor in
  `evidence/shots/` (1440 + 390).
- Append "## FIX5 schedule editor" to `IMPLEMENT_REPORT.md`: what changed, verbatim test counts, stage result,
  sha256 of the new `flows-a2.json`, decisions made (0-meal rule, history rule), known gaps.
- Reply with: verdict ready/not ready, sha, test counts, gaps.
