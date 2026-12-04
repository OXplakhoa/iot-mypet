# REVIEW: owner-editable feeding schedule (FIX5)

You are the Review run. Do only this prompt. Do not edit the work dir, do not commit, never print secrets, never
open real `secrets.h`, never touch docker containers (production `iot-nodered` or any stage), never send MQTT/feed
commands. Copy `work/ui-a2-20261203/` (without node_modules if large; `npm ci` is fine offline-cached, or symlink-free
copy of node_modules) to a scratch dir as a REAL copy and review there.

Inputs: Implement prompt `.agent/tasks/schedule-editor-20261204/IMPLEMENT_SCHEDULE.md`; report section
"## FIX5 schedule editor" in `IMPLEMENT_REPORT.md`; expected `flows-a2.json` sha256 `25f07faa25cfdff5…`; production
currently runs `evidence/flows-a2-pre-fix5.json` (sha 858147db…). Demo is tomorrow morning: focus on what could
make the real feeder feed twice, not feed, or break the dashboard.

## Check
1. Diff `flows-a2.json` vs `evidence/flows-a2-pre-fix5.json` node by node yourself. Only schedule-related nodes,
   templates and wires may change; broker/mongo/TLS config, topics, `fn-build-cmd` guard/persist/ACK/timeout, dedup,
   history writer must be byte-identical. List every changed node with a one-line reason.
2. Schedule tick: exactly-once per slot per day (15 s tick, restart within the minute, two ticks in the same
   minute, write-before-send ordering, file write failure behaviour — does a failed write fire or skip? which is
   safer?), VN timezone independent of container TZ, midnight rollover, no catch-up, add/remove slot near fire time,
   message shape into `fn-build-cmd` identical to old cron inject (`payload:'schedule'`, `topic:'source'`, any other
   props the old inject set). Run the unit tests and add your own adversarial cases in scratch.
3. Validation server-side (not only UI): HH:MM format, 1–8 meals, ≥ 30 min gap incl. across midnight (23:50 and
   00:10?), duplicates, garbage types, oversized payloads, rate limit. Telegram `/lich` authorisation identical to
   existing `/feed` authorisation; no new chat can change the schedule.
4. Persistence: atomic write, corrupt/missing file → default 07:00/18:00 and visible error, version list bounded,
   file path inside `/data` volume, no secrets in file.
5. Editor socket check: does Node-RED dashboard 3.6.x actually put `msg.socketid` on messages from
   `scope.send` in a ui_template? Read the installed node-red-dashboard source in node_modules (or the docker image
   layer copy under the repo if present) to confirm; if the check can reject real saves, that is P1.
6. History honesty: past slots judged by the version in force; MOCK/NULL grams unchanged; no fabricated "Đã cho ăn".
7. UI: owner copy follows user voice (cho ăn, Bữa; no technical words on owner page), 1440 and 390 screenshots
   in `evidence/shots/schedule-editor-*.png` look correct; run `npm test` yourself and report verbatim.
8. Rollback: promoting = docker cp flows-a2.json + restart; rollback = pre-fix5 file. Confirm the old cron nodes'
   absence cannot leave production with no schedule if `/data/mypet-schedule.json` is missing (default must fire at
   07:00 tomorrow).

Write `.agent/tasks/schedule-editor-20261204/REVIEW_SCHEDULE.md` with verdict PASS / PASS WITH FIXES / FAIL and
findings P0–P3 with file:line, then reply with the verdict and findings.
