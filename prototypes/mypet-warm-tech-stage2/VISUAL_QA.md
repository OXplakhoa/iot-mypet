# VISUAL QA — MyPet Hướng C, Stage 2

**Trạng thái:** visual **đã được người dùng duyệt ngày 27/10**; Port A
candidate đã render trên stage. Không phải production, không phải bằng chứng
runtime Node-RED.

## 1. Ảnh

| Ảnh | Kích thước | Nội dung |
|---|---|---|
| visual-qa/desktop-top.jpg | 1440×1000 | header, hero hôm nay/bữa kế tiếp/thùng, dải lệnh |
| visual-qa/desktop-history.jpg | 1440×1000 | bảng Lịch sử cân: nhóm ngày, chip, gram căn phải, “—” |
| visual-qa/desktop-full.jpg | 1440×cao toàn trang | toàn bộ trang, clean không có thanh prototype |
| visual-qa/mobile-top.jpg | 390×844 | header, hero xếp một cột |
| visual-qa/mobile-history.jpg | 390×844 | bảng chuyển thành các hàng sổ, không cuộn ngang |
| visual-qa/filter-today.jpg | 1440×1100 | lọc Hôm nay: chỉ nhóm 27/10, tổng 3 cữ/32,5 g |
| visual-qa/state-empty.jpg | 1440×1100 | trống: hướng dẫn xem 7 ngày |
| visual-qa/state-error.jpg | 1440×1100 | lỗi đọc: banner + bảng cũ, nhãn dữ liệu cũ |
| visual-qa/state-loading.jpg | 1440×1100 | skeleton hàng bảng |
| visual-qa/state-custom.jpg | 1440×1100 | khoảng tùy chọn: hai input ngày + Xem khoảng |
| visual-qa/font-check.json | JSON | audit 178 ký tự tiếng Việt trên Avenir Next/Georgia/Times/Arial |

Ảnh trước/sau để so sánh: bảng cũ trên stage là
evidence/stage-history-row-20261027.jpg; bảng mới là
visual-qa/desktop-history.jpg và mobile-history.jpg.

## 2. Kiểm tra tự động

Chạy:

    cd prototypes/mypet-warm-tech-stage2
    node tests/check-prototype.mjs

Kết quả: **PASS 26/26**, 0 fail. Nội dung:

- HTML tiếng Việt, viewport meta, không asset http/https.
- Bảng có caption, 5 scope col, 2 scope colgroup, 7 hàng nhóm (5 cữ + 2 ngày).
- aria-live cho dải lệnh và tổng lịch sử; role alert cho lỗi.
- Skip link, focus-visible, prefers-reduced-motion.
- 4 trạng thái prototype, 4 nút khoảng, rule mobile không tràn.
- Tabular numerals; “—” không bị thay bằng 0 g.
- Contrast tokens: ink/paper 13.95; muted/panel 5.16; pine/paper 7.00;
  pine-ink/pine-soft 8.85; ember-ink/paper 6.20; ember-ink/ember-soft 5.77;
  brass-ink/brass-soft 4.82; white/pine 8.03 (đều ≥ AA 4.5).

## 3. Layout thực đo

| Viewport | innerWidth | scrollWidth | Kết luận |
|---|---|---|---|
| Desktop | 1440 | 1440 | không tràn ngang |
| Mobile | 390 | 390 | không tràn ngang |

Console: 0 error, 0 warning (visual-qa/console.json).

Font: xem FONT_CHECK.md và visual-qa/font-check.json — **PASS 178/178**;
Avenir Next Regular/Medium/Demi/Bold và Georgia/Times New Roman/Arial đều full
tiếng Việt; đã bỏ Iowan/Palatino và weight 720/750.

Bảng: caption có; 5 cột có scope; 2 nhóm ngày có scope colgroup; 5 hàng cữ.

## 4. Trạng thái đã kiểm

- **Có dữ liệu / 7 ngày:** 5 cữ, 62,0 g đo được, 1 thiếu; nhóm 27/10 và 26/10.
- **Hôm nay:** nhóm 26/10 ẩn; tổng còn 3 cữ, 32,5 g, 1 thiếu; bảng chỉ 27/10.
- **Trống:** bảng ẩn, empty state có hướng dẫn và nút Xem 7 ngày.
- **Lỗi đọc:** banner đỏ nhạt + “dữ liệu cũ”; bảng cũ vẫn đọc được, không
  xoá trắng.
- **Đang tải:** skeleton hàng bảng, không nháy toàn trang.
- **Tùy chọn:** hai input ngày, nút Xem khoảng; đổi khoảng không để lại
  banner lỗi cũ trong prototype.
- Nút Cho ăn ngay chỉ đổi dòng ghi chú prototype; không gửi MQTT.

## 5. Điểm đã sửa so với bảng cũ

| Trước | Sau | Vì sao |
|---|---|---|
| Năm cột Ngày/Cữ/Gram/Thiếu/Late, số căn trái, dòng dính nhau | nhóm ngày có tổng, cột rõ, gram căn phải 21 px tabular | mắt quét cột số; không phải ghép chữ |
| Cữ thiếu hiện 0.0 g | “—” màu ember + chip Thiếu số đo + lý do | 0 g là sai; thiếu đo phải khác không cho ăn |
| Không caption/không lý do | caption, th scope, ghi chú chân bảng | screen reader và hiểu nghĩa |
| Bảng trống chiếm khoảng lớn, không hướng dẫn | empty state có nút Xem 7 ngày | chỉ việc cần làm |
| Lỗi query không có banner | banner + giữ dữ liệu cũ | không mất số liệu đã đọc |
| Mobile bảng bị ép/tràn | hàng sổ hai cột, không cuộn ngang | đọc được trên 390 px |
| Không có lọc rõ | chip Hôm nay/7/30/Tùy chọn | chọn khoảng bằng một chạm |

## 6. Chưa kiểm / giới hạn

- Chưa chạy trong Node-RED 3.6.6; đây là HTML tĩnh.
- Chưa có dữ liệu thật trong prototype: mọi số gram là mẫu. Production DB
  hiện 0 cữ; stage testbed có 1 cữ thiếu gram (firmware chưa có HX711).
- Prototype dùng cột Nguồn (Lịch/Tay); DB hiện không lưu source. Port B cần
  thêm cột source; Port A chỉ làm aggregate.
- Chưa kiểm screen reader thật, chưa kiểm Safari/Firefox; mới kiểm Brave
  Chromium ở 1440/390.
- Chưa làm dark mode (Q2); chưa port CSS/markup; chưa sửa flow.
- Visual approval thuộc người dùng; 26/26 check và ảnh không thay cho
  MANUAL_PASS.
