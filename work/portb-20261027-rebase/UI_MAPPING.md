# Port B — card “Từng cữ” (đã nối vào dashboard candidate)

Card `ui-hist-ledger` nằm trong group `hist-db-group`, **order 6**, width 24, height 5; đứng sau
`ui-hist-hourly` (order 5), trước `ui-hist-error` (order 7). Đây là card per-cycle ledger; dữ liệu
lấy từ query `range-rows`, không thay Port A.

## Cột

| API | Label | Quy tắc |
|---|---|---|
| `event_at_utc` | **Thời gian** | format `Asia/Ho_Chi_Minh`, newest first |
| `source` | **Nguồn** | `manual` → **Thủ công**; `schedule` → **Theo lịch**; còn lại → **Không rõ** |
| `cycle_status`/`command_status` | **Trạng thái** | completed → Hoàn tất; completed_after_timeout → Hoàn tất · ACK muộn; rejected → Từ chối · reason; timeout → Chưa rõ kết quả; resolved_unknown → Đã kiểm tra · chưa rõ |
| `dispensed_g` | **Gram đo** | NULL → **—** + chữ **Thiếu số đo**; không bao giờ thành `0 g` |
| `mass_status` + `late_ack` | **Ghi chú** | mass_status; `late_ack=1` thêm **ACK muộn** |

## Batch / range

- Query `range-rows` half-open `[start,end)`, một dòng mỗi cycle, mới nhất trước.
- Có trong **cả** 7-day default và range; `expected` có `rows`.
- Range >48 giờ vẫn bỏ hourly như P3; ledger vẫn chạy, batch vẫn complete.
- Cap **120 cữ mới nhất**; nếu quá, card ghi “Chỉ hiển thị 120 cữ mới nhất trong N cữ.”
- Nếu query ledger lỗi: giữ **last-known** `rows` (`histLedgerLast`), hiện error text; không đưa rows
  về 0. Empty state có caption/aria-live; bảng giữ `caption`/`scope`.
- Card dùng `.mp-hist` flex column + `.mp-hist-scroll` flex-grow/min-height để footer không bị cắt;
  caption/aria; font Warm Tech, NULL `—`.

## Không claim

Đây là candidate dashboard wired trong flow; chưa promote production, chưa render browser thật, chưa
E2E/hardware/gram.
