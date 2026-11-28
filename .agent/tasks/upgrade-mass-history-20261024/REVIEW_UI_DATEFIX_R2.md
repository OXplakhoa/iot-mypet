# Review độc lập UI DATEFIX — round 2, 15/11/2026

**PASS WITH INFO. DATEFIX-F1 đã sửa; không có P1/P2 trong delta.** Đúng SHA dưới đây đủ điều kiện chuyển sang bước promote **sau khi người dùng phê duyệt riêng** theo D-29. Review không triển khai và không cấp MANUAL_PASS. DATEFIX-F2 vẫn mở, ngoài phạm vi R2; không dùng F2 để đánh FAIL.

Đã đọc AGENTS.md, SOURCE_OF_TRUTH.md (đặc biệt D-29), review FAIL round 1 và prompt Implement R2. Tự kiểm source/hash và thực thi lại; không dùng báo cáo Implement thay bằng chứng. Không Docker, mạng, production/runtime volume, Telegram/MQTT, secret, commit hay session khác. Chỉ ghi hai file review được giao; bản sao, mutation và harness nằm trong TMPDIR.

## 1. Pin, manifest và delta từng byte

| Artifact | SHA-256 | Node |
| --- | --- | --- |
| Base `work/telegram-cmd-20261027/flows-telegram.json` | `9602245e05e8ad1a7753975fc2d038647968a49386959b1ca90b03d8c6ff29a2` | 142 |
| R1 `work/ui-datefix-20261115/flows-datefix.json` | `599cb27827723ffe5e2dc8dedf209691adad14fece0577e195ff5ef21cad9211` | 144 |
| R2 `work/ui-datefix-20261115-r2/flows-datefix-r2.json` | `6ba212c403125ff8e2ab1b7f2e3c85711ba9547a44476a2d1e84ba9215d01271` | 144, id duy nhất |

- `DATEFIX_R2_MANIFEST.sha256`: **6/6 entry khớp**, kiểm trước và sau tests. Hash manifest: `5ed114bf4b4bd61b8985820a951e231699074f8adb45b398f3badb042da535b8`.
- `source-flow.json` R2 bằng từng byte với base; base và R1 vẫn đúng pin cuối lượt.
- Dùng JSON decoder tìm chính xác raw slice của từng object trong file UTF-8, so sánh bytes và băm SHA-256 từng object; không chỉ `JSON.stringify` hay deep equality.
- **R2 so với R1:** đúng `text-event.format` và `text-status.format` đổi. 142 object còn lại giống từng byte; không thêm/xóa/đổi thứ tự node hoặc property khác của hai node này.
- **R2 so với base:** sửa `text-event.format`, `text-status.format`, `fn-resolve-options.func`; thêm `inject-hist-vn-today`, `fn-hist-vn-today`. Đúng năm id đã khai báo; **139 object còn lại giống từng byte**, không xóa hoặc đảo thứ tự. Hai node ngày và `fn-resolve-options` giống raw bytes với R1. Toàn bộ TG, MQTT/config broker, DB/SQL, router, ledger và logic refresh/batch ngoài delta giữ nguyên.
- Copy builder và base sang cây thư mục trong TMPDIR; chạy builder **hai lần**, mỗi lần exit 0, `source-flow.json` đúng base và output đúng SHA R2. Builder idempotent từ base; không chạy builder dưới `work/`.

## 2. DATEFIX-F1 và AngularJS thực

**Đã đóng F1**, tại `work/ui-datefix-20261115-r2/flows-datefix-r2.json:679` và `:852`.

Lấy tarball **node-red-dashboard 3.6.6 từ npm cache cục bộ**, kiểm SHA-512 blob theo integrity cache trước khi trích. Không cài package hoặc tải mạng. `dist/js/app.min.js` chứa **AngularJS 1.8.3**; trích nguyên core, load trong Node VM với DOM tối thiểu bất hoạt, lấy `$parse` và `$interpolate` bằng injector. Chạy cả chế độ sinh code và CSP interpreter. Đây là parser AngularJS thật, không dùng JavaScript eval thay cho format.

Mọi cú pháp có trong hai biểu thức đều được parser chấp nhận và thực thi đúng: truy cập `.`, `&&`, `!=`, `!==`, `?:`, `+`, ngoặc; literal `null`, `''`, các chuỗi single-quote gồm Unicode “—”. Không có optional chaining, nullish coalescing hay JavaScript-only construct trong candidate.

**23 case × 2 chế độ = 46 case đạt**, mỗi case đối chiếu `$parse`, `$interpolate`, đường truyền server và `getText()` của controller thật được stub dịch vụ. Thêm **4 kiểm tra scope chưa có `msg`** đạt. Bảng dưới tóm tắt; evidence giữ toàn bộ input/output:

