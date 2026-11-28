# Control packet — 24/10/2026

## Confirmed by user
- This chat remains Control only. User sends prompts to the outside Implement/Review sessions; Control does not message/create them.
- Add statistics grouped by hour/day and date range only; schedule/portion editing is outside this round.
- Physical build adds load cell + HX711. Metric is grams dispensed into the bowl, not grams eaten by the cat.
- Budget target about 500,000 VND; prioritize core functions. Fabrication/labor inclusion is not confirmed. Do not silently assume free labor or ownership of parts.
- Highest priority: actionable shopping/mechanical brief for the acquaintance helping buy/fabricate/solder next week.
- Existing laptop-only private MQTT TLS/auth, Node-RED/MQTT CLI, TCP tunnel demo and authenticated same-Wi-Fi phone scope remain.
- Attached UI prompt requires Stage 1 only and user direction approval before full UI implementation.

## Roles and gates
1. Implement: discovery, prioritized purchasing brief, measurement/storage/Wokwi plan and three UI directions; return checkpoint A, no production changes.
2. Review: independently review checkpoint A, verify quantities/prices and technical feasibility; do not repair implementation.
3. Control + user: choose UI direction and approve concrete implementation scope.
4. Implement: subsequent scoped build; Review pinned to final files/hashes; E2E and physical/manual evidence separately.

## Evidence boundary / Control correction
Control previously dispatched an exploratory subagent before user clarified the role. It was interrupted on clarification. Files under prototypes/mypet-warm-tech-stage1/ are unapproved exploratory material, not accepted design or production output. No production flow or firmware was changed by Control in this continuation. Empty purchase/task directories were created; no completed BOM or DB is claimed.
Current flow audit: 67 nodes, no SQLite/MySQL/Postgres node, history is context-based. HX711 is not present in current firmware. These are source observations, not live runtime evidence.

## Role refinement — user confirmed after checkpoint A
Control owns external research, authoritative-source verification, current component quotes/availability and synthesis of decisions. Implement owns code/config/flow implementation and local technical evidence. Review independently challenges both implementation and the supporting evidence; it does not repeat broad shopping/design discovery. The human continues forwarding prompts between outside sessions.
Checkpoint A has been received, not independently accepted. Control writes follow-up research in separate files so the original checkpoint hashes remain reviewable.
