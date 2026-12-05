#pragma once
// feed_controller.h — portable feed-control core for IoT MyPet #27.
//
// WHY THIS FILE EXISTS: the time-critical path (servo open -> servo close) must be
// verifiable WITHOUT Wokwi. Everything that decides *when* the servo closes and
// *whether* a command may actuate lives here, free of Arduino/ESP32 headers, so
// the same code can be compiled and driven on the host by
// evidence/W07/test-firmware.cpp with stubs.
//
// RULES ENFORCED HERE (see FINDING_CLOSURE.md):
//   F-04  a sensor fault during FEEDING must NOT cancel the cycle: the W2 guard
//         (`state != FEEDING` before switching to FAULT) is preserved, so the
//         servo is still closed at the deadline.
//   F-05  the controller NEVER performs transport work. ACKs/events are handed to
//         the caller through hooks, which only ENQUEUE them (mqtt_outbox.h).
//         Nothing blocking happens between servo open and servo close.
//   F-17  tick() is pure computation (no socket, no delay): the close deadline is
//         therefore not delayed by network state.
//   F-22  issuedAt/ttlMs must be JSON integers (no float truncation), in range.
//   F-26  the requestId of a `no_time_sync` rejection is NOT consumed, so the same
//         id may be re-submitted once the clock is synced.
//
// DEDUP / REJECTION CONTRACT (explicit, RAM-only):
//   * The dedup ring holds the last 20 requestIds that reached a decision.
//   * A requestId is REMEMBERED when the command was accepted, expired, or
//     rejected by a device gate (device_not_idle / sensor_invalid / low food).
//   * A requestId is NOT remembered when the payload is malformed (the id is not
//     usable) or when the device clock was not synced (transient device state).
//   * The ring lives in RAM: a reboot clears it. The command TTL (max 120 s)
//     bounds the exposure, because a replay after a reboot is rejected as
//     expired rather than actuated.

#include <stdint.h>
#include <stddef.h>
#include <string.h>

namespace mypet {

enum class DeviceState : uint8_t { IDLE, FEEDING, FAULT };

// Reason strings are part of the MQTT contract (ACK payload "reason").
namespace reason {
inline constexpr const char* kMalformed = "malformed";
inline constexpr const char* kDuplicate = "duplicate";
inline constexpr const char* kNoTimeSync = "no_time_sync";
inline constexpr const char* kExpired = "expired";
inline constexpr const char* kDeviceNotIdle = "device_not_idle";
inline constexpr const char* kSensorInvalid = "sensor_invalid";
inline constexpr const char* kFoodLevelBlocked = "food_level_at_or_below_5_percent";
inline constexpr const char* kServoWriteFailed = "servo_write_failed";
inline constexpr const char* kOk = "ok";
}  // namespace reason

// Numeric type of a JSON field, kept explicit so that the parser layer can
// refuse floats/strings instead of truncating them (F-22).
enum class NumType : uint8_t { kMissing, kInt, kFloat, kString, kOther };

struct NumValue {
  NumType type = NumType::kMissing;
  int64_t i = 0;
  double f = 0.0;
  bool isInteger() const { return type == NumType::kInt; }
  bool isPresent() const { return type != NumType::kMissing; }
};

// Callbacks supplied by the firmware (or by the host test stubs).
struct ControllerHooks {
  // Returns false when the actuator write was not ACKed (gate state unknown).
  bool (*servoWrite)(int deg) = nullptr;
  void (*emitEvent)(const char* event, const char* requestId) = nullptr;
  void (*emitAck)(const char* requestId, const char* status, const char* reason,
                  bool duplicate) = nullptr;
  void (*log)(const char* line) = nullptr;
};

class FeedController {
 public:
  static constexpr int kRequestIdMax = 48;   // including the NUL terminator
  static constexpr int kDedupSize = 20;
  static constexpr int kServoClosedDeg = 0;
  static constexpr int kServoOpenDeg = 90;
  static constexpr int64_t kTtlDefaultMs = 30000;
  static constexpr int64_t kTtlMaxMs = 120000;
  static constexpr int64_t kClockSkewToleranceMs = 5000;
  static constexpr float kBlockFeedPct = 5.0f;

  void begin(const ControllerHooks& hooks, uint32_t feedOpenMs) {
    hooks_ = hooks;
    feedOpenMs_ = feedOpenMs;
    state_ = DeviceState::IDLE;
    seenCount_ = 0;
    seenPos_ = 0;
    activeRemote_ = false;
    activeRequestId_[0] = '\0';
  }

