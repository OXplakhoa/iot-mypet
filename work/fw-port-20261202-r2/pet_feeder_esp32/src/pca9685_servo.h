#pragma once
// Servo on PCA9685 channel 0 using only Wire (direct register writes).
// Ported from firmware/tools/servo_once/servo_once.ino (verified on the board 02/12/2026).
//   MODE1 sleep -> PRESCALE 121 (50 Hz) -> wake + auto-increment -> MODE2 totem-pole.
// Nothing is driven until begin() succeeds AND the caller writes an angle:
// begin() only configures the chip, it never emits a pulse on the channel
// (the channel is forced full-off first).
#include <Wire.h>
#include <stdint.h>

namespace mypet {

constexpr uint8_t kPcaAddr = 0x40;
constexpr uint8_t kPcaChannel = 0;
constexpr uint16_t kServoUsMin = 500;
constexpr uint16_t kServoUsMax = 2500;
constexpr uint32_t kServoPeriodUs = 20000;  // 50 Hz

// OFF tick count (of 4096) for a pulse of angle `deg` (clamped to 0..180).
// 0 deg -> 102, 90 deg -> 307, 180 deg -> 512.
inline uint16_t pcaPulseCount(int deg) {
  if (deg < 0) deg = 0;
  if (deg > 180) deg = 180;
  const uint32_t us = kServoUsMin + (uint32_t)(kServoUsMax - kServoUsMin) * (uint32_t)deg / 180UL;
  return (uint16_t)(us * 4096UL / kServoPeriodUs);
}

class Pca9685Servo {
 public:
  // Probe + configure. Returns true only if every transfer was ACKed.
  // closedDeg < 0: the channel is set full-off (no pulse). closedDeg >= 0:
  // the final transfer drives that angle directly (no full-off first), so the
  // gate is never released on recovery.
  bool begin(int closedDeg = -1) {
    ok_ = false;
    Wire.beginTransmission(kPcaAddr);
    if (Wire.endTransmission() != 0) return false;  // no ACK: chip absent
    bool good = writeReg(0x00, 0x10);   // MODE1: sleep to set the frequency
    good &= writeReg(0xFE, 121);        // PRESCALE: 25 MHz / (4096 * 50) - 1
    good &= writeReg(0x00, 0x20);       // wake, auto-increment
    delay(5);
    good &= writeReg(0x01, 0x04);       // MODE2: totem-pole
    good &= writePulse(0, closedDeg < 0 ? 0x1000 : pcaPulseCount(closedDeg));
    ok_ = good;
    return ok_;
  }

  // Hold `deg` (PWM keeps running; the servo is never released). Fast path.
  bool write(int deg) {
    if (!ok_) return false;
    if (!writePulse(0, pcaPulseCount(deg))) ok_ = false;
    return ok_;
  }

  // Re-assert `deg` even after an earlier failure: if the chip lost its
  // configuration (reset / brown-out) it is re-initialised and `deg` driven in
  // the final transfer; otherwise only the pulse register is rewritten.
  bool hold(int deg) {
    uint8_t mode1 = 0, prescale = 0;
    if (readReg(0x00, mode1) && readReg(0xFE, prescale) && !(mode1 & 0x10) && prescale == 121) {
      ok_ = writePulse(0, pcaPulseCount(deg));
      return ok_;
    }
    return begin(deg);
  }

  bool ok() const { return ok_; }

 private:
  static bool readReg(uint8_t reg, uint8_t &value) {
    Wire.beginTransmission(kPcaAddr);
    Wire.write(reg);
    if (Wire.endTransmission(false) != 0) return false;
    if (Wire.requestFrom((int)kPcaAddr, 1) != 1) return false;
    value = (uint8_t)Wire.read();
    return true;
  }
  static bool writeReg(uint8_t reg, uint8_t value) {
    Wire.beginTransmission(kPcaAddr);
    Wire.write(reg);
    Wire.write(value);
    return Wire.endTransmission() == 0;
  }
  static bool writePulse(uint16_t on, uint16_t off) {
    Wire.beginTransmission(kPcaAddr);
    Wire.write((uint8_t)(0x06 + 4 * kPcaChannel));
    Wire.write((uint8_t)(on & 0xFF));
    Wire.write((uint8_t)(on >> 8));
    Wire.write((uint8_t)(off & 0xFF));
    Wire.write((uint8_t)(off >> 8));
    return Wire.endTransmission() == 0;
  }
  bool ok_ = false;
};

}  // namespace mypet
