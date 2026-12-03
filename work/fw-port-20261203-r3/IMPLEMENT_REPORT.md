# IMPLEMENT REPORT: firmware r3 (diagnostic telemetry), no flash

Base: work/fw-port-20261202-r2 (manifest verified OK before copy; real copy, .pio removed). Never flashed, no serial port opened.

## Diff summary
- src/main.cpp: `FW_VERSION = "r3-20261203"`; `queueTelemetry()` appends `rssi` (only if WL_CONNECTED), `heapFree`,
  `chipTempC` (%.1f, temperatureRead), `fw` after `uptimeS`. Early return if state == FEEDING (F1 defence in depth; the only
  caller already runs with gate closed). Existing keys, order, cadence, feed/gate/guard logic untouched. OUTBOX_PAYLOAD_LEN stays 256.
- tests/firmware-arduino-stub.h: stubs `WiFi.RSSI()`, `ESP.getFreeHeap()`, `temperatureRead()` with counters (`diagReads`, `diagReadsWhileOpen`).
- tests/firmware-loop.test.cpp + run-fw-port-tests.py: new scenario `telemetry` (15 checks).
- README.md: r3 section; chipTempC is "ước lượng, không phải nhiệt độ môi trường".

## Tests (verbatim)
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
Previous 118 all pass; total 133.

## Build
`python -m platformio run -e esp32dev` SUCCESS (compile-only placeholder secrets.h + ca_cert.h.example copied into src, deleted afterwards).
RAM 15.3% (50296 B), unchanged vs r2. Flash 71.4% (935517 B / 1310720), r2 933673 B (+1844 B).

## Payload size
Before 108 B, after 173 B (+65), limit 255 (OUTBOX_PAYLOAD_LEN 256). Sample:
`{"distanceCm":10.0,"levelPct":75.0,"sensorValid":true,"lowFood":false,"state":"IDLE","msgSeq":1,"uptimeS":6,"rssi":-67,"heapFree":234567,"chipTempC":41.3,"fw":"r3-20261203"}`
Worst case (rssi -100, heapFree 6 digits, chipTemp 3 digits, distance null) is ~180 B.

## Risks
- Host-stub tests only for new reads; real `temperatureRead()` unverified on hardware (classic ESP32 sensor, uncalibrated, may read high/odd).
- Dashboard/flow consumers must tolerate new keys and absent `rssi`.
- Needs independent Review before any flash; not flashed.
