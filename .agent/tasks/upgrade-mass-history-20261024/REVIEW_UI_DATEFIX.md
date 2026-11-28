# Independent Review — UI DATEFIX, 15/11/2026

**Verdict: FAIL. Chưa được promote candidate này.** Một finding P2 về dữ liệu thật bị placeholder che mất; một finding P3 về giới hạn bảo vệ lựa chọn ngày qua timer. Không cấp MANUAL_PASS.

Review đọc AGENTS.md, section 2 và entry đầu section 3 của SOURCE_OF_TRUTH.md, rồi thực hiện REVIEW_UI_DATEFIX_PROMPT.md. Không viết candidate; không tin kết quả Implement thay cho kiểm tra. Chỉ ghi báo cáo này và REVIEW_UI_DATEFIX_EVIDENCE.json; mã thử và build lại nằm trong TMPDIR. Không dùng container, mạng, runtime volume, Telegram/MQTT, secret, commit hoặc session khác.

## 1. Pin và tính toàn vẹn

- Manifest có trước khi review; **7/7 entry khớp SHA-256**, kiểm lại cuối lượt.
- Base `work/telegram-cmd-20261027/flows-telegram.json`: `9602245e05e8ad1a7753975fc2d038647968a49386959b1ca90b03d8c6ff29a2`, **142 node**. Candidate `work/ui-datefix-20261115/flows-datefix.json`: `599cb27827723ffe5e2dc8dedf209691adad14fece0577e195ff5ef21cad9211`, **144 node / 144 id duy nhất**.
- `source-flow.json` bằng từng byte với base. Không xóa node. Thêm `inject-hist-vn-today`, `fn-hist-vn-today`; sửa duy nhất `text-event.format`, `text-status.format`, `fn-resolve-options.func`.
- **139 node còn lại giống từng byte của object JSON nguồn**, kiểm bằng raw slice JSON chứ không chỉ deep equality. Bao gồm `fn-build-cmd`, toàn bộ `tg-*`, SQL/config DB, `hist-router`, ledger, P3 ngoài delta, MQTT/broker config. Hash từng object trong evidence JSON.
- Copy builder và base sang cây thư mục tạm; chạy builder hai lần, băm sau từng lần đều ra đúng candidate SHA. Không chạy builder tại `work/`.

## 2. Ngày VN và đường truyền thực tế

Inject chạy một lần sau 1 giây và cron `0 17 * * *`. Function cộng 7 giờ để lấy ngày VN bằng UTC getters, rồi phát **05:00 UTC = 12:00 VN** của ngày đó. Cả function mới và `fn-hist-setrange`/`fn-hist-range-query` thuộc `hist-tab`; hai picker thuộc flow UI nhưng chuyển tiếp về đúng `fn-hist-setrange` của `hist-tab`.

Tự chạy 10 clock: VN 00:00:01, 06:59:59, 07:00:00, 23:59:59; trước/sau chuyển tháng, chuyển năm; thêm ngày nhuận 29/02/2028 và 01/03/2028. Giá trị qua picker và `parseVn` đều cho đầu ngày VN đúng, end-exclusive bằng đầu ngày kế tiếp. `parseVn`/`vnTodayStart` không đổi.

**Timezone container:** UTC/TZ unset là **claim do Control kiểm 15/11 và người dùng cung cấp**, không phải quan sát của Review. Với giả thiết đó, 17:00 UTC đúng 00:00 VN ngày kế tiếp. Không đọc container/runtime để xác minh lại. Cron không pin timezone VN độc lập; nếu runtime TZ thay đổi phải đánh giá lại. Review chỉ đọc source inject cục bộ, không chạy scheduler hay server.

**Browser ngoài UTC+7:** source dashboard dùng `new Date(value)` và datepicker theo ngày local của browser. Timestamp 05:00 UTC vẫn hiển thị đúng ngày trong UTC, Berlin, New York ở clock thử; Los Angeles và Honolulu hiển thị **ngày trước** (14/11 trong khi VN 15/11), còn `parseVn(number)` vẫn query ngày 15/11. Đây là giới hạn được xác định bằng source + Intl, không phải render browser. Mặc định đáp ứng browser UTC+7 theo scope; không bảo đảm ngày hiển thị đồng nhất toàn cầu. Chưa chứng minh gõ ngày bằng tay ở bất kỳ timezone nào.

