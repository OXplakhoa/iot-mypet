# SPEC U4 — residual repairs: outbox policy, operator resolution, TZ contract, destructive guard (Review P3-1…P3-5, F-14)

## Goal

Five small, independent repairs. You own exactly these files:

* `firmware/pet_feeder_esp32/src/mqtt_outbox.h`  (documentation only, no behaviour change)
* `firmware/pet_feeder_esp32/README.md`           (shared with U2 — **U2 owns this file, do NOT edit it**; see note)
* `nodered/mypet-flow.json`                        (new nodes for the operator resolution action)
* `evidence/W07/function-tests.js`                 (regression tests for the new flow behaviour)
* `mosquitto/scripts/mqtt-test.sh`                 (production guard before destructive operations)
* `evidence/W07/test-mqtt-guard.sh`                (new: proves the guard refuses without touching production)
* `docs/RUNTIME_TZ_CONTRACT.md`                    (new: the explicit TZ contract)

Do not run docker. Do not run the suites.

> **File-ownership note:** `firmware/pet_feeder_esp32/README.md` is owned by
> unit U2. Do NOT edit it. Put your outbox documentation in
> `firmware/pet_feeder_esp32/src/mqtt_outbox.h` (the header comment) and in
> `docs/RUNTIME_TZ_CONTRACT.md` where relevant.

---

## Part 1 — outbox saturation policy (P3-1)

### Facts (verified)

`firmware/pet_feeder_esp32/src/mqtt_outbox.h` implements `MqttOutbox<Capacity,
TopicLen, PayloadLen>`:

* `enqueue(topic, payload, retain, qos)` returns `false` when the queue is full
  — the message is **DROPPED** (drop-newest, never partially written) and
  `dropped_` is incremented. The firmware then logs
  `OUTBOX full dropped topic=...` (`main.cpp`, `queueMessage`).
* Capacity is `OUTBOX_CAPACITY = 8` in `firmware/pet_feeder_esp32/src/main.cpp`.
* The queue preserves FIFO order; the existing host regression
  `evidence/W07/test-firmware.cpp` already asserts: accepts its capacity
  (T14), refuses more, counts the drop, preserves FIFO order, refuses an
  oversized payload.
* All publishes go through this queue and it is drained **only outside** a feed
  cycle (`main.cpp`: `poll()` is skipped while `state() != FEEDING`), so the
  timing guarantee (no QoS-1 wait between servo open and servo close) does not
  depend on this policy.
* **There is currently no priority rule**: a dropped `ack`/`completed` is
  indistinguishable from a dropped telemetry message at the receiver.

### Required change — DOCUMENT, do not redesign

The Review's minimum fix was: *"reserve slots per class (e.g. ACK priority,
telemetry droppable), **or** document explicitly that an ACK may be lost under
saturation and that the flow treats it as unknown."*

The task instruction says: *"Document or minimally improve outbox saturation so
terminal ACK loss is understood; keep timing guarantees and no network activity
during feeding. Do not redesign firmware unnecessarily. Add focused regressions
if behavior changes."*

**Choose the documentation route.** Do **NOT** change the queue's behaviour:
no priority eviction, no per-class slots, no changed drop order. Changing it
would require a firmware rebuild and a new firmware regression, and the
instruction explicitly says not to redesign unnecessarily.

