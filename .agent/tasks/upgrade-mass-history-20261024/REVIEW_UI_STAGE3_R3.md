# Review độc lập UI Stage 3 R3 — 17/11/2026

**Verdict candidate: PASS WITH INFO.** SHA `605ad4000a3bbccb2c22f3cdff08f3025cf3b729d960867ca74c49a34de815b3`
có thể promote **nếu người dùng duyệt riêng**. Không có P1/P2 trong candidate. Không cấp MANUAL_PASS.

Reviewer: Claude Opus 5.5, Review độc lập, không viết candidate. Scratch: `/private/tmp/claude-501/rev-stage3-r3-1794894653/`.

## 0. SỰ CỐ DO REVIEW GÂY RA — cần người dùng/Control xử lý trước khi promote

Khi chạy lại `tests/run-prev.mjs`, tôi dựng một thư mục `work` giả trong scratch, trong đó
`ui-stage3-20261116-r2` là **symlink** tới thư mục thật. `run-prev.mjs:9` gọi `cpSync(..., {recursive:true})`
không dereference, nên chép chính cái symlink; sau đó `:12-13` chép file R3 **xuyên qua symlink vào thư mục thật**.

Hậu quả: `work/ui-stage3-20261116-r2/` (bản production/rollback) đã bị ghi đè. `shasum -c STAGE3_MANIFEST.sha256`:
8 file FAILED: `flows-stage3.json` (nay mang hash candidate `605ad400…`), `preview/stage3-preview.html`,
`stage3-history.js`, `stage3-template.html`, `stage3-theme.html`, `tests/calendar-fix2.mjs`, `tests/fix4.mjs`,
`tests/stage3.mjs`. Ngoài ra mtime đổi (nội dung giống) ở `stage3-dispatch.js`, `stage3-correlate.js`, các test còn lại
và `evidence/delta-vs-3eeb7ce9.json`. Các thư mục `work/` khác không đổi (đã kiểm `find -newer`; manifest R3 34+ entry vẫn OK).

Bản sao sạch đã kiểm khớp từng hash với `STAGE3_MANIFEST.sha256`:
`/private/tmp/claude-501/rev-stage3-r2-1794887555/w/ui-stage3-20261116-r2/` (scratch của Review R2).
Tôi đã thử chép trả 8 file, nhưng lệnh bị hệ thống quyền từ chối, nên **chưa khôi phục**. Người dùng cần duyệt việc
khôi phục (chép 8 file từ bản sao trên, rồi chạy `shasum -a 256 -c STAGE3_MANIFEST.sha256`).
Trong lúc chờ, file rollback `b9fad7c8…` vẫn còn nguyên ở `work/ui-stage3-20261117-r3/source-flow.json`.

Mọi so sánh với production trong review này dùng bản đọc **trước** sự cố hoặc bản sao sạch đã kiểm hash.

## 1. Toàn vẹn và delta

- Manifest R3: mọi entry OK. Candidate `605ad400…`, 112 node; `source-flow.json` = `b9fad7c8…`.
- Builder `build-r3.mjs`: chạy trong hai bản sao scratch, ba lần, luôn ra `605ad400…`; `delta.json` giống bản trong `work/`.
- Diff raw-slice độc lập (script riêng, không dùng test của Implement): 112/112 node, cùng thứ tự id, 109 node giống
  từng byte. Chỉ 3 node đổi, mỗi node đúng một trường, thứ tự key giữ nguyên:
  `s3-theme.format`, `s3-template.format`, `s3-history.func`.
- Giống từng byte: `fn-build-cmd` (code và wires), 8 node `tg-*`, `s3-correlate`, `s3-dispatch`, 2 mqtt-broker,
  5 mqtt in, 1 mqtt out, sqlitedb + 24 sqlite, 11 inject, 9 link, `fn-resolve*`. Group (24) và cell (24×33) không đổi.
- Lưu ý nhỏ: `fields` trong `delta.json` là khai báo của builder, không phải tính ra; diff độc lập của tôi xác nhận nó đúng.

## 2. An toàn trong template

`diff` từng dòng `s3-template.format` production ↔ candidate: chỉ 4 dòng đổi (3, 11, 16, 18).
- Dòng 3: chỉ thêm `<span ng-if="s3.history.todayNote">` dưới chén. Nút `ng-disabled="!s3.ui.canFeed || !!s3.token"`,
  `ng-click="s3feed()"`, `<ol class="steps">` 3 bước và `p[role=status]` giống từng ký tự.
