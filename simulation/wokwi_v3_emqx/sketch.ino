#include <Wire.h>
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <ArduinoMqttClient.h>
#include <ArduinoJson.h>

#include "ca_cert.h"  // Public trust anchor from the EMQX deployment.
#include "secrets.h"  // Local Wi-Fi and MQTT configuration.

// ---------------------------------------------------------------------------
// WOKWI SIMULATION BUILD (slice simulation/wokwi_v3_emqx). Derived from firmware
// r3 (work/fw-port-20261203-r3). Protocol and timing unchanged; ONE SIM-only
// logic relaxation: command freshness vs the lagging Wokwi clock (see
// dispatchMqttCommand).
// The ONLY hardware difference: Wokwi has no PCA9685 part, so with
// MYPET_SIM_DIRECT_SERVO=1 the gate servo is driven directly by ESP32Servo on
// GPIO 23. The REAL board uses PCA9685 channel 0 on I2C 0x40 (SDA 21 / SCL 22);
// set MYPET_SIM_DIRECT_SERVO to 0 to compile that path (needs real hardware).
// ---------------------------------------------------------------------------
#ifndef MYPET_SIM_DIRECT_SERVO
#define MYPET_SIM_DIRECT_SERVO 1
#endif

#if MYPET_SIM_DIRECT_SERVO
#include <ESP32Servo.h>
#include <esp_sntp.h>  // SIM: shorter SNTP re-sync interval (setter only)
// Same interface as mypet::Pca9685Servo (begin/write/hold/ok); never fails.
class DirectServo {
 public:
  bool begin(int closedDeg = -1) {
    servo_.setPeriodHertz(50);
    servo_.attach(kPin, 500, 2500);
    ok_ = true;
    if (closedDeg >= 0) servo_.write(closedDeg);
    return true;
  }
  bool write(int deg) { servo_.write(deg); return ok_; }
  bool hold(int deg) { servo_.write(deg); return ok_; }
  bool ok() const { return ok_; }
 private:
  static constexpr int kPin = 23;
  Servo servo_;
  bool ok_ = false;
};
using GateServo = DirectServo;
#else
#include "pca9685_servo.h"
using GateServo = mypet::Pca9685Servo;
#endif
#include "feed_controller.h"
#include "cmd_parser.h"
#include "mqtt_outbox.h"
#include "net_retry.h"

// IoT MyPet #27 — V2 networked prototype (checkpoint B + local-broker fixes)
// Week-2 behaviour preserved (thresholds, FEED/FAULT, servo cycle, debounce)
// + Wi-Fi + NTP + MQTT over TLS uplink (telemetry/event/status)
// + downlink (cmd) with requestId dedup, expiry, correlated ACK.
//
// D-33: EMQX Cloud Serverless, TLS-only port 8883, per-role auth and ACL.
// Connect by hostname using the deployment's public CA and the synced clock.
// - NEVER publish a retained message on .../cmd, and retained deliveries
//   received on .../cmd are IGNORED before actuation (C-B03).
// - No catch-up schedule on device; no local scheduler at all (Node-RED owns it).
// - Remote feed requires NTP-synced clock (reject reason no_time_sync).
//   NTP doubles as the TLS certificate-validity clock: no clock, no trust.
//
// TIME-CRITICAL PATH (F-04/F-05/F-17):
//   The servo open->close window contains NO transport work at all:
//     * every publish goes through mqtt_outbox.h (RAM copy only);
//     * MQTT callbacks stage commands. Only the main loop can dispatch them,
//       after poll/subscribe/PUBACK waits have returned;
//     * the loop skips Wi-Fi and MQTT work while FEEDING;
//     * the close deadline is computed by FeedController::tick(), which is pure
//       computation plus the servo write.
//   The same controller/outbox/parser code is compiled and driven on the host by
//   evidence/W07/test-firmware.cpp, so the timing guarantees are asserted there.

