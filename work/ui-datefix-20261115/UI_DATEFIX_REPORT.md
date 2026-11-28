# Candidate sửa ngày và chữ hiển thị — Implement 15/11/2026

## Phạm vi và kết quả

Base `work/telegram-cmd-20261027/flows-telegram.json`: SHA-256 `9602245e05e8ad1a7753975fc2d038647968a49386959b1ca90b03d8c6ff29a2`, 142 node. Candidate `flows-datefix.json`: SHA-256 `599cb27827723ffe5e2dc8dedf209691adad14fece0577e195ff5ef21cad9211`, 144 node. `source-flow.json` là bản sao byte của base. Chạy build hai lần cho cùng hash; kiểm thử clock giả 15/15 PASS, chưa Review độc lập.

Delta chính xác: thêm `inject-hist-vn-today`, `fn-hist-vn-today`; sửa `text-event`, `text-status`, `fn-resolve-options`. Các node khác giữ nguyên biểu diễn JSON của từng object. Không thay logic `parseVn`/`vnTodayStart`. Text yêu cầu đủ các trường liên quan; nếu thiếu hoặc rỗng hiện “Chưa có dữ liệu”, số 0 vẫn hợp lệ. Danh sách value/label request-id cho dropdown giữ định dạng cũ.

## Quy tắc ngày

Control đã kiểm tra container TZ unset, chạy UTC; không kiểm tra lại container trong lượt Implement bị cấm dùng container. Inject chạy một lần sau khởi động 1 giây và cron `0 17 * * *` theo timezone runtime UTC, tức 00:00 Việt Nam. Nếu timezone runtime thay đổi, cron này không còn bảo đảm giờ Việt Nam và cần đánh giá lại trước promote.

Function tính ngày dương lịch VN bằng `Date.now() + 7h`, phát timestamp **12:00 VN / 05:00 UTC** của ngày đó cho từng picker, đồng thời đặt `histFrom`/`histTo` trong flow context `hist-tab` (cùng context với `fn-hist-setrange` và `fn-hist-range-query`). Trong browser UTC+7 timestamp thuộc đúng ngày VN, `parseVn` quy đổi lại đầu ngày VN. Khi `histRangeActive` truthy, cả startup lẫn midnight tick không gửi hay sửa hai giá trị; nếu false/unset, cập nhật cả hai. Không có lịch bù nếu runtime tắt đúng lúc midnight; lần khởi động kế tiếp tính lại ngày.

**Giới hạn quan trọng có sẵn:** `hist-ui-tick` gọi `fn-hist-query` mỗi 30 giây, và `fn-hist-query` đặt `histRangeActive = false`; nút `ui-hist-refresh` cũng gọi node này. Vì vậy một khoảng đã áp dụng có thể bị luồng làm mới 7 ngày hiện hữu thay thế trước khi tới midnight. Quy tắc mới chỉ bảo vệ khi cờ thực sự true tại lúc tick, không chứng minh khoảng được giữ qua các lần refresh khác. Ngoài ra chưa nhấn nút truy vấn, chỉnh hai picker vẫn không đặt cờ active, nên tick có thể thay khoảng đang chỉnh. Các hành vi này cần Control/Review quyết định phạm vi sửa tiếp; chưa thay node refresh ngoài delta.

## Broker và tab cũ — chỉ báo cáo

- `b10k27test.mq0` là config `test.mosquitto.org:1883`, autoConnect; `c27iotmqtt.in1` tham chiếu config này và subscribe `testtopic/weathervue/#`. Nó nối đến `d27mqttdbg.out1` và `e27funcparse.01`; parser nối `f27parsedbg.02` và chart `c7chartht.03`. Gỡ broker cần xử lý node input/phụ thuộc hoặc đổi config của nó; chart thực hành sẽ mất nguồn nếu gỡ input mà không thay thế. Không sửa hoặc kết nối broker.
- Dashboard `a7tabenv.01` tên Env thứ tự 1 gồm group `b7groupth.02` và chart `c7chartht.03`; `mytab` là MyPet thứ tự 2, chứa chín group MyPet gồm `hist-db-group`. Đổi thứ tự chạm cấu hình `ui_tab`; gỡ Env cần xử lý group/chart và các đường dây parser ở trên. Chưa thực hiện.

## Bằng chứng và giới hạn

`evidence/tests.stdout.txt`: 15/15 kiểm thử hàm source thực từ candidate, clock giả ở bốn giờ yêu cầu, qua ngày/tháng/năm, luồng setrange/range-query, active/inactive, placeholder, dropdown, config inject và bất biến các node ngoài delta. Text expression được kiểm bằng JavaScript VM, không phải Angular/browser thật. Không chạy Node-RED, dashboard, browser, container, network, Telegram, MQTT, SQL, phần cứng hay production. Chưa chứng minh render browser thực sau midnight, gõ ngày bằng tay, hoặc hành vi picker/đường dây chéo tab trong runtime thực. Không suy ra evidence cân/servo/gram. Source là candidate, chưa Review và chưa promote.

## Thứ tự đề xuất nếu Control và người dùng tiếp tục

1. Review độc lập candidate, đặc biệt refresh 30 giây, dây picker xuyên tab và biểu thức text; quyết định xử lý giới hạn giữ khoảng trước.
2. Sau khi được cho phép, kiểm thử Node-RED/dashboard cô lập, timezone UTC, browser UTC+7, thay đổi ngày qua midnight và nhập tay; kiểm tra không tác động lệnh/feed hoặc hệ thống thật.
3. Người dùng quyết định promote; sau khi được duyệt, Control chuẩn bị backup, kế hoạch rollback, kiểm hash đúng candidate đã Review, áp dụng và xác minh theo quy trình riêng. Chưa deploy trong lượt này.
