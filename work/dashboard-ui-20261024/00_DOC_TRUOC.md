# IoT MyPet — bản bàn giao gọn, 23/10/2026

Đây là project root, mở terminal tại đây; không dùng đường dẫn /Users/khoado/... của máy cũ.

## Hiện tại

Đã có firmware ESP32/Wokwi V2, private MQTT TLS/auth/ACL, flow Node-RED, dashboard front TLS/auth, thiết kế3phần và BOM. Implement báo8suite/309assertions không lỗi; log kèm trong evidence/W07/logs/. Control chỉ kiểm hash/file, không rerun. REVIEWFIX CHƯA được Review độc lập. REVIEW_OVERNIGHT.md là review của bản trước, dùng làm checklist lỗi cần xác minh đã sửa.

Đã test stack staging cô lập, chưa chạy E2E Wokwi→broker laptop→Node-RED→dashboard mục tiêu. Chưa có tài khoản thật/import vào Node-RED chủ máy/tunnel thật/điện thoại thật; chưa phần cứng hay gram. Chưa quan sát lịch thật07:00/18:00. Deadline22/10 đã qua, chưa chốt hạn mới.

## Đọc và làm tiếp

1. Đọc file này, SOURCE_OF_TRUTH.md (quyết định D-01…D-16), IMPLEMENT_REVIEW_FIX_20261022.md, FINDING_CLOSURE.md. Dùng NEXT_REVIEW_PROMPT.md để Review delta trước vận hành.
2. Sau Review đạt: người vận hành tạo credential mới tại máy, cấu hình broker/Node-RED theo mosquitto/RUNBOOK.md; nếu máy mới chưa có Node-RED thì dựng runtime riêng có dashboard theo test fixture, không giả định container/volume laptop cũ có sẵn. Giữ coursework nếu có.
3. Chuẩn bị TCP endpoint, cert SAN/hostname đúng và Wokwi token, chạy E2E hai chiều và negative cases, lưu log/video. Không mua dịch vụ khi chưa được đồng ý.
4. Dashboard điện thoại cùng Wi-Fi qua8443 có TLS/auth, editor1880loopback; cài CA trust đúng, không bypass TLS. Kiểm trên điện thoại thật. Không hỏi lại muốn phone hay VPS: laptop-only và phone cùng Wi-Fi đã chốt.
5. Hoàn thiện24giá BOM còn thiếu và xác nhận kích thước/hạt thật; không bịa giá hay suy ra gram từ mô phỏng.

## Kiểm và chạy nhẹ

```sh
shasum -a 256 -c HANDOFF_SHA256SUMS
node evidence/W07/function-tests.js nodered/mypet-flow.json
bash evidence/W07/test-mqtt-guard.sh
```

Kết quả Implement báo: flow64/0, guard21/0. Dependencies trên máy mới: Docker khi chạy Docker tests, Node>=18, Python>=3.10, OpenSSL, mosquitto clients; PlatformIO cho build. Không mang dependency/cache/runtime trong ZIP. Docker suites chỉ chạy tuần tự khi cần, dùng deadline và cleanup tài nguyên có ownership; không rm theo grep tên hay docker-prune. ca_cert.h phải sinh theo RUNBOOK trước build/Wokwi.

## Bằng chứng đóng băng

Snapshot .agent/tasks/deadline-2026-10-22/snapshots/REVIEWFIX-20261022/:54entries, manifest SHA2562bf1014761b1787c319cefee9756aa1a8f6b1b74f5f85029624b7912a55ca0a0.53file source mapped + PATH_MAPPING.md. Không sửa snapshot; code đổi thì chụp bản mới và Review delta. Giữ simulation/wokwi_week2/ nguyên vẹn.

## Giới hạn gói gọn

Chỉ source, current tests/logs, docs thiết kế/BOM/vận hành, current snapshot và một report Review trước. Không references, textbook/slide, các candidate trùng source, snapshot/log/handoff cũ, agent chat, credential/private key, build cache hoặc Docker data. SOURCE_OF_TRUTH và report cũ giữ nguyên bản nên link lịch sử ngoài phạm vi gói có thể không tồn tại; đó không phải dependency thiếu. Yêu cầu môn học đã tóm trong docs/DOI_CHIEU_YEU_CAU_GIANG_VIEN.md; workbook không kèm theo yêu cầu chủ dự án.

Không tự commit/push/purchase/expose. Không tự gắn E2E_PASS/MANUAL_PASS. Scheduler cũ PAUSED, không đụng tmux/automation máy chủ cũ.
