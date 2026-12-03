// pin_check.ino — tìm chân thật của HC-SR04 và PCA9685 mà KHÔNG quay servo.
// Nạp bằng PlatformIO/Arduino (board "ESP32 Dev Module"), Serial 115200.
// Không gửi lệnh nào tới PCA9685 (chỉ dò địa chỉ I2C), không dùng Wi-Fi.
//
// Vòng 2: quét mọi cặp chân an toàn. Mỗi lần chỉ phát xung 10 µs trên một chân
// TRIG ứng viên, rồi nghe tất cả chân ECHO ứng viên. Bỏ qua chân flash (6–11),
// UART (1, 3), I2C (21, 22) và chân strapping nhạy (0, 2, 12, 15).

#include <Arduino.h>
#include <Wire.h>

const uint8_t TRIG_CAND[] = {4, 5, 13, 14, 16, 17, 18, 19, 23, 25, 26, 27, 32, 33};
const uint8_t ECHO_CAND[] = {4, 5, 13, 14, 16, 17, 18, 19, 23, 25, 26, 27, 32, 33, 34, 35, 36, 39};

void scanI2C() {
  Wire.begin(21, 22);
  Serial.print("I2C SDA=21 SCL=22: ");
  int found = 0;
  for (uint8_t a = 1; a < 127; a++) {
    Wire.beginTransmission(a);
    if (Wire.endTransmission() == 0) { Serial.printf("0x%02X ", a); found++; }
  }
  Serial.println(found ? "" : "khong thay thiet bi nao");
}

// Phát xung trên `trig`, đo xung HIGH trên `echo`. Trả về µs, 0 nếu không có.
unsigned long ping(uint8_t trig, uint8_t echo) {
  pinMode(echo, INPUT);
  pinMode(trig, OUTPUT);
  digitalWrite(trig, LOW);
  delayMicroseconds(4);
  digitalWrite(trig, HIGH);
  delayMicroseconds(10);
  digitalWrite(trig, LOW);
  unsigned long us = pulseIn(echo, HIGH, 25000);
  pinMode(trig, INPUT);
  return us;
}

void setup() {
  Serial.begin(115200);
  delay(1500);
  Serial.println("\n===== PIN CHECK v2 (servo KHONG quay) =====");
  scanI2C();
}

void loop() {
  Serial.println("--- quet cap TRIG/ECHO (dua tay truoc cam bien) ---");
  int hits = 0;
  for (uint8_t t : TRIG_CAND) {
    for (uint8_t e : ECHO_CAND) {
      if (e == t) continue;
      unsigned long us = ping(t, e);
      if (us > 0) {
        Serial.printf("CO XUNG: TRIG=%u ECHO=%u -> %.1f cm\n", t, e, us / 58.2f);
        hits++;
      }
      delay(30);  // để sóng siêu âm cũ tắt hẳn
    }
  }
  if (!hits) Serial.println("Khong cap nao co xung ECHO");
  delay(1000);
}
