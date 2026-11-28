# Review độc lập UI Stage 3 — 16/11/2026

**Verdict: FAIL. Chưa được promote SHA `3eeb7ce96be0994045787c800b4e38f7980be833b2e90958d0fbfafdb7a0c709`.**
Không có P1: đường lệnh cho ăn tới thiết bị vẫn an toàn, guard vẫn nằm trong `fn-build-cmd`. Có hai finding P2 ở lớp
hiển thị: (1) cứ 30 giây trang lại báo sai là "Chưa có ghi nhận hôm nay" / "Chưa cân", xóa lịch và đóng các ngày
đang mở; (2) hoạt ảnh "Đã cho ăn" bám theo lệnh dựa trên so sánh đồng hồ trình duyệt với đồng hồ server, nên có thể
gắn nhầm vào lệnh khác. Không cấp MANUAL_PASS.

Reviewer: Claude Opus 5.5 (Review độc lập; không viết candidate). Đã đọc AGENTS.md, CLAUDE.md, prompt Review,
IMPLEMENT_UI_STAGE3_PROMPT/CONTINUE/FIX1–3, DATA_MAP.md, UI_STAGE3_REPORT.md. Không tin báo cáo; mọi kết luận dưới
đây tự chạy lại. Chỉ đọc `work/`; scratch tại `/private/tmp/claude-501/rev-stage3/`. Không Docker, mạng (Chromium
chặn mọi request không phải `file:`), Telegram/MQTT, secret, commit. Ghi chú dở dang của lượt Sol trước không được
dùng làm bằng chứng.

## 1. Toàn vẹn và delta

- Manifest `STAGE3_MANIFEST.sha256`: 24/24 entry khớp. `flows-stage3.json` = `3eeb7ce9…c709`, 111 node, parse được.
  `source-flow.json` giống từng byte với base `6ba212c4…1271` (144 node).
- Builder chép sang TMPDIR, chạy hai lần: cả hai lần ra đúng `3eeb7ce9…`, `delta.json` giống bản trong `work/`.
- Diff theo raw slice: **thêm 9, sửa 15, gỡ 42**, khớp `evidence/delta.json`. 87/102 node giữ lại giống từng byte.
- Giống từng byte: 8 node `tg-*`, mọi node sqlite/writer, `hist-router`, link ledger (`link-pending/ack/timeout/resolve`,
  `hist-link-in`), 8 node MQTT/broker, `sched-morning`/`sched-evening`, tab `Env` cùng widget, `b10k27test.mq0`.
- **`fn-build-cmd` không giống từng byte**: chỉ khác `wires` (bỏ `tpl-history` ở output 1 và `text-blocked` ở
  output 3); `func` và thứ tự key giữ nguyên. Đây là hệ quả bắt buộc khi gỡ widget, không phải đổi logic.
- 15 node sửa: 13 node chỉ đổi `wires` (cắt widget đã gỡ); `mp-ui-model` thêm trường cho template (`nextMeal`,
  `state/seq/uptime`, `pending`, `lastCmd`, `blocked/blockedKey`); `fn-hist-query` nhận `stage3range`, dùng
  `s3Range` 7/30 và đặt `histRangeActive=true`.
- 42 node gỡ và phần thay thế:
  - 8 `ui_group` trên `mytab` cùng `hist-db-group` → `s3-group`.
  - `btn-feed`, `btn-testsched` → `s3feed()`/`s3test()` → `s3-dispatch` output 0.
  - `sel-resolve`, `btn-resolve`, `text-unknown`, `mp-resolve-help` → select và nút trong panel nhà phát triển → `s3-dispatch` output 1.
  - `tpl-level`, `mp-header`, `mp-control`, `mp-schedule` → hero, canvas và thẻ hạt trong `s3-template`.
  - `mp-theme` → `s3-theme`, CSS chỉ áp trong `.s3`, không lọt sang tab Env.
  - `text-state/updated/event/ack/status/timeout/freshness/status-age/blocked` → các dòng dev (state, seq, uptime, freshness, guard, blocked). Event/ACK/timeout dạng chữ không còn hiển thị riêng.
  - `chart-level` → không thay; đường mức hạt được bỏ theo quyết định của Control.
  - `tpl-history` → không thay; nhật ký 30 dòng trong bộ nhớ không còn hiển thị.
  - `ui-hist-*` (today, week, unknown, daily, hourly, error, ledger, from, to, range-btn, refresh) → lịch bữa 7/30 qua `s3-history`. Bảng theo giờ, ledger thô và chọn khoảng ngày tùy ý bị bỏ.
