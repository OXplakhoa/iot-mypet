#pragma once

#include <cstdint>
#include <cstdio>
#include <ctime>
#include <string>
#include <utility>
#include <vector>

constexpr int LOW = 0, HIGH = 1, OUTPUT = 1, INPUT = 0, INPUT_PULLUP = 2;
constexpr int WL_CONNECTED = 3, WIFI_STA = 1;
using String = std::string;

inline unsigned long clockMs = 0;
inline time_t epochSec = 1800000000;
inline bool servoOpen = false;
inline unsigned networkWhileOpen = 0;
inline std::vector<std::pair<unsigned long, int>> servoWrites;

inline unsigned long millis() { return clockMs; }
inline time_t hostTime(time_t* out) { return *out = epochSec; }
inline void delay(unsigned long) {}
inline void delayMicroseconds(unsigned long) {}
inline void pinMode(int, int) {}
inline void digitalWrite(int, int) {}
inline int digitalRead(int) { return HIGH; }
inline unsigned long pulseIn(int, int, unsigned long) { return 580; }
inline void configTime(int, int, const char*, const char*) {}

inline void networkCall() {
  if (servoOpen) ++networkWhileOpen;
}

inline struct {
  void begin(int) {}
  template<class T> void print(T) {}
  template<class T> void println(T) {}
  int available() const { return 0; }
  int read() { return -1; }
} Serial;

class Servo {
 public:
  void setPeriodHertz(int) {}
  void attach(int, int, int) {}
  void write(int position) {
    servoOpen = position != 0;
    servoWrites.push_back({clockMs, position});
  }
};

inline struct {
  bool online = true;
  void mode(int) {}
  int status() const { return online ? WL_CONNECTED : 0; }
  void begin(const char*, const char*) { networkCall(); }
} WiFi;

class WiFiClientSecure {
 public:
  void setCACert(const char*) {}
  void setHandshakeTimeout(int) {}
  void setTimeout(int) {}
};

class MqttClient {
 public:
  explicit MqttClient(WiFiClientSecure&) {}
  bool online = true;
  bool canConnect = true;
  unsigned long pubAckDelayMs = 0;
  std::string commandAtPoll;
  std::vector<std::string> moreCommandsAtPoll;
  std::string commandAtPublish;
  std::string commandAtSubscribe;
  std::vector<std::pair<std::string, std::string>> sent;

  bool connected() const { networkCall(); return online; }
  void setId(const char*) {}
  void setUsernamePassword(const char*, const char*) {}
  void beginWill(const char*, int, bool, int) {}
  void endWill() {}
  bool connect(const char*, uint16_t) {
    networkCall();
    return online = canConnect;
  }
  int connectError() const { return 0; }
  void subscribe(const char*, int) {
    networkCall();
    receive(commandAtSubscribe);
  }
  void onMessage(void (*callback)(int)) { onMessage_ = callback; }
  void setKeepAliveInterval(unsigned long) {}
  void setConnectionTimeout(unsigned long) {}
  void poll() {
    networkCall();
    receive(commandAtPoll);
    for (auto& command : moreCommandsAtPoll) receive(command);
    moreCommandsAtPoll.clear();
  }
  void beginMessage(const char* topic, bool, int) {
    networkCall();
    txTopic_ = topic;
  }
  void print(const char* payload) { txPayload_ = payload; }
  int endMessage() {
    networkCall();
    receive(commandAtPublish);  // ArduinoMqttClient polls while waiting for PUBACK.
    networkCall();             // Represents the library continuing the wait after the callback.
    clockMs += pubAckDelayMs;
    sent.push_back({txTopic_, txPayload_});
    return 1;
  }
  const char* messageTopic() const { return "iotmypet27/feeder01/cmd"; }
  int messageRetain() const { return 0; }
  int available() const { return rxIndex_ < rxPayload_.size(); }
  char read() { return rxPayload_[rxIndex_++]; }

 private:
  void receive(std::string& slot) {
    if (slot.empty()) return;
    rxPayload_ = std::exchange(slot, "");
    rxIndex_ = 0;
    onMessage_(static_cast<int>(rxPayload_.size()));
    networkCall();  // Model network I/O before the outer poll/subscribe returns.
  }

  void (*onMessage_)(int) = nullptr;
  std::string txTopic_, txPayload_, rxPayload_;
  std::size_t rxIndex_ = 0;
};
