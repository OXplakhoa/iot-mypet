# IMPLEMENT_UI_DATEFIX_R2 — fix review finding DATEFIX-F1 only

**Role:** Implement. Started by Control under D-29.
**Reviewed candidate (FAIL, keep untouched):** `work/ui-datefix-20261115/flows-datefix.json`
sha256 `599cb27827723ffe5e2dc8dedf209691adad14fece0577e195ff5ef21cad9211`, 144 nodes.
**Production base:** `work/telegram-cmd-20261027/flows-telegram.json`
sha256 `9602245e05e8ad1a7753975fc2d038647968a49386959b1ca90b03d8c6ff29a2`, 142 nodes.
**Review to read first:** `.agent/tasks/upgrade-mass-history-20261024/REVIEW_UI_DATEFIX.md`, section 4.

Work in a **new** directory `work/ui-datefix-20261115-r2/`. Do not modify `work/ui-datefix-20261115/`
(the reviewed revision must stay diffable) or the base.

## The finding

`text-event.format` and `text-status.format` in the r1 candidate replace the whole line with
"Chưa có dữ liệu" when any one field is missing. That hides real data: a valid
`{event:"sensor_fault", levelPct:null}` loses the event name, and `{state:"offline"}` without
`uptimeS`/`msgSeq` loses the state. The original handoff wording ("placeholder when the fields are
missing") was ambiguous; the intended behaviour is below.

## Required behaviour

- Whole-line placeholder "Chưa có dữ liệu" only when the **primary** field is absent
  (`event` for `text-event`, `state` for `text-status`).
- When the primary field is present, always show it. Each missing secondary field
  (`levelPct`; `uptimeS`, `msgSeq`) shows "—" in its own slot, or its slot is dropped; pick one rule,
  apply it to both nodes and state it in the report.
- `0` is a real value and must render as 0. `null` and `undefined` count as missing.
- Nothing else changes relative to r1: the two date nodes and `fn-resolve-options` stay byte-identical
  to r1; every node outside the r1 delta stays byte-identical to the base.

## Out of scope

DATEFIX-F2 (the existing 30 s `hist-ui-tick` clearing `histRangeActive`) is a Control/user decision.
Do not change `fn-hist-query`, `hist-ui-tick` or the date nodes.

## Hard constraints

No docker or container commands, no network, no production or runtime-volume access, no Telegram,
no MQTT, no feed command, no secrets, no commit/push. Write only under `work/ui-datefix-20261115-r2/`.

## Deliverables under `work/ui-datefix-20261115-r2/`

- `flows-datefix-r2.json`, `build-datefix-r2.mjs` (idempotent from the base), `source-flow.json`
  (byte-identical base).
- `tests/datefix-r2.mjs`: all r1 date/guard/resolve/invariance cases, with the placeholder tests
  rewritten: absent payload; `sensor_fault` with `levelPct:null`; event with `levelPct:0`;
  `{state:"offline"}` alone; state with `uptimeS:0, msgSeq:0`; state with only one secondary field.
  Add an assertion that the only nodes differing from r1 are `text-event` and `text-status`.
- `evidence/tests.stdout.txt`, `UI_DATEFIX_R2_REPORT.md` (Vietnamese, short: rule chosen, delta vs r1,
  delta vs base, what is not proven), `DATEFIX_R2_MANIFEST.sha256`.

## Stop

Reply with the r2 sha256, node count, the nodes that differ from r1, and test totals. Do not deploy.
Timebox 25 minutes.
