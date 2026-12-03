// sonar_live.ino — đo HC-SR04 liên tục trên chân đã dò được (TRIG 27, ECHO 5).
// Không gửi lệnh nào tới PCA9685/servo, không dùng Wi-Fi.
#include <Arduino.h>
const uint8_t TRIG = 27, ECHO = 5;
void setup() {
  Serial.begin(115200);
  pinMode(TRIG, OUTPUT); pinMode(ECHO, INPUT); digitalWrite(TRIG, LOW);
  delay(1000); Serial.println("\n===== SONAR LIVE TRIG=27 ECHO=5 =====");
}
void loop() {
  digitalWrite(TRIG, LOW); delayMicroseconds(4);
  digitalWrite(TRIG, HIGH); delayMicroseconds(10); digitalWrite(TRIG, LOW);
  unsigned long us = pulseIn(ECHO, HIGH, 30000);
  if (us == 0) Serial.println("cm=-1");
  else Serial.printf("cm=%.1f\n", us / 58.2f);
  delay(250);
}