- Dòng 11: giá trị khởi tạo `todayText:'—'`, thêm `todayNote:''`. Token/request/step khởi tạo như cũ.
- Dòng 16: `s3marks` bỏ chấm phụ cho record theo lịch có kind `miss` không khớp cữ nào (xem R3-I1).
- Dòng 18: `s3day` trả `'—'` khi không có bữa hoàn tất, `'Chưa cân'` chỉ khi có bữa hoàn tất thiếu gram.
- Không dòng nào chứa `s3feed`, `token`, `request`, `step`, `s3.message`, xử lý ACK hay `pending` bị đổi.
  Logic "Đã cho ăn" (bước 3 chỉ khi `pending[requestId]` `completed*`) giữ nguyên.

## 3. Sửa layout điện thoại

Đọc `dist/js/app.min.js` và `dist/css/app.min.css` của dashboard 3.6.6 (giải nén offline từ npm cache, integrity sha512 khớp):
- `uiCardPanelController`: `width = cols*sx + 2*px + (cols-1)*cx` = 24·48 + 23·6 = **1290 px**, gắn qua `ng-style` vào
  `.nr-dashboard-cardcontainer`; cell được `t.css({left,top,width:1290,height:33·48+32·6=1776})`.
- `MasonryController`: `left = max(0, gx + (containerW − 2gx − groupW)/2)`; ở 390 px = 0, group 1290 px tràn và bị
  `md-content` cắt, document không cuộn ngang. CSS `.nr-dashboard-template{overflow-y:auto}` tạo cuộn trong ô.
- Giải thích của Implement đúng.

CSS mới (`stage3-theme.html:183-194`):
- Selector chỉ là `ui-card-panel[node-id="s3-group"]`, `md-card.nr-dashboard-template[node-id="s3-template"]` và `.s3 …`.
  Đã xác nhận trong 3.6.6 `node-id="{{group.header.id}}"` nằm trên `ui-card-panel` và `node-id="{{me.item.id}}"` trên
  `md-card`. Tab Env (`a7tabenv.01`, group `b7groupth.02`) không có node nào khớp; không có rule nào nhắm `body`, `html`,
  `md-toolbar`, `md-content` hay toàn bộ `.nr-dashboard-*`. Không ảnh hưởng chrome hay tab Env.
- Group `width:calc(100% - 12px);max-width:1290px` → masonry đo bề rộng thật, canh `left = 6`.
- `!important` thắng inline style của `t.css` và `ng-style`; rule `.nr-dashboard-cardcontainer > *{position:absolute}`
  bị `position:relative!important` ghi đè.

Chạy lại `tests/layout-dashboard.cjs` (client dashboard 3.6.6 thật, Chromium headless shell 1243, playwright-core 1.64.1,
chặn mọi request không phải `file:`), production lấy từ bản sao sạch `b9fad7c8…`: **129/129 PASS**.

| Bề rộng | Production: group / cắt / hình | Candidate: group / cắt / cuộn trong ô (30 ngày, mở panel) |
|---|---|---|
| 360 | 0..1290, 182 phần tử tràn, hình ngoài màn hình | 6..354, 0, 0 (ô cao 2860) |
| 390 | 0..1290, 182, ngoài màn hình | 6..384, 0, 0 (2834) |
| 768 | 0..1290, 150, ngoài màn hình | 6..762, 0, 0 (2514) |
| 1440 | 75..1365, 0 (cuộn trong 249 px) | 75..1365 giống từng px, 0 (2025) |

- Harness tái hiện đúng lỗi thật: ảnh production 390 px của harness khớp ảnh Control `mobile-390-reload.png`
  (thẻ bị cắt phải, vùng hình trống, nút không thấy chữ).
- Kiểm thêm của Review: đáy ô nằm trong `scrollHeight` của `md-content` ở mọi bề rộng (vd. 390 px: đáy 2840, scrollHeight 2849),
  nên phần lịch dưới cùng vẫn cuộn tới được dù `min-height` của masonry tính theo 1776.

## 4. Nhãn

