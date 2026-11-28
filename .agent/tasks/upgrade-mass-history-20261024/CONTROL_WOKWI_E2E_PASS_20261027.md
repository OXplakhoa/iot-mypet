# Wokwi testbed E2E — PASS (Control)

Date: 27/10/2026, 10:04–10:06 +07. Role: Control. Primary evidence run:
`work/wokwi-e2e-20261026/evidence/wokwi-cycle-20261027-1005-align-final.json`
(`7d145a41…`, **PASS, 30 checks, 0 failures**) against the final harness pins.
A second full run at 09:57 (`wokwi-cycle-20261027-0959-align-pass2.json`,
`8a2a4ed5…`) also passed 30/30 with the same source flow.

## Result

- One command through the genuine `fn-build-cmd` → testbed cmd topic:
  `mvq3s53abdhc8v`, accepted in 601 ms, **completed** in 2 833 ms.
- Events: `feed_completed`, `levelPct` 49.2 → 49.1; state returned to IDLE.
- Testbed SQLite: **1 command, 1 cycle**, both `completed`, `late_ack=0`.
- History UI after the cycle: batch 2 `daily rows=1`, `range rows=1`,
  `hourly rows=1`, `unknown rows=0`, mode=default complete.
- Stage Node-RED: 119 nodes (118 + `stage-clock-align`), source flow
  `6f9581f2…` (132 nodes), stage flow `5a08e883…`. Loopback only; temp
  userDir/DB/CA removed, port closed.
- Firmware: reviewed `main.cpp`/`wokwi_v2 sketch.ino` `b4c00740…` unchanged;
  private Wokwi build `e6d3a9c3…` (testbed host/topic, `delay(10)` yield,
  `CLOCK_DIAG`), source hashes before/after identical.
- Broker: local TLS 8883 through a Serveo TCP tunnel
  (`serveousercontent.com:1639`, closed after the run). Observer saw two
  retained messages and did not use them for the trigger.

## Clock caveat (read before quoting this PASS)

The Wokwi ESP32 RTC starts at simulation start and advances at simulation speed
(slower than wall time). `CLOCK_DIAG` showed offsets that grew with uptime, and
both unaligned attempts were rejected `expired` (age −9 018 ms and
−35 755 ms). That is correct firmware behaviour against a clock that does not
track wall time; the firmware guard, TTL and skew constant were not changed.

The accepted runs use the stage-only node `stage-clock-align`, which re-bases
`issuedAt` onto the device boot epoch derived from the live status heartbeat
(`lastStatus.at − uptimeS`). Final run: boot 03:05:25.392Z, `issuedAt`
03:05:25.894Z, estimated age **−502 ms**; `CLOCK_DIAG` reported
`ageMs=-3894` and the firmware accepted. The 09:57 run reported
`ageMs=+3651`, showing the simulated clock rate varies between runs while
remaining inside the firmware window after alignment.

The two unaligned runs stay in the evidence set as the negative proof that the
freshness gate is active end to end:

- `control-wokwi-20261027-55013-diag.log` — age −9 018 ms → `expired`.
- `control-wokwi-20261027-55013-settle45.log` — age −35 755 ms → `expired`.

See `CONTROL_WOKWI_CLOCK_DIAG_20261027.md` for the full measurement.

## Harness delta (stage only, not production)

| File | SHA-256 | Change |
|---|---|---|
| `work/wokwi-e2e-20261026/build-stage-flow.mjs` | `40dc01c8…` | optional `clockAlign` inserts `stage-clock-align` between `fn-build-cmd` and `out-cmd` |
| `work/wokwi-e2e-20261026/run-stage-e2e.mjs` | `95c0270f…` | `--clock-align`; records `clock_align`; accepts `history UI result` log labels; unwraps Node-RED 5.0.8 context payloads |
| `work/wokwi-e2e-20261026/README.md` | `f04b1759…` | documents the option and the RTC limitation |

No production flow, firmware, broker config (besides the testbed ACL comment
below), SQL, writer, feed or schedule code was touched.

## Broker ACL

The two testbed-only read grants for `testcmd` (testbed telemetry/event) are
now permanent in the testbed section instead of a “temporary Wokwi” block; they
were already loaded by the running broker. File hash
`52218223e192237cdd4f5a1cba08d196432c0cdaac8d9ffe52541fae61301af0`.
Production topics are still absent from this role.

## Cleanup

All four private Wokwi build trees (which embed the testbed password) were
deleted; readiness markers removed; the tunnel and Wokwi CLI stopped; the stage
temp directory removed automatically; production `iot-nodered` remains stopped
and port 1880 closed; `mypet-mqtt` is up and healthy.

## Limits

This proves the firmware lifecycle, TLS broker path, Node-RED command/ACK and
the SQLite/UI history path in the Wokwi testbed. It does **not** prove real
hardware, real NTP, grams dispensed (no HX711 in this cycle), servo torque on a
real door, the production dashboard button, phone/LAN access, or manual
acceptance. No `MANUAL_PASS`.
