#include "firmware-arduino-stub.h"
#define time hostTime
#include "main.cpp"
#undef time

#include <cstdlib>

static int failures = 0;
static int checks = 0;

static void expect(bool condition, const char* label) {
  ++checks;
  std::printf("%s  %s\n", condition ? "PASS" : "FAIL", label);
  if (!condition) ++failures;
}

static std::string command(const char* id, time_t issued = 1800000000) {
  return "{\"requestId\":\"" + std::string(id) +
         "\",\"action\":\"feed\",\"issuedAt\":" + std::to_string(issued * 1000) + ",\"ttlMs\":30000}";
}

static std::vector<std::string> ackStatuses(const char* id) {
  std::vector<std::string> statuses;
  for (const auto& entry : mqttClient.sent) {
    if (entry.first != TOPIC_ACK) continue;
    JsonDocument ack;
    if (deserializeJson(ack, entry.second.c_str())) continue;
    const char* request = ack["requestId"];
    if (request && std::string(request) == id) statuses.push_back(ack["status"].as<const char*>());
  }
  return statuses;
}

static void expectTimedClose(unsigned long openAt) {
  if (clockMs < openAt + FEED_OPEN_MS - 1) clockMs = openAt + FEED_OPEN_MS - 1;
  loop();
  expect(servoOpen, "gate remains open until the deadline");
  if (clockMs < openAt + FEED_OPEN_MS) clockMs = openAt + FEED_OPEN_MS;
  loop();
  expect(!servoOpen && servoWrites.back() == std::make_pair(openAt + FEED_OPEN_MS, 0),
         "gate closes on the deadline tick");
  expect(networkWhileOpen == 0, "network was idle throughout the open window");
}

int main(int argc, char** argv) {
  if (argc != 2) return 2;
  std::string scenario = argv[1];
  setup();
  clockMs = 1000;
  controller.setSensorSample(true, 60.0f);
  outbox.enqueue(TOPIC_EVENT, "queued before inbound command", false, 1);
  const char* id = "loop-fixture";
  if (scenario == "poll") {
    mqttClient.commandAtPoll = command(id);
    mqttClient.pubAckDelayMs = 3000;
    loop();
    expect(servoOpen && clockMs == 1000, "poll command opens with no PUBACK wait");
    expect(mqttClient.sent.empty(), "pending drain stays queued when poll starts feeding");
    expectTimedClose(1000);
  } else if (scenario == "puback") {
    mqttClient.commandAtPublish = command(id);
    mqttClient.pubAckDelayMs = 3000;
    loop();
    expect(servoOpen && servoWrites.back().first == 4000,
           "a command received inside PUBACK wait opens only when the wait returns");
    expect(mqttClient.sent.size() == 1, "remaining outbox waits after the command opens the gate");
    expectTimedClose(4000);
  } else if (scenario == "absent") {
    mqttClient.commandAtPoll = command(id);
    loop();
    expect(servoOpen && mqttClient.sent.empty(), "outbox is pending at start of feed");
    WiFi.online = mqttClient.online = false;
    expectTimedClose(1000);
    expect(mqttClient.sent.empty() && outbox.count() >= 2, "ACKs stay queued while broker is absent");
    WiFi.online = true;
    clockMs = 1900;
    loop();
  } else if (scenario == "subscribe") {
    mqttClient.online = false;
    mqttClient.commandAtSubscribe = command(id);
    loop();
    expect(servoOpen && mqttClient.sent.empty(), "subscribe callback defers command and pending drain");
    expectTimedClose(1000);
  } else if (scenario == "burst") {
    mqttClient.commandAtPoll = command(id);
    mqttClient.moreCommandsAtPoll = {command(id), command("second-command")};
    loop();
    expect(servoOpen && mqttClient.sent.empty(), "command burst leaves one cycle open and no publish");
    expectTimedClose(1000);
    expect(servoWrites.size() == 3, "duplicate and concurrent command do not open another cycle");
    expect(ackStatuses("second-command") == std::vector<std::string>{"rejected"},
           "concurrent distinct command receives one rejection");
  } else if (scenario == "rejected") {
    mqttClient.commandAtPoll = command(id, epochSec - 31);
    loop();
    expect(!servoOpen, "expired command leaves the gate closed");
    expect(ackStatuses(id) == std::vector<std::string>{"rejected"}, "expired command sends only its rejected ACK");
    return failures ? 1 : 0;
  } else {
    return 2;
  }
  expect(ackStatuses(id) == std::vector<std::string>{"accepted", "completed"},
         "accepted and completed ACKs are sent after close in FIFO order");
  return failures ? 1 : 0;
}
