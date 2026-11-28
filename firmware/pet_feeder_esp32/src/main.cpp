#include <ESP32Servo.h>
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <ArduinoMqttClient.h>
#include <ArduinoJson.h>

#include "ca_cert.h"  // generated locally (provision.sh fw-header); see ca_cert.h.example
#include "feed_controller.h"
#include "cmd_parser.h"
#include "mqtt_outbox.h"
#include "net_retry.h"

// IoT MyPet #27 — V2 networked prototype (checkpoint B + local-broker fixes)
// Week-2 behaviour preserved (thresholds, FEED/FAULT, servo cycle, debounce)
// + Wi-Fi + NTP + MQTT over TLS uplink (telemetry/event/status)
// + downlink (cmd) with requestId dedup, expiry, correlated ACK.
//
// Design decisions (SOURCE_OF_TRUTH.md D-13/D-14/D-15, REVIEW_LOCAL.md):
// - Private laptop Mosquitto 2.1.2, TLS-only port 8883, per-role auth + ACL.
//   No public test broker in the shipped configuration.
// - TLS: WiFiClientSecure + embedded private CA (ca_cert.h, generated locally),
//   connect by DNS hostname matching cert SAN; setInsecure is never used.
// - NEVER publish a retained message on .../cmd, and retained deliveries
//   received on .../cmd are IGNORED before actuation (C-B03).
// - No catch-up schedule on device; no local scheduler at all (Node-RED owns it).
// - Remote feed requires NTP-synced clock (reject reason no_time_sync).
//   NTP doubles as the TLS certificate-validity clock: no clock, no trust.
//
// TIME-CRITICAL PATH (F-04/F-05/F-17):
//   The servo open->close window contains NO transport work at all:
//     * every publish goes through mqtt_outbox.h (RAM copy only);
//     * mqttClient.poll() is skipped while FEEDING (no socket read, no nested
//       callback, no QoS1 wait);
//     * the close deadline is computed by FeedController::tick(), which is pure
//       computation plus the servo write.
//   The same controller/outbox/parser code is compiled and driven on the host by
//   evidence/W07/test-firmware.cpp, so the timing guarantees are asserted there.

// ---------- Week-2 device config (unchanged) ----------
constexpr uint8_t TRIG_PIN = 18;
constexpr uint8_t ECHO_PIN = 19;
constexpr uint8_t SERVO_PIN = 23;
constexpr uint8_t BUTTON_PIN = 27;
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
constexpr char WIFI_SSID[] = "Wokwi-GUEST";
constexpr char WIFI_PASS[] = "";
// Broker endpoint via build flags (-DMQTT_HOST='"name"' etc.); defaults are the
// private laptop broker. Empty MQTT_PASS fails closed (auth denied).
#ifdef MQTT_HOST_OVERRIDE
constexpr char MQTT_HOST[] = MQTT_HOST_OVERRIDE;
#else
constexpr char MQTT_HOST[] = "mypet-mqtt";
#endif
#ifndef MQTT_PORT
#define MQTT_PORT 8883
#endif
#ifdef MQTT_USER_OVERRIDE
constexpr char MQTT_USER[] = MQTT_USER_OVERRIDE;
#else
constexpr char MQTT_USER[] = "feeder01";
#endif
#ifdef MQTT_PASS_OVERRIDE
constexpr char MQTT_PASS[] = MQTT_PASS_OVERRIDE;
#else
constexpr char MQTT_PASS[] = "";
#endif
constexpr char DEVICE_ID[] = "feeder01";

constexpr char TOPIC_TELEMETRY[] = "iotmypet27/feeder01/telemetry";
constexpr char TOPIC_EVENT[] = "iotmypet27/feeder01/event";
constexpr char TOPIC_STATUS[] = "iotmypet27/feeder01/status";
constexpr char TOPIC_CMD[] = "iotmypet27/feeder01/cmd";
constexpr char TOPIC_ACK[] = "iotmypet27/feeder01/ack";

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

Servo feederServo;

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
unsigned long lastTelemetryMs = 0;
unsigned long lastStatusMs = 0;
mypet::RetryGate wifiRetry;
mypet::RetryGate mqttRetry;
unsigned long msgSeq = 0;
unsigned long localFeedSeq = 0;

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

void hookServoWrite(int deg) {
  if (deg == SERVO_OPEN_DEG) {
    feederServo.write(SERVO_OPEN_DEG);
  } else {
    feederServo.write(SERVO_CLOSED_DEG);
  }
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
  char payload[OUTBOX_PAYLOAD_LEN];
  char level[16];
  char distance[16];
  buildLevel(level, sizeof(level));
  if (controller.sensorValid()) {
    snprintf(distance, sizeof(distance), "%.1f", distanceCm);
  } else {
    snprintf(distance, sizeof(distance), "null");
  }
  msgSeq++;
  snprintf(payload, sizeof(payload),
           "{\"distanceCm\":%s,\"levelPct\":%s,\"sensorValid\":%s,"
           "\"lowFood\":%s,\"state\":\"%s\",\"msgSeq\":%lu,\"uptimeS\":%lu}",
           distance, level, controller.sensorValid() ? "true" : "false",
           lowFood ? "true" : "false", stateName(controller.state()), msgSeq,
           millis() / 1000UL);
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
  const bool valid = readDistance(measured);
  float level = 0.0f;
  if (valid) {
    distanceCm = measured;
    level = distanceToLevel(distanceCm);
  }
  // F-04: the controller keeps FEEDING on a sensor fault so the running cycle
  // still closes the servo (W2 behaviour).
  controller.setSensorSample(valid, level);

  if (!valid) {
    Serial.println("EVENT sensor_fault reason=echo_timeout_or_out_of_range");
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
  controller.handleCommand(parsed.requestId, parsed.actionOk ? "feed" : nullptr,
                           parsed.issuedAt, parsed.ttlMs, timeSynced,
                           nowEpochMs(), millis());
}

int64_t nowEpochMs();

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
  WiFi.begin(WIFI_SSID, WIFI_PASS);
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
  mqttClient.setId("iotmypet27-feeder01");
  mqttClient.setUsernamePassword(MQTT_USER, MQTT_PASS);
  // Will: fixed payload, retained, QoS 1. The declared size is a hard bound on
  // the will buffer, so it must be >= the printed length.
  mqttClient.beginWill(TOPIC_STATUS, WILL_SIZE, true, 1);
  mqttClient.print("{\"state\":\"offline\"}");
  mqttClient.endWill();
  if (mqttClient.connect(MQTT_HOST, MQTT_PORT)) {
    Serial.println("NET mqtt connected");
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
  while (outbox.peek(item)) {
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

  feederServo.setPeriodHertz(50);
  feederServo.attach(SERVO_PIN, 500, 2400);
  feederServo.write(SERVO_CLOSED_DEG);

  mypet::ControllerHooks hooks;
  hooks.servoWrite = hookServoWrite;
  hooks.emitEvent = hookEmitEvent;
  hooks.emitAck = hookEmitAck;
  hooks.log = hookLog;
  controller.begin(hooks, FEED_OPEN_MS);

  WiFi.mode(WIFI_STA);
  configTime(0, 0, "pool.ntp.org", "time.nist.gov");
  // TLS trust: private CA only, never setInsecure. The core verifies the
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

  Serial.println("IoT Pet Feeder - V2 Networked Prototype");
  Serial.println("HELP change HC-SR04 distance; FEED runs servo; red FAULT button or command x toggles sensor fault");
}

void loop() {
  const unsigned long nowMs = millis();

  updateSerialTestMode();
  updateButton(nowMs);
  updateFaultButton(nowMs);
  // Close the servo on schedule. Pure computation: no socket, no publish.
  controller.tick(nowMs);

  if (nowMs - lastSensorReadMs >= SENSOR_INTERVAL_MS) {
    lastSensorReadMs = nowMs;
    updateSensor();
  }

  ensureWifi();
  if (WiFi.status() == WL_CONNECTED) {
    ensureNtp();
    // C-B05/F-05/F-17: while FEEDING we never connect, never poll (no socket
    // read, no nested callback) and never publish. updateFeeding-equivalent
    // work happened above, before this block.
    if (controller.state() != mypet::DeviceState::FEEDING) {
      ensureMqtt();
      if (mqttReady()) {
        mqttClient.poll();
        drainOutbox();
        if (nowMs - lastTelemetryMs >= TELEMETRY_INTERVAL_MS) {
          lastTelemetryMs = nowMs;
          queueTelemetry();
        }
        if (nowMs - lastStatusMs >= STATUS_INTERVAL_MS) {
          lastStatusMs = nowMs;
          queueStatus("online");
        }
      }
    }
  }

  updateIndicators();
}
