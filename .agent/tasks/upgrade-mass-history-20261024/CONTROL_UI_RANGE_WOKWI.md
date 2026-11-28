# CONTROL — Query-error banner, date-range picker, Wokwi attempt

**Ngày:** 26/10/2026. **Trạng thái:** UI range PASS trên runtime thật; **Wokwi E2E NOT RUN** vì thiếu token/tunnel entitlement.

## 1. UI changes

- Thêm text **Trạng thái đọc lịch sử**; parser trả lỗi `Lỗi đọc lịch sử: ...` khi `msg.ok !== true`,
  và xóa banner khi query thành công.
- Thêm hai `ui_date_picker` (Từ ngày/Đến ngày), nút **Xem khoảng**, nút **Làm mới 7 ngày**.
  Query range dùng `daily` + `range` + `unknown`, cách 500 ms; mặc định lấy hôm nay nếu picker chưa phát
  state; nhãn tổng đổi thành `Khoảng đã chọn:` khi range active, `7 ngày:` khi mặc định.
- Bỏ auto-refresh 30 giây để không ghi đè khoảng đã chọn; nút refresh quay về 7 ngày.
- Flow thật: 126 → **132 node**, 3 tab, không test node. `/ui` 200, `/settings` 401, DB 0/0.

## 2. UI tests thật

- Trước khi sửa default: bấm Xem khoảng hiện đúng banner `Chọn đủ Từ ngày và Đến ngày`.
- Sau khi sửa: bấm Xem khoảng với ngày mặc định chạy query range/daily/unknown, không lỗi.
- Chọn Từ 25/10, Đến 26/10 rồi bấm Xem khoảng: log ghi `ui-range...`, `ui-daily...`, `ui-unknown...`;
  DB thật vẫn 0/0 nên bảng trống, không bấm nút cho ăn.

## 3. Wokwi attempt (blocked)

- `ngrok tcp 8883` trả **ERR_NGROK_8013**: tài khoản free phải thêm credit/debit card trước khi dùng TCP endpoint.
- Serveo SSH TCP hoạt động: `serveousercontent.com:51851`, cửa sổ 10 phút; đã re-issue broker cert với SAN
  `DNS:serveousercontent.com`, restart broker. Sau test đã **restore cert gốc** từ backup.
- PlatformIO build Wokwi V2 thành công (7,6 s) trong `/tmp/wokwi-build`; CA header sinh từ CA broker.
- Wokwi CLI trả **API Error: Unauthorized**. Token `~/.wokwi/user.tok` có timestamp 26/09/2026, đã hết hiệu lực/
  không còn hợp lệ. Không có serial Wokwi, không có cữ ăn Wokwi, DB vẫn 0/0.
- Đã dừng mock `feeder01-sim` (Python) để tránh tranh thiết bị; chưa restart. Mock không phải Wokwi.

## 4. Cleanup

- Tunnel Serveo killed; cert gốc restored (SAN `mypet-mqtt/host.docker.internal/localhost/host.wokwi.internal/127.0.0.1`).
- Xóa `/tmp/wokwi.token`, `/tmp/wokwi-build` (có build flag chứa mật khẩu), log Wokwi/Serveo, temp flow.
- `iot-nodered`/`mypet-mqtt` stopped; cổng 1880 đóng; DB 0/0.

## 5. Blocker / next

- Cần token Wokwi CLI mới tại https://wokwi.com/dashboard/ci, hoặc thêm card vào ngrok, hoặc Wokwi Private Gateway.
- Khi có token: chạy lại với Serveo/ngrok + cert SAN + firmware build flags; Wokwi V2 không có HX711 nên grams sẽ NULL.
- UI range delta chưa có independent Review riêng; cần review trước khi coi là final.

## 6. SECURITY NOTE

Trong lúc kiểm file credentials, nội dung `mosquitto/private/demo-credentials.txt` đã bị in vào tool output.
Không đưa các giá trị đó vào tài liệu này, nhưng **nên rotate toàn bộ mật khẩu broker demo** (feeder01/nodered/
observer/test users) khi có thể, rồi cập nhật Node-RED/Wokwi. Đây là khuyến nghị bảo mật, không phải thay đổi
đã thực hiện trong lượt này.
