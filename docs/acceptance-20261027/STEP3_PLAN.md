# Step 3 plan — Port B / P3 / hardware (plan only, chưa thực thi)

**Điều kiện:** production live row đã có (2 commands/2 cycles, completed + rejected expired).
Step 2 packet còn video/báo cáo/slide cuối. Không mở code slice trong tài liệu này; mọi thay đổi
cần một slice + Review riêng. Không mua, không claim hardware/gram.

## 3A — Port B (ledger từng cữ + range rows + source)

**Mục tiêu:** bổ sung bảng từng cữ (không chỉ aggregate Port A), có `source` (manual/schedule),
trạng thái, gram NULL/`—`, và query range trả rows; giữ Port A unchanged.

**Việc cần làm khi được duyệt:**
1. Chốt schema tối thiểu: `event_at_utc`, `request_id`, `source`, `status`, `dispensed_g`,
   `mass_status`, `late_ack`; không đổi cột hiện có nếu không cần.
2. Query `range-rows` half-open `[start,end)`, cap số rows + pagination; không trộn aggregate.
3. UI: bảng ngày/giờ dùng source; empty/error/loading; range picker; mobile cards.
4. Tests: query biên ngày, TIMEZONE +7, NULL gram, duplicate requestId, late ACK; stage render
   với DB testbed; Review delta.
5. Rollback: giữ flow `3012a90f` backup; chỉ promote sau PASS.

**Rủi ro:** schema migration production; UI rows lớn; source thiếu ở dữ liệu cũ → hiển thị
`không rõ`, không suy đoán.

## 3B — P3 UI polish

- Cap `hourly` cho range rất dài (ví dụ > 14 ngày chỉ daily/range rows; ghi rõ).
- Dual-mode labels: phân biệt “manual”/“schedule”, “— do thiếu cân” vs “0 g”.
- Contrast/screen-reader/mobile render 390×844; kiểm focus/ARIA cho bảng và nút.
- Khoảng trắng card height: ghi là giới hạn dashboard 3.6.6, chỉ sửa nếu layout group riêng.
- Font tiếng Việt đã PASS 178/178; giữ stack Avenir/Georgia.

**Gate:** screenshot desktop/mobile, axe/contrast report, 0 console error; Review.

## 3C — Hardware / measurement

- BOM/quote: dùng `docs/BOM_CHI_TIET.md`, `docs/purchase-20261024/PURCHASE_BRIEF.md`; chưa mua.
- Đo thật: pin ESP32/HC-SR04/servo, chia áp Echo, nguồn 5 V riêng, GND chung; đo sụt áp khi servo.
- Anti-jam: thử hạt thật, cửa, tải 2–2,5 kg; ghi gram/lượt, kẹt/rò, góc servo.
- HX711/load cell chỉ sau baseline; `dispensed_g` chỉ có khi M1/M2 access + calibration;
  M3/unattended → NULL. Không dùng ACK làm gram.
- Không claim hardware cho đến khi có ảnh/video/đo trong workspace.

## Thứ tự / timebox

1. Chốt Step 2 video/report/slide (ưu tiên).
2. Port B schema/query/UI trong slice riêng + Review (lớn nhất).
3. P3 polish (nhỏ, sau Port B).
4. Hardware khi có linh kiện/đo; BOM/anti-jam trước, mua sau.

## Không làm trong packet này

Không sửa production flow/DB/schema; không mở slice; không chọn framework/UI mới; không mua;
không claim gram/hardware/manual.
