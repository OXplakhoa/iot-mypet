#pragma once
// mqtt_outbox.h — bounded, allocation-free outbound queue.
//
// WHY: publishing with QoS 1 blocks (ArduinoMqttClient::endMessage waits for the
// PUBACK up to `connectionTimeout`, and it calls poll() while waiting). Doing that
// inside the MQTT message callback — i.e. between "servo open" and "servo closed" —
// was the F-05 defect (it also re-entered poll() from within a callback).
//
// With this queue the callback only COPIES a message into RAM. The transport work
// happens later, in the main loop, outside any feed cycle. The same class is used
// by the host regression test, so the ordering guarantee is verified there.
//
// ---------------------------------------------------------------------------
// SATURATION POLICY (P3-1) — DOCUMENTED, NOT REDESIGNED
// ---------------------------------------------------------------------------
// The queue is BOUNDED: `Capacity` is a template parameter; the firmware
// instantiates it with OUTBOX_CAPACITY = 8 (firmware/pet_feeder_esp32/src/main.cpp).
//
// The drop policy is DROP-NEWEST: when the queue is full the NEW message is
// discarded WHOLE — it is never truncated, never partially written and never
// queued "as far as it fits". The drop is counted by dropped() and the firmware
// logs it as `OUTBOX full dropped topic=...` (main.cpp, queueMessage).
//
// There is NO PRIORITY between message classes. A terminal message
// (`ack` / `completed` / `rejected`) can therefore be dropped exactly like a
// telemetry message; at the receiver the two are indistinguishable.
//
// END-TO-END MEANING of a dropped terminal ACK: the device DID act (the servo
// cycle ran) but the flow never learns the outcome. The flow therefore treats
// that request as an UNKNOWN outcome after its timeout — never as a failure,
// never as a success, and never as an automatic retry. The operator resolves
// the unknown outcome EXPLICITLY (dashboard: pick the requestId and confirm the
// physical check); the resolution is recorded as `resolved_unknown`, which is
// still an unknown outcome and never a completion.
//
// The timing guarantee is UNAFFECTED by this policy: the outbox is a RAM copy
// only, and it is drained in the main loop OUTSIDE the feed window (poll() is
// skipped while state() != FEEDING), so there is NO network activity between
// "servo open" and "servo closed".
//
// No behaviour is changed by this policy: no priority eviction, no per-class
// slots, no changed drop order. Any of those would require a firmware rebuild
// and a new firmware regression.

#include <stdint.h>
#include <stddef.h>
#include <string.h>

namespace mypet {

template <int Capacity, int TopicLen, int PayloadLen>
class MqttOutbox {
 public:
  struct Item {
    char topic[TopicLen];
    char payload[PayloadLen];
    bool retain;
    uint8_t qos;
  };

  // Returns false when the queue is full (the message is DROPPED, never
  // partially written) or when the payload does not fit.
  //
  // SATURATION POLICY (see the header comment for the full statement):
  // drop-newest, counted in dropped(), logged by the firmware as
  // `OUTBOX full dropped topic=...`, and with NO priority between message
  // classes — a terminal ack/completed/rejected can be dropped exactly like a
  // telemetry message. The flow then treats the request as an UNKNOWN outcome
  // (never a failure, never a success, never an auto-retry) and the operator
  // resolves it explicitly.
  bool enqueue(const char* topic, const char* payload, bool retain, uint8_t qos) {
    if (topic == nullptr || payload == nullptr) return false;
    const size_t tlen = strlen(topic);
    const size_t plen = strlen(payload);
    if (tlen == 0 || tlen >= static_cast<size_t>(TopicLen)) return false;
    if (plen >= static_cast<size_t>(PayloadLen)) return false;
    if (count_ >= Capacity) {
      dropped_++;
      return false;
    }
    Item& item = items_[head_];
    memcpy(item.topic, topic, tlen + 1);
    memcpy(item.payload, payload, plen + 1);
    item.retain = retain;
    item.qos = qos;
    head_ = (head_ + 1) % Capacity;
    count_++;
    return true;
  }

  bool peek(Item& out) const {
    if (count_ == 0) return false;
    out = items_[tail_];
    return true;
  }

  void pop() {
    if (count_ == 0) return;
    tail_ = (tail_ + 1) % Capacity;
    count_--;
  }

  int count() const { return count_; }
  bool empty() const { return count_ == 0; }
  uint32_t dropped() const { return dropped_; }
  void clear() {
    head_ = 0;
    tail_ = 0;
    count_ = 0;
  }

 private:
  Item items_[Capacity];
  int head_ = 0;
  int tail_ = 0;
  int count_ = 0;
  uint32_t dropped_ = 0;
};

}  // namespace mypet
