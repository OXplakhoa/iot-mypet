# Tuần 3 — Người dùng sử dụng hệ thống và lựa chọn kỹ thuật

## Mục tiêu tuần

Tuần 3 phải trả lời được ba câu hỏi:

1. Người dùng sử dụng máy từ lúc đổ hạt đến khi nhận kết quả như thế nào?
2. Vì sao nhóm chọn bộ điều khiển và cảm biến hiện tại thay vì các phương án khác?
3. Cấu hình nào có chi phí thấp nhất nhưng vẫn đáp ứng chất lượng, khả năng mô phỏng và yêu cầu bốn tầng?

Yêu cầu này bổ sung cho deliverable firmware tuần 3 trong bảng kế hoạch chính thức. Nhóm vẫn phải có source, state machine, threshold/calibration và bảng test Input → Processing → Output.

## Luồng sử dụng chính

### Thiết lập ban đầu

1. Người dùng đổ hạt khô vào hộp và đóng nắp.
2. Cấp nguồn cho hệ thống.
3. Thiết bị kiểm tra dữ liệu cảm biến và kết nối mạng, đồng thời ra lệnh đưa servo về góc đóng. Bản cơ sở chưa có cảm biến vị trí nên không tự xác nhận cửa đã đóng thật; người dùng kiểm tra trực tiếp trước khi dùng thử.
4. Người dùng mở dashboard để xem trạng thái `ONLINE`, mức hạt ước tính và trạng thái `IDLE`.
5. Người dùng bật cho phép vận hành và thiết lập lịch hoặc mức cấp S/M/L.

### Cho ăn theo lịch

1. Node-RED Scheduler đến giờ đã cài.
2. Middleware tạo command có `requestId`, thời hạn và nguồn lệnh `schedule`.
3. ESP32 hoặc bộ điều khiển được chọn kiểm tra trạng thái, cảm biến và cooldown.
4. Nếu hợp lệ, servo mở cửa xả theo chu kỳ đã hiệu chỉnh rồi đóng lại.
5. Thiết bị gửi ACK và trạng thái; dashboard cập nhật lần cấp gần nhất.

### Cho ăn ngay

1. Người dùng bấm “Cho ăn ngay” trên dashboard hoặc nút tại máy.
2. Hệ thống thực hiện cùng một bước kiểm tra như lệnh theo lịch.
3. Lệnh hợp lệ mới tạo chu kỳ xả; lệnh bị từ chối phải có lý do rõ ràng.

### Nạp hạt và bảo trì

1. Khi mức hạt thấp, người dùng nhận cảnh báo.
2. Người dùng khóa hoặc tạm dừng chức năng xả trước khi mở hộp.
3. Nạp hạt, kiểm tra cửa xả, lau khay và đóng nắp.
4. Hệ thống đọc lại mức hạt và báo phục hồi khi vượt ngưỡng hồi. Đây là luồng thiết kế cho bản hoàn chỉnh, chưa phải kết quả đã kiểm thử.

## Luồng bất thường và hành động của người dùng

| Tình huống | Phản ứng hệ thống | Người dùng cần làm |
|---|---|---|
| Mức hạt ≤5% | Từ chối feed, ghi lý do | Nạp thêm hạt và kiểm tra trạng thái |
| HC-SR04 không hợp lệ | Chuyển FAULT, không xả | Kiểm tra vị trí cảm biến, dây và vật cản |
| Mất MQTT hoặc laptop tắt | Hiện offline; không tự xả bù | Khôi phục mạng/laptop và kiểm tra lịch |
| Không nhận ACK | Hiện “chưa xác nhận”, không tự gửi lại feed | Kiểm tra thiết bị và khay trước khi ra lệnh mới |
| Cửa xả kẹt hoặc rò | Dừng dùng prototype | Khóa nguồn servo, lấy hạt ra và sửa cơ cấu |

## Ma trận lựa chọn bộ điều khiển

| Phương án | Ưu điểm | Hạn chế | Kết luận cho đề tài |
|---|---|---|---|
| ESP32 DevKit | Wi-Fi tích hợp, đủ GPIO, hỗ trợ MQTT/TLS, mô phỏng Wokwi tốt, cộng đồng lớn | GPIO 3,3 V; cần chú ý nguồn servo và chia áp Echo | **Chọn làm cấu hình cơ sở** vì cân bằng chi phí, khả năng mô phỏng và chất lượng |
| ESP8266 NodeMCU | Giá thấp, có Wi-Fi, đủ cho prototype tối giản | Ít GPIO và tài nguyên hơn; khó mở rộng nhiều cảm biến/thiết bị | Phương án tiết kiệm nếu chỉ giữ HC-SR04, servo và nút |
| Raspberry Pi Pico W | Có Wi-Fi, nhiều GPIO, hiệu năng tốt | Hệ sinh thái và ví dụ MQTT của nhóm ít quen hơn; đổi nền tảng làm tăng công học | Phương án thay thế khi nhóm đã có sẵn board hoặc kinh nghiệm |
| Arduino Uno + module Wi-Fi | Dễ học mạch cơ bản | Cần thêm module Wi-Fi, nhiều dây, tổng chi phí và điểm lỗi cao hơn | Không ưu tiên cho kiến trúc MQTT bốn tầng |
| Raspberry Pi | Chạy được phần mềm phức tạp và dịch vụ cục bộ | Giá, điện năng và độ phức tạp cao; dư thừa cho một cửa xả | Không phù hợp mục tiêu rẻ và đủ dùng |

