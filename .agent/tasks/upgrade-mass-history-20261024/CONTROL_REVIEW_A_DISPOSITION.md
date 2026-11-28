# Control disposition of Review A — 24/10/2026

Review report verified SHA256: 299da982adc16185fc2c0230cabad1284b1ab2ee92648622010b772a230be401.
Read report and relevant original CSV/brief. No product execution or independent rerun. Review A is discovery/design review, not software/runtime acceptance.

## Accepted next scope
S0: amend the discovery documents and trace each F-01…F-25. Preserve the original seven checkpoint files and IMPLEMENT_A for evidence; write a revised candidate in a new subdirectory. No code/services yet. UI direction and physical measurement arrangement remain human decisions. Paper corrections can proceed with alternatives marked open; they do not require pretending physical questions are answered.

## Research corrections / details for Implement and delta Review
1. Review F-11 is partly supported: do not assume a generic10% VAT rate. However Hshop's actual load-cell product page explicitly says SKU ending V is a company item with tax included, alongside HS0211V. Therefore the seller assertion may be retained as a quoted page observation with source/date, not discarded as an unsupported inference. Invoice specifics still unconfirmed. Source checked24Oct: https://hshop.vn/cam-bien-loadcell-5kg . Same policy sentence was observed on the HX711 page but that SKU does not end V. Never transfer one item's tax treatment to all items.
2. Hshop5kg page reports size80x12.7x12.7mm, excitation5–10V, sensitivity1.0±0.1mV/V; does not supply a definitive model-specific thread/deflection drawing in the inspected text. Do not invent overload clearance or borrow a different cell's datasheet. Blanket3.3V supply cannot be declared within this seller specification; separate ADC logic rail from cell excitation in later circuit design or choose a fully specified matched assembly. Physical compatibility remains open.
3. node-red-node-sqlite2.0.1 documents prepared queries (msg.params), and Batch uses db.exec with multiple statements and no returned rows. Batch support does not prove atomicity, rollback-on-error, safe binding in arbitrary batch SQL or concurrency isolation. Future integration must verify transaction semantics and failure paths; pure temporary SQLite tests alone do not prove Node-RED module integration. Source: https://flows.nodered.org/node/node-red-node-sqlite . UPSERT semantics: https://www.sqlite.org/lang_upsert.html .
4. Final corrected SQL needs explicit policy for event time vs receipt fallback (including missing/unsynced device clock), not a blind column rename. Display fallback/provenance rather than silently assigning a late ACK's receipt time as physical dispense time.
5. Lifecycle choices such as delaying completed until mass settling require terminal response even on mass failure and bounded busy release; no unbounded feed lock and no network blocking servo closure. Measure state separately from actuator physical closure.
6. Review's example raw threshold plus no recovery cannot guarantee a mechanical stop was contacted. Use suspicion/unknown, not a fabricated positive stop detector.
7. UI direction must gate UI work; RFQ/geometry must gate orders/fabrication. Do not unnecessarily block later isolated history software tests on buying hardware or receiving all mechanical measurements.
8. Additional purchasing cross-check: current list includes load-cell screws twice(E-16 and F-04), reuse hopper priced0 without confirmed ownership, spare HC-SR04 outside the six-item subtotal, and an SS34/bleeder composite without an explicit circuit. Verify these beyond merely editing the named F-09 branches. Fuse rating/type must be proposed pending wire/load/inrush coordination, not asserted as a universally validated2A safety requirement. Do not copy a DC-motor flyback-diode pattern across a complete servo.
9. NVS persistence depends on flash/erase/partition procedure; do not state every normal firmware upload erases calibration. Back up calibration, verify version/compatibility at boot, invalidate when needed.

## Human choices still open
UI direction A/B/C (C recommended), hero priority, light/dark scope, date-range interaction, existing-vs-migrated Dashboard tradeoff. Weighing arrangement: supervised no-contact demo versus measured inaccessible staging cup/other access-controlled design; these have different mechanical cost and validation needs. No choice has been made on the human's behalf.

## External confirmation unavailable by browsing alone
Exact shop inventory, selected servo authenticity/horn, actual invoice/tax/ship, paid labor and measured geometry need seller/acquaintance responses. No one has been contacted and nothing purchased. No process stopped.
