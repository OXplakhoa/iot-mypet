# REVIEW_UI_DATEFIX — independent review of the date-picker default + text polish

**Role:** Review. Read-only. Write `REVIEW_UI_DATEFIX.md` + `REVIEW_UI_DATEFIX_EVIDENCE.json` in
`.agent/tasks/upgrade-mass-history-20261024/`. Do not edit the candidate, start/stop containers or
touch production. Start only after `work/ui-datefix-20261115/DATEFIX_MANIFEST.sha256` exists and
verifies; otherwise write a WAITING note and do not call it a review.

**Candidate:** `work/ui-datefix-20261115/`.
**Base:** `work/telegram-cmd-20261027/flows-telegram.json`, must still hash to
`9602245e05e8ad1a7753975fc2d038647968a49386959b1ca90b03d8c6ff29a2`, 142 nodes.

## What to verify

1. **Delta integrity.** Node-by-node diff against the base: only the declared ids changed/added.
   `fn-build-cmd`, all `tg-*` nodes, SQL nodes, `hist-router`, ledger, P3 nodes not in the delta, MQTT
   and broker configs must be byte-identical.
2. **Date correctness.** Trace the new default from inject → function → picker → `fn-hist-setrange` →
   `fn-hist-range-query.parseVn`. With your own faked clocks (VN 00:00:01, 06:59:59, 07:00:00,
   23:59:59, month and year boundaries) the picker value must map to the VN calendar day. Check the
   cron against the container timezone (state how you determined it without starting the container).
   Consider a browser not in UTC+7 and say what happens.
3. **No surprise overwrite.** The midnight refresh must follow the documented rule for an active
   user-selected range; the 30 s `hist-ui-tick` auto-refresh and late-batch drop must behave as before.
4. **Text polish.** Placeholders appear only when data is missing and never hide real values; the
   resolve dropdown still receives the request ids it needs; no retained/last-known value is
   presented as fresh.
5. **Tests and honesty.** Re-run the tests yourself; confirm they cannot reach the broker, Telegram or
   the runtime volume. State what remains unproven: a real browser render after VN midnight, manual
   typing into the picker, and anything requiring a device.
6. **Background, for independence:** production promoted `9602245e…` after the TG-F1 fix, while
   `REVIEW_TELEGRAM.md` pinned `ccc28b37…`. If time allows, diff those two and report whether the
   delta is only the `tg-poll` backoff gate. Report it as a separate section; do not block on it.

## Verdict

End with PASS / PASS WITH INFO / FAIL, findings as P1/P2/P3 with file and reason, and whether the
candidate may be promoted. Recommend the promote order (backup `/data` flow + DB, deploy flow only —
writer module unchanged, validate `/ui` 200, `/settings` 401, history batch complete, rollback file)
and the post-deploy check for the user. Never award MANUAL_PASS.
