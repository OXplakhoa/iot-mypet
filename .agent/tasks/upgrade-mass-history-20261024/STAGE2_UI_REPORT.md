# Stage 2 UI — Hướng C (27/10/2026)

**Trạng thái:** visual **đã được người dùng duyệt ngày 27/10**; Port A
candidate đã render trên stage. Đây vẫn là static prototype/design, không
phải production, không import flow, không nối broker.

## Quyết định của người dùng

Ngày 27/10, người dùng chọn **Hướng C — Warm Tech Hybrid** và chấp nhận
mặc định Q1–Q5 của docs/purchase-20261024/UI_STAGE1.md:

- Q1: gram hôm nay là chỉ số lớn nhất.
- Q2: chưa làm dark mode; token sẵn.
- Q3: preset Hôm nay/7/30 + Tùy chọn.
- Q4: giữ node-red-dashboard 3.6.6.
- Q5: resolve UNKNOWN trong Công cụ.

Ưu tiên: bảng Lịch sử cân dễ đọc.

## Đã làm

- Dựng static prototype chạy được tại prototypes/mypet-warm-tech-stage2/index.html.
- Foundation: token giấy/pine/ember/brass; serif cho số lớn; sans tabular cho
  bảng; layout 2 dải + 2 cột; mobile một cột.
- Bảng Lịch sử cân: nhóm ngày, tổng ngày, cột Thời gian/Nguồn/Trạng thái/Gram/
  Ghi chú; gram căn phải; “—” cho thiếu số đo; chip có icon + chữ; caption,
  scope, lọc Hôm nay/7/30/Tùy chọn; empty/error/loading; mobile cards.
- Ảnh visual QA: desktop top/history/full, mobile top/history, filter Hôm nay,
  trạng thái trống/lỗi/đang tải/tùy chọn.
- Kiểm tự động: 26/26 PASS (tests/check-prototype.mjs).
- Không tràn ngang: 1440/1440, 390/390. Console 0 error/warning.
- Contrast token đạt AA (thấp nhất 4.82).
- Font audit **PASS 178/178** ký tự tiếng Việt: Avenir Next Regular/Medium/
  Demi/Bold, Georgia, Times New Roman, Arial; xem FONT_CHECK.md.

## Kết quả kiểm

| Hạng mục | Kết quả |
|---|---|
| static checks | 26/26 PASS |
| desktop 1440 | scrollWidth 1440 |
| mobile 390 | scrollWidth 390 |
| bảng | caption + 5 scope col + 2 scope colgroup + 5 hàng cữ |
| lọc Hôm nay | ẩn nhóm 26/10, tổng 3 cữ · 32,5 g |
| lọc 7 ngày | hiện 2 nhóm, tổng 5 cữ · 62,0 g |
| empty/error/loading | có ảnh và hành vi tương ứng |

## Khoảng dữ liệu cần biết

Prototype vẽ từng cữ có Nguồn (Lịch/Tay). DB hiện tại chưa lưu source:

- commands có request_id/status/reason/accepted_at/ended_at/created_at.
- cycles có dispensed_g/mass_status/event_at/late_ack.
- source chỉ có trong payload cmd và pending RAM.
- UI hiện chỉ có query daily/hourly/range aggregates, chưa có range-rows.

Vì vậy Port A (bảng aggregate dễ đọc, không schema) làm được ngay; Port B
(ledger từng cữ có Nguồn) cần thêm cột source + range-rows. Chi tiết:
prototypes/mypet-warm-tech-stage2/PORT_PLAN.md.

## Giới hạn

- Dữ liệu mẫu; không đọc broker/DB, không gửi MQTT.
- Chưa port CSS/markup vào ui_template/mp-theme; bảng production/stage vẫn
  là bản cũ.
- Chưa có HX711/gram thật; “—” là trạng thái đúng cho thiếu số đo.
- Chưa kiểm screen reader thật, Safari/Firefox, dark mode.
- Chưa phải MANUAL_PASS; người dùng cần duyệt visual.

## Bước tiếp

1. Người dùng xem prototype và ảnh; duyệt hoặc yêu cầu chỉnh.
2. Chốt Port A (aggregate, nhanh) hoặc Port B (ledger có source, cần migration).
3. Implement trong stage flow; Review độc lập; stage E2E; chỉ promote sau khi
   visual + kỹ thuật đạt.
