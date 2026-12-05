// Host-side regression for the MyPet feeder control core (21->22/10/2026 night).
//
// It compiles the SAME sources as the firmware:
//   src/feed_controller.h  (state machine, validation, dedup)
//   src/cmd_parser.h       (ArduinoJson parsing — portable)
//   src/mqtt_outbox.h      (the non-blocking publish queue)
// and drives them with stubs, so the timing/ordering guarantees are asserted
// deterministically without Wokwi. Motion timing on real hardware remains
// Not run (Wokwi) — this test proves the CONTROL logic, not the servo physics.
//
// Cases: F-04 (sensor fault during FEEDING), F-05 (no transport work inside the
// open->close window), F-17 (close deadline independent of the network),
// F-22 (strict integer validation), F-26 (no_time_sync does not consume the id),
// plus the dedup/rejection contract and the requestId bounds.

#include <cstdio>
#include <cstring>
#include <string>
#include <vector>

#include "cmd_parser.h"
#include "feed_controller.h"
#include "mqtt_outbox.h"

using Outbox = mypet::MqttOutbox<8, 48, 256>;

static int g_pass = 0;
static int g_fail = 0;

static void check(bool ok, const char* label, const std::string& detail = "") {
  if (ok) {
    g_pass++;
    std::printf("PASS  %s\n", label);
  } else {
    g_fail++;
    std::printf("FAIL  %s%s%s\n", label, detail.empty() ? "" : " -- ", detail.c_str());
  }
}

struct Delivered {
  uint32_t at;
  std::string topic;
  std::string payload;
};

struct Sim {
  mypet::FeedController controller;
  Outbox outbox;
  std::vector<Delivered> delivered;
  std::vector<std::pair<uint32_t, int>> servoWrites;
  std::vector<std::string> ackLog;      // enqueued ACKs, in order
  std::vector<std::string> eventLog;
  uint32_t now = 0;

  void hooks() {
    mypet::ControllerHooks h;
    h.servoWrite = [](int) { return true; };  // replaced in begin()
    h.emitEvent = nullptr;
    h.emitAck = nullptr;
    h.log = nullptr;
    controller.begin(h, 800);
  }
};

// ---- stubs -----------------------------------------------------------------
static Sim* g_sim = nullptr;

static bool simServoWrite(int deg) {
  g_sim->servoWrites.push_back({g_sim->now, deg});
  return true;
}

static void simEmitEvent(const char* event, const char* requestId) {
  char payload[256];
  if (requestId != nullptr && requestId[0] != '\0') {
    std::snprintf(payload, sizeof(payload), "{\"event\":\"%s\",\"requestId\":\"%s\"}", event, requestId);
  } else {
    std::snprintf(payload, sizeof(payload), "{\"event\":\"%s\"}", event);
  }
  g_sim->eventLog.push_back(event);
  g_sim->outbox.enqueue("iotmypet27/feeder01/event", payload, false, 1);
}

static void simEmitAck(const char* requestId, const char* status, const char* reason, bool duplicate) {
  char payload[256];
  std::snprintf(payload, sizeof(payload),
                "{\"requestId\":\"%s\",\"status\":\"%s\",\"reason\":\"%s\"%s}", requestId, status, reason,
                duplicate ? ",\"duplicate\":true" : "");
  g_sim->ackLog.push_back(std::string(status) + ":" + reason);
  g_sim->outbox.enqueue("iotmypet27/feeder01/ack", payload, false, 1);
}

static void simBegin(Sim& sim) {
  g_sim = &sim;
  mypet::ControllerHooks h;
  h.servoWrite = simServoWrite;
  h.emitEvent = simEmitEvent;
  h.emitAck = simEmitAck;
  h.log = nullptr;
  sim.controller.begin(h, 800);
}

// The firmware loop order (see main.cpp): tick -> sensor -> transport (only when
// not FEEDING). "flush" stands for poll()+publish; the firmware NEVER calls it
// while FEEDING.
static void simStep(Sim& sim, uint32_t nowMs, bool sensorValid, float levelPct) {
  sim.now = nowMs;
  sim.controller.tick(nowMs);
  sim.controller.setSensorSample(sensorValid, levelPct);
  if (sim.controller.state() != mypet::DeviceState::FEEDING) {
    Outbox::Item item;
    while (sim.outbox.peek(item)) {
      sim.delivered.push_back({sim.now, item.topic, item.payload});
      sim.outbox.pop();
    }
  }
}

