# IMPLEMENT_P3 — polish the production "Lịch sử cân" table (no schema change)

**Role:** Implement. **Base flow:** `work/hooks-stage-20261026/real-flows-range-ui-fixed.json`
sha256 `3012a90f6875d0fafb9f402335308a8d990c89e772f8a867e0fb9b43cf24de7b`, 132 nodes — this is the
file currently running in production. Copy it into your own directory; never edit it in place.

**Why:** Port A shipped and an independent Review left four P3 items open. This slice closes them
without touching the database, the SQL text, the writer, MQTT behavior or the feed schedule.

## Scope

1. **P3-1 — hourly cap.** `fn-hist-range-query` always enqueues the `hourly` query with the full
   selected window (up to 366 days ≈ 8.8k rows rendered by `ng-repeat`). Required behavior:
   - default 7-day mode keeps hourly exactly as today;
   - range mode with a window ≤ 48 h keeps hourly;
   - range mode with a window > 48 h must not send the hourly query, must not mark the batch
     failed, and `ui-hist-hourly` must show a short explanation that hourly is hidden for long
     ranges and how to see it;
   - in any mode, if hourly returns more than 240 rows, render at most the newest 240 and say the
     list was truncated;
   - the batch must still complete when hourly is intentionally skipped (no hang, no false
     "Lỗi đọc lịch sử").
2. **P3-2 — dual-mode labels.** `ui-hist-today` is labelled `Hôm nay / khoảng` and `ui-hist-week`
   is `7 ngày / khoảng`; both are wrong in either mode. Make the visible label follow
   `flow.get('histBatch').mode`: default → "Hôm nay" / "7 ngày"; range → "Trong khoảng" /
   "Khoảng đã chọn". First try `msg.ui_control = {label: ...}` on the ui_text nodes in the stage.
   If dashboard 3.6.6 ignores it, fall back to neutral static labels ("Tổng hợp") with the mode
   phrase kept in the value text. Report which path you actually proved.
3. **P3-3 — accessibility and contrast, measured.** Compute WCAG 2.x contrast for every
   foreground/background pair used by the two tables, the summary texts and the empty/error
   states. Normal text ≥ 4.5:1, large/bold ≥ 3:1. Report the numbers. Add
   `aria-live="polite"` (or `role="status"`) to the status/error line, keep the table captions and
   `scope` attributes, keep the visible focus ring. Adjust only the tokens/wording needed to pass;
   this is not a redesign.
4. **P3-4 — card whitespace.** The daily card is `width 24 / height 6` and the hourly card
   `24 / 5`, so a one-row production table leaves a large empty band inside each card. Give each
   table a bounded internal scroll area with a sticky header, and set card heights that fit that
   area: with one row the empty band inside the card must be at most about one unit, and with seven
   rows nothing may clip or push the footer out. Keep the Vietnamese type stack and the existing
   Warm Tech tokens.

## Hard constraints

- No production writes: the `/data` volume, port 1880, container `iot-nodered` and `mypet-mqtt`
  are read-only to you.
- No schema/DDL/migration. Do not change SQL query text except what the hourly cap strictly needs;
  prefer doing the cap in the function/template.
- No MQTT publish, no feed command, no Wokwi run, no Telegram.
- Stage runtime only: temporary userDir, loopback ephemeral port, stage broker config with its own
  client id — `work/wokwi-e2e-20261026/build-stage-flow.mjs` is the reviewed pattern. Never reuse
  client id `iotmypet27-nodered-02`.
- Stage DB must be a copy (`work/portA-20261027/stage-history-portA.sqlite` holds one real testbed
  cycle). The production DB and its two real rows stay untouched.
- Keep `hist-ui-tick` repeat 30 s, the batch overlap guard, the VN day boundary, the 366-day cap,
  NULL grams rendered as "—" (never 0 g), and the font stack (no external fonts or CDN).
- No commit/push. No slide or video work.

## Deliverables under `work/portA-p3-20261027/`

- `flows-p3.json` — candidate; keep existing node ids unless an addition is justified, and list
  every changed id.
- `apply-p3.py` — idempotent build script that regenerates the candidate from the base file.
- `stage/` — stage flow, stage DB copy path, runtime command, port.
- `evidence/` — screenshots at 1440×900 and 390×844 for before/after, plus
  `P3_STAGE_EVIDENCE.json` containing sha256 of base/candidate/stage flow, node counts, changed
  ids, DB counts, measured contrast ratios, mobile `scrollWidth`/`clientWidth`, hourly row counts
  for each case, and the exact strings rendered in each state.
- `tests/check-p3.mjs` — asserts the flow invariants (node count, changed ids, tick repeat 30,
  template/function syntax parses, cap constants present) and exits non-zero on failure. Run it and
  paste the output.
- `P3_REPORT.md` — Vietnamese, mirroring `PORTA_UI_REPORT.md`: what changed, why, measured
  evidence, what was not done, honest limits (stage-only render, no E2E, no hardware grams).
- `P3_MANIFEST.sha256`.

## Stop

Stop after the report and evidence exist. Do not import the stage flow into production, do not
touch the production userDir, do not ask for approval — reply with paths, the candidate sha256 and
anything you could not prove. Timebox: 75 minutes. If the stage render cannot be made to work in
25 minutes, fall back to rendering the two templates through the prototype harness plus the JSON
invariants, and state plainly which evidence is missing.
