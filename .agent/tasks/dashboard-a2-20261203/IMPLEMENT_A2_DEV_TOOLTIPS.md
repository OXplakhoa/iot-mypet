# IMPLEMENT: Kỹ thuật route — explanatory tooltips (FIX3)

You are the Implement run. Do only this prompt. No commit/push, no production, never print secrets or env values.
**Do NOT deploy and do NOT run `npm run e2e`** (production now drives the real ESP32; Control does the stage check).
Do not touch mongo/broker/TLS/topics, the server feed guard, the owner route behaviour, or `a2-gate`.

Work in `work/ui-a2-20261203/`. Current `flows-a2.json` sha `b700516a…` is LIVE ON PRODUCTION. Before editing copy it to
`evidence/flows-a2-pre-tooltips.json`.

Read first: `DESIGN.md` (§7 overrides), `~/.claude/skills/emil-design-eng/SKILL.md` (tooltip timing section),
`~/.claude/skills/impeccable/reference/craft-floor.md`. Sources: `a2-dev.html`, `fn/a2-dev-model.js`, `build-a2.mjs`,
`tests/`.

## Goal
The user (developer, Vietnamese) wants to hover any metric on the Kỹ thuật page (`#!/2`) and read **what it means and how
to judge it**. Every row label in every card gets an info tooltip: Thiết bị, MQTT (incl. topic table headers Hướng /
Tin / Tin/phút / Lần cuối and each topic row), Cơ sở dữ liệu, Node-RED, Dashboard, Điều kiện cho ăn, Gói tin gần nhất
(each of telemetry/status/ack/event), Nhật ký lệnh column headers, Lệnh chưa rõ kết quả, "Thử một cữ theo lịch".

## Copy rules (Vietnamese, plain, 1–3 short sentences each)
- Line 1: what it is. Line 2: how to read it / what is normal / when to worry, with concrete thresholds where true for
  THIS hardware and code. Examples of the expected precision (verify each against the firmware r3 source in
  `work/fw-port-20261203-r3/pet_feeder_esp32/src/main.cpp` and the flow, do not invent):
  - RSSI: sóng Wi-Fi tại ESP32, dBm, càng gần 0 càng mạnh; trên −60 tốt, −60…−75 được, dưới −80 dễ rớt mạng.
  - chipTempC: nhiệt độ bên trong chip ESP32, cảm biến chưa hiệu chuẩn, chỉ để xem xu hướng, không phải nhiệt độ phòng.
  - heapFree: RAM còn trống; nếu giảm dần theo thời gian là dấu hiệu rò bộ nhớ.
  - distanceCm / levelPct / lowFood / sensorValid: how level is derived from distance, the real low-food threshold and
    the ≤ 5 % feed block (read the constants from code).
  - msgSeq, uptime, state values (IDLE/FEEDING/… as they exist), Tin/phút expected rate (from the telemetry period in
    code), journal (bản ghi chờ đẩy lên Atlas khi mất mạng), guard reasons, "Đang bận", "Chưa rõ kết quả", Telegram.
- Honest: say "ước lượng" where it is an estimate; never claim grams.
- No secrets, no hostnames in tooltip text.

## Interaction (laptop-first, follow emil-design-eng)
- Trigger: hover AND keyboard focus on the label (label becomes focusable, `aria-describedby` → tooltip, role tooltip).
  Small dotted underline or a subtle ⓘ affordance on labels that have help; keep the existing monospace label look.
- Delay ~400 ms on first show; once one tooltip is open, moving to another shows instantly with no animation. Exit fast.
  Escape closes. Animate opacity/transform only, origin toward the label, ≤ 150 ms; reduced-motion = no motion.
- Must not be clipped by cards or the viewport (flip/clamp), must not cover the hovered value, max width ~320 px,
  readable contrast on the dark cards, works inside the node-red-dashboard 3.6.6 `ui_template` (AngularJS) — no new
  external libraries, no network fonts beyond what exists.
- Tooltip text lives in one map (e.g. `DEV_HELP` keyed by metric id) so copy is easy to edit; unknown keys simply have no
  tooltip.

## Also fix (P3 from bench 04/12)
`timeSync` row always shows "Chưa có dữ liệu (firmware chưa gửi)" because firmware sends `timeSync` in `ack`/`event`/
`status` payloads, not telemetry (check main.cpp line ~259 and ~428 for which messages carry it). Show the latest
`timeSync` seen on any topic with its source, e.g. "true · từ ack, 3 phút trước"; keep "Chưa có dữ liệu" only when never
seen. Add a test.

## Tests
- Harness (`npm test`): keep all 69 passing, never weaken an assertion. Add tests: every label listed above has a non-empty
  tooltip entry; tooltip text has no hostname/secret patterns; tooltip element has role=tooltip and is linked via
  aria-describedby; Escape closes; first-show delay vs instant switch logic; timeSync from ack/status.
- If the harness can render the dev template offline with Playwright, add a screenshot of one open tooltip
  (`evidence/dev-tooltip.png`) and assert it is inside the viewport and not overlapping its value cell.
- Rebuild `flows-a2.json` with `npm run build`; confirm the diff vs `evidence/flows-a2-pre-tooltips.json` touches only
  the dev template node(s) and `a2-dev-model` (write `evidence/delta-tooltips.json`).
- Regenerate `A2_MANIFEST.sha256` after the last run. Append "FIX3 tooltips" to `IMPLEMENT_REPORT.md`.

Reply with: harness counts verbatim, new sha, changed node ids, list of tooltip keys, anything you could not verify.
