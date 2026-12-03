# IMPLEMENT: firmware r3 — extra diagnostic telemetry (no flash)

You are the Implement run. Do only this prompt. Do not commit/push, do not start other sessions. **Never flash,
never open a serial port, never run `pio run -t upload` or `monitor`.** Compile only. Never print secrets; do not read
`firmware/pet_feeder_esp32/src/secrets.h` or `ca_cert.h` (use the `.example` files for compiling).

## Base
Copy `work/fw-port-20261202-r2/` to `work/fw-port-20261203-r3/` (real copy, no symlinks) and work only there. Verify
the r2 manifest `work/fw-port-20261202-r2/FW_PORT_MANIFEST.sha256` before copying. r2 is the firmware flashed on the
bench and reviewed (Opus PASS WITH INFO); do not change its behaviour.

## Change
Add to the existing telemetry JSON (keep existing keys, order and cadence unchanged):
- `rssi` — `WiFi.RSSI()` in dBm (int), only when Wi-Fi connected.
- `heapFree` — `ESP.getFreeHeap()` bytes.
- `chipTempC` — ESP32 internal sensor via `temperatureRead()`, one decimal. This sensor is uncalibrated on classic
  ESP32; document that in README as "ước lượng, không phải nhiệt độ môi trường".
- `fw` — a version string constant, e.g. `"r3-20261203"`.
Keep the message within the existing buffer sizes (check the JSON buffer and MQTT packet size; enlarge only if needed
and say so). These reads must not run while the gate is open (respect the F1 rule: network/heavy I/O deferred while
the gate is open). No change to feed/gate/guard logic.

## Tests and build
- Extend the host test stubs so `rssi/heapFree/chipTempC/fw` are stubbed; add tests asserting the new keys appear,
  existing keys unchanged, and nothing is emitted/read while the gate is open. All previous 118 tests must still pass.
- Compile with PlatformIO for the ESP32 target using the `.example` secrets copied to temporary names inside the work
  dir build only (or the project's existing compile-only approach in the r2 README). Report flash/RAM usage vs r2.
- Write `IMPLEMENT_REPORT.md` (diff summary, test counts verbatim, build result, payload size before/after, risks) and
  `FW_PORT_MANIFEST.sha256` for the r3 dir (exclude `.pio`).
