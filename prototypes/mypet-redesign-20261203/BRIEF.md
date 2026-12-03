# PROTOTYPE brief (throwaway): MyPet dashboard redesign variants

Question: what should the MyPet dashboard look like under DESIGN.md "Mắt Mun"? The user approves by eye.

Read first: `/Users/khoado/Documents/ChatGPT/IoT_MyPet/DESIGN.md` (binding tokens, state map, components),
`/Users/khoado/Documents/ChatGPT/IoT_MyPet/PRODUCT.md` (voice and honesty rules),
`/Users/khoado/.claude/skills/impeccable/reference/craft-floor.md` (quality floor and bans), and
`prototypes/mypet-redesign-20261203/data.js` (the ONLY data source; do not invent other numbers).

## Contract for every variant file `variants/<KEY>.html`
- One self-contained HTML file: inline `<style>` and `<script>`, loads `../data.js` with a relative path, Google Font
  Be Vietnam Pro 400/500/600/700 (`&subset=vietnamese` not needed; use css2 with `display=swap`). No frameworks, no
  CDN JS, no images: all illustration is inline SVG. Must open from `file://`.
- Plain HTML/CSS/vanilla JS that could later be ported into a Node-RED `ui_template` (AngularJS). Render with a
  `render(d)` function from `window.MYPET`; call it on load and on `window.addEventListener('mypet:update', ...)`.
- Implement every state in data.js (online, feeding, done, unknown, low, stale, offline, fault, empty) per the DESIGN.md
  state map: eyes, feed button + reason sentence, progress steps, gate angle (accepted = open 90°, otherwise closed),
  greyed offline numbers, unknown chip, low banner, fault banner, empty chart/history, toast (bottom-right, static is
  fine; no auto-hide needed in the prototype).
- Copy is Vietnamese in the owner's voice exactly as in data.js / DESIGN.md: "cho ăn" (never "xả"), "Mới"/"Cũ",
  "Chưa cân", "Chưa rõ kết quả", "Mất kết nối". Level shown as integer percent. Grams: "Chưa cân".
- Mechanism illustration (required in every variant, sized by the variant's layout): upside-down bottle hopper with amber
  kibble filled to `level.pct`, ultrasonic sensor at the top looking down, servo + gate at the bottle mouth (rotates with
  state, 500 ms `cubic-bezier(.65,0,.35,1)`), bowl below (small kibble pile only in `done`). Clean ink line art.
- Header: ink `--ink-900` band with "MyPet" wordmark, Mun's eyes as the connection light (open amber / half-lid /
  closed line per DESIGN.md §3, one blink when data updates), status text, and "Bữa tới 18:00".
- Developer panel: collapsed `<details>` at the bottom with dev fields from data.js.
- Motion only as DESIGN.md §2 Motion allows; honour `prefers-reduced-motion`.
- Responsive: designed for 1440×900; must not overflow horizontally at 390 px wide.
- Leave a 64 px empty strip at the bottom of the page (the switcher bar floats there).
- First line of the file: `<!-- PROTOTYPE, throwaway: variant <KEY> — <one-line layout idea> -->`.

Do not touch any file outside your own variant file. No network calls besides the Google Font stylesheet.
When done, open nothing; reply with the file path and a 3-line description of the layout idea.
