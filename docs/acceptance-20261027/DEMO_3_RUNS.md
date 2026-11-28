# Kịch bản 3 lượt demo nội bộ + abnormal/alert

Mục tiêu AC-08: chạy lặp lại được, có lỗi/alert, không chỉ một lần may mắn. **Không** dùng
`INSERT`/ACK giả. Testbed và production phải ghi rõ nhãn.

## Chuẩn bị

- Testbed: `work/wokwi-e2e-20261026` (Node-RED tạm, topic `iotmypet27/testbed/feederT1`).
- Production: `work/wokwi-prod-20261027` (firmware production topic + tunnel; xem README và
  blocker tunnel).
- Token Wokwi chỉ source từ private env; không in.
- Trước mỗi lượt ghi: flow hash, DB count, thời điểm, người bấm.

## Lượt 1 — happy path (testbed, đã có PASS)

1. Chạy stage Node-RED + broker/testbed theo README.
2. Chạy Wokwi testbed; chờ `status online` + telemetry tươi.
3. Bấm **Cho ăn ngay** (nguồn `manual`).
4. Kỳ vọng: accepted → completed, 1 command/1 cycle, `dispensed_g NULL`,
   `mass_status not_reported`, UI history 1 cữ, `—` gram.
5. Lưu serial/observer/DB/UI. Evidence mẫu:
   `work/wokwi-e2e-20261026/evidence/wokwi-cycle-20261027-1005-align-final.json` (30/30).

## Lượt 2 — alert/low-food + abnormal sensor

1. Chạy lại cùng testbed; đặt HC-SR04 distance > 20 cm (level < 20%).
2. Chờ event `low_food_enter`; dashboard hiện cảnh báo; **không** bấm feed nếu level ≤5%.
3. Nhấn nút FAULT hoặc gửi `x` qua Serial để toggle sensor fault; kiểm tra state FAULT/LED và
   dashboard hiện sensor invalid, **không** hiện 0% giả.
4. Phục hồi (`x` lần nữa), chờ telemetry valid; bấm feed một lần; kỳ vọng completed nếu level >5%.
5. Lưu ảnh toast/event + serial + DB. Không sửa ngưỡng trong lúc chạy.

## Lượt 3 — duplicate/reconnect/retry guard

1. Chạy testbed, gửi một lệnh; trong lúc pending/hoặc sau completed, gửi lại **cùng requestId**
   (dùng script/debug của harness, không sửa production).
2. Kỳ vọng: firmware trả `duplicate` (hoặc Node-RED chặn khi pending); **không** có cycle thứ hai,
   không có row thứ hai.
3. Ngắt Wi-Fi/MQTT ngắn (nếu harness hỗ trợ), reconnect; kiểm tra status online lại, lệnh cũ
   không chạy lại, retained cmd không kích hoạt.
4. Ghi DB count trước/sau; kết luận PASS/FAIL và lỗi còn mở.

## Production (đã xảy ra 12:21 — KHÔNG rerun)

1. Control đã dùng Wokwi simulated device trên production topics; temporary production-flow
   clock-align shim `b36d0c10…` (133 node) để bù RTC Wokwi, sau đó gỡ và restore `3012a90f…` (132).
2. Kết quả thật: `mvq8kebbsuvpi6` accepted→completed; `mvq8hfzp9nc8rt` rejected/expired (guard);
   DB 2 commands/2 cycles; completed cycle `dispensed_g NULL`, `mass_status not_reported`;
   dashboard Hôm nay **1 cữ · — · thiếu 1**.
3. Evidence: `evidence/PRODUCTION_DEMO_ROW_20261027.json`,
   `evidence/portA-production-live-20261027.jpg` (SHA-256 `cd7cf107…`).
4. Không rerun live; không hardware/grams; không seed DB.

## Bằng chứng mỗi lượt

| Thứ | Lưu |
|---|---|
| 1 | Ảnh/video dashboard trước–sau |
| 2 | Serial log Wokwi (không chứa token/password) |
| 3 | Observer JSONL / broker log |
| 4 | DB query read-only + counts |
| 5 | requestId, timestamp, flow hash, người chạy |
