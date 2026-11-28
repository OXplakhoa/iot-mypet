# UI DATEFIX R2 — báo cáo Implement

- Quy tắc: thiếu `event` hoặc `state` thì hiện “Chưa có dữ liệu”; khi có trường chính, giữ nguyên trường đó và hiện “—” tại từng trường phụ thiếu. `null`, `undefined` và chuỗi rỗng được coi là thiếu; số 0 được giữ. Đơn vị `s` của uptime được giữ cả khi giá trị là “—”.
- So với r1: chỉ `text-event.format` và `text-status.format` thay đổi. Hai node ngày mới, hai picker và `fn-resolve-options` giữ nguyên. DATEFIX-F2 không được sửa.
- So với base 142 node: thêm `inject-hist-vn-today`, `fn-hist-vn-today`; sửa `text-event`, `text-status`, `fn-resolve-options`; 144 node. So sánh raw JSON xác nhận các object node khác giữ nguyên từng byte. `source-flow.json` bằng từng byte với base.
- `node tests/datefix-r2.mjs`: 20/20 PASS. Chạy builder hai lần cho cùng SHA-256 `6ba212c403125ff8e2ab1b7f2e3c85711ba9547a44476a2d1e84ba9215d01271`.
- Kiểm thử là VM/source cục bộ; chưa chứng minh render dashboard/browser, Node-RED runtime, nhập ngày bằng tay, SQL, MQTT, thiết bị hoặc gram thực tế. Chưa Review độc lập r2 hay deploy. Giới hạn 30 giây DATEFIX-F2 vẫn như Review r1 nêu.