- Node mồ côi còn lại: `fn-hist-setrange`, `fn-hist-range-query` (không còn input), `fn-hist-vn-today` (output rỗng). Vô hại; nên dọn sau.

## 2. Đường an toàn (ưu tiên cao nhất)

- **Lệnh cho ăn và thử lịch:** `s3-dispatch` trả về `{topic:'source',payload:'manual'}` và
  `{topic:'source',payload:'schedule'}`, đúng topic/payload cấu hình của `btn-feed`/`btn-testsched`. Base còn mang
  thêm `socketid`; `fn-build-cmd` và `tg-feed-reply` không đọc trường này. MQTT out dùng topic cố định của node.
- **Nguồn vào `fn-build-cmd`** trong candidate chỉ có `sched-morning`, `sched-evening`, `tg-dispatch`, `s3-dispatch`.
  `out-cmd` chỉ nhận từ `fn-build-cmd`. `s3-template` chỉ nối tới `s3-dispatch`, `fwdInMessages:false`, nên tin vào
  mỗi 2 giây không bị chuyển tiếp. Mã nguồn dashboard 3.6.6 lấy từ npm cache xác nhận `send(m)` gửi `{id,msg:m}`,
  sau đó `beforeSend` trả `original.msg`. Hàm `$watch` không gọi `send`. Đường link range chỉ tới `fn-hist-query`.
- **Bấm hai lần:** chạy thật các hàm của flow, lần 1 ra lệnh, lần 2 bị `fn-build-cmd` chặn với lý do
  "Co 1 lenh chua co phan hoi". Ép gửi khi offline (bỏ qua `canFeed` trên UI): `fn-build-cmd` vẫn chặn. Guard
  offline/stale vẫn nằm ở backend; disable trên UI chỉ là lớp thêm.
- **Resolve:** select gửi `{topic:'resolve',payload:'<requestId>'}`, nút gửi
  `{topic:'resolve',payload:{action:'resolve',confirm:true}}`. Chạy end-to-end bằng `fn-resolve-options` →
  template → `s3-dispatch` → `fn-resolve`: chọn rồi resolve thành `resolved_unknown`, đúng requestId lấy từ `pending`.
- **Hoạt ảnh:** chỉ chạy khi `pending[s3.request].status` là `completed`/`completed_after_timeout`. Khi timeout,
  trang hiện "Chưa rõ kết quả" và không có hoạt ảnh. Nhưng vẫn còn finding S3-R2 (bên dưới).

## 3. Dữ liệu trung thực

Đạt:
- Gram NULL hiện "Chưa cân", không bao giờ thành 0 g. 0 g đo thật hiện "0 g".
- Telemetry retained hiện "Cũ" và khóa nút.
- "Lỡ bữa" chỉ khi status `rejected`; slot không có record hiện "Không có ghi nhận".
- Ghi chú ±30 phút hiện ngay dưới lịch. Không có dự báo số ngày.
- Slot tương lai hôm nay luôn là `future`, kể cả khi có record ghi giờ tương lai.

Lỗi:
- **S3-R1 (P2):** cứ 30 giây `hist-ui-tick` khởi tạo batch mới. Bước bắt đầu batch đi qua output 6 của
  `fn-hist-ui-result` tới `s3-history`, trả `days:[]`, `todayText:'Chưa cân'`, `count:0`. Template thay toàn bộ
  `s3.history`, nên trong lúc 5 query chạy (giãn 500 ms, khoảng ≥2 giây) hero đổi thành
  **"Chưa có ghi nhận hôm nay"**, nhãn chén thành "Chưa cân", chén vẽ 0 hạt và lịch mất hết hàng. Các
  `<details>` đang mở bị hủy và đóng lại, nên xem chi tiết một ngày không giữ được quá 30 giây. Đã tái hiện bằng
  hàm thật của flow và trong Chromium.
- **S3-R3 (P3):** `todayText` trong `s3-history` đếm cả record hoàn tất có giờ sau hiện tại. Ví dụ lúc 10:00, nhãn
  chén ghi "2 bữa, 25 g đã cân" và vẽ 20 hạt, trong khi lịch hiện 18:00 "Chưa tới". Chỉ xảy ra khi đồng hồ thiết bị lệch.