### Passthru không tự truy vấn

Lấy **node-red-dashboard 3.6.6 từ cache npm cục bộ**, xác minh SHA-512 của blob theo integrity trong cache; không tải mạng hay đọc runtime volume. Đọc `nodes/ui_date_picker.js`, `ui.js` và đoạn frontend `date-picker`/`md-datepicker` trong `dist/js/app.min.js` của cùng package.

Review thực thi source picker và đúng hàm `ui.add` trong VM, với RED/socket được stub, không khởi động Node-RED. `forwardInputMessages=config.passthru` và `ui.js:267–271` gọi `convertBack` → `beforeSend` → `node.send`. Vì vậy message mặc định vào từng picker **có đi tới `fn-hist-setrange`**, không cần browser blur. Hai lần gọi setrange lưu `histFrom`/`histTo`; setrange trả `null`, outputs 0, không có wire tiếp. **Không gọi `fn-hist-range-query`, không tạo batch, không đặt active=true.** Function mới cũng đã trực tiếp ghi context trước khi gửi picker.

Frontend `processInput` cập nhật `ddd`; `setDate()` gọi `valueChanged` qua `ng-blur`. Đây là đường riêng của tương tác browser, chưa được kiểm render/nhập tay. Source không có đường tự query từ picker; chỉ nút `ui-hist-range-btn` gọi range-query.

Startup vì thế là: t≈1s đặt hai picker thành hôm nay; t≈2s `hist-ui-tick` chạy `fn-hist-query`, tạo batch **7 ngày**, đặt active=false. Hai picker không đại diện cho batch đã áp dụng cho tới khi bấm **Xem khoảng**; batch 7 ngày có nhãn riêng. Ở nửa đêm, đặt ngày mới cũng không query; batch có thể còn của trước nửa đêm cho tới tick 30 giây tiếp theo. Không diễn giải 15 test của Implement thành bằng chứng query tự chạy: test đó tự gọi range-query tại `tests/datefix.mjs:25`.

## 3. Bảo vệ range, refresh và batch

Guard mới **đúng với quy tắc đã ghi**: active=true thì startup/midnight trả null, giữ cả hai ngày và không gửi picker. Tuy nhiên `hist-ui-tick` → `fn-hist-query` mỗi 30 giây **luôn đặt active=false và query 7 ngày**, không đọc histFrom/histTo. Nút **Làm mới 7 ngày** cũng vào function này. Hành vi này có sẵn trong base và giữ nguyên từng byte.

Trace clock tự dựng (giờ VN):

| Thời điểm | Kết quả |
| --- | --- |
| 14/11 23:59:20 | Áp dụng 27–28/10: active=true, range batch 1, ngày lưu là 27–28/10. |
| 14/11 23:59:50 | Tick: active=false, default batch 2/7 ngày; ngày lưu vẫn là 27–28/10. |
| 15/11 00:00:00 | Default mới thay cả hai ngày lưu/picker thành 15/11; batch vẫn 2, không có query mới. |

Đây là giới hạn **tích hợp P3 / DATEFIX-F2**, không phải bằng chứng rằng guard active=true sai, hoặc timer/late-drop mới bị sửa. Khoảng được giữ chỉ khi cờ còn true tại tick nửa đêm, thường trong cửa sổ tối đa một chu kỳ refresh sau lần áp dụng. Chỉnh picker mà chưa bấm Xem khoảng cũng không đặt cờ nên không được bảo vệ. Control cần chốt có giữ nguyên giới hạn này hay giao slice sửa riêng; Review không sửa ngoài delta.

