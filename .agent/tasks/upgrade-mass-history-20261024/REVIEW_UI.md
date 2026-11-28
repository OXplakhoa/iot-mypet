# REVIEW_UI — Independent review of the stage real-broker feed test + dashboard history UI (no production feed)

**Ngày review:** 26/10/2026 · session Review độc lập. Viết duy nhất file này + evidence JSON.
**Trạng thái:** `REVIEW DELIVERED — STAGE + UI-SOURCE + READ SCOPE ONLY; KHÔNG PRODUCTION FEED, KHÔNG FIRMWARE/GRAMS THẬT, KHÔNG UI-AUTH TEST, KHÔNG MANUAL_PASS.`
Chỉ đọc (flow sao chép ra /tmp đã xóa, `docker cp/logs/inspect` trên container stopped, query
read-only, kiểm volume/network đã xóa); không sửa flow thật/stage, không start/stop production,
không publish MQTT, không bấm feed/lịch, không commit/push, không đọc secret/token/private-key/môi
trường process. Model giữ nguyên; không liên hệ session khác.

## 0. Pins (before = after, tự đo; prefix dispatch đã đối chiếu full)

| Target | SHA-256 |
|---|---|
| real flows before UI (`real-flows-hooks.json`) | `a0dc4678…7e68` |
| real flows after UI (`real-flows-ui.json`, live volume khớp) | `0cae3681…f11ba4` |
| stage UI flow (`stage-ui-flows.json`) | `851ddaa2…98d2f` |
| stage real DB (`stage-real-db.json`) | `007d3813…5ec80b` |
| stage real log (`stage-real-nodered.log`) | `afb04394…3b9b` |
| stage UI verified / real UI verified / real UI log | `09fe5b00…` / `a8ef60cf…` / `40e6c39f…` |
| ACL backup + live ACL (`mosquitto/private/acl`) | `1459a96e…13bc4e7f55` cả hai, 0 dòng stage |

## 1. Stage feed qua broker thật: stage-only đã chứng minh (CHECK 1 — PASS)

- `stage-real-flows.json` (130 nodes): đúng 1 broker `mypet-mqtt:8883` TLS; **mọi** topic feeder
  đều `iotmypet27/stage/feeder01/*` (5 mqtt-out + 5 mqtt-in, không có production `feeder01/cmd`);
  fake device TLS vào broker thật; log stage báo connected + Started flows, không stage-broker refs.
- Stage DB: `mvp53xbjiqt36n` completed, 9 g/`ok`, accepted times hai bảng — khớp evidence Control.
- Không production publish: flow không chứa đường publish production-cmd; broker production **0
  dòng PUBLISH** toàn lịch sử (lưu ý: message-level logging có vẻ tắt nên đây là bằng chứng hỗ trợ,
  không phải chứng minh phủ định tuyệt đối); production DB 0/0 sau toàn bộ.
- `feeder01-sim` subscribe production cmd trong cửa sổ stage: quan sát được, **ngoài scope Control**,
  không có publish nào gán được cho nó; không hành động.
- ACL restore byte-identical (hash + size/mtime khớp backup, 0 residue stage); stage
  container/volume/network đã xóa hết (kiểm `docker ps -a/volume ls/network ls`).

## 2. UI source đúng thiết kế đã duyệt (CHECK 2 — PASS với 1 P3)

- Delta `real-flows-hooks.json` → `real-flows-ui.json`: **+10 nodes, 0 xóa, 1 sửa**
  (3 ui_text, 2 ui_template, 1 ui_group, 1 inject, 1 ui_button; `hist-writer` chỉ nối thêm wire
  output 2 → parser, func byte-identical). Không node `stage-*`.
- Nhóm `hist-db-group` "Lịch sử cân" dưới tab MyPet; parser 5 outputs → đúng 5 UI nodes
  (daily/hourly tables, today/week/unknown texts — đã đọc từng nhánh).
