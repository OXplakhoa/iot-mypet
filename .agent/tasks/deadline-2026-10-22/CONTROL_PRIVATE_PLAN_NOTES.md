# Control — đối chiếu PRIVATE_BROKER_PLAN, 19/10

Đã đọc kế hoạch 308 dòng. Local image/plugin/ports/runtime là kết quả Implement báo cáo, Control chưa chạy lại Docker. Chưa có broker riêng thực thi hoặc E2E; kế hoạch không phải kết quả nghiệm thu. D-13 giữ nguyên; hosting, chi phí và Wokwi entitlement chưa được người dùng chốt.

## Có thể dùng làm cơ sở

Mosquitto riêng, pin image/version/digest đầy đủ, TLS, anonymous disabled, tài khoản/ACL theo vai trò; dùng lại Node-RED/dashboard/CLI. Tách local broker tests khỏi Wokwi E2E. Local-first không đồng nghĩa chốt laptop là hosting cuối cùng.

## Sửa trước triển khai

1. **Không bắt buộc recreate Node-RED để thêm network.** Docker hỗ trợ `docker network connect` cho container đang chạy. Kiểm tra hiện trạng, alias, tuyến/default gateway; attach network chỉ khi cần, giữ network cũ; mô tả disconnect rollback và cấu hình tái tạo sau này. Không tự restart/recreate Node-RED hoặc thay flow_01.
2. **Hostname verification phải đạt trên ESP32**, không chỉ “ghi đúng quan sát”. Sai CA, cert hết hạn hoặc hostname/SAN sai phải fail; nếu thư viện không đáp ứng thì sửa/thay thiết kế trước nghiệm thu. NTP/clock là dependency của TLS và TTL, không tự bỏ kiểm tra.
3. **Broker restart không bảo đảm thấy LWT offline.** Broker bị kill không thể tự phát Will trong lúc nó ngừng chạy. Tách test mất kết nối client khi broker còn hoạt động (LWT), khỏi restart/crash broker (client disconnect, stale, reconnect, birth, không feed). Persistence không tự tạo application dedup sau reboot.
4. **Testpub chưa đủ quyền để chạy M-command tests.** ACL debug-only không thể phát lệnh feed. Chuẩn bị feeder test riêng dưới cây test, tài khoản publisher chỉ được cmd của feeder test; không mở quyền toàn cây feeder thật hoặc dùng observer giả làm test publisher. Tài khoản observer vẫn read-only.
5. **requestId/TTL không phải chữ ký.** Sửa mô tả “lệnh đã ký requestId/TTL”; đây là metadata correlation/freshness. Xác thực và authorization do broker/TLS/ACL thực hiện.
6. **Không tự chốt dashboard local-only.** Đây là giả định staging có thể dùng khi chưa yêu cầu remote access; user chưa xác nhận phạm vi cuối. Editor auth không thay dashboard auth. Không public editor/dashboard trong assignment local.
7. **Secrets và build:** password hash, CA/server private key, real credential cũng không vào snapshot; CA public cert có thể phân phối. File quyền 0600 còn phải đúng UID/GID để broker đọc được. Không giả định mọi CLI hỗ trợ prompt/env cho password: kiểm tra help đúng version, chọn phương thức local không lộ argv/log/history. Binary có nhúng credential vẫn là sensitive; không phát hành public binary đó. Mẫu `grep` chỉ hỗ trợ kiểm tra, không chứng minh không lộ secret. Cấp credential simulation riêng có thể thu hồi và kiểm tra đúng đường build/run Wokwi.
8. **Giá/hosting chưa thể coi là đã xác nhận.** Control mở https://www.hetzner.com/cloud/ nhưng nội dung trang hiện không cung cấp bảng giá cụ thể trong kết quả đọc. Con số CX22 €4.49 và domain ~$10/năm trong kế hoạch chưa được Control xác nhận. Cần quote đúng SKU/region/IPv4/tax/backup tại thời điểm chọn, không mặc định giá cũ. Let's Encrypt có IP cert ngắn hạn 160 giờ (khoảng 6 ngày), cần client/profile và lịch tự renew sớm hơn expiry; không chờ hết 6 ngày mới renew. Renew phải kèm kiểm tra broker reload cert.
9. **Private Gateway/headless:** xác minh mode và entitlement thực dùng trước chọn. Không gộp hạn chế gateway browser và CLI thành kết luận chung khi chưa có nguồn/thử nghiệm cho CLI.

## Bước tiếp theo đề xuất

- Chuẩn bị/cài broker local độc lập để kiểm tra TLS/auth/ACL bằng CLI trước; không phụ thuộc lựa chọn VPS. Không import MyPet flow hiện tại, không recreate Node-RED.
- Tiếp tục C-B01–C-B05 và 3P/BOM trong khi chờ hosting.
- Người dùng đang được hỏi chọn VPS trả phí / local + Private Gateway / không phí định kỳ. Chưa mua/provision dịch vụ hoặc đăng ký gói.

Nguồn Control đã mở:
- https://docs.docker.com/reference/cli/docker/network/connect/
- https://www.hetzner.com/cloud/
- https://letsencrypt.org/2026/01/15/6day-and-ip-general-availability/
- https://wokwi.com/pricing
