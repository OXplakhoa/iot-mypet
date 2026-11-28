# Implement — UI range R-UI1..R-UI5 fix

**Ngày:** 27/10/2026. **Vai trò:** Implement. **Phạm vi:** chỉ dashboard history/date-range.

**Kết quả:** candidate mới, **224/224 function checks PASS**, không có P1/P2 mới trong source đã kiểm. Chưa test runtime Node-RED/dashboard thật; chưa promotion; không chạm production volume, broker, MQTT, firmware, feed hay schedule.

## Pins

| Target | SHA-256 |
|---|---|
| before UI (`real-flows-before-range-ui.json`, 126 node) | `0cae36813e89454a87849dc1f61d8e7c691ce218f997951c2ca9e68074f11ba4` |
| reviewed final (`real-flows-range-ui-final.json`, 132 node) | `d3bd502e036217a2e84970b73d42031b01ae4d074fb267d1743f9b55bba446b3` |
| new candidate (`real-flows-range-ui-fixed.json`, 132 node) | `6f9581f26a2a3b1d5dfb43abd5bd64c3c770ad71097c4f6acd2617c9b53f33ab` |

Snapshot trước/final không bị sửa; candidate là file mới. Node count giữ 132, +0/-0; chỉ 9 node UI/history được sửa.

## Thay đổi

Modified nodes: `fn-hist-query`, `fn-hist-range-query`, `fn-hist-ui-result`, `fn-hist-setrange`, `ui-hist-today`, `ui-hist-week`, `ui-hist-daily`, `ui-hist-hourly`, `ui-hist-range-btn`.

- `fn-hist-query`/`fn-hist-range-query` cấp một batch counter tăng dần trong flow context. Request id có dạng `ui-b<batch>-<kind>-<ts>`; batch metadata ghi `mode`, `expected`, `startUtc`, `endUtc`, `results`.
- Default mode vẫn là 7 ngày + hôm nay + UNKNOWN; range mode gửi **range + daily + hourly + unknown** cùng khoảng, nên bảng giờ và “Hôm nay” không còn stale.
- Parser chỉ nhận reply có batch id hiện tại; reply cũ/overlap bị bỏ. Parser chỉ render khi đủ 4 kind; batch-start xoá bảng cũ và hiện “Đang tải…”, nên không có partial/mixed round.
- Nếu bất kỳ subquery nào lỗi, render cả round là invalid: bảng rỗng, các text `—`, banner `Lỗi đọc lịch sử: …`. Một subquery thành công trong cùng round không xoá banner lỗi; một batch mới mới được thay trạng thái.
- Label lấy từ `histBatch.mode`: `7 ngày: …` / `Khoảng đã chọn: …`; dòng giờ là `Hôm nay: …` / `Trong khoảng: …`.
- `ui-hist-today` label `Hôm nay / khoảng`; `ui-hist-week` label `7 ngày / khoảng`; empty text hai bảng là `Chưa có dữ liệu trong phạm vi đã chọn.`; tooltip nút range ghi “Bỏ trống để dùng hôm nay; tối đa 366 ngày.”.

## Date normalization

`fn-hist-range-query` chuẩn hoá mọi date picker value thành VN midnight bằng UTC+7 cố định, không dùng timezone server/browser:

- number/Date/`YYYY-MM-DD` được hiểu là instant rồi lấy ngày lịch VN;
- non-midnight được floor về VN midnight;
- `start=min(from,to)`, `end=max+86400000` (half-open) giữ nguyên hành vi reversed/single-day;
- unset từng đầu hoặc cả hai mặc định hôm nay; ngày `0`/âm/không hữu hạn, chuỗi rác và ngày không tồn tại bị từ chối;
- inclusive span >366 ngày bị từ chối bằng banner tiếng Việt; đúng 366 ngày được phép.

Boundary đã test: 25/10 16:59:59 UTC ở lại 25/10 VN; 17:00:00 UTC sang 26/10 VN. Date picker hiện gửi `valueOf()`; nếu browser đặt ngoài VN, instant do browser chọn vẫn có thể khác — server không thể khôi phục ngày hiển thị chỉ từ epoch. Đây là giới hạn của widget, được ghi rõ trong ready JSON.

## Tests

```sh
node work/wokwi-e2e-20261026/ui-range-fix/test.mjs
```

Result: **PASS, 224 checks, 0 failures**. Test dùng đúng `func` body từ candidate, `Date`/timer/flow/node stubs; không mở Node-RED hay kết nối mạng.

Coverage chính: VN boundary/non-midnight; reversed, single, unset và one-sided default; epoch zero, garbage, impossible date; 366 vs 367; overlapping default/range; stale/duplicate/out-of-order replies; no partial render; error+success mixture; range hourly + label; SQL/writer/feed/schedule byte-identical.

Evidence: `work/wokwi-e2e-20261026/ui-range-fix/test-result.json` (`01e0b49e…`). Function source pins: query `61470baf…`, range `a63de8e4…`, parser `e3de5044…`, setrange `073c83ee…`.

## Unchanged

`hist-writer`, toàn bộ `hist-sql-*`, schema/writer behavior, feed command path, schedules, MQTT topics, firmware, production volume/config và các service đều không đổi. Không publish MQTT, không chạy Node-RED, không commit.

## Giới hạn / bước tiếp theo

- Function-only PASS; chưa chứng minh dashboard render trong Node-RED thật, chưa có visual/manual acceptance.
- Cần Muse delta Review trên candidate này trước promotion; sau đó mới import vào runtime thật và kiểm UI/auth.
- Rollback: giữ nguyên `real-flows-range-ui-final.json` và `real-flows-before-range-ui.json`; candidate mới có thể bỏ mà không ảnh hưởng production.
