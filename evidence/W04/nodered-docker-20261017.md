# Node-RED local — Docker — 2026-10-17

- Image: nodered/node-red:latest (pulled 2026-10-17, Digest sha256:b5adb6c9dd29ab80c852d82bc87daed84e729dcff9b00ca1bf958e6de470f2c1)
- Container: iot-nodered, port 0.0.0.0:1880->1880/tcp, volume node_red_data:/data, restart unless-stopped
- Node-RED version: v5.0.8
- Node.js trong container: v24.21.0 (Linux 6.12.54-linuxkit arm64)
- Host Node: v26.7.0 (không dùng để chạy Node-RED; container dùng Node 24 được hỗ trợ)
- URL: http://localhost:1880/ — HTTP 200, /settings trả về version 5.0.8
- Log khởi động: Server now running at http://127.0.0.1:1880/ + Started flows
- Snapshot W2 (simulation/wokwi_week2/) không bị đụng.

## Lệnh đã chạy

```
docker pull nodered/node-red:latest
docker run -d -p 1880:1880 -v node_red_data:/data --name iot-nodered --restart unless-stopped nodered/node-red:latest
docker logs iot-nodered
curl http://localhost:1880/ ; curl http://localhost:1880/settings
```

## Minh chứng cần chụp (user tự chụp)

1. Trình duyệt mở http://localhost:1880/ hiện Node-RED editor.
2. `docker ps` hiện iot-nodered Up + port 1880.
3. (Tùy chọn) Node-RED menu > About hiện version.

## 2026-10-17 — bật adminAuth

- User: admin, type credentials, permissions * (hash do user giữ, không lưu vào repo).
- Verify: GET /auth/login trả về prompts username+password; container restart OK, Started flows.
- Evidence cần: ảnh form login + ảnh editor sau login hiện username.

## 2026-10-17 — flow_01 inject + debug

- Tab: flow_01 (id f6f2187d.f17ca8, giữ nguyên id tab cũ).
- Node env inject: topic /device01/env, payloadType json, payload {"temp":30,"humid":75}.
- Node env debug: complete msg.payload, wired từ inject.
- Cách nạp: ghi trực tiếp /data/flows.json trong container rồi restart (không qua editor).
- Verify: grep flows.json thấy label flow_01 + topic; restart Started flows.
- Evidence cần: ảnh editor flow_01 + ảnh debug sidebar sau khi bấm inject.

## 2026-10-17 — evidence flow_01

- Ảnh editor: evidence/W04/flow01-debug-20261017.png (tab flow_01, env inject -> env debug).
- Toast: Successfully injected: env inject.
- Debug panel: 2 dòng 10:03:02 + 10:03:06, /device01/env : msg.payload : { temp: 30, humid: 75 }.
- Lưu ý: tab còn chấm xanh + nút Deploy đỏ lúc chụp (editor hơn server 1 thay đổi nhỏ: comment WARNING mặc định đã bị xóa trên canvas). Cần bấm Deploy 1 lần để đồng bộ flows.json rồi mới coi là bản cuối nộp.

## 2026-10-17 — Q4 ngrok public port 1880

- ngrok 3.39.11 (brew cask), authtoken đã lưu tại Library/Application Support/ngrok/ngrok.yml (token không ghi vào repo).
- Tunnel: ngrok http 1880, public https://couped-zenaida-paroxysmally.ngrok-free.dev -> http://localhost:1880.
- Verify: curl public /auth/login qua header ngrok-skip-browser-warning trả về prompts username+password, HTTP 200 (auth còn nguyên qua tunnel).
- Evidence cần: ảnh trình duyệt mở URL public hiện trang login Node-RED + ảnh inspector 127.0.0.1:4040.
- Sau demo nhớ tắt tunnel.

## 2026-10-17 — thêm user demo

- Thêm user demo (permissions *) cạnh admin trong adminAuth; restart OK, Started flows.
- Verify: local + public /auth/login đều HTTP 200.
- Mật khẩu/hash không lưu vào repo; user tự giữ.
- Evidence cần: ảnh login bằng user demo qua URL public + editor hiện user demo.

## 2026-10-17 — Q5 http-in + debug

