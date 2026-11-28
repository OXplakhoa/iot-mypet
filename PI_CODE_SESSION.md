# Bàn giao cho Pi harness — IoT Pet Feeder #27

**Lưu ý 27/09/2026:** file này là prompt/bàn giao gốc cho S1. Build và 7 ca T2 đã có log sau ngày tạo file; đọc [`SOURCE_OF_TRUTH.md`](SOURCE_OF_TRUTH.md) và `STATUS.md` để lấy quyết định, trạng thái và việc tiếp theo. Người dùng hiện tự gửi prompt tới các session `grill`, `implement`, `review`; control chỉ soạn prompt.

## Vai trò của session này

Session Pi chịu trách nhiệm code, build, Wokwi local/CLI, kiểm thử và lưu bằng chứng kỹ thuật. Thread Codex chính tiếp tục quản lý yêu cầu giảng viên, kiến trúc, PowerPoint, DOCX và script thuyết trình. Task packet canonical nằm trong `.agent/tasks/iot-pet-feeder/`.

## Đọc trước khi sửa

1. `.agent/tasks/iot-pet-feeder/TASK.md`
2. `.agent/tasks/iot-pet-feeder/STATUS.md`
3. `.agent/tasks/iot-pet-feeder/REVIEW.md`
4. `START_HERE_CODE_SESSION.md`
5. `docs/DOI_CHIEU_YEU_CAU_GIANG_VIEN.md`
6. `docs/WEEK1_BASELINE.md`
7. `docs/TUAN_3_NGUOI_DUNG_VA_LUA_CHON_KY_THUAT.md`
8. `firmware/pet_feeder_esp32/README.md` và toàn bộ project đó
9. `simulation/wokwi_week2/test-cases.csv`

## Mục tiêu đầu tiên

1. Cài hoặc kiểm tra PlatformIO Core và Wokwi CLI.
2. Không đưa token vào repo; yêu cầu người dùng tự thiết lập `WOKWI_CLI_TOKEN` nếu chưa có.
3. Build project bằng `pio run`.
4. Chạy `wokwi-cli lint`.
5. Chạy mô phỏng từ terminal và xác nhận banner Serial.
6. Kiểm tra tương tác Serial `h` và `x`.
7. Tự động hóa hoặc chạy có quan sát từng ca T2-01 đến T2-07.
8. Chỉ cập nhật một dòng trong `test-cases.csv` khi có log/hình/video chứng minh ca đó đã chạy.
9. Cuối mỗi buổi, cập nhật `.agent/tasks/iot-pet-feeder/STATUS.md` để thread làm PPT/DOCX lấy đúng kết quả đã kiểm chứng.

## Nguyên tắc kỹ thuật

- Audit và sửa nhỏ trên code hiện có; không viết lại toàn bộ ngay từ đầu.
- Giữ nguyên bảng chân đang được tài liệu hóa, trừ khi có lý do kỹ thuật và cập nhật đồng bộ tài liệu.
- `levelPct` là mức chiều cao ước tính, không phải khối lượng.
- Servo 0/90 độ và 800 ms chỉ là thông số mô phỏng.
- Không dùng retained MQTT message cho lệnh cấp hạt.
- ACK chỉ chứng minh chu kỳ điều khiển hoàn tất, không chứng minh đúng số gram.
- Không commit hoặc chia sẻ Wokwi token, Wi-Fi password, HiveMQ username/password.
- Giải thích thay đổi bằng tiếng Việt để người học có thể tự trình bày lại.

## Prompt mở Pi

> Tiếp tục đồ án IoT Pet Feeder #27 tại `/Users/khoado/Documents/ChatGPT/IoT_MyPet`. Đọc `.agent/tasks/iot-pet-feeder/TASK.md`, `STATUS.md`, `REVIEW.md`, rồi xem các nguồn mà task packet chỉ đến. Đây là control session của Pi; hãy điều phối slice S1 — Local simulation theo workflow đã chọn. Project code chính là `firmware/pet_feeder_esp32`; `simulation/wokwi_week2` là snapshot Tuần 2. Kiểm tra toolchain, build, lint, chạy Wokwi CLI và T2-01 đến T2-07. Chỉ đánh Pass khi có kết quả thật và lưu bằng chứng. Cập nhật STATUS/REVIEW sau checkpoint, giải thích bằng tiếng Việt. Một implementer sở hữu code; scout/reviewer chỉ đọc trừ khi được phân file riêng.