| Input | Kết quả |
| --- | --- |
| Chưa có `msg`, không có payload, payload null/`{}` | `Chưa có dữ liệu` |
| `{event:'sensor_fault',levelPct:null}` | `sensor_fault (lvl —)` |
| `{event:'feed',levelPct:0}` | `feed (lvl 0)` |
| `{state:'offline'}` | `offline (uptime —s, seq —)` |
| `{state:'online',uptimeS:0,msgSeq:0}` | `online (uptime 0s, seq 0)` |
| State với riêng uptime=0 | `online (uptime 0s, seq —)` |
| State với riêng seq=0 hoặc 4 | `online (uptime —s, seq 0)` hoặc `seq 4` |
| Primary null/undefined/chuỗi rỗng | Placeholder toàn dòng |
| Primary có giá trị, secondary null/undefined/chuỗi rỗng | Giữ primary, mỗi slot thiếu dùng `—`; số 0 vẫn hiện |

Tự gọi `fn-event` với sensor_fault/null và `fn-status` với offline thiếu metadata, rồi đưa output qua Angular interpolation: tên event/state vẫn hiển thị. Không suy ra thiết bị thật đã phát các payload này.

**Object payload thực sự tới template:** đã đọc và thực thi nguyên `nodes/ui_text.js`, hàm `ui.add` trong `ui.js`, và `uiComponentController` từ dist với RED/socket stub. `ui_text.js:50–62` đổi **value** thành chuỗi `[object Object]`, nhưng giữ object payload gốc. `ui.js:214–250` phân tích token đầu của format là `msg.payload`, rồi `addField('format')` JSON-clone object vào **message phát đi `msg.payload`**. Controller dùng `$interpolate(format).bind(null,item)`; template `text.html` gọi `getText()` qua `ng-bind-html`. Vì format đọc `msg.payload`, nó nhận object đầy đủ thay vì chuỗi value. Đã kiểm JSON serialization của message và gọi controller `getText()` thực trong harness; không mở socket thật.

Dấu dash vẫn là **U+2014**, UTF-8 `e2 80 94`, sau JSON round-trip và Angular interpolation; payload tiếng Việt cũng giữ đúng. Khi không có payload/null sau một object trước đó, đường fallback oldValue của ui_text vẫn đưa format về placeholder trong ca thử. Đây là kiểm source và chuỗi kết quả, chưa phải bằng chứng browser vẽ glyph/font đúng.

## 3. Không regression các mục 1–3 của R1

Ngoài so sánh raw bytes, chạy lại **21/21 kiểm tra regression** (harness R1 được đọc lại và điều chỉnh sang pin R2, text dùng AngularJS và kỳ vọng F1 đã sửa). Các assertion đặc tả đạt **3/3**; không dùng kết quả PASS cũ làm kết quả R2.

- **Ngày VN:** kiểm 10 clock ở 00:00:01, 06:59:59, 07:00:00, 23:59:59 VN, chuyển tháng/năm và ngày nhuận. Giá trị picker là 05:00 UTC/12:00 VN đúng ngày; qua source picker 3.6.6 và `parseVn` cho đúng start/end-exclusive. Inject vẫn once sau 1 giây, cron `0 17 * * *`, hai wire đúng picker.
- **Passthru:** execute picker và `ui.add` thực với stub. Hai message tới `fn-hist-setrange`, lưu ngày; **không query, không tạo batch**. Test range-query gọi riêng khi cần; không diễn giải default picker thành query tự chạy.
- **Startup/batch:** default picker hôm nay ở t≈1s; `hist-ui-tick` startup t≈2s vẫn query 7 ngày. Nhãn batch và picker có thể khác tới khi bấm Xem khoảng. Guard active=true giữ cả ngày và không gửi message.
- **Late/partial reply:** reply batch cũ bị bỏ; 4/5 phần chưa render hoàn chỉnh; đủ 5 phần mới complete và 7 output; reply lặp sau complete bị bỏ.
- **DATEFIX-F2 vẫn tái hiện:** áp dụng range lúc 23:59:20 → tick 23:59:50 đặt active=false và batch 7 ngày → default 00:00 thay hai ngày mà không query mới. Chỉnh ngày chưa Apply cũng không bật bảo vệ. Đây là giới hạn sẵn có, ngoài phạm vi; không sửa và không fail R2 vì nó.