- Thêm vào flow_01: env http in (POST /device01/env) -> http debug (msg.payload) + http 200 (statusCode 200).
- Verify: POST local và POST qua URL public đều HTTP 200 + echo đúng JSON.
- Evidence cần: ảnh ReqBin POST vào URL public + ảnh debug panel hiện http debug.

## 2026-10-17 — evidence Q5 (user chụp)

- q5-reqbin-20261017.png: ReqBin POST https://couped-zenaida-paroxysmally.ngrok-free.dev/device01/env, body {"temp":67,"humid":6776}, response 200 (OK), echo đúng JSON.
- q5-editor-public-20261017.png: editor mở qua URL public, toast Successfully deployed, debug panel 10:25:53 node http debug msg.payload { temp: 67, humid: 6776 } khớp ReqBin.
- Chuỗi chứng minh khép kín: ReqBin gửi -> public link -> http-in -> debug + http 200.

## 2026-10-17 — Q6 mqtt-in test.mosquitto.org

- Thêm vào flow_01: mqtt-broker test.mosquitto.org:1883 (clientid iotmypet27-nodered-01) + env mqtt in (topic testtopic/weathervue/#, datatype json) -> mqtt debug (sidebar + console).
- Verify: log Connected to broker; publish test {temp:34,humid:72} vào testtopic/weathervue/device01 đã tới debug; đồng thời nhận được dữ liệu thời tiết công cộng trên topic này (measurement/temperature/relhumidity) chứng tỏ wildcard # hoạt động.
- Evidence cần: ảnh MQTTX publish + ảnh debug panel hiện bản tin của mình.

## 2026-10-17 — evidence Q6 (nhận tin, bỏ qua MQTTX)

- q6-nodered-mqtt-20261017.png: editor qua URL public, node env mqtt in báo connected, debug panel có tin live 10:54:28 + 10:54:38 từ testtopic/weathervue/homeoffice (measurement/temperature/relhumidity).
- MQTTX desktop không nối được test.mosquitto.org do app ưu tiên IPv6 trong khi máy không có đường IPv6 (broker có AAAA 2001:41d0:303:4831::1, nc -6 FAIL; IPv4 54.36.178.49 OK; Docker/Node-RED đi IPv4 nên vẫn chạy). Đã đề xuất fix /etc/hosts, user chọn bỏ qua.
- Phần publish tin của mình (temp/humid) còn mở: có thể làm sau bằng MQTTX sau fix hosts, mqtt-out loopback, hoặc mosquitto_pub.

## 2026-10-17 — Q7 function parse temp/humid

- Thêm vào flow_01: env mqtt in -> parse env (function) -> parsed debug; giữ nguyên mqtt debug.
- Function: lấy measurement.temperature/relhumidity (string) parseFloat thành {temp,humid} số; fallback payload {temp,humid} trực tiếp; thiếu thì null.
- Verify: log parsed debug ra {temp:20.65,humid:30.92}, {temp:20.58,humid:30.84} khớp tin gốc.
- Evidence cần: ảnh code function + debug panel có dòng parsed.

## 2026-10-17 — Q8 chart temp/humid

- Cài node-red-dashboard@3.6.6 vào /data (Dashboard started at /ui, HTTP 200).
- Thêm vào flow_01: ui_tab Env + ui_group TempHumid + ui_chart temp humid chart (line, 2 series từ {temp,humid}); parse env nối sang parsed debug + chart.
- Verify: parsed debug vẫn ra số sau restart; /ui HTTP 200.
- Evidence cần: ảnh editor có node chart + ảnh dashboard /ui hiện 2 đường temp/humid.

## 2026-10-17 — MQTTX CLI (thay MQTTX desktop lỗi IPv6)

- brew emqx/mqttx/mqttx-cli thất bại: Command Line Tools quá cũ (máy có Xcode.app nhưng CLT cũ). Không đụng tới CLT.
- Đã gỡ nhầm gói npm mqttx (Jason Ayre, không phải EMQX); cài đúng mqttx-cli + @faker-js/faker còn thiếu.
- Verify: /opt/homebrew/bin/mqttx, version 1.10.1, pub/sub help OK, publish live tới test.mosquitto.org thành công.
- Dùng cho Q6: mqttx pub -h test.mosquitto.org -p 1883 -t testtopic/weathervue/device01 -m {"temp":35,"humid":69}.
