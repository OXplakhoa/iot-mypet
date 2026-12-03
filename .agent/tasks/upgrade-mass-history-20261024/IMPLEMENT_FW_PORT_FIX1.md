# IMPLEMENT_FW_PORT_FIX1 — close the Review findings on work/fw-port-20261202

Read `REVIEW_FW_PORT.md` and `REVIEW_FW_PORT_EVIDENCE.json` (Kimi K3, PASS WITH INFO, flash only supervised).
Same constraints as `IMPLEMENT_FW_PORT_PROMPT.md` (no flash, no serial, no network, never read
`mosquitto/private/`, no secrets, no commit). Build in a NEW dir `work/fw-port-20261202-r2/` (copy of the r1
candidate); do not modify `work/fw-port-20261202/`, `firmware/` or other dirs.

1. **P2-01 (gate safety):** a close write that fails on I2C must be retried every loop iteration (`needClose`
   flag, cleared only on ACK) and must put the device in FAULT while the gate state is unknown. No path may leave
   the gate open without retrying.
2. **P2-02:** propagate open/close write failure from `hookServoWrite` to the controller so the cycle ends as
   `rejected`/fault with a reason (e.g. `servo_write_failed`), never `completed`. Keep ACK order rules.
3. **P2-03:** re-hold the closed angle periodically while IDLE (e.g. every 5 s) so a chip reset is corrected.
4. **P2-04:** extend the Wire stub to NACK a single transfer (next-N or by register) and add tests: NACK on open →
   no completed ACK; NACK on close → retried until ACK, FAULT meanwhile, closed afterwards; chip reset → re-held.
5. **P3-01/P3-02:** drive closed without a prior full-off on recovery; fix report numbers.
Rebuild, rerun all tests, new manifest `FW_PORT_MANIFEST.sha256`, short `IMPLEMENT_REPORT.md` with delta vs r1.
Timebox 45 minutes. Reply: delta, test totals, build sizes, unproven items.
