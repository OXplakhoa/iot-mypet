# UI Stage 3 R3 — bố cục điện thoại và nhãn nhỏ (17/11/2026)

Vai trò: Implement. Chưa có Review độc lập, chưa deploy, không commit.

## Candidate

- Base là bản production từ 17/11 11:10: `b9fad7c8346d164bb619c1589a2785d939e1fd1adfacaf6de6ce9f184fd99ddc` (`work/ui-stage3-20261116-r2/flows-stage3.json`).
  - Đã kiểm hash trước khi làm.
  - `source-flow.json` là bản sao giống từng byte.
- Candidate: `flows-stage3.json`, sha256 `605ad4000a3bbccb2c22f3cdff08f3025cf3b729d960867ca74c49a34de815b3`, 112 node.
- Builder: `build-r3.mjs`, dựng lại từ bản production.
  - Chạy hai lần trong hai bản sao mới, cả hai đều ra cùng hash (`evidence/build-idempotency.txt`, test `r3.mjs`).
- Delta so với production (so raw slice): không thêm, không gỡ node nào; chỉ sửa 3 node, mỗi node đúng một trường.
  - `s3-template`: `format`.
  - `s3-theme`: `format`.
  - `s3-history`: `func`.

  109 node còn lại giống từng byte, gồm `fn-build-cmd` (cả code và wires), `tg-*`, `s3-correlate`, `s3-dispatch`, MQTT, sqlite/writer, lịch, link.
  Kích thước group (24) và ô template (24×33) giữ nguyên.

## Vì sao điện thoại bị cắt

Dashboard 3.6.6 tính kích thước bằng pixel cố định, không theo bề rộng màn hình. Đã đọc mã thật trong `dist/js/app.min.js` của gói 3.6.6 trong npm cache.

- `uiCardPanelController` đặt chiều rộng group: `24×48 + 23×6 = 1290 px`, gắn inline vào `.nr-dashboard-cardcontainer`.
- Ô template được đặt `width:1290px; height:1776px` (33 hàng), position absolute.
- `MasonryController` canh trái bằng `max(0, gx + (bề rộng màn hình − 12 − 1290)/2)`. Ở 390 px kết quả là 0, nên group rộng 1290 px tràn ra ngoài.
- `md-content` cắt phần tràn. Vì vậy document không cuộn ngang (scrollWidth 390), nhưng nội dung bị cắt bên phải.
- Trang bên trong vẫn nhận media query theo màn hình 390 px, nên chuyển sang bố cục một cột trong một khung rộng 1290 px:
  - hình máy cho ăn nằm giữa khung, khoảng x≈585, ngoài màn hình, nên vùng hình trông trống;
  - nút "Cho Mun ăn ngay" rộng hết khung, nên chữ nằm ngoài màn hình.
- Ô có chiều cao cố định 1776 px và `overflow-y:auto`. Nội dung cao hơn sẽ cuộn bên trong ô (S3R2-F2).

## Cách sửa

Chỉ thêm CSS vào `s3-theme`. Mọi rule đều gắn với `ui-card-panel[node-id="s3-group"]` hoặc `md-card[node-id="s3-template"]`, nên tab Env không bị ảnh hưởng.

- Group: `width: calc(100% − 12px)`, `max-width: 1290px`.
  - Masonry đọc bề rộng thật, nên tự canh vào lề 6 px.
  - Từ khoảng 1302 px trở lên, group vẫn đúng 1290 px như cũ.
- Card container và ô template: chiều rộng 100%, chiều cao `auto`, `overflow: visible`.
  - Ô template nằm trong luồng bình thường.
  - Ô giữ `min-height: 1776px`, để desktop không đổi khi nội dung ngắn.
  - Khi nội dung dài hơn, ô dài theo nội dung, không cuộn bên trong (sửa S3R2-F2, cả ở 30 ngày và khi mở panel nhà phát triển).
- Các hằng số 1290, 1776, 12 được builder đối chiếu với `ui_base.site.sizes` và kích thước node. Nếu lệch, builder dừng.

## Finding → thay đổi

