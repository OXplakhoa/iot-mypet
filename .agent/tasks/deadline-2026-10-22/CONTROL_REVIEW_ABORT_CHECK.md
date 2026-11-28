# Control — kiểm tra sau abort Review, 20/10/2026

- Người dùng báo review chạy lâu/nóng máy và đã abort. Control không chạy lại review hoặc test.
- Process metadata lúc kiểm tra: bash PID 5568 (PPID 1, PGID 5554), khoảng 5h28m, CPU 94.7%; bash PID 9525 (PPID 1, PGID 9514), khoảng 5h06m, CPU 95.2%. Cả hai có chữ ký command chứa mypet/review và cwd tại snapshot LOCAL-20261019/mosquitto. Không in raw args/secret.
- Hai process đã thành orphan sau khi tác vụ cha kết thúc. Đây là tải CPU còn sót đã xác nhận; chưa kết luận chính xác lỗi code/vòng lặp của từng repro vì chưa đọc nội dung các script tạm.
- Control xác minh lại identity rồi SIGTERM từng PID; process nào còn sống mới SIGKILL. Sau đó cả hai không còn chạy. Không dừng process ứng dụng khác hoặc Docker.
- Docker CLI không kết nối được vì socket `/Users/khoado/.docker/run/docker.sock` không tồn tại tại thời điểm kiểm tra; chưa xác minh trạng thái từng container. Không tự khởi động Docker.
- Manifest snapshot vẫn khớp 19/19 file; `REVIEW_LOCAL.md` chưa tồn tại. Không có Review PASS. Không suy ra toàn bộ ghi chú chưa lưu đều mất; chưa đọc history session ngoài trong lượt này.
- Khi resume Review: bắt đầu bằng lưu findings đọc code vào report, không chạy lại matrix/build/repro treo; mọi test sau đó cần deadline và cleanup toàn bộ child process. Người dùng tự điều phối session, Control chưa gửi tin hoặc resume thay.
