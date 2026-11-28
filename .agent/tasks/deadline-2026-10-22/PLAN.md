# Control — bàn giao thứ Năm 22/10/2026

Cập nhật 19/10. Phạm vi do người dùng xác nhận: demo Wokwi + MQTT + Node-RED + dashboard xuyên suốt; thiết kế 3 phần theo ảnh tham chiếu; BOM chi tiết cho mẫu thật. Chưa mua linh kiện. Giờ nộp chưa rõ. Lịch dưới đây là đề xuất tổ chức việc, không phải kết quả đã chạy.

## Vai trò và nguồn

**Cập nhật 21/10 D-15/D-16:** người dùng chọn TCP tunnel qua Internet cho Wokwi khi demo (broker vẫn laptop/TLS/auth), dashboard chính trên laptop, điện thoại là mong muốn bổ sung nếu khả thi. Đề xuất mobile browser cùng Wi-Fi; chưa yêu cầu native app hoặc public dashboard. Không bật tunnel/mở LAN trong bước L-1. Những ghi chú route/scope “đang hỏi” trong tài liệu trước là lịch sử.

**Hosting đã chốt D-14:** broker riêng + Node-RED chạy trên laptop; máy tắt thì dừng, không cần VPS/24-7. Thay mọi ghi chú hosting còn chờ chọn trong plan cũ. Implement giải quyết đường Wokwi tới local mà không tự chuyển sang VPS hoặc mua gói/tunnel.

- Control: cùng người dùng chốt lựa chọn, duy trì SOURCE_OF_TRUTH/STATUS và giao việc, giải thích kết quả.
- Implement: audit, đề xuất cấu hình cụ thể, thực hiện từng checkpoint sau khi phạm vi/cấu hình liên quan được chốt; xuất source, flow, tài liệu và bằng chứng.
- Review: kiểm tra độc lập đúng checkpoint, trả findings + bước tái hiện + phần chưa chạy. Không sửa file của Implement và không tự xác nhận manual acceptance.
- Người dùng chuyển prompt/kết quả giữa các session; các session không tự nhắn nhau. Không commit/push/mua linh kiện.
- Nguồn: workbook giảng viên > quyết định người dùng tại SOURCE_OF_TRUTH > bằng chứng và source hiện hành. Ảnh là tham chiếu bố cục thiết kế, không tự áp các module của bài thủy canh vào MyPet.

## Hiện trạng đã đối chiếu

- **Quyết định mới nhất D-13:** người dùng yêu cầu broker riêng có quản lý/đăng nhập đầy đủ và chưa có hạ tầng riêng. Không dùng broker công cộng làm cấu hình bàn giao. Nơi đặt và đường Wokwi chưa chốt; tham khảo PRIVATE_BROKER_PROMPT.md. Các kết quả T0 công cộng là lịch sử, không thay kiểm tra broker riêng. Đề xuất Mosquitto Docker + tài khoản theo vai trò + ACL + TLS; cần audit khả thi, vận hành và chi phí trước chọn hosting.

- W2: có log/test cũ; không chạy lại trong đợt audit Control này.
- Firmware: chưa có Wi-Fi/MQTT/HX711 trong main.cpp/platformio.ini.
- Node-RED: có báo cáo và ảnh thực hành 17/10; chưa kiểm tra runtime hiện tại. Có chart temp/humid theo báo cáo; chưa phải dashboard MyPet.
- Người dùng xác nhận thêm 19/10: Node-RED đã cài trên máy; đã tải MQTT CLI để debug. Implement ưu tiên dùng lại, xác minh binary/phiên bản/runtime trước; không cài lại mặc định. Khi kiểm thử mạng ở checkpoint triển khai, dùng topic debug riêng để tách CLI ↔ broker, Node-RED ↔ broker và Wokwi ↔ broker; lưu topic/payload/thời điểm/log. CLI pass không thay E2E từ firmware.
- BOM baseline còn các dòng gộp dây/board/ốc/gá; chưa đủ để mua và lắp.
- Workspace không phải Git repository. Review cần bản snapshot và manifest hash để cố định nội dung.

## Các gói việc và điều kiện bàn giao

