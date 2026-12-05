#!/usr/bin/env python3
"""ESP32 feeder gia lap tren EMQX Cloud Serverless (KHONG phai bang chung firmware).

Muc dich: tao telemetry/status/ACK/event that tren MQTT TLS de trinh dien
dashboard Node-RED tren laptop khi chua chay Wokwi/ESP32 that.

- Dung dung topic cua flow MyPet: iotmypet27/feeder01/{status,telemetry,cmd,ack,event}
- JSON co requestId/status/msgSeq/uptimeS; status + telemetry retained; co LWT offline
- TLS verify day du voi public CA (khong tat hostname check), mat khau qua env/prompt
- ACK accepted roi completed; phat event low_food_enter / low_food_recovered

Gioi han: khong servo, khong can, khong chung minh so gram hat roi.

Dung:
  Set MYPET_MQTT_HOST to the EMQX deployment DNS name.
  Run python3 mock_esp32_emqx.py and enter the MQTT password locally.
"""

from __future__ import annotations

import getpass
import json
import os
import ssl
import sys
import threading
import time

import paho.mqtt.client as mqtt

HOST = os.environ.get("MYPET_MQTT_HOST")
PORT = int(os.environ.get("MYPET_MQTT_PORT", "8883"))
USER = os.environ.get("MYPET_MQTT_USER", "feeder01")
CA_FILE = os.environ.get("MYPET_CA_FILE") or None
DEVICE = os.environ.get("MYPET_DEVICE", "feeder01")
HEARTBEAT_S = float(os.environ.get("MYPET_HEARTBEAT_S", "3"))
FEED_SECONDS = float(os.environ.get("MYPET_FEED_SECONDS", "1.2"))

LOW_PCT = 20.0
FLOOR_PCT = 8.0
BLOCK_FEED_PCT = 5.0
TTL_DEFAULT_MS = 30000
TTL_MAX_MS = 120000
CLOCK_SKEW_TOLERANCE_MS = 5000
PORTIONS = {"small": 3.0, "medium": 5.0, "large": 8.0}

T_STATUS = f"iotmypet27/{DEVICE}/status"
T_TELEMETRY = f"iotmypet27/{DEVICE}/telemetry"
T_CMD = f"iotmypet27/{DEVICE}/cmd"
T_ACK = f"iotmypet27/{DEVICE}/ack"
T_EVENT = f"iotmypet27/{DEVICE}/event"

START_AT = time.time()
LOCK = threading.Lock()
STATE = {
    "seq": 0,
    "level": 85.0,
    "feeding": False,
    "low_announced": False,
    "seen": set(),
}


def parse_start_level() -> float:
    raw = os.environ.get("MYPET_LEVEL_START", "85")
    try:
        value = float(raw)
    except ValueError:
        sys.exit(f"MYPET_LEVEL_START khong hop le: {raw!r} (can so 0..100)")
    if not 0 <= value <= 100:
        sys.exit("MYPET_LEVEL_START phai trong khoang 0..100")
    return value


def next_seq() -> int:
    with LOCK:
        STATE["seq"] += 1
        return STATE["seq"]


def uptime_s() -> int:
    return int(time.time() - START_AT)


def publish_status(client: mqtt.Client, state: str) -> None:
    client.publish(T_STATUS, json.dumps({
        "state": state,
        "msgSeq": next_seq(),
        "uptimeS": uptime_s(),
        "simulation": "mock",
    }), qos=1, retain=True)


def publish_telemetry(client: mqtt.Client, state: str) -> None:
    with LOCK:
        level = STATE["level"]
    distance_cm = round(4.0 + (100.0 - level) * 0.18, 1)
    client.publish(T_TELEMETRY, json.dumps({
        "distanceCm": distance_cm,
        "levelPct": round(level, 1),
        "sensorValid": True,
        "lowFood": level < LOW_PCT,
        "state": state,
        "msgSeq": next_seq(),
        "uptimeS": uptime_s(),
        "simulation": "mock",
    }), qos=1, retain=True)


def publish_ack(client: mqtt.Client, request_id: str, status: str,
                portion: str, reason: str | None = None) -> None:
    body = {
        "requestId": request_id,
        "status": status,
        "portion": portion,
        "msgSeq": next_seq(),
        "uptimeS": uptime_s(),
        "simulation": "mock",
    }
    if reason:
        body["reason"] = reason
    client.publish(T_ACK, json.dumps(body), qos=1)


def publish_event(client: mqtt.Client, name: str) -> None:
    with LOCK:
        level = STATE["level"]
    client.publish(T_EVENT, json.dumps({
        "event": name,
        "levelPct": round(level, 1),
        "msgSeq": next_seq(),
        "uptimeS": uptime_s(),
        "simulation": "mock",
    }), qos=1)


def announce_low_if_needed(client: mqtt.Client) -> None:
    with LOCK:
        level = STATE["level"]
        announced = STATE["low_announced"]
    if level < LOW_PCT and not announced:
        publish_event(client, "low_food_enter")
        with LOCK:
            STATE["low_announced"] = True
        print("\n[event] low_food_enter da phat")
    elif level >= LOW_PCT and announced:
        publish_event(client, "low_food_recovered")
        with LOCK:
            STATE["low_announced"] = False
        print("\n[event] low_food_recovered da phat")


