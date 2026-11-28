# MyPet logic and Telegram repair review

Scope: the current 67-node `nodered/mypet-flow.json`, with proposed replacements in
`logic-fixes.json`. The parent UI changes and flow JSON were treated as read-only.
No Docker, broker, MQTT, HTTP, Telegram, private runtime data, or credential value
was used. The previous parent suite was rerun and reports **64 PASS, 0 FAIL**.

## Proposed mapping

`logic-fixes.json` contains five node-id to function-string replacements:

- `fn-telegram`: read `MYPET_TELEGRAM_BOT_TOKEN` and `MYPET_TELEGRAM_CHAT_ID`
  directly with `env.get`; suppress the handoff when either is absent; preserve
  0%; describe `completed` as a firmware cycle rather than proven grams; suppress
  duplicate low-food events by `event + msgSeq` for five minutes and terminal ACKs
  by `requestId` for one day.
- `fn-ack`: validate status with explicit array membership and requestId, require
  a matching record in this flow, ignore firmware duplicate-command rejections
  and duplicate accepted or terminal deliveries. Inherited object keys such as
  `__proto__`, `constructor`, and `toString` are not statuses. Late terminal ACKs
  still reconcile timeout or explicitly resolved records.
- `fn-status`: a retained status is not evidence of a live device. It returns no
  `ui_text` message and preserves `lastStatus` as last-known data without advancing
  its receipt time. A non-retained online/offline heartbeat updates both
  `statusStale` and `deviceOnline` at once.
- `fn-build-cmd`: independently reject a status older than 45 seconds even if the
  periodic ticker has not set `statusStale`; existing no-status, unresolved,
  unknown-outcome and no-resend blocks remain.
- `fn-resolve`: only a `timeout` record can be resolved. Repeated confirmation and
  dropdown passthru refresh messages cannot produce another success or history
  row. The action still has no MQTT output and never infers completion.

`fn-telemetry` is unchanged. Its real source already preserves a valid zero and
keeps an invalid zero out of numeric widgets. `fn-status-age` is unchanged.

## Proven defects handled by the mapping

1. **P1 Telegram secret and failure-open configuration.** The previous export
   contained a bot token and chat ID. The parent has replaced those literals with
   environment reads. The mapping keeps that boundary, trims both values, performs
   no HTTP handoff when either is missing, and does not include either secret in a
   log or node status. The previously exposed credential still needs rotation.
2. **P1 false completion notification.** `fn-ack` forwarded an ACK even when its
   `requestId` was absent from `pending`, so an unsolicited `completed` message
   reached Telegram. Unknown, malformed, and non-whitelisted statuses now stop.
3. **P1 duplicate terminal notification.** Duplicate `completed`/`rejected` ACKs
   were appended to history and forwarded again. Both `fn-ack` and the formatter
   now enforce one final notification per requestId. A firmware
   `rejected(..., duplicate=true)` no longer replaces an accepted lifecycle.
4. **P1 retained status opens the feed gate.** Firmware publishes status retained.
   `fn-status` previously timestamped the retained replay at receipt time, which
   could clear stale state and authorize a command for a dead device. Retained
   status is now ignored and marks the device stale; only a live heartbeat clears
   the gate.
5. **P1 stale status race.** `fn-build-cmd` trusted the periodic `statusStale` flag.
   It now also computes receipt age and blocks after 45 seconds.
6. **P1 zero-level alert formatting.** `levelPct || '?'` displayed an empty hopper
   as `?%`. A finite numeric zero is now displayed as `0%`.
7. **P1 misleading Telegram wording.** `completed` is a firmware cycle result. The
   message no longer calls it proven feeding success, invents `portion`, or claims
   grams fell.
8. **P2 repeated notification and unknown resolution.** The same low-food delivery
   keyed by `msgSeq` sends once; a new sequence sends again. A resolved record can
   no longer be resolved a second time. `ui_dropdown` has `passthru: true`, so a
   refresh string such as `unknown: r1 timeout` is ignored as a selection.

## Tests

From `work/dashboard-ui-20261024`:

```sh
node tests/telegram-flow-tests.js
```

Result: **54 PASS, 0 FAIL**, exit 0.

The suite loads the real function bodies in `node:vm` with fake `env`, `Date`,
`flow`, `node`, and message/context state. It overlays `logic-fixes.json`. For
negative evidence, run the same checks against the current unmapped nodes:

```sh
MYPET_TEST_ORIGINAL=1 node tests/telegram-flow-tests.js
```

Result against the current flow at the final check: **49 PASS, 5 FAIL**. The five
remaining failures are exactly the inherited ACK status cases and the two retained
status cases addressed by this tightened patch.
Coverage includes 0%, missing environment, accepted/no-notification, rejected,
completed, repeated low-food and ACK events, retained/stale status, late ACK,
unknown no-resend, repeated resolution, malformed payloads, prototype-like IDs, and
the numeric telemetry boundary.

## Remaining findings outside this mapping

1. **P1 credential rotation.** Replacing the source literal prevents future export
   leakage but does not revoke a credential copied by an older handoff or export.
2. **P1 pending state is memory-backed by default.** If the deployed Node-RED has no
   persistent `contextStorage`, a restart/deploy loses unresolved and UNKNOWN
   request records; the no-resend guard then has no history. This is a deployment
   setting decision and was not changed here.
3. **P2 Telegram transport failures are silent.** `http-telegram` has
   `senderr: false` and no error output. A failed notification is lost without a
   history/UI trace. Do not add automatic retry without a delivery-id policy.
4. **P2 retained telemetry age is a receipt age.** A retained telemetry value is
   marked `LAST-KNOWN`, but `lastTelemetry.at` is the broker delivery time. Without
   a trusted device timestamp its true age cannot be recovered; the UI should not
   imply that age proves freshness.
5. **P2 command history precedes publication.** `fn-build-cmd` records a command
   before the MQTT output completes. A broker/publish failure can leave a misleading
   `cmd` row. A correct fix needs publish-callback wiring, which is outside this
   function-only mapping.
6. **P3 attribution and labels.** Dashboard messages do not populate `msg.username`,
   so resolution records use `operator`. `fn-status-age` labels a fresh offline
   status as `OFFLINE · OK`, and the sweep node name says 10 seconds although the
   implemented deadline is TTL plus grace.

## Boundary

These are source-level tests against the real function bodies. Import, Node-RED
runtime, browser rendering, phone access, broker connectivity, Telegram delivery,
Wokwi, ESP32 behavior, actuator motion, grams dispensed, and user acceptance remain
unverified. Hardware and actual grams must not be claimed from a `completed` ACK.
