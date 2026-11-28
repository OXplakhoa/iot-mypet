# Review packet — WiFi/MQTT retry fix

Status: **READY FOR INDEPENDENT REVIEW**. No firmware build or Wokwi rerun has been started after this fix.

## Reproduction before the fix

- Wokwi 0.29.1 log (Control): `work/wokwi-e2e-20261026/evidence/control-wokwi-6112.log` (`b06b531e…`), manifest `control-wokwi-6112.json` (`aefa05eb…`); simulation ran 198.3 s and exited 143 after Control stopped the persistent re-begin loop.
- Symptom: serial floods `NET wifi connecting ssid=Wokwi-GUEST`, never associates, never reaches `NET ntp synced` or `NET mqtt connected`; one valid sensor line still appears (`distanceCm 12.7`, `levelPct 61.5`, `IDLE`), so the actuator/sensor loop itself is not blocked.
- Stage WAIT record: `work/wokwi-e2e-20261026/evidence/wokwi-cycle-225700.WAIT.json`. DB **0 commands / 0 cycles**, no `feedertest` broker client, no `feederT1/cmd` publish, no stage inject fired.
- Root cause: `ensureWifi()` bypassed the 5 s throttle when `WiFi.status() == WL_IDLE_STATUS` and called `WiFi.begin()` on every main-loop iteration; the WiFi and MQTT paths also shared `lastNetRetryMs`.

## Pins

| File | SHA-256 |
|---|---|
| `firmware/pet_feeder_esp32/src/main.cpp` | `b4c007403abd667784bebc4ea6c74d189feba508541b2203fe088d09a19f3f30` |
| `simulation/wokwi_v2/sketch.ino` | `b4c007403abd667784bebc4ea6c74d189feba508541b2203fe088d09a19f3f30` |
| `firmware/pet_feeder_esp32/src/net_retry.h` | `4d405436692f5f7ea974dce623a6d6ddc6252e8e33deb9fb84a838cda983fc50` |
| `simulation/wokwi_v2/net_retry.h` | `4d405436692f5f7ea974dce623a6d6ddc6252e8e33deb9fb84a838cda983fc50` |
| `simulation/wokwi_week2/sketch.ino` | `4042376d2a2029ce7d926245dd54c184419441bd2ad46b3f50b35b518d5daf93` (unchanged) |
| pre-fix `main.cpp` / v2 sketch | `36c00fff99ce5d68d7b59ee0f848acc4d59f9fc881e6fa0eb0bf0883464a8d07` |

Diff: `work/wokwi-e2e-20261026/evidence/firmware-wifi-fix.diff`. Pre-fix copies: `work/wokwi-e2e-20261026/pre-fix/`.

## Test

```sh
work/wokwi-e2e-20261026/tests/run-wifi-retry-test.sh
```

Expected: `{"status":"PASS","checks":16,"failures":0,"wifi_begins_60s":13,"mqtt_connects":3}` followed by `{"static_checks":"PASS","main_matches_v2_sketch":true,"week2_unchanged":true}`.

A throwaway PlatformIO compile check of the patched firmware passed (936,944-byte `firmware.bin`, testbed topics present, production topic absent, source unchanged), then the private tree was deleted; sanitized manifest `work/wokwi-e2e-20261026/evidence/build-manifests/compile-check-fix.manifest.json`. It is not a Wokwi run.

The test uses the production `net_retry.h`, models the exact `ensureWifi`/`ensureMqtt` gate calls, and checks the legacy bypass would fail, 60 s WL_IDLE = 13 attempts, immediate first attempt, 5 s spacing, reset on connect, immediate reconnect after loss, independent MQTT clock, millis rollover, identical sources and unchanged Week-2.

## Review focus

1. Does reset-on-connected correctly allow one immediate attempt after a later disconnect without reintroducing a loop-level reset?
2. Is 5 s the right pending-association window, or should the first window be longer?
3. Does `ensureWifi` remain non-blocking and outside the actuator close deadline?
4. Is the `net_retry.h` seam acceptable, or should the gate be inlined into both sources?
5. Are the test's 13-attempt bound and rollover case strong enough for the observed failure?

## Limits

Host test only. No PlatformIO build, no Wokwi rerun, no broker publish, no production import, no hardware, no grams and no manual acceptance. A fresh private build is required after Control issues the new tunnel endpoint and fresh credentials.
