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
inline unsigned diagReadsWhileOpen = 0;  // RSSI/heap/chip-temp reads while the gate is open
inline unsigned diagReads = 0;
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

// Wire stub modelling a PCA9685 at 0x40. Decodes channel-0 OFF-count writes into
// servoWrites (degrees) so the controller-level assertions keep their meaning.
inline struct WireStub {
  bool present = true;               // false: chip does not ACK
  unsigned nackNext = 0;             // next N transfers are NACKed (then ACK again)
  unsigned nacked = 0;               // transfers NACKed so far
  uint8_t rdReg = 0;                 // register selected for the next read
  uint8_t rdVal = 0;
  unsigned begins = 0;               // Wire.begin() calls
  unsigned pulseWrites = 0;          // channel-0 pulse register writes
  unsigned prescale = 0, mode1 = 0x11, mode2 = 0;
  unsigned lastOff = 0;
  std::vector<uint8_t> buf;
  uint8_t addr = 0;
  void begin(int, int) { ++begins; }
  void beginTransmission(uint8_t a) { addr = a; buf.clear(); }
  size_t write(uint8_t v) { buf.push_back(v); return 1; }
  // Chip reset / brown-out: configuration back to power-on defaults (asleep, 200 Hz).
  void resetChip() { mode1 = 0x11; mode2 = 0; prescale = 30; }
  size_t requestFrom(int a, int n) {
    if (!present || a != 0x40 || n != 1) return 0;
    rdVal = rdReg == 0x00 ? mode1 : rdReg == 0x01 ? mode2 : rdReg == 0xFE ? prescale : 0;
    return 1;
  }
  int read() { return rdVal; }
  uint8_t endTransmission(bool stop = true) {
    if (!present || addr != 0x40) return 2;
    if (nackNext > 0) { --nackNext; ++nacked; return 2; }
    if (!stop) { if (buf.size() == 1) rdReg = buf[0]; return 0; }
    if (buf.size() == 2) {
      if (buf[0] == 0x00) mode1 = buf[1];
      if (buf[0] == 0x01) mode2 = buf[1];
      if (buf[0] == 0xFE) prescale = buf[1];
    } else if (buf.size() == 5 && buf[0] == 0x06) {
      unsigned off = buf[3] | (buf[4] << 8);
      lastOff = off;
      ++pulseWrites;
      if (!(off & 0x1000)) {  // a real pulse (not the full-off bit)
        double us = off * 20000.0 / 4096.0;
        int deg = (int)((us - 500.0) * 180.0 / 2000.0 + 0.5);
        servoOpen = deg != 0;
        servoWrites.push_back({clockMs, deg});
      }
    }
    return 0;
  }
} Wire;

inline void diagRead() { ++diagReads; if (servoOpen) ++diagReadsWhileOpen; }
inline float temperatureRead() { diagRead(); return 41.26f; }
inline struct {
  uint32_t getFreeHeap() const { diagRead(); return 234567; }
} ESP;

inline struct {
  bool online = true;
  void mode(int) {}
  int status() const { return online ? WL_CONNECTED : 0; }
  int RSSI() const { diagRead(); return -67; }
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
