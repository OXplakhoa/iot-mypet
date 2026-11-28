# Đề tài 27 — baseline thiết kế tuần 1

**Nguồn yêu cầu:** `references/Danh_sach_58_de_tai_IoT_Ke_hoach_10_tuan_60h.xlsx`, các sheet `Danh sách 58 đề tài` (hàng 28), `Checklist Deliverables`, `Rubric 100 điểm` và `Kế hoạch 10 tuần - 60h`. Các mức giá bên dưới lấy từ dự toán trong `outputs/iot-pet-roadmap-v2/Lo_trinh_IoT_Pet_10_tuan_V2.docx` và slide 9 của bản V10.1. Đã kiểm tra lại bốn linh kiện chính trên trang cửa hàng ngày 24/09/2026; **chưa phải giỏ hàng hoàn chỉnh hoặc báo giá sau vận chuyển**.

## 1. Problem statement và phạm vi

Người nuôi cần cấp hạt khô cho thú cưng theo lịch hoặc lệnh, xem mức hạt ước tính và nhận cảnh báo khi hạt sắp hết. Nhóm xây một máy xả hạt nhỏ gồm hộp chứa, cảm biến mức, bộ điều khiển, cửa xả và khay. Bản mô phỏng phải chứng minh input thay đổi làm output phản ứng, đồng thời có luồng MQTT đi lên và lệnh đi xuống qua middleware và ứng dụng.

Người dùng thử bản đầu tại nhà **có theo dõi**. Máy cấp lượng tổng cho một khay, không nhận diện từng thú cưng và không bảo đảm mỗi con ăn đúng khẩu phần. Phép thử servo chạy đủ một chu kỳ chưa chứng minh lượng hạt ra đúng số gram; chỉ có cân thực tế mới kiểm chứng được điều đó.

### Mục tiêu nghiệm thu

- Mô phỏng hoạt động với HC-SR04 hoặc input tương đương và servo/stepper.
- Dashboard cho phép xem trạng thái, gửi lệnh cho ăn; lịch chạy qua middleware.
- Mức hạt thấp tạo cảnh báo; lệnh/lịch hợp lệ làm cửa xả chạy và có phản hồi.
- Có đủ 4 tầng, một uplink và một downlink được ghi log/video.
- Video có kịch bản bình thường và ít nhất một cảnh báo/lỗi.

### Ngoài phạm vi bản đầu

- Nhận diện hoặc cấp khẩu phần riêng cho từng thú cưng.
- Thức ăn ướt, camera, nhận dạng hình ảnh và chạy lịch độc lập khi laptop Node-RED tắt.
- Tự xác nhận cửa xả đã đóng bằng cảm biến: bản cơ sở chưa có công tắc hành trình hoặc cảm biến vị trí.
- Công bố định lượng theo gram trước khi có cơ cấu thật và dữ liệu cân hiệu chỉnh.

## 2. Use case của người dùng

| Mã | Người dùng làm gì | Hệ thống phản ứng | Ngoại lệ cần thể hiện |
|---|---|---|---|
| UC-01 | Xem mức hạt và trạng thái trên dashboard | ESP32 gửi `distanceCm`, `levelPct`, `sensorValid`, trạng thái qua MQTT; ứng dụng hiển thị dữ liệu kèm thời điểm cập nhật | Mất mạng hoặc cảm biến lỗi: hiển thị offline/không hợp lệ, không biến thành mức 0% giả |
| UC-02 | Bấm “Cho ăn ngay” trên dashboard hoặc nút tại máy | Lệnh đi qua middleware đến thiết bị; nếu hợp lệ, servo chạy một chu kỳ và thiết bị gửi ACK | Đang xả, sensor lỗi hoặc mức ≤5%: từ chối kèm lý do; lệnh trùng không tạo chu kỳ thứ hai |
| UC-03 | Đặt lịch cho ăn | Node-RED đến giờ tạo một lệnh; thiết bị xử lý giống UC-02; lịch sử ghi nguồn `schedule` | Laptop/Node-RED tắt hoặc mất kết nối: không tự xả bù khi khởi động lại |
| UC-04 | Nhận cảnh báo gần hết hạt và nạp thêm | Mức dưới 20% tạo cảnh báo; từ 25% trở lên báo phục hồi để tránh bật/tắt liên tục | Cảm biến không hợp lệ: báo lỗi sensor, không kết luận là hết hạt |
| UC-05 | Kiểm tra lỗi hoặc bảo trì máy | Người dùng dừng vận hành, kiểm tra nguồn, hạt, cửa xả và dây; chỉ chạy lại sau khi an toàn | Bản cơ sở không có cảm biến xác nhận kẹt hoặc cửa đóng, nên phải kiểm tra trực tiếp |