// ---------- Week-2 device config (unchanged) ----------
// Real board (verified 30/11 and 02/12/2026): HC-SR04 TRIG=27 ECHO=5; servo on
// PCA9685 (I2C 0x40, SDA 21 / SCL 22) channel 0. No push buttons are wired there;
// the simulation adds FEED (GPIO25) and FAULT (GPIO26) buttons and a fault LED (GPIO2).
constexpr uint8_t TRIG_PIN = 27;
constexpr uint8_t ECHO_PIN = 5;
constexpr uint8_t I2C_SDA_PIN = 21;
constexpr uint8_t I2C_SCL_PIN = 22;
constexpr uint8_t BUTTON_PIN = 25;
constexpr uint8_t FAULT_BUTTON_PIN = 26;
constexpr uint8_t FAULT_LED_PIN = 2;

constexpr float D_FULL_CM = 5.0f;
constexpr float D_EMPTY_CM = 25.0f;
constexpr float LOW_LEVEL_PCT = 20.0f;
constexpr float LOW_RECOVERY_PCT = 25.0f;
constexpr float BLOCK_FEED_PCT = 5.0f;

constexpr int SERVO_CLOSED_DEG = 0;
constexpr int SERVO_OPEN_DEG = 90;
constexpr unsigned long FEED_OPEN_MS = 800;
constexpr unsigned long SENSOR_INTERVAL_MS = 500;
constexpr unsigned long BUTTON_DEBOUNCE_MS = 35;
constexpr unsigned long ECHO_TIMEOUT_US = 30000;

// ---------- Network config ----------
// Wokwi virtual Wi-Fi: open network, empty password, channel 6 (no real Wi-Fi secret).
constexpr char WIFI_SSID[] = "Wokwi-GUEST";
constexpr char WIFI_PASS[] = "";
constexpr int WIFI_CHANNEL = 6;
constexpr auto &MQTT_HOST = MYPET_MQTT_HOST;
constexpr auto &MQTT_USER = MYPET_MQTT_USER;
constexpr auto &MQTT_PASS = MYPET_MQTT_PASSWORD;
constexpr uint16_t MQTT_PORT = 8883;
static_assert(sizeof(MQTT_HOST) > 1 && sizeof(MQTT_USER) > 1 && sizeof(MQTT_PASS) > 1,
              "Create the secrets.h tab with your EMQX host/user/password");
constexpr char DEVICE_ID[] = "feeder01";

constexpr char TOPIC_TELEMETRY[] = "iotmypet27/feeder01/telemetry";
constexpr char TOPIC_EVENT[] = "iotmypet27/feeder01/event";
constexpr char TOPIC_STATUS[] = "iotmypet27/feeder01/status";
constexpr char TOPIC_CMD[] = "iotmypet27/feeder01/cmd";
constexpr char TOPIC_ACK[] = "iotmypet27/feeder01/ack";

// Firmware version reported in telemetry (diagnostic only).
constexpr char FW_VERSION[] = "r3-20261203-wokwi";

constexpr unsigned long TELEMETRY_INTERVAL_MS = 5000;
constexpr unsigned long STATUS_INTERVAL_MS = 30000;
constexpr unsigned long WIFI_RETRY_MS = 5000;
constexpr unsigned long MQTT_RETRY_MS = 5000;
constexpr unsigned long NTP_TIMEOUT_MS = 15000;

// Outbox sizing: 8 messages x 256 byte payload is enough for telemetry, ACK,
// event and status payloads (the longest is the ACK at ~130 bytes).
constexpr int OUTBOX_CAPACITY = 8;
constexpr int OUTBOX_TOPIC_LEN = 48;
constexpr int OUTBOX_PAYLOAD_LEN = 256;
// The declared will size is a hard bound on the will buffer: it must be >= the
// number of bytes printed into it.
constexpr unsigned short WILL_SIZE = 24;

mypet::FeedController controller;
using Outbox = mypet::MqttOutbox<OUTBOX_CAPACITY, OUTBOX_TOPIC_LEN, OUTBOX_PAYLOAD_LEN>;
Outbox outbox;

GateServo feederServo;
bool pcaOk = false;
// Gate state unknown (a write was not ACKed): the close is retried every loop
// iteration and cleared only on ACK.
bool needClose = false;
unsigned long lastHoldMs = 0;
constexpr unsigned long HOLD_INTERVAL_MS = 5000;

