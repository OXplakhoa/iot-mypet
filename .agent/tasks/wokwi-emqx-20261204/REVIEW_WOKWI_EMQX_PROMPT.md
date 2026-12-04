# REVIEW: Wokwi v3 EMQX simulation slice

You are the Review run. Do only this prompt. Do not edit the slice, do not commit, never print secrets, never open any
real `secrets.h` / firmware `ca_cert.h`, never send MQTT or feed commands, do not touch docker or the USB ESP32.

Copy `simulation/wokwi_v3_emqx/` to a scratch dir (real copy, not a symlink) and review there. Implement prompt:
`.agent/tasks/wokwi-emqx-20261204/IMPLEMENT_WOKWI_EMQX.md`; report: `simulation/wokwi_v3_emqx/IMPLEMENT_REPORT.md`.
Reference firmware: `work/fw-port-20261203-r3/pet_feeder_esp32/src/` (the code flashed on the real board).

## Check
1. Protocol equivalence with r3: diff `sketch.ino` vs r3 `main.cpp` yourself; every difference must be one of: servo
   switch, Wokwi-GUEST Wi-Fi, client id, fw string, boot prints, Wire.begin gating. Topics, payload keys, QoS/retain, LWT,
   retained-cmd guard, TTL/dedup/thresholds/timings must be identical. Headers byte-identical (verify with cmp).
2. Servo path: ESP32Servo on GPIO23 never actuates at boot or on a retained cmd; failure semantics (`servo_write_failed`,
   gate closing) equivalent to the PCA9685 path; attach/detach does not leave the gate open.
3. TLS: CA pinned with setCACert (not setInsecure); the embedded cert is really DigiCert Global Root G2 — verify the
   SHA-256 fingerprint of the PEM yourself with openssl and compare against an independent source (e.g. the macOS system
   keychain `security find-certificate -a -Z -c "DigiCert Global Root G2" /System/Library/Keychains/SystemRootCertificates.keychain`).
4. Client id: unique per run, within MQTT length limits, cannot collide with the real board; consider whether EMQX ACL
   might be bound to client id rather than username (read SOURCE_OF_TRUTH.md EMQX notes) and flag the risk.
5. `diagram.json`: valid JSON; part types and pin names valid for Wokwi (`wokwi-esp32-devkit-v1` pins are `D27`, `D5`…;
   check `wokwi-led` pins `A`/`C`, `wokwi-resistor` `1`/`2`, pushbutton `1.l`/`2.l`, hc-sr04 `TRIG`/`ECHO`); pins match the
   sketch constants; servo powered. Run `wokwi-cli lint` only if it works offline.
6. `libraries.txt` names match Wokwi library registry names for the includes actually used.
7. Secrets hygiene: no host/user/password/Wi-Fi values anywhere in the slice or root `.gitignore` diff; `secrets.h`
   ignored (`git check-ignore`); README warns about sharing the Wokwi link.
8. Build yourself with PlatformIO (`pio`) in your scratch copy with dummy secrets, both servo paths; report verbatim.
9. README (Vietnamese): steps correct for wokwi.com, demo scenarios match thresholds (D_FULL 5 cm, D_EMPTY 25 cm, low
   < 20 %, recover > 25 %, block ≤ 5 %), honest (no grams, simulated servo ≠ real).

Write `.agent/tasks/wokwi-emqx-20261204/REVIEW_WOKWI_EMQX.md` (verdict PASS / PASS WITH FIXES / FAIL, findings P0–P3 with
file:line) and reply with the verdict and findings.
