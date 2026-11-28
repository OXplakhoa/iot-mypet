#include "../../../firmware/pet_feeder_esp32/src/net_retry.h"

#include <cstdint>
#include <cstdio>

namespace {

constexpr uint32_t kRetryMs = 5000;
int checks = 0;
int failures = 0;

void expect(bool condition, const char* label) {
  ++checks;
  if (!condition) {
    ++failures;
    std::fprintf(stderr, "FAIL: %s\n", label);
  }
}

// Mirrors the two independent gates used by main.cpp/sketch.ino. The WiFi
// status argument is 0 for WL_IDLE_STATUS/WL_DISCONNECTED and 1 for connected.
struct Sim {
  mypet::RetryGate wifi;
  mypet::RetryGate mqtt;
  int wifiBegins = 0;
  int mqttConnects = 0;
  bool mqttConnected = false;

  void ensureWifi(uint32_t nowMs, int status) {
    if (status == 1) {
      wifi.reset();
      return;
    }
    if (!wifi.shouldAttempt(nowMs, kRetryMs)) return;
    ++wifiBegins;
  }

  void ensureMqtt(uint32_t nowMs, bool wifiLink) {
    if (mqttConnected) {
      mqtt.reset();
      return;
    }
    if (!wifiLink) {
      mqtt.reset();
      return;
    }
    if (!mqtt.shouldAttempt(nowMs, kRetryMs)) return;
    ++mqttConnects;
  }
};

}  // namespace

int main() {
  // 0. The pre-fix logic is modeled only to prove this test distinguishes it:
  // the old WL_IDLE bypass called begin almost every loop.
  struct LegacyGate {
    uint32_t last = 0;
    bool should(uint32_t nowMs, bool idle) {
      if ((nowMs - last) < kRetryMs && !idle) return false;
      last = nowMs;
      return true;
    }
  } legacy;
  int legacyBegins = 0;
  for (uint32_t t = 0; t <= 60000; ++t) if (legacy.should(t, true)) ++legacyBegins;
  expect(legacyBegins > 1000, "legacy WL_IDLE bypass would begin on nearly every loop");

  // 1. A 60 s WL_IDLE_STATUS storm must not call WiFi.begin() every loop.
  Sim idle;
  for (uint32_t t = 0; t <= 60000; ++t) idle.ensureWifi(t, 0);
  expect(idle.wifiBegins == 13, "60 s WL_IDLE retries are exactly 13 (0,5,...,60 s)");
  expect(idle.wifiBegins < 100, "60 s WL_IDLE retries stay bounded well below per-loop");

  // 2. The first attempt is immediate; the next is exactly one interval later.
  Sim first;
  first.ensureWifi(0, 0);
  expect(first.wifiBegins == 1, "first non-connected attempt is immediate");
  for (uint32_t t = 1; t < 5000; ++t) first.ensureWifi(t, 0);
  expect(first.wifiBegins == 1, "no begin during the 5 s association window");
  first.ensureWifi(5000, 0);
  expect(first.wifiBegins == 2, "retry occurs at 5 s, not every loop");

  // 3. Association completes, then a later disconnect gets one immediate try.
  first.ensureWifi(7000, 1);
  expect(first.wifiBegins == 2, "connected state does not begin again");
  first.ensureWifi(7001, 0);
  expect(first.wifiBegins == 3, "first attempt after disconnect is immediate");

  // 4. MQTT has its own clock; WiFi retries must not consume it.
  Sim mqtt;
  mqtt.ensureMqtt(0, false);
  expect(mqtt.mqttConnects == 0, "no MQTT attempt while WiFi is down");
  mqtt.ensureMqtt(1000, true);
  expect(mqtt.mqttConnects == 1, "first MQTT attempt after WiFi link is immediate");
  for (uint32_t t = 1001; t < 6000; ++t) mqtt.ensureMqtt(t, true);
  expect(mqtt.mqttConnects == 1, "no MQTT attempt inside its 5 s window");
  mqtt.ensureMqtt(6000, true);
  expect(mqtt.mqttConnects == 2, "MQTT retries independently at 5 s");
  mqtt.mqttConnected = true;
  mqtt.ensureMqtt(7000, true);
  mqtt.mqttConnected = false;
  mqtt.ensureMqtt(7001, false);
  mqtt.ensureMqtt(8000, true);
  expect(mqtt.mqttConnects == 3, "MQTT reconnect after WiFi loss is immediate");

  // 5. millis() rollover must not stall the gate.
  mypet::RetryGate wrap;
  expect(wrap.shouldAttempt(0xFFFFFF00u, kRetryMs), "rollover first attempt");
  expect(!wrap.shouldAttempt(0xFFFFFF00u + 4000u, kRetryMs), "rollover inside window");
  expect(wrap.shouldAttempt(0xFFFFFF00u + 5000u, kRetryMs), "rollover retry after 5 s");

  std::printf("{\"status\":\"%s\",\"checks\":%d,\"failures\":%d,\"wifi_begins_60s\":%d,\"mqtt_connects\":%d}\n",
              failures == 0 ? "PASS" : "FAIL", checks, failures, idle.wifiBegins, mqtt.mqttConnects);
  return failures == 0 ? 0 : 1;
}