  void setSensorSample(bool valid, float levelPct) {
    sensorValid_ = valid;
    if (valid) levelPct_ = levelPct;
    if (!valid) {
      // F-04: keep FEEDING so the running cycle still closes the servo.
      // The fault is still reported once per fault episode (W2 behaviour).
      if (state_ != DeviceState::FEEDING) {
        if (state_ != DeviceState::FAULT) state_ = DeviceState::FAULT;
      }
      if (!faultReported_) {
        faultReported_ = true;
        if (hooks_.emitEvent) hooks_.emitEvent("sensor_fault", nullptr);
      }
      return;
    }
    faultReported_ = false;
    if (state_ == DeviceState::FAULT) state_ = DeviceState::IDLE;
  }

  // ---- command evaluation -------------------------------------------------
  // Returns "" when the command was accepted (a feed cycle was started),
  // otherwise the contract reason string of the rejection.
  const char* handleCommand(const char* requestId, const char* action,
                            const NumValue& issuedAt, const NumValue& ttlMs,
                            bool timeSynced, int64_t nowEpochMs, uint32_t nowMs) {
    if (!isValidRequestId(requestId)) {
      log("CMD malformed_fields_or_types");
      if (hooks_.emitAck) hooks_.emitAck("", "rejected", reason::kMalformed, false);
      return reason::kMalformed;
    }
    if (action == nullptr || strcmp(action, "feed") != 0) {
      log("CMD malformed_fields_or_types");
      if (hooks_.emitAck) hooks_.emitAck(requestId, "rejected", reason::kMalformed, false);
      return reason::kMalformed;
    }
    // F-22: issuedAt and ttlMs must be JSON integers. A float is NOT truncated.
    if (!issuedAt.isInteger() || (ttlMs.isPresent() && !ttlMs.isInteger())) {
      log("CMD malformed_fields_or_types");
      if (hooks_.emitAck) hooks_.emitAck(requestId, "rejected", reason::kMalformed, false);
      return reason::kMalformed;
    }
    const int64_t issued = issuedAt.i;
    const int64_t ttl = ttlMs.isPresent() ? ttlMs.i : kTtlDefaultMs;
    if (issued <= 0 || ttl <= 0 || ttl > kTtlMaxMs) {
      log("CMD malformed_range");
      if (hooks_.emitAck) hooks_.emitAck(requestId, "rejected", reason::kMalformed, false);
      return reason::kMalformed;
    }
    if (isDuplicate(requestId)) {
      log("CMD duplicate ignored");
      if (hooks_.emitAck) hooks_.emitAck(requestId, "rejected", reason::kDuplicate, true);
      return reason::kDuplicate;
    }
    if (!timeSynced) {
      // No clock -> freshness and TLS validity cannot be checked. Fail closed.
      // F-26: the requestId is NOT consumed, so it can be retried after sync.
      log("CMD no_time_sync");
      if (hooks_.emitAck) hooks_.emitAck(requestId, "rejected", reason::kNoTimeSync, false);
      return reason::kNoTimeSync;
    }
    const int64_t age = nowEpochMs - issued;
    if (age < -kClockSkewToleranceMs || age > ttl) {
      remember(requestId);
      log("CMD expired");
      if (hooks_.emitAck) hooks_.emitAck(requestId, "rejected", reason::kExpired, false);
      return reason::kExpired;
    }
    const char* gate = feedGate();
    if (gate != nullptr) {
      remember(requestId);
      log("ACTION rejected");
      if (hooks_.emitAck) hooks_.emitAck(requestId, "rejected", gate, false);
      return gate;
    }
    remember(requestId);
    if (!startCycle(requestId, true, nowMs)) return reason::kServoWriteFailed;
    return "";
  }

  // Local (button) feed: not a remote command, so no TTL/clock requirement.
  bool requestFeedLocal(const char* localRequestId, uint32_t nowMs) {
    const char* gate = feedGate();
    if (gate != nullptr) {
      log("ACTION rejected");
      return false;
    }
    remember(localRequestId);
    return startCycle(localRequestId, false, nowMs);
  }

  // ---- cycle --------------------------------------------------------------
  bool startCycle(const char* requestId, bool remote, uint32_t nowMs) {
    strncpy(activeRequestId_, requestId, kRequestIdMax - 1);
    activeRequestId_[kRequestIdMax - 1] = '\0';
    activeRemote_ = remote;
    // The "accepted" ACK is emitted BEFORE the servo opens, so that the whole
    // open->close window contains no ACK/event work at all (F-05).
    if (remote && hooks_.emitAck) {
      hooks_.emitAck(activeRequestId_, "accepted", reason::kOk, false);
    }
    if (hooks_.servoWrite && !hooks_.servoWrite(kServoOpenDeg)) {
      // The open write was not ACKed: no cycle, FAULT, never "completed".
      // The firmware hook keeps retrying the close until it is ACKed.
      state_ = DeviceState::FAULT;
      log("ACTION failed servo_write_failed");
      if (remote && hooks_.emitAck) {
        hooks_.emitAck(activeRequestId_, "rejected", reason::kServoWriteFailed, false);
      }
      activeRequestId_[0] = '\0';
      activeRemote_ = false;
      return false;
    }
    feedingStartedMs_ = nowMs;
    lastTickMs_ = nowMs;
    state_ = DeviceState::FEEDING;
    log("ACTION accepted servo=open");
    return true;
  }

