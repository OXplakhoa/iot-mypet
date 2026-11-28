# SLIDE / POSTER DRAFT — IoT MyPet #27

**11 slide + poster outline; speaker notes.** Dùng số liệu packet ngày 27/10/2026. Không claim
hardware/gram/Telegram/manual. Bản cuối cần ảnh/video thật.

## Slide 1 — Title

**IoT MyPet #27 — Máy cho thú cưng ăn theo lịch/lệnh**
- Nhóm, lớp, ngày.
- Một câu: “Từ cảm biến mức hạt đến lệnh cho ăn, ACK, lịch sử và dashboard.”
- **Speaker:** “Đề tài giải quyết việc cấp hạt khô có kiểm soát; hôm nay chúng em trình bày kiến trúc,
  bằng chứng chạy và giới hạn trung thực.”

## Slide 2 — Vấn đề & người dùng

- Người nuôi bận; cần cấp hạt theo lịch/lệnh, biết mức hạt, nhận cảnh báo.
- Một thùng/một cửa/một chén; không nhận diện từng con.
- Nỗi đau: quên cho ăn, hết hạt, lệnh lặp, mất mạng.
- **Speaker:** “Thiết kế ưu tiên an toàn và quan sát được: không xả bù khi mất lịch, không tự động
  gửi lại lệnh, không biến dữ liệu thiếu thành 0.”

## Slide 3 — Mục tiêu & phạm vi 10 tuần

- W1–W2: baseline, Wokwi, test T2.
- W3–W4: state/threshold, MQTT/TLS, ACK.
- W5–W6: Node-RED, dashboard, 4 tầng.
- W7–W8: automation, abnormal, E2E.
- W9–W10: hoàn thiện, báo cáo/demo.
- **Speaker:** “Phần bắt buộc là simulation + 4 tầng + một uplink/downlink; hardware là bonus,
  không thay thế các điều kiện này.”

## Slide 4 — Kiến trúc 4 tầng

```text
HC-SR04/nút/servo/LED → ESP32 → Wi-Fi → MQTT/TLS 8883 → Mosquitto
  → Node-RED (schedule/guard/ACK/SQLite) → Dashboard → người vận hành
```

- Tầng 1 thiết bị; tầng 2 mạng; tầng 3 broker/Node-RED/history; tầng 4 dashboard.
- Uplink telemetry/event/status; downlink cmd; ACK quay lại.
- **Speaker:** “Broker nằm giữa tầng 2/3; Node-RED là middleware, dashboard là application. Luồng
  xuống dùng QoS1 non-retained.”

## Slide 5 — Thiết bị / firmware

- ESP32, HC-SR04 D18/D19, servo D23, nút D27/D26, LED D2.
- `feed_controller` state machine; `cmd_parser` strict int; `mqtt_outbox` không chặn servo.
- Servo mở 800 ms; accepted trước, outbox xả khi IDLE; retained/duplicate bị chặn.
- **Speaker:** “Firmware không tự nhận đã đóng cửa; ACK completed chỉ là chu kỳ điều khiển. Chưa có
  HX711 nên không có số gram.”

## Slide 6 — MQTT / TLS / ACL

- Production: `iotmypet27/feeder01/{telemetry,event,status,ack,cmd}`.
- TLS 8883 + user/password + ACL; `feeder01` chỉ uplink/read cmd; `nodered` read uplink/write cmd.
- `status` retained; `telemetry` last-known; **cmd không retained**.
- Timeout = UNKNOWN; duplicate/retained không xả lại.
- **Speaker:** “ACL tách quyền thiết bị và Node-RED; không có anonymous; không expose editor.”

## Slide 7 — Node-RED / lịch / lịch sử

- Node-RED 5.0.8, production 132 node; Port A Lịch sử cân.
- Guard: online/fresh/idle/no pending/sensor; chặn lệnh khi thiếu điều kiện.
- Cron UTC 00:00/11:00 = 07:00/18:00 VN; laptop tắt thì mất cữ, không catch-up.
- History writer transaction + read-back; SQLite `commands/cycles`; NULL gram.
- **Speaker:** “Port A là aggregate ngày/giờ. Port B per-cycle + source đang Review, chưa deploy.”

## Slide 8 — Dashboard

- Mức hạt, trạng thái, độ tươi, tuổi status, ACK, nút feed, lịch sử.
- Production live: **1 cữ · — · thiếu 1**; 7 ngày **1 cữ · — · thiếu 1 · trễ 0**.
- “—” = thiếu số đo, không phải 0 g; chip/caption/mobile.
- **Speaker:** “Ảnh production live có row thật; gram `—` vì chưa có load cell.”

## Slide 9 — Bằng chứng kiểm thử

| Test | Kết quả | Nhãn |
|---|---|---|
| Wokwi testbed E2E | 30/30, 2 lần | testbed simulated |
| Real Node-RED trial | 109/109 | temp isolated |
| S3B.2 concurrency | 240/240 | test-flow isolated |
| Production live row | completed + rejected expired; DB 2/2 | Wokwi simulated + shim removed |

- **Speaker:** “Các suite không thay thế nhau; production row là Wokwi, không phải hardware.”

## Slide 10 — Production live row & shim

- `mvq8kebbsuvpi6` accepted→completed; `mvq8hfzp9nc8rt` rejected/expired (guard).
- Final flow `3012a90f…` 132 node; temporary `b36d0c10…` 133 node đã gỡ; source `b4c00740…`.
- Completed cycle gram NULL/not_reported; dashboard 1 cữ —.
- **Speaker:** “Shim chỉ để bù RTC Wokwi; đã restore và kiểm hash. Không sửa production source,
  không seed DB, không fake ACK.”

## Slide 11 — Hạn chế, bài học, việc tiếp

- Không hardware/gram/servo thật; dashboard loopback; Telegram chưa xác nhận; video/report final còn.
- Bài học: tách state/parser, outbox ngoài cửa sổ servo, NULL trung thực, timeout=UNKNOWN,
  clock simulator phải cách ly.
- Tiếp: video/demo, Review Port B, P3 mobile/contrast/range cap, hardware/measurement khi có linh kiện.
- **Speaker:** “Chúng em không claim MANUAL_PASS; các giới hạn được ghi trong packet.”

## Slide 12 — Q&A / cảm ơn

- Cảm ơn; mời câu hỏi.
- **Speaker:** “Sẵn sàng giải thích luồng MQTT, transaction history, vì sao gram là `—`, và
  production/testbed khác nhau.”

## Poster outline (A1/A0)

- Trái: problem + 4-layer diagram + pin table.
- Giữa: MQTT topic map + command/ACK sequence + guard.
- Phải: dashboard production live + testbed row + evidence numbers.
- Dưới: limitations (no hardware/grams/Telegram/manual), QR/paths (no secrets), nhóm/ngày.
- Font: Avenir/Georgia; số căn phải; “—” + chip thiếu số đo.
