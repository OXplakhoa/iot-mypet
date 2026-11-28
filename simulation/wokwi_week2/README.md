# Mô phỏng Wokwi Tuần 2

Mục tiêu của project là chứng minh một vòng **input - xử lý - output**:

- HC-SR04 cung cấp khoảng cách mô phỏng.
- ESP32 quy đổi khoảng cách thành phần trăm mức hạt ước tính.
- Nút FEED tạo một yêu cầu cấp hạt.
- Servo mở và đóng một chu kỳ nếu điều kiện hợp lệ.
- Serial Monitor ghi dữ liệu, trạng thái và lý do từ chối.

## Cách đưa lên Wokwi

1. Mở <https://wokwi.com/projects/new/esp32> và đăng nhập nếu cần lưu project.
2. Thay toàn bộ nội dung `sketch.ino` trên Wokwi bằng file `sketch.ino` trong thư mục này.
3. Mở tab `diagram.json` và thay nội dung bằng file `diagram.json`.
4. Tạo hoặc mở `libraries.txt`, sau đó dán dòng `ESP32Servo`.
5. Nhấn **Start Simulation**. Serial Monitor phải hiện dòng `IoT Pet Feeder - Week 2 Device Prototype`.

## Cách chạy các ca thử

- Nhấn vào HC-SR04 khi mô phỏng đang chạy và kéo thanh Distance.
- Dùng các mốc 5 cm, 15 cm, 22 cm và 24 cm.
- Nhấn nút FEED màu xanh để quan sát servo.
- Nhấn nút FAULT màu đỏ để bật hoặc tắt lỗi cảm biến giả lập. Đèn LED trên board sáng khi thiết bị ở trạng thái FAULT.
- Có thể gửi dòng `x` trong ô nhập ở cuối Serial Monitor như một cách thử thứ hai. Nhập `x` rồi nhấn Enter.
- Gửi `h` để hiện hướng dẫn ngắn.
- Điền kết quả thật vào `test-cases.csv`. Không đổi `Not run` thành `Pass` trước khi đã chạy.

## Kết quả cần chụp cho slide

1. Toàn bộ sơ đồ mạch, thấy rõ GPIO18, GPIO19, GPIO23 và GPIO27.
2. Serial log tại 15 cm với `levelPct` khoảng 50%.
3. Serial log tại 22 cm với `lowFood=true`.
4. Ca 24 cm bị từ chối vì mức hạt ở hoặc dưới 5%.
5. Ca nhấn nút FAULT có `sensorValid=false`, trạng thái `FAULT` và LED trên board sáng.
6. Video một lần nhấn FEED, servo mở rồi đóng đúng một chu kỳ.

## Điều cần giải thích khi thầy hỏi

- Wokwi cho nối Echo trực tiếp để mô phỏng. Mạch thật phải giảm điện áp Echo trước khi vào GPIO ESP32.
- Servo trên Wokwi là servo chuẩn mô phỏng. Nó không chứng minh dòng điện, lực xoắn hoặc khả năng kéo cửa xả của MG996R thật.
- `levelPct` là phần trăm chiều cao hữu dụng, không phải phần trăm khối lượng.
- `ACTION completed` chỉ xác nhận chu kỳ điều khiển đã kết thúc. Nó không chứng minh đã cấp đúng số gram.
- Hai ngưỡng 20% và 25% tạo hysteresis để cảnh báo không bật/tắt liên tục quanh một mốc.

## Bảng chân

| Thiết bị | Chân | ESP32 | Chế độ |
|---|---|---|---|
| HC-SR04 | TRIG | GPIO18 | OUTPUT |
| HC-SR04 | ECHO | GPIO19 | INPUT |
| Servo | PWM | GPIO23 | Tín hiệu servo |
| Nút FEED | Contact 1 | GPIO27 | INPUT_PULLUP |
| Nút FEED | Contact 2 | GND | Nhấn đọc LOW |
| Nút FAULT | Contact 1 | GPIO26 | INPUT_PULLUP |
| Nút FAULT | Contact 2 | GND | Nhấn đọc LOW |
| LED trên board | LED | GPIO2 | Sáng khi FAULT |

Các giá trị góc 0/90 độ và thời gian 800 ms chỉ dành cho mô phỏng Tuần 2. Nhóm phải hiệu chỉnh lại khi có cửa xả và hạt thật.