- `fn-hist-query`: daily/range 7 ngày + hourly hôm nay + unknown, half-open đúng (VN midnight,
  week-6d, end `now+1`), gửi cách 500 ms (dưới capacity 2 của writer); **không** date-picker tùy
  chọn (đúng giới hạn đã công bố, Q3 vẫn mở).
- Refresh button → chỉ queries; inject 30 s giải thích 3 rounds trong log; feed/lịch không đụng.

## 3. Real runtime + visual: tam giác bằng chứng khớp (CHECK 3 — PASS có điều kiện)

- Start 18:02:35+07 (sau lịch 18:00 ✓, sau 18:02 ✓); history DB opened; UI queries 3 rounds
  rows=0/1/0/0 (range=1 là aggregate-zero, đúng DB trống); stop êm exit 143, 2,7 s.
- `/settings` 401 + `/ui` 200 theo evidence Control (server đã stop nên không gọi lại được; bù cấu
  trúc: `adminAuth` có trong settings.js, dashboard nodes load cùng flows).
- Visual 0 cữ/0.0 g + bảng trống (Control quan sát 18:03) khớp DB 0/0 tự đo lại + queries rows=0.
- Không feed click: DB 0/0 (kể cả pending cũng để lại dòng qua writer hook) + ngoài khung lịch +
  inject nguyên vẹn.

## 4. An toàn/giới hạn (CHECK 4 — PASS, đã kiểm)

- Không publish/feed production, firmware/grams không đụng; UI thiếu date-picker (đã công bố);
  `test.mosquitto.org` chết có từ trước (kế thừa HOOKS-F2).

## 5. Findings (không P1/P2; 1 P3 + 3 info)

**UI-F1 (P3) — Parser nuốt lỗi query round: failed round không hiển thị gì.**
- `real-flows-ui.json` `fn-hist-ui-result` dòng đầu: `!ok` → `return null`, texts/templates giữ số
  cũ mà không có banner lỗi — thiếu trạng thái DB-failure trong ma trận UI_STAGE1 §8
  ("Lịch sử chưa ghi/đọc được").
- Hậu quả: sau một refresh lỗi, dashboard hiện số cũ như số hiện tại.
- Sửa: route `!ok` ra text/banner lỗi; không đổi logic mass hiện tại.

**UI-F2..F4 (info):** date-picker tùy chọn chưa có (đúng scope); `feeder01-sim` ngoài scope (mục 1);
container/volume stage đã xóa nên broker-side stage chỉ còn flow-scope + ACL lifecycle (không thể
kiểm độc lập message-level).

## 6. Verdicts riêng biệt

1. **Stage real-broker test: PASS** — stage-only topics/TLS, completed 9 g, không publish
   production, ACL restore, stage dọn sạch.
2. **UI source: PASS với P3 UI-F1** — cấu trúc/queries/parser đúng, thiếu failure visibility.
3. **Real runtime visual: PASS có điều kiện** — start/logs/queries/DB/visual khớp nhau; HTTP +
   visual theo observation của Control có bù cấu trúc.
4. **Feed thật/firmware/UI-auth: NOT TESTED.** Không `MANUAL_PASS`. M1/M2/M3, purchasing vẫn của
   người dùng.

## 7. Handoff tiếng Việt cho Control

> Control thân mến — Review UI xong, kết luận độc lập, chỉ đọc không chạm production.
> Pins khớp hết; delta UI đúng 10 nodes thêm/0 xóa/writer giữ nguyên; parser map đúng 5 UI nodes;
> query half-open đúng, cách 500 ms, chưa có date-picker.
> Stage PASS (TLS broker thật, topics stage-only, 9 g completed, ACL restore byte-identical, stage
> dọn sạch, không publish production). Real PASS có điều kiện (start sau 18:02, queries rows trống,
> DB 0/0, stop exit 143, visual 0/0 khớp).
> Còn 1 P3 (failed query round không hiện lỗi, thiếu banner DB-failure) + 3 info. Feed/firmware/
> UI-auth NOT TESTED, không MANUAL_PASS. Dừng tại đây.
