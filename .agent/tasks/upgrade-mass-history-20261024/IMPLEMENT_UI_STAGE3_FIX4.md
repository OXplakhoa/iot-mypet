# IMPLEMENT_UI_STAGE3 — fix Review FAIL on 3eeb7ce9…

Read `REVIEW_UI_STAGE3.md` and `REVIEW_UI_STAGE3_EVIDENCE.json` first (independent Review, verdict FAIL, no P1).
Build the next candidate in a **new** directory `work/ui-stage3-20261116-r2/` so the reviewed revision stays
diffable; copy what you need from `work/ui-stage3-20261116/`. Same base `6ba212c4…`, same hard constraints.

## Must fix (P2)

- **S3-R1** `stage3-history.js` / node `s3-history`: starting a new 30 s history batch must not push an empty
  state to the template. Keep showing the last complete batch until the new one is complete; only then swap.
  Today's sentence, bowl, calendar rows and any open day detail must not flicker or collapse.
- **S3-R2** `stage3-template.html`: do not match the user's click to a command by comparing server `issuedAt`
  with the browser clock. Use a correlation id: the template sends a client token with the feed request,
  `s3-dispatch` passes it beside (not inside) the message that reaches `fn-build-cmd` so that the message to
  `fn-build-cmd` stays byte-identical to the base `btn-feed` output, and the requestId that `fn-build-cmd`
  creates for that message is returned to the template tied to the token. Progress, "Đã cho ăn" and the kibble
  drop follow only that requestId. A blocked click shows the block reason even if another feed (Telegram,
  schedule) completes at the same time. Explain the mechanism in the report; if `fn-build-cmd` gives no way to
  learn the requestId without changing it, stop and report rather than changing `fn-build-cmd`.

## Should fix (P3)

- S3-R3: "Hôm nay" under the bowl counts only records at or before now.
- S3-R4: map `rejected_after_timeout`, `accepted`, `pending` to honest labels ("Chưa rõ kết quả" / "Đang chờ");
  a rejected extra manual feed is not "Lỡ bữa" (that word is for scheduled slots).
- S3-R5: when the history writer errors, show a short error line instead of an endless "Đang tải…".
- S3-R6: add tests for node wiring of every new node, for S3-R1 (no empty swap during a batch) and S3-R2
  (clock skew ±5 s, concurrent Telegram feed, blocked click with concurrent completion).
- S3-R7: make the 30-day view fit its card height without inner scroll at 1440 px, or set the template height
  to fit.
- Darken the "Chưa tới" dashed outline slightly (Review: visible but faint).

Rebuild manifest. Reply with sha256, node count, delta vs base and vs `3eeb7ce9…`, test totals. Timebox 60 min.
