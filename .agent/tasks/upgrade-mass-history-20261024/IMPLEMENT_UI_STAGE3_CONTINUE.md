# IMPLEMENT_UI_STAGE3 — continue: Control decisions on the Phase 0 gaps

Your `DATA_MAP.md` is accepted. Control decides the gaps as follows. Now build the candidate: the slice is
not done until `flows-stage3.json`, tests, preview and manifest exist. Keep every rule of
`IMPLEMENT_UI_STAGE3_PROMPT.md`.

1. **Missed meals.** Show "Lỡ bữa" only when the database has a record for that slot that ended without
   feeding (blocked, rejected, timeout/unknown, as the commands/cycles tables record it; check what is
   actually stored). A past scheduled slot with no record at all shows a hollow grey mark with the detail text
   "Không có ghi nhận" (the laptop or Node-RED may have been off), never "Lỡ bữa". If the stored data cannot
   tell these apart, say so and use "Không có ghi nhận" for both.
2. **Days of food left / projection.** Drop it in this slice. The hopper card shows the current level with
   Mới/Cũ and, if you keep a line, label it as the last hour from `chart-level` (in-memory, resets on restart).
   Persisting level history is a later slice; list it as a gap.
3. **Bowl drawing.** Symbolic only: the number of kibble drawn equals today's recorded completed meals, and the
   label shows "N bữa" or the measured grams when every counted meal has a gram value; partial measurement shows
   e.g. "2 bữa, 20 g đã cân". Do not imply the bowl's real content. The drop animation plays only after the user
   presses the button and the command reaches the done state; on timeout show "Chưa rõ kết quả" instead.
4. **Flow contexts.** Use link nodes or wires to carry data between `hist-tab` and the MyPet tab; do not reach
   across contexts with globals unless the base already does so for that value.
5. **Dark mode.** Light only is acceptable for this slice; state it.

Timebox: 60 minutes from now. If time runs short, deliver a smaller but complete candidate (hero, feed with
steps, calendar 7 days, dev panel with resolve) with tests and manifest, and list what was left out. A report
with no candidate does not count as done.
