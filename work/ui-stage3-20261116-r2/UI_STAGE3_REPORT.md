# UI Stage 3 — FIX4 (r2) Implement

Người viết: Implement (Claude Opus 5.5), vòng 5, theo `IMPLEMENT_UI_STAGE3_FIX4.md`. Chưa có Review độc lập cho bản này.

- Candidate: `flows-stage3.json` sha256 `b9fad7c8346d164bb619c1589a2785d939e1fd1adfacaf6de6ce9f184fd99ddc`, **112 node**.
- Base: `source-flow.json` giống từng byte DATEFIX r2 `6ba212c4…1271` (144 node). Builder `build-stage3.mjs` chạy từ base. Chạy hai lần trên hai bản copy sạch đều ra cùng hash và cùng `delta.json` (`evidence/build-idempotency.txt`).
- **Delta so với base:** thêm 10, sửa 15, gỡ 42 (`evidence/delta.json`). So với bản FIX3 trước, chỉ thêm `s3-correlate`.
- **Delta so với bản đã Review `3eeb7ce9…`** (so raw slice, `evidence/delta-vs-3eeb7ce9.json`):
  - thêm `s3-correlate`;
  - sửa `fn-build-cmd`, `mp-ui-model`, `s3-dispatch`, `s3-history`, `s3-template`, `s3-theme`;
  - không gỡ node nào.
  - Ở `fn-build-cmd`, chỉ `wires[2]` thêm `s3-correlate`; `func` và mọi key khác giống từng byte.
- Không sửa bản đã Review `work/ui-stage3-20261116/`, base, runtime hay production. Không dùng Docker, mạng, Telegram, MQTT, không đọc secret, không commit.

## Cơ chế S3-R2: nối lần bấm với requestId

Không cần sửa code `fn-build-cmd`. Điểm quan sát được requestId là **output 2 của `fn-build-cmd`**. Output này trước đây chỉ nối tới `dbg-cmd`.
- Khi lệnh được tạo, `fn-build-cmd` trả về chính `msg`, với `payload = {requestId, action:'feed', source, issuedAt, ttlMs}`.
- Khi lệnh bị chặn, nó trả về `{payload:{blocked:<lý do>}}`.
- Function node của Node-RED gán `_msgid` của message vào cho **mọi** message nó trả ra. Xem `@node-red/nodes` 5.0.8, `10-function.js`, hàm `sendResults`, dòng 45 và 509. Production cũng chạy Node-RED 5.0.8.

Luồng xử lý:
1. Template tạo token ngẫu nhiên (`crypto.getRandomValues`) và gửi `{stage3:'feed', token}`.
2. `s3-dispatch` cất `{token, socketid, at}` vào flow context `s3FeedTokens`, với khóa là `msg._msgid`. Sau đó nó trả `{topic:'source', payload:'manual'}`. Message này có đúng các trường của `btn-feed` ở base, giống bản đã Review. Token nằm bên cạnh message, không nằm trong message.
3. `fn-build-cmd` xử lý message như cũ. Output 2 mang cùng `_msgid` đó.
4. `s3-correlate` (cùng tab MyPet, nên dùng chung flow context) tra `_msgid`:
   - Không có entry (lệnh từ lịch, Telegram hoặc nút thử lịch): bỏ qua.
   - Có entry: xóa entry, rồi gửi `{s3feed:{token, requestId}}`. Nếu lệnh bị chặn thì gửi `{s3feed:{token, blocked, message, reason}}`, trong đó `message` là câu tiếng Việt theo giọng chủ nuôi. `socketid` đi kèm, nên chỉ trang đã bấm nhận được.
5. Template chỉ nhận `s3feed` có token trùng token của mình. Bước gửi, nhận, xong và hoạt ảnh hạt rơi chỉ theo `pending[requestId]` đó.
   - Template không còn dùng `Date.now`, `issuedAt`, `lastCmd` hay `blockedKey`.
   - Thời gian chờ được giới hạn bằng `setTimeout` 15 giây của chính trang. Hết 15 giây sẽ hiện "Chưa rõ lệnh đã tới máy chưa…", và câu trả lời đến muộn bị bỏ qua.
   - Trong lúc chờ, nút bị khóa (`!!s3.token`). Guard thật vẫn nằm ở `fn-build-cmd`.
   - Map token có giới hạn: 20 entry, 120 giây.

Đã chạy thật trong runtime function node Node-RED 5.0.8 (`tests/nodered-runtime.mjs`, test helper đã cài sẵn, không mở cổng HTTP), cho các trường hợp:
- lần bấm thường;
- Telegram tới trước;
- Telegram tới sau;
- hai client bấm cùng lúc;
- lịch và nút thử lịch;
- offline;
- token sai.

## Ánh xạ finding của Review → thay đổi

