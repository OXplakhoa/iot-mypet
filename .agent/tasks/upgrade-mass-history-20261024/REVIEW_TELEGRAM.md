# REVIEW_TELEGRAM — Independent review of the inbound bot commands (read-only)

**Ngày review:** 27/10/2026 · session Review độc lập. Viết duy nhất file này + evidence JSON.
**Trạng thái:** `REVIEW DELIVERED — CANDIDATE SOURCE + STUB-TEST SCOPE ONLY; KHÔNG LIVE TELEGRAM, KHÔNG PRODUCTION PROMOTION, KHÔNG FEED THẬT, KHÔNG MANUAL_PASS.`
Chỉ đọc (source/diff/hash, stub run, manifest); không start/stop production/broker/Node-RED,
không đọc secret, không sửa candidate, không nhắn session.

## 0. Pins (tự đo — khớp toàn bộ)

Base `fb381b55…` (134) → candidate `ccc28b37…` (142): +8 nodes inbound, 0 xóa, đúng 1 sửa
(`fn-build-cmd`: blocked output thêm `telegram: msg.telegram`; success path vốn passthrough
`msg` nên marker giữ nguyên). Manifest 7/7 OK trước/sau. Tests tự chạy **16/16 PASS, exit 0**,
stub HTTP loopback-only đã đóng, không temp sót.

## 1. Security: PASS

- Allowlist `MYPET_TELEGRAM_CHAT_ID` + `MYPET_TELEGRAM_CHAT_ALLOWLIST` (comma-split/trim/Set);
  so sánh **exact** trên id đã stringify, không prefix-match; fail-closed khi rỗng; chat lạ
  im lặng tuyệt đối (không reply/không đổi state, chỉ tiến `tgLastUpdateId` để khỏi reprocess).
- Token chỉ đọc `env.get` lúc chạy, nối vào URL runtime; quét toàn flow không có literal token
  (`bot\d+:` vắng mặt; chỉ còn fragment `'api.telegram.org/bot'`). Test dùng `TEST_TOKEN`.
- Không inject được: command = token đầu tiên lowercase đã strip mention; chỉ 4 lệnh exact khớp;
  `/feed` gửi object cố định `{payload:'manual', telegram:{chatId}}` — text user không bao giờ
  chạm command/feed.

## 2. Polling: ĐÚNG một phần — backoff không được enforce (TG-F1 P2)

- Offset/dedupe/malformed/missing-token-silent đúng và đã test.
- **Defect:** `tgBackoffUntil` chỉ được `tg-dispatch` **ghi** (trong nhánh lỗi), không nơi nào
  **đọc** để chặn poll — `tg-poll` dựng URL vô điều kiện mỗi 4 s. "Backoff 60 s" trong report
  mô tả sai hành vi: khi 429/409, poll vẫn nã mỗi 4 s, có thể nối dài ban/conflict.
- Sửa trước promote: gate `tg-poll` (`return null` khi còn trong backoff) + test assert không có
  HTTP attempt trong backoff.

## 3. Commands ρ double-feed: PASS

- `/status` trung thực (online ≤45 s/stale/offline/missing, số đếm từ map thật, không bịa).
- `/feed` đúng một command + marker/chatId, rate-limit 15 s/chat, blocked passthrough reason;
  wiring success→`out-cmd`+`tg-feed-reply`, blocked→`text-blocked`+`tg-blocked-reply`;
  completion notice cũ (text-ack/fn-telegram) nguyên vẹn, không duplicate.
- `/help`/`/id`/unknown-hint/malformed/menu-once đúng như tài liệu.

## 4. Không collateral: PASS

- P3/Port B UI, schema, writer, hourly cap, labels, dedupe thông báo: không node nào đổi ngoài
  1 dòng `fn-build-cmd`. Outbound `http-telegram` dùng chung không sửa.

## 5. Findings

**TG-F1 (P2) — Backoff 409/429 ghi mà không enforce** (flows-telegram.json `tg-poll` +
`tg-dispatch`). Sửa như §2 trước promote.
**TG-F2 (P3/info) — `http request` không set timeout tường minh** (treo → poll chồng; dedupe
giữ đúng, chỉ tốn handle). Đặt `reqTimeout` hoặc ghi nhận.
**TG-F3 (P3/info) — Tuổi status tương lai render giây âm** (`Math.round` không clamp). Cosmetic.
**TG-F4 (info) — Tests là function-harness trực tiếp, không qua Node-RED runtime**; wiring kiểm
tĩnh. Live round-trip (`/status` thật từ Telegram của người dùng) là check bắt buộc sau deploy.

## 6. Verdicts

1. **Candidate source + stub tests: PASS WITH INFO** — an toàn, đúng semantics, tests xanh.
2. **Được promote SAU KHI sửa TG-F1**, theo thứ tự: fix + retest → backup `/data`+flow → stage
   import + human Telegram test (allowlist hit/miss, rate, marker, block reason, completion) →
   production chỉ sau approval.
3. **Live Telegram/feed thật/UI-auth: NOT TESTED.** Không `MANUAL_PASS`.

## 7. Handoff tiếng Việt cho Control

> Control thân mến — Review Telegram xong, kết luận độc lập, chỉ đọc không chạm gì.
> Pins khớp hết (+8 nodes/1 dòng sửa); security PASS (allowlist exact/fail-closed/im lặng/token
> runtime-only/không inject); commands + double-feed PASS; không collateral.
> Còn 1 P2 duy nhất: backoff 409/429 chỉ ghi không enforce — poll vẫn 4 s trong ban; phải gate
> tg-poll trước promote. 2 P3 info (timeout node, giây âm) + live-test bắt buộc của người dùng.
> Verdict: PASS WITH INFO, promote sau fix + human Telegram test. Dừng tại đây.
