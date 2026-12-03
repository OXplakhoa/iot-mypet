# Báo cáo đêm 02/12 → sáng 03/12

## Đã xong

| Giai đoạn | Kết quả đêm qua | Bằng chứng |
|---|---|---|
| 1. ESP32 | Firmware chính đã chuyển sang phần cứng thật: chân 27/5, servo qua PCA9685. Implement 2 vòng (Sonnet), review Opus **PASS WITH INFO, 0 lỗi nặng** | `work/fw-port-20261202-r2/`, `REVIEW_FW_PORT_R2.md` |
| 2. MQTT + EMQX | **ESP32 thật vào Wi-Fi, kết nối EMQX Cloud (TLS), đồng bộ giờ NTP** | `evidence/fw-port-20261202/serial-r2-boot.log` |
| 3. Node-RED | Bản thử (stage, cổng 1881) chạy EMQX: dashboard thấy máy, bấm cho ăn được | Mục 02–03/12 trong `SOURCE_OF_TRUTH.md` |
| 4. MongoDB | Atlas ghi đúng lệnh, chu kỳ, mức hạt; nhãn **MOCK** giữ nguyên | như trên |
| 5. Test lỗi (thiết bị giả) | Bấm đúp → 1 lệnh. Máy mất kết nối → nút khoá. Mất kết nối giữa chừng → ghi `timeout`, hiện "Chưa rõ kết quả" | như trên |

## Chưa làm (cần bạn ngồi cạnh, thứ 5)

1. **Cắm adapter, xem servo quay bằng firmware mới:**
   - Khi khởi động, servo về 0° một lần.
   - Mỗi 5 giây servo không được giật.
   - Một lần cho ăn từ dashboard tới máy thật.
2. **Giai đoạn 5 với máy thật:** rút Wi-Fi hoặc USB giữa lúc cho ăn.
3. **Chạy lịch 07:00/18:00 trên stage,** rồi chuyển production. Production cần bạn duyệt.

## Lưu ý

- Agent "Kimi K3" thật ra chạy qua công cụ **opencodex** đang chạy nền trên máy bạn (cài 21/11). Mình không xác minh được model nào đã chạy, nên đã ngừng dùng. Nếu bạn không nhớ đã cài opencodex, nên kiểm tra lại.
- DeepSeek qua `pi` không trả kết quả. Lần sau mình chạy nó ở chế độ chờ, không chạy nền.
- File Wi-Fi `firmware/pet_feeder_esp32/src/secrets.h` chỉ nằm trên máy, **không lên GitHub**.
- Mật khẩu EMQX vẫn đang yếu (`nodered` có quyền gửi lệnh cho ăn). Nên đổi trước buổi demo.
- Chưa commit/push gì.