| Finding | Thay đổi | Bằng chứng |
|---|---|---|
| Điện thoại 390 px bị cắt, hình trống, nút mất chữ | CSS trong `s3-theme`, như mục "Cách sửa" | `layout-dashboard` ở 360/390/768: group và ô nằm trong màn hình, 0 phần tử tràn khỏi card, hình nằm trên màn hình, chữ nút không bị cắt |
| S3R2-F2: cuộn bên trong ô ở 390 px, 30 ngày | Ô cao theo nội dung, giữ chiều cao tối thiểu của desktop | Không còn cuộn trong ô ở mọi bề rộng. Bản production có cuộn trong 602 px ở 390 px |
| S3R2-F1: `rejected_after_timeout` | Cữ theo lịch hiện "Lỡ bữa"; cho ăn thủ công hiện "Máy không cho ăn", giống `rejected` | `r3.mjs`; `fix4` cập nhật một case |
| Cửa sổ ±30 phút | ACK từ chối đến muộn, ngoài cửa sổ: không thêm chấm phụ trên lịch. Cữ đó vẫn hiện "Không có ghi nhận", và bản ghi vẫn nằm trong chi tiết ngày với giờ ghi nhận thật. Nếu ACK nằm trong cửa sổ, cữ hiện "Lỡ bữa" | `r3.mjs` |
| Ngày không có ghi nhận hiện "Chưa cân" | Cột Tổng hiện "—". Chỉ hiện "Chưa cân" khi có ít nhất một bữa hoàn tất chưa có số gram | `r3.mjs`, `layout-dashboard` |
| "Hôm nay" bị xuống hai dòng | Giá trị chính ngắn, một dòng: "0 bữa", "2 bữa" hoặc "38,5 g". Phần "Chưa cân" hay "20 g đã cân" chuyển xuống dòng phụ. Khi lịch sử chưa tải xong, hiện "—" chứ không hiện "0 bữa" | Kiểm một dòng ở 360/390/768/1440. Bản production hiện "Chưa cân" hai dòng ở 1440 px |

## Tests (tổng 262/262)

| Bộ test | Kết quả | Ghi chú |
|---|---|---|
| `tests/r3.mjs` | 16/16 | Delta, builder, nhãn, phạm vi CSS, copy |
| `tests/layout-dashboard.cjs` | 129/129 | Chạy **client dashboard 3.6.6 thật** trong Chromium headless, xem chi tiết dưới bảng |
| Bộ test cũ (`tests/run-prev.mjs`) | 117/117 | stage3 40, fix4 41, calendar 10, digest 6, preview 12, nodered-runtime 8 |
| `preview-chromium` cũ | 39 render, 0 lỗi | Không còn `{{`, không cuộn ngang |

Chi tiết `tests/layout-dashboard.cjs`:
- Dùng `index.html`, `app.min.js`, `app.min.css` thật của dashboard 3.6.6.
- socket.io được thay bằng socket giả. Socket này gửi payload `ui-controls` dựng từ flow, và dữ liệu lịch sử đi qua chính hàm `s3-history`.
- Không có mạng: mọi request không phải `file:` đều bị chặn.
- Kiểm ở 360, 390, 768 và 1440 px, mỗi bề rộng ba trạng thái: offline 7 ngày, online 7 ngày, 30 ngày có mở panel và một ngày.
- 1440 px: hộp group và ô giống production đến từng px.
- Bản production chạy cùng harness tái hiện đúng lỗi trong ảnh của Control: cắt phải, hình trống, cuộn trong ô và "Chưa cân" hai dòng.

`run-prev` dựng một bản sao trong scratch, không sửa các thư mục cũ. Bốn assert cũ được sửa có chủ ý, mỗi chỗ đánh dấu `R3`, và chỉ vì thay đổi nhãn ở trên:
- `todayText` tách thành hai trường;
- hai assert `'Chưa cân'` đổi thành `'—'`;
- case `rejected_after_timeout`.

## Chưa chứng minh

- Render trên điện thoại thật, Safari iOS, và dashboard đang chạy thật. Harness dùng đúng mã client nhưng socket là giả.
- Khi CSS global đến sau lần layout đầu, group có thể lệch 6 px nhưng không bị cắt. Trường hợp này chưa thấy trên máy thật.
- Font Be Vietnam Pro (offline nên dùng font dự phòng). Thiết bị, MQTT, ACK thật, số gram, Telegram.
- Chấp nhận thủ công của người dùng. Không cấp MANUAL_PASS.

## Promote (cần người dùng duyệt riêng)

1. Backup `/data/flows.json` (`b9fad7c8…`) và ghi hash.
2. Chỉ deploy flow; writer và schema giữ nguyên.
3. Kiểm hash, `/ui` trả 200, `/settings` trả 401, và một batch lịch sử.
4. Mở tab MyPet ở 390 px và 1440 px.
5. Rollback bằng `b9fad7c8…`.
