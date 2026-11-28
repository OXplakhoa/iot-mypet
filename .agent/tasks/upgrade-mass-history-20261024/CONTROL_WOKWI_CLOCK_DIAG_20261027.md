# Wokwi clock diagnosis — 27/10/2026

Purpose: explain why the reviewed firmware rejected the testbed feed command
with `expired` immediately after a real Wi-Fi/MQTT/NTP-successful boot.

## Evidence runs (both use the reviewed firmware `b4c00740…`, testbed topics,
real TLS broker through a Serveo TCP tunnel)

| Run | Evidence | CLOCK_DIAG |
|---|---|---|
| 0946 diag | `work/wokwi-e2e-20261026/evidence/control-wokwi-20261027-55013-diag.log` | `timeSynced=1 nowEpochMs=1793069157000 issuedAt=1793069166018 ageMs=-9018 millis=8381` |
| 0950 settle45 | `work/wokwi-e2e-20261026/evidence/control-wokwi-20261027-55013-settle45.log` | `timeSynced=1 nowEpochMs=1793069322000 issuedAt=1793069357755 ageMs=-35755 millis=33516` |

Both runs ended with `CMD expired` and ACK `status=rejected reason=expired`;
no feed cycle started and no history row was written.

## Finding

- The emulated clock starts at the simulation start time and advances at the
  simulation rate, not wall-clock rate. Measured offsets: −9.0 s at 8.4 s
  uptime, −35.8 s at 33.5 s uptime, and +3.6 s device age in the accepted run
  (8.4 s uptime, clock advanced ~4.1 s). Wokwi documents that the simulated
  clock runs slower than wall time below 100% simulation speed.
- `ensureNtp()` only checks `time() > 1700000000`; Wokwi initialises the RTC to
  the simulation start wall time, so the firmware declares `timeSynced=true`
  without a real SNTP exchange. The log line `NET ntp synced` therefore does not
  prove a successful SNTP sync in this simulator.
- A Node-RED wall-clock `issuedAt` is always older than the device clock by the
  boot-to-command delay. The firmware's 5 s skew tolerance and 30 s TTL then
  reject the command. Waiting before the trigger makes the gap larger
  (-9 018 ms at 1.4 s after the marker; -35 755 ms after a 45 s settle).
- The firmware behaviour is correct for a device with a trustworthy clock; the
  mismatch is a Wokwi emulation limit, not a firmware defect. The production
  timestamp path remains covered only by the bounded host/function tests.

## Mitigation used for the E2E run

`run-stage-e2e.mjs --clock-align` makes `build-stage-flow.mjs` insert one
stage-only function node, `stage-clock-align`, between the genuine
`fn-build-cmd` and the testbed cmd publisher. The node derives the device boot
epoch from the live status heartbeat (`lastStatus.at - uptimeS`) and sets
`issuedAt = boot + 500 ms`. The stage JSON grows from 118 to 119 nodes; the
production flow, the firmware guard, the TTL and the skew constant are not
changed. `evidence.clock_align` records the derived boot epoch and the
approximate device age.

The two unaligned runs above stay in the evidence set as the negative proof
that the firmware freshness gate is active end to end.

Limits: this does not prove real NTP on hardware, real wall-clock issuance from
the production dashboard, grams dispensed, actuator motion, or any manual
acceptance. It is testbed scaffolding for Wokwi only.