So, in `mqtt_outbox.h`, extend the header comment to state, precisely and in
English (the file's comments are English):

* the queue is bounded (capacity is a template parameter; the firmware uses 8);
* the drop policy is **drop-newest**: when the queue is full the NEW message is
  discarded whole, never truncated or partially queued;
* the drop is counted (`dropped()`) and the firmware logs it
  (`OUTBOX full dropped topic=...`);
* **there is no priority between message classes**: a terminal
  (`ack`/`completed`/`rejected`) message can therefore be dropped exactly like
  a telemetry message;
* **what that means end to end**: a dropped terminal ACK means the device DID
  act but the flow never learns the outcome. The flow therefore treats it as an
  **UNKNOWN outcome** after its timeout (never as a failure and never as a
  success, and never as an automatic retry) — the operator resolves it
  explicitly (see Part 2);
* the timing guarantee is unaffected: the queue is a RAM copy only, it is
  drained outside the feed window, so no network activity happens between
  servo open and servo close.

Add a short comment near the `enqueue` implementation (or extend the existing
one) pointing at that policy, so a future reader of the drop branch sees it.

**Do not change any executable statement in `mqtt_outbox.h`.** The only
allowed diff is comments. Because the file is byte-copied into
`simulation/wokwi_v2/mqtt_outbox.h`, you must apply the SAME comment change
there too so the two stay identical — the existing test
`evidence/W07/test-firmware.sh` asserts the Wokwi slice carries the same
firmware source, and `simulation/wokwi_v2/mqtt_outbox.h` must match
`firmware/pet_feeder_esp32/src/mqtt_outbox.h` byte for byte.

Since behaviour does not change, **no new firmware regression is required** —
but say so explicitly in your report.

---

## Part 2 — operator resolution action for unknown outcomes (P3-2)

### Facts (verified)

`nodered/mypet-flow.json` currently has:

* `fn-build-cmd` — builds the feed command. It REFUSES to publish while
  * an earlier request is unresolved (`pending`/`accepted`), or
  * an earlier outcome is UNKNOWN (`status == "timeout"`), or
  * the device status is missing/stale/offline.
  The refusal reason goes to `text-blocked` and a `blocked` history row.
* `fn-sweep` — the timeout sweep. It marks a request `timeout` when
  `now > ts + ttlMs + GRACE_MS` (GRACE_MS = 15000). It then prunes records
  whose status is terminal and older than `RETAIN_MS = 1800000` (30 minutes).
  **Consequence today:** after 30 minutes the `timeout` record is pruned, the
  `unknownOutcome` list in `fn-build-cmd` becomes empty, and feeding resumes
  automatically — with no record that a meal was skipped. That is the
  "silent meal-skipping mode" the Review flagged.
* `fn-ack` — correlates ACKs. A late terminal ACK for a request already marked
  `timeout` is reconciled to `completed_after_timeout` / `rejected_after_timeout`
  and BOTH events stay in the history.
* History rows are produced by a `pushRow(kind, summary)` helper duplicated in
  `fn-event`, `fn-ack`, `fn-build-cmd`, `fn-sweep`, `fn-freshness`; the rows go
  to `tpl-history`.
* The dashboard nodes available in node-red-dashboard 3.6.6 include
  `ui_button`, `ui_text`, `ui_template`, `ui_select`, `ui_form`,
  `ui_text_input`, `ui_toast`, `ui_switch`. **`ui_confirm` does NOT exist** in
  3.6.6 — do not use it.

### Required behaviour

Add an **explicit operator resolution action** for UNKNOWN outcomes with all of
these properties:

1. **It must not resend a command.** Resolving an unknown outcome records what
   the operator observed; it never publishes a new feed command.
2. **It must not silently infer completion.** The record's status must not
   become `completed`. It becomes something like `resolved_unknown` — the
   operator asserted the outcome is *unknown*, and that is what is recorded.
3. **Request-specific handling.** The operator must name WHICH request they
   resolved. A single button that clears every unknown record is not
   acceptable.
4. **Confirmation that the outcome was physically/otherwise checked.** The
   operator must positively confirm. Since `ui_confirm` does not exist in
   3.6.6, use a `ui_select` (or a `ui_text_input`) where the operator must
   pick the requestId from a list of currently-unknown requestIds, plus an
   explicit "confirm" action (`ui_button` whose payload carries a confirmation
   marker). A `ui_select` whose options are computed from the flow's own state
   is the natural fit — node-red-dashboard's `ui_select` accepts dynamic
   options via `msg.options`.
5. **Audit / history entry.** Resolving must append a history row (kind
   e.g. `resolve`) that records the requestId, who/what and when, and it must
   be visible in `tpl-history`.
6. **Preserve unresolved records until reconciled/explicitly resolved.** The
   prune must NOT delete an unknown record just because it is 30 minutes old.
   Change `fn-sweep` so that records whose status is `timeout` (unknown) are
   **not** pruned by age; only records that reached a *terminal, known*
   outcome (`completed`, `rejected`, `completed_after_timeout`,
   `rejected_after_timeout`, `resolved_unknown`) are pruned after the retention
   window. An unknown record survives until it is reconciled by a late ACK or
   explicitly resolved by the operator.
7. **After an explicit resolution, feeding may resume** (the operator has
   taken responsibility) — but the resolution must be recorded, and the
   duplicate-feed protection must not be removed "just to clear a button": the
   *other* guards (unresolved request, device offline/stale) must still apply.
8. **Late-ACK reconciliation must still work** on a record the operator
   resolved: a late terminal ACK for a `resolved_unknown` record must still be
   recorded (as `completed_after_timeout`/`rejected_after_timeout` or an
   equivalent reconciled status) and must appear in the history — it must not
   be dropped. The existing `fn-ack` logic reconciles only from status
   `timeout`; extend it to also reconcile from `resolved_unknown`.
9. **Gate the action through dashboard authentication.** The button lives in
   the dashboard, which is served by Node-RED; the *dashboard itself* is only
   reachable through the authenticated front (unit U3). Document in the node's
   `info` field (or a comment in the function) that the resolution action is
   only reachable through the authenticated dashboard front, and that the
   editor path must stay private. Do not add any new MQTT publish to the
   resolution path.

### Implementation guidance

* Add new nodes to `nodered/mypet-flow.json` with unique ids that do not
  collide with the existing ones (`mytab`, `mygroup`, `brk-mypet27`,
  `in-telemetry`, `fn-telemetry`, `tpl-level`, `text-state`, `text-updated`,
  `chart-level`, `dbg-telemetry`, `in-event`, `fn-event`, `text-event`,
  `dbg-event`, `toast-alert`, `toast-recover`, `in-ack`, `fn-ack`, `text-ack`,
  `dbg-ack`, `in-status`, `text-status`, `dbg-status`, `btn-feed`,
  `btn-testsched`, `sched-morning`, `sched-evening`, `fn-build-cmd`, `out-cmd`,
  `dbg-cmd`, `sweep-tick`, `fn-sweep`, `text-timeout`, `tpl-history`,
  `tls-local`, `fresh-tick`, `fn-freshness`, `text-freshness`, `fn-status`,
  `fn-status-age`, `text-status-age`, `text-blocked`, and the tab
  `7f3a1b2c9d4e5f61`).
  Suggested ids: `sel-resolve`, `btn-resolve`, `fn-resolve`, `text-unknown`.
* All new nodes belong to the existing tab (`"z": "7f3a1b2c9d4e5f61"`) and to
  the existing dashboard group (`"group": "mygroup"`), so they appear on the
  MyPet dashboard tab.
* The `ui_select` needs its option list. Compute it in a small function node
  (e.g. `fn-resolve-options`) that reads the flow's `pending` map, finds every
  record whose status is `timeout` (or `resolved_unknown`), and emits
  `msg.options = [{value: rid, label: rid + ' ...'}, ...]`. Wire it to the
  select.
* The confirm button (`btn-resolve`) sends a payload that identifies the
  intent (e.g. `{"action":"resolve","requestId":"<rid>"}`); `fn-resolve`
  validates that the requestId exists in `pending` and is currently unknown,
  and refuses (with a visible reason) otherwise.
* `fn-resolve` must NOT wire to `out-cmd` — it only updates state and history.
* Keep the flow's code style: 2-space indent inside function bodies, `const`/`let`,
  the existing `pushRow` helper pattern, and the same Vietnamese/English
  mixed message style used in the existing `blocked` reasons.
* **Do not break the existing flow.** `evidence/W07/function-tests.js` runs the
  REAL function sources of this file in `node:vm`; it must still pass.
  `evidence/W07/test-staging.sh` deploys this file; it must still deploy.

### Regression tests to add in `evidence/W07/function-tests.js`

Add cases (in the same style as the existing ones; the file counts PASS/FAIL and
exits with the number of failures):

1. **`fn-sweep` does not prune an unknown record by age.** Set up a `pending`
   map with an old `timeout` record (older than `RETAIN_MS`) and one old
   `completed` record; run `fn-sweep`; assert the `timeout` record is STILL
   present in the store and the `completed` one is gone.
2. **`fn-build-cmd` refuses while an unknown outcome exists.** `pending` with
   one `timeout` record; run `fn-build-cmd`; assert it returns the refusal
   shape (output 0 is null / no message published, output 3 carries the
   refusal reason) — mirror how the existing tests assert the refusal.
3. **After an explicit resolution, `fn-build-cmd` may publish again.** `pending`
   with one `resolved_unknown` record + a fresh `lastStatus`; assert `fn-build-cmd`
   now produces a command (output 0 non-null) and that the new record is
   `pending`.
4. **The resolution does not resend and does not infer completion.** Run
   `fn-resolve` with a valid unknown requestId; assert the record's status
   becomes `resolved_unknown` (NOT `completed`), that the function's published
   output (if any) is NOT a feed command, and that a history row of kind
   `resolve` mentioning the requestId was appended.
5. **The resolution is request-specific.** Run `fn-resolve` with a requestId
   that is not unknown (or does not exist); assert it refuses and changes
   nothing.
6. **A late ACK still reconciles a resolved record.** Put a record in status
   `resolved_unknown`, run `fn-ack` with a terminal ACK for it; assert the
   record's status becomes the reconciled `..._after_timeout` form and that a
   history row mentioning it was produced.
7. **A late ACK still reconciles an unresolved unknown.** (Existing coverage may
   already assert this; keep it and make sure it still passes after the
   change.)

You will need to know the exact shape of the new function's outputs to write
these tests, so **write the flow change first, then the tests**.

---

## Part 3 — one explicit runtime TZ contract (P3-4)

### Facts (verified)

* The shipped flow's crontabs are `0 0 * * *` (morning) and `0 11 * * *`
  (evening), named `Lich 07:00 VN (00:00 UTC)` and `Lich 18:00 VN (11:00 UTC)`.
* Node-RED 5.0.8's `inject` node schedules crontabs with **`cronosjs`
  `scheduleTask`**, which interprets the crontab in the **process's local
  timezone**.
* The `nodered/node-red:latest` image has **no `TZ` set** and
  `/etc/localtime` resolving to **UTC** — verified: `docker run --rm
  nodered/node-red:latest date +%Z` prints `UTC`.
* The user's existing `iot-nodered` container therefore runs on UTC, so the
  shipped crontabs are correct **only because** the container is UTC.
* `Asia/Ho_Chi_Minh` is UTC+7 with no DST.
* The coursework container must not have its timezone changed as a side effect
  of this work.

### Required change — pick ONE contract and state it

**Adopt: the crontabs stay in UTC and the runtime MUST run in UTC.**
That is the contract that matches the shipped crontabs, needs no change to the
shared coursework container, and needs no DST reasoning.

Create `docs/RUNTIME_TZ_CONTRACT.md` (new file) that states, in English:

* **The contract, in one sentence:** "The Node-RED runtime's effective timezone
  MUST be UTC; the shipped crontabs `0 0 * * *` and `0 11 * * *` are therefore
  07:00 and 18:00 Asia/Ho_Chi_Minh."
* **Why UTC and not Asia/Ho_Chi_Minh local crontabs**: the shared coursework
  container is not ours to re-timezone; changing the container's TZ would
  change the coursework flow's behaviour. Pinning the *interpretation* (UTC
  crontabs + a documented runtime TZ requirement) keeps the change local.