Tự kiểm thêm `fn-hist-ui-result`: reply batch 1 tới sau batch 2 bị bỏ và không đổi batch hiện tại; 4/5 phần của batch hiện tại không render kết quả hoàn chỉnh; đủ 5 phần mới complete và xuất 7 output; reply lặp sau complete bị bỏ. Chỉ thực thi VM, không SQL thật.

## 4. Text, request id và freshness

**DATEFIX-F1 — P2 — placeholder che dữ liệu thật.**

File `work/ui-datefix-20261115/flows-datefix.json:679` (`text-event.format`) yêu cầu đồng thời có event và levelPct; thiếu level thì thay **toàn bộ** nội dung bằng “Chưa có dữ liệu”. Source firmware V2 `simulation/wokwi_v2/sketch.ino:189` có `buildLevel` trả JSON null khi sensor không hợp lệ, và `hookEmitEvent` tại dòng 209 gửi event kèm level đó. Payload hợp lệ `{event:"sensor_fault", levelPct:null, msgSeq:1}` đi qua `fn-event` tới output text nhưng hiển thị **“Chưa có dữ liệu”**, mất tên lỗi cảm biến. Đây là regression do format mới; không cần thiết bị để chứng minh source path này.

Cùng lỗi tại `flows-datefix.json:852` (`text-status.format`): `fn-status` chấp nhận status có state online/offline mà thiếu metadata; `{state:"offline"}` được chuyển tiếp nhưng format giấu cả state vì thiếu uptimeS/msgSeq. Payload này là case được consumer chấp nhận; không khẳng định đã quan sát thiết bị thật phát nó.

Đề nghị giữ event/state khi có, chỉ bỏ phần phụ thiếu hoặc dùng dấu “—” cho từng trường; dùng placeholder toàn phần khi dữ liệu chính cũng thiếu. Số 0 phải vẫn được hiển thị. Tests `work/ui-datefix-20261115/tests/datefix.mjs:31–32` hiện **assert placeholder cho payload có dữ liệu một phần**, nên 15/15 PASS đang khóa vào hành vi lỗi này; cần sửa kỳ vọng và thêm case sensor_fault/null.

Các mặt đã đạt: payload vắng cho placeholder; level=0, uptime=0, seq=0 không bị coi là thiếu. `fn-resolve-options` chỉ đổi hai chuỗi hiển thị; value/label request-id và thứ tự theo tuổi giữ nguyên, wire tới `sel-resolve` còn nguyên. Tự thử hai timeout và một completed: chỉ hai timeout vào dropdown, id không bị đổi, lastResolve còn tiền tố.

Freshness: `fn-status` vẫn bỏ retained status, đặt statusStale=true/deviceOnline=false; test riêng xác nhận không ghi lastStatus như heartbeat mới. Nhánh telemetry và UI model/freshness giữ nguyên byte với base; delta không thêm claim “dữ liệu mới” cho retained/last-known. Chi tiết status có thể tiếp tục giữ text sau heartbeat như base; Review không chứng minh cập nhật tuổi/stale của toàn dashboard trong browser. Không suy ra MQTT/E2E hay trạng thái thiết bị thật từ VM.

## 5. Tests và phạm vi bằng chứng

- Chạy độc lập `node work/ui-datefix-20261115/tests/datefix.mjs`: **15/15 PASS**, exit 0. Đọc script trước khi chạy: chỉ import fs/assert/path/url/vm; chỉ đọc hai flow; VM không có require/process/network; setTimeout bị stub chạy đồng bộ. Script không load flow bằng Node-RED nên các HTTP/MQTT node trong JSON không hoạt động, không truy cập runtime volume.
- Harness Review trong TMPDIR: **21/21 kiểm tra tái hiện hành vi PASS**, gồm chạy cached picker/ui.add thực với RED/socket stub. Trong các assertion đặc tả tách riêng: active guard đạt; **2 assertion “không che dữ liệu thật” không đạt** (event và status). Không cộng các check tái hiện bug thành “candidate PASS”. Evidence JSON giữ source harness, trace và hash để kiểm lại.
- Builder chỉ chạy trên bản copy tạm, hai lần đều đúng SHA. Không cài dependency.
- Chưa chạy: Node-RED/dashboard runtime, browser render sau VN midnight, nhập tay vào picker, deploy/HTTP checks, SQL thật, Telegram, MQTT, Wokwi/device, actuator/servo hoặc cân/gram thật. Không có MANUAL_PASS.

