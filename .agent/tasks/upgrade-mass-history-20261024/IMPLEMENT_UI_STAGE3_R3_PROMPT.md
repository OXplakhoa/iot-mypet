# IMPLEMENT_UI_STAGE3_R3 — mobile layout and small labels on the promoted Mun dashboard

**Role:** Implement, Control session under D-29/D-31. Production since 17/11 11:10 is
`b9fad7c8346d164bb619c1589a2785d939e1fd1adfacaf6de6ce9f184fd99ddc` (`work/ui-stage3-20261116-r2/flows-stage3.json`,
Review `REVIEW_UI_STAGE3_R2.md` PASS WITH INFO). Base for this slice = that file; verify its hash first.
Work dir `work/ui-stage3-20261117-r3/`. Do not modify earlier work dirs.

## Observed on the real dashboard (node-red-dashboard 3.6.6), Control screenshots in `evidence/dashboard-20261117/`

1. **Mobile 390 px:** after a reload at 390 px the MyPet content is clipped on the right inside the dashboard
   group/card; the document itself does not scroll horizontally (scrollWidth 390). The feeder canvas area looks
   blank and the feed button label is cut. Desktop 1440 is correct.
   Read how dashboard 3.6.6 sizes groups and `ui_template` cells (group `width` in columns, template
   `width`/`height`, `sizes` in the theme/site settings, the masonry layout in `dist/js/app.min.js` and
   `ui.js`, which you can read from the npm cache offline). Make the MyPet tab fit any width from 360 px up with
   no clipping and no inner scroll, keeping desktop as it is. Prefer a fix in group/template sizing plus CSS
   (e.g. auto width, `width:100%`, max-width on the inner page) over hacks that fight the masonry layout.
   Also fix the 30-day/390 px inner-scroll note from Review (S3R2-F2).
2. **Labels:**
   - S3R2-F1: `rejected_after_timeout` → scheduled slot "Lỡ bữa", manual feed "Máy không cho ăn" (same as
     `rejected`). Keep the ±30 min caveat in mind; a late receipt outside the window must not create a phantom row.
   - A day with no records shows "—" in the total column, not "Chưa cân". "Chưa cân" only when at least one
     completed meal lacks grams.
   - Under the bowl, "Hôm nay": show "0 bữa" (or "Chưa có bữa nào") when nothing is recorded today; keep the
     label one line at 1440 and 390 px.

## Constraints

Same hard constraints as `IMPLEMENT_UI_STAGE3_PROMPT.md`: do not change `fn-build-cmd` code or wiring, `tg-*`,
SQL/writer, schema, MQTT, schedule injects, `s3-correlate` behaviour. No containers, no network, no production,
no secrets, no commit. Scratch in a fresh dir under /private/tmp/claude-501/.

## Deliverables

Same shape as before: candidate flow, idempotent builder from the production file, `source-flow.json`, tests
(all previous tests still pass; add layout tests you can run offline, e.g. headless Chromium already installed,
loading a page that reproduces the dashboard's group/cell sizing for the MyPet tab at 360, 390, 768, 1440 px and
asserting no clipping: every child's right edge within its card), `UI_STAGE3_R3_REPORT.md` in Vietnamese with a
finding-to-change table, manifest. Reply under 250 words: sha256, node count, delta vs production (node ids and
fields), test totals, how the mobile clip was caused and fixed, what is unproven.