| Gói | Implement bàn giao | Review kiểm tra |
|---|---|---|
| A — audit + hợp đồng MQTT | Cấu hình có thể dùng lại; broker/TLS/auth/network Wokwi; thư viện/dashboard hiện có; topic/payload, chiều truyền, QoS/retained, requestId, hạn lệnh, ACK, online/offline; đề xuất và điểm cần Control chốt | Phù hợp source/yêu cầu; đường mạng khả thi; phân biệt dữ liệu giả lập với firmware thật; không bỏ ngỏ đường ACK/hết hạn |
| B — thiết bị + MQTT | Slice W3/V2 riêng, giữ W2; đọc mức, gửi telemetry/event; nhận lệnh, FEED/FAULT, chống trùng/hết hạn; reconnect và phản hồi; log publish/subscribe | Build + mô phỏng thật; lệnh đến đúng firmware; lỗi cảm biến/đang xả/mức thấp; lệnh trùng/quá hạn/retained; reconnect không xả ngoài ý muốn |
| C — Node-RED + dashboard | Export flow MyPet riêng; lịch và cảnh báo mức thấp; dashboard mức hạt, thời điểm cập nhật, trạng thái, cho ăn, ACK/lịch sử; hướng dẫn khởi động | Telemetry thật từ Wokwi; bấm lệnh và lịch gây một chu kỳ mô phỏng; timeout không báo thành công; offline không hiện dữ liệu cũ như live; restart không xả bù |
| D — thiết kế 3 phần | Một sơ đồ tổng thể chỉnh sửa được + bản xem; mô tả từng phần, topic/mũi tên hai chiều; wiring và thiết kế cơ khí có kích thước/giả định | Sơ đồ khớp code/flow/contract; 3 phần triển khai vẫn ánh xạ đủ 4 tầng IoT; nhãn trạng thái đã chạy/dự kiến rõ |
| E — BOM chế tạo | Từng linh kiện và vật tư, quy cách, số lượng lắp, số lượng mua/dự phòng, đơn vị, vị trí, giá/nguồn/ngày, chi phí gia công/ship; bảng kiểm cơ khí | Đối chiếu từng vị trí lắp, độ tương thích và tổng tiền; không bịa số lượng/chốt kích thước chưa biết |
| F — đóng gói | Hướng dẫn tái chạy; test report; video bình thường + lỗi/cảnh báo; export/source/sơ đồ/BOM; snapshot + manifest | Tái hiện từ bộ bàn giao; kiểm tra thiếu file/bằng chứng; findings theo mức độ; user xác nhận phần quan sát thủ công |

## Thiết kế 3 phần dự kiến

1. Device: ESP32, HC-SR04, nút FEED/FAULT, servo; firmware và wiring, nguồn/cơ cấu cho bản thật.
2. MQTT/server: broker + Node-RED, telemetry, lệnh/ACK, scheduler, rule, event history và trạng thái kết nối.
3. Application: dashboard mức hạt/trạng thái/cập nhật gần nhất, lệnh cho ăn, lịch và cảnh báo.

Không mặc định thêm MySQL, dịch vụ authentication tự viết hay analytics vì có trong ảnh. Chọn cách lưu lịch sử/quyền truy cập vừa đủ sau audit. HX711 vẫn là nâng cấp đề xuất, chưa đưa thành điều kiện chặn demo lần này.

## Quy tắc BOM

- Tách điện tử, nguồn/dây/đầu nối, cơ khí/vỏ/đường hạt, fastener, gia công và tiêu hao. Không giữ các dòng chung “1 bộ ốc”, “1 gói dây”.
- Mỗi vị trí gá có mã, vật liệu/độ dày, số lỗ, loại liên kết; từ đó tính vít/bu-lông, đai ốc, long đen, trụ cách. Ghi ren/đường kính × chiều dài, đầu vít, vật liệu và loại đai ốc khi đã xác định.
- Ví dụ cách ghi quy cách là `M3 × [chiều dài sau đo]`, không tự chọn M3 cho mọi chỗ. Đặc biệt xác nhận lỗ bo, tai servo và vít horn đi kèm đúng biến thể.
- Phân biệt số cần lắp, số dự phòng, quy cách đóng gói và số cần mua; tránh tính trùng phụ kiện đã kèm linh kiện.
- Hộp/phễu/cửa/khay cần kích thước và bản vẽ trước khi chốt fastener. Với đồ chưa có, ghi “thiết kế dự kiến — cần xác nhận”, không gọi BOM đã xác nhận lắp vừa.
- Giá cũ chỉ tham khảo. Giá/biến thể mua mới phải kiểm tra nguồn/ngày; chưa có nguồn thì ghi dự trù. Không mua tự động.

## Nhịp làm việc đề xuất

| Ngày | Mục tiêu |
|---|---|
| Thứ Hai 19/10 | A; Control chốt contract/cấu hình; bắt đầu B; lập layout cơ khí và danh sách kích thước cần biết |
| Thứ Ba 20/10 | B + C có demo hai chiều đầu tiên; Review checkpoint mạng; D/E có bản nháp |
| Thứ Tư 21/10 | Demo lịch + cảnh báo + lỗi + reconnect/chống trùng; hoàn thiện D/E; Review và sửa lỗi; lưu video/bằng chứng |
| Thứ Năm 22/10 | Kiểm tra lại bộ đã cố định, diễn tập và bàn giao; không thêm tính năng lớn |

Đây là mục tiêu, chưa là cam kết mọi hạng mục đã khả thi. Nếu A phát hiện blocker phải báo sớm cùng phương án thay thế đáp ứng yêu cầu, không tự chuyển demo sang MQTT client giả làm ESP32.

## Bước giao việc hiện tại

Gửi IMPLEMENT_PROMPT.md và REVIEW_PROMPT.md vào hai session tương ứng. Đợt đầu chỉ audit/đề xuất để Control cùng người dùng chốt cấu hình; chưa dispatch sửa firmware hoặc dịch vụ. Hai session ghi báo cáo riêng, Control mới cập nhật trạng thái chung.
