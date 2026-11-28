# Production-topic Wokwi — live row completed 27/10/2026

**Status:** live production row **DONE** at 12:21 +07. Do **not rerun** this demo. No production
flow/config edit remains: final `/data/flows.json` = `3012a90f…`, 132 nodes, no clock-align node.
Production DB = **2 commands / 2 cycles**: one completed `mvq8kebbsuvpi6`, one rejected
`expired` `mvq8hfzp9nc8rt` retained as guard evidence. Production source `main.cpp` remains
`b4c00740…`; temp Wokwi build deleted; tunnel closed.

## Live result

| Item | Value |
|---|---|
| Device | Wokwi simulated ESP32, production topics `iotmypet27/feeder01/*` |
| Completed request | `mvq8kebbsuvpi6`, accepted → completed, `reason=ok` |
| Rejected request | `mvq8hfzp9nc8rt`, `rejected/expired` (guard evidence) |
| Completed cycle | `dispensed_g=NULL`, `mass_status='not_reported'`, no HX711 |
| DB | 2 commands / 2 cycles |
| Dashboard | Hôm nay `1 cữ · — · thiếu 1`; 7 ngày `1 cữ · — · thiếu 1 · trễ 0` |
| Final flow | `3012a90f6875d0fafb9f402335308a8d990c89e772f8a867e0fb9b43cf24de7b`, 132 nodes |
| Temporary shim | `b36d0c106d808bd9114ee708ecec0ebb0388d3b2f64222601fceeff390527cdb`, 133 nodes, `prod-clock-align`, **restored** |
| Screenshot | `evidence/portA-production-live-20261027.jpg`, SHA-256 `cd7cf107…` |
| Source evidence | `evidence/PRODUCTION_DEMO_ROW_20261027.json` |

The shim was a temporary production-flow clock-align for Wokwi's RTC; it was removed and the final
flow hash re-checked. Production firmware source was not changed. This is a **simulated device**
result, not hardware, not grams.

## Historical preparation (kept for audit, not to rerun)

At 12:11 the production DB was 0/0 and a live run was blocked by tunnel availability. The prep
scripts below were built as a fallback; the live run that produced the row used Control's
`feeder-prod-56329` build plus the temporary flow shim, not these scripts. The temp build is deleted.

- `prepare-production-wokwi.mjs` — copies production firmware to a private temp tree, injects CA +
  `feeder01` credential from private runtime, preserves production topics. Credentials never enter
  argv/stdout/log; temp tree mode 0700/0600. Optional `--wokwi-clock-relax`/yield are temp-only.
- `run-wokwi-prod.sh` — sources Wokwi token from private env; no token in argv/log.
- `check-production-db.sh` — read-only `node:sqlite` in `iot-nodered`; never writes.
- `evidence/tunnel-blocker.txt` — historical blocker, superseded by the live row; kept for audit.
- `evidence/production-baseline.json` — historical 0/0 snapshot at 12:11, not current state.
- `evidence/production-live-state.json` — current 2/2 live state and shim facts.

## Build validation (prep script, dummy port)

A private build with host `serveousercontent.com:4444` compiled in ~9.4 s: firmware 936,960 bytes,
SHA-256 `ca3832d687b4abb718436c10e9eeb2412a5390701929a02ea226fdbcb97bb436`; production topics
present, testbed topics absent, CA present, source hashes unchanged. The private tree was deleted.
This is only a build check; the live row above used the separate Control build.

## Limits

Do not rerun live in this slice; no production edit, no DB seed, no fake ACK, no hardware/grams
claims. A new live attempt needs a new approval, tunnel, device, and evidence path.
