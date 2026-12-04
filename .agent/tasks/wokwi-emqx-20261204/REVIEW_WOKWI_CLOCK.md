# Review — Wokwi SIM clock-lag patch (`simulation/wokwi_v3_emqx/sketch.ino` dispatchMqttCommand)

Date: 04/12/2026. Reviewer: Claude (Opus 5.5) Review run. Scope: the SIM-only patch in
`dispatchMqttCommand()` (sketch.ino:463-487), against r3 `work/fw-port-20261203-r3/pet_feeder_esp32/src/main.cpp`
and the earlier slice review `REVIEW_WOKWI_EMQX.md`. No files edited other than this one; no MQTT, docker or USB;
no real `secrets.h` opened.

## Verdict: PASS WITH FIXES

The patch does what it says for the observed failure (lagging Wokwi clock -> every command `expired`), it compiles
in both paths, and the real-board path is behaviour-equivalent. But it disables the command TTL far more widely than
its own comment and the README admit, and the documentation is not honest about the relaxation yet (P2). The
recommended hardening (P3) is optional for a demo whose servo is virtual.

## What was checked

1. **Diff vs r3 main.cpp.** Apart from the differences already reviewed in `REVIEW_WOKWI_EMQX.md` (DirectServo,
   Wokwi-GUEST Wi-Fi, client id, banner, CA comment), the only new change is sketch.ino:467-486: `now` is computed
   once, the `#if MYPET_SIM_DIRECT_SERVO` block may overwrite it, and `now` is passed to `handleCommand`. All headers
   (`feed_controller.h`, `cmd_parser.h`, `mqtt_outbox.h`, `net_retry.h`, `pca9685_servo.h`) are byte-identical to r3.
   r3 `main.cpp` has no working-tree changes. `MANIFEST.sha256` verifies against the current files.
2. **Builds** (scratch copy, espressif32 7.1.3 / ESP32Servo 3.2.1 / ArduinoMqttClient 0.1.8 / ArduinoJson 7.4.3,
   dummy `secrets.h` deleted afterwards):
   - SIM (`MYPET_SIM_DIRECT_SERVO=1`): RAM 50316 B (15.4 %), Flash 933653 B (71.2 %) — SUCCESS
     (+204 B vs an unpatched baseline built the same way: 933449 B).
   - PCA (`-DMYPET_SIM_DIRECT_SERVO=0`): RAM 50328 B, Flash 936829 B (71.5 %) — SUCCESS; identical to the unpatched
     baseline (936829 B; `size`: text 777973 / data 181180 / bss 24409 in both).
   - Only warnings: the pre-existing `inline variables … -std=gnu++17` in `feed_controller.h`.
3. **Real-board path equivalence.** Disassembly of `dispatchMqttCommand()` in the PCA build, patched vs baseline
   (block removed, `nowEpochMs()` inline): same 30 instructions, same calls; the only difference is that
   `nowEpochMs()` is called before, instead of after, the loads of `timeSynced`/`actionOk` (register allocation and
   scheduling). `nowEpochMs()` only reads `time()`, so behaviour is unchanged; the time read moves by a few
   instructions. Note that the real board runs r3 `main.cpp` / `firmware/`, not this sketch, so the real firmware is
   untouched in any case.
4. **Host test of the acceptance window** (scratch `host/t.cpp`, real `feed_controller.h`, a copy of the SIM block,
   ttl 30 s, W = wall clock, L = sim lag):

   | case | sim lag L | true age | result |
   |---|---|---|---|
   | fresh command | 96 s | 0 s | accepted (matches the live run) |
   | stale, 5 min late | 600 s | 300 s | **accepted** (r3: expired) |
   | stale, lag 0 | 0 s | 35 s | expired |
   | forged/skewed +1 h | 0 s | -3600 s | **accepted** (r3: expired) |
   | +2 h 1 s | 0 s | -7201 s | expired |
   | stale beyond lag | 600 s | 700 s | expired |

   Acceptance region, with sim now = W - L: r3 accepts true age a in [-5 s, ttl]; the patch accepts
   a in [L - 2 h, L + ttl]. The TTL only bites once a command is older than the lag.

## Findings

### P0 / P1
None. The real-board path is unaffected; retained-command guard, dedup, `no_time_sync`, malformed/range checks
and the <= 5 % block still run before/after exactly as in r3. Overflow: `issuedAt.i > now > 0` is guaranteed in the
branch (timeSynced implies now > 1.7e12), so `issuedAt.i - now` cannot overflow; the printed seconds fit `long`.

### P2-1 — TTL is effectively disabled for every command younger than the lag, and the lag grows without bound
sketch.ino:476-481 with feed_controller.h:157-158. When `issuedAt > now` the patch sets `now = issuedAt`, so
`age == 0` and the past-TTL test can never fire for that command. Because Wokwi runs at a fraction of real time and
the SNTP client only re-syncs at the core's default interval (the locally installed core has
`CONFIG_LWIP_SNTP_UPDATE_DELAY 10800000`, i.e. 3 h; Wokwi's 3.x core not verified), L grows roughly as
(1 - speed) x wall time: ~45 % of elapsed time at the observed 55 %, up to ~95 % at the README's 3-10 %. After
10 minutes of running, any command up to ~4.5-9 minutes late is accepted; the cap only stops this at L = 2 h.
A genuinely stale path exists: Node-RED's `feed cmd (no retain)` out node publishes QoS 1 (`nodered/mypet-flow.json`,
`ttlMs: 30000`), and the MQTT client queues QoS 1 publishes while Node-RED is disconnected, delivering them on
reconnect. r3 rejects such a late command as `expired`; the SIM accepts it, opens the (virtual) servo and ACKs
`completed` after Node-RED has already given up on the request — the dashboard/feed history can then record a feed
that the UI had shown as timed out. Impact is SIM-only and the servo is virtual, so P2, not P1.
Fix: document it (P2-3) and shrink L with the P3-1 hardening.

