# Demo local nhanh - IoT MyPet (24/10/2026)

Muc tieu: bat broker Mosquitto TLS + Node-RED + dashboard tren laptop, gia lap
ESP32 bang Python de bam thu 3 nut va nhan Telegram. Khong sua flow coursework,
khong mo cong ra LAN, khong lam lai UI/slide.

## 0. Trang thai da kiem

- Container iot-nodered dang Exited (137); volume node_red_data chi co flow
  coursework flow_01 (14 node), chua co tab MyPet, chua co flows_cred.json.
- mosquitto/private/ chua provision. Ba muc passwd, acl, health.opts dang la
  thu muc rong (tao nham) nen phai xoa truoc khi chay provision.sh.
- Runtime chua co MyPet Tuan 8 thi KHONG dung quick patch 41 node; phai import
  full flow nodered/mypet-flow.json (67 node) va nhap credential broker.

## 1. Don thu muc rong + provision broker (ban tu nhap mat khau)

    cd /Users/khoado/Documents/ChatGPT/IoT_MyPet
    rmdir mosquitto/private/passwd mosquitto/private/acl mosquitto/private/health.opts
    cd mosquitto
    ./scripts/provision.sh

Script hoi 7 mat khau, moi cai 2 lan (toi thieu 12 ky tu), theo thu tu:
healthcheck feeder01 nodered observer testpub feedertest testcmd.
Demo local co the dung mot mat khau tam du 12 ky tu cho ca 7 tai khoan de nhanh;
ban nop bai nen doi mat khau rieng tung vai (ACL van tach quyen).

Kiem tra:

    ./scripts/provision.sh status

## 2. Bat broker

    cd /Users/khoado/Documents/ChatGPT/IoT_MyPet/mosquitto
    ./scripts/broker.sh up
    ./scripts/broker.sh status

## 3. Tao file env Telegram (0600, nam trong private/ da gitignore)

Thay TOKEN va CHAT_ID bang gia tri bot MyPet Alert dang dung. Khong dan token vao
chat, anh chup hay file trong repo.

    cd /Users/khoado/Documents/ChatGPT/IoT_MyPet
    umask 077
    printf 'MYPET_TELEGRAM_BOT_TOKEN=%s\nMYPET_TELEGRAM_CHAT_ID=%s\n' 'TOKEN' 'CHAT_ID' > mosquitto/private/nodered.env
    chmod 600 mosquitto/private/nodered.env

Neu chua can Telegram: bo qua file nay va bo --env-file o buoc 4; flow van chay
nhung khong gui tin (node hien trang thai xam "Telegram env missing").

## 4. Tao lai Node-RED: chi loopback + nap env + giu volume coursework

    cd /Users/khoado/Documents/ChatGPT/IoT_MyPet
    docker stop iot-nodered
    docker rm iot-nodered
    docker run -d --name iot-nodered --restart unless-stopped -p 127.0.0.1:1880:1880 -v node_red_data:/data -e NODE_PATH=/usr/src/node-red/node_modules:/data/node_modules -e FLOWS=flows.json --env-file mosquitto/private/nodered.env nodered/node-red:latest

Bo --env-file ... neu khong lam Telegram. Volume node_red_data duoc tai su dung
nen flow coursework con nguyen.

## 5. Noi Node-RED vao mang broker + copy CA cong khai

    cd /Users/khoado/Documents/ChatGPT/IoT_MyPet
    docker network connect mypet-mqtt_default iot-nodered
    docker exec iot-nodered mkdir -p /data/certs
    docker cp mosquitto/private/certs/ca.crt iot-nodered:/data/certs/ca.crt
    docker exec iot-nodered ls -l /data/certs/ca.crt

Chi copy CA cong khai; khong copy ca.key hay server.key.

## 6. Backup flow coursework truoc khi import

    cd /Users/khoado/Documents/ChatGPT/IoT_MyPet
    docker exec iot-nodered cp /data/flows.json /data/flows-backup-20261024.json

## 7. Import flow MyPet (trinh duyet)

1. Mo http://127.0.0.1:1880
2. Menu -> Import -> Clipboard -> dan toan bo nodered/mypet-flow.json
3. O "Import to" chon new flow (KHONG chon current flow)
4. Kiem tra sidebar van con tab flow_01 va co them tab MyPet
5. Bam Deploy

## 8. Nhap credential broker (khong luu vao file export)

1. Double-click node "MyPet private broker (local)" trong tab MyPet
2. Tab Credentials: user nodered, mat khau cua tai khoan nodered o buoc 1
3. Done -> Deploy

Node-RED 5 luu vao /data/flows_cred.json (ma hoa bang credentialSecret trong
settings.js). Khong regenerate settings.js.

## 9. Mo dashboard + chay mock

Dashboard: http://127.0.0.1:1880/ui

Terminal khac:

    cd /Users/khoado/Documents/ChatGPT/IoT_MyPet
    python3 simulation/mock_esp32_local.py

Script se hoi mat khau feeder01 bang getpass (khong echo, khong vao shell history).
Neu can chay tu dong thi dat bien MYPET_MQTT_PASSWORD; khong nen go truc tiep vao
lenh vi se nam trong history.

Doi khoang 5 giay de trang thai chuyen online va do tuoi du lieu thanh LIVE.
Mock nay verify TLS that (khong tat hostname check), co LWT va ACK accepted+completed.

Demo canh bao sap het:

    MYPET_LEVEL_START=15 python3 simulation/mock_esp32_local.py

## 10. Trinh tu bam nut

1. "Cho an ngay" -> mock nhan cmd, tra accepted roi completed; dashboard hien ACK
   va lich su; Telegram gui tin hoan tat (neu env dung).
2. "Thu mot cu theo lich" -> cung lenh feed nhung source=schedule; khong sua cron
   07:00/18:00.
3. "Toi da kiem tra thiet bi" -> chi resolve lenh UNKNOWN dang chon, khong phat
   lenh cho an.

## 11. Rollback (giu coursework)

1. Trong editor: xoa tab MyPet (va 2 config node neu con), Deploy.
2. Neu can khoi phuc flows.json: copy file backup trong /data ve /data/flows.json
   roi restart container.
3. Go Node-RED khoi mang broker: docker network disconnect mypet-mqtt_default iot-nodered

## 12. Gioi han can noi ro khi demo

- Mock khong phai firmware/Wokwi: khong chung minh servo quay, cua mo, hay so gram
  hat thuc te. Moi con so tren dashboard la gia lap.
- Chua chay lai acceptance matrix; khong dung T13a/T13b (restart/SIGKILL broker)
  trong luc demo.
- Chua mo dashboard ra LAN/dien thoai (can front 8443 + auth theo RUNBOOK 5.11).
- Telegram chi gui khi co env token/chat id; tin co the bi dedup theo requestId
  (24 gio) hoac msgSeq event (5 phut) - do la thiet ke, khong phai loi.
