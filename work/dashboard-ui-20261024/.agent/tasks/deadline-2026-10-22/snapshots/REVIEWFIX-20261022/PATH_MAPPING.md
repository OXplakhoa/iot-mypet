# PATH MAPPING — snapshot REVIEWFIX-20261022

Every snapshot file is a byte-for-byte copy of the workspace file in column 2.
Verify any pair with:  cmp "/Users/khoado/Documents/ChatGPT/IoT_MyPet/.agent/tasks/deadline-2026-10-22/snapshots/REVIEWFIX-20261022/<snapshot path>" "<workspace path>"

| # | snapshot path | workspace source |
|---|---|---|
| 1 | `docs/BOM_CHI_TIET.md` | `docs/BOM_CHI_TIET.md` |
| 2 | `docs/BOM_MOUNTING_CHECKLIST.md` | `docs/BOM_MOUNTING_CHECKLIST.md` |
| 3 | `docs/FINDING_CLOSURE.md` | `FINDING_CLOSURE.md` |
| 4 | `docs/RUNTIME_TZ_CONTRACT.md` | `docs/RUNTIME_TZ_CONTRACT.md` |
| 5 | `docs/THIET_KE_3_PHAN.md` | `docs/THIET_KE_3_PHAN.md` |
| 6 | `docs/TUNNEL_FEASIBILITY.md` | `docs/TUNNEL_FEASIBILITY.md` |
| 7 | `firmware/ca_cert.h.example` | `firmware/pet_feeder_esp32/src/ca_cert.h.example` |
| 8 | `firmware/cmd_parser.h` | `firmware/pet_feeder_esp32/src/cmd_parser.h` |
| 9 | `firmware/diagram.json` | `firmware/pet_feeder_esp32/diagram.json` |
| 10 | `firmware/feed_controller.h` | `firmware/pet_feeder_esp32/src/feed_controller.h` |
| 11 | `firmware/main.cpp` | `firmware/pet_feeder_esp32/src/main.cpp` |
| 12 | `firmware/mqtt_outbox.h` | `firmware/pet_feeder_esp32/src/mqtt_outbox.h` |
| 13 | `firmware/platformio.ini` | `firmware/pet_feeder_esp32/platformio.ini` |
| 14 | `firmware/README.md` | `firmware/pet_feeder_esp32/README.md` |
| 15 | `firmware/wokwi.toml` | `firmware/pet_feeder_esp32/wokwi.toml` |
| 16 | `mosquitto/config/acl` | `mosquitto/config/acl` |
| 17 | `mosquitto/config/mosquitto.conf` | `mosquitto/config/mosquitto.conf` |
| 18 | `mosquitto/config/san.cnf` | `mosquitto/config/san.cnf` |
| 19 | `mosquitto/dashboard/README.md` | `mosquitto/dashboard/README.md` |
| 20 | `mosquitto/dashboard/htpasswd.example` | `mosquitto/dashboard/htpasswd.example` |
| 21 | `mosquitto/dashboard/nginx.conf` | `mosquitto/dashboard/nginx.conf` |
| 22 | `mosquitto/docker-compose.dashboard.yml` | `mosquitto/docker-compose.dashboard.yml` |
| 23 | `mosquitto/docker-compose.mqtt.yml` | `mosquitto/docker-compose.mqtt.yml` |
| 24 | `mosquitto/RUNBOOK.md` | `mosquitto/RUNBOOK.md` |
| 25 | `mosquitto/scripts/backup.sh` | `mosquitto/scripts/backup.sh` |
| 26 | `mosquitto/scripts/broker.sh` | `mosquitto/scripts/broker.sh` |
| 27 | `mosquitto/scripts/dashboard-up.sh` | `mosquitto/scripts/dashboard-up.sh` |
| 28 | `mosquitto/scripts/mqtt-lib.sh` | `mosquitto/scripts/mqtt-lib.sh` |
| 29 | `mosquitto/scripts/mqtt-test.sh` | `mosquitto/scripts/mqtt-test.sh` |
| 30 | `mosquitto/scripts/provision.sh` | `mosquitto/scripts/provision.sh` |
| 31 | `mosquitto/scripts/tunnel.sh` | `mosquitto/scripts/tunnel.sh` |
| 32 | `nodered/mypet-flow.json` | `nodered/mypet-flow.json` |
| 33 | `simulation/cmd_parser.h` | `simulation/wokwi_v2/cmd_parser.h` |
| 34 | `simulation/diagram.json` | `simulation/wokwi_v2/diagram.json` |
| 35 | `simulation/feed_controller.h` | `simulation/wokwi_v2/feed_controller.h` |
| 36 | `simulation/libraries.txt` | `simulation/wokwi_v2/libraries.txt` |
| 37 | `simulation/mqtt_outbox.h` | `simulation/wokwi_v2/mqtt_outbox.h` |
| 38 | `simulation/README.md` | `simulation/wokwi_v2/README.md` |
| 39 | `simulation/sketch.ino` | `simulation/wokwi_v2/sketch.ino` |
| 40 | `tests/function-tests.js` | `evidence/W07/function-tests.js` |
| 41 | `tests/lib/dash-dom.js` | `evidence/W07/lib/dash-dom.js` |
| 42 | `tests/lib/harness.sh` | `evidence/W07/lib/harness.sh` |
| 43 | `tests/test-broker-matrix.sh` | `evidence/W07/test-broker-matrix.sh` |
| 44 | `tests/test-build.sh` | `evidence/W07/test-build.sh` |
| 45 | `tests/test-dashboard-security.sh` | `evidence/W07/test-dashboard-security.sh` |
| 46 | `tests/test-firmware.cpp` | `evidence/W07/test-firmware.cpp` |
| 47 | `tests/test-firmware.sh` | `evidence/W07/test-firmware.sh` |
| 48 | `tests/test-mqtt-guard.sh` | `evidence/W07/test-mqtt-guard.sh` |
| 49 | `tests/test-provision.sh` | `evidence/W07/test-provision.sh` |
| 50 | `tests/test-staging.sh` | `evidence/W07/test-staging.sh` |
| 51 | `report/FINDING_CLOSURE.md` | `FINDING_CLOSURE.md` |
| 52 | `report/IMPLEMENT_REVIEW_FIX_20261022.md` | `IMPLEMENT_REVIEW_FIX_20261022.md` |
| 53 | `report/OVERNIGHT_RESULT.md` | `OVERNIGHT_RESULT.md` |

Excluded on purpose: `mosquitto/private/` (CA key, passwd, health.opts — never leaves the
machine), generated `ca_cert.h`, `firmware/pet_feeder_esp32/.pio/` build output, and the
Week-2 snapshot `simulation/wokwi_week2/` (frozen reference, unchanged by this pass).
