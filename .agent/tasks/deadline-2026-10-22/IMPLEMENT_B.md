# IMPLEMENT — Checkpoint B: firmware V2 + flow MyPet (triển khai, chưa E2E)

**Ngày:** 19/10/2026. Đọc cùng `IMPLEMENT_AUDIT.md` (contract) và chạy sau khi user resume Docker.

## Đã làm và đã xác minh

| Việc | Kết quả |
|---|---|
| Runtime Node-RED (read-only) | `iot-nodered` Up 47h healthy, `:1880` HTTP 200, adminAuth còn bật. `flows.json` = 14 nodes, đúng 1 tab `flow_01` coursework, broker `test.mosquitto.org:1883` clientid `iotmypet27-nodered-01`, sub `testtopic/weathervue/#`. **Chưa có flow MyPet trong runtime — đúng như dự kiến.** Dashboard `node-red-dashboard@3.6.6` trong `/data`. Không đọc/sửa secret nào. |
| T0 CLI↔broker | **PASS**: `mqttx sub iotmypet27/debug/#` nhận đúng payload pub từ terminal khác qua `test.mosquitto.org:1883`. Log: `evidence/W05/cli-t0-debug-20261019.log`. |
| Firmware V2 | `firmware/pet_feeder_esp32/src/main.cpp` viết lại: giữ 100% logic W2 (ngưỡng, debounce, FEED/FAULT, servo 800 ms, serial h/x) + Wi-Fi `Wokwi-GUEST`, NTP, MQTT (ArduinoMqttClient), telemetry 5 s retained, event, birth/LWT, sub `cmd` QoS1, `requestId` dedup 20 ID, expiry `ttlMs` 30 s, ACK accepted/completed/rejected+reason, `timeSync` flag. Lệnh local (nút FEED) vẫn chạy, phát event `feed_completed` với `local-N`. **Cấm retained trên `.../cmd`** (mqtt-out flow cũng `retain:false`; firmware không publish retained nào ngoài telemetry/status). |
| `platformio.ini` | Thêm `arduino-libraries/ArduinoMqttClient` + `bblanchon/ArduinoJson`. |
| Build | **PASS** exit 0: RAM 14,2%, Flash 60,4%. Log `evidence/W05/pio-run-20261019-v2.log`. Sửa 1 lỗi API: ArduinoMqttClient dùng `beginWill/print/endWill`, không có `setWill`. |
| Lint | exit 0, 1 info cũ (undocumented part, giống W2). |
| Slice `simulation/wokwi_v2/` | `sketch.ino` (≡ main.cpp mới), `diagram.json` (giữ nguyên mạch W2), `libraries.txt` (3 lib), `README.md` (cách chạy browser). `simulation/wokwi_week2/` không đụng. |
| Flow MyPet | `nodered/mypet-flow.json` (38 nodes, tab riêng `MyPet`, wires kiểm tra OK): 4×mqtt-in (telemetry/event/ack/status, QoS1) → json → function; gauge + chart mức hạt; nút manual + test-schedule + 2 cron 07:00/18:00 → build-cmd (`requestId`, `issuedAt`, `ttlMs` 30000, pending trong flow context) → mqtt-out `.../cmd` **retain false**; sweep 5 s đánh timeout ACK 10 s; toast low-food/sensor-fault; template lịch sử 30 dòng. Broker riêng clientid `iotmypet27-nodered-02`. **Mới chỉ là file export — chưa import vào runtime.** |

## Chưa chạy (Not run) và cách đóng

| Việc | Blocker | Cách đóng (ai làm) |
|---|---|---|
| M-01..M-07: Wokwi firmware ↔ broker (telemetry thật, cmd→ACK, busy/fault/low/duplicate/expired/malformed, reconnect) | `wokwi-cli` cần `WOKWI_CLI_TOKEN` (env hiện không có; log lỗi đã lưu `evidence/W05/wokwi-run-20261019-token-missing.log`) | **User** chọn 1 trong 2: (a) `export WOKWI_CLI_TOKEN=<token>` trong terminal rồi báo Implement chạy; (b) tự chạy browser theo `simulation/wokwi_v2/README.md` (~5 phút) trong khi Implement sub `iotmypet27/feeder01/#` — không dán token vào chat, không commit token |
| T1 Node-RED↔broker | Chờ import flow MyPet | Import ở checkpoint C (xác nhận với Control trước khi deploy tab mới vào container coursework) |
| C/D: import flow, dashboard `/ui`, E2E hai chiều | Phụ thuộc M-tests pass | Sau M-01..M-04 pass |

## Hai điểm lệch khỏi audit, báo Control

1. **Expiry khi chưa sync NTP:** audit viết “từ chối lệnh từ xa nếu chưa sync giờ”. Implement chuyển thành: vẫn chấp nhận (dedup + single-flight + timeout Node-RED 10 s còn hiệu lực) nhưng ACK gắn `"timeSync":false`. Lý do: NTP trong Wokwi chưa kiểm chứng; từ chối cứng có nguy cơ demo chết toàn phần. Nếu M-test cho thấy NTP sync ổn định → siết lại thành reject (1 dòng code).
2. **D-BROKER/D-LIB dùng giá trị đề xuất mà chưa có chốt Control:** broker `test.mosquitto.org:1883` plaintext (T0 đã pass), lib ArduinoMqttClient (build pass). Đổi sang TLS/HiveMQ Cloud/PubSubClient vẫn kịp trước khi import flow — báo Control xác nhận hoặc bác trong lượt tới.

## Files (snapshot B-post + SHA256SUMS)

- `firmware/pet_feeder_esp32/src/main.cpp` (`1dec4446…`), `platformio.ini` (`ea3559e4…`)
- `simulation/wokwi_v2/{sketch.ino,diagram.json,libraries.txt,README.md}`
- `nodered/mypet-flow.json` (`8f6eadb1…`, 38 nodes)
- `evidence/W05/{pio-run, wokwi-lint, cli-t0-debug, wokwi-run-token-missing, cli-m1-feeder-empty}-20261019*.log`
- Pre-B: `.agent/tasks/deadline-2026-10-22/snapshots/B-pre/`; post-B: `.../B-post/SHA256SUMS`

## Cần từ user/Control để đi tiếp

1. Chốt (hoặc bác) D-BROKER / D-LIB / D-TTL trong audit.
2. Cấp đường chạy Wokwi: token qua env của user, hoặc user tự chạy browser slice V2 theo README rồi báo giờ chạy để đối chiếu log broker.
3. Cho phép import tab `MyPet` vào container `iot-nodered` (tab riêng, không sửa `flow_01`) — sau khi M-01..M-04 pass.