def handle_cmd(client: mqtt.Client, cmd: dict) -> None:
    request_id = cmd.get("requestId")
    if not isinstance(request_id, str) or not request_id:
        print("\n[cmd] bo qua: thieu requestId")
        return
    portion = cmd.get("portion", "medium")
    if portion not in PORTIONS:
        portion = "medium"

    if cmd.get("action") != "feed":
        publish_ack(client, request_id, "rejected", portion, "unsupported action")
        return

    # Match the firmware's time contract. Missing/null ttlMs uses 30 s.
    # Missing or malformed issuedAt cannot establish the command age.
    issued_at = cmd.get("issuedAt")
    ttl_ms = cmd.get("ttlMs")
    if ttl_ms is None:
        ttl_ms = TTL_DEFAULT_MS
    if (type(issued_at) is not int or not 0 < issued_at <= 2**63 - 1
            or type(ttl_ms) is not int or not 0 < ttl_ms <= TTL_MAX_MS):
        publish_ack(client, request_id, "rejected", portion, "malformed")
        return
    age_ms = int(time.time() * 1000) - issued_at
    if age_ms < -CLOCK_SKEW_TOLERANCE_MS or age_ms > ttl_ms:
        publish_ack(client, request_id, "rejected", portion, "expired")
        return

    rejection = None
    with LOCK:
        if STATE["feeding"]:
            rejection = "busy feeding"
        elif request_id in STATE["seen"]:
            rejection = "duplicate requestId"
        elif STATE["level"] <= BLOCK_FEED_PCT:
            STATE["seen"].add(request_id)
            rejection = "food_level_at_or_below_5_percent"
        else:
            STATE["seen"].add(request_id)
            STATE["feeding"] = True
    if rejection:
        publish_ack(client, request_id, "rejected", portion, rejection)
        return

    print(f"\n[cmd] {request_id} portion={portion} (source={cmd.get('source')})")
    publish_ack(client, request_id, "accepted", portion)
    publish_telemetry(client, "FEEDING")
    time.sleep(FEED_SECONDS)

    with LOCK:
        STATE["level"] = max(FLOOR_PCT, STATE["level"] - PORTIONS[portion])
        STATE["feeding"] = False
    publish_telemetry(client, "IDLE")
    publish_ack(client, request_id, "completed", portion)
    print(f"[ack] {request_id} completed, muc hat {STATE['level']:.1f}%")
    announce_low_if_needed(client)


def on_connect(client, userdata, flags, reason_code, properties=None) -> None:
    if getattr(reason_code, "is_failure", False):
        print(f"\n[loi] broker tu choi ket noi: {reason_code}")
        return
    client.subscribe(T_CMD, qos=1)
    publish_status(client, "online")
    publish_telemetry(client, "IDLE")
    announce_low_if_needed(client)
    print(f"[ok] da ket noi {HOST}:{PORT} bang {USER}; dang nghe {T_CMD}")


def on_message(client, userdata, msg) -> None:
    if msg.retain:
        return
    try:
        cmd = json.loads(msg.payload.decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError):
        print("\n[cmd] bo qua: JSON khong hop le")
        return
    if not isinstance(cmd, dict):
        return
    threading.Thread(target=handle_cmd, args=(client, cmd), daemon=True).start()


def main() -> None:
    if not HOST or "." not in HOST or any(char in HOST for char in "/: \t") or PORT != 8883:
        sys.exit("Cần hostname EMQX Serverless và cổng 8883.")
    if CA_FILE and not os.path.isfile(CA_FILE):
        sys.exit("Không tìm thấy tệp public CA.")
    password = os.environ.get("MYPET_MQTT_PASSWORD") or getpass.getpass(
        f"Mat khau MQTT cho {USER}: ")
    if not password:
        sys.exit("Mat khau rong.")

    STATE["level"] = parse_start_level()

    client = mqtt.Client(
        mqtt.CallbackAPIVersion.VERSION2,
        client_id=f"{DEVICE}-sim",
        protocol=mqtt.MQTTv311,
    )
    client.username_pw_set(USER, password)
    context = ssl.create_default_context(cafile=CA_FILE)
    context.check_hostname = True
    context.verify_mode = ssl.CERT_REQUIRED
    client.tls_set_context(context)
    client.will_set(T_STATUS, json.dumps({
        "state": "offline",
        "msgSeq": next_seq(),
        "uptimeS": uptime_s(),
        "simulation": "mock",
    }), qos=1, retain=True)
    client.on_connect = on_connect
    client.on_message = on_message

    try:
        client.connect(HOST, PORT, keepalive=30)
    except (OSError, ValueError):
        sys.exit('Không kết nối được broker qua TLS.')

    client.loop_start()
    try:
        while True:
            publish_status(client, "online")
            if not STATE["feeding"]:
                publish_telemetry(client, "IDLE")
            with LOCK:
                level = STATE["level"]
            print(f"[telemetry] level={level:5.1f}%  seq={STATE['seq']:<5} "
                  f"uptime={uptime_s()}s", end="\r")
            time.sleep(HEARTBEAT_S)
    except KeyboardInterrupt:
        print("\n[dung] gui status offline")
        publish_status(client, "offline")
        time.sleep(0.2)
        client.loop_stop()
        client.disconnect()


if __name__ == "__main__":
    main()