* **How the mapping is computed** (not asserted by eye): the two UTC instants
  00:00Z and 11:00Z are 07:00 and 18:00 in Asia/Ho_Chi_Minh (UTC+7, no DST).
* **How to verify the effective runtime timezone** — give the exact commands:
  ```sh
  docker exec iot-nodered date +%Z          # must print UTC
  docker exec iot-nodered sh -c 'cat /etc/timezone 2>/dev/null; echo "TZ=${TZ:-<unset>}"'
  ```
  and what to do if it is not UTC (stop and fix the runtime's TZ before
  relying on the schedule — do NOT silently continue).
* **The alternative contract, for the record**, and exactly when it would be
  correct: if the runtime is deliberately run in Asia/Ho_Chi_Minh, the crontabs
  must become `0 7 * * *` and `0 18 * * *` (local time) — state that the two
  contracts are mutually exclusive and that switching requires editing the
  flow's crontabs AND the container's TZ together, and that changing one
  without the other silently shifts the feeding time by 7 hours.
* **What is NOT claimed**: real 07:00/18:00 firing has NOT been observed; the
  mapping is computed and the clock dispatch is proven separately by a
  one-minute cron in the staging suite.
* **No catch-up**: if the laptop is off at the scheduled instant, the feed is
  missed and is NOT run late (D-10).
