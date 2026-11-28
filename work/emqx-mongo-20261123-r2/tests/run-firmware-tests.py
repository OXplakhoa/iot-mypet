"""Run W07 and loop regressions offline against exact .cpp copies under this candidate."""
import argparse
import os
from pathlib import Path
import shutil
import subprocess
import tempfile

STAGE = Path(__file__).resolve().parents[1]
ROOT = STAGE.parents[1]
SRC = Path("firmware/pet_feeder_esp32/src")
ARDUINO_JSON = ROOT / "firmware/pet_feeder_esp32/.pio/libdeps/esp32dev/ArduinoJson/src"

def run(args, **kwargs):
    subprocess.run(args, check=True, **kwargs)

def compile_binary(command, source, output, env):
    run([*command, str(source), "-o", str(output)], env=env)

def apply_patch(work, name):
    with (STAGE / "firmware" / name).open("rb") as patch:
        run(["patch", "-p1", "-F", "0"], cwd=work, stdin=patch)

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--variant", choices=("base", "f1", "combined", "reverse"), default="combined")
    args = parser.parse_args()
    with tempfile.TemporaryDirectory(dir=STAGE, prefix=".firmware-tests-") as tmp:
        work = Path(tmp)
        src = work / SRC
        src.mkdir(parents=True)
        for name in ("main.cpp", "feed_controller.h", "cmd_parser.h", "mqtt_outbox.h", "net_retry.h"):
            shutil.copyfile(ROOT / SRC / name, src / name)
        original = (src / "main.cpp").read_bytes()
        if args.variant in ("f1", "reverse"):
            apply_patch(work, "f1-feeding-loop.patch")
        if args.variant in ("combined", "reverse"):
            apply_patch(work, "emqx-serverless.patch")
        if args.variant == "combined":
            apply_patch(work, "f1-feeding-loop.patch")
        if args.variant in ("combined", "reverse"):
            assert (src / "main.cpp").read_bytes() != original
        for header in ("ESP32Servo", "WiFi", "WiFiClientSecure", "ArduinoMqttClient"):
            (src / (header + ".h")).write_text('#include "firmware-arduino-stub.h"\n')
        (src / "ca_cert.h").write_text('constexpr char MQTT_CA_CERT[] = "offline-fixture";\n')
        (src / "secrets.h").write_text(
            'constexpr char MYPET_WIFI_SSID[] = "offline-fixture";\n'
            'constexpr char MYPET_WIFI_PASSWORD[] = "";\n'
            'constexpr char MYPET_MQTT_HOST[] = "example.invalid";\n'
            'constexpr char MYPET_MQTT_USER[] = "fixture";\n'
            'constexpr char MYPET_MQTT_PASSWORD[] = "offline-fixture";\n'
        )
        env = {**os.environ, "TMPDIR": tmp}
        compiler = [os.environ.get("CXX", "clang++"), "-std=c++17", "-O1", "-Wall", "-Wextra",
                    "-Wno-unused-parameter", "-I", str(src), "-I", str(ARDUINO_JSON),
                    "-I", str(STAGE / "tests")]
        if args.variant != "base":
            compile_binary(compiler, ROOT / "evidence/W07/test-firmware.cpp", work / "w07", env)
            run([str(work / "w07")])
        compile_binary(compiler, STAGE / "tests/firmware-loop.test.cpp", work / "loop", env)
        outcomes = [subprocess.run([str(work / "loop"), case]).returncode
                    for case in ("poll", "puback", "absent", "subscribe", "burst", "rejected")]
        return 1 if any(outcomes) else 0

if __name__ == "__main__":
    raise SystemExit(main())