static int64_t kNow = 1000000;  // epoch ms used by the command tests

static std::string runCommand(Sim& sim, const std::string& payload, bool timeSynced = true,
                              uint32_t nowMs = 1000) {
  sim.now = nowMs;
  const mypet::ParsedCommand parsed = mypet::parseCommand(payload.c_str());
  if (!parsed.jsonOk) return "malformed_json";
  const char* reason = sim.controller.handleCommand(
      parsed.requestId, parsed.actionOk ? "feed" : nullptr, parsed.issuedAt, parsed.ttlMs,
      timeSynced, kNow, nowMs);
  return reason == nullptr ? "" : std::string(reason);
}

int main() {
  // ---------------------------------------------------------------- F-04/F-05
  {
    Sim sim;
    simBegin(sim);
    sim.controller.setSensorSample(true, 60.0f);
    const std::string payload =
        "{\"requestId\":\"req-001\",\"action\":\"feed\",\"issuedAt\":1000000,\"ttlMs\":30000}";
    const std::string reason = runCommand(sim, payload, true, 1000);
    check(reason.empty(), "T01 valid command is accepted", reason);
    check(sim.servoWrites.size() == 1 && sim.servoWrites[0].second == 90,
          "T01 servo opened once at 90 deg");
    const uint32_t openedAt = sim.servoWrites.empty() ? 0 : sim.servoWrites[0].first;

    // Feed cycle: the servo must close exactly at the deadline.
    simStep(sim, 1000 + 799, true, 60.0f);
    check(sim.servoWrites.size() == 1, "T02 servo still open before the deadline");
    simStep(sim, 1000 + 800, true, 60.0f);
    check(sim.servoWrites.size() == 2 && sim.servoWrites[1].second == 0,
          "T02 servo closed at the deadline");
    check(sim.servoWrites.size() == 2 && sim.servoWrites[1].first - openedAt == 800,
          "T02 close delay is exactly FEED_OPEN_MS");

    // No transport delivery inside the open->close window (F-05).
    bool leaked = false;
    for (const auto& d : sim.delivered) {
      if (d.at >= openedAt && d.at < openedAt + 800) leaked = true;
    }
    check(!leaked, "T03 no MQTT delivery inside the servo open->close window");
    bool completedDelivered = false;
    for (const auto& d : sim.delivered) {
      if (d.payload.find("\"completed\"") != std::string::npos) completedDelivered = true;
    }
    check(completedDelivered, "T03 the completed ACK was delivered after the close");
  }

  // ---------------------------------------------------------------- F-04
  {
    Sim sim;
    simBegin(sim);
    sim.controller.setSensorSample(true, 60.0f);
    runCommand(sim, "{\"requestId\":\"req-002\",\"action\":\"feed\",\"issuedAt\":1000000,\"ttlMs\":30000}",
               true, 1000);
    // Sensor fails WHILE the cycle is running.
    simStep(sim, 1200, false, 0.0f);
    check(sim.controller.state() == mypet::DeviceState::FEEDING,
          "T04 a sensor fault does not cancel a running cycle");
    simStep(sim, 1800, false, 0.0f);
    check(sim.servoWrites.size() == 2 && sim.servoWrites[1].second == 0,
          "T04 the servo is still closed after a sensor fault");
    check(sim.controller.state() == mypet::DeviceState::FAULT,
          "T04 the device ends in FAULT after the cycle");
    bool completedDelivered = false;
    for (const auto& d : sim.delivered) {
      if (d.payload.find("\"completed\"") != std::string::npos) completedDelivered = true;
    }
    check(completedDelivered, "T04 the completed ACK is still delivered");
  }

  // ---------------------------------------------------------------- F-17
  {
    // The close deadline must not depend on any network activity: the loop only
    // ticks the controller, and the transport is skipped while FEEDING.
    Sim sim;
    simBegin(sim);
    sim.controller.setSensorSample(true, 60.0f);
    runCommand(sim, "{\"requestId\":\"req-003\",\"action\":\"feed\",\"issuedAt\":1000000,\"ttlMs\":30000}",
               true, 5000);
    uint32_t closeAt = 0;
    for (uint32_t t = 5000; t < 5000 + 5000; t += 10) {
      simStep(sim, t, true, 60.0f);
      if (sim.servoWrites.size() == 2) { closeAt = t; break; }
    }
    check(closeAt == 5800, "T05 the close happens on the first tick at/after the deadline",
          "closeAt=" + std::to_string(closeAt));
  }

  // ---------------------------------------------------------------- F-22
  {
    struct Case { const char* payload; const char* expect; };
    const Case cases[] = {
        {"{\"requestId\":\"r1\",\"action\":\"feed\",\"issuedAt\":1000000,\"ttlMs\":30000}", ""},
        {"{\"requestId\":\"r2\",\"action\":\"feed\",\"issuedAt\":1000000,\"ttlMs\":2.5}", "malformed"},
        {"{\"requestId\":\"r3\",\"action\":\"feed\",\"issuedAt\":1000000,\"ttlMs\":\"30000\"}", "malformed"},
        {"{\"requestId\":\"r4\",\"action\":\"feed\",\"issuedAt\":\"1000000\",\"ttlMs\":30000}", "malformed"},
        {"{\"requestId\":\"r5\",\"action\":\"feed\",\"issuedAt\":1000000,\"ttlMs\":0}", "malformed"},
        {"{\"requestId\":\"r6\",\"action\":\"feed\",\"issuedAt\":1000000,\"ttlMs\":-1}", "malformed"},
        {"{\"requestId\":\"r7\",\"action\":\"feed\",\"issuedAt\":1000000,\"ttlMs\":120001}", "malformed"},
        {"{\"requestId\":\"r8\",\"action\":\"feed\",\"issuedAt\":1000000,\"ttlMs\":120000}", ""},
        {"{\"requestId\":\"r9\",\"action\":\"feed\",\"ttlMs\":30000}", "malformed"},
        {"{\"requestId\":\"r10\",\"action\":\"feed\",\"issuedAt\":0,\"ttlMs\":30000}", "malformed"},
        {"{\"requestId\":\"r11\",\"action\":\"feed\",\"issuedAt\":-5,\"ttlMs\":30000}", "malformed"},
        {"{\"requestId\":\"r12\",\"action\":\"feed\",\"issuedAt\":1000000,\"ttlMs\":30000.0}", "malformed"},
        {"{\"requestId\":\"r13\",\"action\":\"feed\",\"issuedAt\":1000000.5,\"ttlMs\":30000}", "malformed"},
        {"{\"requestId\":\"r14\",\"action\":\"stop\",\"issuedAt\":1000000,\"ttlMs\":30000}", "malformed"},
        {"{\"requestId\":\"r15\",\"action\":\"feed\",\"issuedAt\":1000000,\"ttlMs\":30000,\"extra\":true}", ""},
        {"not json at all", "malformed_json"},
    };
    bool allOk = true;
    std::string detail;
    int index = 0;
    for (const auto& c : cases) {
      Sim sim;
      simBegin(sim);
      sim.controller.setSensorSample(true, 60.0f);
      const std::string got = runCommand(sim, c.payload, true, 1000 + index);
      if (got != c.expect) {
        allOk = false;
        detail += "case " + std::to_string(index) + " expected='" + c.expect + "' got='" + got + "' ";
      }
      index++;
    }
    check(allOk, "T06 strict numeric/field validation matrix (F-22)", detail);
  }

  // ---------------------------------------------------------------- expiry
  {
    Sim sim;
    simBegin(sim);
    sim.controller.setSensorSample(true, 60.0f);
    // age = 60 s > ttl = 30 s
    const std::string reason =
        runCommand(sim, "{\"requestId\":\"exp-1\",\"action\":\"feed\",\"issuedAt\":940000,\"ttlMs\":30000}");
    check(reason == "expired", "T07 an expired command is rejected as expired", reason);
    // too far in the future (beyond the clock-skew tolerance)
    const std::string reason2 =
        runCommand(sim, "{\"requestId\":\"fut-1\",\"action\":\"feed\",\"issuedAt\":1009000,\"ttlMs\":30000}");
    check(reason2 == "expired", "T07 a command from the future is rejected as expired", reason2);
  }

  // ---------------------------------------------------------------- F-26
  {
    Sim sim;
    simBegin(sim);
    sim.controller.setSensorSample(true, 60.0f);
    const std::string reason =
        runCommand(sim, "{\"requestId\":\"nts-1\",\"action\":\"feed\",\"issuedAt\":1000000,\"ttlMs\":30000}",
                   false, 1000);
    check(reason == "no_time_sync", "T08 without a clock the command is rejected", reason);
    check(!sim.controller.isDuplicate("nts-1"),
          "T08 a no_time_sync rejection does NOT consume the requestId (F-26)");
    // After the clock is synced the same id may be used.
    const std::string reason2 =
        runCommand(sim, "{\"requestId\":\"nts-1\",\"action\":\"feed\",\"issuedAt\":1000000,\"ttlMs\":30000}",
                   true, 1100);
    check(reason2.empty(), "T08 the same requestId works once the clock is synced", reason2);
  }

  // ---------------------------------------------------------------- dedup
  {
    Sim sim;
    simBegin(sim);
    sim.controller.setSensorSample(true, 60.0f);
    runCommand(sim, "{\"requestId\":\"dup-1\",\"action\":\"feed\",\"issuedAt\":1000000,\"ttlMs\":30000}",
               true, 1000);
    simStep(sim, 1900, true, 60.0f);  // finish the cycle
    const std::string reason =
        runCommand(sim, "{\"requestId\":\"dup-1\",\"action\":\"feed\",\"issuedAt\":1000000,\"ttlMs\":30000}",
                   true, 2000);
    check(reason == "duplicate", "T09 a replayed requestId is rejected as duplicate", reason);
    check(sim.servoWrites.size() == 2, "T09 the replay did not actuate the servo again");
    simStep(sim, 2100, true, 60.0f);  // flush the queued ACK
    bool duplicateFlag = false;
    for (const auto& d : sim.delivered) {
      if (d.payload.find("\"duplicate\":true") != std::string::npos) duplicateFlag = true;
    }
    check(duplicateFlag, "T09 the duplicate ACK carries the duplicate flag");
  }

  // ---------------------------------------------------------------- reboot
  {
    Sim sim;
    simBegin(sim);
    sim.controller.setSensorSample(true, 60.0f);
    runCommand(sim, "{\"requestId\":\"boot-1\",\"action\":\"feed\",\"issuedAt\":1000000,\"ttlMs\":30000}",
               true, 1000);
    check(sim.controller.isDuplicate("boot-1"), "T10 the requestId is remembered");
    // Reboot: the dedup ring lives in RAM only.
    Sim rebooted;
    simBegin(rebooted);
    check(!rebooted.controller.isDuplicate("boot-1"),
          "T10 after a reboot the dedup ring is empty (documented RAM-only limit)");
  }

  // ---------------------------------------------------------------- requestId bounds
  {
    const std::string longId(47, 'a');
    const std::string tooLong(48, 'a');
    mypet::FeedController c;
    mypet::ControllerHooks h;
    c.begin(h, 800);
    check(mypet::FeedController::isValidRequestId("abc-123_x.y:z"), "T11 a normal requestId is valid");
    check(!mypet::FeedController::isValidRequestId(""), "T11 an empty requestId is invalid");
    check(!mypet::FeedController::isValidRequestId(tooLong.c_str()), "T11 a 48-char requestId is invalid");
    check(mypet::FeedController::isValidRequestId(longId.c_str()), "T11 a 47-char requestId is valid");
    check(!mypet::FeedController::isValidRequestId("a\"b"), "T11 a quote in the requestId is invalid");
    check(!mypet::FeedController::isValidRequestId("a b"), "T11 a space in the requestId is invalid");
    check(!mypet::FeedController::isValidRequestId("a\nb"), "T11 a control char in the requestId is invalid");

    Sim sim;
    simBegin(sim);
    sim.controller.setSensorSample(true, 60.0f);
    const std::string reason =
        runCommand(sim, "{\"requestId\":\"a\\\"b\",\"action\":\"feed\",\"issuedAt\":1000000,\"ttlMs\":30000}");
    check(reason == "malformed", "T11 a requestId that would break the JSON is rejected", reason);
  }

  // ---------------------------------------------------------------- gates
  {
    Sim sim;
    simBegin(sim);
    sim.controller.setSensorSample(true, 4.0f);  // <= 5 %
    const std::string reason =
        runCommand(sim, "{\"requestId\":\"low-1\",\"action\":\"feed\",\"issuedAt\":1000000,\"ttlMs\":30000}");
    check(reason == "food_level_at_or_below_5_percent", "T12 the low-food gate blocks the feed", reason);

    Sim sim2;
    simBegin(sim2);
    sim2.controller.setSensorSample(false, 0.0f);
    const std::string reason2 =
        runCommand(sim2, "{\"requestId\":\"sens-1\",\"action\":\"feed\",\"issuedAt\":1000000,\"ttlMs\":30000}");
    // Week-2 gate order is preserved: the state is already FAULT (the sensor
    // fault moved it there), so the busy branch reports first. The important
    // part is that no feed is actuated.
    check(reason2 == "device_not_idle", "T12 an invalid sensor blocks the feed (Week-2 gate order)",
          reason2);
    check(sim2.servoWrites.empty(), "T12 the servo did not move with an invalid sensor");

    Sim sim3;
    simBegin(sim3);
    sim3.controller.setSensorSample(true, 60.0f);
    runCommand(sim3, "{\"requestId\":\"busy-1\",\"action\":\"feed\",\"issuedAt\":1000000,\"ttlMs\":30000}",
               true, 1000);
    const std::string reason3 =
        runCommand(sim3, "{\"requestId\":\"busy-2\",\"action\":\"feed\",\"issuedAt\":1000000,\"ttlMs\":30000}",
                   true, 1100);
    check(reason3 == "device_not_idle", "T12 the busy gate blocks a second feed", reason3);
  }

  // ---------------------------------------------------------------- local feed
  {
    Sim sim;
    simBegin(sim);
    sim.controller.setSensorSample(true, 60.0f);
    const bool started = sim.controller.requestFeedLocal("local-1", 700);
    check(started, "T13 the local button feed works without a synced clock");
    check(sim.servoWrites.size() == 1 && sim.servoWrites[0].second == 90, "T13 the servo opened");
  }

  // ---------------------------------------------------------------- outbox
  {
    Outbox box;
    bool allOk = true;
    for (int i = 0; i < 8; i++) {
      char payload[32];
      std::snprintf(payload, sizeof(payload), "{\"i\":%d}", i);
      if (!box.enqueue("iotmypet27/feeder01/ack", payload, false, 1)) allOk = false;
    }
    check(allOk && box.count() == 8, "T14 the outbox accepts its capacity");
    check(!box.enqueue("iotmypet27/feeder01/ack", "{\"i\":8}", false, 1), "T14 the outbox refuses more");
    check(box.count() == 8, "T14 a refused message does not corrupt the queue");
    check(box.dropped() == 1, "T14 the drop is counted");
    Outbox::Item item;
    bool ordered = true;
    int expected = 0;
    while (box.peek(item)) {
      if (std::string(item.payload).find(std::to_string(expected)) == std::string::npos) ordered = false;
      expected++;
      box.pop();
    }
    check(ordered && expected == 8, "T14 the outbox preserves the FIFO order");
    Outbox tiny;
    char big[300];
    std::snprintf(big, sizeof(big), "%299s", "x");
    check(!tiny.enqueue("t", big, false, 1), "T14 an oversized payload is refused");
  }

  std::printf("\n---- firmware host regression: %d passed, %d failed\n", g_pass, g_fail);
  return g_fail == 0 ? 0 : 1;
}
