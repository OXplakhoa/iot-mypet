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
    expect(Wire.pulseWrites == 1 && Wire.lastOff == 102, "single transfer: closed pulse (no full-off, no open pulse)");
    expect(!servoOpen && controller.state() == mypet::DeviceState::IDLE, "gate closed, state IDLE");
    // run a full feed cycle; the closed angle is held afterwards
    clockMs = 1000;
    controller.setSensorSample(true, 60.0f);
    mqttClient.commandAtPoll = command("boot-feed");
    loop();
    expect(servoOpen && servoWrites.back().second == 90, "feed opens to 90 deg");
    clockMs += FEED_OPEN_MS; loop();
    expect(!servoOpen && servoWrites.back().second == 0 && Wire.lastOff == 102, "cycle ends holding closed angle");
    expect(Wire.pulseWrites >= 3, "no release (full-off) written after the cycle");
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
  } else if (s == "nack-open") {
    clockMs = 100; setup();
    clockMs = 1000;
    controller.setSensorSample(true, 60.0f);
    const size_t acksBefore = mqttClient.sent.size();
    Wire.nackNext = 1;                       // the open write is NACKed
    mqttClient.commandAtPoll = command("nack-open");
    loop();
    expect(!servoOpen, "gate did not open");
    expect(controller.state() == mypet::DeviceState::FAULT, "FAULT after failed open");
    // outbox drains in the same loop; inspect everything sent
    bool accepted = false, rejectedWhy = false, completed = false;
    for (size_t i = acksBefore; i < mqttClient.sent.size(); ++i) {
      const std::string& p = mqttClient.sent[i].second;
      if (mqttClient.sent[i].first == TOPIC_ACK) {
        if (p.find("accepted") != std::string::npos) accepted = true;
        if (p.find("rejected") != std::string::npos && p.find("servo_write_failed") != std::string::npos) rejectedWhy = true;
        if (p.find("completed") != std::string::npos) completed = true;
      }
      if (p.find("feed_completed") != std::string::npos) completed = true;
    }
    clockMs += 10; loop(); loop();           // flush outbox
    for (size_t i = acksBefore; i < mqttClient.sent.size(); ++i) {
      const std::string& p = mqttClient.sent[i].second;
      if (mqttClient.sent[i].first == TOPIC_ACK) {
        if (p.find("accepted") != std::string::npos) accepted = true;
        if (p.find("rejected") != std::string::npos && p.find("servo_write_failed") != std::string::npos) rejectedWhy = true;
        if (p.find("completed") != std::string::npos) completed = true;
      }
      if (p.find("feed_completed") != std::string::npos) completed = true;
    }
    expect(accepted, "accepted ACK still precedes the open attempt");
    expect(rejectedWhy, "rejected ACK with reason servo_write_failed");
    expect(!completed, "no completed ACK / feed_completed event");
    expect(controller.state() == mypet::DeviceState::FAULT, "still FAULT while gate state unknown");
    // the close is retried (gate unknown) and then the device recovers
    expect(servoWrites.back().second == 0 && Wire.lastOff == 102, "closed angle re-driven after the failed open");
    clockMs += SENSOR_INTERVAL_MS; loop();
    expect(controller.state() == mypet::DeviceState::IDLE, "back to IDLE once the close is ACKed");
  } else if (s == "nack-close") {
    clockMs = 100; setup();
    clockMs = 1000;
    controller.setSensorSample(true, 60.0f);
    mqttClient.commandAtPoll = command("nack-close");
    loop();
    expect(servoOpen && controller.state() == mypet::DeviceState::FEEDING, "cycle open");
    clockMs += FEED_OPEN_MS;
    Wire.nackNext = 3;                       // the close and the next two retries are NACKed
    const unsigned before = Wire.nacked;
    loop();
    expect(Wire.nacked > before && servoOpen, "close NACKed: gate still open");
    expect(controller.state() == mypet::DeviceState::FAULT, "FAULT while the gate state is unknown");
    bool completed = false;
    for (auto& e : mqttClient.sent)
      if (e.second.find("feed_completed") != std::string::npos || e.second.find("\"completed\"") != std::string::npos) completed = true;
    expect(!completed, "no completed ACK / feed_completed after a failed close");
    // retried on EVERY loop iteration (no 500 ms wait), FAULT meanwhile
    unsigned iters = 0;
    while (servoOpen && iters < 10) { clockMs += 1; loop(); ++iters; expect(servoOpen ? controller.state() == mypet::DeviceState::FAULT : true, "FAULT during retry"); }
    expect(!servoOpen && Wire.lastOff == 102, "gate closed (retry ACKed)");
    expect(iters <= 3, "retried each loop iteration, not on the 500 ms tick");
    clockMs += SENSOR_INTERVAL_MS; loop();
    expect(controller.state() == mypet::DeviceState::IDLE, "IDLE after the close ACK");
    bool rej = false;
    for (auto& e : mqttClient.sent) if (e.first == TOPIC_ACK && e.second.find("servo_write_failed") != std::string::npos) rej = true;
    expect(rej, "cycle ended rejected with servo_write_failed");
  } else if (s == "reset") {
    clockMs = 100; setup();
    const unsigned pw = Wire.pulseWrites;
    Wire.resetChip();
    clockMs = 1000; loop();                  // < 5 s since boot hold: nothing yet
    expect(Wire.pulseWrites == pw, "no re-hold before the 5 s interval");
    clockMs = 100 + HOLD_INTERVAL_MS + 10; loop();
    expect(Wire.prescale == 121 && (Wire.mode1 & 0x10) == 0 && Wire.mode2 == 0x04, "chip re-configured after reset");
    expect(Wire.lastOff == 102 && Wire.pulseWrites == pw + 1, "closed angle re-held in a single pulse write (no full-off)");
    expect(controller.state() == mypet::DeviceState::IDLE, "stays IDLE");
    // healthy chip: periodic re-hold is a plain pulse rewrite, no re-init
    const unsigned pw2 = Wire.pulseWrites; const unsigned b2 = Wire.begins;
    clockMs += HOLD_INTERVAL_MS + 10; loop();
    expect(Wire.pulseWrites == pw2 + 1 && Wire.lastOff == 102 && Wire.begins == b2, "healthy chip: periodic closed re-hold");
    // a failed periodic re-hold -> FAULT, recovered later
    Wire.nackNext = 100;
    clockMs += HOLD_INTERVAL_MS + 10; loop();
    clockMs += SENSOR_INTERVAL_MS; loop();
    expect(controller.state() == mypet::DeviceState::FAULT, "failed re-hold -> FAULT");
    Wire.nackNext = 0;
    clockMs += SENSOR_INTERVAL_MS; loop();
    expect(controller.state() == mypet::DeviceState::IDLE, "recovers when the bus works again");
  } else return 2;
  return failures ? 1 : 0;
}
