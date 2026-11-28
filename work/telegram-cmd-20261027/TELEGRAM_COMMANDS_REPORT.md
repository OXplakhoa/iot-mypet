# Telegram inbound commands — candidate

**Trạng thái:** isolated candidate, **PASS local stub tests 20/20**, chưa deploy. Base production
Port B `work/hooks-stage-20261026/real-flows-portb-20261027.json` = `fb381b55…` (134 node); candidate
`flows-telegram.json` = **142 node**, sha `9602245e…`. Không production/Telegram live.

## Delta ids

- New: `tg-poll-tick`, `tg-poll`, `tg-getupdates`, `tg-dispatch`, `tg-menu-tick`, `tg-menu`,
  `tg-feed-reply`, `tg-blocked-reply`.
- Changed: `fn-build-cmd` — blocked output giữ `telegram: msg.telegram`; success output vốn giữ custom
  props. Không đổi rule block/request-id/source/DB.
- Existing outbound `fn-telegram` → `http-telegram` và P3/Port B UI/schema/writer giữ nguyên.

## Commands / messages

- `/status` — online/offline/stale, mức hạt %, sensor validity, tuổi telemetry, số lệnh chờ;
  “Chưa có dữ liệu…” khi thiếu; không bịa số.
- `/feed` — allowlist + rate limit 15 s/chat; gửi `manual` + `telegram:{chatId}` vào `fn-build-cmd`;
  `tg-feed-reply` trả request id; nếu blocked, `tg-blocked-reply` trả lý do.
- `/help`, `/id`; unknown text → hint `/help`.
- Menu `setMyCommands` once at start (best effort); polling 4 s (once sau 3 s).

## Security / polling

- Allowlist: `MYPET_TELEGRAM_CHAT_ID` + optional `MYPET_TELEGRAM_CHAT_ALLOWLIST`; chat lạ im lặng,
  không reply/không đổi state.
- `tgLastUpdateId` dedupe; bỏ update cũ/trùng; malformed update ignored.
- 409/429 backoff 60 s, lỗi khác 15 s, log một lần; không spam.
- Token đọc bằng `env.get`, không có trong flow/log/argv; test chỉ dùng `TEST_TOKEN` + HTTP stub
  127.0.0.1. Missing token → poll/menu im lặng.
- Không retry feed; command id do `fn-build-cmd` tạo như cũ; không double-feed.

## Evidence / tests

`node tests/dispatch.mjs` → **20/20 PASS**, exit 0, stub HTTP 1 request. File:
`evidence/tests.stdout.txt`, `evidence/TELEGRAM_STAGE.json`.

Test coverage: allowlist hit/miss, dedupe update_id, /status online/offline/missing/future-age clamp,
/feed marker + request-id reply, blocked reason passthrough, rate limit, /help, /id, unknown, malformed,
missing token, 409/429 backoff (including no poll HTTP while inside window), setMyCommands, local stub send.

**Fixes:** F1 `tg-poll` reads `tgBackoffUntil` and returns null inside the window; expires window clears
`tgLastError`. F2 `tg-getupdates` has `reqTimeout:5000`. F3 future status age clamps to 0 in `/status`.

## NOT proven / promote order

- **Chưa chạy Telegram thật** (getUpdates/setMyCommands/sendMessage); cần người thật gửi tin.
- Chưa chạy Node-RED stage/runtime, E2E/MQTT/feed/Wokwi; không hardware/grams.
- Promote order: Review → backup `/data`/flow → stage import + human Telegram test → check allowlist/
  rate/marker + outbound completion → production only after approval. No `MANUAL_PASS`, no commit.
