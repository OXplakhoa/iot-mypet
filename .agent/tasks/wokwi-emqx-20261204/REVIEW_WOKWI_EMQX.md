# REVIEW: Wokwi v3 EMQX simulation slice (04/12/2026)

Reviewer: Claude subagent (Opus 5.5), Review run only. No edits to the slice, no MQTT/feed commands, no docker/USB,
no real `secrets.h` / firmware `ca_cert.h` opened. Scratch copy (real copy):
`/private/tmp/claude-501/-Users-khoado-Documents-ChatGPT-IoT-MyPet/c90d7a1c-ba3e-4067-99f2-ebde38235f7e/scratchpad/wokwi-review/`.

## Verdict: **PASS** (0 P0, 0 P1, 0 P2, 6 P3/info)

Manifest: `shasum -a 256 -c MANIFEST.sha256` all 12 files OK (slice and scratch copy).

## Checks

1. **Protocol equivalence (r3 `main.cpp` vs `sketch.ino`, own `diff -u`).** Every hunk is in an allowed category:
   servo switch (`MYPET_SIM_DIRECT_SERVO`, `DirectServo`, `GateServo` alias, sketch.ino:10-46, 142), Wokwi-GUEST Wi-Fi
   (SSID/pass/channel 6, Wi-Fi `static_assert` removed, `WiFi.begin(...,6)`, sketch.ino:102-111, 542), client id
   (sketch.ino:165, 569, 624-625), fw string (sketch.ino:121), boot prints (sketch.ino:656-658, static_assert message),
   `Wire.begin` gating (sketch.ino:621-623), plus comment-only text at sketch.ino:77-79. Topics, payload keys,
   QoS/retain, LWT, retained-cmd guard (sketch.ino:431-443), TTL/dedup/thresholds/timings unchanged.
   `cmp`: `cmd_parser.h`, `feed_controller.h`, `mqtt_outbox.h`, `net_retry.h`, `pca9685_servo.h` byte-identical to r3.
2. **Servo path.** `ESP32Servo` 3.2.1 `Servo::attach` only stores default ticks and calls `ledcAttachChannel`; it does not
   write a duty (checked in `.pio/libdeps/sim/ESP32Servo/src/ESP32Servo.cpp:82-138`, `ESP32PWM.cpp:485-531`), so the
   first pulse is `write(SERVO_CLOSED_DEG=0)` in `begin()`: no 90° (open) pulse at boot. Never detached, so the gate is
   never released. Retained cmd path is untouched shared code. Host loop tests re-run against the sim sketch with a
   review-only fake `ESP32Servo.h` that feeds the stub's `servoOpen/servoWrites`: all gate-open/close, timed-close,
   no-network-while-open, PUBACK/burst/subscribe/rejected assertions pass (see 8).
3. **TLS.** `wifiClient.setCACert(MQTT_CA_CERT)` (sketch.ino:646); no `setInsecure` anywhere. Extracted PEM from
   `ca_cert.h`: subject/issuer `CN=DigiCert Global Root G2`, valid 2013-08-01 to 2038-01-15, openssl SHA-256
   `CB:3C:CB:B7:60:31:E5:E0:13:8F:8D:D3:9A:23:F9:DE:47:FF:C3:5E:43:C1:14:4C:EA:27:D4:6A:5A:B1:CB:5F`; macOS
   SystemRootCertificates keychain "DigiCert Global Root G2" SHA-256 `CB3CCBB7…5AB1CB5F` — **match**. SOURCE_OF_TRUTH
   (28/11 EMQX note) independently records DigiCert Global Root G2 as the EMQX deployment CA.
4. **Client id.** `feeder01-wokwi-%04lx` = 19 chars (≤ 23, the MQTT 3.1.1 guaranteed limit; buffer 32). Prefix differs
   from the real board's `iotmypet27-feeder01`, so it cannot collide with it. ACL risk: SOT records EMQX per-user
   (username) permissions for `feeder01`/`nodered`; the 02/12 stage test ran MOCK with user `feeder01` and client id
   `feeder01-sim` (`work/emqx-mongo-20261123-r2/mock_esp32_emqx.py:33,249`) and telemetry/ACK flowed, so ACL is not bound
   to the client id. Risk low.
5. **diagram.json.** Valid JSON. Parts/pins valid: `esp:D27→TRIG`, `esp:D5→ECHO`, `D23→servo PWM`, `D25/D26→button 1.l`,
   `2.l→GND.1`, `D2→r1:1`, `r1:2→led:A`, `led:C→GND.1`; servo and HC-SR04 powered from VIN/GND.1. Matches sketch
   constants (sketch.ino:80-86, servo kPin 23). `wokwi-cli lint` (v0.27.1) ran: only info
   `[unsupported-part] … "wokwi-esp32-devkit-v1" … undocumented type` — no errors.
6. **libraries.txt.** `ESP32Servo`, `ArduinoMqttClient`, `ArduinoJson` are the registry names for the includes used
   (`ESP32Servo.h`, `ArduinoMqttClient.h`, `ArduinoJson.h`); versions = those r3 / this build resolved.