  // Pure timing step: closes the servo exactly once, at the deadline.
  // Returns true when the servo was closed by this call.
  bool tick(uint32_t nowMs) {
    lastTickMs_ = nowMs;
    if (state_ != DeviceState::FEEDING) return false;
    if (nowMs - feedingStartedMs_ < feedOpenMs_) return false;
    if (hooks_.servoWrite && !hooks_.servoWrite(kServoClosedDeg)) {
      // Close not ACKed: gate state unknown -> FAULT, no completed/feed_completed.
      state_ = DeviceState::FAULT;
      log("ACTION failed servo_write_failed");
      if (activeRemote_ && hooks_.emitAck) {
        hooks_.emitAck(activeRequestId_, "rejected", reason::kServoWriteFailed, false);
      }
      activeRequestId_[0] = '\0';
      activeRemote_ = false;
      return false;
    }
    state_ = sensorValid_ ? DeviceState::IDLE : DeviceState::FAULT;
    log("ACTION completed servo=closed");
    if (hooks_.emitEvent) hooks_.emitEvent("feed_completed", activeRequestId_);
    if (activeRemote_ && hooks_.emitAck) {
      hooks_.emitAck(activeRequestId_, "completed", reason::kOk, false);
    }
    activeRequestId_[0] = '\0';
    activeRemote_ = false;
    return true;
  }

  // ---- accessors ----------------------------------------------------------
  DeviceState state() const { return state_; }
  bool sensorValid() const { return sensorValid_; }
  float levelPct() const { return levelPct_; }
  bool activeRemote() const { return activeRemote_; }
  const char* activeRequestId() const { return activeRequestId_; }
  uint32_t feedingStartedMs() const { return feedingStartedMs_; }
  uint32_t feedOpenMs() const { return feedOpenMs_; }
  int seenCount() const { return seenCount_; }

  bool isDuplicate(const char* requestId) const {
    if (requestId == nullptr || requestId[0] == '\0') return false;
    for (int i = 0; i < seenCount_; i++) {
      if (strncmp(seenIds_[i], requestId, kRequestIdMax) == 0) return true;
    }
    return false;
  }

  // A requestId must be 1..47 printable characters from a safe set. The set is
  // deliberately narrow: the id is copied verbatim into the JSON ACK payload,
  // so a quote or a control character would corrupt the message.
  static bool isValidRequestId(const char* requestId) {
    if (requestId == nullptr) return false;
    const size_t len = strlen(requestId);
    if (len == 0 || len >= static_cast<size_t>(kRequestIdMax)) return false;
    for (size_t i = 0; i < len; i++) {
      const char c = requestId[i];
      const bool ok = (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') ||
                      (c >= '0' && c <= '9') || c == '-' || c == '_' || c == '.' ||
                      c == ':';
      if (!ok) return false;
    }
    return true;
  }

 private:
  const char* feedGate() const {
    if (state_ != DeviceState::IDLE) return reason::kDeviceNotIdle;
    if (!sensorValid_) return reason::kSensorInvalid;
    if (levelPct_ <= kBlockFeedPct) return reason::kFoodLevelBlocked;
    return nullptr;
  }

  void remember(const char* requestId) {
    if (requestId == nullptr || requestId[0] == '\0') return;
    strncpy(seenIds_[seenPos_], requestId, kRequestIdMax - 1);
    seenIds_[seenPos_][kRequestIdMax - 1] = '\0';
    seenPos_ = (seenPos_ + 1) % kDedupSize;
    if (seenCount_ < kDedupSize) seenCount_++;
  }

  void log(const char* line) {
    if (hooks_.log) hooks_.log(line);
  }

  ControllerHooks hooks_{};
  uint32_t feedOpenMs_ = 800;
  uint32_t feedingStartedMs_ = 0;
  uint32_t lastTickMs_ = 0;
  DeviceState state_ = DeviceState::IDLE;
  bool sensorValid_ = false;
  bool faultReported_ = false;
  float levelPct_ = 0.0f;
  bool activeRemote_ = false;
  char activeRequestId_[kRequestIdMax] = {0};
  char seenIds_[kDedupSize][kRequestIdMax] = {{0}};
  int seenCount_ = 0;
  int seenPos_ = 0;
};

}  // namespace mypet
