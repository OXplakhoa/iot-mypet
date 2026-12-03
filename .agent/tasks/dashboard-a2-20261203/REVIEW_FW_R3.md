# REVIEW: firmware r3 diagnostic telemetry (independent, 03/12/2026)

Reviewer: Claude subagent (Opus 5.5). Review copies: `scratchpad/fwreview-r3/r2` (baseline) and `scratchpad/fwreview-r3/r3`
(candidate). No reviewed file edited, no flash, no serial port, no real secrets read. Paths below are relative to the r3 copy.

## Verdict: PASS WITH INFO. A supervised bench flash is allowed.

No P0/P1/P2. The P3 items below are informational and need no fix before a supervised bench flash. The usual gates still
apply: Control runs the flash with the user present, and promotion still needs the user's explicit approval.

## Checks
1. **Diff scope.** `diff -ru r2 r3` touches only `src/main.cpp` (`FW_VERSION` constant plus `queueTelemetry()`), `README.md`,
   `tests/firmware-arduino-stub.h`, `tests/firmware-loop.test.cpp`, `tests/run-fw-port-tests.py` (one new scenario name),
   `IMPLEMENT_REPORT.md` and the manifest. `feed_controller.h`, `pca9685_servo.h`, `mqtt_outbox.h`, `cmd_parser.h`, `net_retry.h`,
   `platformio.ini` and the existing w07/pca tests are byte-identical. Feed, gate, guard, ACK and outbox behaviour are unchanged.
   The existing keys, their order, the 5 s cadence, the retained flag and QoS1 are unchanged. `msgSeq++` stays where it was.
2. **F1 and blocking.** `queueTelemetry()` has one caller, `main.cpp:644`. That call sits inside `state != FEEDING`
   (`:633`), `WL_CONNECTED` (`:635`) and a second `state != FEEDING && mqttReady()` check after dispatch (`:640`). r3 adds an
   early return at `:275`. On classic ESP32 the new reads are non-blocking or take microseconds: `WiFi.RSSI()` reads the AP
   info, `ESP.getFreeHeap()` reads a heap counter, and `temperatureRead()` reads a uint8 register
   (framework `esp32-hal-misc.c:62`).
3. **Buffer and packet size.** I recomputed the worst case with the exact format strings: distance 400.0, level 100.0,
   `false/false`, state `FAULT`, msgSeq 4294967295, uptimeS 4294967, rssi -128, heapFree 4294967295 (10 digits, above any real
   heap) and chipTempC -17.8 or 123.9. On classic ESP32 the chipTempC range is (0..255 - 32)/1.8, so -17.8 to 123.9.
   Results: `diag` needs 71 of 95 bytes, and the full payload needs 198 of the 255 that the outbox allows. ArduinoMqttClient's
   streaming tx buffer on ESP32 is 256 bytes (`MqttClient.cpp:32-36`), so it holds the payload. `-0.0` prints as valid JSON.
   NaN and inf cannot occur on this target (see P3-01). Nothing was enlarged, and nothing needed to be.
4. **rssi omitted when Wi-Fi is down.** Covered by the guard at `main.cpp:289` and by the test at
   `firmware-loop.test.cpp:151`. In the real loop this branch is almost never reached because the caller already requires
   `WL_CONNECTED` (see P3-04).
5. **Tests are meaningful.** The gate-open case is real: telemetry is overdue at t=12000 (last send 6000, interval 5000)
   while a command opens the gate. Mutation check in a separate scratch copy: I moved a due `queueTelemetry()` ahead of the
   FEEDING gate and removed the early return. Result: `loop telemetry rc=1 pass=14 fail=1`, with
   `FAIL no RSSI/heap/temperature read while the gate is open`. The JSON validity, int rssi, one-decimal temperature, fw, key
   order and size-margin assertions are all real checks.
6. **Manifest.** `shasum -a 256 -c FW_PORT_MANIFEST.sha256` gives rc=0 with 19/19 OK. Of the 20 files, the only one not
   listed is the manifest itself. No symlinks.

## Test run (r3 copy, verbatim)
```
w07              rc=0 pass=43 fail=0
loop poll        rc=0 pass=6 fail=0
loop puback      rc=0 pass=6 fail=0
loop absent      rc=0 pass=6 fail=0
loop subscribe   rc=0 pass=5 fail=0
loop burst       rc=0 pass=7 fail=0
loop rejected    rc=0 pass=2 fail=0
loop telemetry   rc=0 pass=15 fail=0
pca math         rc=0 pass=4 fail=0
pca boot         rc=0 pass=8 fail=0
pca missing      rc=0 pass=7 fail=0
pca nack-open    rc=0 pass=8 fail=0
pca nack-close   rc=0 pass=9 fail=0
pca reset        rc=0 pass=7 fail=0
```
Total: 133 pass, 0 fail (the previous 118 plus 15 new). The r2 copy also passes.

Caveat: the runner looks for ArduinoJson at `HERE.parents[2]/firmware/pet_feeder_esp32/.pio/...`
(`run-fw-port-tests.py:6-7`), so the first run in the scratch layout failed to compile. I added a symlink to the real
ArduinoJson library outside the review copy, then re-ran. I did not rebuild with PlatformIO. The build and flash numbers are
the Implement run's claim: RAM 50296 B unchanged, flash 935517 B (+1844 B).

## Findings
- **P0:** none.
- **P1:** none.
- **P2:** none.
- **P3-01 `main.cpp:292-295`:** `chipTempC` is formatted with `%.1f` and no `isfinite` guard. On classic ESP32 the value is
  bounded and cannot be NaN. On S2/S3/C3 targets `temperatureRead()` can return NAN, which would print a bare `nan` and make
  the JSON invalid. This needs a guard if the firmware is ever retargeted.
- **P3-02 `tests/run-fw-port-tests.py:6-7`:** the ArduinoJson path is hard-coded relative to the repo layout, so tests fail
  in a relocated copy. This was already true in r2.
- **P3-03 `main.cpp:275`:** no test covers the defence-in-depth FEEDING early return on its own, because removing only that
  return keeps every test passing. The loop-level gate (`:633/:640`) is what the test proves. That is acceptable.
- **P3-04 `main.cpp:289` vs `:635`:** the caller already requires `WL_CONNECTED`, so `rssi` is effectively always present.
  The omission branch is reachable only through the direct call in the test.
- **P3-05 `firmware-loop.test.cpp:125-126`:** "existing keys unchanged" checks the values of `state` and `uptimeS` only. The
  other original keys are checked for presence and order only. That is weak but adequate.
- **P3-06 (hardware info):** the classic ESP32 internal sensor is uncalibrated and on many chips reports a constant raw 128
  (53.3 °C). Treat `chipTempC` as a trend at best. The README already says it is an estimate, not ambient temperature.
  `nodered/mypet-flow.json` does not reject extra telemetry keys.

## Supervised flash
Allowed: a supervised bench flash of the r3 build, run by Control with the user present. Bench checks to record:
- `rssi`, `heapFree`, `chipTempC` and `fw` appear in live telemetry, and the payload stays under 255 B.
- `chipTempC` is plausible, not constant 53.3.
- A feed cycle still closes on time, with no telemetry while the gate is open.

This review does not cover production promotion.