- **S3-R4 (P3):** các status `rejected_after_timeout`, `accepted` và `pending` hiện "Không có ghi nhận" dù có record.
  Một lần cho ăn thêm thủ công bị từ chối cũng hiện "Lỡ bữa".
- **S3-R5 (P3):** `hist-batch-error` không đặt `histBatch.error`, nên lỗi writer chỉ hiện "Đang tải…".

## 4. Đường lịch sử

- Nút 7/30 đi qua `s3-dispatch` → link → `fn-hist-query` → writer → `hist-router` → `fn-hist-ui-result` → `s3-history` → link → template.
- Batch id và loại bỏ kết quả muộn giữ nguyên: đổi 7→30 giữa batch, 3 kết quả muộn của batch cũ bị bỏ (null), batch mới hoàn tất với 30 ngày.
- Ngày theo giờ VN đúng ở 16:59:59Z/17:00:01Z, qua tháng (30/11→01/12) và qua năm (31/12→01/01/2027), cho cả `s3-history` và `startUtc` của batch.
- **DATEFIX-F2 được thay thế:** date picker đã gỡ, `fn-hist-setrange`/`fn-hist-range-query` không còn input. Mỗi tick dùng lại `s3Range` và tính lại hôm nay theo giờ VN.
- `s3Range` và tin lịch sử dùng chung cho mọi client: một người đổi 30 ngày thì mọi màn hình cũng đổi (INFO).

## 5. AngularJS runtime

- AngularJS trong `tests/angular.min.js` là v1.8.3, khớp nguyên văn phần lõi đóng gói trong `dist/js/app.min.js` của
  dashboard 3.6.6 (tarball lấy từ npm cache).
- Chromium headless (Playwright, chặn mạng), preview gốc và bản sao có `ng-csp`, ở 1440 và 390 px: 5 fixture × 7/30
  ngày = 40 lần render, **0 lỗi console, 0 pageerror, 0 `infdig`**, không còn `{{` thô, không cuộn ngang trên mobile.
- Đưa 10 tin dạng live do chính hàm của flow sinh ra vào scope thật (`mp-ui-model` online/retained/offline/pending/timeout,
  `s3-history` 7/30 và trạng thái tải, `fn-resolve-options`), cả CSP bật và tắt: 0 lỗi.
- Dashboard thực thi script inline với `window.scope = innerScope` rồi `$compile`. `msg` được gán lại qua `me.item.msg`.
  Khi tải lại trang, chỉ tin cuối của node được phát lại, nên lịch có thể trống tới 30 giây và danh sách resolve tới 5 giây (INFO).
- Chiều cao trong preview: 30 ngày ở 1440 px là 1817 px, lớn hơn khung khoảng 1722 px của `height:32`. Có thể bị
  cuộn bên trong trên dashboard thật; chưa chứng minh (P3).

## 6. Độ trung thực của tests

Chạy lại: `stage3.mjs` 39/39, `preview-bootstrap.mjs` 12/12, `calendar-fix2.mjs` 10/10, `digest-fix3.mjs` 6/6.
Tests đã bắt được:
- payload dispatch lệch so với base;
- `fn-build-cmd.func` bị đổi;
- byte ngoài delta bị đổi.

Tests chưa bắt được (S3-R6, P3):
- không assert wiring của node mới (`s3-template` chỉ nối `s3-dispatch`, `fwdInMessages:false`, nguồn duy nhất vào `fn-build-cmd`/`out-cmd`);
- không có case lệch đồng hồ hoặc lệnh của client khác;
- không có case batch-start 30 giây;
- digest test dùng shim `$compile`.

Phần kiểm Chromium của Review bù được cho shim, nhưng không thay thế được các test còn thiếu.

## 7. Quan sát của Control — BÁC BỎ

Lúc 10:00 VN, slot 18:00 hôm nay có class `k future nog`, nền trong suốt, không có box-shadow, nhưng **có viền
`1px dashed rgb(108,108,120)`**, kích thước 14×14 px, left 76.47 %. Ảnh chụp
`/private/tmp/claude-501/rev-stage3/today-zoom.png` thấy rõ vòng tròn nét đứt. Viền mảnh và nhạt, nên có thể làm đậm hơn (INFO).