### P2-2 — The patch comment and the docs claim the guards are unchanged
- sketch.ino:472-474: "The past-TTL check, dedup, retained guard and the <= 5 % block are unchanged" — the code is
  unchanged but the past-TTL check is vacuous for every command the relaxation touches (P2-1). Reword, e.g. "commands
  younger than the current clock lag bypass the TTL; only commands older than the lag can expire".
- sketch.ino:12: "Protocol, timing and logic are unchanged" is no longer true for the SIM build.
- README.md:5-6 says the protocol is identical to r3 including "TTL"; the README nowhere mentions the relaxation,
  the 2 h future window, or the new Serial line `SIM clock behind wall clock by N s; command treated as issued now`
  (the feed demo at README.md:39-40 should list it among the expected Serial lines).
- README.md:67 says the simulation runs at "3-10 %" speed; the patch comment says 30-60 % and the live run measured
  ~55 %. Reconcile (it varies; say so).
- README.md:68 "Chưa thử với EMQX thật" is stale after the live run with the real EMQX (dated result should be
  recorded instead, as dated evidence, not a standing guarantee).
Fix: add a short Vietnamese section, e.g. "Đồng hồ mô phỏng chạy chậm: bản SIM coi lệnh có issuedAt đi trước đồng hồ
mô phỏng tối đa 2 giờ là lệnh mới; vì vậy TTL 30 s không còn chặn lệnh trễ trong bản mô phỏng. Board thật không có
nới lỏng này." Regenerate `MANIFEST.sha256` after editing.

### P3-1 — A tighter bounded fix exists (recommended, optional for the demo)
Keep the patch but keep L small and lower the cap:
1. SIM-only, in `setup()` before `configTime(...)` (sketch.ino:660): `sntp_set_sync_interval(15000);`
   (`#include "esp_sntp.h"`; 15 s is the minimum). In ESP-IDF this setter only stores a variable that lwIP SNTP
   reads via `SNTP_UPDATE_DELAY` (`lwipopts.h:1214` in the local SDK), and the periodic re-sync then runs inside the
   TCPIP thread, so no lwIP call is made from `loop()`. Do NOT call `configTime()`/`sntp_*` periodically from
   `loop()`: on Wokwi's arduino-esp32 3.x core raw SNTP calls without the TCPIP core lock can trip
   `Required to lock TCPIP core functionality`. Whether the setter itself is lock-checked on Wokwi's core could not be
   verified here (the local core is 2.0.17) — verify on wokwi.com before relying on it.
2. With re-sync every 15 s of simulated time, L stays at about 15 s x (1/speed - 1): ~12 s at 55 % speed, but
   ~135-485 s at 3-10 %. So resync alone does not remove the need for the relaxation; it shrinks the stale window
   from "up to 2 h" to "a few seconds to a few minutes". Then lower `SIM_MAX_CLOCK_LAG_MS` to e.g. 10 min so a
   forged/skewed `issuedAt` hours ahead is no longer accepted.
There is no wall-clock source inside the simulation other than SNTP and the command itself, so any fix that keeps
commands working at <100 % speed must trust `issuedAt` within some window; the point is to keep that window
proportional to the real lag instead of a fixed 2 h.

### P3-2 — Future-dated commands are accepted up to 2 h ahead even with no lag
sketch.ino:475-477. Independently of L, any integer `issuedAt` up to 2 h ahead of the sim clock is treated as "now"
(host test: +1 h with L = 0 accepted). Combined with the 20-entry RAM dedup ring, a captured command whose id has
been evicted can be replayed for up to L + ttl (or until its future `issuedAt` falls behind the clock), instead of
ttl + 5 s. Incremental risk is small (a publisher needs the same EMQX credentials, which already allow new commands;
retained deliveries are still never actuated; clean session + random client id means the broker queues nothing for
the sim while it is offline). Addressed by the lower cap in P3-1.

### P3-3 — Behaviour after very long runs
Once L exceeds 2 h (about 2.1 h of wall time at 5 % speed, ~4.4 h at 55 %) every command is `expired` again. The
README should say: if feeds start being rejected `expired` after a long session, Stop/Start the simulation (NTP
re-syncs at boot).

## Not changed / confirmed
- Retained guard (sketch.ino onMqttMessage), dedup ring, `no_time_sync` (F-26), malformed/F-22 checks, feed gate,
  open->close window: unchanged; the new Serial prints run before `handleCommand`, outside the servo open->close
  window (F-05/F-17 unaffected).
- Telemetry/status payloads carry no device timestamp, so the lag does not leak into dashboard data.
- Evidence boundary: the live wokwi.com result (lag 96 s, ACK accepted, servo open, ACK completed) is Control's
  reported observation; this review did not re-run Wokwi or touch EMQX.
