# Control — giao S3B Node-RED runtime thử nghiệm cô lập, 26/10/2026

Người dùng đã yêu cầu rõ: delegate bước tích hợp Node-RED thử nghiệm cô lập cho Implement và Review, giữ hai model. Phạm vi mới cho phép runtime thử riêng; không áp dụng vào runtime người dùng hoặc chốt module production/UI/cách cân.

## Baseline và nguồn

- S3A đã được Review độc lập xác nhận module-handler scope: 8/8 nhóm, 98 assertions. Queue single-owner mới là đề xuất, chưa kiểm concurrent dispatch; thiếu binding có thể thành NULL, close callback trả sớm, batch không tự rollback, UPDATE trả [] không nói số dòng đổi.
- REVIEW_S3A hash `9de947260fa1858146bafbc3bf70897a12b2a1e05fda029c1a5712727124074e`; evidence `bdf465194ea0d60339a1c299bbff7a7ab01470ca562f0f1d16ce9e544ba6f632`.
- Manifest S0/S0.1/S2/S3A phải còn 9/9, 9/9, 7/7, 11/11. Không rerun slice cũ in place hoặc sửa report đã review.
- Control đọc [test-helper chính thức](https://raw.githubusercontent.com/node-red/node-red-node-test-helper/master/README.md), [source helper tham khảo](https://raw.githubusercontent.com/node-red/node-red-node-test-helper/master/index.js), [Node-RED embedding API](https://nodered.org/docs/api/modules/v/1.0/node-red.html). Helper dùng runtime thật; helper sink là đầu đo thử, không phải dashboard hoặc thiết bị thật. `master` chỉ tham khảo, phải kiểm release đã cài.
- Metadata npm đọc trực tiếp 26/10 xác nhận `node-red@5.0.8` (Node >=22.9) và `node-red-node-test-helper@0.3.6` tồn tại. Đây là phiên bản fixture thử nghiệm, không phải xác nhận runtime người dùng hiện đang dùng bản nào. Node local đã quan sát v26.7.0 darwin arm64. Giữ `node-red-node-sqlite@2.0.1` + `sqlite3@6.0.1`; lock dependency cụ thể.

## Phạm vi giao

S3B viết slice riêng `work/history-s3b-20261026/`: writer orchestration, flow thử, tests/runtime runner, dependency lock và evidence. Actual Node-RED runtime + actual sqlite nodes + actual Catch routing; không dùng RED shim thay runtime. Đường ghi dữ liệu phải đi qua sqlite node thật, các direct DB reads chỉ làm instrumentation nếu khai báo.

Implement được cài dependency local slice/cache riêng có deadline và chạy runtime dùng thử trên **127.0.0.1, port 0**, DB/userDir/storage temp của riêng lượt chạy. Không dùng cổng1880, không kết nối/đọc settings hoặc credential userDir thật, không Docker, MQTT, tunnel, Telegram, LAN. Dọn bằng stop API của runtime/server và đóng đúng handles do task tạo; không terminate process khác.

Mục tiêu: parameter allowlist/type checks phân biệt NULL hợp lệ với thiếu key; single writer queue sở hữu cả transaction; BEGIN/prepared writes/COMMIT/ROLLBACK tường minh; read-back; lỗi thực qua Catch vẫn có correlation; contention có dispatch overlapping thực, lỗi A không cuốn giao dịch B; bounded queue/retry; shutdown/unload/reload an toàn. Lifecycle module có defect đã biết: không tuyên bố RED.stop xong đồng nghĩa DB đã đóng; phải quan sát close thật và ghi rõ nếu wrapper chỉ bảo đảm một đường shutdown có thứ tự.

Kiểm thống kê NULL/giờ/ngày và ACK lifecycle bằng fixture trong flow thử; M1/M2 chỉ fixture, default M3 vẫn NULL. Không thêm UI/schedule editing/target grams hoặc lựa chọn mua/cơ khí. Không chỉnh source production hoặc package dependency.

Review được chạy lại bounded integration suite độc lập trên temp của mình, pin đầy đủ code/config/dependencies/evidence trước và sau. Nếu candidate chưa xong trong cửa sổ chờ hữu hạn thì ghi WAITING rõ ràng; đó không phải verdict và không tự chạy code slice kế tiếp. Chưa có kết quả S3B tại lúc giao.
