# REVIEW_FW_PORT — independent review of the real-hardware firmware port

**Role:** Review, started by Control (D-29/D-32). Read-only except the two files you write:
`.agent/tasks/upgrade-mass-history-20261024/REVIEW_FW_PORT.md` (Vietnamese, short) and `REVIEW_FW_PORT_EVIDENCE.json`.
Work on real copies in a fresh scratch dir under /private/tmp/claude-501/ — never symlinks into `work/` (a previous
review overwrote production files that way). No network, no flashing, no serial port, no MQTT, no docker, never
read `mosquitto/private/`, no secrets, no commit. Never award MANUAL_PASS.

**Candidate:** `work/fw-port-20261202/` (manifest `FW_PORT_MANIFEST.sha256`, 19 files). Implement prompt:
`IMPLEMENT_FW_PORT_PROMPT.md` (same folder as this file). Base: `firmware/pet_feeder_esp32/` plus the reviewed patches in
`work/emqx-mongo-20261123-r2/firmware/`. Hardware reference that worked on the real board:
`firmware/tools/servo_once/servo_once.ino`, `firmware/tools/sonar_live/sonar_live.ino`. Do not trust the report.

## Verify, in priority order
1. **Physical safety of the servo.** `pca9685_servo.h` register sequence vs the datasheet and `servo_once.ino`
   (MODE1 sleep/restart, prescale 121, MODE2, LEDn registers, full-off bit). No pulse before the first intended
   close; only 0° and 90° ever commanded; gate always returns to closed after a cycle, including on errors,
   timeouts, FAULT, Wi-Fi/MQTT loss mid-feed. No path that leaves the gate open.
2. **Patch application fidelity.** Diff the candidate against base + `f1-feeding-loop.patch` +
   `emqx-serverless.patch`: nothing else changed except pins, PCA9685 and the FAULT on missing chip.
3. **Pins.** TRIG 27, ECHO 5, I2C 21/22, buttons 25/26 with INPUT_PULLUP, no pin used twice, no flash/strapping
   conflict that breaks boot (note GPIO5 is a strapping pin; judge whether HC-SR04 ECHO low at boot is OK).
4. **FAULT on missing PCA9685** and recovery: no feed while FAULT, recovery drives closed first.
5. **Command semantics unchanged:** retained cmd ignored, requestId dedup, TTL, ≤5 % refusal, ACK order
   accepted → completed/rejected, network I/O never blocks while the gate is open.
6. **Tests:** rerun `python3 tests/run-fw-port-tests.py` from a copy; judge whether the new tests could pass with
   the feature broken. Build with `pio run` in the scratch copy using placeholder `secrets.h`/`ca_cert.h` and the
   cached libs (copy `firmware/pet_feeder_esp32/.pio/libdeps/esp32dev`, drop ESP32Servo); no network.
7. **Secrets hygiene:** no Wi-Fi names, passwords, hosts with credentials or CA private material in the candidate.

## Verdict
PASS / PASS WITH INFO / FAIL; findings with ID, P1/P2/P3, file:line, reason; whether this exact manifest may be
flashed to the real board for a supervised test; what stays unproven. Timebox 45 minutes.
