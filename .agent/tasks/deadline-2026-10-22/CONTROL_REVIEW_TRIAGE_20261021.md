# Control — nhận Review và hai bản nháp, 21/10/2026

Nguồn: REVIEW_LOCAL.md (Review độc lập, hoàn tất báo cáo 20/10), IMPLEMENT_LOCAL_BROKER.md, THIET_KE_3_PHAN_DRAFT.md, BOM_CHI_TIET_DRAFT.md. Lượt Control này đọc/đối chiếu, không chạy lại tests/Docker, không cấp Review PASS hoặc manual acceptance.

## Kết luận điều phối

- LOCAL-20261019 chưa đủ điều kiện provision tài khoản thật, import flow hoặc demo V2. Review báo 26 findings, gồm 3 mục P0 và các P1 firmware/flow/build/harness. Không yêu cầu user chạy provision hiện tại.
- “15/15 PASS” trước đây là kết quả Implement của ma trận hiện có, không phải nghiệm thu 15 yêu cầu: F-06/F-07 cho thấy ít nhất hai assertion thiếu. Các regression 5/5 và 7/7 chỉ chứng minh các case hiện có; Review phát hiện đường lỗi chưa được bao phủ.
- Snapshot cũ giữ bất biến. Sửa và Review delta trên snapshot mới. Có thể phân loại lại mức độ/diễn đạt từng finding nếu Implement có bằng chứng phản biện; không tự đóng theo lời khẳng định.

## Lượt sửa theo thứ tự

1. **L-1 (dispatch ngay, nhỏ):** F-01/F-02/F-03/F-13/F-20 — provision thứ tự thư mục/CA, lỗi phải truyền ra caller, EOF thoát nhanh, health.opts cùng password vừa tạo, log ownership và một đường lệnh chuẩn. Đóng bằng root throwaway + dummy password, không tài khoản thật. Không sửa main.cpp/flow trong lượt L-1.
2. **L-2:** F-04/F-05/F-17 (đóng servo dù sensor fault/mạng lỗi), F-22 validation, F-16 API-state handling; F-26 ghi rõ semantics reject/dedup. Không chỉ chuyển publish từ sau OPEN sang trước OPEN rồi gọi là đã hết reentrancy: callback phải có đường xử lý có giới hạn, đảm bảo action không lặp do nested MQTT poll. Dùng mock/stub có ý nghĩa cho source regression; Wokwi motion vẫn cần đo riêng.
3. **L-3:** F-08/F-09/F-15/F-21 — history đúng mảng, timeout là unknown outcome chứ không cancellation, late completed vẫn reconcile + audit trace; không prune unresolved requests; hạn chế lệnh mới khi outcome chưa rõ/offline/stale. Deadline phải xét TTL + clock skew + ngân sách xử lý/transport đã ghi; không coi “timeout < TTL” một mình là chứng minh đã xả trùng. Chặn spam/retry là yêu cầu hành vi bổ sung cần test. Invalid gauge cần UI evidence, không suy ra null là UI đúng.
4. **L-4:** F-10/F-11/F-12/F-18 — pin dependency thực dùng, CA/credential injection/build tái chạy được, README local/private đúng, hướng dẫn Node-RED TLS/credential. CA public được chia sẻ; private key/password không vào nguồn/snapshot/public binary.
5. **L-5:** F-06/F-07/F-14/F-19/F-23/F-24/F-25 — harness isolate theo container/project/port/root, no destructive tests mặc định, positive-control cho negative subscribe delivery và retained-topic capture; backup đúng volume/restore verification; cleanup. Hỗ trợ báo cáo version-sensitive parsing thay vì hứa structured reason API không có trong CLI.

Mỗi lượt lưu report/diff/hash sớm. Test tuần tự, có deadline và cleanup child process; không chạy 2 repro/bash nền song song. Không chạy lại toàn bộ matrix chỉ vì một case đổi. P3 nhỏ gộp vào file đang sửa, không mở refactor lớn.

## Các lựa chọn/đầu vào hiện tại

**Quyết định người dùng đến sau triage:** D-15 đã chọn TCP tunnel qua Internet khi demo, không VPS; D-16 laptop dashboard là chính và điện thoại nếu khả thi. Control đề xuất mobile browser cùng Wi-Fi, chưa phải native app/remote Internet requirement. Không hỏi lại hai lựa chọn này. L-1 không đổi phạm vi. Những dòng “đang hỏi” bên dưới là lịch sử trước câu trả lời.

- D-13/D-14 đã chốt: broker riêng có đăng nhập, chạy laptop, tắt máy thì dừng. Không mở lại VPS.
- Control đề xuất target lịch theo Asia/Ho_Chi_Minh từ timezone người dùng. Đây là cấu hình mục tiêu đề xuất, không khẳng định cron đã chạy giờ Việt Nam. Chọn cách áp dụng không recreate Node-RED tuỳ tiện; kiểm tra inject node capabilities/version và effective timezone, sau đó chứng minh lịch thật. Nếu cần thay runtime timezone/restart, chuẩn bị concrete diff + backup/rollback trước thao tác.
- Đường Wokwi và phạm vi dashboard đang hỏi người dùng bằng lựa chọn rõ ràng. Không tự bật public tunnel/mua plan/import flow trong lúc chờ. TCP relay chỉ chuyển tiếp về broker local, không đổi broker thành công cộng; vẫn cần đúng SAN/TLS/auth và cleanup. Mock client chỉ kiểm thử middleware, không thay Wokwi E2E.
- `nodered` giữ ACL deny publish debug theo nguyên tắc hiện có; không cần mở debug để sửa L-1. Tài khoản test riêng làm việc đó khi cần.

## Hai bản nháp tài liệu

- 3P đã có sơ đồ/MQTT/wiring/test-plan, nhưng phải cập nhật theo findings: ghi “đã viết, cần sửa theo Review”, không dựa 7/7 để khẳng định UI/history/timeout đúng. Container cron UTC là phát hiện từ Implement, Control chưa chạy xác minh runtime ngày 21/10.
- BOM có 38 dòng và tổng một phần 356.640đ theo bản nháp. Chưa là tổng mua đủ hoặc giỏ hàng hiện tại được Control xác nhận. Có dòng giá cũ, giá chưa VAT và 25 dòng chưa có giá; không kết luận trần 500k chắc chắn thiếu khi chưa đủ dữ liệu.
- A1 gọi lỗ 2,54mm/khoảng cách 25,4mm là “chuẩn DevKit” chưa có bản vẽ đúng SKU; đang ghép với trụ M3 nên không được chốt là lắp vừa. Kiểm tra đúng board/lỗ và chọn gá kẹp/khay nếu không có lỗ. A3 không mặc định tai servo là ren M3. A5 không được suy ra servo đủ lực chỉ từ chiều dài tay đòn và torque stall; giữ giả thuyết chờ geometry/tải/nguồn.
- Chưa mua linh kiện: đổi đầu vào “đo bo/đọc túi khi nhận trước 21/10” thành “chọn đúng SKU + bản vẽ/datasheet có nguồn; kiểm tra khi nhận”. User chỉ cần đo hạt/thể tích khi thực sự có hạt; chưa có số thì vỏ/BOM cơ khí là đề xuất có giả định.

## Gate tiếp theo

L-1 đạt qua checks có giới hạn → delta Review L-1; L-2–L-5 tiếp nối. Chỉ sau gate provisioning mới hướng dẫn người dùng tạo credential thật. Node-RED import và Wokwi/E2E có gate riêng; deadline 22/10 chưa phải kết quả đã đạt.