* A short **migration checklist** for an operator who must change the runtime
  TZ (stop, back up, set TZ, re-verify, re-deploy) with the warning that the
  coursework container's flows must be re-checked.

Also add a one-line pointer to this document from the flow's tab `info` field
in `nodered/mypet-flow.json` (the long `info` string on the tab node) so the
runtime itself points at the contract. Do not otherwise change the tab info.

---

## Part 4 — production guard in `mqtt-test.sh` before ANY destructive operation (P3-3, F-14)

### Facts (verified)

`mosquitto/scripts/mqtt-test.sh` currently:

* takes `--root --host --port --container --project --network --volume
  --allow-destructive --evidence-dir --only`;
* defaults `CONTAINER=mypet-mqtt`, `PROJECT=mypet-mqtt`, `ROOT=mosquitto/private`;
* reads the container's label `mypet.disposable` and requires
  `DISPOSABLE == "true"` **only** when `--allow-destructive` is given;
* runs the destructive cases T13a (`docker restart`) and T13b (`docker kill -s
  KILL`) only when `--allow-destructive` AND the label is `true`.

So today, pointing the matrix at the **real** broker with `--allow-destructive`
would restart/SIGKILL the production broker — the residual risk the Review
flagged.

### Required change

Make the guard **belt-and-braces and checked BEFORE any destructive operation**:

