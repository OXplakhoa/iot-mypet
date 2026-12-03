# REVIEW_FW_PORT_R2 — independent review of the fixed firmware port

Same role, constraints and priorities as `REVIEW_FW_PORT_PROMPT.md` (read it). Write only
`REVIEW_FW_PORT_R2.md` (Vietnamese, short) and `REVIEW_FW_PORT_R2_EVIDENCE.json` in this folder.

**Candidate:** `work/fw-port-20261202-r2/` (manifest `FW_PORT_MANIFEST.sha256`, 19 files), built from r1
`work/fw-port-20261202/` by `IMPLEMENT_FW_PORT_FIX1.md`. The previous review `REVIEW_FW_PORT.md` came from a
routed model whose identity is NOT verified — treat its findings as leads only, re-check everything yourself.

Focus, in order:
1. Gate safety end to end: every path from open back to closed, including I2C NACK, chip reset, Wi-Fi/MQTT loss,
   FAULT, TTL/timeout, reboot mid-feed. The `needClose` retry: can it starve the loop (Wire timeout per attempt)
   or block MQTT keepalive long enough to drop the connection? Is FAULT entered/left correctly?
2. ACK semantics after the `servoWrite` → `bool` change: accepted precedes rejected; never `completed` without a
   closed ACKed write; no double ACK; `servo_write_failed` reason format compatible with what Node-RED parses
   (check the ack handling in `work/emqx-mongo-20261123-r2/flows-emqx-mongo.json`).
3. Re-hold every 5 s: no pulse glitch to another angle, no release, no interference with FEEDING.
4. Diff r2 vs r1 is limited to the FIX1 items. Tests: rerun, and judge whether the new tests fail when the fix
   is removed (try it in your scratch copy).
5. Build with placeholders in scratch (cached libs, drop ESP32Servo); secrets hygiene.

Verdict: PASS / PASS WITH INFO / FAIL, findings ID + P1/P2/P3 + file:line, and whether this exact manifest may be
flashed for (a) a supervised bench test with the user watching and (b) the 05/12 demo. Timebox 40 minutes.