float distanceCm = 0.0f;
bool lowFood = false;
bool forceSensorFault = false;

bool lastRawButton = HIGH;
bool stableButton = HIGH;
unsigned long lastButtonChangeMs = 0;
bool lastRawFaultButton = HIGH;
bool stableFaultButton = HIGH;
unsigned long lastFaultButtonChangeMs = 0;
unsigned long lastSensorReadMs = 0;

WiFiClientSecure wifiClient;
MqttClient mqttClient(wifiClient);
bool timeSynced = false;
char mqttClientId[32] = "feeder01-wokwi-0000";  // random suffix set in setup()
unsigned long lastTelemetryMs = 0;
unsigned long lastStatusMs = 0;
mypet::RetryGate wifiRetry;
mypet::RetryGate mqttRetry;
unsigned long msgSeq = 0;
unsigned long localFeedSeq = 0;
mypet::ParsedCommand pendingMqttCommand;
bool mqttCommandPending = false;

const char *stateName(mypet::DeviceState value) {
  switch (value) {
    case mypet::DeviceState::IDLE: return "IDLE";
    case mypet::DeviceState::FEEDING: return "FEEDING";
    case mypet::DeviceState::FAULT: return "FAULT";
  }
  return "UNKNOWN";
}

float clampPercent(float value) {
  if (value < 0.0f) return 0.0f;
  if (value > 100.0f) return 100.0f;
  return value;
}

float distanceToLevel(float measuredDistanceCm) {
  const float result =
      100.0f * (D_EMPTY_CM - measuredDistanceCm) /
      (D_EMPTY_CM - D_FULL_CM);
  return clampPercent(result);
}

bool readDistance(float &measuredDistanceCm) {
  if (forceSensorFault) return false;

  digitalWrite(TRIG_PIN, LOW);
  delayMicroseconds(2);
  digitalWrite(TRIG_PIN, HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG_PIN, LOW);

  const unsigned long echoMicros =
      pulseIn(ECHO_PIN, HIGH, ECHO_TIMEOUT_US);
  if (echoMicros == 0) return false;

  measuredDistanceCm = echoMicros / 58.0f;
  return measuredDistanceCm >= 2.0f && measuredDistanceCm <= 400.0f;
}

// ---------- MQTT helpers ----------

bool mqttReady() { return mqttClient.connected(); }

// Every publish is QUEUED. The queue is drained from the main loop, outside any
// feed cycle, so no QoS1 wait or poll() can ever happen between servo open and
// servo close (F-05) and the message callback never re-enters the transport.
bool queueMessage(const char *topic, const char *payload, bool retain, uint8_t qos) {
  if (!outbox.enqueue(topic, payload, retain, qos)) {
    Serial.print("OUTBOX full dropped topic=");
    Serial.println(topic);
    return false;
  }
  return true;
}

void buildLevel(char *out, size_t outLen) {
  if (controller.sensorValid()) {
    snprintf(out, outLen, "%.1f", controller.levelPct());
  } else {
    snprintf(out, outLen, "null");
  }
}

bool hookServoWrite(int deg) {
  // The closed angle is held after the cycle; the servo is never released.
  const int angle = (deg == SERVO_OPEN_DEG) ? SERVO_OPEN_DEG : SERVO_CLOSED_DEG;
  const bool ok = feederServo.write(angle);
  if (!ok) {
    pcaOk = false;      // FAULT via updateSensor(); no feeding while the gate is unknown
    needClose = true;   // retried every loop() until ACKed
  } else if (angle == SERVO_CLOSED_DEG) {
    needClose = false;
    lastHoldMs = millis();
  }
  return ok;
}

// Runs every loop(): retry an un-ACKed close immediately, and re-hold the
// closed angle every HOLD_INTERVAL_MS while IDLE (corrects a chip reset).
// hold() never releases the servo and re-initialises the chip if it lost config.
void serviceGate(unsigned long nowMs) {
  if (needClose) {
    if (feederServo.hold(SERVO_CLOSED_DEG)) {
      needClose = false;
      pcaOk = true;
      lastHoldMs = nowMs;
      Serial.println("GATE close ACKed after retry");
    }
    return;
  }
  if (controller.state() == mypet::DeviceState::FEEDING) return;
  if (nowMs - lastHoldMs < HOLD_INTERVAL_MS) return;
  lastHoldMs = nowMs;
  if (pcaOk && !feederServo.hold(SERVO_CLOSED_DEG)) pcaOk = false;  // FAULT via updateSensor()
}

