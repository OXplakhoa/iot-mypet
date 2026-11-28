# Wokwi testbed E2E — 2026-10-26

Isolated stage for one firmware cycle over the real local TLS broker, with no
production topic and no real feed command. The production firmware and Week-2
snapshot are read-only inputs; this directory owns only the stage runner and
build configuration.

## Inputs

- Source flow: `../hooks-stage-20261026/real-flows-range-ui-fixed.json`
  (`3012a90f…`, Port A production flow).
- Firmware: `../../firmware/pet_feeder_esp32` (`main.cpp` `b4c00740…`).
- Candidate history nodes: `../history-s3b2-20261026`.
- Broker: `mypet-mqtt` on `127.0.0.1:8883`, TLS, private CA.
- Testbed tree: `iotmypet27/testbed/feederT1/*`.
- Accounts: `testcmd` for Node-RED, `feedertest` for firmware, `observer` for
  independent capture. No production account is used.

## Stage transform

`build-stage-flow.mjs` produces 118 nodes from the 132-node reviewed flow:

- keeps MyPet, history and their UI/config nodes;
- removes the unrelated env tab, the `test.mosquitto.org` broker, and every
  `http request` / `http in` / `http response` node;
- rewrites all five MyPet MQTT topics to `iotmypet27/testbed/feederT1/*`;
- points one broker at the stage host with TLS and the private CA;
- moves the SQLite database to the temp userDir;
- adds one stage-only inject, `stage-trigger`, wired into the genuine
  `fn-build-cmd`.

The stage uses the real `fn-build-cmd`, `fn-ack`, history writer, SQLite nodes,
dashboard and the reviewed UI. It does not click the dashboard button; that is
left for manual acceptance.

## Run

Fresh-credential preflight (read-only, no publish):

```sh
node work/wokwi-e2e-20261026/preflight.mjs
```

Stage smoke (no command, no device):

```sh
node work/wokwi-e2e-20261026/run-stage-e2e.mjs --smoke \
  --host localhost --port 8883 \
  --source work/hooks-stage-20261026/real-flows-range-ui-fixed.json \
  --out work/wokwi-e2e-20261026/evidence/smoke.json
```

Wait for a live Wokwi device, send one feed command through the genuine
`fn-build-cmd`, prove ACK/history/UI, then clean up:

```sh
node work/wokwi-e2e-20261026/run-stage-e2e.mjs \
  --host localhost --port 8883 --wait-device 420 \
  --source work/hooks-stage-20261026/real-flows-range-ui-fixed.json \
  --out work/wokwi-e2e-20261026/evidence/wokwi-cycle.json
```

Add `--hold-seconds 60` after a PASS to keep the stage alive for a browser
capture. `evidence/latest-stage-state.json` exposes `status`, `ui_url`,
`hold_until_utc`, `command_request_id` and the history rows.

`--clock-align` inserts one stage-only function node (`stage-clock-align`)
between the genuine `fn-build-cmd` and the testbed cmd publisher. It re-bases
`issuedAt` onto the emulated device boot epoch (`lastStatus.at - uptimeS`) and
records `evidence.clock_align`. It exists because the Wokwi ESP32 RTC starts at
the simulation start time and advances at simulation speed (slower than wall
time): serial `CLOCK_DIAG` showed offsets of −9 s and −36 s, so a wall-clock
command fails the firmware 5 s skew window with `expired`. The firmware guard,
TTL and production flow are
unchanged; the unaligned runs are kept as the negative evidence that the guard
is active. Do not use this option outside the Wokwi testbed.

## Firmware temp project

`prepare-firmware.mjs` copies the production tree to a private temp directory
outside the repo, generates a local CA header, injects `feedertest` through a
mode-0600 header (never argv/log), patches the topic block only in the copy and
builds with PlatformIO. It writes `wokwi.toml` with **firmware only**; the ELF
is deliberately not uploaded because its size makes the upload slower.

The temp copy optionally adds exactly one simulation-only line at the end of
`loop()`: `delay(10);`. Pass `--simulation-yield-ms 10` to enable it; the default
is `0` and only `0` or `10` is accepted. It lets Wokwi’s simulated clock yield
and is absent from the production source. `controller.tick()` and the servo close
deadline already ran before it, so the only effect is up to 10 ms of loop
overhead in simulation. `BUILD_READY.json` records `simulation_yield_ms`,
`loop_end_yield_applied` and the full stage-only delta.
Use `--clock-diagnostics` only for a diagnostic Wokwi build; it adds a
`CLOCK_DIAG` serial line before `controller.handleCommand` and leaves the guard
and command date untouched. `--source <flow.json>` on the stage runner defaults
to the reviewed final flow and reports the resolved path plus SHA-256.

```sh
node work/wokwi-e2e-20261026/prepare-firmware.mjs \
  --host serveousercontent.com --port <tunnel-port> \
  --out "$HOME/Library/Caches/iot-mypet/wokwi-e2e-build/feeder-<port>"
```

Control runs the Wokwi CLI with `run-wokwi.sh <project> 300000` after exporting
the token. The stage wait must be at least 420 s for the full firmware upload.
`--skip-build` validates the copy/patch/header anchors without compiling.

The WiFi/MQTT retry fix is covered by `tests/run-wifi-retry-test.sh`; see
`REVIEW_FIRMWARE_WIFI_FIX.md` for the independent-review pins and limits.

## Cleanup

The runner removes its temp Node-RED userDir/DB/CA after the run. The firmware
project embeds the testbed password, so delete its private directory after the
cycle; it is outside the repository and mode 0700.

## Limits

No production feed, no hardware, no grams, no production Node-RED promotion, no
Telegram, no tunnel or certificate changes. The ACK proves firmware lifecycle,
not physical food dispensing. The dashboard button is not clicked by this
runner.
