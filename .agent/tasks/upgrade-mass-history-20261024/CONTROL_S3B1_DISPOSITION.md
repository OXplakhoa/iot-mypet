# Control — nhận S3B, giao delta S3B.1, 26/10/2026

Tiếp tục phạm vi người dùng đã giao: xử lý kết quả và delegate bước tiếp theo, giữ DeepSeek v4.1 / Muse Contributor. Đây là sửa nhỏ trên bản thử nghiệm riêng, chưa promotion vào runtime người dùng.

## Kết quả đã đọc/kiểm

- REVIEW_S3B SHA256 `5b23d39926f823d8d2b62a3777bc214485c3c52a5292265f5b3b10b04a6b4ccc`.
- Review evidence SHA256 `ecdc2e364539760ff64955ba81bfffab56300b7493e43c7eeea402c2739cfdeb`.
- Review xác nhận tự tái hiện 10/10 nhóm,174/174 assertions,exit0 trên real Node-RED test runtime. Không P1/P2, còn N1–N3 cần sửa/kiểm trước promotion; N4 dual failure code giữ giới hạn đúng.
- Control kiểm manifest S0/S0.1/S2/S3A/S3B:9/9,9/9,7/7,11/11,16/16. Không rerun suite trong lượt này.

## Hiệu chỉnh nguồn, không sửa report Review

Review mục1 trích thời gian run 02:20:06–02:20:09Z (giống vòng S3A), nhưng evidence JSON của S3B ghi **03:42:12.301–03:42:16.954Z**. Dùng timestamp evidence trong handoff, không lặp prose sai. Hash các target khớp.

Control đọc `flow/schema.sql`: bảng cycles của fixture **chưa có cột accepted_at_utc**, không chỉ thiếu giá trị trong INSERT như mô tả N1. S3B.1 cần sửa schema fixture, SQL/bind allowlist/read-back và tests cùng nhau; không giả định SELECT cột này trên S3B cũ sẽ ra NULL. Không sửa candidate S3B đã review.

## Scope S3B.1

Tạo ứng viên mới `work/history-s3b1-20261026/` từ allowlist source S3B, giữ old16/16. N1: lưu/đọc đúng thời điểm accepted của cycle, kể cả fallback terminal có provenance và duplicate/retry không bịa/đổi mốc đầu. N2: completed+gram đã commit còn nguyên sau shutdown/reload đúng fileDB. N3: giữ chính sách retry ưu tiên hiện có nhưng công bố rõ FIFO chỉ cho lần chạy đầu; max3 attempts + test có job đang chờ vẫn tiến triển khi job trước retry hết hạn. Không đổi scheduling chỉ để làm đẹp tên FIFO, không thêm retry lệnh feed.

Giữ actual runtime/sqlite/Catch/queue/rollback, M3 default NULL và shutdown limitation. Chỉ sửa tối thiểu liên quan N1–N3, chạy suite đầy đủ một lượt cuối, report và delta Review độc lập. Implement có thể viết promotion trial plan ngắn trong slice mới (giả định/điều kiện/rollback/điểm cần duyệt), không đọc/import/sửa runtime người dùng hoặc chạy plan. Không đòi UI/cách cân trước các sửa độc lập này.

Review chuẩn bị checklist trước; đợi READY/new completion/hashes stable tối đa45phút rồi kiểm candidate. WAITING không phải review verdict. Chưa có kết quả S3B.1 tại lúc giao. Không tự dọn scratch cũ bị guard chặn.
