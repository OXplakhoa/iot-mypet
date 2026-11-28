# Bắt đầu session code — IoT Pet Feeder #27

**Lưu ý 27/09/2026:** các mục trạng thái/bước đầu trong file này là snapshot cũ. Đọc [`SOURCE_OF_TRUTH.md`](SOURCE_OF_TRUTH.md), `.agent/tasks/iot-pet-feeder/STATUS.md` và `REVIEW.md` để biết kết quả T2, quyết định giữ ESP32, mục tiêu thùng 2–2,5 kg và bước W3/V2 hiện tại.

## Mục tiêu dự án

Xây dựng máy cấp hạt khô ứng dụng IoT trong 10 tuần. Bản bắt buộc phải có mô phỏng và đủ bốn tầng:

1. Sensing/Physical — Device/Perception: ESP32, HC-SR04, servo, nút nhấn.
2. Network: Wi-Fi/Internet và giao thức MQTT qua TLS.
3. Middleware: MQTT Broker và Node-RED xử lý lịch, logic, cảnh báo và log.
4. Application: dashboard để theo dõi và gửi lệnh.

Phải có luồng dữ liệu đi lên và lệnh điều khiển đi xuống. Phần cứng thật là phần mở rộng sau khi mô phỏng ổn định.

## Source of truth

Đọc theo thứ tự sau:

1. `.agent/tasks/iot-pet-feeder/TASK.md`, `STATUS.md`, `REVIEW.md`
   - Task packet chính cho workflow Pi: tiêu chí, tiến độ thật, bằng chứng và review.
2. `references/Danh_sach_58_de_tai_IoT_Ke_hoach_10_tuan_60h.xlsx`
   - Bản Excel gốc tải từ OneDrive của giảng viên ngày 19/09/2026; dùng để kiểm tra đề tài 27, Checklist, Rubric và milestone.
3. `outputs/iot-pet-roadmap-v2/Lo_trinh_IoT_Pet_10_tuan_V2.docx`
   - Nguồn chính về phạm vi, kiến trúc, ngân sách, mốc 10 tuần và tiêu chí hoàn thành.
4. `docs/DOI_CHIEU_YEU_CAU_GIANG_VIEN.md`
   - Bản đối chiếu ngắn, ghi rõ yêu cầu bắt buộc và cách ánh xạ cho đề tài 27.
5. `docs/WEEK1_BASELINE.md`
   - Problem Statement, Use Case, BOM, mô hình sản phẩm và phân công dự kiến.
6. `docs/TUAN_3_NGUOI_DUNG_VA_LUA_CHON_KY_THUAT.md`
   - User flow, ma trận lựa chọn controller/sensor, cấu hình cơ sở và điều kiện nâng cấp theo góp ý trực tiếp của giảng viên.
7. `PI_CODE_SESSION.md`
   - Bàn giao ngắn cho Pi harness, nêu rõ trình tự build, test và ranh giới trách nhiệm.
8. `firmware/pet_feeder_esp32/README.md`
   - Cách build và chạy project chính bằng PlatformIO và Wokwi CLI.
9. `firmware/pet_feeder_esp32/src/main.cpp`
   - Firmware đang phát triển. Đây là source code chính kể từ khi chuyển sang local workflow.
10. `firmware/pet_feeder_esp32/diagram.json`
   - Sơ đồ ESP32, HC-SR04, servo, nút FEED và nút FAULT.
11. `simulation/wokwi_week2/`
   - Mốc đối chiếu Tuần 2 và `test-cases.csv`; không dùng làm nơi phát triển code mới.

PowerPoint mới nhất là `outputs/iot-pet-presentation/Gioi_thieu_de_tai_IoT_Pet_V10_2_tuan3_chinh_xac_cua_xa_FINAL.pptx`; script tương ứng là `outputs/iot-pet-presentation/Script_thuyet_trinh_IoT_Pet_V10_2_DAY_DU.docx`. Hai file này dùng để đối chiếu cách giải thích và kế hoạch, không được xem là bằng chứng rằng code đã chạy.

