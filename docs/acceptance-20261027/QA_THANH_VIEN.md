# Q&A theo thành viên

## Phan Hoài Tân — Device

1. **Vì sao servo không chứng minh gram?** Servo chỉ quay cửa 800 ms; không có load cell/HX711
   trong cycle hiện tại. ACK completed là chu kỳ điều khiển, không phải khối lượng hạt.
2. **Chống lệnh trùng thế nào?** `requestId` + ring dedup; retained cmd bị bỏ; không auto-retry.
3. **Mất WiFi giữa lúc xả?** Servo vẫn đóng theo `tick()`; outbox gửi lại sau; không publish trong
   cửa sổ mở→đóng.
4. **Wokwi khác hardware gì?** RTC giả lập chạy chậm, không có tải cơ khí/nguồn thật; phải đo thật.

## Dương Minh Nghĩa — Network/Middleware

1. **TLS/auth/ACL?** 8883 TLS bắt buộc; feeder01 chỉ ghi 4 uplink/read cmd; nodered chỉ read
   uplink/write cmd; không anonymous.
2. **Retain?** status/telemetry retained; **cmd không bao giờ retained**; retained cũ bị bỏ.
3. **Timeout xử lý sao?** Là UNKNOWN, không hủy/không retry; ACK muộn thành
   completed_after_timeout; operator resolve UNKNOWN.
4. **Schedule?** UTC crontab 00:00/11:00 → 07:00/18:00 VN; laptop tắt thì mất cữ, không xả bù.

## Đỗ Hoàng Anh Khoa — Application/Docs

1. **Vì sao `—`?** Không có HX711; `dispensed_g=NULL`; UI hiển thị thiếu số đo, không 0 g.
2. **Port A vs Port B?** Port A aggregate ngày/giờ, không schema; Port B ledger từng cữ + source,
   chưa làm.
3. **Production khác testbed?** Production DB 2/2: `mvq8kebbsuvpi6` completed (gram NULL) và
   `mvq8hfzp9nc8rt` rejected/expired; flow final 3012a90f sau khi gỡ shim `b36d0c10…`. Testbed
   row 1 cữ 9 g là stage, không phải production.
4. **Bằng chứng tin cậy?** Log/JSON/ảnh gốc; trial 109/109; Wokwi testbed 30/30; production row
   chưa có nếu tunnel/device chưa lên.

## Câu hỏi chéo

- **Ai bấm nút?** Demo production do Control/người dùng bấm; không auto-inject giả.
- **Nếu dashboard offline?** Không bấm; kiểm tra status >45 s/telemetry >15 s bị chặn.
- **Nếu tunnel chết?** Không có device online → không feed; ghi blocker, DB giữ nguyên.
- **Nếu hỏi gram thật?** Trả lời chưa có; chỉ có ước tính mức hạt và testbed.
