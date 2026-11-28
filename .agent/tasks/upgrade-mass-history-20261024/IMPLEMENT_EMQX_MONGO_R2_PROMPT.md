# IMPLEMENT_EMQX_MONGO_R2 — fix Review findings on 934ab12c…

Read `REVIEW_EMQX_MONGO.md` and `_EVIDENCE.json` (Gemini 4 Hydrogen, PASS WITH INFO). The user keeps **MongoDB
Atlas** (D-33), so EMQX-F2 (local standalone Mongo) is out of scope; just document it in DESIGN.md.
Build in a new dir `work/emqx-mongo-20261123-r2/`; do not modify `work/emqx-mongo-20261123/` or `firmware/`.
Same hard constraints as `IMPLEMENT_EMQX_MONGO_PROMPT.md` (no network, no docker, no production, never read
`mosquitto/private/`, no secrets, no commit).

1. **EMQX-F1 (P1, firmware):** `firmware/pet_feeder_esp32/src/main.cpp:558-559` — after `mqttClient.poll()`
   may start feeding, `drainOutbox()` can block on a QoS 1 PUBACK while the servo is open. Produce a patch
   (against the current firmware, as `firmware/f1-feeding-loop.patch`, combinable with the EMQX patch) so the
   servo timing and gate close never wait on network I/O: e.g. skip or defer outbox draining while
   `controller.state()` is FEEDING, or make publishes non-blocking within the loop. Keep ACK order
   (accepted → completed/rejected). Extend the host-side firmware tests (the 43 assertions mentioned in the R1
   report) with cases: command arrives and drain is pending; broker slow/absent during feeding; gate closes on
   time; ACKs still sent afterwards in order.
2. **EMQX-F5:** `s3-correlate` / `nodes/history.js:245` — map the `emqx-feed-gate` block reasons to the owner's
   Vietnamese messages (e.g. "Chưa lưu được lệnh, chưa gửi" when the store write fails; "Mất kết nối với máy").
3. **EMQX-F6:** hopper card shows either the error line or the "not enough data" line, not both.
4. **EMQX-F7:** `mock_esp32_emqx.py` — honour command TTL when the time field is missing (reject as expired or
   treat per firmware rule; state which) and refuse feeding at ≤ 5 % like the firmware.
5. Keep everything else byte-identical to R1 unless required; rebuild manifest; report delta vs R1.

Reply: new flow sha256 (if the flow changed), patch file list, test totals, what is still unproven.
Timebox 60 minutes.