void hookLog(const char *line) {
  Serial.println(line);
}

void hookEmitEvent(const char *event, const char *requestId) {
  char payload[OUTBOX_PAYLOAD_LEN];
  char level[16];
  buildLevel(level, sizeof(level));
  msgSeq++;
  if (requestId != nullptr && requestId[0] != '\0') {
    snprintf(payload, sizeof(payload),
             "{\"event\":\"%s\",\"levelPct\":%s,\"requestId\":\"%s\",\"msgSeq\":%lu}",
             event, level, requestId, msgSeq);
  } else {
    snprintf(payload, sizeof(payload),
             "{\"event\":\"%s\",\"levelPct\":%s,\"msgSeq\":%lu}", event, level, msgSeq);
  }
  queueMessage(TOPIC_EVENT, payload, false, 1);
}

void hookEmitAck(const char *requestId, const char *status, const char *reason,
                 bool duplicate) {
  char payload[OUTBOX_PAYLOAD_LEN];
  char level[16];
  buildLevel(level, sizeof(level));
  msgSeq++;
  snprintf(payload, sizeof(payload),
           "{\"requestId\":\"%s\",\"status\":\"%s\",\"reason\":\"%s\","
           "\"state\":\"%s\",\"levelPct\":%s,\"timeSync\":%s%s,\"msgSeq\":%lu}",
           requestId, status, reason, stateName(controller.state()), level,
           timeSynced ? "true" : "false",
           duplicate ? ",\"duplicate\":true" : "", msgSeq);
  queueMessage(TOPIC_ACK, payload, false, 1);
  Serial.print("ACK ");
  Serial.print(requestId);
  Serial.print(" status=");
  Serial.print(status);
  Serial.print(" reason=");
  Serial.println(reason);
}

void queueTelemetry() {
  if (!mqttReady()) return;
  // F1: diagnostic reads (RSSI, heap, temperature sensor) never run while the gate is open.
  if (controller.state() == mypet::DeviceState::FEEDING) return;
  char payload[OUTBOX_PAYLOAD_LEN];
  char level[16];
  char distance[16];
  char diag[96];
  buildLevel(level, sizeof(level));
  if (controller.sensorValid()) {
    snprintf(distance, sizeof(distance), "%.1f", distanceCm);
  } else {
    snprintf(distance, sizeof(distance), "null");
  }
  // Extra diagnostics, appended after the original keys. rssi only while Wi-Fi is up.
  // chipTempC is the uncalibrated internal ESP32 sensor, not ambient temperature.
  int n = 0;
  if (WiFi.status() == WL_CONNECTED) {
    n = snprintf(diag, sizeof(diag), ",\"rssi\":%d", static_cast<int>(WiFi.RSSI()));
  }
  snprintf(diag + n, sizeof(diag) - n,
           ",\"heapFree\":%lu,\"chipTempC\":%.1f,\"fw\":\"%s\"",
           static_cast<unsigned long>(ESP.getFreeHeap()),
           static_cast<double>(temperatureRead()), FW_VERSION);
  msgSeq++;
  snprintf(payload, sizeof(payload),
           "{\"distanceCm\":%s,\"levelPct\":%s,\"sensorValid\":%s,"
           "\"lowFood\":%s,\"state\":\"%s\",\"msgSeq\":%lu,\"uptimeS\":%lu%s}",
           distance, level, controller.sensorValid() ? "true" : "false",
           lowFood ? "true" : "false", stateName(controller.state()), msgSeq,
           millis() / 1000UL, diag);
  queueMessage(TOPIC_TELEMETRY, payload, true, 1);  // retained: last-known
}

