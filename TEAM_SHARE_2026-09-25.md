# IoT Pet Feeder #27 — gói chia sẻ nhóm

**Cập nhật:** 25/09/2026. Đây là bản đồ nội dung gói; nhóm tự chọn việc phù hợp, chưa phân công người phụ trách.

## Mục tiêu chung

Làm máy cấp hạt khô theo lệnh hoặc lịch, ước tính mức hạt và cảnh báo gần hết. Bài nộp bắt buộc có simulation hoạt động, đủ bốn tầng IoT và ít nhất một luồng dữ liệu đi lên cùng một lệnh đi xuống. Phần cứng thật là nhánh cộng điểm sau khi mô phỏng ổn định.

Kiến trúc dự kiến: ESP32 + HC-SR04 + servo → Wi-Fi/MQTT → HiveMQ Cloud và Node-RED → dashboard. Bản đầu cấp lượng tổng vào một khay, dùng thử có người theo dõi; không nhận diện từng thú cưng. `levelPct` là mức chiều cao ước tính, chưa phải khối lượng. ACK/servo chạy chưa chứng minh số gram hạt thực sự rơi.

## Kết quả đã chạy thật — S1/Tuần 2

- Firmware tại `firmware/pet_feeder_esp32/` build thành công bằng PlatformIO; Wokwi CLI lint không báo lỗi.
- Wokwi CLI chạy được project; Serial có banner và phản hồi `h`, `x`.
- T2-01 đến T2-07 có kết quả quan sát **7/7 Pass** trong `simulation/wokwi_week2/test-cases.csv`, với log và scenario từng ca tại `evidence/W02/`. Các ca gồm mức hạt 5/15/22/24 cm, từ chối khi mức quá thấp, FAULT, một chu kỳ FEED và giữ nút FEED.
- Log FEED ghi firmware ra lệnh servo mở/đóng rồi trở về `IDLE`. Chưa có video/góc servo đo trực tiếp, cơ cấu xả thật hoặc phép cân gram. Không diễn giải kết quả này thành lượng hạt thực tế.
- Goal S1 đã archive nhưng completion auditor bị tắt. `REVIEW.md` là audit trước S1, chưa được cập nhật theo log mới; cần kiểm tra chéo độc lập.

Lịch sử chi tiết và đường dẫn bằng chứng nằm trong `.agent/tasks/iot-pet-feeder/STATUS.md`. Các log thử thiếu token trước đó vẫn được giữ làm lịch sử; dùng log `*-auto.log`, `serial-hx-20260925.log` và `T2-*-20260925.log` cho kết quả Pass. Token Wokwi không nằm trong gói; ai chạy lại Wokwi CLI cần tự cấp token trong môi trường riêng.

## Việc chung còn mở

1. Chạy lại một số ca S1 để kiểm tra chéo, quay video ngắn gồm FEED, từ chối khi hạt thấp và FAULT; cập nhật nhận xét trong `.agent/tasks/iot-pet-feeder/REVIEW.md` theo bằng chứng mới.
2. Tuần 3: hoàn thiện firmware theo user flow và test sát ngưỡng/timeout/state; tạo simulation V2 và bảng Input → Processing → Output. Chạy lại T2 sau mỗi thay đổi hành vi. Tài liệu phân tích controller/cảm biến đã có tại `docs/TUAN_3_NGUOI_DUNG_VA_LUA_CHON_KY_THUAT.md`.
3. Tuần 4: chốt MQTT topic/payload; chứng minh ESP32 gửi telemetry lên và nhận command/ACK xuống, có reconnect và không xả lại vì lệnh trùng.
4. Tuần 5–6: Node-RED xử lý lịch/rule/log; dashboard hiển thị trạng thái và gửi lệnh; lưu log/video một luồng đủ bốn tầng, hai chiều.
5. Tuần 7–10: hai rule tự động, một tình huống bất thường, demo end-to-end lặp lại, video, báo cáo và slide khớp kết quả chạy thật.

## File để bắt đầu

- `references/Danh_sach_58_de_tai_IoT_Ke_hoach_10_tuan_60h.xlsx`: brief, rubric và kế hoạch của giảng viên.
- `docs/DOI_CHIEU_YEU_CAU_GIANG_VIEN.md`: tóm tắt yêu cầu bắt buộc.
- `docs/WEEK1_BASELINE.md`: use case, kiến trúc, BOM dự kiến. Bảng phân công trong tài liệu này chỉ là đề xuất cũ, chưa chốt cho nhóm.
- `.agent/tasks/iot-pet-feeder/TASK.md`: acceptance criteria và các slice.
- `.agent/tasks/iot-pet-feeder/STATUS.md`: trạng thái đã chạy thật; `REVIEW.md`: nhận xét cần cập nhật.
- `firmware/pet_feeder_esp32/`: source chính; `simulation/wokwi_week2/`: snapshot và bảng test Tuần 2.
- `evidence/W02/`: log và scenario S1.
- `outputs/iot-pet-presentation/`: slide và script hiện hành; các chức năng W4–W6 trên slide là kế hoạch, chưa chạy.

Không lưu Wokwi token, Wi-Fi password hoặc HiveMQ credential vào source, log hay slide. Chỉ đánh Pass khi có kết quả quan sát và file bằng chứng.