Broker/tab cũ (report-only): đã xác nhận `b10k27test.mq0` chỉ được `c27iotmqtt.in1` tham chiếu; dây input → debug/parser → debug/chart. Env (`a7tabenv.01`, order 1) chứa group `b7groupth.02`/chart `c7chartht.03`; MyPet (`mytab`, order 2) có 9 group. Config và phụ thuộc không đổi; không kết nối broker. Gỡ cần xử lý input/parser/chart/group; đổi thứ tự chạm ui_tab. Chưa làm.

## 6. Background TG-F1 — SKIPPED

Theo chỉ thị người dùng, file hash `ccc28b37…` không còn trong workspace: **không thể diff** với `9602245e…`. Không tìm lại artifact, không đọc production và không xác minh độc lập sự vắng mặt. Thông tin không còn file là do người dùng cung cấp. Không kết luận delta chỉ là backoff gate của tg-poll; mục này không block verdict DATEFIX.

## 7. Thứ tự nếu tiếp tục promote sau sửa và Review lại

Không promote SHA hiện tại. Sau khi sửa DATEFIX-F1, ghim SHA/manifest mới và Review delta; Control chốt cách xử lý hoặc chấp nhận rõ giới hạn DATEFIX-F2. Bước runtime/deploy vẫn cần phê duyệt riêng theo D-29, không được thực hiện trong lượt này.

Khi được phép: (1) backup flow hiện hành trong `/data` và backup DB nhất quán, ghi hash/đường dẫn; giữ file rollback flow cụ thể như `flows.rollback-ui-datefix-<timestamp>.json`; (2) deploy **flow only**, writer module và schema giữ nguyên; (3) kiểm `/ui` 200, `/settings` 401, history batch đủ expected/complete, hash flow đúng bản đã Review; (4) nếu không đạt, khôi phục flow đã backup theo kế hoạch rollback. Không coi HTTP 200 là browser/manual acceptance.

Post-deploy handoff cho người dùng phải ghi URL dashboard thực, SHA mới, fixture/DB ngày nào có dữ liệu và timezone browser UTC+7. Mở tab MyPet (`/ui/#!/1` nếu id tab vẫn như hiện tại), kiểm mặc định và nhãn batch; chọn khoảng fixture rồi bấm Xem khoảng, quan sát qua ít nhất 30 giây theo quy tắc Control đã chốt; kiểm đầy đủ event/status, trường phụ thiếu, số 0; để qua VN midnight hoặc thử clock cô lập đã được phép; gõ ngày bằng tay. Viewport laptop 1440px và mobile 375px nếu nằm trong lượt kiểm được duyệt. Không bấm feed/resolve; không dùng việc này để nhận hardware/gram PASS. Đây là checklist tương lai, không phải kết quả Review đã chạy.

## Verdict và findings cuối

**FAIL — candidate `599cb278…`, 144 node, chưa được promote.**

- **DATEFIX-F1 / P2 / blocking** — `work/ui-datefix-20261115/flows-datefix.json:679`, `:852`; tests `tests/datefix.mjs:31–32`: format toàn phần giấu sensor_fault hợp lệ khi level=null và giấu state khi thiếu metadata. Giữ dữ liệu chính, xử lý thiếu theo từng trường và sửa test.
- **DATEFIX-F2 / P3 / thông tin tích hợp** — `work/ui-datefix-20261115/flows-datefix.json:2320`, `:2375`, `:2889`: timer 30 giây có sẵn xóa active và chuyển sang 7 ngày; default mới sau đó thay ngày đã lưu khi cờ false, không query. Guard đúng khi true; không bảo đảm giữ lựa chọn qua refresh/nửa đêm. Control quyết định slice riêng hoặc chấp nhận giới hạn rõ ràng.