// Status heartbeat: the dashboard needs the age of the status, otherwise a dead
// device keeps showing "online" forever (F-21). The payload carries the device
// uptime and a sequence number; the flow measures the age of the receipt.
void queueStatus(const char *state) {
  char payload[OUTBOX_PAYLOAD_LEN];
  msgSeq++;
  snprintf(payload, sizeof(payload),
           "{\"state\":\"%s\",\"uptimeS\":%lu,\"msgSeq\":%lu}", state,
           millis() / 1000UL, msgSeq);
  queueMessage(TOPIC_STATUS, payload, true, 1);  // retained
}

void printTelemetry() {
  char level[16];
  char distance[16];
  buildLevel(level, sizeof(level));
  if (controller.sensorValid()) {
    snprintf(distance, sizeof(distance), "%.1f", distanceCm);
  } else {
    snprintf(distance, sizeof(distance), "null");
  }
  Serial.print("{\"distanceCm\":");
  Serial.print(distance);
  Serial.print(",\"levelPct\":");
  Serial.print(level);
  Serial.print(",\"sensorValid\":");
  Serial.print(controller.sensorValid() ? "true" : "false");
  Serial.print(",\"lowFood\":");
  Serial.print(lowFood ? "true" : "false");
  Serial.print(",\"state\":\"");
  Serial.print(stateName(controller.state()));
  Serial.println("\"}");
}

void updateSensor() {
  float measured = 0.0f;
  // A PCA9685 that does not ACK means the gate cannot be driven: report FAULT
  // (no feeding). Re-probe each cycle; on recovery the gate is driven closed.
  // A pending close is retried by serviceGate() instead.
  if (!pcaOk && !needClose && feederServo.hold(SERVO_CLOSED_DEG)) {
    pcaOk = true;
    lastHoldMs = millis();
  }
  const bool sensorOk = readDistance(measured);
  const bool valid = sensorOk && pcaOk && !needClose;
  float level = 0.0f;
  if (valid) {
    distanceCm = measured;
    level = distanceToLevel(distanceCm);
  }
  // F-04: the controller keeps FEEDING on a sensor fault so the running cycle
  // still closes the servo (W2 behaviour).
  controller.setSensorSample(valid, level);

  if (!valid) {
    Serial.println(pcaOk ? "EVENT sensor_fault reason=echo_timeout_or_out_of_range"
                         : "EVENT sensor_fault reason=pca9685_no_ack");
    printTelemetry();
    return;
  }

  if (!lowFood && controller.levelPct() < LOW_LEVEL_PCT) {
    lowFood = true;
    Serial.println("EVENT low_food_enter threshold_below_20_percent");
    hookEmitEvent("low_food_enter", nullptr);
  } else if (lowFood && controller.levelPct() >= LOW_RECOVERY_PCT) {
    lowFood = false;
    Serial.println("EVENT low_food_recovered threshold_at_least_25_percent");
    hookEmitEvent("low_food_recovered", nullptr);
  }

  printTelemetry();
}

int64_t nowEpochMs() {
  time_t now = 0;
  time(&now);
  return (int64_t)now * 1000LL;
}

void onMqttMessage(int messageSize) {
  String topic = mqttClient.messageTopic();
  // F-16: messageRetain() returns -1 when the client is not in the
  // "reading publish payload" state. Comparing with `== 1` (instead of casting
  // to bool) means an error value can no longer be read as "retained".
  const bool retained = (mqttClient.messageRetain() == 1);
  String payload;
  payload.reserve(messageSize + 1);
  while (mqttClient.available()) payload += (char)mqttClient.read();
  Serial.print("CMD topic=");
  Serial.print(topic);
  Serial.print(retained ? " retained=1 " : " retained=0 ");
  Serial.print(" payload=");
  Serial.println(payload);
  if (topic != TOPIC_CMD) return;
  // C-B03: a retained command delivery must NEVER actuate.
  if (retained) {
    Serial.println("CMD retained delivery ignored (never actuate retained commands)");
    return;
  }
  const mypet::ParsedCommand parsed = mypet::parseCommand(payload.c_str());
  if (!parsed.jsonOk) {
    Serial.println("CMD malformed_json");
    return;  // no requestId to ACK; counted as malformed
  }
  // ArduinoMqttClient invokes this callback from poll(), including polls inside
  // subscribe() and endMessage(). Never open the servo on that call stack.
  if (mqttCommandPending) {
    if (parsed.requestIdOk && strcmp(pendingMqttCommand.requestId, parsed.requestId) != 0) {
      hookEmitAck(parsed.requestId, "rejected", mypet::reason::kDeviceNotIdle, false);
    }
    return;
  }
  pendingMqttCommand = parsed;
  mqttCommandPending = true;
}

