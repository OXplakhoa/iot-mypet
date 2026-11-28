#include <ESP32Servo.h>

// Week 2 - Device Prototype
// ESP32 + HC-SR04 + servo + push button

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

void updateSensor() {
  float measured = 0.0f;
  sensorValid = readDistance(measured);

  if (!sensorValid) {
    if (state != DeviceState::FEEDING) state = DeviceState::FAULT;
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
  } else if (lowFood && levelPct >= LOW_RECOVERY_PCT) {
    lowFood = false;
    Serial.println("EVENT low_food_recovered threshold_at_least_25_percent");
  }

  printTelemetry();
}

void requestFeed() {
  if (state != DeviceState::IDLE) {
    Serial.print("ACTION rejected reason=device_not_idle state=");
    Serial.println(stateName(state));
    return;
  }
  if (!sensorValid) {
    Serial.println("ACTION rejected reason=sensor_invalid");
    return;
  }
  if (levelPct <= BLOCK_FEED_PCT) {
    Serial.println("ACTION rejected reason=food_level_at_or_below_5_percent");
    return;
  }

  feederServo.write(SERVO_OPEN_DEG);
  feedingStartedMs = millis();
  state = DeviceState::FEEDING;
  Serial.println("ACTION accepted servo=open cycle=week2-demo");
}

void updateFeeding(unsigned long nowMs) {
  if (state != DeviceState::FEEDING) return;
  if (nowMs - feedingStartedMs < FEED_OPEN_MS) return;

  feederServo.write(SERVO_CLOSED_DEG);
  state = sensorValid ? DeviceState::IDLE : DeviceState::FAULT;
  Serial.println("ACTION completed servo=closed note=control_cycle_only");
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
  if (stableButton == LOW) requestFeed();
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
    // Force an immediate sensor update instead of waiting for the next interval.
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

  Serial.println("IoT Pet Feeder - Week 2 Device Prototype");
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

  updateIndicators();
}
