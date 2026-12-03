// servo_once.ino — thử servo MG90S qua PCA9685 kênh 0, CHỈ khi nhận lệnh qua Serial.
// Khởi động: không phát xung nào (servo thả lỏng, không tự quay).
// Lệnh Serial (115200): 'f' = đóng 0° -> mở 90° trong 1 s -> đóng 0°, một lần.
//                      'x' = tắt xung (thả servo).
// Không dùng thư viện ngoài; ghi thẳng thanh ghi PCA9685. Không Wi-Fi.
#include <Arduino.h>
#include <Wire.h>

const uint8_t PCA = 0x40, CH = 0;
const uint16_t US_MIN = 500, US_MAX = 2500;   // giống Code.ino

void reg(uint8_t r, uint8_t v) { Wire.beginTransmission(PCA); Wire.write(r); Wire.write(v); Wire.endTransmission(); }
void setPulse(uint16_t on, uint16_t off) {
  Wire.beginTransmission(PCA); Wire.write(0x06 + 4 * CH);
  Wire.write(on & 0xFF); Wire.write(on >> 8); Wire.write(off & 0xFF); Wire.write(off >> 8);
  Wire.endTransmission();
}
void angle(int deg) {
  deg = constrain(deg, 0, 180);
  uint32_t us = US_MIN + (uint32_t)(US_MAX - US_MIN) * deg / 180;
  setPulse(0, us * 4096UL / 20000UL);
  Serial.printf("servo -> %d do (%lu us)\n", deg, (unsigned long)us);
}
void release() { setPulse(0, 0x1000); Serial.println("servo tha long (khong xung)"); }  // full-off bit

void setup() {
  Serial.begin(115200);
  Wire.begin(21, 22);
  delay(500);
  reg(0x00, 0x10);            // MODE1: sleep để đặt tần số
  reg(0xFE, 121);             // prescale cho 50 Hz (25 MHz / (4096*50) - 1)
  reg(0x00, 0x20);            // thức dậy, auto-increment
  delay(5);
  reg(0x01, 0x04);            // MODE2: totem-pole
  release();                  // bảo đảm kênh 0 tắt khi khởi động
  Serial.println("===== SERVO ONCE: gui 'f' de thu, 'x' de tha =====");
}

void loop() {
  if (!Serial.available()) return;
  char c = Serial.read();
  if (c == 'f') {
    Serial.println("BAT DAU THU");
    angle(0);  delay(700);
    angle(90); delay(1000);
    angle(0);  delay(700);
    release();
    Serial.println("XONG");
  } else if (c == 'x') {
    release();
  }
}
