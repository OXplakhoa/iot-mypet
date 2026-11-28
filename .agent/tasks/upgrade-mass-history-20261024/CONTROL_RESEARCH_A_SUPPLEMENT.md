# Control research supplement — 24/10/2026

This is separate from the frozen Implement checkpoint. Research only; no installation/runtime/code changes. Findings are advisory inputs for independent Review, not pre-decided Review verdicts.

## Local integrity check actually performed
All seven checkpoint documents match IMPLEMENT_A.md hashes. Product/source hashes listed there also match, except SOURCE_OF_TRUTH.md which was intentionally updated by Control after checkpoint for the human-confirmed research/code role allocation.
IMPLEMENT_A.md: 3eaea21f63595a07d8da37954f589c1fa863eb543d18b08b8a8d65145e21be72.
CSV parse: shopping list 51 data rows, 17 columns, all rows width17; quote evidence 13 data rows,10 columns, all rows width10. The checkpoint report's count table is stale; no CSV structural failure observed.

## Primary sources checked

### SQLite
- https://www.sqlite.org/whentouse.html — supports local application/device storage; Control recommends evaluating SQLite for this single-laptop workload, not adding a separate DB-server container by default. This is an architectural recommendation, not a measured performance result.
- https://flows.nodered.org/node/node-red-node-sqlite — page currently lists2.0.1, supports prepared queries with msg.params. Native binary compatibility is platform dependent; installation may require rebuilding sqlite3. Do not promise plug-and-play or run a heavy native build during static Review. Later Implement must pin actual runtime Node/container/platform, install in an isolated reproducible environment, and verify restart persistence. Parameter binding is required for user filters rather than SQL interpolation.

### Dashboard
- https://flows.nodered.org/node/node-red-dashboard — legacy3.6.6 is deprecated; see original announcement27June2024. Read together with the prior Control note, not as proof of an exploitable current instance.
- https://dashboard.flowfuse.com/ — FlowFuse Dashboard is open-source Apache2.0 and installable in a user's own Node-RED environment; no automatic need to buy hosted FlowFuse or change laptop-only architecture.
- https://dashboard.flowfuse.com/user/migration — official migration guide surfaced via search; a guessed trailing-slash URL returned404. Some widgets/templates need manual changes, so migration is not an automatic node-name substitution. No migration approved.
Recommendation pending Review/user direction: isolate data/history contracts from UI choice; compare a bounded legacy patch vs migration before writing a large set of new Angular-specific templates. Do not automatically turn a deprecated-package finding into a compulsory migration this round.

### Current seller-page checks
- https://hshop.vn/mach-chuyen-doi-adc-24bit-loadcell-hx711 — product page says12,000VND and out of stock. Confirms Implement's correction versus category listing.
- https://chotroihn.vn/module-ad-24bit-hx711 — product price18,000VND, productPVX83274; page offers add-to-cart. This does not guarantee physical inventory; confirm before ordering.
- https://dientutuyetnga.com/products/dong-co-rc-servo-mg996 — main MG996R product price75,000VND. Related-product MG995R is70,000VND; do not confuse them. Exact selected variant/horn and current inventory still need seller confirmation. No manufacturer authenticity assumed.
No purchase or final invoice obtained. Prices/stock are page observations, not guarantees. Do not assume VAT rate.

## Targeted design questions to independently examine
- Stable before/after bowl readings do not establish absence of intermediate consumption. Single-load-cell heuristics cannot guarantee identifying all contact/eating; design needs physical access control, explicit supervised scope or an alternative measurement layout.
- Exact overload-stop clearance must follow chosen cell deflection and assembled geometry; a generic0.3–0.5mm gap is a proposal, not verified protection for every cell.
- A load cell alone may not identify the platform contacting a mechanical stop. Avoid inventing a distinct guaranteed overload_stop detector.
- Calibration targets are acceptance goals, not demonstrated accuracy. Averaging does not fix incorrect tare/calibration or systematic nonlinearity.
- Review should check whether firmware cycle completion and mass settling can coexist without re-opening the gate during a weighing window.

## Unchanged boundary
No production file edits, no services, no DB, no build, no provision/import/tunnel/Telegram or process termination in this research pass. Physical quotes/geometry/hardware tests remain open.
