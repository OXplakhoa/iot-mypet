# REVIEW_HOOKS — Independent review of the four lifecycle hooks (stage test + real apply, no production feed)

**Ngày review:** 26/10/2026 · session Review độc lập. Viết duy nhất file này + evidence JSON.
**Trạng thái:** `REVIEW DELIVERED — STAGE + REAL-APPLY SOURCE SCOPE ONLY; KHÔNG PRODUCTION FEED, KHÔNG UI/FIRMWARE/GRAMS THẬT, KHÔNG MANUAL_PASS.`
Chỉ đọc (flow sao chép ra /tmp đã xóa, `docker cp`/`logs`/`inspect` trên container stopped,
`sqlite3` query read-only); không sửa flow thật/stage, không start/stop production, không gửi MQTT,
không bấm inject/lịch, không commit/push, không đọc secret/token/private-key/môi trường process.
Model giữ nguyên; không liên hệ session khác.

## 0. Pins (before = after, tự đo)

| Target | SHA-256 |
|---|---|
| `stage-flows.json` | `834cdb1a…3408a4` |
| `stage-db-after-resolve.json` | `59a8fec6…41d991cbf` |
| `stage-db-after-late-ack.json` | `e61f6659…3adebdb08` |
| `stage-nodered.log` | `e6eb31df…75bbc5d` |
| real flows before hooks (backup) | `db866716…877e56ad4` |
| real flows after hooks (volume, stopped) | `a0dc4678…430ad7e68` |
| backup manifest (`MANIFEST.json`) | `4a51c3ee…6272fe78` |

## 1. Source delta: đúng 4 function + 5 link nodes (CHECK 1 — PASS)

- So `before` (111 nodes) vs `after` (116 nodes): **0 node bị xóa**, 5 node thêm
  (`hist-link-in`, `link-pending/ack/timeout/resolve`); 3 tab giữ nguyên, không node `stage-*`.
- `fn-build-cmd` outputs 4→5 (pending hook nối `link-pending`); `fn-ack` 3→4; `fn-sweep` 2→3
  (mảng timeout/request); `fn-resolve` 3→4. Mọi output cũ giữ nguyên thứ tự/targets.
- `diff` func bodies: chỉ thêm hook sends + pad `null` ở nhánh cũ; logic lifecycle cũ không đổi.
  Chuỗi link: 4 `link out --links--> hist-link-in --wires--> hist-writer` (đã kiểm cả hai chiều).
- Hook nodes trong stage **byte-identical** (func + wires) với real — evidence stage chuyển trực tiếp.

## 2. Stage evidence nhất quán, broker cô lập (CHECK 2 — PASS)

- DB after-resolve: completed 9 g/`ok`; `resolved_unknown` NULL/NULL/NULL; rejected NULL. DB
  after-late-ACK: cùng dòng → `completed_after_timeout`, grams **NULL** với
  `mass_status='unverified_access'`, `event_at_utc` đã điền — đúng policy (payload late ACK cố ý
  thiếu `accessMode`), không phải claim sai.
- Stage flow chỉ có 1 broker `stage-broker` → `mypet-mqtt-stage:1883`, anonymous, không TLS;
  không broker production/test nào trong stage. Log: Started flows ×5, history-db opened, chỉ
  stage broker; không missing/error production.
- Fake device đủ chu kỳ: pending → accepted/completed 9 g → timeout NULL → resolve → rejected →
  late ACK, khớp 6 checks của Control.

## 3. Real runtime sạch, không feed production (CHECK 3 — PASS trong phạm vi đọc)

- Startup hooks (container stopped, đọc `docker logs`): `Started flows`, `sqlitedb:history-db
  opened`, MQTT riêng `mqtts://mypet-mqtt:8883` connected mỗi lần start 26/10, không missing types;
  stop êm exit **143** sau 2,7 s (`Stopped flows`). `/settings` 401 và `/ui` 200 theo evidence
  Control (server đã stop nên Review không gọi lại được; bù bằng config: `adminAuth` có trong
  `settings.js`, dashboard nodes load cùng flows).
- DB production sao chép read-only: `commands` **0**, `cycles` **0** — không hook nào từng kích
  (kể cả pending). Cửa sổ hooks-live 16:44:37–45+07 chỉ 8 s, ngoài khung lịch 07:00/18:00;
  inject nodes nguyên vẹn (delta chứng minh không thêm trigger).
