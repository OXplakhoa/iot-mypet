# REVIEW_TELEGRAM — independent review of the inbound bot commands

**Role:** Review. Read-only. Write `REVIEW_TELEGRAM.md` + `REVIEW_TELEGRAM_EVIDENCE.json` in
`.agent/tasks/upgrade-mass-history-20261024/`. Do not edit the candidate or touch production.

**Candidate:** `work/telegram-cmd-20261027/` (flow, build script, tests, evidence, report, manifest).
**Base:** `work/hooks-stage-20261026/real-flows-portb-20261027.json`, must still hash to
`fb381b5579395392fdf2ba14c8eb395e450b775f938923643df984df3892d08d`, 134 nodes.

## What to verify

1. **Security first.** Only allowlisted chats may act. Check the allowlist parsing (env + optional
   list), exact chat id comparison (no prefix match), silent ignore for strangers, no token leakage in
   URLs inside the flow JSON (token must be read at runtime), and no way for a message text to inject a
   command or a feed.
2. **Polling correctness.** Offset handling with `tgLastUpdateId`, duplicate/old update drop, behaviour
   on `ok:false`/409/429, no overlapping polls, back-off that cannot spin, and silent disable when the
   token is missing.
3. **Command semantics.** `/status` must reflect `lastStatus`/`lastTelemetry` truthfully (online,
   offline, stale, missing data) with no invented numbers; `/feed` must produce exactly one command,
   respect the 15 s per-chat limit, and surface the flow's own block reason; `/help` and `/id` behave
   as documented; unknown text gets one hint only.
4. **No double feed.** Trace `fn-build-cmd` with the telegram marker: success path keeps the marker and
   one request id; blocked path keeps the marker and sends the reason once; the existing completion
   notification is not duplicated.
5. **No collateral change.** P3/Port B UI, schema, writer, hourly cap, labels, list filters and the
   notification dedupe must be untouched. Compare node-by-node against the base.
6. **Tests and honesty.** Re-run the tests yourself; check they use stubs and cannot hit Telegram.
   State clearly what remains unproven: a live round trip needs a human to send /status from Telegram.

## Verdict

End with PASS / PASS WITH INFO / FAIL, findings as P1/P2/P3 with file and reason, and whether it may be
promoted. Recommend the promote order and the post-deploy check the user must perform (send /status and
/help from their own Telegram, then /feed with a device or mock online). Never award MANUAL_PASS.
