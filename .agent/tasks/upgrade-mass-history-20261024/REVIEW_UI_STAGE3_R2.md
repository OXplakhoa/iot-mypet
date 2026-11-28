# Review độc lập UI Stage 3 R2 — 17/11/2026

**Verdict: PASS WITH INFO.** Candidate SHA `b9fad7c8346d164bb619c1589a2785d939e1fd1adfacaf6de6ce9f184fd99ddc`
có thể được promote nếu người dùng duyệt riêng. Không có P1 hoặc P2. Có hai P3 không chặn, xem bảng findings.
Không cấp MANUAL_PASS.

Reviewer: Claude Opus 5.5, Review độc lập, không viết candidate.

Tài liệu đã đọc: AGENTS.md, CLAUDE.md, prompt R2, IMPLEMENT_UI_STAGE3_PROMPT/CONTINUE/FIX4, REVIEW_UI_STAGE3.md,
`UI_STAGE3_REPORT.md`. Không tin báo cáo; mọi kết luận dưới đây đều tự chạy lại.

Ràng buộc đã giữ:
- Chỉ đọc `work/`. Scratch đặt tại `/private/tmp/claude-501/rev-stage3-r2-1794887555/`.
- Không dùng Docker, mạng, Telegram, MQTT hay secret. Không đọc `mosquitto/private/`. Không commit.

## 1. Toàn vẹn và delta

- **Manifest:** 34/34 entry khớp. `flows-stage3.json` có hash `b9fad7c8…`, 112 node.
- **Base:** `source-flow.json` giống từng byte với base `6ba212c4…`.
- **Builder:** chép sang scratch và chạy hai lần. Cả hai lần đều ra đúng `b9fad7c8…`, và `delta.json` giống bản trong `work/`.
- **Delta so với base** (so raw slice): thêm 10, sửa 15, gỡ 42; 87 node giữ lại giống từng byte.
  - 13 node chỉ đổi `wires`.
  - `mp-ui-model` đổi `func` và `wires`.
  - `fn-hist-query` chỉ đổi `func`.
- **Delta so với `3eeb7ce9…`:** chỉ thêm `s3-correlate`. Có 6 node sửa:
  - `fn-build-cmd`: chỉ đổi `wires`;
  - `mp-ui-model`, `s3-dispatch`, `s3-history`: đổi `func`;
  - `s3-template`: đổi `format` và `height`;
  - `s3-theme`: đổi `format`.

  105 node còn lại giống từng byte. Thứ tự key giữ nguyên. Mọi phần mà Review trước xác nhận giống từng byte vẫn
  giống từng byte, gồm `tg-*`, MQTT, sqlite/writer/router, lịch, link ledger và tab Env.

## 2. Dây mới từ `fn-build-cmd` output 2 (ưu tiên cao nhất)

**`fn-build-cmd`:**
- `func` giống từng byte với base.
- `wires` của base: `[[out-cmd,tg-feed-reply],[tpl-history],[dbg-cmd],[text-blocked,tg-blocked-reply],[link-pending]]`.
- `wires` của candidate: giống base, bỏ hai widget đã gỡ, và **chỉ thêm `s3-correlate` vào output 2**.

**Output 2 mang gì:**
- Lệnh được tạo: output 2 là chính object `msg` của output 0, với payload `{requestId,action:'feed',source,issuedAt,ttlMs}`.
- Lệnh bị chặn: output 2 là object mới `{payload:{blocked}}`.
- Ở base, output 2 chỉ đi tới `dbg-cmd` (debug sidebar).

**Clone message trong Node-RED 5.0.8 (đọc mã thật):**
- `Node.js:448-468`: mọi send event sau event đầu tiên đều được đánh dấu `cloneMessage`.
- `Flow.js:813-814`: các event đó được clone đồng bộ trước khi giao cho node nào.
- Kết quả: `out-cmd` nhận object gốc; `dbg-cmd` và `s3-correlate` nhận bản clone.
- `s3-correlate` không sửa input. Nó chỉ ghi flow key `s3FeedTokens`, và key này chỉ `s3-dispatch`/`s3-correlate` dùng.
- Output của `s3-correlate` chỉ tới `s3-template`.
- Tab MyPet không có node `catch`.

**Harness của Review:** `review-r2-equiv.mjs` chạy trong runtime Node-RED 5.0.8 thật.
- Giữ đủ wiring của `fn-build-cmd`; mỗi receiver thật được thay bằng một helper.
- So base (bấm như `btn-feed`) với candidate (`s3-dispatch` → `fn-build-cmd` → `s3-correlate`).
- So các đầu ra: `out-cmd`, `tg-feed-reply`, `dbg-cmd`, `tg-blocked-reply`, `link-pending`, flow `pending` và `history`.
- Kết quả **8/8 giống nhau** với 8 tình huống:
  - bấm một lần;
  - bấm rồi tới Telegram;
  - Telegram rồi tới bấm;
  - lịch và bấm trong cùng tick, theo cả hai thứ tự;
  - bấm bị chặn khi lệnh trước vừa xong;
  - hai tab;
  - offline.

