# CONTROL — Trial Node-RED thật trong thư mục tạm (26/10)

**Quyết định người dùng:** sau khi được giải thích, người dùng chọn **làm trial tạm trước**, xong mới tính đưa vào Node-RED thật.

## Phạm vi được duyệt

- Dựng **Node-RED 5.0.8 thật** trong một `userDir` tạm, chỉ nghe `127.0.0.1`, import bản copy của flow ứng viên S3B.2.
- Chạy tối thiểu: một request `accepted`, một `completed` có 9 g, và một request lỗi cố ý để đi qua Catch/rollback thật.
- Đọc DB tạm, dừng, khởi động lại cùng userDir để kiểm dữ liệu còn nguyên, rồi dọn process/DB/port.
- Không đọc/sửa `~/.node-red`, không import flow thật, không MQTT/Telegram/LAN/tunnel/UI/firmware/gram vật lý.
- Candidate S3B.2 và các slice cũ **bất biến**; toàn bộ code trial nằm trong slice mới.

## Vì sao làm trial này

- Test helper đã chứng minh logic writer/flow; trial này kiểm tra phần chưa biết: Node-RED server thật, load custom node + module `node-red-node-sqlite`, admin HTTP, khởi động lại.
- Nếu lỗi, chỉ xóa temp userDir/DB; hệ thống đang chạy không bị ảnh hưởng.

## Gate

- Implement báo trial và evidence; Review độc lập chạy lại từ temp riêng trước khi Control kết luận.
- Trial PASS **không** đồng nghĩa promotion vào runtime người dùng; bước đó vẫn cần phê duyệt riêng.