## Ma trận lựa chọn cảm biến

| Cảm biến | Đo được gì | Ưu điểm | Hạn chế | Vai trò đề xuất |
|---|---|---|---|---|
| HC-SR04 | Khoảng cách đến bề mặt hạt | Rẻ, dễ mua, có trên Wokwi | Không đo khối lượng; bề mặt hạt nghiêng làm số đo dao động; Echo 5 V cần xử lý khi lắp thật | **Cảm biến cơ sở** để ước tính mức hạt |
| VL53L0X | Khoảng cách ToF | Nhỏ, giao tiếp I²C, mức logic phù hợp MCU 3,3 V | Giá cao hơn; vẫn chỉ đo khoảng cách và cần thử với bề mặt hạt | Phương án thay HC-SR04 khi cần gọn và giảm vấn đề Echo 5 V |
| Load cell + HX711 | Khối lượng | Đo trực tiếp lượng hạt trong hộp hoặc khay; hỗ trợ kiểm chứng gram | Cần gá cơ khí, hiệu chỉnh và chống nhiễu; tăng chi phí | **Nâng cấp chất lượng** khi làm bản phần cứng 1–1,5 triệu |
| IR break-beam | Hạt/vật đi qua một vị trí | Rẻ, phản hồi nhanh, có thể xác nhận dòng hạt | Không biết tổng khối lượng; bụi và vị trí lắp ảnh hưởng | Cảm biến phụ để xác nhận có dòng hạt |
| Công tắc hành trình | Cửa đã đến vị trí | Rất rẻ và dễ hiểu | Cần gá cơ khí; chỉ xác nhận vị trí, không phát hiện đủ mọi kiểu kẹt | Cảm biến phụ cho trạng thái đóng/mở cửa |

## Cấu hình đề xuất theo hai mức

### Mức cơ sở — simulation và prototype 500.000đ

- ESP32 DevKit.
- HC-SR04.
- Servo MG996R.
- Nút FEED/STOP.
- Dashboard, MQTT Broker và Node-RED.

Lý do chọn: đủ input, actuator, Wi-Fi/MQTT và luồng hai chiều; có thể mô phỏng trên Wokwi; chi phí thấp và phù hợp năng lực nhóm.

### Mức nâng cấp chất lượng — tổng trần 1–1,5 triệu đồng

- Giữ ESP32.
- Giữ HC-SR04 để theo dõi mức trong hộp.
- Thêm load cell + HX711 dưới khay hoặc hộp để đo khối lượng.
- Cân nhắc công tắc hành trình hoặc IR để xác nhận cửa/dòng hạt.
- Nâng cấp cơ cấu, nguồn, dây nối và vỏ bảo vệ.

Chỉ nâng cấp khi bản cơ sở đã đủ bốn tầng, luồng MQTT hai chiều ổn định và cơ cấu xả có số đo lặp lại được.

## Kết luận kỹ thuật cần trình bày

Nhóm không chọn ESP32 vì đó là lựa chọn duy nhất. Nhóm chọn ESP32 vì ở giai đoạn hiện tại nó cho tỷ lệ tốt giữa chi phí, số chân, Wi-Fi/MQTT, khả năng mô phỏng và tài liệu hỗ trợ. Tương tự, HC-SR04 là cảm biến cơ sở rẻ để đáp ứng simulation; nếu mục tiêu chuyển từ “ước tính mức hạt” sang “đo lượng hạt chính xác hơn”, load cell là nâng cấp có ý nghĩa hơn việc thêm nhiều cảm biến không có mục tiêu rõ ràng.

Nguyên tắc thiết kế là mỗi linh kiện bổ sung phải trả lời một rủi ro hoặc một yêu cầu đo lường cụ thể. Nhiều cảm biến hơn không tự động làm hệ thống tốt hơn nếu chúng tăng chi phí, dây nối và điểm lỗi nhưng không cải thiện tiêu chí nghiệm thu.

## Deliverable cuối tuần 3

- User flow bình thường và bất thường.
- Ma trận lựa chọn bộ điều khiển.
- Ma trận lựa chọn cảm biến.
- Quyết định cấu hình cơ sở và điều kiện nâng cấp.
- Firmware có state machine và xử lý timeout/threshold.
- Simulation V2 và bảng test Input → Processing → Output.
- Cập nhật BOM nếu thay bộ điều khiển hoặc cảm biến.