Copy:
- Không có chữ "xả". Có dùng "cho ăn", "Mới"/"Cũ", "Mất kết nối", "Chưa cân", "Lỡ bữa", "Không có ghi nhận".
- Từ kỹ thuật chỉ nằm trong panel nhà phát triển.
- Hero đổi "Mun đã ăn" thành "Mun đã được cho ăn": khác prototype nhưng trung thực hơn, chấp nhận.

## Findings

| ID | Mức | Vị trí | Lý do |
|---|---|---|---|
| S3-R1 | **P2 / blocking** | `stage3-history.js:3`; `flows-stage3.json:2194` (`s3-history`), `:1762` (`fn-hist-ui-result` output 6) | Mỗi 30 giây đẩy trạng thái tải rỗng vào template: hero báo sai "Chưa có ghi nhận hôm nay"/"Chưa cân", lịch mất hàng, chi tiết ngày đang mở bị đóng. Sửa: khi đang tải giữ `days`/`todayText` cũ và chỉ cập nhật `note`. |
| S3-R2 | **P2 / blocking** | `stage3-template.html:82–83`; `flows-stage3.json:2119` | Lệnh được gắn theo `issuedAt` (đồng hồ server) ≥ `clickedAt − 2000` (đồng hồ trình duyệt). Trình duyệt chạy nhanh hơn >2 giây: kẹt ở "Đang gửi lệnh…" mãi, rồi nhận nhầm lệnh manual sau đó (Telegram) và hiện "Đã cho ăn" kèm hoạt ảnh. Lần bấm bị chặn trùng lúc có `/feed` Telegram cũng hiện "Đã cho ăn". Sửa: bỏ so sánh chéo đồng hồ, giới hạn `awaiting` theo thời gian của trình duyệt, ưu tiên `blockedKey`. |
| S3-R3 | P3 | `stage3-history.js:15` | `todayText`/`count` gồm record hôm nay có giờ sau hiện tại, mâu thuẫn với lịch "Chưa tới". |
| S3-R4 | P3 | `stage3-history.js:14` | `rejected_after_timeout`/`accepted`/`pending` hiện "Không có ghi nhận"; manual bị từ chối hiện "Lỡ bữa". |
| S3-R5 | P3 | `stage3-history.js:3` | Lỗi `hist-batch-error` chỉ hiện "Đang tải…". |
| S3-R6 | P3 | `tests/stage3.mjs` | Thiếu assert wiring/graph cho đường an toàn, thiếu case S3-R1/R2, digest dùng shim. |
| S3-R7 | P3 | `flows-stage3.json:2119` (`height:32`) | Chế độ 30 ngày cao hơn khung template; render thật chưa kiểm. |
| S3-I1 | INFO | `flows-stage3.json:717` | `fn-build-cmd` chỉ đổi `wires`; `func` giống từng byte. |
| S3-I2 | INFO | `flows-stage3.json:1813`, `:1829` | Còn node hist mồ côi; `histRangeActive` luôn true (vô hại). |
| S3-I3 | INFO | base, giữ nguyên | `link-pending/ack/timeout/resolve` có `z:"MyPet"`, không phải id tab; có từ trước, ngoài delta. |

## Promote

**Không promote SHA `3eeb7ce9…c709`.** Cần một candidate mới sửa S3-R1 và S3-R2 (nên sửa luôn R3–R6), sau đó Review lại.

Thứ tự promote cho candidate sau, chỉ khi người dùng duyệt riêng:
1. Backup `/data/flows.json` và DB nhất quán, ghi hash.
2. Chỉ deploy flow; writer và schema giữ nguyên.
3. Kiểm hash đã deploy, `/ui` 200, `/settings` 401, một batch lịch sử hoàn tất.
4. Giữ file rollback (flow production `9602245e…` hoặc DATEFIX r2 nếu đã promote).

## Chưa chứng minh

- Render thật trong node-red-dashboard 3.6.6 (layout, chiều cao, socket replay).
- Node-RED runtime và SQL thật.
- MQTT/thiết bị, lệnh cho ăn thật, ACK thật, Telegram.
- Font Be Vietnam Pro (theme không có link, chỉ dùng font dự phòng).
- Chấp nhận thủ công của người dùng.

Review không cấp MANUAL_PASS.
