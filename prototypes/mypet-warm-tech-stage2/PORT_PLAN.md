# Port plan — đưa bảng Lịch sử cân vào Node-RED

**Trạng thái:** Stage 2 design only. Chưa sửa flow, chưa import, chưa chạy broker.

## 1. Prototype đang đề xuất gì

Prototype vẽ **ledger theo từng cữ**: thời gian, nguồn (Lịch/Tay), trạng thái
(Đo được/Thiếu số đo), gram, ghi chú; nhóm theo ngày; tổng ngày; bộ lọc
Hôm nay/7 ngày/30 ngày/Tùy chọn.

## 2. Dữ liệu hiện có

Flow hiện tại dùng bảng SQLite với:

    commands: request_id, status, reason, accepted_at_utc,
              ended_at_utc, created_at_utc
    cycles:   request_id, status, dispensed_g, mass_status,
              net_bowl_delta_g, event_at_utc, event_time_quality,
              late_ack, accepted_time_source

Các query đang có:

- daily: một dòng mỗi ngày, gồm completed, measured, missing, grams_sum, late.
- hourly: một dòng mỗi giờ, cùng các cột chính.
- range: tổng hợp cả khoảng.
- unknown: timeout/resolved.
- request/all: chi tiết một lệnh hoặc toàn bộ lệnh (không dùng cho UI hiện tại).

Điểm thiếu so với prototype:

1. Chưa có query **range-rows** trả từng cữ cho UI; UI hiện chỉ nhận
   daily/hourly/range aggregates.
2. Cột **source** (manual/schedule) chỉ có trong payload cmd và pending
   trong RAM; chưa được ghi vào bảng commands.
3. Gram có thể NULL khi không có HX711; prototype hiển thị “—” và “thiếu số
   đo”, không được hiển thị 0 g.

## 3. Hai cách port

### Port A — làm bảng aggregate dễ đọc trước (không đổi schema)

- Giữ query daily/hourly hiện có.
- Thay ui-hist-daily bằng một bảng sổ: Ngày, Cữ, Gram đo, Thiếu số đo,
  Late; số căn phải, tabular; “—” cho thiếu; tổng ngày; filter chips.
- Giữ ui-hist-hourly như phần chi tiết thu gọn.
- Không có cột Nguồn và không có từng dòng theo cữ.
- Rủi ro thấp, làm được trong một slice UI + stage; không migration DB.
- Ưu điểm: sửa ngay “bảng xấu” trên dữ liệu thật hiện có.

### Port B — ledger đầy đủ (có schema + query mới)

- Thêm cột source vào commands, migration idempotent:

      ALTER TABLE commands ADD COLUMN source TEXT;

- Ghi source khi tạo command (manual/schedule) trong writer/flow; hàng cũ
  source NULL hiển thị “không rõ”.
- Thêm query range-rows:

      SELECT c.request_id, c.status, c.reason, c.source,
             c.accepted_at_utc, c.ended_at_utc, c.created_at_utc,
             cy.dispensed_g, cy.mass_status, cy.event_at_utc,
             cy.event_time_quality, cy.late_ack
      FROM commands c LEFT JOIN cycles cy ON cy.request_id = c.request_id
      WHERE COALESCE(cy.event_at_utc, c.ended_at_utc, c.created_at_utc)
            >= $start
        AND COALESCE(cy.event_at_utc, c.ended_at_utc, c.created_at_utc)
            < $end
      ORDER BY COALESCE(cy.event_at_utc, c.ended_at_utc, c.created_at_utc) DESC;

- Map rows vào ui-hist-daily thay thế (hoặc một template mới), nhóm ngày
  trong function/UI.
- Cần test migration trên DB tạm, query half-open VN, batch cũ/lỗi, stage
  với 1 cữ thật, mobile 390.

## 4. Đề xuất thứ tự

1. **Port A** ngay sau khi duyệt visual: sửa bảng aggregate, không schema.
   Đây là thay đổi nhỏ, rủi ro thấp, trả lời đúng “bảng dễ đọc”.
2. **Port B** sau đó nếu cần cột Nguồn và từng cữ: thêm source + range-rows.
   Không trộn migration với thay đổi CSS.

Cả hai port đều phải giữ:

- mốc VN nửa mở (17:00:00Z đổi ngày), cap 366 ngày.
- Batch chống reply cũ/lệch, lỗi không xoá bảng cũ (last known).
- Dashboard 3.6.6; không external font/CDN.
- Test stage, không đụng production 1880; Review độc lập trước promote.

## 5. Mapping UI

| Prototype | Node-RED hiện tại |
|---|---|
| token giấy/pine/ember | thay token trong mp-theme, giữ selector mypet-active |
| header/filter | ui_template mới, input ngày dùng ui_date_picker |
| bảng ledger | ui_template thay ui-hist-daily; nếu Port B dùng query range-rows |
| hourly | giữ ui-hist-hourly, restyle |
| empty/error | output từ fn-hist-ui-result; không xoá bảng cũ |
| mobile cards | CSS trong template, kiểm 390px không tràn ngang |

## 6. Việc chưa làm

- Chưa có source trong DB; chưa có range-rows.
- Chưa chọn Port A hay Port B; Stage 2 chỉ là visual candidate.
- Chưa sửa ui_template/mp-theme thật, chưa import flow, chưa chạy stage
  với bảng mới.
- Chưa có visual approval của người dùng.
