# MyPet redesign: references (verified 2026-12-03)

Ghi chú xác minh: mọi link dưới đây đã được fetch bằng `curl -L` ngày 2026-12-03 và trả HTTP 200. Đây là kiểm tra link sống, chưa phải đọc toàn bộ nội dung từng trang; phần "học gì" là điểm cần nhìn khi mở trang, hãy xem lại trước khi dùng làm căn cứ chính.

## A. Website references

| # | URL | Loại | Học gì (tối đa 2 điều) |
|---|-----|------|------------------------|
| 1 | https://www.home-assistant.io/dashboards/tile/ (verified 2026-12-03) | Smart home | Tile card: một thẻ = một thiết bị, icon + tên + state ở dòng phụ; màu icon đổi theo state (on/off) thay vì badge chữ. Dùng cho thẻ "Mun / thiết bị" (online/offline). Features dưới thẻ (nút nhỏ) cho hành động chính: mẫu cho nút "Cho ăn". |
| 2 | https://www.homey.app/en-us/ (verified 2026-12-03) | Smart home | Cách trình bày nhiều thiết bị bằng thẻ lớn, ít chữ, trạng thái đọc nhanh bằng màu/icon; áp dụng cho bố cục laptop-first một trang. |
| 3 | https://www.litter-robot.com/litter-robot-4.html (verified 2026-12-03) | Pet tech | Cách trang sản phẩm phần cứng giải thích cơ chế bằng ảnh/diagram cắt lớp có chú thích: mẫu cho minh hoạ chai ngược + cổng servo + bát. Cách chia nhỏ tính năng thành các khối có một ý. |
| 4 | https://petlibro.com/ (verified 2026-12-03) | Pet tech | Máy cho ăn cạnh tranh trực tiếp: xem cách họ hiển thị lịch ăn, lượng thức ăn còn lại và cảnh báo hết/kẹt hạt. Đối chiếu thông tin bắt buộc phải có trên dashboard của MyPet. |
| 5 | https://vercel.com/products/observability (verified 2026-12-03) | Monitoring | Biểu đồ nhỏ, nhiều khoảng trắng, màu cảnh báo dùng tiết kiệm (chỉ khi có vấn đề). Mẫu cho line chart mức hopper 7 ngày. |
| 6 | https://grafana.com/grafana/dashboards/ (verified 2026-12-03) | Monitoring | Dashboard thực tế: stat panel + threshold màu (xanh/vàng/đỏ) cho một con số. Dùng cho % hopper với ngưỡng thấp. Nhìn cách sắp panel theo mức ưu tiên thông tin. |
| 7 | https://linear.app/ (verified 2026-12-03) | Craft | Hệ typography + neutral palette + một accent duy nhất; độ tương phản tinh tế giữa nền, thẻ, viền. Mẫu cho "catchy nhưng minimal". |
| 8 | https://devouringdetails.com/ (verified 2026-12-03) | Craft (Rauno) | Chi tiết tương tác nhỏ (hover, focus, timing) giải thích kèm demo: dùng làm checklist độ hoàn thiện cho nút, thẻ, tooltip. |
| 9 | https://teenage.engineering/products/op-1 (verified 2026-12-03) | Craft phần cứng | Trang sản phẩm đưa vật lý của thiết bị lên trước (ảnh, sơ đồ), ít UI chrome. Mẫu cho cách vẽ cơ chế như một vật thể có thật, không như icon. |

## B. Motion references