1. **Refuse the real broker unless there is a deliberate explicit override.**
   Add a flag, e.g. `--i-know-this-restarts-the-broker`, that the operator
   must pass **in addition to** `--allow-destructive` to run T13a/T13b against
   a container that is NOT labelled disposable. Without it, a destructive case
   against a non-disposable container must **refuse** (exit non-zero with a
   clear message) — do not merely skip the case silently, because a silent
   skip reads like a pass.
2. **Verify ownership by labels/project/root, not only by container name.**
   The refusal must trigger on the *properties* of the target, not on a
   hard-coded name list. Determine that the target is "production-like" when
   ANY of these hold:
   * the container does **not** carry `mypet.disposable=true`;
   * the container's compose project label (`com.docker.compose.project`)
     differs from the `--project` value that was requested;
   * the `--root` resolves to the repository's real `mosquitto/private`
     (i.e. the default production private root) while the container is not
     disposable;
   * the container name equals the broker's production name (`mypet-mqtt`).
   Print **which** condition triggered the refusal.
3. **Default to the isolated scope.** When the operator passes no `--container`
   / `--project` / `--root`, the script must not silently point at the
   production broker. Change the defaults so the script **refuses to run
   destructive cases against the production target by default** and prints the
   exact command line to use for an isolated run. Keep the existing
   `--allow-destructive` semantics.
4. **Explain the risks.** Print a clear warning before any destructive case
   runs, naming: the container, that it will be **restarted** (T13a) or
   **SIGKILLed** (T13b), that a SIGKILL loses in-flight broker state and that
   the broker will not be able to send a Last Will, and that production topics
   will be written. Also print the warning at the top of the script's help
   text.
5. **Keep the existing behaviour otherwise.** All the existing cases, the
   argument parsing, the evidence copying and the exit-code convention
   (exit code = number of failed cases) must stay. Only add the guard, the
   warning and the new flag.

### New test `evidence/W07/test-mqtt-guard.sh`

Prove the guard **without touching production**:

* It must NOT start, stop, restart or kill the real `mypet-mqtt` container
  (which is not even running here) and must not touch any container it does not
  own.
* Use the shared harness `evidence/W07/lib/harness.sh` (`deadline_run`,
  `assert_eq`, `assert_contains`, `harness_summary`).
* Assert that:
  1. running `mqtt-test.sh --container mypet-mqtt --allow-destructive --only T13a`
     **refuses** (non-zero exit) with a message naming the override flag;
  2. the same command **with** the explicit override flag still refuses when
     the target is not disposable — i.e. the ownership check is real, not just
     the flag check. (Design the script so the override permits the operator to
     *acknowledge* the risk on a target they have verified is disposable; if
     the target is still not disposable the destructive case must still
     refuse. Make the two checks independent and assert both.)
  3. a **fake, disposable** container that carries `mypet.disposable=true` and
     the right compose project label is accepted by the guard (the guard's
     decision function is exercised) — test the decision logic, e.g. by
     sourcing/exercising the guard function with a fake target description, so
     no real broker is started;
  4. the script's help text mentions the destructive risk and the override
     flag.
* The test may create its own throwaway container image/label metadata, but it
  must not start a real broker and must not write to any real topic. If
  exercising the guard requires a container, create one that is clearly
  throwaway and remove only that one.
* Budget ≤ 120 s.

Design the guard so its decision is a **pure function** of the target's
properties (name, disposable label, compose project label, root path) — that
makes it testable without docker side effects, and is what the test should
exercise.

---

## Deliverable

Report, in one paragraph per part: what you changed, which files, which new
test names you added to `function-tests.js`, which assertions you added to
`test-mqtt-guard.sh`, and anything you could not implement and why.