- `rejected_after_timeout` → lịch "Lỡ bữa"/`miss`, thủ công "Máy không cho ăn"/`unknown`, giống `rejected` (`s3-history`).
- Ngày trống: "—"; "Chưa cân" chỉ khi có bữa hoàn tất thiếu gram. Dưới chén: "0 bữa", "N bữa" hoặc tổng gram nếu cân đủ;
  phần "Chưa cân"/"x g đã cân" sang dòng phụ. Trước khi tải xong: "—", không phải "0 bữa".
- Không có hàng ma: ACK từ chối muộn ngoài ±30 phút không tạo chấm phụ; record vẫn trong chi tiết ngày.
- NULL/''/undefined gram → `g=null` → "Chưa cân", không bao giờ "0 g". Một hàng đã cân 0 thật sẽ hiện "0 g" (đúng).

## 5. Tests

Chạy lại trên bản sao scratch: `r3` 16/16, `stage3` 40/40, `fix4` 41/41, `calendar-fix2` 10/10, `digest-fix3` 6/6,
`preview-bootstrap` 12/12, `nodered-runtime` 8/8, `layout-dashboard` 129/129 → **262/262**.
Bốn assert cũ đổi có đánh dấu `R3`; đã diff với bản gốc R2: chỉ đổi đúng nhãn mới, hợp lý.

Test layout **sẽ bắt** được hồi quy cắt mobile: các assert "group và cell trong màn hình", "mọi phần tử trong card",
"không cuộn trong ô" được chứng minh là phát hiện được: cùng phép đo trên production cho group 0..1290 và 150–182
phần tử tràn, và các assert control bắt buộc production phải bị cắt. Hạn chế: chỉ Chromium, payload `ui-controls` dựng tay theo `ui.js`
(đúng khóa `globals`), không có font/icon, socket giả.

## Findings

| ID | Mức | Vị trí | Lý do |
|---|---|---|---|
| R3-X1 | P1 (quy trình, không thuộc candidate) | `work/ui-stage3-20261116-r2/` | Review ghi đè 8 file production/rollback khi chạy `run-prev.mjs` qua symlink. Chưa khôi phục do bị từ chối quyền. Cần khôi phục trước khi promote. |
| R3-F1 | P3 | `tests/run-prev.mjs:9,12-13` | `cpSync` không `dereference`; nếu `work/ui-stage3-20261116-r2` là symlink thì test ghi xuyên vào thư mục gốc. Nên dùng `dereference:true` hoặc kiểm `lstat`. |
| R3-I1 | INFO | `stage3-template.html:16` | Cữ theo lịch bị từ chối nhưng ACK đến ngoài ±30 phút: cữ hiện "Không có ghi nhận", không có chấm; lần từ chối chỉ thấy ở chi tiết ngày. Đúng yêu cầu "không hàng ma", nhưng hơi kém trung thực ở hàng lịch. |
| R3-I2 | INFO | `stage3-theme.html:187-190` | Rủi ro Safari/iOS chưa kiểm: `calc`, `!important` ghi đè inline, `env(safe-area-inset-*)`, `padding-block` (Safari ≥14.1). Không thấy cú pháp chỉ-Chromium. Group có thể lệch 6 px nếu CSS global tới sau lần layout đầu (Implement đã nêu). |
| R3-I3 | INFO | `stage3-theme.html:190` | `min-height:1776px` giữ desktop; masonry `min-height` tính theo 1776 nhưng cuộn vẫn tới đáy (đã đo). |

## Promote

SHA `605ad400…53b9` **được phép promote nếu người dùng duyệt**, với điều kiện trước đó khôi phục và kiểm hash
`work/ui-stage3-20261116-r2/` (R3-X1). Rollback dùng `b9fad7c8…` (có sẵn tại `work/ui-stage3-20261117-r3/source-flow.json`).
Sau deploy: kiểm hash, `/ui` 200, `/settings` 401, một batch lịch sử, mở tab MyPet ở 390 px và 1440 px, mở tab Env.

## Chưa chứng minh

- Render trên dashboard đang chạy thật, điện thoại thật, Safari iOS, xoay màn hình.
- Socket thật, `ui.js` thật dựng payload, font Be Vietnam Pro, icon.
- SQL trên DB production; MQTT, thiết bị, ACK thật, số gram; Telegram.
- Chấp nhận thủ công của người dùng. Không cấp MANUAL_PASS.