void dispatchMqttCommand() {
  if (!mqttCommandPending) return;
  mqttCommandPending = false;
  const auto &cmd = pendingMqttCommand;
  int64_t now = nowEpochMs();
#if MYPET_SIM_DIRECT_SERVO
  // SIM ONLY: Wokwi runs slower than real time (often 30-60 %), so after NTP the
  // simulated clock falls behind the wall clock and every command looks
  // "issued in the future" (> 5 s skew) -> rejected as expired. Treat a command
  // that is ahead of the simulated clock by at most SIM_MAX_CLOCK_LAG_MS as
  // issued "now". CONSEQUENCE: in SIM the TTL no longer rejects a command that
  // is younger than the current clock lag (the lag grows while the sim runs),
  // and issuedAt up to 10 min ahead is accepted (SNTP re-syncs every 15 s sim). Dedup, retained guard,
  // no_time_sync and the <= 5 % block are unchanged. The real board (PCA9685
  // path) never compiles this. If the lag exceeds 10 min, Stop/Start the sim.
  constexpr int64_t SIM_MAX_CLOCK_LAG_MS = 10LL * 60LL * 1000LL;  // 10 min
  if (timeSynced && cmd.issuedAt.isInteger() && cmd.issuedAt.i > now &&
      cmd.issuedAt.i - now <= SIM_MAX_CLOCK_LAG_MS) {
    Serial.print("SIM clock behind wall clock by ");
    Serial.print((long)((cmd.issuedAt.i - now) / 1000));
    Serial.println(" s; command treated as issued now");
    now = cmd.issuedAt.i;
  }
#endif
  controller.handleCommand(cmd.requestId, cmd.actionOk ? "feed" : nullptr,
                           cmd.issuedAt, cmd.ttlMs, timeSynced,
                           now, millis());
}

void requestFeedLocal(unsigned long nowMs) {
  char localId[mypet::FeedController::kRequestIdMax];
  localFeedSeq++;
  snprintf(localId, sizeof(localId), "local-%lu", localFeedSeq);
  controller.requestFeedLocal(localId, nowMs);
}

void updateButton(unsigned long nowMs) {
  const bool rawButton = digitalRead(BUTTON_PIN);
  if (rawButton != lastRawButton) {
    lastRawButton = rawButton;
    lastButtonChangeMs = nowMs;
  }

  if (nowMs - lastButtonChangeMs < BUTTON_DEBOUNCE_MS) return;
  if (stableButton == rawButton) return;

  stableButton = rawButton;
  if (stableButton == LOW) requestFeedLocal(nowMs);
}

void updateFaultButton(unsigned long nowMs) {
  const bool rawButton = digitalRead(FAULT_BUTTON_PIN);
  if (rawButton != lastRawFaultButton) {
    lastRawFaultButton = rawButton;
    lastFaultButtonChangeMs = nowMs;
  }

  if (nowMs - lastFaultButtonChangeMs < BUTTON_DEBOUNCE_MS) return;
  if (stableFaultButton == rawButton) return;

  stableFaultButton = rawButton;
  if (stableFaultButton == LOW) {
    forceSensorFault = !forceSensorFault;
    Serial.print("TEST forceSensorFault=");
    Serial.println(forceSensorFault ? "true" : "false");
    lastSensorReadMs = nowMs - SENSOR_INTERVAL_MS;
  }
}

void updateIndicators() {
  digitalWrite(FAULT_LED_PIN, controller.state() == mypet::DeviceState::FAULT ? HIGH : LOW);
}

