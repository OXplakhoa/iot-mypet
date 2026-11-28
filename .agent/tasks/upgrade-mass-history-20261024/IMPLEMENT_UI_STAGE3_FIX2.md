# IMPLEMENT_UI_STAGE3 — Control check of afc50f92…: preview now runs, calendar wrong

Control rendered `preview/stage3-preview.html` in Chromium at 1440 px, sample "Đã kết nối · có cân"
(screenshot `evidence/control-preview-desktop.png`). Console clean apart from favicon 404. Good: theme, hero
layout, cat, canvas hopper, steps area, dev panel. Defects to fix:

1. **Meal calendar draws no kibble for completed meals.** "Hôm nay" shows total 20 g and "Hôm qua" 40 g, but
   their lanes are empty. Older days show only one hollow ring near 06:00 and nothing for 18:00. Expected per
   prototype: one mark per scheduled slot (07:00 and 18:00) plus any extra feed at its own time; filled kibble
   sized by grams when completed, hollow grey "Không có ghi nhận" for a past slot without record, red ring for a
   recorded miss, dashed outline for a future slot today. Check `scope.s3dot` and the data passed per day:
   the `m.time`/`m.grams` fields probably do not match what the history function emits (the grams parsing from a
   formatted string such as "20 g" is fragile; pass numbers and format only in the view).
2. **Ring position.** The 07:00 ring sits left of the 06:00 gridline. Use the prototype mapping
   `(minutes − 300) / (1320 − 300)` with the axis labels at the same mapping.
3. **Day labels duplicated:** "14/11 14/11". Use the prototype labels: "Hôm nay", "Hôm qua", then weekday short
   form (T2…CN) with the date in the small text.
4. **Totals for older days say "Chưa cân" even in the with-scale sample.** If the sample has grams, show them;
   "Chưa cân" only when no counted meal has a measured value.
5. **Hero sentence.** "Chăm bữa ăn của Mun" is generic. Restore the prototype's day sentence from today's data:
   "Mun đã ăn đủ 2 bữa hôm nay", "Mun đã ăn bữa sáng", "Mun chưa tới bữa nào hôm nay"; when a slot today has no
   record and is past, say it plainly without claiming a miss (for example "Chưa có ghi nhận bữa sáng").
   The lead keeps "Bữa chiều lúc 18:00, còn N giờ M phút."
6. **Bowl:** shows one kibble for 20 g today. Draw about ten kibble per completed meal as in the prototype.
7. Add a node test that renders each preview fixture's calendar rows through the template's own functions and
   asserts: number of marks per day, mark kind per slot, left offsets inside 0–100 %, labels unique per row.

Same constraints, rebuild manifest, reply with sha256, node count, delta counts, test totals. Timebox 40 minutes.
