---
name: MyPet
direction: "Mắt Mun" (Mun's eyes)
status: approved 03/12/2026 — layout A2 "Sân khấu máy" (see §7); §7 overrides earlier sections where they differ
mode: operate
seed: seed:30fef230c2eed036
---

# MyPet design system: "Mắt Mun"

The black cat Mun is the system. Her fur gives the ink shell, her amber eyes are the one live colour, and the
eyes in the header are the connection light. Everything else is a calm, warm, readable dashboard.

Platform: Node-RED Dashboard 3.6.6 `ui_template` (AngularJS 1.8). Plain HTML, CSS custom properties, inline SVG,
vanilla JS. No frameworks, no build step. Laptop-first (1280–1536 px), must work at 390 px.

## 1. Principles (from PRODUCT.md)

1. **One truth per fact.** A value appears in one place, or every place reads the same source. Never two levels.
2. **The owner's question leads.** "Mun ăn chưa? Bữa tới khi nào? Còn bao nhiêu hạt?" before anything technical.
3. **Amber means live.** Amber only marks live data and food. It is never decoration, never a button fill.
4. **State is shown, not decorated.** Every IoT state has a defined look (section 4). Motion only reflects a real
   change.
5. **Blocked says why.** A disabled action always carries one plain sentence.

## 2. Tokens

### Colour

| Token | Light | Use |
|---|---|---|
| `--ink-900` | `#17140F` | Header shell (Mun's fur), primary button fill, headline text on paper |
| `--ink-800` | `#221E18` | Shell hover, dev panel ground |
| `--ink-600` | `#4A4338` | Secondary text on paper |
| `--ink-400` | `#8C8577` | Muted text, offline state, disabled icon |
| `--paper` | `#F6F1E7` | Page ground |
| `--card` | `#FFFDF8` | Card surface |
| `--line` | `#E6DED0` | Hairlines, card borders, chart grid |
| `--line-strong` | `#D3C8B5` | Input borders, dividers that must read |
| `--amber-600` | `#C9831C` | Amber text on paper (AA), low-food text |
| `--amber-500` | `#E8A23A` | Eyes, kibble, level fill, live dot, chart line |
| `--amber-300` | `#F4C77E` | Kibble highlight, chart area top |
| `--amber-100` | `#FBEBCF` | Low-food banner ground, chart area bottom |
| `--ok-600` | `#2F7D5B` | Completed, "Mới" freshness |
| `--ok-100` | `#DCEFE4` | Completed chip ground |
| `--unknown-600` | `#55598F` | "Chưa rõ kết quả" (never red: not a failure) |
| `--unknown-100` | `#E4E5F3` | Unknown chip ground |
| `--danger-600` | `#B8402F` | Fault, missed meal, failed command |
| `--danger-100` | `#F7E1DC` | Fault banner ground |

Dark mode is out of scope before the demo (projector and laptop both read the light paper ground better). The
header is already ink, which gives the page its weight.

Contrast: body text `--ink-900` on `--paper` ≥ 15:1; `--ink-600` on `--card` ≥ 8:1; `--amber-600` on `--card`
≥ 3.2:1, so amber text is used only at ≥ 17 px semibold or with an icon; on ink, `--amber-500` ≥ 8:1.

### Typography

Font: **Be Vietnam Pro** 400/500/600/700 (designed for Vietnamese, best diacritics). Mono: `ui-monospace, "SF Mono",
Menlo, monospace` in the dev panel only. All numbers use `font-variant-numeric: tabular-nums`.

| Token | Size / line-height / weight | Use |
|---|---|---|
| `--t-display` | 56 / 60 / 700, tracking -0.02em | The one headline number per view (level %, countdown) |
| `--t-h1` | 32 / 38 / 700, -0.015em | Answer sentence ("Mun đã ăn bữa sáng") |
| `--t-h2` | 20 / 28 / 600 | Card titles |
| `--t-body` | 15 / 24 / 400 | Body |
| `--t-label` | 13 / 18 / 500 | Labels, chip text, axis labels |
| `--t-micro` | 12 / 16 / 500, +0.02em | Timestamps, legends |

Numbers are shown at honest precision: level as an integer percent ("89%"), never "89.1%".

### Spacing, radius, shadow

- Spacing scale (4 px base): `4 8 12 16 20 24 32 40 56`. Card padding 24 (16 on mobile). Gap between cards 16.
- Radius: `--r-sm 6` (inputs, chips), `--r-md 12` (cards), `--r-lg 20` (hero card), `--r-pill 999`.
- Shadow: `--shadow-card: 0 1px 0 var(--line), 0 12px 32px -20px rgba(23,20,15,.28)`. No other shadows. Toasts
  use `--shadow-pop: 0 16px 40px -12px rgba(23,20,15,.45)`.

### Motion

| Token | Value | Use |
|---|---|---|
| `--d-fast` | 120 ms | Press feedback |
| `--d-base` | 220 ms | Colour/state changes, view switch |
| `--d-slow` | 500 ms | Gate rotation, number roll |
| `--d-draw` | 800 ms | Chart draw-in (first render only) |
| `--ease-out` | `cubic-bezier(.2,.8,.2,1)` | Entrances, numbers |
| `--ease-io` | `cubic-bezier(.65,0,.35,1)` | Gate open/close |

Only `transform` and `opacity` animate (plus colour). `prefers-reduced-motion: reduce` removes blink, ping,
draw-in and number roll; state colours still change instantly.

## 3. Signature move: Mun's eyes

Two almond eyes on the ink header, left of the status text. They are the connection light, nothing else.

| State | Eyes | Header text |
|---|---|---|
| Online, data fresh (≤ 15 s) | Open, `--amber-500`, slit pupil | "Đã kết nối · cập nhật 2 giây trước" |
| Telemetry arrives | One blink (lids close 80 ms, open 140 ms), at most once per 4 s | unchanged |
| Online, data stale | Half-lidded, `--ink-400` iris | "Dữ liệu cũ · 1 phút trước" |
| Offline (LWT) | Closed, a curved line in `--ink-400` | "Mất kết nối" |

The eyes never animate on their own (no idle loops). `aria-label` carries the header text.

## 4. IoT state map

| State | Where it shows | Look |
|---|---|---|
| Ready | Feed button | Ink fill, paper text, enabled |
| Sending → accepted → completed | Feed button + progress line + mechanism | Three-step progress (Gửi lệnh · Máy đã nhận · Đã cho ăn); gate in illustration opens on accepted, closes on completed |
| Unknown (timeout) | Progress line + history | `--unknown-600` chip "Chưa rõ kết quả"; static; button blocked with sentence |
| Offline | Eyes, button, numbers | Eyes closed; numbers keep last value in `--ink-400` with "lúc 14:32"; button blocked "Máy đang mất kết nối" |
| Stale | Eyes, level | Half-lid; level chip "Cũ" |
| Low food (≤ 20 %) | Level card | `--amber-100` banner "Sắp hết hạt" ; ≤ 5 % blocks feeding |
| Fault | Banner under header | `--danger-100` banner "Máy chưa đo được mức hạt. Kiểm tra cảm biến." |
| Not weighed | Grams everywhere | "Chưa cân" in `--ink-400`, never a number |

## 5. Core components

**Header (shell).** Full-width `--ink-900`, 64 px. Left: wordmark "MyPet" + Mun's eyes + status text. Right:
next meal "Bữa tới 18:00". Replaces the default blue Node-RED toolbar (hide it via CSS in the theme template).

**Device / mechanism card ("Máy cho ăn").** Inline SVG cutaway, ink line art 1.5 px:
upside-down bottle (hopper) with amber kibble filled to the real level, the ultrasonic sensor at the bottle's top
(base) looking down, the servo and its gate at the bottle mouth, the bowl underneath. Gate rotates 0°→90° only
from ACK state. Labels are short owner words ("Cảm biến", "Cổng", "Chén"), with the live value next to each.
Never show falling kibble before `completed`; after `completed`, a short pile appears in the bowl.

**Status badge / chip.** 24 px tall, `--r-pill`, `--t-label`, dot + word. Variants: Mới (ok), Cũ (ink-400),
Chưa rõ (unknown), Lỗi (danger), Chưa cân (ink-400 outline).

**Stat tile.** Label (`--t-label`, `--ink-600`) above value (`--t-display` or 32 px), unit in `--t-h2` weight 500,
a freshness chip, and an optional 7-day sparkline. One stat tile per fact.

**Primary action.** "Cho Mun ăn ngay", 48 px, ink fill, `--r-md`, full width of its column. Press: scale .97 over
`--d-fast`. Disabled: `--line` fill, `--ink-400` text, and the reason sentence directly below (never a tooltip).

**Meal calendar.** Rows = days, columns = time of day; a dot per meal: filled amber = done, ring = schedule not yet
due, `--danger-600` ring = missed, `--unknown-600` dot = unknown. Legend: at most 4 items in one line. No paragraph
footnotes; caveats go into a single "?" popover.

**Level chart.** 7-day line in `--amber-500` over an `--amber-300`→`--amber-100` area, hairline grid, 3 y-ticks
(0, 50, 100 %). Draw-in once. Empty state: "Cần thêm vài ngày dữ liệu để vẽ biểu đồ." with a dashed placeholder
line, not a flat line.

**Alert / toast.** Bottom-right stack, `--card` ground, a round state icon in the state colour (no one-sided
colour bar), title + one sentence,
`--shadow-pop`. Enter 300 ms `--ease-out` from y+8 px. Success auto-hides after 4 s; low food, fault and unknown stay
until dismissed. Same kind at most once per 60 s.

**Empty / loading / offline.** Loading = skeleton blocks in `--line` with a 1.5 s opacity pulse until the first
retained message. Offline = last values greyed + time stamp, never blanked. Empty history = one sentence, no
illustration.

**Developer panel.** Collapsed `<details>` at the bottom, `--ink-800` ground, mono 12.5 px, amber keys. Holds state,
seq, uptime, guard text, unresolved requests and the "Tôi đã kiểm tra thiết bị" resolve control.

## 6. Prioritised changes

1. Single source for food level (fix hero 100 % vs card 89.1 %), integer percent.
2. Ink header with Mun's eyes; hide the default Node-RED toolbar; restyle toasts.
3. Mechanism cutaway (bottle, sensor, servo gate, bowl) driven by real level and ACK state.
4. Answer-first hierarchy: answer sentence + next meal + feed button above the fold at 1440×900.
5. State map applied everywhere (offline greys, unknown chip, reasons under the button).
6. Calendar legend ≤ 4 items, caveats into a popover; chart empty state.
7. Motion pass: number roll, gate rotation, chart draw-in, toast enter, reduced-motion.

## 7. Approved layout: A2 "Sân khấu máy" + owner requests (03/12/2026, evening)

Prototype of record: `prototypes/mypet-redesign-20261203/variants/A2.html` (layout, header, motion tokens).
The user's requests on top of A2 override §5 where they differ:

1. **Machine is a simulation, not a parts diagram.** Keep the upside-down bottle, gate at the mouth, bowl, and kibble at
   the real level, drawn as a calm product illustration. Remove part labels and leader lines ("Cảm biến", "Cổng",
   "Chén", servo box callouts). The only text on the stage is the level number on the kibble surface and its
   freshness chip. Gate motion and the bowl pile still follow ACK state exactly (§4).
2. **Meal history is a clear table first.** "Lịch sử bữa ăn": one row per meal, columns Ngày · Giờ · Loại
   (Theo lịch / Cho thêm) · Kết quả (chip: Đã cho ăn / Lỡ bữa / Chưa rõ / Sắp tới) · Ghi chú. Day groups with a sticky
   day header, 7 / 30 day switch, newest first, zebra-free hairline rows, tabular numerals. A compact 7-day summary
   strip (dots per day) may sit above it, never instead of it.
3. **Charts are readable and inspectable.** Level chart (7 days) and meals-per-day bars: labelled axes, 3 y-ticks,
   hover/focus crosshair with a tooltip (time, value, Mới/Cũ, source), keyboard focusable points, touch = tap.
   Tooltip enters 120 ms opacity + 4 px, never animates on data refresh. Empty state per §5.
4. **Owner features (only from data the system already has; never invent numbers):**
   - Dự báo hết hạt: "Đủ cho Mun khoảng N ngày" from the level trend when there are enough samples, else one sentence
     why not.
   - Tuần này: counts of on-schedule, extra, missed and unknown meals.
   - Lịch cho ăn: today's schedule (07:00, 18:00) with done / next / countdown.
   - Hoạt động gần đây: timeline of events (cho ăn, mất/có kết nối, sắp hết hạt, đã đổ thêm hạt, lỗi cảm biến).
   - Sức khỏe máy (owner words): connection, last seen, Wi-Fi signal bars if the device reports RSSI.
5. **Developer route.** The collapsed dev `<details>` moves to its own dashboard tab "Kỹ thuật" (separate route),
   linked from a small header link. It shows every parameter the current hardware and stack can actually report:
   device (state, seq, uptime, firmware, RSSI, free heap, chip temperature when the firmware sends it, raw last
   telemetry/status/ack payloads, level raw cm if present), MQTT (broker connected, client id, topics, message rate,
   last message age per topic), Node-RED (version, process uptime, memory), database (store ready, journal size, last
   write, last error), dashboard sockets (connected clients), command log (requestId, stages, timings) and the
   unresolved-request resolve control. A value the system does not report shows "Chưa có dữ liệu" with the reason, never
   a placeholder number. Mono, dense, still on the same tokens (ink-800 ground allowed for panels).
6. **Motion polish (impeccable animate + emil-design-eng):** press scale .97/120 ms; number roll on real level
   changes only; gate 500 ms ease-io; tooltip 120 ms; section reveal none (no scroll-triggered entrances on an
   operate surface); toast enter 300 ms from y+8; view switch 7/30 crossfade 200 ms. Interruptible (CSS transitions,
   not keyframes, for state). `prefers-reduced-motion` honoured.