Các use case là **thiết kế mục tiêu**, chưa phải chức năng đã hoàn tất. Trạng thái chạy thực tế được ghi trong `.agent/tasks/iot-pet-feeder/STATUS.md`.

## 3. Mô hình chức năng sản phẩm

```mermaid
flowchart LR
    A[Hộp hạt khô] --> B[Cửa xả]
    B --> C[Khay nhận hạt]
    D[HC-SR04 trên nắp hộp] --> E[ESP32]
    F[Nút FEED tại máy] --> E
    E -->|PWM| G[Servo MG996R]
    G --> B
    E <-->|Wi-Fi + MQTT/TLS| H[HiveMQ Broker]
    H <--> I[Node-RED: lịch, rule, log]
    I <--> J[Dashboard]
```

ESP32, HC-SR04, servo và nút thuộc tầng **Device/Perception**; Wi-Fi và MQTT/TLS thuộc tầng **Network**; HiveMQ Broker và Node-RED thuộc tầng **Middleware**; Dashboard thuộc tầng **Application**. Cả hai chiều truyền phải được demo. Sơ đồ này là mô hình chức năng để giải thích sản phẩm, **chưa phải bản vẽ cơ khí hay sơ đồ điện đủ để thi công**.

Với phần cứng thật, chân Echo 5 V của HC-SR04 cần giảm xuống mức phù hợp GPIO 3,3 V; servo dùng nguồn 5 V phù hợp và chung GND với ESP32. Cửa xả, góc servo, thời gian mở và độ lặp lại của lượng hạt phải thử bằng cơ cấu và loại hạt thực tế.

## 4. BOM dự kiến

### Phương án tiết kiệm, mục tiêu 500.000đ

| Hạng mục | Số lượng | Đơn giá/dự trù (đ) | Thành tiền (đ) | Vai trò |
|---|---:|---:|---:|---|
| ESP32 CH340 Type-C 30 chân | 1 | 95.000 | 95.000 | Bộ điều khiển và Wi-Fi |
| Servo MG996R | 1 | 96.000 | 96.000 | Kéo cửa xả; cần thử tải |
| HC-SR04 | 1 | 27.000 | 27.000 | Ước tính mức hạt |
| Adapter 5 V, 3 A | 1 | 50.000 | 50.000 | Nguồn dự kiến cho servo; kiểm tra sụt áp |
| Dây, board, nút, jack DC, điện trở chia áp, tụ | 1 gói | 70.000 | 70.000 | Đấu nối và ổn định nguồn |
| Vật tư cơ cấu và gá đơn giản | 1 bộ | 60.000 | 60.000 | Tận dụng hộp/khay, có hỗ trợ gia công |
| Vận chuyển/đi mua | 1 | 45.000 | 45.000 | Dự trù |
| Dự phòng thay thế nhỏ | 1 | 57.000 | 57.000 | Chỉ dùng khi phát sinh |
| **Tổng trần dự kiến** | | | **500.000** | **Chưa gồm công lao động và dụng cụ mượn** |

Phương án 500.000đ phụ thuộc việc tận dụng hộp/khay và được hỗ trợ cơ khí đơn giản. Trước khi mua, đối chiếu lại đúng biến thể linh kiện, phí vận chuyển và tổng giỏ hàng. Không cắt giảm nguồn, dây hoặc che chắn để ép giá.

