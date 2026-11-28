Đã hoàn thành ứng viên **EMQX + MongoDB ngoại tuyến** cho Control. [Flow ứng viên](/Users/khoado/Documents/ChatGPT/IoT_MyPet/work/emqx-mongo-20261123/flows-emqx-mongo.json) có **93 node**, SHA-256 `934ab12caa88b5de3b8bc3b5daecea48f25ea832a54b4d69d10f8b76c7395253`.

- **Kiểm thử** — 32/32 test ứng viên, 43/43 assertion firmware host, 20/20 tệp khớp manifest. Đã đối chiếu 9 nhóm truy vấn với SQL gốc trên cùng fixture, gồm mốc ngày Việt Nam, gram `NULL` và các hàng `MOCK`. Atlas, EMQX, dashboard trong trình duyệt và bản build ESP32 đã patch còn chờ kiểm tra stage. [Báo cáo Implement](/Users/khoado/Documents/ChatGPT/IoT_MyPet/work/emqx-mongo-20261123/IMPLEMENT_REPORT.md) · [Manifest](/Users/khoado/Documents/ChatGPT/IoT_MyPet/work/emqx-mongo-20261123/EMQX_MONGO_MANIFEST.sha256)
- **Phụ thuộc mới** — `mongodb@6.20.0` và package Node-RED cục bộ `node-red-contrib-mypet-mongo-history@1.0.0`. [Thiết kế](/Users/khoado/Documents/ChatGPT/IoT_MyPet/work/emqx-mongo-20261123/DESIGN.md)

| Delta | ID |
|---|---|
| Thêm 10 | `emqx-mongo-broker`, `emqx-mongo-tls`, `emqx-mongo-store`, `emqx-feed-gate`, `emqx-base-blocked`, `emqx-refresh-gate`, `emqx-gate-state`, `emqx-level-input`, `emqx-level-query`, `emqx-level-result` |
| Sửa 16 | `in-telemetry`, `in-event`, `in-ack`, `in-status`, `fn-telemetry`, `fn-build-cmd`, `mp-ui-tick`, `mp-ui-model`, `hist-writer`, `link-ack`, `link-timeout`, `link-resolve`, `hist-link-in`, `hist-ui-tick`, `s3-template`, `s3-history` |
| Gỡ 29 | `out-cmd`, `hist-db`, `hist-router`, `hist-catch`, `link-pending` và toàn bộ 24 node `hist-sql-*` |

**Các bước thủ công**

1. Tạo EMQX Cloud Serverless, lấy hostname và CA công khai, tạo tài khoản `feeder01` và `nodered`, rồi đặt ACL theo từng topic.
2. Tạo Atlas free, DB và tài khoản giới hạn quyền, rồi thêm IP egress của laptop vào Access List. Điền cấu hình trong môi trường local. [ENV.example](/Users/khoado/Documents/ChatGPT/IoT_MyPet/work/emqx-mongo-20261123/ENV.example)
3. Control chuẩn bị Node-RED stage riêng, cài package đã pin và chạy dry-run trên bản chép SQLite. Đối chiếu số lệnh dự kiến, nhãn `MOCK` và gram `NULL` trước khi duyệt `--apply`. [Script migration](/Users/khoado/Documents/ChatGPT/IoT_MyPet/work/emqx-mongo-20261123/migrate-sqlite-to-mongo.mjs)
4. Kiểm TLS, ACL, retained/LWT, mất kết nối và phục hồi journal trên stage với MOCK. Trước khi thử actuator thật, Control cần xử lý phát hiện trong vòng lặp ESP32. Callback của `poll()` có thể mở servo, sau đó `drainOutbox()` vẫn có thể chờ ACK trong cùng lượt lặp. [Mã firmware](/Users/khoado/Documents/ChatGPT/IoT_MyPet/firmware/pet_feeder_esp32/src/main.cpp:558)
5. Review độc lập trên SHA-256 và manifest, rồi xin duyệt promote sau khi đã chuẩn bị backup và đường quay lại Mosquitto + SQLite.

