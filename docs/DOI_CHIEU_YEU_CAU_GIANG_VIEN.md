# Đối chiếu yêu cầu giảng viên — Đề tài 27

> **Cập nhật 04/12/2026:** phần kiến trúc, topic MQTT và đấu dây hiện hành nằm ở `docs/KIEN_TRUC_4_TANG_HIEN_TAI.md` (EMQX Cloud, Node-RED Dashboard A2, PCA9685). Nội dung dưới đây là bản cũ, giữ để đối chiếu.


Nguồn đối chiếu: `references/Danh_sach_58_de_tai_IoT_Ke_hoach_10_tuan_60h.xlsx`, tải từ liên kết OneDrive của giảng viên ngày 19/09/2026.

## Yêu cầu riêng của đề tài 27

- Tên đề tài: Máy cho cá/gà/thú cưng ăn.
- Bài toán: cho ăn theo lịch hoặc lệnh và cảnh báo thức ăn sắp hết.
- Input: HC-SR04; cảm biến nhiệt độ là tùy chọn.
- Output: servo hoặc stepper để xả hạt.
- Kết nối: ESP32, Wi-Fi và MQTT.
- Middleware: MQTT Broker và Node-RED Scheduler.
- Application: Home Assistant, Blynk, Telegram Bot hoặc nền tảng tương đương.
- Logic bắt buộc: lịch/lệnh làm servo chạy; mức thức ăn thấp tạo cảnh báo.
- Demo nghiệm thu: command và lịch đều tạo được chu kỳ xả định lượng.
- Simulation bắt buộc; phễu hạt mini bằng phần cứng là bonus.

## Kiến trúc 4 tầng đã hiệu chỉnh

| Tầng | Thành phần của đề tài 27 | Trách nhiệm |
|---|---|---|
| 04 Application | FlowFuse Dashboard; Telegram tùy chọn | Hiển thị mức hạt/trạng thái/lịch sử, gửi yêu cầu cho ăn, nhận cảnh báo |
| 03 Middleware | HiveMQ Cloud MQTT Broker; Node-RED | Điều phối bản tin, lịch, rule, kiểm tra lệnh, log và command trả xuống |
| 02 Network | Wi-Fi/Internet; MQTT over TLS | Môi trường truyền và giao thức truyền thông |
| 01 Sensing/Physical — Device/Perception | ESP32, HC-SR04, nút nhấn, servo | Đọc input, xử lý biên, điều khiển cửa xả, gửi trạng thái và ACK |

ESP32 thuộc Tầng 1 vì trực tiếp giao tiếp cảm biến và actuator. MQTT Broker thuộc Tầng 3; MQTT ở Tầng 2 là giao thức truyền. Hai chiều cần chứng minh:

- Uplink: HC-SR04 → ESP32 → MQTT → Broker/Node-RED → Dashboard.
- Downlink: Dashboard hoặc Scheduler → Node-RED/Broker → MQTT → ESP32 → Servo.
- Phản hồi: ESP32 gửi ACK/trạng thái ngược lên sau khi tiếp nhận hoặc kết thúc chu kỳ.

## Deliverable bắt buộc

- Source ESP32.
- Sơ đồ kiến trúc 4 tầng có luồng hai chiều.
- Wiring/circuit Wokwi hoặc mạch thật.
- Node-RED flow/export.
- MQTT topic map và payload mẫu.
- Dashboard hoặc tích hợp điều khiển/cảnh báo từ xa.
- Simulation hoạt động.
- Video demo bình thường và ít nhất một cảnh báo/lỗi.
- Báo cáo kỹ thuật.
- Slide/poster có bài toán, kiến trúc, mô hình và kết quả.

## Deliverable tuần 1 và trạng thái

`docs/WEEK1_BASELINE.md` hiện có Problem Statement, Use Case, BOM dự kiến với số lượng/đơn giá/thành tiền/vai trò, mô hình chức năng và bảng phân công **đề xuất**. Kiến trúc 4 tầng V1 có trong tài liệu đó và PowerPoint V10.2. Giá BOM chưa được xác nhận theo giỏ hàng ngày mua; phân công cần nhóm chốt. Đây là deliverable thiết kế, không phải bằng chứng simulation đã đạt.

## Milestone bắt buộc

- W2: Simulation có input thay đổi và output phản ứng.
- W4: Connected Device có uplink và downlink.
- W6: đủ bốn tầng.
- W8: End-to-End ổn định.
- W10: Final demo và bộ tài liệu đầy đủ.

## Ghi chú hướng dẫn trực tiếp cho tuần 3

Theo hướng dẫn trực tiếp của giảng viên do nhóm cung cấp, tuần 3 cần mô tả “người dùng sẽ dùng hệ thống thế nào”, đồng thời so sánh các bộ điều khiển và cảm biến khác nhau. Nhóm được phép dùng nhiều cảm biến khi có lý do kỹ thuật. Quyết định cuối phải thể hiện tư duy kỹ sư: chi phí thấp nhưng đạt hiệu quả và chất lượng cần thiết. Nội dung triển khai chi tiết được ghi trong `docs/TUAN_3_NGUOI_DUNG_VA_LUA_CHON_KY_THUAT.md`.

## Điều kiện Pass và điểm cộng

Điều kiện Pass là simulation hoạt động, đủ bốn tầng và có ít nhất một uplink cùng một downlink/remote interaction. Phần cứng thật không bắt buộc; prototype tương ứng simulation được cộng tối đa 5 điểm và không thay thế các yêu cầu bắt buộc.