- Broker production: **0 dòng PUBLISH** trong toàn bộ lịch sử log; không session nào trong cửa sổ
  hooks (log broker dừng ở 09:24:43Z — xem HOOKS-F3). Không có lệnh cho ăn thật.

## 4. An toàn và giới hạn (CHECK 4)

- Không publish MQTT production nào từ flow (broker 0 PUBLISH; DB 0/0); tab `MyPet`/`flow_01`
  nguyên vẹn; backup `4a51c3ee…` (2.431 file) còn nguyên cho rollback `docker cp` ngược.
- Late ACK **có** `accessMode` hợp lệ sẽ set grams (writer production byte-identical với code S3B.1
  đã review: `isLate` từ row state, mass policy áp dụng mọi completed — dòng ~455-462). Stage NULL
  là hành vi đúng, không phải limitation; chỉ ghi nhận: grams trên late ACK phụ thuộc
  sender-provided accessMode, không có xác minh độc lập.

## 5. Findings (không P1/P2; 3 info)

**HOOKS-F1 (P3/info) — `fn-ack` output 3 (`dbg-ack`) nay nhận mọi ACK, trước đây nhận nothing.**
- Return cũ 2 phần tử cho 3 outputs; mới 4 phần tử nên `dbg-ack` nhận `msg`. Chỉ là debug sidebar
  noise. Chấp nhận hoặc pad lại khi chạm file; không ảnh hưởng lifecycle.

**HOOKS-F2 (P3/info) — Flow production còn config broker test công cộng chết từ coursework cũ.**
- `test.mosquitto.org:1883` có từ trước hooks (before-flow đã có), log `Connection failed` ngày
  26/10. Ngoài scope hooks; đề nghị gỡ ở đợt dọn riêng (đúng tinh thần D-13), không chạm ở đây.

**HOOKS-F3 (P3/info) — Broker log thiếu phiên hooks-live 09:44:37–45Z dù Node-RED báo TLS connected.**
- Broker-side không có dòng nào sau 09:24:43Z (container chạy 09:44:36–46Z). Khả năng là quirk log
  của Docker Desktop khi stop nhanh. Hệ quả: broker không corroborate độc lập cửa sổ hooks;
  kết luận "no production feed" dựa vào DB 0/0 + cửa sổ 8 s + lịch + 0 PUBLISH lịch sử. Ghi nhận
  giới hạn bằng chứng, không suy diễn thêm.

`credentialSecret` vẫn unset (đúng cảnh báo của Control, không đổi ở đợt này).

## 6. Verdicts riêng biệt

1. **Stage test: PASS** — đủ lifecycle qua MQTT giả lập cô lập, grams NULL trung thực, DB/log nhất quán.
2. **Real hook source/startup: PASS** — delta tối thiểu đúng mô tả, startup sạch, stop êm, backup nguyên.
3. **Production feed/UI/firmware/grams thật: NOT TESTED** (DB 0/0, không trigger). Không `MANUAL_PASS`.
   M1/M2/M3, UI, purchasing vẫn của người dùng.

## 7. Handoff tiếng Việt cho Control

> Control thân mến — Review hooks xong, kết luận độc lập, chỉ đọc không chạm production.
> Pins khớp hết; delta đúng 4 function + 5 link nodes, outputs cũ giữ nguyên (5/4/3/4); hook stage
> và real byte-identical nên evidence chuyển được.
> Stage PASS (9 g completed, timeout/resolve/rejected/late-after-timeout NULL trung thực, broker cô lập).
> Real PASS ở phạm vi đọc: 116 nodes/3 tabs, startup sạch, stop exit 143, DB production 0/0, broker
> 0 PUBLISH — không có lệnh cho ăn thật. Writer production đúng code S3B.1 đã review nên late ACK có
> accessMode sẽ set grams (stage NULL là đúng policy).
> Còn 3 info (dbg-ack nhận msg, broker test công cộng chết từ trước, broker log thiếu phiên hooks).
> Verdict: stage + real-apply PASS; feed/UI/firmware/grams thật NOT TESTED, không MANUAL_PASS.
> Dừng tại đây.
