# Runtime timezone contract (MyPet feeder01)

Status: decided. Scope: the Node-RED runtime that hosts `nodered/mypet-flow.json`
and the two feed crontabs.

## 1. The contract (one sentence)

**The Node-RED runtime's effective timezone MUST be UTC; the shipped crontabs
`0 0 * * *` and `0 11 * * *` are therefore 07:00 and 18:00 Asia/Ho_Chi_Minh.**

In other words: the crontabs are expressed in UTC and the runtime is required to
*interpret* them in UTC. The local wall-clock time the operator cares about
(Asia/Ho_Chi_Minh, UTC+7, no DST) is only ever a *derived* value.

## 2. Why UTC crontabs and not Asia/Ho_Chi_Minh local crontabs

* The shared coursework container (`iot-nodered`) is **not ours to re-timezone**.
  Changing its `TZ` would change the behaviour of the coursework flow that lives
  in the same runtime — a side effect this slice must not have.
* Pinning the *interpretation* (UTC crontabs + a documented runtime TZ
  requirement) keeps the change local to our own flow file and to this document.
* It needs no DST reasoning: `Asia/Ho_Chi_Minh` is a fixed UTC+7 with no
  daylight-saving rule, so UTC ↔ local time is a constant +7 h shift.

Facts this contract rests on (verified against the shipped images):

| Fact | Value |
|---|---|
| Node-RED | 5.0.8 — the `inject` node schedules crontabs with `cronosjs` `scheduleTask`, which interprets the crontab in the **process's local timezone** |
| `nodered/node-red:latest` image | no `TZ` set; `/etc/localtime` resolves to **UTC** (`docker run --rm nodered/node-red:latest date +%Z` prints `UTC`) |
| The running container | therefore runs on UTC, so the shipped UTC crontabs are correct **only because** the container is UTC |
| `Asia/Ho_Chi_Minh` | UTC+7, no DST |

The crontab is the *only* place the feeding time is decided, so the runtime
timezone is part of the contract, not an environment detail.

## 3. How the mapping is computed (not asserted by eye)

The mapping is arithmetic on UTC instants, not a reading of a clock:

```
Asia/Ho_Chi_Minh = UTC + 7 h  (fixed offset, no DST)

morning : 00:00Z + 7 h = 07:00 local  -> crontab "0 0 * * *"   (00:00 UTC)
evening : 11:00Z + 7 h = 18:00 local  -> crontab "0 11 * * *"  (11:00 UTC)
```

Both crontabs are interpreted in UTC (§2), so:

* `0 0 * * *` fires at the UTC instant 00:00Z every day, which is 07:00 in
  Asia/Ho_Chi_Minh.
* `0 11 * * *` fires at the UTC instant 11:00Z every day, which is 18:00 in
  Asia/Ho_Chi_Minh.

The reverse direction (what a local crontab would have to be) is the same shift
by 7 h: 07:00 local = 00:00Z, 18:00 local = 11:00Z.

## 4. How to verify the effective runtime timezone

Run these on the machine that hosts the runtime, before relying on the schedule:

```sh
docker exec iot-nodered date +%Z          # must print UTC
docker exec iot-nodered sh -c 'cat /etc/timezone 2>/dev/null; echo "TZ=${TZ:-<unset>}"'
```

Expected: `UTC` from the first command, and either `Etc/UTC` from
`/etc/timezone` or `TZ=<unset>` (an unset `TZ` with `/etc/localtime` = UTC is
still UTC).

**If the runtime is not UTC, stop.** Fix the runtime's timezone first (see the
migration checklist in §7) and re-verify. Do **not** silently continue: with a
non-UTC runtime the same crontabs fire at the wrong local time (7 h off), and
the operator would believe a meal was served when it was not.

The same check must be repeated after every container recreate or image
upgrade, because the effective timezone comes from the image/runtime
configuration, not from the flow export.

## 5. The alternative contract (for the record)

If the runtime were **deliberately** run in `Asia/Ho_Chi_Minh`, the crontabs
would have to become the **local** ones:

```
morning : "0 7  * * *"   (07:00 Asia/Ho_Chi_Minh)
evening : "0 18 * * *"   (18:00 Asia/Ho_Chi_Minh)
```

That alternative is correct **only** when the runtime's effective timezone is
`Asia/Ho_Chi_Minh` (i.e. the process's local time really is Vietnam time).

The two contracts are **mutually exclusive**:

* UTC crontabs + a UTC runtime → 07:00 / 18:00 local. **(current contract)**
* Local crontabs + an Asia/Ho_Chi_Minh runtime → 07:00 / 18:00 local.

Switching requires editing the flow's crontabs **and** the container's
timezone **together**. Changing only one of the two silently shifts the feeding
time by 7 hours (a "meal" at 07:00 would become 14:00, or vice versa) and
nothing in the flow would report an error. The shipped flow's crontab names
(`Lich 07:00 VN (00:00 UTC)`, `Lich 18:00 VN (11:00 UTC)`) make the current
interpretation explicit, so a mismatch is visible in the node names.

## 6. What is NOT claimed

* Real 07:00/18:00 firing has **NOT** been observed. The mapping in §3 is
  *computed*; it is not evidence of a fired schedule.
* The clock dispatch itself is proven separately, by a one-minute cron in the
  staging suite — that proves "the runtime fires crontabs", not "the 07:00
  meal happened".
* No claim is made about a broker/device/hardware meal at 07:00 or 18:00.

## 7. No catch-up

If the laptop (and therefore the Node-RED runtime and the broker) is off at the
scheduled instant, the feed is **missed** and is **not** run late. This is
decision **D-10** in `SOURCE_OF_TRUTH.md`: the schedule lives only in Node-RED,
there is no local schedule on the ESP32, and there is no catch-up injector.
When the runtime comes back, the next firing is the next day.

## 8. Migration checklist (operator changing the runtime timezone)

Only needed if the runtime must move away from UTC. Every step is a stop →
change → verify → redeploy cycle; do not skip the verification.

1. **Stop** — do not change the timezone of a running runtime and expect the
   already-scheduled crontabs to be re-evaluated. Stop the feeding window:
   either stop the container or pause/disable the two `inject` nodes
   (`sched-morning`, `sched-evening`) first.
2. **Back up** — copy the current flow export and the container/runtime
   configuration before touching anything:
   `cp nodered/mypet-flow.json nodered/mypet-flow.json.bak-$(date +%Y%m%d)` and
   keep a copy of the container's compose file / run command.
3. **Set the timezone** — in the container/compose configuration, e.g.
   `environment: - TZ=Asia/Ho_Chi_Minh` (and keep `/etc/localtime` consistent).
   Do not change the coursework container's timezone as a side effect of this
   work; if the coursework flow shares the runtime, its schedule is affected
   too and **must be re-checked** before the change is accepted.
4. **Re-verify** — run the commands of §4 and confirm the effective timezone is
   the intended one.
5. **Re-deploy the crontabs to match** — edit the two `inject` nodes in
   `nodered/mypet-flow.json` to the crontabs of the chosen contract (§1 or §5)
   and re-import the flow. Editing only one of the two sides shifts the feeding
   time by 7 h.
6. **Re-check the coursework flow** — the coursework flow(s) in the same runtime
   must be re-verified against the new timezone, and their crontabs adjusted if
   they assumed UTC.
7. **Record the change** — update this document (and the tab `info` of the
   flow), so the contract always matches the deployed runtime.
