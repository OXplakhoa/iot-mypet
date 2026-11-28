#pragma once
// cmd_parser.h — MQTT command payload parsing for IoT MyPet #27.
//
// Portable (ArduinoJson only, no ESP32 headers) so that the host regression test
// exercises the SAME parsing and validation code as the firmware.
//
// F-22 (strict numeric validation):
//   * issuedAt and ttlMs must be JSON integers. A float is REJECTED, never
//     truncated (the previous code cast 2.5 -> 2 ms and called it valid).
//   * A number that does not fit in int64_t is rejected.
//   * A missing ttlMs means "use the contract default (30 s)".
//   * A missing issuedAt is malformed: without it the age cannot be computed.
//   * requestId must be 1..47 characters of [A-Za-z0-9._:-] — it is copied
//     verbatim into the JSON ACK, so quotes/control characters are refused.

#include <ArduinoJson.h>

#include "feed_controller.h"

namespace mypet {

struct ParsedCommand {
  bool jsonOk = false;
  bool requestIdOk = false;
  bool actionOk = false;
  char requestId[FeedController::kRequestIdMax] = {0};
  NumValue issuedAt;
  NumValue ttlMs;
};

inline NumValue toNumValue(JsonVariantConst value) {
  NumValue out;
  if (value.isNull()) {
    out.type = NumType::kMissing;
    return out;
  }
  if (value.is<int64_t>()) {
    out.type = NumType::kInt;
    out.i = value.as<int64_t>();
    return out;
  }
  if (value.is<double>()) {
    out.type = NumType::kFloat;
    out.f = value.as<double>();
    return out;
  }
  out.type = NumType::kOther;
  return out;
}

inline ParsedCommand parseCommand(const char* payload) {
  ParsedCommand parsed;
  if (payload == nullptr) return parsed;
  JsonDocument doc;
  if (deserializeJson(doc, payload)) {
    parsed.jsonOk = false;
    return parsed;
  }
  parsed.jsonOk = true;

  const char* requestId = doc["requestId"];
  if (requestId != nullptr) {
    const size_t len = strlen(requestId);
    if (len < static_cast<size_t>(FeedController::kRequestIdMax)) {
      memcpy(parsed.requestId, requestId, len + 1);
      parsed.requestIdOk = FeedController::isValidRequestId(requestId);
    } else {
      parsed.requestIdOk = false;  // too long: refused without copying
    }
  }

  const char* action = doc["action"];
  parsed.actionOk = (action != nullptr && strcmp(action, "feed") == 0);

  parsed.issuedAt = toNumValue(doc["issuedAt"]);
  parsed.ttlMs = toNumValue(doc["ttlMs"]);
  return parsed;
}

}  // namespace mypet