## Trạng thái hiện tại

- Nút FEED trên Wokwi web đã làm servo mở rồi đóng.
- Lỗi Serial Monitor trước đây đã được sửa ở `diagram.json` bằng kết nối TX0/RX0 với `$serialMonitor`; cấu hình JSON đã được kiểm tra, nhưng các ca T2-01 đến T2-07 vẫn chưa được chạy đầy đủ.
- Chưa xác nhận các ca thử trong `test-cases.csv`.
- Chưa bắt đầu Wi-Fi, MQTT, Node-RED hoặc dashboard.
- Đã tạo project local tại `firmware/pet_feeder_esp32`; kiểm tra ngày 24/09/2026 chưa thấy lệnh `pio` hoặc `wokwi-cli`, vì vậy chưa có kết quả build hay mô phỏng local.
- Trạng thái cập nhật nhất và bằng chứng nằm trong `.agent/tasks/iot-pet-feeder/STATUS.md`.

## Việc đầu tiên của session mới

1. Đọc task packet `.agent/tasks/iot-pet-feeder/`, `PI_CODE_SESSION.md` và project `firmware/pet_feeder_esp32`.
2. Cài hoặc kiểm tra PlatformIO Core và Wokwi CLI; không lưu token trong repo.
3. Build bằng `pio run`, sau đó chạy `wokwi-cli lint`.
4. Chạy Wokwi CLI từ terminal, xác nhận banner Serial và hai lệnh `h`, `x`.
5. Không viết lại từ đầu trước khi kiểm tra code hiện có.
6. Chạy lần lượt T2-01 đến T2-07, ghi kết quả thật và minh chứng vào `test-cases.csv`.
7. Chỉ sau khi prototype tuần 2 ổn định mới chuyển sang cấu trúc firmware tuần 3 và MQTT tuần 4.

## Các quyết định cần giữ

- GPIO18: HC-SR04 TRIG.
- GPIO19: HC-SR04 ECHO.
- GPIO23: servo.
- GPIO27: nút FEED.
- GPIO26: nút FAULT mô phỏng.
- GPIO2: LED báo FAULT.
- `levelPct` là mức chiều cao ước tính, không phải phần trăm khối lượng.
- Hai ngưỡng 20% và 25% dùng để tạo hysteresis cho cảnh báo mức hạt thấp.
- Từ chối cấp khi cảm biến không hợp lệ hoặc mức hạt nhỏ hơn hoặc bằng 5%.
- Servo 0/90 độ và thời gian mở 800 ms chỉ là giá trị mô phỏng.
- Mạch thật cần giảm điện áp chân Echo và cấp nguồn servo phù hợp, nối chung GND.
- Không dùng retained message cho lệnh cấp hạt.
- ACK hoàn tất chỉ xác nhận chu kỳ điều khiển đã chạy, chưa chứng minh đúng số gram.

## Prompt dùng để mở session mới

> Hãy tiếp tục đồ án IoT Pet Feeder #27 trong thư mục `/Users/khoado/Documents/ChatGPT/IoT_MyPet`. Đọc `.agent/tasks/iot-pet-feeder/TASK.md`, `STATUS.md`, `REVIEW.md`, rồi `PI_CODE_SESSION.md`. Dùng workflow control → implementation → targeted verification → review cho slice S1. Hãy audit code hiện có, không viết lại từ đầu. Thiết lập PlatformIO + Wokwi CLI, build, lint, chạy mô phỏng từ terminal và kiểm tra Serial `h`, `x`. Chạy T2-01 đến T2-07; chỉ cập nhật kết quả có bằng chứng vào CSV và `STATUS.md`. Giải thích thay đổi bằng tiếng Việt và dừng ở các quyết định kiến trúc lớn để mình lựa chọn.
