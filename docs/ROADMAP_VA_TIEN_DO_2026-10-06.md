# Roadmap và tiến độ đối chiếu ngày 06/10/2026

Nguồn: workbook giảng viên, sheet `Kế hoạch 10 tuần - 60h` và `Rubric 100 điểm`, đọc trực tiếp ngày 06/10; source/config hiện hành, STATUS/REVIEW, bảng T2, báo cáo grill và kiểm tra MQTT ngày 04/10. Không chạy lại mô phỏng hoặc dịch vụ mạng trong lượt đối chiếu này. Các tuần là mốc kế hoạch môn học; chưa có ngày bắt đầu học kỳ trong nguồn để đổi thành hạn lịch cụ thể.

| Tuần | Mục tiêu theo thầy | Sản phẩm/bằng chứng |
|---|---|---|
| 1 | Bài toán, phạm vi, kiến trúc | Problem Statement, use case, BOM dự kiến, sơ đồ 4 tầng, phân công |
| 2 | Mô phỏng tầng thiết bị | Project V1, wiring, input/output chạy; M1 Device Prototype |
| 3 | Firmware ổn định | V2, source, calibration/filter/timer/state, test Input → Processing → Output |
| 4 | Kết nối mạng | Topic/payload, publish telemetry/event, subscribe command, reconnect; M2 uplink/downlink |
| 5 | Middleware xử lý | Flow/export Node-RED, ít nhất một rule, threshold/scheduler/state, log và command xuống |
| 6 | Ứng dụng | Dashboard/app hoạt động, điều khiển/cảnh báo từ xa; M3 đủ bốn tầng |
| 7 | Rule và lỗi | Ít nhất hai automation rules và một abnormal/alert scenario, test evidence |
| 8 | Tích hợp đầu cuối | Hai chiều input → app và app → actuator chạy ổn định; M4 E2E |
| 9 | Kiểm thử, chuẩn hóa tài liệu | Test report, sơ đồ/wiring/topics cuối, source, flow, video draft; không tăng scope lớn |
| 10 | Nghiệm thu | Regression, live demo, simulation/source/báo cáo/video/slide, Q&A từng thành viên |

Thời lượng kế hoạch: 6 giờ/tuần/sinh viên, tối thiểu 60 giờ. Simulation, đủ bốn tầng và uplink/downlink là điều kiện Pass. Hardware là bonus tối đa 5 điểm. HX711 là đề xuất nâng cấp của nhóm, không phải điều kiện riêng bắt buộc trong dòng đề tài 27.

## Trạng thái hiện tại

- Tuần 1 có tài liệu thiết kế, kiến trúc, use case và BOM dự kiến; phân công/chi phí thực mua cần nhóm xác nhận.
- Tuần 2 có build/lint/run và 7/7 ca Serial theo CSV/log 25/09. Người dùng đã quan sát servo/LED đúng trên Wokwi 27/09. Chưa có clip/ảnh lưu trong `evidence/` để đóng đầy đủ phần minh chứng actuator của review.
- Tuần 3 có state IDLE/FEEDING/FAULT, debounce, timeout và ngưỡng mức hạt trong firmware cũ; chưa có checkpoint V2/calibration-filter/test sát ngưỡng riêng được xác nhận. Không gọi toàn bộ W3 đã hoàn thành.
- Source hiện hành chỉ include ESP32Servo; platformio chỉ khai báo dependency này. Chưa có HX711 hoặc Wi-Fi/MQTT trong project. Chưa có flow Node-RED/dashboard trong workspace; ca mạng đầu cuối Not run. Kiểm tra local ngày 04/10 không thấy dịch vụ Node-RED/MQTT mặc định chạy; không suy rộng sang cloud/máy khác chưa cung cấp.
- Có `docs/GRILL_KET_HAT_2026-09-27.md`: phân tích và đề xuất về kẹt/nguồn, có cập nhật thông tin do session grill ghi nhận; chưa là thử cơ khí, cân hạt hoặc đo điện. Báo cáo chưa thay thế quyết định control hoặc ngưỡng khẩu phần thực tế.
- Quyết định thiết kế đang giữ: ESP32, một thùng 2–2,5 kg, một chén cấp lượng tổng, lịch Node-RED, không xả bù, không thêm lịch cục bộ và không cắt nguồn/dây để ép dự toán.

## Đề xuất ưu tiên để tiếp tục

1. Hoàn thiện W3 cơ sở: giữ snapshot W2, đối chiếu logic cũ và thử sát ngưỡng/timeout/FAULT/chống lặp; lưu video ngắn FEED + FAULT cho bộ nộp. Không bắt đầu lại toàn bộ W2.
2. Tiếp W4: chốt topic/payload và requestId/thời hạn/kết quả lệnh, kết nối Wi-Fi + MQTT/TLS, chứng minh telemetry lên và command/ACK xuống; thử lệnh trùng, reconnect và không xả lại. Không lưu credentials trong source.
3. W5–W6: Node-RED nhận telemetry, tạo feed command theo lịch, xử lý ít nhất một rule, ghi log; dashboard hiện dữ liệu/thời điểm và gửi lệnh. Bản đầu lịch chỉ ở Node-RED, không tự bù cữ lỡ.
4. Sau luồng bắt buộc hoạt động, thêm HX711 từng slice và thử hạt/cơ khí/nguồn song song khi có dụng cụ. Không dùng số mô phỏng hoặc mốc kỹ thuật trong grill làm khẩu phần cho mèo.

Đây là khuyến nghị control ngày 06/10, chưa phải việc triển khai đã chạy. Người dùng tiếp tục tự chuyển prompt cho implement/review; control cập nhật nguồn chung theo kết quả có bằng chứng.