**Kết luận:** dây mới không đổi lệnh, guard, `pending`, xử lý ACK, câu trả lời Telegram hay bản ghi lịch sử.

Có một khác biệt về thời điểm (INFO): `s3-dispatch` thêm một hop. Hop này đã có từ `3eeb7ce9`, không phải thay đổi
của R2. Vì vậy, khi bấm cùng tick với lịch thì lịch thắng, và trang hiện đúng lý do bị chặn.

## 3. Correlation bằng `_msgid`

**Message vào `fn-build-cmd`:** chỉ gồm `{topic:'source',payload:'manual'}` và `_msgid` do runtime gán.
- Token nằm trong flow context, không nằm trong message.
- Harness xác nhận `out-cmd` không mang `socketid` hay token.

**Mã nguồn runtime thật** (`work/history-s3b2-20261026/node_modules`, Node-RED 5.0.8):
- `10-function.js:45`: gán `_msgid` của input cho mọi message mà node trả về.
- `:509`: đường `return` đồng bộ.
- `:118/131`: `node.send` bất đồng bộ dùng cùng `__msgid__`.
- `Node.js`: chỉ tạo `_msgid` khi message chưa có.

**Dashboard 3.6.6** (lấy từ npm cache máy này):
- Không clone message, không tạo `_msgid` mới, không xóa `_msgid`.
- `ui_template.js:78-83`: trả nguyên object do client gửi, nên client tự đặt được `_msgid` (INFO).
  - Nếu đặt trùng, chỉ hỏng tiến trình hiển thị của chính client đó; trang bỏ chờ sau 15 giây.
  - `_msgid` của client khác không lộ ra ngoài, vì `beforeEmit` bỏ mọi trường bắt đầu bằng `_`.
- `ui.js:79-80`: reply chỉ tới `msg.socketid`.
- `ui.js:263,409-412` (INFO): input cuối của `s3-template`, kể cả `s3feed`, được phát lại cho trang tải lại trong
  khoảng ≤2 giây trước tick kế tiếp. Trang mới không có token nên bỏ qua.

**"Đã cho ăn" chỉ hiện cho lệnh của chính lần bấm:**
- `s.request` chỉ được gán từ `s3feed` có token trùng.
- requestId đó lấy từ output 2 có cùng `_msgid` với message của lần bấm, nên chính là lệnh mà lần bấm tạo ra.
- Bước 3 chỉ bật khi `pending[requestId]` có status `completed*`.

**Map token:**
- Mỗi entry bị xóa khi `s3-correlate` dùng tới.
- Giới hạn 20 entry và 120 giây, kiểm mỗi lần bấm.

**Các tình huống kiểm lại:**
- Template không đọc đồng hồ, nên lệch đồng hồ ±5 giây không ảnh hưởng.
- `/feed` Telegram chạy song song: không gắn nhầm.
- Lịch chạy giữa lúc bấm: không gắn nhầm.
- Bấm bị chặn khi lệnh khác vừa hoàn tất: trang hiện lý do chặn.
- Hai tab: mỗi tab nhận đúng kết quả của mình.
- Tải lại trang giữa lệnh: trang mới không hiện tiến trình. Hiển thị vẫn trung thực, nhưng mất phần theo dõi lệnh đó.
- Hết 15 giây: trang báo "Chưa rõ lệnh đã tới máy chưa…", và câu trả lời đến muộn bị bỏ qua.

## 4. S3-R1

- Template không còn bị đổi sang trạng thái rỗng khi tải batch.
  - `s3-history` gửi lại bản hoàn tất gần nhất kèm `state:'loading'`/`'error'`.
  - Template giữ hàng cũ.
  - `track by day.key` giữ `<details>` đang mở.
- Chromium (cả 1440 và 390 px): 4 mốc trong một lần refresh, mỗi mốc có 7 hàng, 1 ngày đang mở, hero và chén không đổi.
- Loại bỏ batch muộn: `fn-hist-ui-result` giữ nguyên logic, chỉ đổi `wires`. `s3-history` đọc `histBatch` hiện tại.

## 5. P3 S3-R3..R7

- R3, R5, R6, R7 và viền "Chưa tới" đã sửa.
  - Kiểm bằng `fix4.mjs`.
  - Chromium: viền "Chưa tới" là `dashed 1px rgb(61,61,70)`; 30 ngày ở 1440 px cao 1697/1715 px, vừa ô ≈1776 px.
