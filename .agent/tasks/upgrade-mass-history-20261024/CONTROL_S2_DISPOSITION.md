# Control — nhận S0.1, giao S2 cô lập, 25/10/2026

Người dùng báo hai agent đã xong và yêu cầu tiếp tục delegate. Đây là ủy quyền giao bước tiếp theo qua đúng tmux `iot`/`impl`/`rev`, giữ DeepSeek v4.1 và Muse Contributor. Không mở rộng sang UI, firmware, user runtime hoặc mua hàng.

## Bằng chứng Control vừa kiểm

- Đã đọc `IMPLEMENT_S0_1.md`, `REVIEW_S0_1.md` và phần schema/lifecycle/policy/T1–T10 của bản `revised-s0-1`.
- S0 manifest **9/9**, S0.1 manifest **9/9**, không mismatch. Hai pane đúng workspace/model, đều `OK done`, chưa có nhiệm vụ mới khi kiểm.
- `REVIEW_S0_1.md` SHA256 `7078f30aeaefaa2a5e7beed803549c2d7c1141b014777571e6edbefc53e8c82f`.
- `IMPLEMENT_S0_1.md` SHA256 `e86af6f76c61c0e2504f19896b177baa33b8e2d81fc158898a5f9365121907b1`.
- `S0_1_MANIFEST.sha256` SHA256 `893519fc929fdea875bf66c8c55d02b51e60e3a2d725a66c776708a00a5b8737`.
- Plan cân/lịch sử SHA256 `d19144fe809c105e6a59e37e6d15b46b0fa0bfc8756b5cc405256d3c5705665c`.
- Local CLI quan sát được `/opt/homebrew/bin/node` v26.7.0 và `/usr/bin/sqlite3`; chưa kiểm API SQLite hay chạy SQL trong lượt Control.

## Disposition

Tiếp nhận R1–R7 đã được Review độc lập xác nhận sửa trên giấy. Tin nhắn xin báo giá trong `docs/purchase-20261024/revised-s0-1/TIN_NHAN_GUI_NGUOI_QUEN.md` gửi được; chưa được đặt hàng/gia công. Không cần thêm vòng sửa giấy cho ba P3 tư vấn.

Giao **S2 cô lập**: một adapter/harness thử nghiệm cùng schema/query và T1–T10 chạy trên SQLite thật trong file tạm. Bổ sung kiểm trường hợp chén nhẹ (S01-N1), timeout NULL (N2), UNKNOWN qua biên ngày (N3), duplicate/rejected/late và rollback khi lỗi. Đây là bằng chứng phần mềm cô lập; không chứng minh Node-RED/MQTT/firmware/thiết bị.

Các chọn M1/M2/M3 và quy tắc hiển thị ACK muộn vẫn chưa được người dùng chốt. Tests dùng fixture cho từng nhánh và mặc định an toàn M3, không chọn thay. Quy tắc chén nhẹ là predicate thử nghiệm trong harness, không tuyên bố detector vật lý được kiểm chứng. Các điều chỉnh cần thiết để chạy được SQL nằm riêng trong slice và phải ghi delta với plan, không sửa âm thầm tài liệu đã review.

Implement chỉ viết `work/history-s2-20261025/` và report/manifest/readiness marker của task. Review đọc baseline trong lúc chờ, chỉ kiểm candidate hoàn chỉnh có marker và hash ổn định; được chạy một lượt bounded suite độc lập trên DB tạm. Không viết vào source Implement. Không sửa product/Week2/V2 hoặc cài vào container. Control không viết code thay Implement.

Control chưa rerun suite S2 vì chưa có candidate. Build flags Wokwi và giao dịch/binding của Node-RED SQLite vẫn là nghiên cứu cho slice sau, không chặn S2 cô lập. UI/cách cân, số đo và báo giá vẫn cần người dùng/người quen.
