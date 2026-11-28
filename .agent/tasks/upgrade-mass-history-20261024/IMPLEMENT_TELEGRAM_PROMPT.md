# IMPLEMENT_TELEGRAM — inbound bot commands (/status, /feed, /help) for the alert bot

**Role:** Implement. **Base (production):** `work/hooks-stage-20261026/real-flows-portb-20261027.json`
sha256 `fb381b5579395392fdf2ba14c8eb395e450b775f938923643df984df3892d08d`, 134 nodes.
Work in a new directory `work/telegram-cmd-20261027/`. Never edit the base or production.

## Context

The bot `@mypet_alert_2026_bot` already sends notifications (feed completed/rejected, low food) through
`fn-telegram` → `http-telegram`. It has **no inbound path**: user messages are ignored because nothing
polls Telegram. Token and chat id come from runtime env `MYPET_TELEGRAM_BOT_TOKEN` and
`MYPET_TELEGRAM_CHAT_ID`; `http-telegram` sends whatever `msg.url/method/headers/payload` it receives.
Feed commands are built by `fn-build-cmd` (outputs: 0 cmd msg, 1 history rows, 2 debug, 3 blocked text,
4 link-pending). It sets `src = manual` for any payload that is not `schedule`/`schedule_minute`, and it
already blocks when the device is offline/stale, a command is unresolved, telemetry is stale or the
tank is nearly empty.

## Scope

1. **Polling receiver.** New inject (every 4 s, once after 3 s) → function that builds
   `https://api.telegram.org/bot<token>/getUpdates?offset=<n>&timeout=0&allowed_updates=["message"]`
   from env (stop silently when the token is missing) → `http request` → dispatcher function.
   Persist `tgLastUpdateId` in flow context and drop older/duplicate updates. Handle non-200,
   `ok:false`, 409 and 429 without spamming (back off, log once).
2. **Allowlist.** Accept a message only when `chat.id` is `MYPET_TELEGRAM_CHAT_ID` or appears in the
   optional comma-separated `MYPET_TELEGRAM_CHAT_ALLOWLIST`. Unknown chats are ignored silently (no
   reply, no state change) — anyone who finds the bot must not be able to feed the pet.
3. **Commands** (case-insensitive, tolerate the `@botname` suffix):
   - `/status` — state (online/offline/stale), grain level %, sensor validity, last update age, number
     of pending commands. Build from `flow.get('lastStatus')` and `flow.get('lastTelemetry')`; say
     "chưa có dữ liệu" when missing, never invent numbers.
   - `/feed` — rate limit 15 s per chat, then send one message into `fn-build-cmd` with payload
     `manual` and `msg.telegram = { chatId }`. Reply with the request id when it goes out; when the
     flow blocks it, reply the block reason in Vietnamese. The existing completion/rejection
     notification still runs afterwards; do not duplicate it.
   - `/help` — short list of the three commands; `/id` — return the sender chat id (useful to configure
     the allowlist); any other text — one short hint pointing at /help.
4. **Carry the marker through `fn-build-cmd`.** Adjust the blocked return so the blocked message keeps
   `telegram: msg.telegram`; the success output already keeps custom props on the same msg object.
   Do not change the blocking rules, the request-id format, the source value or the DB writes.
5. **Command menu.** Register `/status`, `/feed`, `/help` with `setMyCommands` once at start (best
   effort; a failure must not break polling).

## Hard constraints

- No production writes; no live Telegram calls from tests. All tests use fixtures/local stub servers.
- Never print, log or bake the token into the flow. Read it through `env.get` only.
- Keep the existing outbound notification semantics, P3/Port B UI behaviour, schema and writer untouched.
- One feed command per /feed; no retries that could double-feed; the existing guards stay authoritative.
- No commit/push, no slide/video work.

## Deliverables under `work/telegram-cmd-20261027/`

- `flows-telegram.json` (candidate, base + new nodes), `build-telegram.mjs` (idempotent), `source-flow.json`.
- `tests/dispatch.mjs` covering: allowlist hit/miss, dedupe by update_id, /status online+offline+missing
  data, /feed success marker, blocked reason passthrough, rate limit, /help, unknown command, malformed
  update, missing token. Use a stub HTTP server for the send path and record what would be sent.
- `evidence/tests.stdout.txt`, `evidence/TELEGRAM_STAGE.json` (what was run, what was not).
- `TELEGRAM_COMMANDS_REPORT.md` in Vietnamese: delta ids, command texts, security rules, what is NOT
  proven (live Telegram round trip needs a human to send a message), promote order.
- `TELEGRAM_MANIFEST.sha256`.

## Stop

Stop after the report/evidence exist and reply with the candidate sha256, node count, delta ids and test
totals. Do not deploy or touch production. Timebox 60 minutes.
