# Bàn giao nhóm — IoT Pet Feeder #27

**Bản lưu ngày 25/09:** trạng thái build/T2 bên dưới đã thay đổi sau khi tạo file. Dùng [`SOURCE_OF_TRUTH.md`](SOURCE_OF_TRUTH.md) và `.agent/tasks/iot-pet-feeder/STATUS.md` cho trạng thái hiện tại; không dùng bản bàn giao này để khẳng định ca nào còn `Not run`.

**Ngày kiểm tra:** 25/09/2026. **Mục tiêu gần nhất:** hoàn tất mô phỏng thiết bị Tuần 2 bằng Wokwi local/CLI, rồi phát triển firmware Tuần 3. Gói này chỉ chứa tài liệu và source hiện hành; các bản PPT cũ không nằm trong gói.

## 1. Cả nhóm cần biết

Đề tài của thầy là máy cho cá/gà/thú cưng ăn. Nhóm chọn nhánh máy cấp **hạt khô**. Hệ thống dự kiến cho ăn theo lệnh hoặc lịch, ước tính mức hạt, báo gần hết và ghi phản hồi sau mỗi chu kỳ. Mô phỏng hoạt động, đủ bốn tầng IoT và có dữ liệu đi lên/lệnh đi xuống là điều kiện bắt buộc. Máy thật là phần cộng điểm, chưa mua trước khi mô phỏng và cơ cấu đạt thử nghiệm.

ESP32 + HC-SR04 + servo là **cấu hình cơ sở đã chọn sau khi so sánh**, không phải giới hạn của đề tài. `levelPct` là mức chiều cao ước tính, chưa phải khối lượng. Servo chạy và ACK hoàn tất chưa chứng minh lượng hạt đã rơi đúng số gram. Bản đầu cấp lượng tổng vào một khay, dùng thử có người theo dõi.

## 2. File hiện hành để đọc

| Thứ tự | File | Dùng để làm gì |
|---|---|---|
| 1 | `references/Danh_sach_58_de_tai_IoT_Ke_hoach_10_tuan_60h.xlsx` | Brief gốc: đề tài 27, checklist, rubric và kế hoạch W1–W10 |
| 2 | `docs/WEEK1_BASELINE.md` | Problem Statement, use case, mô hình sản phẩm, BOM 500.000đ và phân công đề xuất |
| 3 | `docs/TUAN_3_NGUOI_DUNG_VA_LUA_CHON_KY_THUAT.md` | Luồng dùng máy và lý do chọn controller/sensor |
| 4 | `.agent/tasks/iot-pet-feeder/TASK.md` | Mục tiêu, acceptance criteria và thứ tự các slice |
| 5 | `.agent/tasks/iot-pet-feeder/STATUS.md` | Trạng thái **đã chạy thật**, bằng chứng và việc tiếp theo |
| 6 | `.agent/tasks/iot-pet-feeder/REVIEW.md` | Các lỗi/thiếu sót còn mở và cách đóng |
| 7 | `firmware/pet_feeder_esp32/` | Project code chính cho PlatformIO + Wokwi local |
| 8 | `simulation/wokwi_week2/` | Snapshot Tuần 2 và `test-cases.csv` T2-01–T2-07 |
| 9 | `outputs/iot-pet-presentation/Gioi_thieu_de_tai_IoT_Pet_V10_2_tuan3_chinh_xac_cua_xa_FINAL.pptx` | PPT giới thiệu và kế hoạch hiện hành |
| 10 | `outputs/iot-pet-presentation/Script_thuyet_trinh_IoT_Pet_V10_2_DAY_DU.docx` | Lời thuyết trình tương ứng, có câu nối và Q&A |
| 11 | `outputs/iot-pet-roadmap-v2/Lo_trinh_IoT_Pet_10_tuan_V2.docx` | Lộ trình chi tiết và phương án ngân sách mở rộng |

`README.md` ở thư mục gốc là bản đồ ngắn. `PI_CODE_SESSION.md` là prompt cho phiên Pi. `evidence/README.md` quy định cách lưu log/video. File `docs/CODE_PROGRESS.md` là lịch sử cũ; từ nay cập nhật `STATUS.md`.

## 3. Trạng thái thực tế ngày 25/09

- Đã có thiết kế tuần 1 và prototype Tuần 2 dưới dạng source/diagram. Nút FEED từng làm servo mở/đóng trên Wokwi web; lỗi Serial routing đã có bản sửa trong diagram.
- **Chưa chạy build bằng PlatformIO hoặc mô phỏng Wokwi CLI trên project local.** Máy kiểm tra hiện chưa có lệnh `pio` và `wokwi-cli` trên PATH.
- Cả 7 ca T2-01–T2-07 trong CSV vẫn `Not run`; chưa có log/video trong `evidence/` để đánh Pass.
- Chưa triển khai Wi-Fi/MQTT/HiveMQ, Node-RED, dashboard hoặc phần cứng thật.
- BOM 500.000đ là dự toán. Bốn giá linh kiện chính đã có nguồn tham khảo, nhưng VAT, phí giao hàng nhiều cửa hàng và chi phí cơ khí thực tế chưa chốt. Tổng nâng cấp chỉ là trần 1.500.000đ.

