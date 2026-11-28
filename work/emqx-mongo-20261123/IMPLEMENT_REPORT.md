# Implement EMQX và MongoDB ngoại tuyến

## Ứng viên

- `flows-emqx-mongo.json` có **93 node**, SHA-256 `934ab12caa88b5de3b8bc3b5daecea48f25ea832a54b4d69d10f8b76c7395253`.
- `source-flow.json` là bản sao byte-for-byte của R3, 112 node, SHA-256 `605ad4000a3bbccb2c22f3cdff08f3025cf3b729d960867ca74c49a34de815b3`. Writer Port B đối chiếu có SHA-256 `68e752612aef25176dfba5b6439e0d946649a75a0580b6aa9a985585e2816272`.
- `DESIGN.md` được viết trước code. Thiết kế giữ query Port B, ngày VN, giá trị gram null và nhãn MOCK theo evidence. Thẻ thùng hạt có đường 7 ngày, phiên bản mẫu MOCK có nhãn và không có dự tính. Dữ liệu thiết bị đủ điều kiện mới hiện “Đủ cho Mun khoảng N ngày.”
- Lưu intent trong journal cục bộ và commit Atlas trước khi giao MQTT. Replay chỉ ghi dữ liệu vòng đời, chặn gửi nếu phát hiện journal lỗi, broker/Atlas chưa sẵn sàng hoặc điều kiện thiết bị hết hạn. Gate dùng API cấu hình broker nội bộ của Node-RED 5.0.8 và cần chạy thử với runtime đã pin.
- Firmware là patch áp lên bản chép của source hiện hành. Dùng header local cho Wi-Fi và EMQX, giữ verify TLS, bỏ telemetry/status tồn từ phiên cũ khi reconnect và giữ thứ tự ACK/event còn lại. Mock candidate dùng public CA và đánh dấu payload MOCK.
- Dùng duy nhất hai ID MOCK được chứng thực trong `evidence/MOCK_MANUAL_ROW_20261027.json` và `evidence/MOCK_FEED_STAGE3_20261117.json` cho SQLite đã có. Quy tắc nhận dạng lệnh live là chế độ thiết bị và dấu MOCK tương ứng của telemetry.

## Delta node

| Loại | Số | ID |
|---|---:|---|
| Thêm | 10 | `emqx-mongo-broker`, `emqx-mongo-tls`, `emqx-mongo-store`, `emqx-feed-gate`, `emqx-base-blocked`, `emqx-refresh-gate`, `emqx-gate-state`, `emqx-level-input`, `emqx-level-query`, `emqx-level-result` |
| Sửa | 16 | `in-telemetry`, `fn-telemetry`, `in-event`, `in-ack`, `in-status`, `fn-build-cmd`, `mp-ui-tick`, `mp-ui-model`, `hist-writer`, `link-ack`, `link-timeout`, `link-resolve`, `hist-link-in`, `hist-ui-tick`, `s3-template`, `s3-history` |
| Gỡ | 29 | `out-cmd`, `hist-db`, `hist-router`, `hist-catch`, `link-pending`, và `hist-sql-{begin,commit,rollback,read-state,insert-command,accept-command,insert-cycle,complete-command,complete-cycle,fallback-cycle,timeout-command,timeout-cycle,resolve-command,resolve-cycle,fail,hourly,daily,range,unknown,request,all,counts,schema,range-rows}` |

Code `fn-build-cmd`, `fn-telemetry`, `fn-ack`, `fn-status`, `fn-sweep`, `fn-resolve`, `fn-freshness`, `fn-status-age`, `fn-event`, `s3-correlate` và `s3-dispatch` khớp byte với R3. Toàn node `tg-*`, `fn-telegram`, `http-telegram` và hai lịch khớp R3. Ba link ACK/timeout/resolve đã được gắn vào đúng tab vì parser Node-RED 5.0.8 bỏ qua chúng ở vị trí `z: "MyPet"` trong snapshot gốc. Không suy ra trạng thái production từ phát hiện source này.

Lệnh `node build-emqx-mongo.mjs --broker=mosquitto` dựng `flows-mosquitto-mongo.json`, dùng lại broker/CA local và giữ Atlas. Quay lại cả Mosquitto lẫn SQLite cần bộ flow, writer, credential store và SQLite đã backup trước chuyển.

## Kiểm tra thực chạy