- R4 đã sửa, trừ một điểm: `rejected_after_timeout` (S3R2-F1).

**Câu hỏi mở: nên hiện "Lỡ bữa" hay "Chưa rõ kết quả"?** Trả lời: cữ theo lịch hiện **"Lỡ bữa"**; lần cho ăn thủ
công hiện "Máy không cho ăn", giống `rejected`. Lý do:
- `fn-ack` chỉ tạo status này khi thiết bị gửi ACK `rejected` rõ ràng sau timeout.
- Writer (`mypet-history-writer-portb.js:19,457-463`) xếp status này vào `TERMINAL_COMMAND`, với mass null.
- `fn-sweep` coi đây là kết cục đã biết và cho prune.
- `fn-build-cmd` không chặn lệnh mới vì status này.
- Ngay template cũng đang báo "Máy không cho ăn được lần này."

Lưu ý: giờ ghi nhận có thể là giờ nhận ACK muộn (`receipt_late_approx`), nên record có thể nằm ngoài cửa sổ ±30 phút
và hiện thành chấm phụ.

## 6. Tests và render

**Tests chạy lại trên bản sao trong scratch:**
- `stage3` 40/40, `fix4` 41/41, `nodered-runtime` 8/8, `calendar-fix2` 10/10, `digest-fix3` 6/6,
  `preview-bootstrap` 12/12: tổng **117/117**.
- Harness riêng của Review: 8/8.
- Harness `nodered-runtime.mjs` của Implement nối lại các output của `fn-build-cmd` vào helper; harness của Review bù phần này.

**Chromium headless** (Playwright có sẵn, chặn mọi request không phải `file:`; preview build lại giống từng byte):
- 0 lỗi console, không còn `{{` thô, không cuộn ngang.
- **Ở 390 px trang cao hơn ô template (S3R2-F2):**

  | Chế độ | Cao (px) | Ô template |
  |---|---|---|
  | 7 ngày | 1751 | ≈1776 px |
  | 7 ngày, đang có thanh bước | 1788 | ≈1776 px |
  | 30 ngày | 2269 | ≈1776 px |

  Trên điện thoại nhiều khả năng sẽ có cuộn bên trong ô template.

## 7. Copy

- Không có chữ "xả".
- Có "cho ăn", "Mới"/"Cũ", "Chưa cân", "Không có ghi nhận".
- Câu chặn viết theo giọng chủ nuôi, ví dụ "Máy đang làm một lần cho ăn khác. Chờ xong rồi thử lại."

## Findings

| ID | Mức | Vị trí | Lý do |
|---|---|---|---|
| S3R2-F1 | P3 | `stage3-history.js:33` | `rejected_after_timeout` là lần thiết bị từ chối đã biết, nhưng lịch hiện "Chưa rõ kết quả". Không khớp với fn-ack, writer, sweep và câu báo live của template. |
| S3R2-F2 | P3 | `flows-stage3.json:2127` | Ở 390 px, nội dung (1751–2306 px) vượt ô 33 đơn vị (≈1776 px), nên trên điện thoại sẽ cuộn bên trong. |
| S3R2-I1 | INFO | dashboard `ui.js:263,409-412` | `s3feed` có thể được phát lại cho trang tải lại; không có tác dụng vì token không khớp. |
| S3R2-I2 | INFO | `ui_template.js:78-83`; `stage3-dispatch.js:11` | Client tự đặt được `_msgid`; nếu đặt trùng chỉ hỏng hiển thị của chính client đó. |
| S3R2-I3 | INFO | `flows-stage3.json:2142` | Hop `s3-dispatch`: bấm cùng tick với lịch thì bị chặn, và trang báo đúng. |
| S3R2-I4 | INFO | `flows-stage3.json:1813,1829` | Node hist mồ côi (S3-I2) vẫn còn; vô hại. |

## Promote

SHA `b9fad7c8…9ddc` **được phép promote nếu người dùng duyệt**. F1/F2 có thể sửa ở vòng sau.

Thứ tự promote:
1. Backup `/data/flows.json` và DB nhất quán, ghi hash.
2. Chỉ deploy flow; writer và schema giữ nguyên.
3. Kiểm:
   - hash flow đã deploy;
   - `/ui` trả 200;
   - `/settings` trả 401;
   - một batch lịch sử hoàn tất.
4. Giữ file rollback: flow production `9602245e…`, hoặc DATEFIX r2 `6ba212c4…`.

## Chưa chứng minh

- Render thật trong dashboard 3.6.6: chiều cao ô, socket replay, `socketid` tới đúng một client.
- SQL thật trên DB production.
- MQTT, thiết bị, ACK thật, số gram.
- Telegram.
- Font Be Vietnam Pro.
- Chấp nhận thủ công của người dùng.

Không cấp MANUAL_PASS.
