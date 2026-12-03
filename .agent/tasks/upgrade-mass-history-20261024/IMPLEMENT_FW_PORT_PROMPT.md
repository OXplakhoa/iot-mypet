# IMPLEMENT_FW_PORT — port the feeder firmware to the real hardware and EMQX Cloud

**Role:** Implement, started by Control (D-29/D-32). Read `AGENTS.md`, the hardware entries at the end of
`SOURCE_OF_TRUTH.md` (pin check, servo test, 28/11–02/12), `firmware/pet_feeder_esp32/README.md`.
**Deadline context:** demo to the lecturer on Saturday 05/12/2026; keep the change minimal and safe.

## Base
- Firmware: `firmware/pet_feeder_esp32/` (Arduino on ESP32, PlatformIO `espressif32@7.1.3`).
- Reviewed patches to apply first, in this order: `work/emqx-mongo-20261123-r2/firmware/f1-feeding-loop.patch`
  then `work/emqx-mongo-20261123-r2/firmware/emqx-serverless.patch` (+ `secrets.h.example`). Both passed Review
  (`REVIEW_EMQX_MONGO_R2.md`). Host tests: `work/emqx-mongo-20261123-r2/tests/` (firmware assertions).
- Working reference for the real hardware: `firmware/tools/servo_once/servo_once.ino` (PCA9685 by direct
  register writes, verified on the board) and `firmware/tools/sonar_live/sonar_live.ino`.

## Real hardware (verified 30/11 and 02/12)
- ESP32 DevKit 38-pin. HC-SR04: **TRIG = GPIO27, ECHO = GPIO5**.
- PCA9685 at I2C **0x40**, SDA 21 / SCL 22, servo MG90S on **channel 0**, 50 Hz, pulse 500–2500 µs.
- No push buttons are wired. GPIO27 is now TRIG, so `BUTTON_PIN 27` must move: use `BUTTON_PIN = 25`,
  keep `FAULT_BUTTON_PIN = 26` (INPUT_PULLUP, unconnected reads "not pressed"). `FAULT_LED_PIN = 2` stays.

## Work
Build in a new dir `work/fw-port-20261202/` containing a full copy of `firmware/pet_feeder_esp32/` with:
1. Both patches applied (resolve any conflict, keep their semantics; report it).
2. Servo through PCA9685 instead of ESP32Servo: small header (e.g. `src/pca9685_servo.h`) using only `Wire`,
   ported from `servo_once.ino` (sleep → prescale 121 → wake, MODE2 totem pole). **At boot no pulse is emitted
   until the first close command**: init PCA9685, then drive the closed angle once (the gate must be closed at
   start, as the old firmware did with `write(SERVO_CLOSED_DEG)`). After each feed cycle completes, keep
   holding the closed angle (do not release). Remove the ESP32Servo lib_dep. If the PCA9685 does not ACK on
   I2C at boot, the device must enter FAULT (no feeding) and report it in telemetry/status like other faults.
3. Pins as above. Keep sonar timing; a no-echo reading must stay "invalid", never "empty".
4. Keep `feed_controller.h`, `cmd_parser.h`, `mqtt_outbox.h` logic unchanged except what the patches change.
5. `secrets.h.example` in `src/`; `secrets.h` and `ca_cert.h` stay untracked (already in `.gitignore`).
   To compile, create **throwaway** placeholder `secrets.h` / `ca_cert.h` in a scratch copy under
   /private/tmp/claude-501/, never in the work dir. `pio run` must succeed there.
6. Re-run the host-side firmware tests against the ported sources (adapt includes if needed) and add cases:
   PCA9685 missing → FAULT, no feed; boot drives closed angle only; pulse-count math for 0° and 90°.
7. `IMPLEMENT_REPORT.md` (Vietnamese, short): diff summary vs `firmware/`, build result (flash/RAM size), test
   totals, what is unproven (real Wi-Fi, real EMQX, real feed), and the exact steps Control runs to flash.
   Plus `FW_PORT_MANIFEST.sha256` of every file you wrote.

## Hard constraints
No flashing or serial access to the board, no network, no MQTT publish, no docker, no production, never read
`mosquitto/private/`, no secrets or Wi-Fi names in any file, no commit/push. Do not modify `firmware/`,
`simulation/wokwi_week2/` or other `work/` dirs. Timebox 60 minutes.

## Reply
Work dir file list, build sizes, test totals, conflicts resolved, unproven items.
