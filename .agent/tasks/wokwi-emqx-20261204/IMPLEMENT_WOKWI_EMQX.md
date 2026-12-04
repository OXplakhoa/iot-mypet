# IMPLEMENT: Wokwi web simulation on EMQX Cloud (firmware r3, simulated feeder01)

You are the Implement run. Do only this prompt. No commit/push, no deploy, never print or write secrets, never send
MQTT messages or feed commands, do not touch docker containers or the USB ESP32. Do not open `secrets.h` or `ca_cert.h`
anywhere (only the `.example` files).

## Why
The lecturer requires a working simulation (Wokwi) for a Pass. `simulation/wokwi_v2/` targets the old local broker via a
tunnel and the old pins. Production now runs on EMQX Cloud (TLS 8883) + Node-RED + Atlas, firmware r3 on the real ESP32.
User decisions (04/12): the simulator uses the SAME EMQX user as the real ESP32 and acts as `feeder01`; during the
simulation demo the real ESP32 is unplugged. The user pastes host/user/password into the Wokwi web editor themselves.

## Do
1. New slice `simulation/wokwi_v3_emqx/` (do NOT modify `simulation/wokwi_week2/` or `simulation/wokwi_v2/`). Base it on
   firmware r3: `work/fw-port-20261203-r3/pet_feeder_esp32/src/` (`main.cpp`, `cmd_parser.h`, `feed_controller.h`,
   `mqtt_outbox.h`, `net_retry.h`, `pca9685_servo.h`). Keep the protocol identical: topics `iotmypet27/feeder01/*`,
   payload keys, QoS/retain, LWT, the "retained cmd never actuates" rule, TTL/expiry, dedup, ≤ 5 % block, 20/25 % low-food
   hysteresis, 800 ms open, telemetry 5 s, status 30 s, `fw` value distinguishable e.g. `"r3-20261203-wokwi"`.
2. Wokwi has no PCA9685 part: behind one compile switch (e.g. `#define MYPET_SIM_DIRECT_SERVO 1` in the sketch) drive the
   servo directly with ESP32Servo on GPIO 23; all other code paths unchanged. Comment clearly that the real board uses
   PCA9685 ch0 on I2C 0x40 SDA21/SCL22.
3. `diagram.json`: ESP32 devkit v1, HC-SR04 TRIG **GPIO27** / ECHO **GPIO5** (same as the real board), servo PWM GPIO23,
   FEED button GPIO25 and FAULT button GPIO26 to GND (INPUT_PULLUP), fault LED GPIO2 + resistor. Lay parts out neatly.
4. Wi-Fi in simulation: `Wokwi-GUEST`, empty password, channel 6 (no real Wi-Fi secrets). MQTT: `WiFiClientSecure` with the
   CA cert, port 8883, a distinct client id (e.g. `feeder01-wokwi-<random>`) so it never collides with the real board's id.
   Check how r3 builds its client id and how the CA is supplied, and mirror that.
5. Secrets: the sketch includes `secrets.h`; ship only `secrets.h.example` with placeholders `MYPET_MQTT_HOST`,
   `MYPET_MQTT_USER`, `MYPET_MQTT_PASSWORD`. The CA: if r3 uses a public root CA (check `ca_cert.h.example` and r3 README;
   do NOT open the real `ca_cert.h`), you may embed that public root certificate in `ca_cert.h` in the slice and say which
   root it is and where it comes from; otherwise ship `ca_cert.h.example` with instructions. Add `secrets.h` to the slice's
   `.gitignore` and check the repo `.gitignore` covers it.
6. Wokwi web needs one sketch file + extra tabs: provide `sketch.ino` (= the sim main) plus the headers as separate files,
   and `libraries.txt` with exact library names (ArduinoMqttClient, ArduinoJson, ESP32Servo — check what r3 actually uses).
7. Verify it compiles: build the same sources with PlatformIO for `esp32dev` in a scratch copy (create a throwaway
   `platformio.ini`; use a placeholder `secrets.h` with dummy values that you delete afterwards). Run the existing host
   tests from r3 if they apply. Optionally run `wokwi-cli lint` if available offline; the Wokwi CLI quota is exhausted, do
   not try to simulate with the CLI.
8. `README.md` in Vietnamese for the user: step by step on wokwi.com (new ESP32 project → paste each file as a tab →
   create `secrets.h` tab with their own values → Start), what they should see on Serial, on the dashboard
   `http://127.0.0.1:1880/ui/` and on Telegram, how to demo: normal feed (dashboard/Telegram `/feed`), low food (drag the
   HC-SR04 distance > ~21 cm → level < 20 % → alert; > 24 cm → ≤ 5 % → feed blocked), FAULT button, stop simulation →
   LWT offline. Warn: unplug the real ESP32 first; never share the Wokwi project link while `secrets.h` contains the
   password (or delete the tab before sharing); a remote feed reaches the simulated servo only.
9. Write `IMPLEMENT_REPORT.md` and `MANIFEST.sha256` in the slice.

Reply with: files, build result verbatim (flash/RAM %), test counts, what differs from r3 and why, anything unverified.