Giữ nguyên ranh giới timezone của R1: cron cần giả thiết runtime UTC/TZ unset do Control cung cấp; Review **không xác minh runtime hiện tại**. Timestamp 05:00 UTC có thể hiển thị ngày trước trên browser Los Angeles/Honolulu; mặc định scope UTC+7. Các ca này dùng source/Intl, chưa phải nhập/render browser. Scheduler thực và đi qua nửa đêm thật chưa chạy.

Kiểm thêm ngoài mục 1–3: request id/value/order của resolve dropdown vẫn đúng, retained status vẫn bị chặn bởi function không đổi. Không coi freshness của cả dashboard hay MQTT là đã nghiệm thu.

## 4. Tests có bắt F1 tái phát không?

- `node work/ui-datefix-20261115-r2/tests/datefix-r2.mjs`: **20/20 PASS**, exit 0, stdout bằng artifact trong manifest. Rerun R1: **15/15 PASS**; R1 vốn assert hành vi lỗi nên số PASS đó không chứng minh F1.
- Trên **bản sao TMPDIR**, thay hai format trở lại R1: R2 suite **16/20 PASS, exit 1**. Ba nhóm semantic test thất bại (sensor_fault/null, offline thiếu metadata, status chỉ một secondary), cộng assertion delta so với R1 thất bại. Như vậy suite đã bắt được regression F1 cụ thể.
- Tuy nhiên `tests/datefix-r2.mjs:31` render bằng `vm.runInNewContext`, chỉ kiểm JavaScript. Mutation thêm `?.` vào guard `msg?.payload` vẫn **20/20 PASS**, trong khi `$parse` AngularJS thực báo **`$parse:syntax`**. Đây là **P3 / DATEFIX-R2-INFO1**, khoảng trống test; không phải lỗi của format hiện tại, vì Review đã kiểm đúng engine cho SHA này.
- Test invariance ở `:40` dùng `JSON.stringify`, không khóa whitespace/raw bytes; kiểm raw object độc lập ở mục 1 đã bổ sung phần đó cho lần Review này. Tests Implement cũng chưa có empty-string và scope thiếu `msg`; harness Review đã kiểm.

## 5. Findings và quyết định promote

| Mức / ID | File / vị trí | Kết luận, lý do |
| --- | --- | --- |
| P1 | — | Không phát hiện trong phạm vi delta. |
| P2 / DATEFIX-F1 | `work/ui-datefix-20261115-r2/flows-datefix-r2.json:679`, `:852` | **CLOSED**: primary được giữ khi thiếu secondary; 0 và Unicode đúng trong AngularJS thực. Không còn P2 mở. |
| P3 / DATEFIX-R2-INFO1 | `work/ui-datefix-20261115-r2/tests/datefix-r2.mjs:31` (bổ sung `:40`) | **OPEN, không block SHA này**: JS evaluator bỏ lọt cú pháp không hợp AngularJS; serialized equality không kiểm raw bytes. Nên dùng parser cùng dashboard và kiểm raw slices cho regression lâu dài. |
| P3 / DATEFIX-F2 | `work/ui-datefix-20261115-r2/flows-datefix-r2.json:2320`, `:2375`, `:2889` | **OPEN, OUT OF SCOPE**: timer 30 giây xóa cờ, default nửa đêm có thể ghi đè range. Giữ nguyên R1; Control/người dùng quyết định riêng. |

**Có thể promote đúng SHA `6ba212c403125ff8e2ab1b7f2e3c85711ba9547a44476a2d1e84ba9215d01271`, 144 node, sau khi người dùng duyệt riêng; Control phải ghi rõ F2 còn mở.** Phạm vi promote là flow-only, writer/schema giữ nguyên. Lần phê duyệt tương lai cần gắn với backup flow + DB nhất quán, hash/base runtime, rollback flow cụ thể; sau deploy kiểm hash, `/ui`, `/settings`, history batch và handoff browser/manual riêng. Các bước này chưa được làm trong Review.

**Còn chưa chứng minh:** Node-RED/scheduler/socket/browser runtime thực, render font/visual/accessibility và mobile, nhập ngày bằng tay, VN midnight thật, timezone runtime hiện tại, SQL/DB và HTTP/auth/deploy/rollback, Telegram/MQTT/Wokwi/E2E, servo/actuator/phần cứng và gram thật. Không có MANUAL_PASS. TG-F1 background không được mở lại; các TG node chỉ được chứng minh bất biến với base đã ghim.

Bằng chứng chi tiết: `REVIEW_UI_DATEFIX_R2_EVIDENCE.json`, gồm SHA raw từng object, manifest trước/sau, stdout/mutation, source harness để tái lập, cache integrity và kết quả AngularJS.

**Verdict cuối: PASS WITH INFO.**
