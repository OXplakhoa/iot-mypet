# Outline báo cáo / slide / poster

## Báo cáo (10–15 trang)

1. **Bài toán & phạm vi**: cho ăn theo lịch/lệnh, xem mức hạt, cảnh báo; một thùng/một chén;
   không nhận diện từng con; không hứa gram nếu chưa có cân.
2. **Kiến trúc 4 tầng**: sơ đồ `KIEN_TRUC_4_TANG.md`; vai trò ESP32, TLS MQTT, broker/Node-RED,
   dashboard.
3. **Thiết bị**: pin, state machine, parser, outbox, guard; Wokwi vs hardware.
4. **MQTT contract**: 5 topic production, QoS/retain, requestId/ACK, duplicate/retained/timeout.
5. **Middleware**: Node-RED guard online/fresh/pending, schedule UTC 00:00/11:00 = 07:00/18:00 VN,
   timeout = UNKNOWN, history writer.
6. **Ứng dụng**: dashboard, Port A history aggregate, production live 1 cữ/—, NULL gram.
7. **Kiểm thử**: bảng test/evidence; Wokwi testbed 30/30, S3B.2 240/240, real Node-RED trial
   109/109; production DB 2/2 (completed `mvq8kebbsuvpi6`, rejected/expired `mvq8hfzp9nc8rt`).
8. **Abnormal/alert**: low food, sensor fault, duplicate/reconnect, timeout.
9. **Hạn chế**: không hardware/gram/NTP thật; dashboard loopback; tunnel chưa có; Telegram chưa
   xác nhận; production row đã có nhưng từ Wokwi simulated device + shim clock-align.
10. **Bài học & việc tiếp**: tunnel/device, HX711, Port B, hardware anti-jam.

## Slide (10–12)

1. Title + nhóm.
2. Vấn đề/người dùng.
3. Mục tiêu + phạm vi (1 thùng/1 chén).
4. Kiến trúc 4 tầng.
5. Thiết bị + pin.
6. MQTT topic/lifecycle.
7. Node-RED guard/schedule/history.
8. Dashboard (ảnh production live 1 cữ; testbed row riêng, ghi rõ nhãn).
9. Demo/evidence (một ảnh serial/ACK, một ảnh DB).
10. Abnormal/alert.
11. Hạn chế + bài học.
12. Q&A/thanks.

## Poster A1/A0

- Trái: problem, 4-layer diagram, device pin table.
- Giữa: MQTT map + command/ACK sequence.
- Phải: dashboard screenshots, evidence numbers, limitations.
- Footer: source paths/QR (không chứa token/credential), ngày, nhóm.

## Quy tắc số liệu

- Ghi rõ **testbed / production / simulation / hardware**.
- `dispensed_g NULL` → hiển thị `—`/“thiếu số đo”; không đổi thành 0.
- Không dùng 9 g của fake device cũ; chỉ dùng row thật có nguồn.
