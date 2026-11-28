# Stage 3 — báo cáo polish

Vai trò: Implement theo D-29. Đây là prototype tĩnh, số liệu giả lập; không phải dashboard đã tích hợp hay bằng chứng máy thật. SHA-256 của `index.html`: `68b6c7eb4e29dea934e1a6bdb12c4513224ba9750dd6e89d0eed7b1dd646a6a5`.

1. **Ngày mặc định:** đặt trạng thái mở ban đầu là không có ngày nào. Đã kiểm bằng chạy JavaScript với DOM giả: cả 7 dòng đều `aria-expanded=false`.
2. **Mobile:** thêm viewport, thu kích thước hình trong vùng sẵn có, đặt nhãn ở bên phải hình, điều chỉnh cột lịch và ẩn các mốc 09:00, 15:00, 21:00 dưới 640 px. Đã đọc CSS và cấu trúc; chưa kiểm tra hiển thị thực tế tại 360/390 px, chưa xác nhận không tràn hoặc va chạm nhãn.
3. **30 ngày:** tăng chiều cao dòng, giữ các cột chung với trục; vô hiệu hoá nút dòng vì không có chi tiết và chỉ hiện lời nhắc bấm ở 7 ngày. Kiểm bằng DOM giả: 30 dòng disabled, không có lời nhắc; căn chỉnh trực quan chưa kiểm.
4. **Mất kết nối:** tiêu đề báo mất kết nối khi chưa có bữa lỡ, giữ nút bị khoá và hướng dẫn, biểu đồ chuyển xám và bỏ dự báo; nhãn mô tả biểu đồ cũng phản ánh dữ liệu cũ. Kiểm logic bằng DOM giả tại 06:00 và 23:00 giờ Việt Nam: câu dẫn có/không có bữa tiếp theo, nút, biểu đồ và bữa đã qua bị lỡ; chưa kiểm giao diện thực.
5. **Chưa có cân:** giữ tổng theo số bữa và chú giải riêng; khi thiếu phép đo, hiện “Chưa cân” thay vì số gram bằng 0. Kiểm bằng DOM giả hai mốc giờ: không có gram trong lịch, tổng và hình hôm nay; có số bữa và chú giải phù hợp.
6. **Tối:** thêm viền 1 px cho mặt Mun, dùng màu xám dễ phân biệt hơn cho nét chờ, biểu đồ mất kết nối và đường viền hình canvas. Giữ hai khối token tối và reduced motion. Đã đọc CSS/code; chưa kiểm độ tương phản và canvas khi render chế độ tối.
7. **Bàn phím:** giữ nút HTML gốc cho các dòng 7 ngày, viền `:focus-visible`, khôi phục focus trên dòng sau khi dựng lại lịch; dòng 30 ngày disabled. Đã đọc code; chưa thử phím Enter/Space trên trình duyệt thực.
8. **Khoảng trống thẻ thùng:** bố cục `.main` đã dùng `align-items:start`, thẻ thùng tự cao theo nội dung và không kéo dài theo lịch. Đã xác nhận bằng đọc CSS; chưa kiểm desktop thực tế.

## Kiểm tra và giới hạn

- `node`: cú pháp JavaScript hợp lệ; bộ kiểm logic DOM giả chạy 16 kiểm tra đạt, hai trường hợp giờ 06:00 và 23:00. Đây không phải kiểm thử trình duyệt, layout, màu sắc hay khả năng truy cập thực tế.
- Đã thử Brave headless cài sẵn, dùng bản tạm bỏ stylesheet ngoài và không dùng mạng; tiến trình thoát mã 134 trước khi xuất DOM. Vì vậy không có ảnh hay kết quả render để xác nhận 360/390 px, desktop, dark mode, canvas và bàn phím. Cần Control/Review kiểm các mục này trên trình duyệt; không coi là visual QA PASS.
- Không chạy network, Docker, Node-RED, MQTT hay Telegram; không commit, không promote. Không có kiểm thử phần cứng hay gram thật.