Kiểm tra giá tham khảo ngày 24/09/2026: [ESP32 CH340 Type-C 30P tại Linh Kiện 3M](https://chotroihn.vn/module-esp32-wifi-bluetooth-ch340-type-c-30p) niêm yết 95.000đ; [MG996R loại tốt tại Hshop](https://hshop.vn/dong-co-rc-servo-mg996-2) 96.000đ; [HC-SR04 tại Hshop](https://hshop.vn/khoang-cach-vat-can-radar) 27.000đ; [adapter 5 V 3 A jack DC 5,5 × 2,1 mm tại Caka](https://caka.vn/nguon-adapter-dc-5v-3a-jack-dc-5-5x2-1mm) 50.000đ **chưa gồm VAT**. Nguồn 5 V 3 A USB-C [tại Hshop](https://hshop.vn/nguon-cho-may-tinh-nhung-power-adapter-5v-3a-usb-c) là biến thể khác, giá 115.000đ. Vì các món ở nhiều cửa hàng, phí ship thực tế có thể vượt 45.000đ; nhóm nên ưu tiên mua gộp hoặc mượn linh kiện và chỉ chốt trần sau khi có giỏ hàng.

### Nâng cấp sau khi bản cơ sở đạt, tổng trần 1.500.000đ

| Khoản bổ sung | Trần dự trù (đ) | Chỉ dùng khi giải quyết được vấn đề |
|---|---:|---|
| Cơ cấu, khung, nắp che và gia công lại | 420.000 | Rò hạt, kẹt hạt hoặc gá không vững |
| Nguồn và đấu nối cố định | 120.000 | Sụt áp, reset hoặc dây nối kém ổn định |
| Hộp chứa và khay tháo rửa | 120.000 | Khó vệ sinh hoặc khó quan sát đường hạt |
| Load cell + HX711, nếu còn thời gian | 140.000 | Cần đo khối lượng thay vì chỉ ước tính mức hạt |
| Dự phòng thay thế/làm lại | 200.000 | Phát sinh sau khi thử thực tế |
| **Tổng bổ sung tối đa** | **1.000.000** | **Cộng bản cơ sở thành tối đa 1.500.000đ** |

Không mua toàn bộ hạng mục nâng cấp mặc định. Quyết định dựa trên kết quả mô phỏng, lỗi cơ khí và phép cân thử. Phần cứng là bonus tối đa 5 điểm theo rubric; mô phỏng và bốn tầng vẫn là phần bắt buộc.

## 5. Phân công làm việc đề xuất

| Thành viên | Vai trò chính | Việc kiểm tra chéo |
|---|---|---|
| Phan Hoài Tân — 2001230792 — nhóm trưởng | Device: Wokwi, HC-SR04, servo, firmware, wiring và hiệu chỉnh | Thử dashboard và đối chiếu log MQTT |
| Dương Minh Nghĩa — 2001230559 | Network/Middleware: topic, HiveMQ, Node-RED, lịch và log | Chạy lại ca thử firmware; đối chiếu dữ liệu trên dashboard |
| Đỗ Hoàng Anh Khoa — 2001230395 | Application và tài liệu: dashboard, test E2E, PPT, báo cáo, video | Tự chạy lại mô phỏng; kiểm tra cơ cấu cùng thành viên Device |

Đây là phân công **đề xuất để lập kế hoạch**. Khi nhóm chốt vai trò thực tế, cập nhật bảng này và slide tương ứng. Mỗi thành viên vẫn cần giải thích được toàn bộ kiến trúc và tự chạy một kịch bản demo.

## 6. Trạng thái và bằng chứng tuần 1

Problem Statement, Use Case, BOM dự kiến, mô hình chức năng và phân công đã có trong tài liệu này. Sơ đồ kiến trúc 4 tầng có ở đây và slide 5 của bản V10.1. Các mục này là **tài liệu thiết kế**. Link/project mô phỏng, log, phép cân và chức năng đã chạy phải kiểm tra ở `.agent/tasks/iot-pet-feeder/STATUS.md` trước khi báo cáo là hoàn thành.
