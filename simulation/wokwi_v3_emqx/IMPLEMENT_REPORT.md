# IMPLEMENT report: Wokwi v3 EMQX (04/12/2026)

Slice: simulation/wokwi_v3_emqx/, derived from work/fw-port-20261203-r3 (copied, unmodified headers).
Changes vs r3 (main.cpp -> sketch.ino): compile switch MYPET_SIM_DIRECT_SERVO (ESP32Servo on GPIO23 instead of
PCA9685); Wi-Fi hard-coded Wokwi-GUEST/""/channel 6 (no Wi-Fi secrets); MQTT client id feeder01-wokwi-<rand16> instead
of fixed iotmypet27-feeder01; fw "r3-20261203-wokwi"; extra boot Serial lines; Wire.begin only on PCA path.
Everything else (protocol, controller, outbox, parser, retry) identical.
Build: PlatformIO esp32dev, espressif32 7.1.3, scratch copy with dummy secrets (deleted).
  RAM 15.4% (50316 B), Flash 71.2% (933481 B); with SIM_DIRECT_SERVO=0: RAM 15.4%, Flash 71.5%.
Host tests (r3 run-fw-port-tests.py, unchanged headers): 133 pass, 0 fail.
Not verified: actual Wokwi run (CLI quota exhausted; web editor not driven), TLS handshake against EMQX from Wokwi,
Wokwi's own Arduino-ESP32 core version vs the PlatformIO one, diagram.json pin names rendered in Wokwi.
