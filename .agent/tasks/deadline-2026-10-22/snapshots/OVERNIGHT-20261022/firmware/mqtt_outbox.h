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