7. **Secrets hygiene.** No host/user/password/Wi-Fi values in the slice or root `.gitignore` diff (pattern grep for EMQX
   host forms, region, password literals: only false positives `ssid=` log text). `git check-ignore -v`:
   `simulation/wokwi_v3_emqx/.gitignore:2:secrets.h`; root `.gitignore` also adds the path. `ca_cert.h` is tracked
   intentionally (public root). README §Cảnh báo 2 warns about sharing the Wokwi link.
8. **Build (own, scratch, dummy secrets deleted afterwards), espressif32 7.1.3 + ArduinoMqttClient 0.1.8 + ArduinoJson
   7.4.3 + ESP32Servo 3.2.1:**
   - SIM (`MYPET_SIM_DIRECT_SERVO=1`): `RAM: [==        ]  15.4% (used 50316 bytes from 327680 bytes)`
     `Flash: [=======   ]  71.2% (used 933465 bytes from 1310720 bytes)` — `[SUCCESS]`
   - PCA (`-DMYPET_SIM_DIRECT_SERVO=0`): `RAM: [==        ]  15.4% (used 50328 bytes from 327680 bytes)`
     `Flash: [=======   ]  71.5% (used 936845 bytes from 1310720 bytes)` — `[SUCCESS]`
     (only warnings: pre-existing `inline variables … -std=gnu++17` in `feed_controller.h`, same as r3)
   - SIM again with the file kept as `sketch.ino` (PlatformIO .ino → cpp conversion): SUCCESS, same sizes.
   - Host tests: r3 unchanged 133/133 pass. Slice sketch, PCA path: 132/133 (only FAIL `fw version string`, expected
     `r3-20261203` vs `r3-20261203-wokwi`). Slice sketch, SIM path (fake ESP32Servo, PCA suite not applicable):
     w07 43/43, loop 112/113 (same single expected fw FAIL). Implement's numbers (71.2 %/71.5 %, 133 pass) reproduce;
     the 16-byte flash delta vs the report is the dummy string length.
9. **README (Vietnamese).** Steps fit wokwi.com (new ESP32 project, extra tabs, `secrets.h`, `libraries.txt`,
   `diagram.json`). Thresholds correct for level = 100·(25−d)/20: low < 20 % ⇔ d > 21 cm, recover ≥ 25 % ⇔ d ≤ 20 cm,
   block ≤ 5 % ⇔ d ≥ 24 cm; serial strings quoted (`NET ntp synced`, `NET mqtt connected`, `EVENT low_food_enter`,
   `low_food_recovered`, `x` toggle, LWT `{"state":"offline"}`) exist in the sketch. Honest: no grams, simulated servo
   only, unplug the real ESP32.

## Findings

- **P3-1** README.md:43 says block at "> 24 cm"; the guard is `levelPct <= 5` (feed_controller.h:283), i.e. d ≥ 24 cm
  also blocks. Cosmetic; say "≥ 24 cm".
- **P3-2** sketch.ino:644 comment "TLS trust: private CA only" (inherited from r3) is now inaccurate: the pinned anchor
  is a public root. Comment only; same text in r3 main.cpp.
- **P3-3** Failure semantics: `DirectServo` (sketch.ino:26-41) never fails (`ok_` always true, `attach()` return
  unchecked), so `servo_write_failed`, gate-unknown retry and `pca9685_no_ack` FAULT paths are unreachable in Wokwi.
  Inherent to the simulation and correctly isolated behind the switch; the README should not present those paths as
  demonstrable in Wokwi (it does not). Info.
- **P3-4** README.md:12 / secrets: Wokwi compiles on its cloud build servers, so the EMQX password leaves the laptop
  even if the link is never shared; SOT notes the EMQX passwords are very weak. Suggest a line: rotate the `feeder01`
  password after the demo, or do not save the project while `secrets.h` holds it.
- **P3-5** README.md:45-46 LWT "after keepalive, up to ~45 s": stopping a Wokwi run likely closes the socket, in which
  case EMQX publishes the will at once; the text is not wrong (upper bound), just possibly pessimistic. Unverified.
- **P3-6** README.md:20 asks to add `pca9685_servo.h` as a tab; not needed when `MYPET_SIM_DIRECT_SERVO=1` (only
  included in the `#else` branch). Harmless; keeps the PCA path compilable.

## Not verified (no Wokwi run)
Actual Wokwi web run; Wokwi Arduino-ESP32 core version vs PlatformIO's; Arduino-IDE/ctags `.ino` preprocessing as
Wokwi does it (only PlatformIO's converter tested); availability of the pinned library versions in Wokwi's registry
(if a version is missing, drop the `@version`); TLS handshake + NTP through the Wokwi-GUEST gateway to EMQX; whether
Wokwi's `esp_random` differs per run (does not affect correctness; prefix still distinct from the real board);
dashboard/Telegram reactions to the simulated device.