## 4. Việc làm tiếp theo theo thứ tự

### Bước A — cả nhóm, trước khi code tiếp

1. Đọc `docs/WEEK1_BASELINE.md` và chốt lại phân công đề xuất trong bảng dưới. Mỗi người phải giải thích được vòng: cảm biến → ESP32 → MQTT/Broker → Node-RED → dashboard → lệnh → servo → ACK.
2. Xác nhận chỗ lưu project chung để tránh ba người sửa ba bản firmware khác nhau. Chọn **một implementer** sở hữu `firmware/pet_feeder_esp32/src/main.cpp` cho slice S1.
3. Dùng `STATUS.md` để báo tiến độ. Chỉ đổi test từ `Not run` sang `Pass`/`Fail` khi có `Actual result` và file bằng chứng.

### Bước B — hoàn tất W2 trên Wokwi local, ưu tiên cao nhất

1. Trong phiên Pi, kiểm tra/cài PlatformIO Core và Wokwi CLI. Token Wokwi để trong biến môi trường, không ghi vào file gửi nhóm.
2. Build `firmware/pet_feeder_esp32`, lint `diagram.json`, chạy mô phỏng từ terminal; lưu lệnh, exit code và Serial log.
3. Kiểm tra lệnh Serial `h`, `x`; chạy lần lượt T2-01 đến T2-07. Quay ngắn ca servo mở/đóng và chụp ca FAULT, mức thấp, từ chối cấp.
4. Cập nhật `simulation/wokwi_week2/test-cases.csv`, `STATUS.md` và lưu log/video vào `evidence/W02/`.

**Hoàn thành B khi:** có project chạy lại được, input HC-SR04/nút tác động đúng tới output, các ca đã chạy có kết quả thực tế. Nếu một ca lỗi, ghi `Fail` và nguyên nhân thay vì gọi cả mốc là Pass.

### Bước C — W3 sau khi B có bằng chứng

1. Đối chiếu user flow và ma trận controller/sensor với firmware hiện có. Quyết định phần nào là bản cơ sở, phần nào chỉ nâng cấp khi có lý do đo lường/cơ khí.
2. Cải thiện firmware theo test: timeout/invalid, ngưỡng 5%/20%/25%, trạng thái IDLE/FEEDING/FAULT, chống giữ nút tạo nhiều chu kỳ. Thử các giá trị sát ngưỡng, không chỉ một khoảng cách đẹp.
3. Cập nhật simulation V2, bảng Input → Processing → Output và thông số hiệu chỉnh. Đưa **ảnh/log thật** vào slide tiến độ tuần 3.

### Bước D — chuẩn bị W4, chưa đánh dấu hoàn thành

Thiết kế topic và payload cho telemetry, status, feed command, ACK; sau đó kết nối HiveMQ Cloud qua MQTT/TLS, thử publish/subscribe, lệnh trùng, reconnect và một downlink điều khiển servo. Node-RED Scheduler và Dashboard hoàn thiện ở W5–W6 theo brief.

## 5. Phân công đề xuất để nhóm chốt

| Người | Việc chính ngay bây giờ | Sản phẩm gửi lại nhóm |
|---|---|---|
| Phan Hoài Tân — nhóm trưởng | Sở hữu firmware/Wokwi S1; cùng nhóm chạy 7 ca T2, giải thích GPIO/sensor/servo | Build/Serial log, video mô phỏng, CSV kết quả |
| Dương Minh Nghĩa | Kiểm tra chéo test W2; phác topic/payload và phương án HiveMQ/Node-RED cho W4 | Bản topic map/payload dự thảo, câu hỏi kỹ thuật cần giải quyết |
| Đỗ Hoàng Anh Khoa | Giữ brief/rubric, `STATUS.md`, BOM và PPT/script; kiểm tra minh chứng trước khi đưa vào slide | Slide tiến độ có ảnh/log thật, danh sách mục đạt/chưa đạt |

Đây là **gợi ý phân công**, không phải quyết định thay nhóm. Các bạn có thể đổi người sở hữu, nhưng vẫn giữ một người sửa firmware tại một thời điểm và một nơi ghi trạng thái chung.

## 6. Quy tắc báo cáo cho thầy

Mỗi tuần giữ PPT cũ, bổ sung phần tiến độ mới gồm: mục tiêu tuần, điều đã làm, minh chứng chạy thật, vấn đề phát hiện và việc tuần sau. Ảnh tham khảo phải ghi là tham khảo; ảnh mô phỏng phải ghi môi trường Wokwi; số gram chỉ nói khi có bảng cân máy thật. Không báo MQTT/bốn tầng đã chạy trước khi có log end-to-end.

**Mốc của brief:** W2 simulation; W4 connected device có uplink/downlink; W6 đủ bốn tầng; W7 hai automation rules và một tình huống bất thường; W8 E2E; W10 bộ nộp và demo. Mỗi sinh viên dành tối thiểu 6 giờ/tuần, tổng ít nhất 60 giờ theo kế hoạch của thầy.
