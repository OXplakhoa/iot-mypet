# MyPet — Stage 1 visual direction

**Question:** which visual hierarchy should carry the next MyPet dashboard before any production UI work begins?

This is a throwaway, standalone visual prototype. It is intentionally not mounted in the running Node-RED Angular Dashboard 3.6.6 `/ui` route. The file does not connect to a broker, database, firmware, Node-RED runtime, Telegram account, or hardware. Every device state, command, date, and gram value in the preview is simulated. The visible grams represent mass the machine would place in the bowl; they are **not cat intake** and are not an implemented HX711 measurement.

Open with `?variant=A`, `?variant=B`, or `?variant=C`. The default is `C`. Use the fixed bottom switcher, the left/right arrow keys outside form fields, or the URL. The switcher is deliberately styled as prototype chrome so it cannot be mistaken for the product.

## Three structures

**A — Calm Pet Care.** A warm, quiet care journal. The main column is a vertical daily timeline with scheduled and completed events. A narrow aside keeps bowl mass, food level, and the next meal secondary. This is best when reassurance and routine matter more than technical control.

**B — Precision Smart Home.** A compact device console with a technical rail, a dominant command block, a `pending → accepted → completed` pipeline, and a dense telemetry/history table. This is best when the user wants exact device state and request correlation first.

**C — Warm Tech Hybrid.** A daily household ledger. It leads with simulated grams delivered to the bowl today, then the next scheduled meal, then a full-width active-command state. Supporting charts and history remain compact. This keeps the emotional subject of pet care present while making the device contract unmistakable.

The recommendation is **C**, because it answers the three questions a caregiver is likely to ask in order: what happened today, what happens next, and is a command running now? A is calmer but hides the command lifecycle. B exposes the machine clearly but makes the household relationship secondary. C does not freeze the direction; A or B, or a mix, may still win after visual review.

## Compact design system

| Variant | Colour system | Type | Layout concept | Main principle |
| --- | --- | --- | --- | --- |
| A | Paper `#ECEFE5`, sage `#2F7158`, warm seed `#D9B154`, ink `#25342A`; dark uses forest `#142019` and pale sage `#89C9A7` | Iowan/Palatino display; Avenir UI | `header / [vertical care timeline | bowl + device aside] / rhythm chart` | Let time carry the page; make equipment quiet. |
| B | Cool field `#E9EEF0`, signal blue `#1673AA`, deep ink `#13232D`; dark uses `#0C151A` and `#6BBCFF` | DIN-style condensed data; Menlo metadata | `technical rail / device summary / [command | ACK pipeline] / [chart | table]` | Expose state transitions and freshness without decoration. |
| C | Oat `#EFE9D8`, pine `#275E50`, safety orange `#CC633B`, brass `#D7B442`; dark uses `#171D18` and `#8BC4AA` | Iowan/Palatino display paired with dense DIN/Menlo numerals | `ledger headline + next meal / active command band / [rhythm chart | care log]` | Keep warmth in the subject and precision in the machine facts. |

Shared rules: no external fonts or images, no gradients, no broad pill treatment, restrained borders, visible `:focus-visible` outlines, 44px primary targets, a 390px single-column layout, and reduced-motion support from both the system preference and a preview control. Motion is limited to state feedback and short 150–180ms transitions.

```text
A                                  B                                      C
┌ greeting ───────── device ┐      ┌ rail │ device summary band ──────┐     ┌ brand ───────────── date ┐
│ care timeline    │ bowl   │      │      │ command │ ACK pipeline  │     │ today grams │ next meal │
│ events           │ levels │      │      │ telemetry + live values │     │ active command band       │
└ rhythm chart ─────────────┘      │ chart                  │ history │     │ rhythm chart │ care log    │
                                    └────────────────────────────────┘     └────────────────────────────┘
```

## State contract used by all variants

- **Feed:** a button moves the demonstration through `pending → accepted → completed` on timers. The UI never announces food success at `pending` or `accepted`; the completion message says the simulated bowl mass increased and still does not claim the cat ate.
- **Device:** online, offline, and scale-sensor error modes exist. Offline/error disables feeding. If connectivity is removed during an open request, the command becomes **outcome unknown**, with no automatic retry and no success claim.
- **Statistics:** the user chooses explicit start and end dates, then chooses hourly or daily aggregation. Invalid ranges are explained in place. Results come from a fixed sample dataset.
- **History:** a preview control switches all three history surfaces to an empty state. A second control restores the sample records.
- **Data meaning:** HC-SR04 level remains a percentage estimate. HX711 bowl mass is kept separate and labelled simulated throughout.
- **Theme and motion:** light/dark tokens and reduced-motion modes are available in the prototype bar. Variant state lives in memory; only the selected variant is written to the URL.

## Review of the current UI, expressed as design changes

The review is based on the current desktop and 390×844 evidence in `work/dashboard-ui-20261024/evidence/UI/`. It is a visual/source-boundary review, not a runtime rerun.

| Before | After | Why |
| --- | --- | --- |
| The disconnected first view is mostly equal-weight white panels around “waiting for data” copy. | A, B, and C each give one job visual priority: care time, device workflow, or today/next/active-command context. | The user should understand the product’s purpose before scanning for the error state. |
| Bowl and hopper measurements can read as one family of “how much food” values. | Percentage HC-SR04 level and simulated HX711 bowl mass have separate labels, units, and explanations. | Height-based percentage is not scale mass, and neither value proves intake. |
| Feed feedback is summarized as the latest response beneath the controls. | The command phase is explicit: pending, accepted, completed, or outcome unknown. | Prevents an accepted request from looking like a completed food event. |
| Schedule, device status, charts, and controls compete in adjacent card stacks. | Each variant uses a different structural grammar instead of a recolored card grid. | Radically different prototypes must disagree about hierarchy, not only colour. |
| A narrow-screen screenshot shows long copy and horizontal content pressure. | At 390px, panels become single-column, tables scroll inside their own region, controls wrap, and no page-level horizontal layout is required. | The layout must stay usable on the already accepted phone browser scope. |
| Small status pills rely heavily on colour to communicate readiness. | Status is carried by dot, text, detail, disabled actions, and a reason near the action. | Readiness needs to survive greyscale and assistive output. |
| Empty charts and history absorb large blocks without saying what can be tried. | Empty states explain the filter or invite a simulated feed; history can be toggled empty independently. | Empty states should help the user continue, not just fill space. |

## Boundary and handoff

Existing capabilities represented in the prototype are ESP32, HC-SR04, servo, MQTT over TLS, ACK lifecycle, Node-RED, a dashboard, and Telegram. HX711 plus a load cell for machine-to-bowl grams, hourly/daily statistics over a user-selected date range, and the first hardware core around the stated **500,000 VND budget** are user goals, not implemented evidence. The hardware list and DB/Wokwi audits are owned elsewhere and are outside this write set.

Files in this directory are throwaway visual evidence. This preview is not production ready, has no endpoint or persistence contract, and should not be promoted into the Node-RED dashboard before the user approves a visual direction and a later implementation slice reworks it properly.

## Run

From `/Users/khoado/Documents/ChatGPT/IoT_MyPet`:

```sh
python3 -m http.server 4173 --directory prototypes/mypet-warm-tech-stage1
```

Open `http://localhost:4173/?variant=C`.
