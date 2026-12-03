#pragma once

#include <stdint.h>

namespace mypet {

// Small, pure retry gate used by the WiFi and MQTT paths. It deliberately has
// no Arduino dependency so the exact timestamp behavior can be host-tested.
//
// `shouldAttempt()` is true once, then false until `retryMs` has elapsed. The
// subtraction is uint32_t so a millis() rollover cannot stall retries.
class RetryGate {
 public:
  bool shouldAttempt(uint32_t nowMs, uint32_t retryMs) {
    if (attempted_ && (uint32_t)(nowMs - lastAttemptMs_) < retryMs) {
      return false;
    }
    attempted_ = true;
    lastAttemptMs_ = nowMs;
    return true;
  }

  void reset() {
    attempted_ = false;
    lastAttemptMs_ = 0;
  }

  bool attempted() const { return attempted_; }
  uint32_t lastAttemptMs() const { return lastAttemptMs_; }

 private:
  bool attempted_ = false;
  uint32_t lastAttemptMs_ = 0;
};

}  // namespace mypet
