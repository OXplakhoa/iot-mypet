# CONTROL — Four lifecycle hooks into MyPet history writer

**Ngày:** 26/10/2026. **Phạm vi:** stage fake-MQTT test + apply hook vào `iot-nodered` thật; **không** gửi lệnh cho ăn thật.

## 1. Thay đổi

- `fn-build-cmd` thêm output 5: `{requestId, action:'pending', params:{atUtc}}`, nối `link-pending`.
- `fn-ack` thêm output 4: action `accepted|completed|rejected`, params `atUtc=pr.ackAt`; chỉ chuyển `mass`
  khi status hợp lệ và `netDeltaG` finite/null; chuyển `reason`, `accessMode`, `eventAtUtc` khi có.
- `fn-sweep` thêm output 3: mảng `{action:'timeout', atUtc}` cho từng request timeout.
- `fn-resolve` thêm output 4: `{action:'resolve', atUtc}` sau khi resolve thành công.
- Bốn `link out` -> `hist-link-in` (tab MyPet History) -> `hist-writer`. Các output cũ giữ nguyên thứ tự.

## 2. Stage fake-MQTT test

- Copy `/data` sang volume `mypet_stage_data`; broker `mypet-mqtt-stage` (Mosquitto riêng, anonymous,
  Docker network `mypet-stage-net`); Node-RED stage ở `127.0.0.1:1881`; chỉ stage mới tắt adminAuth.
- Fake device MQTT in `iotmypet27/feeder01/cmd`, out `.../ack`; trigger bằng `sched-morning` inject.
- Kết quả DB stage (sau khi dọn row chẩn đoán):
  - `mvp2gnjb31enf7`: completed, 9 g, accepted time hai bảng.
  - `mvp2h2y9s691lv`: timeout (grams/event NULL) -> resolve `resolved_unknown`; late ACK completed ->
    `completed_after_timeout` (grams NULL vì payload late ACK không có `accessMode`).
  - `mvp2jov7t3yzs8`: rejected, grams NULL.
- Không có publish nào vào broker production; broker/Node-RED thật không chạy trong lúc stage test.

## 3. Apply runtime thật

- Backup trước hook: `/Users/khoado/IoT_MyPet_backups/iot-nodered-20261026-164408-before-hooks`
  (2.431 file, 58,9 MB, manifest `4a51c3ee…`).
- `flows.json` thật: 111 -> 116 node; 3 tab; **không** có node `stage-*`/broker giả.
- Startup: `/` 200, `/ui` 200, `/settings` 401, `sqlitedb:history-db opened`, MQTT riêng TLS
  connected, không missing type. DB production vẫn **0/0**; không bấm inject/lịch; không gửi lệnh.
- Stop `docker stop --timeout 30 iot-nodered`: exit 143 sau 2,7 s, log `Stopped flows`.

## 4. Pins / evidence

- Stage flow `834cdb1a…`; stage DB after resolve `59a8fec6…`; after late ACK `e61f6659…`;
  stage log `e6eb31df…`.
- Real flows before `db866716…`; after `a0dc4678…`; backup manifest `4a51c3ee…`.
- Evidence: `CONTROL_HOOKS_EVIDENCE.json`; stage artifacts `work/hooks-stage-20261026/`.

## 5. Giới hạn

- Chưa test feed thật/MQTT production; UI thống kê chưa đọc DB; firmware/HX711/gram thật chưa có.
- Late ACK có gram cần payload `accessMode` hợp lệ; test hiện tại cố ý không có nên grams NULL.
- Stage dùng DB copy và context memory; không phải bằng chứng production load/concurrency.

## 6. Rollback

Stop `iot-nodered`; `docker cp <backup>/data/. iot-nodered:/data/`; start lại; kiểm 111-node flow cũ.
Stage containers/volume có thể xóa sau Review.

## 7. Independent Review

- `REVIEW_HOOKS.md` SHA256 `bf585a718fe8fad7ad471a56b230f9dd08d5e92e0df1865edb82d05ffd28cf57`; evidence `9e53ac5e9cc8830d3ebf3524af69aa93a62e4dde6d844f28f411634f19604751`.
- Verdict: **stage PASS + real-apply PASS** trong phạm vi đọc; delta đúng 4 function + 5 link nodes;
  output cũ giữ nguyên; DB production 0/0, broker 0 PUBLISH lịch sử, stop êm.
- 3 info: `fn-ack` debug output nhận ACK (không hại), config `test.mosquitto.org` chết có từ trước,
  broker log thiếu phiên hooks 8 giây. Không P1/P2. Production feed/UI/firmware/grams vẫn NOT TESTED.
- Stage containers/volume copy credentials đã được xóa sau Review; real containers stopped.