void updateSerialTestMode() {
  while (Serial.available() > 0) {
    const char command = Serial.read();
    if (command == 'x' || command == 'X') {
      forceSensorFault = !forceSensorFault;
      Serial.print("TEST forceSensorFault=");
      Serial.println(forceSensorFault ? "true" : "false");
    } else if (command == 'h' || command == 'H') {
      Serial.println("HELP click HC-SR04 to change distance; press button to feed; send x to toggle sensor fault");
    }
  }
}

void ensureWifi() {
  if (WiFi.status() == WL_CONNECTED) {
    wifiRetry.reset();
    return;
  }
  // Never reset an in-progress association from the main loop. The first
  // attempt after boot/disconnect is immediate; every later attempt is spaced
  // by WIFI_RETRY_MS for ALL non-connected states, including WL_IDLE_STATUS
  // and WL_DISCONNECTED. The old `WL_IDLE_STATUS` bypass called WiFi.begin()
  // every loop and starved association (observed in Wokwi 2026-10-26).
  if (!wifiRetry.shouldAttempt(millis(), WIFI_RETRY_MS)) return;
  Serial.print("NET wifi connecting ssid=");
  Serial.println(WIFI_SSID);
  WiFi.begin(WIFI_SSID, WIFI_PASS, WIFI_CHANNEL);
}

void ensureNtp() {
  if (timeSynced) return;
  time_t now = 0;
  time(&now);
  if (now > 1700000000L) {
    timeSynced = true;
    Serial.println("NET ntp synced");
  }
}

void ensureMqtt() {
  if (mqttClient.connected()) {
    mqttRetry.reset();
    return;
  }
  if (WiFi.status() != WL_CONNECTED) {
    // A reconnect after WiFi loss gets an immediate MQTT attempt; it does not
    // inherit the WiFi retry clock.
    mqttRetry.reset();
    return;
  }
  if (!mqttRetry.shouldAttempt(millis(), MQTT_RETRY_MS)) return;
  Serial.print("NET mqtt connecting host=");
  Serial.println(MQTT_HOST);
  mqttClient.setId(mqttClientId);  // distinct from the real board ("iotmypet27-feeder01")
  mqttClient.setUsernamePassword(MQTT_USER, MQTT_PASS);
  // Will: fixed payload, retained, QoS 1. The declared size is a hard bound on
  // the will buffer, so it must be >= the printed length.
  mqttClient.beginWill(TOPIC_STATUS, WILL_SIZE, true, 1);
  mqttClient.print("{\"state\":\"offline\"}");
  mqttClient.endWill();
  if (mqttClient.connect(MQTT_HOST, MQTT_PORT)) {
    Serial.println("NET mqtt connected");
    // Do not turn status or telemetry queued during the old session into live evidence.
    const int queued = outbox.count();
    for (int i = 0; i < queued; ++i) {
      Outbox::Item item;
      if (!outbox.peek(item)) break;
      outbox.pop();
      if (strcmp(item.topic, TOPIC_TELEMETRY) != 0 && strcmp(item.topic, TOPIC_STATUS) != 0) {
        outbox.enqueue(item.topic, item.payload, item.retain, item.qos);
      }
    }
    mqttClient.subscribe(TOPIC_CMD, 1);
    queueStatus("online");  // birth message
    hookEmitEvent("online", nullptr);
  } else {
    Serial.print("NET mqtt connect failed error=");
    Serial.println(mqttClient.connectError());
  }
}

// Drain the outbox. Called ONLY when not FEEDING: this is the only place where
// the transport can block (QoS1 PUBACK wait), and it is never inside the
// open->close window.
void drainOutbox() {
  Outbox::Item item;
  // A poll during PUBACK wait may stage a command. Dispatch it before any
  // subsequent publish can block.
  while (!mqttCommandPending && outbox.peek(item)) {
    mqttClient.beginMessage(item.topic, item.retain, item.qos);
    mqttClient.print(item.payload);
    mqttClient.endMessage();
    outbox.pop();
  }
}

