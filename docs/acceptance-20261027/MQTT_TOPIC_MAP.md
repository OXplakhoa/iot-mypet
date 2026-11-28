# MQTT topic / payload map

## Namespace

- Production: `iotmypet27/feeder01/*`
- Testbed: `iotmypet27/testbed/feederT1/*` (chỉ dùng cho thử nghiệm; không trộn production)
- Debug: `iotmypet27/debug/*` (không dùng cho demo)

## Production topics

| Topic | Chiều | QoS | Retain | Payload mẫu | Ghi chú |
|---|---|---:|---|---|---|
| `iotmypet27/feeder01/telemetry` | device → NR | 1 | có (last-known) | `{"distanceCm":9.0,"levelPct":80.0,"sensorValid":true,"lowFood":false,"state":"IDLE","msgSeq":51,"uptimeS":201}` | `levelPct` là ước tính, không phải gram |
| `iotmypet27/feeder01/event` | device → NR | 1 | không | `{"event":"low_food_enter","levelPct":18.2,"msgSeq":52}` | alert/recovery |
| `iotmypet27/feeder01/status` | device → NR | 1 | **có** | `{"state":"online","uptimeS":200,"msgSeq":50}`; LWT `{"state":"offline"}` | heartbeat 30 s |
| `iotmypet27/feeder01/ack` | device → NR | 1 | không | `{"requestId":"...","status":"completed","reason":"ok","state":"IDLE","levelPct":80,"timeSync":true,"msgSeq":60}` | accepted/completed/rejected |
| `iotmypet27/feeder01/cmd` | NR → device | 1 | **không bao giờ** | `{"requestId":"...","action":"feed","source":"manual","issuedAt":1792604871985,"ttlMs":30000}` | retained cũ bị firmware bỏ |

## Lifecycle

1. Device online → retained `status online`, `telemetry` last-known.
2. Dashboard click → `fn-build-cmd` checks status online/fresh, telemetry fresh, no pending/unknown,
   sensor valid, state IDLE, level > 5%.
3. Command published QoS1 non-retained.
4. Firmware validates requestId/action/int issuedAt/ttl/timeSync/duplicate/state/sensor/level.
5. `accepted` then `completed` ACK; Node-RED updates pending/ACK; history writer writes one
   command + one cycle.
6. Timeout = **UNKNOWN**, not cancellation; late ACK handled separately; no automatic retry/resend.
7. Reconnect: duplicate requestId rejected by firmware; no second feed cycle.

## ACL

| Account | Quyền |
|---|---|
| `feeder01` | write telemetry/event/ack/status; read cmd |
| `nodered` | read 4 uplink; write cmd |
| `observer` | read `iotmypet27/#` |
| `testbed` accounts | chỉ `testbed/feederT1` |

## Bằng chứng

- Testbed E2E: `work/wokwi-e2e-20261026/evidence/wokwi-cycle-20261027-1005-align-final.json`
  (requestId `mvq3s53abdhc8v`, accepted 601 ms, completed 2 833 ms, 1 command/1 cycle).
- Production flow: `/data/flows.json` `3012a90f…`, 132 node; 4 uplink + 1 downlink MQTT node.
  Temporary clock-align shim `b36d0c10…` (133 node) was used for Wokwi RTC and removed.
- Production DB: 2 commands/2 cycles — `mvq8kebbsuvpi6` completed (`dispensed_g NULL`,
  `not_reported`), `mvq8hfzp9nc8rt` rejected/expired (guard evidence). Dashboard 1 cữ —.

## Không claim

- Không có retained command; không gửi lệnh lặp sau reconnect.
- Không có gram thật (HX711 không có trong cycle hiện tại); `dispensed_g` NULL, mass
  `not_reported`.
- Production Wokwi chưa chạy vì thiếu TCP tunnel/device.