| Kiểm tra | Kết quả |
|---|---|
| `node --test tests/*.test.mjs` | **32 đạt, 0 lỗi, 0 bỏ qua**. Có 9 phép đối chiếu nhóm truy vấn SQL thật với pipeline chạy trong fake Mongo trên cùng fixture qua nửa đêm, tháng và năm VN. Có phạm vi rỗng, tất cả gram null, mức 0, ACK muộn, MOCK, và command thiếu cycle. |
| Gate, journal và migration trong suite | Thứ tự commit trước khi giao cho stub, fail-closed, tránh gửi sau mất freshness, cancellation, rollback transaction giả, restart/replay, partial redeploy, giữ UNKNOWN, khóa nhãn MOCK, dry-run read-only và import chạy lại. MQTT stub chỉ nhận object trong tiến trình. |
| Mã Node-RED 5.0.8 có sẵn | Parser nhận cả ba link đã sửa, broker đọc được config TLS, hostname và phương thức nạp credential. Chỉ khởi tạo config trong tiến trình, không gọi `connect()`. |
| Firmware host regression W07 | **43 đạt, 0 lỗi** cho các header controller/parser/outbox gốc. Patch áp thành công trên bản chép, kiểm tra source giữ CA/retain và bỏ status/telemetry cũ lúc reconnect. Chưa biên dịch chương trình ESP32 đã patch. |
| Mock và dashboard | AST Python, từ chối envelope retained trước khi parse, cú pháp JS dashboard đều đạt. Chart và các trạng thái lỗi/dự tính có test hàm. Chưa render bằng dashboard 3.6.6 trên browser. |

SQLite fixture nằm trong RAM hoặc thư mục tạm dưới ứng viên và đã được dọn sau test. Không cài package, không mở socket, không truy cập tài khoản thật, không đọc snapshot của volume. Số 6 commands là kỳ vọng từ prompt, cần kiểm bằng dry-run trên bản chép do Control tạo. Atlas transaction, EMQX TLS/ACL/LWT và hành vi Node-RED có đầy đủ node trên stage vẫn cần test live.

**Phát hiện firmware cần Control xử lý trước khi thử actuator:** baseline gọi `mqttClient.poll()` rồi `drainOutbox()` trong cùng nhánh, với điều kiện FEEDING được kiểm trước `poll()`. Callback lệnh có thể mở servo ngay trong `poll()`, sau đó lượt lặp vẫn gọi `drainOutbox()`; publish QoS 1 có thể chờ ACK trong khoảng servo mở. Đây là quan sát source ở `firmware/pet_feeder_esp32/src/main.cpp:558–559`, cần xử lý/kiểm vòng lặp firmware riêng. Patch cấu hình EMQX giữ thứ tự vòng lặp gốc, và 43 assertion host chỉ kiểm các header với harness của W07.

## Phụ thuộc và phần việc thủ công

- Phụ thuộc mới `mongodb@6.20.0` và package local `node-red-contrib-mypet-mongo-history@1.0.0`. Không có mục cache được tìm thấy cho Mongo driver hay hai node Mongo trong index npm đã kiểm. Giữ Node-RED **5.0.8**, node-red-dashboard **3.6.6**. CLI dùng Node.js **22.13+** với `node:sqlite`; thử trên Node.js **26.7.0**. Mock dùng API `paho-mqtt` **2.1.0** vốn đã có.
- Trong lần stage được duyệt, từ userDir tách biệt cài package bằng `npm install --install-links /đường/dẫn/đến/emqx-mongo-20261123`; package cài driver pin. Nếu chạy CLI import, cài driver pin trong thư mục staging có script `migrate-sqlite-to-mongo.mjs` để ESM resolve package. Giữ `TZ=UTC` cho hai inject lịch. Tắt tab coursework và các node Telegram/lịch ở stage cho đến khi Control cho phép thử. Journal dùng thư mục bền quyền 0700 dành riêng cho DB và mode, đúng quyền runtime.
- Người dùng tạo EMQX Cloud Serverless, hai account và ACL theo bảng trong `DESIGN.md`. Ghi deployment DNS, CA công khai và thông tin đăng nhập trực tiếp vào cấu hình local. Tạo Atlas free, DB và user giới hạn phạm vi, thêm IP egress laptop vào Atlas IP Access List, tạo tài khoản migration riêng rồi thu hồi sau lần nhập.
- Control chụp SQLite snapshot nhất quán và chuyển bản copy vào stage. Chạy `node migrate-sqlite-to-mongo.mjs <snapshot>` để kiểm số rows/MOCK/null. Sau khi duyệt đích và số lượng, đặt `MYPET_MONGO_MIGRATION_URI` riêng và thêm `--apply`. Duyệt lại số dự kiến trước khi dùng `--expected-commands=N` nếu snapshot thực đã khác 6.
- Stage độc lập kiểm driver/transaction, TLS/SNI, ACL đúng và sai, retained/LWT, lệnh pending/ACK/UNKNOWN qua outage và restart, lịch sử MOCK/null, desktop/mobile và dữ liệu mức hạt đủ/chưa đủ cho dự tính. Lượt test trước tiên dùng MOCK, tách khỏi ESP32 thật. Chỉ mở tiếp test ESP32 khi Control đã xử lý phát hiện vòng lặp; sử dụng CA public từ deployment và header local.
- Review độc lập theo SHA-256 và manifest trước khi người dùng duyệt promote. Backup flow/settings/credentials/SQLite và journal; xuất Atlas theo quy trình local được duyệt. Khi quay lại, dừng writer cũ/mới theo kế hoạch để chỉ có một đường phát lệnh và đối chiếu các request UNKNOWN trước khi bật lại.
