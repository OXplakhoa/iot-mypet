#!/usr/bin/env python3
"""Build a private Wokwi firmware for the production feeder01 topics.

Production source is copied read-only; only the private copy gets a secret
header and CA header. The password is never printed or passed on argv.
"""
from __future__ import annotations

import os
import pathlib
import subprocess
import sys
import time

ROOT = pathlib.Path(__file__).resolve().parents[2]
SOURCE = ROOT / "firmware/pet_feeder_esp32"
CA = ROOT / "mosquitto/private/certs/ca.crt"
CREDS = ROOT / "mosquitto/private/demo-credentials.txt"
HOST = "serveousercontent.com"
PORT = int(sys.argv[1])
OUT = pathlib.Path.home() / "Library/Caches/iot-mypet/wokwi-e2e-build" / f"feeder-prod-{PORT}-time"

def private(path, text=None, mode=0o600):
    if text is not None:
        path.write_text(text)
    os.chmod(path, mode)

def read_feed_password():
    for line in CREDS.read_text().splitlines():
        if line.startswith("feeder01="):
            return line.split("=", 1)[1]
    raise SystemExit("feeder01 credential missing")

password = read_feed_password()
if OUT.exists():
    raise SystemExit(f"output already exists: {OUT}")
OUT.mkdir(parents=True, mode=0o700)
(OUT / "src").mkdir(mode=0o700)
for name in ["main.cpp", "feed_controller.h", "cmd_parser.h", "mqtt_outbox.h", "net_retry.h"]:
    dest = OUT / "src" / name
    dest.write_bytes((SOURCE / "src" / name).read_bytes())
    os.chmod(dest, 0o600)
for name in ["platformio.ini", "diagram.json"]:
    dest = OUT / name
    dest.write_bytes((SOURCE / name).read_bytes())
    os.chmod(dest, 0o600)

main = (OUT / "src/main.cpp").read_text()
needle = '#include "ca_cert.h"'
if needle not in main:
    raise SystemExit("ca_cert include anchor missing")
main = main.replace(needle, needle + '\n#include "production_secrets.h"', 1)
loop_tail = "  updateIndicators();\n}"
if loop_tail not in main:
    raise SystemExit("loop tail anchor missing")
main = main.replace(loop_tail, "  updateIndicators();\n  delay(10); // Wokwi simulated-clock yield, temp copy only\n}", 1)
main = main.replace("#include <ArduinoJson.h>", "#include <ArduinoJson.h>\n#include <time.h>", 1)
main = main.replace("  delay(10); // Wokwi simulated-clock yield, temp copy only", "  delay(10); // Wokwi simulated-clock yield, temp copy only\n  static uint32_t lastTimeLog = 0;\n  if (millis() - lastTimeLog > 1500) { lastTimeLog = millis(); Serial.printf(\"TIME epoch=%lld\n\", (long long)time(nullptr) * 1000LL); }", 1)
(OUT / "src/main.cpp").write_text(main)
os.chmod(OUT / "src/main.cpp", 0o600)

ca_pem = CA.read_text().strip()
private(OUT / "src/ca_cert.h", '#pragma once\n// Generated from the private MyPet CA; public certificate only.\nconst char MQTT_CA_CERT[] PROGMEM = R"PEM(\n' + ca_pem + '\n)PEM";\n')
private(OUT / "src/production_secrets.h", '#pragma once\n// Private temp build only; never copy to the repo.\n#define MQTT_HOST_OVERRIDE "' + HOST + '"\n#define MQTT_PORT ' + str(PORT) + '\n#define MQTT_USER_OVERRIDE "feeder01"\n#define MQTT_PASS_OVERRIDE "' + password + '"\n')
private(OUT / "wokwi.toml", '[wokwi]\nversion = 1\nfirmware = ".pio/build/esp32dev/firmware.bin"\n')

EPOCH = int(time.time())
print("demo_epoch", EPOCH)
main = (OUT / "src/main.cpp").read_text()
anchor = '  configTime(0, 0, "pool.ntp.org", "time.nist.gov");'
assert anchor in main, "configTime anchor"
inject = anchor + '\n  { struct timeval demoTv; demoTv.tv_sec = %d; demoTv.tv_usec = 0; settimeofday(&demoTv, nullptr); } // temp build only' % EPOCH
main = main.replace(anchor, inject, 1)
main = main.replace("#include <time.h>", "#include <time.h>\n#include <sys/time.h>", 1)
(OUT / "src/main.cpp").write_text(main)
pio = pathlib.Path.home() / "Library/Python/3.14/bin/pio"
if not pio.exists():
    raise SystemExit("pio not found")
proc = subprocess.run([str(pio), "run", "-d", str(OUT)], text=True, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, timeout=180)
out = proc.stdout.replace(password, "[REDACTED]")
print(out[-1200:])
print("exit", proc.returncode)
if proc.returncode != 0:
    raise SystemExit(proc.returncode)
bin_path = OUT / ".pio/build/esp32dev/firmware.bin"
print("project", OUT)
print("firmware_bytes", bin_path.stat().st_size)
print("source_main_sha256_before", __import__("hashlib").sha256((SOURCE / "src/main.cpp").read_bytes()).hexdigest())
print("temp_main_sha256", __import__("hashlib").sha256((OUT / "src/main.cpp").read_bytes()).hexdigest())