void setup() {
  Serial.begin(115200);
  delay(300);
  pinMode(TRIG_PIN, OUTPUT);
  pinMode(ECHO_PIN, INPUT);
  pinMode(BUTTON_PIN, INPUT_PULLUP);
  pinMode(FAULT_BUTTON_PIN, INPUT_PULLUP);
  pinMode(FAULT_LED_PIN, OUTPUT);

#if !MYPET_SIM_DIRECT_SERVO
  Wire.begin(I2C_SDA_PIN, I2C_SCL_PIN);
#endif
  snprintf(mqttClientId, sizeof(mqttClientId), "feeder01-wokwi-%04lx",
           static_cast<unsigned long>(esp_random() & 0xFFFF));
  // No pulse is emitted until now: init the chip, then drive the closed angle
  // once (the gate must be closed at start).
  pcaOk = feederServo.begin(SERVO_CLOSED_DEG);  // one transfer, one pulse; no full-off first
  lastHoldMs = millis();

  mypet::ControllerHooks hooks;
  hooks.servoWrite = hookServoWrite;
  hooks.emitEvent = hookEmitEvent;
  hooks.emitAck = hookEmitAck;
  hooks.log = hookLog;
  controller.begin(hooks, FEED_OPEN_MS);
  if (!pcaOk) {
    Serial.println("EVENT sensor_fault reason=pca9685_no_ack");
    controller.setSensorSample(false, 0.0f);  // FAULT before any feed can start
  }

  WiFi.mode(WIFI_STA);
#if MYPET_SIM_DIRECT_SERVO
  // SIM ONLY: Wokwi runs slower than real time, so the clock drifts behind the
  // wall clock. Re-sync SNTP every 15 s of simulated time (default 1-3 h) to
  // keep the lag small. Setter only, called once before configTime(); never
  // call sntp/configTime from loop() (lwIP TCPIP-lock assert on the 3.x core).
  esp_sntp_set_sync_interval(15000);
#endif
  configTime(0, 0, "pool.ntp.org", "time.nist.gov");
  // TLS trust: pinned public root (DigiCert Global Root G2), never setInsecure. The core verifies the
  // chain (VERIFY_REQUIRED) and the SNI hostname against cert SAN/CN.
  wifiClient.setCACert(MQTT_CA_CERT);
  wifiClient.setHandshakeTimeout(8);
  // Read timeout for the TLS socket: a half-open connection must not stall the
  // loop (F-17). The feed cycle does not poll at all, so the close deadline is
  // independent of the network state.
  wifiClient.setTimeout(1000);
  mqttClient.onMessage(onMqttMessage);
  mqttClient.setKeepAliveInterval(30000);
  mqttClient.setConnectionTimeout(8000);

  Serial.println("IoT Pet Feeder - V2 Networked Prototype (Wokwi simulation, fw r3-20261203-wokwi)");
  Serial.print("MQTT client id ");
  Serial.println(mqttClientId);
  Serial.println("HELP change HC-SR04 distance; FEED runs servo; red FAULT button or command x toggles sensor fault");
}

void loop() {
  const unsigned long nowMs = millis();

  updateSerialTestMode();
  updateButton(nowMs);
  updateFaultButton(nowMs);
  // Close the servo on schedule. Pure computation: no socket, no publish.
  controller.tick(nowMs);
  serviceGate(nowMs);

  if (nowMs - lastSensorReadMs >= SENSOR_INTERVAL_MS) {
    lastSensorReadMs = nowMs;
    updateSensor();
  }

  // F-05/F-17: calls that can block or enter MQTT callbacks come before
  // command dispatch and only run with the gate closed.
  if (controller.state() != mypet::DeviceState::FEEDING) {
    ensureWifi();
    if (WiFi.status() == WL_CONNECTED) {
      ensureNtp();
      ensureMqtt();
      if (!mqttCommandPending && mqttReady()) mqttClient.poll();
      dispatchMqttCommand();
      if (controller.state() != mypet::DeviceState::FEEDING && mqttReady()) {
        drainOutbox();
        if (nowMs - lastTelemetryMs >= TELEMETRY_INTERVAL_MS) {
          lastTelemetryMs = nowMs;
          queueTelemetry();
        }
        if (nowMs - lastStatusMs >= STATUS_INTERVAL_MS) {
          lastStatusMs = nowMs;
          queueStatus("online");
        }
        dispatchMqttCommand();
      }
    }
  }

  updateIndicators();
}