| Finding | Thay đổi | Bằng chứng |
|---|---|---|
| S3-R1 (P2) | `s3-history` lưu bản trình bày hoàn tất gần nhất trong node context (`s3Last`). Khi batch đang tải hoặc lỗi, node gửi lại bản đó với `state:'loading'/'error'`. Lần refresh thường để note trống, nên không nháy. Khi đổi 7→30, vẫn giữ 7 ngày và ghi "Đang tải 30 ngày…". Template có thêm lớp phòng thủ: message loading/error không có hàng thì chỉ cập nhật note. Nhờ `track by day.key`, `<details>` đang mở vẫn mở. | fix4 "S3-R1" (chuỗi thật `fn-hist-query` → `fn-hist-ui-result` output 6 → `s3-history` → template). Chromium: fixture "Làm mới lịch sử", 4 mốc thời gian, hàng, ngày đang mở, hero và chén không đổi. |
| S3-R2 (P2) | Correlation bằng token và `_msgid` như trên. Thêm node `s3-correlate`, nối `fn-build-cmd` output 2 tới nó (chỉ đổi wires). Bỏ `lastCmd`/`blockedKey` khỏi `mp-ui-model`. | `nodered-runtime` 8/8. fix4 có các case: lệch đồng hồ −5/0/+5 giây, Telegram hoàn tất trong lúc chờ, bấm bị chặn khi Telegram vừa xong, token client khác, timeout 15 giây, rejected/timeout không có hoạt ảnh. |
| S3-R3 (P3) | "Hôm nay" chỉ đếm record có `at <= now`. | fix4 S3-R3 |
| S3-R4 (P3) | Nhãn theo status: `completed*` → Hoàn tất. `rejected` + lịch → Lỡ bữa. `rejected` + thủ công → "Máy không cho ăn" (vòng rỗng, không phải Lỡ bữa). `pending`/`accepted` → Đang chờ. `timeout`, `resolved_unknown`, `rejected_after_timeout` và status lạ → Chưa rõ kết quả. Có record thì không bao giờ hiện "Không có ghi nhận". | fix4 S3-R4 (10 case) |
| S3-R5 (P3) | Lỗi writer: "Chưa đọc được lịch sử. Sẽ thử lại sau 30 giây." Nếu đã có dữ liệu cũ: "Chưa cập nhật được lịch sử, đang hiện lần đọc trước." Không lộ mã lỗi SQL. Thêm timer 20 giây: batch chưa xong thì chuyển sang báo lỗi, không còn "Đang tải…" mãi. | fix4 S3-R5 (2 case) |
| S3-R6 (P3) | `tests/fix4.mjs` assert wiring của mọi node mới và đường an toàn. Kiểm: nguồn vào `fn-build-cmd`/`out-cmd`, `fwdInMessages:false`, `storeOutMessages:false`, link đối xứng, `$watch` không gọi `send`, node `tg-*`/MQTT/SQL/writer/lịch/link ledger giống từng byte. Có thêm test cho R1 và R2, runtime Node-RED thật và render Chromium thật thay cho shim. | `evidence/fix4.stdout.txt`, `nodered-runtime.stdout.txt`, `preview-chromium.stdout.json` |
| S3-R7 (P3) | Hàng 30 ngày đổi từ 32 lên 28 px, template `height` từ 32 lên 33 (≈1776 px). Ở 1440 px: 30 ngày cao 1697 px, khi có thanh bước là 1715 px. | Chromium `1440 * 30` |
| Viền "Chưa tới" | Đổi `--g9` sang `--g11` (rgb 61,61,70). | Chromium "future outline" |
| S3-I2 (INFO) | Giữ nguyên các node hist mồ côi, ngoài phạm vi FIX4. | — |

## Kiểm tra (tự chạy, stdout trong `evidence/`)

- `tests/stage3.mjs` 40/40.
- `tests/fix4.mjs` 41/41.
- `tests/nodered-runtime.mjs` 8/8.
- `tests/calendar-fix2.mjs` 10/10.
- `tests/digest-fix3.mjs` 6/6.
- `tests/preview-bootstrap.mjs` 12/12.

Tổng **117 PASS / 0 FAIL**.

Kiểm Chromium headless (`tests/preview-chromium.cjs`):
- Dùng Playwright và chrome-headless-shell có sẵn; mọi request không phải `file:` đều bị chặn.
- Chạy 8 fixture × 7/30 ngày × 1440/390 px: **0 lỗi console, 0 pageerror**, không còn `{{` thô, không cuộn ngang.
- Ảnh chụp: `evidence/preview-1440-30d.png`, `evidence/preview-390-7d.png`.

Preview có thêm 3 fixture: "Làm mới lịch sử 30 giây (S3-R1)", "Bấm cho ăn, theo requestId (S3-R2)", "Bấm bị chặn khi Telegram vừa xong (S3-R2)".

## Chưa chứng minh, còn mở

- Chưa render trong node-red-dashboard 3.6.6 thật: layout, chiều cao thật của ô 33 đơn vị, socket replay. Chưa kiểm `socketid` của template tới đúng một client trên dashboard thật; cách gửi theo `socketid` mới chỉ đọc trong `ui.js` 3.6.6.
- Ở 390 px, trang vẫn cao hơn ô template (7 ngày 1751 px, 30 ngày 2269 px, so với ≈1776 px). Trên điện thoại có thể bị cuộn bên trong.
- `_msgid` do runtime cấp. Một client cố tình gửi `_msgid` trùng chỉ làm hỏng tiến trình hiển thị của chính client đó. Guard của lệnh không đổi.
- Sau khi Node-RED restart, `s3Last` và `s3FeedTokens` (lưu trong bộ nhớ) mất. Lần tải đầu hiện "Đang tải…", và lần bấm đang chờ sẽ rơi vào thông báo hết 15 giây.
- Câu hỏi cho Control: FIX4 xếp `rejected_after_timeout` vào nhóm "Chưa rõ kết quả", và bản này làm đúng như vậy. Tuy nhiên writer lưu đây là status kết thúc (thiết bị từ chối, nhưng báo muộn), nên với cữ theo lịch, "Lỡ bữa" cũng có thể đúng. Control quyết định.
- Chưa chạy SQL thật, MQTT, thiết bị, Telegram, E2E. Chưa có Review độc lập, chưa có chấp nhận thủ công của người dùng.

Thứ tự promote (chỉ khi người dùng duyệt sau Review): backup `/data/flows.json` và DB, ghi hash → chỉ deploy flow (writer/schema không đổi) → kiểm hash, `/ui` 200, `/settings` 401, một batch lịch sử hoàn tất → giữ file rollback (production `9602245e…` hoặc DATEFIX r2).
