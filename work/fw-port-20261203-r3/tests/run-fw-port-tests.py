"""Host tests for the ported firmware (sources under ../pet_feeder_esp32/src)."""
import os, subprocess, sys, tempfile, shutil
from pathlib import Path
HERE = Path(__file__).resolve().parent
SRC = HERE.parent / "pet_feeder_esp32/src"
ROOT = HERE.parents[2]
AJ = ROOT / "firmware/pet_feeder_esp32/.pio/libdeps/esp32dev/ArduinoJson/src"

def main():
    rc = 0
    with tempfile.TemporaryDirectory() as tmp:
        t = Path(tmp)
        stubs = t / "stubs"; stubs.mkdir()
        for n in ("main.cpp", "feed_controller.h", "cmd_parser.h", "mqtt_outbox.h", "net_retry.h", "pca9685_servo.h"):
            shutil.copyfile(SRC / n, t / n)
        for h in ("Wire", "WiFi", "WiFiClientSecure", "ArduinoMqttClient"):
            (t / (h + ".h")).write_text('#include "firmware-arduino-stub.h"\n')
        (t / "ca_cert.h").write_text('constexpr char MQTT_CA_CERT[] = "offline-fixture";\n')
        (t / "secrets.h").write_text(
            'constexpr char MYPET_WIFI_SSID[] = "offline-fixture";\nconstexpr char MYPET_WIFI_PASSWORD[] = "";\n'
            'constexpr char MYPET_MQTT_HOST[] = "example.invalid";\nconstexpr char MYPET_MQTT_USER[] = "fixture";\n'
            'constexpr char MYPET_MQTT_PASSWORD[] = "offline-fixture";\n')
        cc = [os.environ.get("CXX", "clang++"), "-std=c++17", "-O1", "-Wall", "-Wextra", "-Wno-unused-parameter",
              "-I", str(t), "-I", str(AJ), "-I", str(HERE)]
        def build(src, out):
            subprocess.run([*cc, str(HERE / src), "-o", str(t / out)], check=True)
        build("w07-controller.test.cpp", "w07")
        build("firmware-loop.test.cpp", "loop")
        build("pca9685.test.cpp", "pca")
        runs = [("w07",)] + [("loop", c) for c in ("poll", "puback", "absent", "subscribe", "burst", "rejected", "telemetry")] \
             + [("pca", c) for c in ("math", "boot", "missing", "nack-open", "nack-close", "reset")]
        for r in runs:
            p = subprocess.run([str(t / r[0]), *r[1:]], capture_output=True, text=True)
            lines = p.stdout.splitlines()
            npass = sum(l.startswith("PASS") for l in lines); nfail = sum(l.startswith("FAIL") for l in lines)
            print(f"{' '.join(r):16s} rc={p.returncode} pass={npass} fail={nfail}")
            for l in lines:
                if l.startswith("FAIL"): print("   ", l)
            rc |= p.returncode
    return rc
sys.exit(main())
