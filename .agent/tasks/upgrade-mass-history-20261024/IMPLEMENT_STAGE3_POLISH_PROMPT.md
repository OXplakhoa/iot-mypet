# IMPLEMENT_STAGE3_POLISH — finish the Stage 3 dashboard prototype (v3)

**Role:** Implement, started by Control under D-29. Static prototype only.
**File:** `prototypes/mypet-stage3/index.html` (single self-contained page, sample data, no backend).
Read it fully before editing. Read `SOURCE_OF_TRUTH.md` entry D-30 for the direction.

## Context

The page is a redesign proposal for the MyPet feeder dashboard: the cat is called **Mun**. Hero = sentence about
Mun's day + "Cho Mun ăn ngay" button + a canvas cross-section of the feeder (hopper above, bowl below; pressing the
button drops kibble). Below: "Lịch bữa ăn" (one row per day, each meal is a kibble dot at its time, size = grams,
click a row to expand detail; 7 / 30 day toggle) and "Hạt trong thùng" (days of food left + level line with a dashed
projection). A closed "Dành cho nhà phát triển" panel holds technical fields. Bottom switches simulate
connected/disconnected and with/without a scale.

## Copy rules (user decision, keep strictly)

Write Vietnamese from the cat owner's side, short and plain. Say "cho ăn", never "xả". Say "Mới"/"Cũ", never
"Vừa đo"/"Số cũ". Say "Lỡ bữa", "Mất kết nối", "Chưa cân". No technical words outside the developer panel.
Never show a gram value when there is no scale; never show 0 g for a missing measurement.

## Fix list

1. No day row expanded on first load (currently today's row opens by default).
2. Mobile at 390 px and 360 px wide: no horizontal page scroll; calendar axis labels must not overlap (hide 09:00,
   15:00, 21:00 under 640 px); day label, dots and total column all readable; the twin labels ("Hạt còn lại",
   "Hôm nay") must not overlap the canvas drawing; hero heading wraps cleanly.
3. 30-day view: rows stay legible and aligned with the axis; no detail expansion in this view (already the rule),
   and the legend line "Bấm vào một ngày…" only shows in the 7-day view.
4. "Mất kết nối" state: hero sentence, lead, button state and note, hopper card text and greyed chart must all read
   correctly together; today's past meals show as missed. Check that the `lead` sentence is grammatical for both
   "next meal exists" and "no next meal".
5. "Chưa có cân" state: no grams anywhere outside the developer panel; totals show meal counts like "2/2"; legend
   switches to the no-scale variant.
6. Dark mode (prefers-color-scheme: dark): every text, dot, bar and the canvas must stay legible. The cat avatar is
   intentionally black; give it a 1px ring so it does not vanish on the dark card.
7. Keyboard: calendar rows are buttons; make sure focus is visible and Enter/Space toggles detail.
8. The hopper card leaves a large empty area under its chart on desktop. Fix by layout (for example let the card
   size to content and align to the top of the calendar card, or add one short useful line under the chart such as
   average use per day). Do not add new decorative content.

## Constraints

Only edit `prototypes/mypet-stage3/index.html`. Keep the visual direction, tokens, fonts, structure and the single
accent colour. No new libraries, no network fetches from your shell, no Node-RED/Docker/MQTT/Telegram, no commit.
Keep `prefers-reduced-motion` handling and the light/dark token blocks. If you can run a local headless browser
already installed on this machine without network, you may screenshot to `prototypes/mypet-stage3/visual-qa/`;
otherwise verify by reading code and say so.

## Report

Write `prototypes/mypet-stage3/POLISH_REPORT.md` in Vietnamese: each fix item with what changed and how it was
checked (code reading vs rendered), anything not done. Reply with the file's new sha256 and that summary.
Timebox 30 minutes.
