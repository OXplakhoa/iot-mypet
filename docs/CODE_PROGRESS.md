# Nhật ký tiến độ code — IoT Pet Feeder #27

**Lưu trữ lịch sử đến 22/09/2026.** Nhật ký đang dùng từ 24/09/2026 là `.agent/tasks/iot-pet-feeder/STATUS.md`; không cập nhật hai file song song.

File này là cầu nối giữa session Pi và thread làm PowerPoint/DOCX. Chỉ ghi kết quả đã quan sát hoặc đã chạy thật. Không chuyển kết quả dự kiến thành kết quả đạt.

## Trạng thái gần nhất

- Ngày cập nhật: 22/09/2026
- Giai đoạn: chuyển prototype Tuần 2 sang project Wokwi local
- Source code chính: `firmware/pet_feeder_esp32/src/main.cpp`
- Trạng thái build local: chưa chạy
- Trạng thái Wokwi CLI: chưa chạy
- MQTT/HiveMQ: chưa triển khai

## Đã hoàn thành

- Tạo cấu trúc PlatformIO và `wokwi.toml`.
- Sao chép nguyên trạng firmware và `diagram.json` từ prototype Tuần 2.
- Kiểm tra `diagram.json` là JSON hợp lệ.
- Kiểm tra source và diagram trong project local khớp bản Tuần 2 tại thời điểm chuyển đổi.

## Kết quả kiểm thử đã xác nhận

Chưa có ca T2-01 đến T2-07 nào được xác nhận Pass bằng Wokwi local/CLI.

## Bằng chứng

Chưa có log, ảnh hoặc video từ Wokwi local/CLI.

## Vấn đề còn lại

- Máy chưa có lệnh `pio`.
- Máy chưa có lệnh `wokwi-cli`.
- Chưa thiết lập `WOKWI_CLI_TOKEN`.

## Việc tiếp theo

1. Thiết lập PlatformIO Core và Wokwi CLI.
2. Build firmware.
3. Lint sơ đồ.
4. Kiểm tra banner Serial và lệnh `h`, `x`.
5. Chạy T2-01 đến T2-07 và lưu bằng chứng.

## Mẫu cập nhật sau mỗi buổi code

### YYYY-MM-DD — Tên mốc

- Thay đổi:
- Lý do:
- Lệnh/test đã chạy:
- Kết quả quan sát:
- File bằng chứng:
- Rủi ro hoặc lỗi còn lại:
- Nội dung có thể đưa vào slide tuần:
