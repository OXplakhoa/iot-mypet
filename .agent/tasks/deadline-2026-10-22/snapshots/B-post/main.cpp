#include <ESP32Servo.h>
#include <WiFi.h>
#include <ArduinoMqttClient.h>
#include <ArduinoJson.h>

// IoT MyPet #27 - V2 networked prototype (checkpoint B)
// Week-2 behavior preserved (thresholds, FEED/FAULT, servo cycle, debounce)
// + Wi-Fi (Wokwi-GUEST) + NTP + MQTT uplink (telemetry/event/status)
// + downlink (cmd) with requestId dedup, expiry, correlated ACK.
//
// Design decisions (IMPLEMENT_AUDIT.md):
// - Broker default test.mosquitto.org:1883 plaintext (HiveMQ Cloud Serverless
//   no longer accepts new clusters; TLS is a stretch goal, not rubric gate).
// - NEVER publish a retained message on .../cmd (retained=false enforced).
// - No catch-up schedule on device; no local scheduler at all (Node-RED owns it).
// - Expiry enforced when NTP synced; otherwise commands still accepted under
//   single-flight + dedup, and ACKs carry "timeSync":false (see handleCommand).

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
constexpr char MQTT_HOST[] = "test.mosquitto.org";
constexpr int MQTT_PORT = 1883;
constexpr char DEVICE_ID[] = "feeder01";

constexpr char TOPIC_TELEMETRY[] = "iotmypet27/feeder01/telemetry";
constexpr char TOPIC_EVENT[] = "iotmypet27/feeder01/event";
constexpr char TOPIC_STATUS[] = "iotmypet27/feeder01/status";
constexpr char TOPIC_CMD[] = "iotmypet27/feeder01/cmd";
constexpr char TOPIC_ACK[] = "iotmypet27/feeder01/ack";

constexpr unsigned long TELEMETRY_INTERVAL_MS = 5000;
constexpr unsigned long WIFI_RETRY_MS = 5000;
constexpr unsigned long MQTT_RETRY_MS = 5000;
constexpr unsigned long NTP_TIMEOUT_MS = 15000;
constexpr unsigned long CMD_TTL_MS = 30000;  // must match Node-RED contract
constexpr int DEDUP_SIZE = 20;
constexpr size_t REQUEST_ID_MAX = 48;

enum class DeviceState { IDLE, FEEDING, FAULT };

Servo feederServo;
DeviceState state = DeviceState::IDLE;

float distanceCm = 0.0f;
float levelPct = 0.0f;
bool sensorValid = false;
bool lowFood = false;
bool forceSensorFault = false;

bool lastRawButton = HIGH;
bool stableButton = HIGH;
unsigned long lastButtonChangeMs = 0;
bool lastRawFaultButton = HIGH;
bool stableFaultButton = HIGH;
unsigned long lastFaultButtonChangeMs = 0;
unsigned long lastSensorReadMs = 0;
unsigned long feedingStartedMs = 0;

// Feed-cycle correlation: which request owns the running cycle.
char activeRequestId[REQUEST_ID_MAX] = "";
char activeSource[16] = "";
bool activeRemote = false;

WiFiClient wifiClient;
MqttClient mqttClient(wifiClient);
bool timeSynced = false;
unsigned long lastTelemetryMs = 0;
unsigned long lastNetRetryMs = 0;
unsigned long msgSeq = 0;
unsigned long localFeedSeq = 0;

// Dedup ring of recently processed remote requestIds.
char seenIds[DEDUP_SIZE][REQUEST_ID_MAX];
int seenCount = 0;
int seenPos = 0;

const char *stateName(DeviceState value) {
  switch (value) {
    case DeviceState::IDLE: return "IDLE";
    case DeviceState::FEEDING: return "FEEDING";
    case DeviceState::FAULT: return "FAULT";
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

void printTelemetry() {
  Serial.print("{\"distanceCm\":");
  if (sensorValid) Serial.print(distanceCm, 1);
  else Serial.print("null");
  Serial.print(",\"levelPct\":");
  if (sensorValid) Serial.print(levelPct, 1);
  else Serial.print("null");
  Serial.print(",\"sensorValid\":");
  Serial.print(sensorValid ? "true" : "false");
  Serial.print(",\"lowFood\":");
  Serial.print(lowFood ? "true" : "false");
  Serial.print(",\"state\":\"");
  Serial.print(stateName(state));
  Serial.println("\"}");
}

// ---------- MQTT helpers ----------

bool mqttReady() { return mqttClient.connected(); }

void publishEvent(const char *event, const char *requestIdOrNull) {
  if (!mqttReady()) return;
  msgSeq++;
  mqttClient.beginMessage(TOPIC_EVENT, false, 1);
  mqttClient.print("{\"event\":\"");
  mqttClient.print(event);
  mqttClient.print("\",\"levelPct\":");
  if (sensorValid) mqttClient.print(levelPct, 1);
  else mqttClient.print("null");
  if (requestIdOrNull && requestIdOrNull[0] != '\0') {
    mqttClient.print(",\"requestId\":\"");
    mqttClient.print(requestIdOrNull);
    mqttClient.print("\"");
  }
  mqttClient.print(",\"msgSeq\":");
  mqttClient.print(msgSeq);
  mqttClient.print("}");
  mqttClient.endMessage();
}

void publishAck(const char *requestId, const char *status,
                const char *reason, bool duplicate) {
  if (!mqttReady()) return;
  msgSeq++;
  mqttClient.beginMessage(TOPIC_ACK, false, 1);
  mqttClient.print("{\"requestId\":\"");
  mqttClient.print(requestId);
  mqttClient.print("\",\"status\":\"");
  mqttClient.print(status);
  mqttClient.print("\",\"reason\":\"");
  mqttClient.print(reason);
  mqttClient.print("\",\"state\":\"");
  mqttClient.print(stateName(state));
  mqttClient.print("\",\"levelPct\":");
  if (sensorValid) mqttClient.print(levelPct, 1);
  else mqttClient.print("null");
  mqttClient.print(",\"timeSync\":");
  mqttClient.print(timeSynced ? "true" : "false");
  if (duplicate) mqttClient.print(",\"duplicate\":true");
  mqttClient.print(",\"msgSeq\":");
  mqttClient.print(msgSeq);
  mqttClient.print("}");
  mqttClient.endMessage();
  Serial.print("ACK ");
  Serial.print(requestId);
  Serial.print(" status=");
  Serial.print(status);
  Serial.print(" reason=");
  Serial.println(reason);
}

void publishTelemetry() {
  if (!mqttReady()) return;
  msgSeq++;
  mqttClient.beginMessage(TOPIC_TELEMETRY, true, 1);  // retained: last-known
  mqttClient.print("{\"distanceCm\":");
  if (sensorValid) mqttClient.print(distanceCm, 1);
  else mqttClient.print("null");
  mqttClient.print(",\"levelPct\":");
  if (sensorValid) mqttClient.print(levelPct, 1);
  else mqttClient.print("null");
  mqttClient.print(",\"sensorValid\":");
  mqttClient.print(sensorValid ? "true" : "false");
  mqttClient.print(",\"lowFood\":");
  mqttClient.print(lowFood ? "true" : "false");
  mqttClient.print(",\"state\":\"");
  mqttClient.print(stateName(state));
  mqttClient.print("\",\"msgSeq\":");
  mqttClient.print(msgSeq);
  mqttClient.print(",\"uptimeS\":");
  mqttClient.print(millis() / 1000UL);
  mqttClient.print("}");
  mqttClient.endMessage();
}

bool isDuplicate(const char *requestId) {
  for (int i = 0; i < seenCount; i++) {
    if (strncmp(seenIds[i], requestId, REQUEST_ID_MAX) == 0) return true;
  }
  return false;
}

void markSeen(const char *requestId) {
  strncpy(seenIds[seenPos], requestId, REQUEST_ID_MAX - 1);
  seenIds[seenPos][REQUEST_ID_MAX - 1] = '\0';
  seenPos = (seenPos + 1) % DEDUP_SIZE;
  if (seenCount < DEDUP_SIZE) seenCount++;
}

int64_t nowEpochMs() {
  time_t now = 0;
  time(&now);
  return (int64_t)now * 1000LL;
}

void startFeedCycle(const char *requestId, const char *source, bool remote) {
  strncpy(activeRequestId, requestId, REQUEST_ID_MAX - 1);
  activeRequestId[REQUEST_ID_MAX - 1] = '\0';
  strncpy(activeSource, source, sizeof(activeSource) - 1);
  activeSource[sizeof(activeSource) - 1] = '\0';
  activeRemote = remote;
  feederServo.write(SERVO_OPEN_DEG);
  feedingStartedMs = millis();
  state = DeviceState::FEEDING;
  Serial.println("ACTION accepted servo=open cycle=networked-v2");
  if (remote) publishAck(requestId, "accepted", "ok", false);
}

// Shared gate: returns rejection reason or nullptr when allowed.
// Week-2 protections preserved: busy, sensor, low-level.
const char *feedGate() {
  if (state != DeviceState::IDLE) return "device_not_idle";
  if (!sensorValid) return "sensor_invalid";
  if (levelPct <= BLOCK_FEED_PCT) return "food_level_at_or_below_5_percent";
  return nullptr;
}

void handleCommand(const String &payload) {
  JsonDocument doc;
  DeserializationError err = deserializeJson(doc, payload);
  if (err) {
    Serial.println("CMD malformed_json");
    return;  // no requestId to ACK; counted as malformed (M-07)
  }
  const char *requestId = doc["requestId"];
  const char *action = doc["action"];
  const char *source = doc["source"] | "manual";
  if (!requestId || !requestId[0] || !action || strcmp(action, "feed") != 0) {
    Serial.println("CMD malformed_fields");
    if (requestId && requestId[0]) publishAck(requestId, "rejected", "malformed", false);
    return;
  }

  if (isDuplicate(requestId)) {
    Serial.print("CMD duplicate ignored requestId=");
    Serial.println(requestId);
    publishAck(requestId, "rejected", "duplicate", true);
    return;
  }

  if (timeSynced) {
    int64_t issuedAt = doc["issuedAt"] | 0LL;
    int64_t ttl = doc["ttlMs"] | (int64_t)CMD_TTL_MS;
    int64_t age = nowEpochMs() - issuedAt;
    if (issuedAt <= 0 || age < -5000LL || age > ttl) {
      Serial.print("CMD expired requestId=");
      Serial.println(requestId);
      markSeen(requestId);
      publishAck(requestId, "rejected", "expired", false);
      return;
    }
  } else {
    Serial.println("NET time not synced; expiry check skipped (dedup+single-flight still active)");
  }

  const char *gate = feedGate();
  if (gate) {
    Serial.print("ACTION rejected reason=");
    Serial.println(gate);
    markSeen(requestId);
    publishAck(requestId, "rejected", gate, false);
    return;
  }

  markSeen(requestId);
  startFeedCycle(requestId, source, true);
}

void onMqttMessage(int messageSize) {
  String topic = mqttClient.messageTopic();
  String payload;
  payload.reserve(messageSize + 1);
  while (mqttClient.available()) payload += (char)mqttClient.read();
  Serial.print("CMD topic=");
  Serial.print(topic);
  Serial.print(" payload=");
  Serial.println(payload);
  if (topic == TOPIC_CMD) handleCommand(payload);
}

void ensureWifi() {
  if (WiFi.status() == WL_CONNECTED) return;
  unsigned long now = millis();
  if (now - lastNetRetryMs < WIFI_RETRY_MS && WiFi.status() != WL_IDLE_STATUS) return;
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
  if (mqttClient.connected()) return;
  if (WiFi.status() != WL_CONNECTED) return;
  unsigned long now = millis();
  if (now - lastNetRetryMs < MQTT_RETRY_MS) return;
  lastNetRetryMs = now;
  Serial.print("NET mqtt connecting host=");
  Serial.println(MQTT_HOST);
  mqttClient.setId("iotmypet27-feeder01");
  mqttClient.beginWill(TOPIC_STATUS, 7, true, 1);
  mqttClient.print("offline");
  mqttClient.endWill();
  if (mqttClient.connect(MQTT_HOST, MQTT_PORT)) {
    Serial.println("NET mqtt connected");
    mqttClient.subscribe(TOPIC_CMD, 1);
    // Birth (retained): device online.
    mqttClient.beginMessage(TOPIC_STATUS, true, 1);
    mqttClient.print("online");
    mqttClient.endMessage();
    publishEvent("online", nullptr);
  } else {
    Serial.print("NET mqtt connect failed error=");
    Serial.println(mqttClient.connectError());
  }
}

// ---------- Week-2 logic (unchanged behavior) ----------

void updateSensor() {
  float measured = 0.0f;
  sensorValid = readDistance(measured);

  if (!sensorValid) {
    if (state != DeviceState::FAULT) {
      state = DeviceState::FAULT;
      publishEvent("sensor_fault", nullptr);
    }
    Serial.println("EVENT sensor_fault reason=echo_timeout_or_out_of_range");
    printTelemetry();
    return;
  }

  distanceCm = measured;
  levelPct = distanceToLevel(distanceCm);

  if (state == DeviceState::FAULT) state = DeviceState::IDLE;

  if (!lowFood && levelPct < LOW_LEVEL_PCT) {
    lowFood = true;
    Serial.println("EVENT low_food_enter threshold_below_20_percent");
    publishEvent("low_food_enter", nullptr);
  } else if (lowFood && levelPct >= LOW_RECOVERY_PCT) {
    lowFood = false;
    Serial.println("EVENT low_food_recovered threshold_at_least_25_percent");
    publishEvent("low_food_recovered", nullptr);
  }

  printTelemetry();
}

void requestFeedLocal() {
  const char *gate = feedGate();
  if (gate) {
    Serial.print("ACTION rejected reason=");
    Serial.println(gate);
    return;
  }
  char localId[REQUEST_ID_MAX];
  localFeedSeq++;
  snprintf(localId, sizeof(localId), "local-%lu", localFeedSeq);
  markSeen(localId);
  startFeedCycle(localId, "local", false);
}

void updateFeeding(unsigned long nowMs) {
  if (state != DeviceState::FEEDING) return;
  if (nowMs - feedingStartedMs < FEED_OPEN_MS) return;

  feederServo.write(SERVO_CLOSED_DEG);
  state = sensorValid ? DeviceState::IDLE : DeviceState::FAULT;
  Serial.println("ACTION completed servo=closed note=control_cycle_only");
  if (activeRemote) {
    publishEvent("feed_completed", activeRequestId);
    publishAck(activeRequestId, "completed", "ok", false);
  } else {
    publishEvent("feed_completed", activeRequestId);
  }
  activeRequestId[0] = '\0';
  activeRemote = false;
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
  if (stableButton == LOW) requestFeedLocal();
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
  digitalWrite(FAULT_LED_PIN, state == DeviceState::FAULT ? HIGH : LOW);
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

  WiFi.mode(WIFI_STA);
  configTime(0, 0, "pool.ntp.org", "time.nist.gov");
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
  updateFeeding(nowMs);

  if (nowMs - lastSensorReadMs >= SENSOR_INTERVAL_MS) {
    lastSensorReadMs = nowMs;
    updateSensor();
  }

  ensureWifi();
  if (WiFi.status() == WL_CONNECTED) {
    ensureNtp();
    ensureMqtt();
    if (mqttReady()) {
      mqttClient.poll();
      if (nowMs - lastTelemetryMs >= TELEMETRY_INTERVAL_MS) {
        lastTelemetryMs = nowMs;
        publishTelemetry();
      }
    }
  }

  updateIndicators();
}
