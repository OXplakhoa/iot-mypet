# REVIEW_PRODUCTION_DEMO — Independent review of the Wokwi-on-production-topics demo row (read-only)

**Ngày review:** 27/10/2026 · session Review độc lập. Viết duy nhất file này + evidence JSON.
**Trạng thái:** `REVIEW DELIVERED — DEMO-ROW EVIDENCE SCOPE ONLY; KHÔNG HARDWARE/GRAMS THẬT, KHÔNG MANUAL_PASS, KHÔNG PRODUCTION CHANGE.`
Chỉ đọc (flow sao chép ra /tmp đã xóa, `docker cp/logs/inspect` trên container stopped,
query read-only, ảnh chụp, serial log); không start/stop service/broker/production/Wokwi/tunnel/
Docker, không đọc secret, không sửa flow/evidence, không nhắn session khác.

## 0. Pins (tự đo — khớp toàn bộ)

| Target | SHA-256 |
|---|---|
| final production flow (live volume sao chép read-only) | `3012a90f…43cf24de7b` — 132 nodes, **không** node `prod-clock-align` |
| temp flow `prod-clock-align-flow.json` | `b36d0c10…390527cdb` — 133 nodes, đúng 1 node thêm |
| firmware source `main.cpp` | `b4c00740…19f3f30` — không đổi |
| dashboard screenshot live | `cd7cf107…5434f` |

Temp build `feeder-prod-56329` đã xóa (chỉ còn `feeder-40494-view` của run khác); không còn
process tunnel/sim nào (`ps` trống).

## 1. Shim tạm trung thực và đã gỡ (Q1/Q3 — PASS)

- Temp flow = base 132 + đúng `prod-clock-align` (133 nodes); `fn-build-cmd` chỉ rewire output 1
  (`out-cmd` → shim), 4 outputs còn lại và toàn bộ logic cũ nguyên vẹn.
- Shim chỉ viết lại `issuedAt` từ đồng hồ của chính thiết bị
  (`lastStatus.at - uptimeS*1000 + 500ms`) để lệnh qua kiểm expiry của firmware; **không** bịa
  ACK/DB (DB times từ receipt của Node-RED), không seed, không claim hardware/gram. Firmware
  source nguyên vẹn; build tạm chỉ thêm yield 10 ms + credentials (không đọc tới).
- Đã gỡ: live production đúng `3012a90f`, shim không còn.

## 2. DB và dashboard khớp (Q2 — PASS)

- Live DB sao chép read-only: `mvq8kebbsuvpi6` completed, accepted/event receipt-epoch,
  `dispensed_g` NULL + `not_reported`; `mvq8hfzp9nc8rt` rejected (expired) — là guard evidence,
  không phải cữ cho ăn (không grams, không completed).
- Serial (trong file `.out.log` — xem P3-1) cho thấy CMD thật → accepted → servo open/close →
  completed, khớp DB. Dashboard live: "Hôm nay: 1 cữ · — · thiếu 1" (+7 ngày/trễ 0/UNKNOWN 0,
  daily row Thứ Ba 27/10) — khớp chính xác completed=1/missing=1 từ queries (rejected không cộng).
  Panel thiết bị hiện STALE/OFFLINE trung thực sau khi simulator rời mạng.

## 3. Findings

**P3-1 — Evidence ghi sai hậu tố serial log.**
- `PRODUCTION_DEMO_ROW_20261027.json` dẫn `…-56329-clock-align.log` (không tồn tại); nội dung nằm
  ở `…-56329-clock-align.out.log` (đã đọc, khớp claims). Sửa phía Control, không chạm ở đây.

Không P1/P2. Không claim feed thật/grams/manual nào trong evidence (limits ghi rõ Wokwi sim +
shim tạm + rejected-guard).

## 4. Verdict: PASS (chỉ cho production demo evidence)

- Một chu kỳ command/ACK thật qua production broker/topics với thiết bị mô phỏng, shim clock-align
  trung thực đã gỡ, DB + dashboard khớp, firmware/build/tunnel dọn sạch.
- **Ngoài evidence:** hardware/HX711/grams thật, ăn thật của mèo, MANUAL acceptance. Không `MANUAL_PASS`.

## 5. Handoff tiếng Việt cho Control

> Control thân mến — Review demo production xong, kết luận độc lập, chỉ đọc không chạm gì.
> Pins khớp hết; flow live đúng 3012a90f không còn shim; temp flow đúng 1 node thêm + rewire;
> firmware nguyên; build/tunnel dọn sạch.
> Shim trung thực (chỉ align issuedAt theo đồng hồ thiết bị, không bịa ACK/DB) và đã gỡ.
> DB live: completed 1 cữ NULL/not_reported + 1 rejected-expired làm guard; dashboard khớp
> (1 cữ · — · thiếu 1). Serial khớp trong file .out.log.
> Còn 1 P3 (sửa hậu tố serial path trong evidence). Verdict: PASS cho demo evidence;
> hardware/grams/manual NOT TESTED. Dừng tại đây.
