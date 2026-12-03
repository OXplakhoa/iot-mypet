// PCA9685 port cases: missing chip -> FAULT/no feed, boot drives closed angle only,
// pulse-count math for 0 and 90 degrees.
#include "firmware-arduino-stub.h"
#define time hostTime
#include "main.cpp"
#undef time

static int failures = 0, checks = 0;
static void expect(bool c, const char* l) {
  ++checks; std::printf("%s  %s\n", c ? "PASS" : "FAIL", l); if (!c) ++failures;
}
static std::string command(const char* id) {
  return "{\"requestId\":\"" + std::string(id) + "\",\"action\":\"feed\",\"issuedAt\":" +
         std::to_string(1800000000LL * 1000) + ",\"ttlMs\":30000}";
}

int main(int argc, char** argv) {
  std::string s = argc > 1 ? argv[1] : "";
  if (s == "math") {
    expect(mypet::pcaPulseCount(0) == 102, "0 deg = 102 counts (500 us)");
    expect(mypet::pcaPulseCount(90) == 307, "90 deg = 307 counts (1500 us)");
    expect(mypet::pcaPulseCount(180) == 512, "180 deg = 512 counts (2500 us)");
    expect(mypet::pcaPulseCount(-5) == 102 && mypet::pcaPulseCount(999) == 512, "angle clamped to 0..180");
  } else if (s == "boot") {
    clockMs = 100;
    setup();
    expect(Wire.begins == 1, "Wire.begin called once");
    expect(Wire.prescale == 121 && Wire.mode1 == 0x20 && Wire.mode2 == 0x04, "prescale 121, wake, totem-pole");
    expect(servoWrites.size() == 1 && servoWrites[0].second == 0, "boot drives exactly one pulse: closed angle 0");
    expect(Wire.pulseWrites == 2 && Wire.lastOff == 102, "full-off first, then closed pulse (no open pulse)");
    expect(!servoOpen && controller.state() == mypet::DeviceState::IDLE, "gate closed, state IDLE");
    // run a full feed cycle; the closed angle is held afterwards
    clockMs = 1000;
    controller.setSensorSample(true, 60.0f);
    mqttClient.commandAtPoll = command("boot-feed");
    loop();
    expect(servoOpen && servoWrites.back().second == 90, "feed opens to 90 deg");
    clockMs += FEED_OPEN_MS; loop();
    expect(!servoOpen && servoWrites.back().second == 0 && Wire.lastOff == 102, "cycle ends holding closed angle");
    expect(Wire.pulseWrites >= 4, "no release (full-off) written after the cycle");
  } else if (s == "missing") {
    Wire.present = false;
    clockMs = 100;
    setup();
    expect(controller.state() == mypet::DeviceState::FAULT, "PCA9685 not ACKing -> FAULT at boot");
    expect(servoWrites.empty() && Wire.pulseWrites == 0, "no servo pulse emitted");
    expect(!controller.sensorValid(), "reported as invalid in telemetry/status");
    clockMs = 1000;
    mqttClient.commandAtPoll = command("no-chip");
    loop();  // sensor tick runs; FAULT must persist even though the sonar is fine
    expect(controller.state() == mypet::DeviceState::FAULT, "still FAULT after sonar tick");
    expect(!servoOpen && servoWrites.empty(), "feed command does not move the gate");
    bool rejected = false;
    for (auto& e : mqttClient.sent) if (e.first == TOPIC_ACK && e.second.find("rejected") != std::string::npos) rejected = true;
    expect(rejected, "feed is rejected via ACK");
    // chip appears later -> recovers, drives closed once
    Wire.present = true;
    clockMs = 2000; loop();
    expect(controller.state() == mypet::DeviceState::IDLE && servoWrites.size() == 1 && servoWrites[0].second == 0,
           "recovery: closed angle driven, back to IDLE");
  } else return 2;
  return failures ? 1 : 0;
}