| # | Kỹ thuật (term) | Link | Dùng ở đâu | Duration / easing |
|---|-----------------|------|-----------|-------------------|
| 1 | Number ticker / rolling digits (NumberFlow) | https://number-flow.barvian.me (verified 2026-12-03) | % hopper, gram, "còn X bữa" khi MQTT cập nhật. Lưu ý: là web component, dùng được ngoài React nhưng phải kiểm tra tương thích AngularJS ui_template. | 400-600 ms, spring nhẹ hoặc `cubic-bezier(.2,.8,.2,1)` |
| 2 | Toast stack (Sonner) | https://sonner.emilkowal.ski (verified 2026-12-03) | Phản hồi "đã gửi lệnh / đã nhận (accepted) / hoàn tất / không rõ kết quả". Ý tưởng dùng được; bản React cần port thủ công sang vanilla/CSS. | vào 300-400 ms `ease-out`, tự ẩn 4 s (lỗi/unknown: không tự ẩn) |
| 3 | Skeleton / shimmer placeholder | https://ui.shadcn.com/docs/components/skeleton (verified 2026-12-03) | Lúc chờ retained MQTT / lịch sử tải lần đầu. | pulse 1.5-2 s, `ease-in-out`, lặp; tắt khi có dữ liệu |
| 4 | Line draw-in (stroke-dasharray + stroke-dashoffset) | https://developer.mozilla.org/en-US/docs/Web/CSS/stroke-dashoffset (verified 2026-12-03) | Line chart mức hopper 7 ngày, chạy một lần khi hiện. | 700-900 ms, `cubic-bezier(.3,.7,.2,1)`, một lần |
| 5 | View transitions (đổi view 7/30 ngày, mở developer panel) | https://developer.mozilla.org/en-US/docs/Web/API/View_Transition_API (verified 2026-12-03) | Chuyển 7 ngày <-> 30 ngày của lịch bữa ăn. Fallback: đổi tức thì nếu trình duyệt không hỗ trợ. | 200-250 ms, `ease-out` |
| 6 | Presence ping dot (pulse ring bằng CSS keyframes, tham khảo thư viện) | https://animate-ui.com (verified 2026-12-03) | Chấm online/offline: online có vòng ping chậm, offline tĩnh màu xám. Chuyển trạng thái đổi màu trong 250 ms. | ping 2 s, `ease-out`, lặp; màu 250 ms `ease` |
| 7 | Toggle/switch, spring thumb (motion.dev examples) | https://motion.dev/examples (verified 2026-12-03) | Bật/tắt lịch 07:00/18:00, toggle developer panel. | 200 ms, spring stiffness ~500 damping ~30 hoặc `ease-out` |
| 8 | Press feedback (scale 0.97 khi nhấn) + gate open/close servo (rotate SVG) | https://emilkowal.ski/ui/you-dont-need-animations (verified 2026-12-03) | Nút "Cho ăn"; cổng servo trong minh hoạ quay theo trạng thái ACK (accepted: mở, completed: đóng). | nút 120 ms `ease-out`; cổng 400-600 ms `ease-in-out`, phản ánh trạng thái thật, không loop giả |

Tài liệu phụ: https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-motion (verified 2026-12-03), https://www.nngroup.com/articles/response-times-3-important-limits/ (verified 2026-12-03, ngưỡng 0.1 / 1 / 10 s cho phản hồi).

Không đưa vào danh sách chính (link sống nhưng chưa thấy điểm cụ thể cần): https://www.reactbits.dev, https://motion-primitives.com (verified 2026-12-03, 200).

## C. KHÔNG nên animate

- Không giả lập kết quả cho ăn: không animate kibble rơi/bát đầy trước khi có ACK `completed`. Trạng thái unknown (timeout) hiển thị tĩnh, không spinner vô hạn.
- Không animate liên tục khi offline hoặc khi dữ liệu cũ (stale): chấm offline tĩnh, số không "nhảy".
- Không ticker cho giá trị HC-SR04 thô dao động nhiễu; chỉ animate giá trị đã làm mượt/đã chốt, và không animate mỗi mẫu.
- Không animate các thao tác an toàn/lỗi: toast lỗi, cảnh báo hết thức ăn, nút xác nhận (hiện ngay, không trễ, không nảy).
- Không animate developer console/log/payload MQTT (cần đọc và copy), bảng số liệu, nhãn trục biểu đồ.
- Không dùng parallax, glow/neon lặp, confetti, hiệu ứng mèo chạy nền: trái hướng "minimal".
- Không animate thuộc tính layout (width/height/top); chỉ `transform` và `opacity`. Tôn trọng `prefers-reduced-motion`: tắt ping, draw-in, shimmer; giữ đổi màu tức thì.
- Không animate lại biểu đồ mỗi lần dữ liệu cập nhật (chỉ draw-in lần đầu).
