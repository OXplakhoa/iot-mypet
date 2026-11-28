#!/usr/bin/env python3
import time
import json
import ssl
import sys
import paho.mqtt.client as mqtt

BROKER = "127.0.0.1"
PORT = 8883
USER = "feeder01"
PASS = "123456123456"
CA_FILE = "mosquitto/private/certs/ca.crt"

TOPIC_STATUS = "iotmypet27/feeder01/status"
TOPIC_TELEMETRY = "iotmypet27/feeder01/telemetry"
TOPIC_CMD = "iotmypet27/feeder01/cmd"
TOPIC_ACK = "iotmypet27/feeder01/ack"
TOPIC_EVENT = "iotmypet27/feeder01/event"

seq = 1
start_time = time.time()
food_level = 85.0
distance_cm = 6.5

def on_connect(client, userdata, flags, rc, properties=None):
    if rc == 0:
        print("\n=======================================================")
        print("  ESP32 FEEDEER01 VIRTUAL SIMULATOR (TUAN 8)")
        print("  Ket noi MQTT TLS (Port 8883) thanh cong!")
        print("=======================================================\n")
        client.subscribe(TOPIC_CMD, qos=1)
        print(f"[*] Dang lang nghe lenh cho an tai topic: {TOPIC_CMD}")
    else:
        print(f"[!] Loi ket noi broker: rc={rc}")

def on_message(client, userdata, msg):
    global seq, food_level
    try:
        payload = json.loads(msg.payload.decode("utf-8"))
        print(f"\n>> [ESP32 NHAN LENH] Tu Node-RED:")
        print(f"   Payload: {payload}")
        rid = payload.get("requestId", "unknown")
        portion = payload.get("portion", "medium")
        action = payload.get("action", "feed")
        
        if action == "feed":
            print(f"   --> ⚙️ [SERVO MG90S] Bat dau quay goc 90 do de mo nap xa thuc an...")
            time.sleep(1.2)
            food_level = max(10.0, food_level - 5.0)
            print(f"   --> ⚙️ [SERVO MG90S] Da dong nap xa ve goc 0 do! (Muc thuc an con {food_level:.1f}%)")
            
            uptime = int(time.time() - start_time)
            seq += 1
            ack_payload = {
                "requestId": rid,
                "status": "completed",
                "portion": portion,
                "msgSeq": seq,
                "uptimeS": uptime
            }
            client.publish(TOPIC_ACK, json.dumps(ack_payload), qos=1)
            print(f"   --> [ESP32 GUI ACK] Bao ve Node-RED hoan thanh lenh: {rid}\n")
    except Exception as e:
        print(f"[!] Loi xu ly tin nhan: {e}")

def main():
    global seq, food_level, distance_cm
    client = mqtt.Client(client_id="feeder01-sim", protocol=mqtt.MQTTv311)
    client.username_pw_set(USER, PASS)
    client.tls_set(ca_certs=CA_FILE, tls_version=ssl.PROTOCOL_TLSv1_2)
    client.tls_insecure_set(True)
    
    client.on_connect = on_connect
    client.on_message = on_message
    
    try:
        client.connect(BROKER, PORT, 60)
    except Exception as e:
        print(f"[!] Khong the ket noi broker {BROKER}:{PORT} -> {e}")
        sys.exit(1)
        
    client.loop_start()
    
    try:
        while True:
            uptime = int(time.time() - start_time)
            seq += 1
            
            # 1. Publish status heartbeat
            status_data = {
                "state": "online",
                "uptimeS": uptime,
                "msgSeq": seq
            }
            client.publish(TOPIC_STATUS, json.dumps(status_data), qos=1, retain=True)
            
            # 2. Publish telemetry (HC-SR04)
            telemetry_data = {
                "distanceCm": round(distance_cm, 1),
                "levelPct": int(food_level),
                "sensorValid": True,
                "lowFood": food_level < 20,
                "state": "IDLE",
                "msgSeq": seq,
                "uptimeS": uptime
            }
            client.publish(TOPIC_TELEMETRY, json.dumps(telemetry_data), qos=1, retain=True)
            
            # In ra man hinh de nguoi dung theo doi
            print(f"[Telemetry] Uptime: {uptime}s | Muc thuc an: {int(food_level)}% | Cam bien: {distance_cm}cm | Trang thai: ONLINE", end="\r")
            time.sleep(3)
            
    except KeyboardInterrupt:
        print("\nDung mo phong ESP32.")
        client.loop_stop()
        client.disconnect()

if __name__ == "__main__":
    main()
