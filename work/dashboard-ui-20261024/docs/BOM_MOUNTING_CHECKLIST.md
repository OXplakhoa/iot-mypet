# BOM mounting checklist — trạng thái: KÍCH THƯỚC ĐỀ XUẤT, CHƯA XÁC MINH

Ngày: 19/10/2026. Quy tắc bằng chứng của workspace cấm ghi kích thước/số lượng
chưa đo thành "đã chốt". Vì vậy mọi con số dưới đây ở trạng thái "đề xuất" cho
tới khi phép đo tương ứng được ghi log. Đây là ranh giới bằng chứng, không phải
phỏng đoán: không dùng bất kỳ dòng nào để đặt hàng trước khi đo xong.

## Vị trí gá (mỗi vị trí chỉ chốt fastener sau khi có bản vẽ layout lỗ/độ dày)

| Mã | Vị trí | Phép đo bắt buộc | Chủ sở hữu + hạn |
|---|---|---|---|
| M-ESP | Bo ESP32 DevKit 30 chân | Tâm lỗ bo theo đúng biến thể đã mua (thước kẹp), chiều cao trụ cách | User đo khi nhận bo, trước 21/10 |
| M-HCSR | HC-SR04 trên nắp hộp | Tâm 4 lỗ module, độ dày nắp, chiều cao từ mặt cảm biến tới mặt hạt đầy/cạn | User đo, trước 21/10 |
| M-SERVO | Tai servo + horn MG996R | Khoảng lỗ tai, ren vít tai, vít horn đi kèm đúng biến thể (đọc ký hiệu trên túi) | Đối chiếu khi mua, trước 21/10 |
| M-GATE | Cửa xả + tay đòn | Hành trình mở/đóng, khe hở mép cửa, điểm bắt horn, góc servo thực (video Wokwi V2) | Implement trích từ M-test, 20/10 |
| M-HOP | Phễu/hộp 2–2,5 kg | Kích thước trong, góc phễu, đường kính miệng xả, cỡ hạt lớn nhất (cân + thước kẹp) | User đo hạt thật, trước 20/10 |
| M-BOWL | Khay/chén tháo rửa | Đường kính, chiều cao, khe rơi từ cửa xả | User đo, trước 21/10 |
| M-BOX | Vỏ che mạch | Bao bo + nguồn + dây (đo sau khi chốt đi dây), lỗ thoát nhiệt, lỗ luồn dây | Sau khi chốt M-ESP + M-PWR |
| M-PWR | Adapter 5V3A + jack DC | Chuẩn jack (đang dự trù 5,5×2,1mm — xác minh bằng ký hiệu trên adapter khi mua), sơ đồ chung GND | Đối chiếu khi mua |

## Quy tắc ghi BOM chi tiết (áp dụng khi đo xong, không áp dụng trước)

- Fastener ghi `M3 × [chiều dài sau đo]` — con số chỉ điền sau khi có độ dày vật liệu + chiều cao trụ cách; cấm copy M3 cho mọi vị trí.
- Mỗi dòng BOM ghi đủ: quy cách, mã vị trí gá, SL lắp / SL dự phòng / quy cách đóng gói / SL cần mua, phụ kiện đã kèm (tránh tính trùng), đơn giá + nguồn + ngày báo giá.
- Giá 24/09 trong baseline là tham khảo lịch sử; giá nộp bài lấy từ ảnh giỏ hàng có ngày.

## Follow-up đã xếp lịch (không chờ E2E)

1. 20/10 — Implement đối chiếu M-GATE/M-HOP với log M-test; user báo số đo hạt.
2. 21/10 — Đủ số đo M-ESP/M-HCSR/M-SERVO/M-BOWL/M-PWR thì bung 2 dòng gộp baseline
   ("1 gói dây/board/nút", "1 bộ vật tư cơ cấu") thành từng món có mã gá.
3. Sau E2E — Vẽ sơ đồ 3 phần (device / MQTT-server / application) ánh xạ đủ 4 tầng
   rồi mới chốt cột fastener.
