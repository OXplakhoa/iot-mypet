# REVIEW — LOCAL-20261019 (checkpoint LOCAL, private broker + C-B01–C-B05)

**Session:** Review (independent). **Ngày:** 20/10/2026. **Trạng thái báo cáo:** hoàn tất lượt review đầu (bounded) — static + các kiểm tra độc lập đã chạy ở lượt trước của chính session này (trước khi nhận chỉ thị static-only). **Không có PASS nào được cấp cho Wokwi/E2E, không có user manual acceptance, không có sửa code.**

> Lưu ý phạm vi lượt này: theo `REVIEW_LOCAL_RESUME_PROMPT.md`, lượt resume là **static review only** — không chạy lại test/build/Docker/MQTT. Các phát hiện dưới đây kết hợp (a) **quan sát tĩnh** trên snapshot cố định và (b) **kiểm tra độc lập đã thực sự chạy** ở lượt trước của session Review, vốn được phép theo `REVIEW_LOCAL_PROMPT.md`. Mỗi mục được ghi rõ nguồn. Mọi thứ chưa chạy được đánh dấu **Not run**.

---

## 1. Đối tượng review đã xác minh

| Mục | Giá trị |
|---|---|
| Snapshot | `.agent/tasks/deadline-2026-10-22/snapshots/LOCAL-20261019/` |
| Manifest | `SHA256SUMS` (20 dòng gồm chính nó; 19 file được liệt kê) |
| SHA-256 của manifest | `756998e42f73c8d8bb37080dd95b3d75336427a480401d7773423b3a268ecaa9` — **khớp** với giá trị Control cấp, tôi tự tính lại (`shasum -a 256`) |
| Kiểm tra manifest | `shasum -a 256 -c SHA256SUMS` → **19/19 OK**, không file nào hỏng |
| `firmware/main.cpp` | `ed885b6e85766cd044f594505629406ec12a3569df133afb2c62c3a4fbf3ebc7` ✔ |
| `nodered/mypet-flow.json` | `f7171e9a015162b5408805abb596a28e3647fb7d0e9b2f3b68dff4d1a2a2b9b6` ✔ |

**Drift working tree so với snapshot (đo lúc review):**

| File | Working | Snapshot | Kết luận |
|---|---|---|---|
| `nodered/mypet-flow.json` | `f7171e9a…` | `f7171e9a…` | SAME |
| `docs/BOM_MOUNTING_CHECKLIST.md` | `aa57f765…` | `aa57f765…` | SAME |
| `firmware/pet_feeder_esp32/platformio.ini` | `ea3559e4…` | `ea3559e4…` (dưới tên `firmware/platformio.ini`) | SAME |
| `firmware/pet_feeder_esp32/src/main.cpp` | `ed885b6e…` | `ed885b6e…` | SAME (đường dẫn khác cấu trúc) |
| `simulation/wokwi_v2/sketch.ino` | `ed885b6e…` | `firmware/main.cpp` | **IDENTICAL** (`cmp` = 0) |
| `simulation/wokwi_v2/diagram.json` | — | — | SAME với `firmware/pet_feeder_esp32/diagram.json` |
| `evidence/W06/function-tests.js` | `f118311a…` | `f118311a…` | SAME |
| `evidence/W06/regress-lib.sh` | `0f47a0d2…` | `0f47a0d2…` | SAME |

⇒ Không có drift nào làm thay đổi đối tượng review. `simulation/wokwi_v2/` **không có** `ca_cert.h` (chỉ có `firmware/ca_cert.h.example`) — xem F-11.

**Bằng chứng Implement mà tôi dùng (hash để truy vết):**

| File | SHA-256 |
|---|---|
| `evidence/W06/matrix-ephemeral-20261019.log` | `5f5c408e7a41a574f20b522b1aa7f5399478e4fcc797f29023af9759fb594d13` |
| `evidence/W06/matrix-files/matrix.log` | `062cdcc0a7ecc0f02a708a77fe0c59c805a586ea6668f3aa8d39f399a1a37433` |
| `evidence/W06/regress-lib-20261019.log` | `16740bf2160f91dbe4dc6f492a3e8ab2e1d58cc9d219d64cc7adee0272de5f97` |
| `evidence/W06/function-tests-20261019.log` | `26a4a7a6a9aab5a71a0e0da703b0299dbbb94c36e7171b0147dbba107cc52f32` |
| `evidence/W06/broker-log-tail-20261019.log` | `338585c84f8286eb93ef4d74b6e80e7fa13016cd5b2123bc56ae16b64ceda424` |
| `evidence/W06/backup-ephemeral-20261019.tgz` | `027510de54ae25ff078d37b4aa1f2b3bbf7ac6a3cbe40df5bc222d39851ef68e` |
| `evidence/W06/matrix-files/t3.sub` | `c744f677bdca3d06b2375de299ec700923259b47416d5c2e324eba0aa90070f2` |
| `evidence/W06/matrix-files/t4.sub`, `t6.sub`, `t13.sub`, `t13b.sub` | `e3b0c442…b855` (rỗng) |

---

## 2. Tóm tắt findings (ưu tiên)

| # | Mức | Vị trí | Vấn đề | Nguồn |
|---|---|---|---|---|
| F-01 | **P0** | `mosquitto/scripts/provision.sh:99` | `do_ca` copy CA vào `$ROOT/certs/` **trước khi** thư mục này tồn tại → provisioning CA mới luôn hỏng một phần | tĩnh + đã chạy |
| F-02 | **P0** | `provision.sh:69-86` | `read_pw_twice` không có chặn EOF → treo vô hạn hoặc nuốt mật khẩu rỗng (cùng lớp lỗi với `ask_pw` đã sửa) | tĩnh + đã chạy |
| F-03 | **P0** | `provision.sh:163-172` | `health.opts` hỏi mật khẩu **riêng** cho account `healthcheck` → compose healthcheck **không bao giờ healthy** nếu 2 lần nhập lệch nhau | tĩnh + đã chạy |
| F-04 | **P1** | `firmware/main.cpp:443-455` vs `simulation/wokwi_week2/sketch.ino:106` | **Hồi quy W2**: cảm biến lỗi khi đang FEEDING sẽ huỷ chu kỳ và **không đóng servo** (cửa mở vô hạn) | tĩnh |
| F-05 | **P1** | `firmware/main.cpp:278-288` | `startFeedCycle` mở servo **rồi mới** publish ACK QoS1 → chặn chờ PUBACK tới 8 s (và poll lồng trong callback) → thời gian đóng cửa **không được chặn** | tĩnh + đọc thư viện |
| F-06 | **P1** | `mosquitto/scripts/mqtt-test.sh:227-235` | T13a "no cmd retained" là **assertion rỗng**: file capture không có topic nên `grep -c '/cmd'` luôn = 0 | tĩnh + đã chạy |
| F-07 | **P1** | `mqtt-test.sh:121-133` | T6 "cross-device SUBSCRIBE isolation" **không được kiểm tra** (chỉ kiểm tra PUBACK publish); SUBACK vẫn trả về thành công | tĩnh + đã chạy |
| F-08 | **P1** | `nodered/mypet-flow.json` (`fn-event/fn-ack/fn-build-cmd/fn-sweep` → `tpl-history`) | Panel "Lịch sử" nhận **object thay vì mảng dòng** → lỗi Angular, mất lịch sử | tĩnh + đã chạy (node:vm) |
| F-09 | **P1** | `nodered/mypet-flow.json` (`fn-sweep`) | Timeout 10 s **< TTL lệnh 30 s** và ACK `completed` đến sau `timeout` bị **bỏ qua** → dashboard báo timeout giả → nguy cơ cho ăn hai lần | tĩnh + đã chạy (node:vm) |
| F-10 | **P1** | `firmware/main.cpp:573` + `firmware/ca_cert.h.example` | Build **bắt buộc** cần `ca_cert.h` do `provision.sh fw-header` sinh ra, mà F-01 làm hỏng → chuỗi build/tín dụng đứt | tĩnh + đã chạy |
| F-11 | **P1** | `simulation/wokwi_v2/` | Slice Wokwi **không compile được** (thiếu `ca_cert.h`) và `MQTT_HOST` mặc định `mypet-mqtt` không phân giải được ngoài laptop | tĩnh + đã chạy |
| F-12 | **P1** | `nodered/mypet-flow.json` (`brk-mypet27`, `tls-local`) | Flow **không kết nối được** khi import: `ca:""` + `credentials:{}` trong khi broker bắt buộc xác thực | tĩnh + đã chạy |
| F-13 | **P2** | `provision.sh` (toàn file) | `private/log/` **không được tạo** dù `mosquitto.conf` ghi `log_dest file` vào đó; RUNBOOK §0 nói có | tĩnh + đã chạy |
| F-14 | **P2** | `mqtt-test.sh` toàn file | Hardcode tên container `mypet-mqtt` + `docker restart`/`docker kill` → **không chạy được** trong môi trường cô lập; chạy trên broker thật là **phá hủy** | tĩnh + đã chạy |
| F-15 | **P2** | `nodered/mypet-flow.json` (`fn-telemetry` → `gauge-level`) | `level:null` là mốc 0 trong gauge → "invalid ≠ 0%" **chưa chứng minh ở UI** | tĩnh |
| F-16 | **P2** | `firmware/main.cpp:377` | `bool retained = mqttClient.messageRetain();` — giá trị `-1` (lỗi) thành `true` ⇒ **bỏ rơi lệnh hợp lệ** | tĩnh + đọc thư viện |
| F-17 | **P2** | `firmware/main.cpp:607` | `mqttClient.poll()` trong FEEDING không có read timeout ⇒ có thể trễ đóng cửa tới keepalive 30 s | tĩnh + đọc thư viện |
| F-18 | **P2** | `firmware/platformio.ini:9-12` | Không pin phiên bản thư viện/platform → build **không tái lập**; code dùng API ArduinoJson v7 | tĩnh + đã chạy |
| F-19 | **P2** | `mosquitto/scripts/backup.sh:11,42-47` | Volume name **hardcode**, `rm -f /data/*` không xóa dotfile, restore **không tự verify** | tĩnh + đã chạy |
| F-20 | **P2** | `IMPLEMENT_LOCAL_BROKER.md` §6.2 vs `RUNBOOK.md` §2 | Hai lệnh `docker compose` **không tương thích**; lệnh trong report **fail** (`invalid compose project`) | tĩnh + đã chạy |
| F-21 | **P2** | `nodered/mypet-flow.json` (`in-status`, `text-status`) | Không có tuổi/last-seen cho topic `status` (LWT) → dashboard không biết thiết bị "cũ" | tĩnh |
| F-22 | **P2** | `firmware/main.cpp:305-333` | `ttlMs` số thập phân bị **cắt cụt** (`as<int64_t>`) thay vì từ chối; `is<long>()` vô nghĩa trên ESP32 32-bit | tĩnh + đã chạy (ArduinoJson 7.4.3) |
| F-23 | **P3** | `mqtt-lib.sh:63` | `denied_pub()` chết, và pattern `'Denied PUBLISH'` là DEBUG → luôn 0 | tĩnh |
| F-24 | **P3** | `mqtt-test.sh:98-103, 70` | Verdict phụ thuộc **chuỗi cảnh báo** của client (version-specific) | tĩnh + đã chạy |
| F-25 | **P3** | `provision.sh:43` | `mkpriv()` định nghĩa nhưng không bao giờ gọi (dead code) | tĩnh |
| F-26 | **P3** | `firmware/main.cpp:344-352` | Lệnh bị từ chối `no_time_sync` cũng bị `markSeen` ⇒ cùng `requestId` không bao giờ dùng lại được | tĩnh |

---

## 3. Findings chi tiết

### F-01 — P0 — `provision.sh do_ca` ghi CA vào thư mục chưa tồn tại

* **File/line:** `mosquitto/scripts/provision.sh:99` (`cp "$ROOT/ca.crt" "$ROOT/certs/ca.crt"`), thư mục `certs/` chỉ được tạo ở `:108` trong `do_server_cert`.
* **Trigger:** chạy `provision.sh ca` trên root mới (đúng như RUNBOOK §1 "THE one command").
* **Quan sát độc lập (đã chạy):**
  ```
  $ provision.sh --root <new> ca
  cp: <new>/certs/ca.crt: No such file or directory
  chmod: <new>/certs/ca.crt: No such file or directory
  NEW   CA: <new>/ca.crt (+ certs/ copy)
  → exit=0, nhưng <new>/certs/ KHÔNG tồn tại
  ```
  Lệnh `provision.sh fw-header` sau đó dừng ở `ERROR: CA missing, run './scripts/provision.sh ca' first` (đã chạy) dù CA **đã được tạo**.
* **Hệ quả:** (a) `private/certs/ca.crt` — file mà `health.opts` trỏ tới (`--cafile /mosquitto/certs/ca.crt`) và mà `fw-header` đọc — **không tồn tại** sau khi provision chuẩn ⇒ F-03/F-10; (b) `provision.sh` **báo exit 0** dù đã lỗi ⇒ âm thầm hỏng; (c) RUNBOOK §1 hứa "1 lệnh" nhưng cần thao tác tay.
* **Closure test:** root mới → `provision.sh ca` → assert `private/certs/ca.crt` tồn tại, mode 0600, và `provision.sh fw-header` trả 0 với header chứa đúng 1 khối `BEGIN CERTIFICATE`.

### F-02 — P0 — `read_pw_twice` không chặn EOF (cùng lớp lỗi với vụ treo `ask_pw`)

* **File/line:** `mosquitto/scripts/provision.sh:69-86`; vòng `while :` chỉ thoát khi `pw1 == pw2` **và** dài ≥ 12, không kiểm tra trạng thái trả về của `IFS= read -r pw1 <$PW_IN`.
* **Quan sát độc lập (đã chạy, 2 hình thức):**
  1. Bản sao logic của vòng lặp (cùng mã, `PW_IN=/dev/stdin`, stdin = `/dev/null`): **treo tới alarm 8 s** (`exit=142` từ `alarm`), CPU 100 %.
  2. Chạy thật `provision.sh users < /dev/null`: kết thúc nhanh với `ERROR: mosquitto_passwd failed for healthcheck`, `exit=1` — tức là đường EOF đi **khác** nhánh 1 và đẩy **mật khẩu rỗng** xuống `mosquitto_passwd`.
* **Hệ quả:** hai lỗi khác nhau cùng gốc: (a) treo vô hạn khi stdin cạn (tái diễn đúng lớp lỗi `CONTROL_HUNG_MQTT_DIAGNOSIS` đã sửa ở `mqtt-lib.sh` nhưng **chưa** sửa ở `provision.sh`); (b) nếu rơi vào nhánh (2), account được tạo với mật khẩu rỗng/rác và thông báo lỗi **không chỉ ra** nguyên nhân thật. Cả hai đều xảy ra trong bước "1 lệnh" mà RUNBOOK quảng bá.
* **Lưu ý:** cơ chế chính xác giữa hai quan sát trên **chưa được xác minh** (cần một lần chạy lại có giới hạn thời gian, xem §8 "test nên chạy sau").
* **Closure test:** `provision.sh users < /dev/null` dưới deadline 10 s **phải** thoát nhanh, mã lỗi ≠ 0, in thông báo tường minh kiểu "input exhausted", CPU không quanh 100 %; thêm ca "nhập sai 1 lần rồi EOF" (phải hỏi lại hoặc thoát, không quay vòng).

### F-03 — P0 — `health.opts` hỏi mật khẩu riêng ⇒ compose healthcheck không bao giờ "healthy"

* **File/line:** `provision.sh:141-159` (tạo user `healthcheck`) vs `provision.sh:163-172` (hỏi **lần nữa** "health.opts must embed the healthcheck password once"). Không có bước nào bảo đảm 2 mật khẩu giống nhau.
* **Quan sát độc lập (đã chạy, broker throwaway cô lập, port 127.0.0.1:18883, tên container riêng):**
  * `health.opts` **khớp** mật khẩu account ⇒ `mosquitto_pub -o /mosquitto/config/health.opts -t iotmypet27/health/ping -m ping -q 1` → `exit=0`.
  * `health.opts` **lệch** ⇒ `Connection error: Connection Refused: not authorised` → `exit=5`.
  * Kiểm tra đặc quyền: account `healthcheck` publish ngoài `iotmypet27/health/ping` bị broker chặn đúng (`Warning: Publish 1 failed: Not authorized.`), và không đọc được telemetry nào. ⇒ ACL đúng.
* **Hệ quả:** lệnh `provision.sh` (interactive) hỏi mật khẩu `healthcheck` **hai lần**; nếu người dùng gõ khác nhau (rất dễ), broker vẫn chạy, ACL vẫn đúng, nhưng **healthcheck luôn fail** ⇒ `docker inspect -f '{{.State.Health.Status}}'` không bao giờ `healthy` ⇒ RUNBOOK §2 và mọi hướng dẫn "đợi healthy" sai lệch; lỗi lại trông như lỗi broker.
* **Closure test:** provision với `health.opts` cố ý lệch ⇒ assert healthcheck fail **kèm thông báo chẩn đoán** nói rõ "health.opts password != healthcheck account password"; tốt hơn: script tự dùng lại đúng mật khẩu vừa tạo (không hỏi lần hai) — assert `health.opts` publish exit 0 ngay sau provision.

### F-04 — P1 — Hồi quy W2: cảm biến lỗi khi FEEDING ⇒ servo **không bao giờ đóng**

* **File/line:** `firmware/main.cpp:443-455` — `if (!sensorValid) { if (state != DeviceState::FAULT) { state = DeviceState::FAULT; ...` (không có guard FEEDING).
  Bản W2 giữ nguyên: `simulation/wokwi_week2/sketch.ino:106` — `if (state != DeviceState::FEEDING) state = DeviceState::FAULT;`.
* **Trigger:** cảm biến hỏng (echo timeout) trong lúc đang ở chu kỳ xả (800 ms, cửa xem cứ 500 ms) ⇒ `state` đổi `FEEDING → FAULT`.
* **Hệ quả:** `updateFeeding()` (`main.cpp:489-493`) có `if (state != DeviceState::FEEDING) return;` ⇒ **không bao giờ** gọi `feederServo.write(SERVO_CLOSED_DEG)` ⇒ cửa xả **mở vô hạn**, không có ACK `completed`, không có `feed_completed`. Đây là hồi quy so với hành vi W2 mà AGENTS/PLAN yêu cầu giữ nguyên, và là lỗi an toàn cơ khí (hạt tràn, servo tải).
* **Closure test:** (mô phỏng) ép `forceSensorFault` **trong lúc** FEEDING ⇒ assert servo nhận lệnh `SERVO_CLOSED_DEG` trong ≤ 1 chu kỳ loop, `state` về IDLE/FAULT sau khi đóng, và vẫn có ACK `completed` (nếu lệnh từ xa).

### F-05 — P1 — Mở servo **rồi mới** publish ACK QoS1 ⇒ thời gian đóng cửa không được chặn

* **File/line:** `firmware/main.cpp:278-288` (`startFeedCycle`): `feederServo.write(SERVO_OPEN_DEG);` (284) → `publishAck(requestId, "accepted", "ok", false);` (288) → `mqttClient.endMessage()` (QoS 1).
* **Bằng chứng thư viện (đọc source, `ArduinoMqttClient` 0.1.8 trong `.pio/libdeps`):** `MqttClient::endMessage()` với QoS>0 chạy vòng `for (...) { poll(); ... }` chờ PUBACK, chặn tới `connectionTimeout` (**8 s**, đặt ở `main.cpp:577`); `poll()` lại có thể chờ đọc socket. Ngoài ra `onMqttMessage` được gọi **từ trong** `poll()` (MqttClient.cpp:568/595) ⇒ `publishAck` chạy **lồng trong callback**, và vòng `poll()` lồng có thể gọi lại `_onMessage` (đệ quy).
* **Hệ quả:** sau khi servo mở, ACK "accepted" có thể chặn tới ~8 s (và lâu hơn nếu socket read đứng) ⇒ `FEED_OPEN_MS` (800 ms) bị vượt ⇒ **cửa mở lâu hơn thiết kế**, và với lệnh flood có thể đệ quy callback. Điều này **phủ định** mục tiêu C-B05 "bound closure time".
* **Phân biệt bắt buộc:** đây là **defect tĩnh còn sót**; **không có** bằng chứng đo động nào về chuyển động (Wokwi runtime = Not run).
* **Closure test:** (1) source-level: `publishAck` **không** được gọi giữa `servo.write(OPEN)` và `servo.write(CLOSED)` — hoặc ACK phải được đẩy sang vòng lặp kế tiếp/queue không chặn; (2) runtime: đo `Serial` timestamp mở/đóng servo với broker ngắt kết nối giữa chừng, assert `closed - opened ≤ 1 × FEED_OPEN_MS + ngân sách chấp nhận được`.

### F-06 — P1 — Assertion "no cmd retained" của T13a là rỗng

* **File/line:** `mqtt-test.sh:227` (`mosquitto_sub ... --retained-only -W 10 > "$TMPD/t13.ret"`, **không** có `-v`) và `:230` (`CMD_RET=$(grep -c '/cmd' "$TMPD/t13.ret" || true)`), kết luận ở `:231-235`.
* **Quan sát độc lập (đã chạy, broker throwaway):** publish **retained** một lệnh vào `iotmypet27/feeder01/cmd`; chạy đúng lệnh capture payload-only của T13a ⇒ file chứa `{"requestId":"retprobe","action":"feed"}` và `grep -c '/cmd'` = **0**. Chạy lại với `-v` mới thấy `iotmypet27/feeder01/cmd {...}`.
* **Hệ quả:** verdict "T13a-graceful-restart-retained … cmd retained: none" **pass cả khi broker đang giữ một lệnh retained** — tức bằng chứng quan trọng cho C-B03 là **giả**. (Đáng chú ý: `evidence/W06/matrix-files/t13.ret` có 25 byte — đúng bằng payload, khớp với cơ chế này.)
* **Closure test:** publish retained cmd → chạy lại phần kiểm tra T13a ⇒ **phải FAIL**; sửa bằng cách capture `-v` và kiểm tra theo **cột topic**, không theo payload.

### F-07 — P1 — T6 không kiểm tra cách ly SUBSCRIBE giữa hai thiết bị

* **File/line:** `mqtt-test.sh:121-133` — T6 chỉ grep chuỗi `'Not authorized'` trong **stdout client** của 2 lần publish; phần "feeder02 sub saw nothing" trong message verdict là **khẳng định miệng**, không có phép kiểm tra nào (`t6.sub` không được grep).
* **Quan sát độc lập (đã chạy):** client `feeder01` subscribe `iotmypet27/feeder02/cmd` ⇒ broker trả **SUBACK thành công** (`Subscribed (mid: 1): 1`), không có lỗi; cơ chế chặn thực thi ở **tầng giao handoff** (không chuyển message) chứ không phải ở tầng subscribe. `evidence/W06/matrix-files/t6.sub` rỗng (0 byte) là hệ quả đúng như vậy.
* **Hệ quả:** ma trận tuyên bố "cross-device isolation" nhưng thực tế chỉ chứng minh "device không **publish** được sang cây người khác". Cách ly **subscribe→delivery** (mối đe dọa thật: đọc trộm lệnh của thiết bị khác) **chưa có bằng chứng**. RUNBOOK §9 mô tả đúng cơ chế (deny ở tầng giao handoff) nhưng ma trận thì không.
* **Closure test:** `feeder01` subscribe `iotmypet27/feeder02/cmd`; publish hợp lệ vào cây đó bằng account khác; assert subscriber **không nhận** message, **và** verdict ghi rõ mô hình thực thi (delivery-time, không phải SUBACK-level).

### F-08 — P1 — Panel "Lịch sử" của dashboard nhận sai cấu trúc dữ liệu

* **File/line:** `nodered/mypet-flow.json` — `tpl-history` (`ui_template`) dùng `ng-repeat="h in msg.payload track by $index"` và `h.t.slice(11,19)` ⇒ cần **mảng dòng**. Nhưng wiring: `fn-event` out#3, `fn-ack` out#0, `fn-build-cmd` out#0, `fn-sweep` out#1 đều gửi **object** (`{event,levelPct}`, `{requestId,status,reason}`, `{requestId,action,…}`, `{event:'ack_timeout',requestIds}`); chỉ `fn-freshness` out#1 gửi `{payload: hist}` (mảng dòng).
* **Quan sát độc lập (đã chạy, node:vm chạy đúng source của 5 node function trong flow):**
  ```
  fn-event      -> tpl-history out#3: typeof object, keys=event,levelPct   (rows? false)
  fn-ack        -> tpl-history out#0: typeof object, keys=requestId,status  (rows? false)
  fn-build-cmd  -> tpl-history out#0: typeof object, keys=requestId,action  (rows? false)
  fn-sweep      -> tpl-history out#1: typeof object, keys=event,requestIds  (rows? false)
  fn-freshness  -> tpl-history out#1: array[1]                            (rows? true)
  ```
* **Hệ quả:** `ng-repeat` trên một object ⇒ duyệt các **property** của object, `h.t` là `undefined` ⇒ `h.t.slice(...)` ném lỗi Angular ⇒ panel "Lịch sử" trống/lỗi. Đây là một deliverable bắt buộc (lịch sử sự kiện/ACK) của đề tài 27.
* **Closure test:** import flow vào Node-RED, kích hoạt 1 event + 1 ACK + 1 lệnh ⇒ assert panel hiện **≥3 dòng** có `t/kind/summary`, không có lỗi Angular trong console; đồng thời thêm test hàm cho `fn-event`/`fn-ack`/`fn-build-cmd`/`fn-sweep` (output tới template phải là mảng dòng).

### F-09 — P1 — Timeout 10 s ngắn hơn TTL lệnh 30 s, và ACK `completed` đến muộn bị bỏ ⇒ báo timeout giả

* **File/line:** `fn-sweep` (`nodered/mypet-flow.json`): điều kiện `now - base > 10000` với `base = pr.ackAt` (nếu `accepted`) hoặc `pr.ts`; đặt `pr.status='timeout'` (terminal). `fn-ack`: `const TERMINAL = { completed:1, rejected:1, timeout:1 }` và `if (pr && !TERMINAL[pr.status])` ⇒ **ACK `completed` đến sau khi đã `timeout` bị bỏ qua hoàn toàn**.
* **Bất biến mâu thuẫn trong cùng flow:** `fn-build-cmd` gửi `ttlMs: 30000`; `tab.info` ghi "TTL 30s (max 120s)"; nhưng sweep timeout **10 s**.
* **Quan sát độc lập (đã chạy, node:vm):** `fn-sweep` với `pending` = {a: accepted cũ, b: pending mới, c: completed} cho kết quả `{"a":"timeout","b":"pending","c":"completed"}` — **khớp** với `evidence/W06/function-tests-20261019.log`; nhưng test hiện có **không** có ca "timeout rồi completed tới muộn". Áp dụng logic hiện tại: sau `timeout`, `completed` tới muộn ⇒ `pr` là terminal ⇒ **không cập nhật** ⇒ dashboard vẫn hiện `timeout`.
* **Hệ quả:** thiết bị **đã cho ăn** nhưng dashboard báo `timeout` ⇒ người vận hành có thể bấm "Cho ăn ngay" lần nữa ⇒ **cho ăn trùng**. Đây đúng là điểm Control đã nêu ở `CONTROL_B_ASSESSMENT` ("accepted mất completed không timeout") nhưng hướng sửa mới tạo ra biến thể mới.
* **Closure test (bổ sung vào `function-tests.js`):** (a) `pending → sweep(timeout) → completed` ⇒ kết quả cuối phải phản ánh "completed sau timeout" (lịch sử có 2 dòng, không phải "timeout" là trạng thái cuối đơn độc); (b) timeout threshold phải ≥ TTL lệnh, hoặc khai báo rõ trong `tab.info` + hợp đồng.

### F-10 — P1 — Chuỗi "tín dụng → build firmware" bị đứt bởi F-01

* **File/line:** `firmware/main.cpp:6` (`#include "ca_cert.h"`), `firmware/ca_cert.h.example` (placeholder), `provision.sh:197-210` (`do_fw_header` đọc `$ROOT/certs/ca.crt`).
* **Quan sát độc lập (đã chạy):** `provision.sh fw-header` trên root provision bằng `provision.sh ca` ⇒ `ERROR: CA missing` (vì `certs/ca.crt` không tồn tại — F-01). Chỉ khi **tự tay** copy `ca.crt` vào `certs/` mới sinh được header (header đúng: 1 khối `BEGIN CERTIFICATE`, `PROGMEM R"PEM(...)"`).
* **Hệ quả:** `firmware/pet_feeder_esp32/src/` hiện **không có** `ca_cert.h` (đã xác minh) ⇒ `pio run` **không compile được** cho tới khi sinh header; mà sinh header thì cần F-01 được sửa. Đây là blocker trực tiếp cho bước "firmware build + Wokwi".
* **Closure test:** provision chuẩn → `fw-header` → `pio run` exit 0 → xoá header → `pio run` **phải fail với lỗi rõ ràng** (không phải lỗi lạ), và lỗi phải nói "chạy provision.sh fw-header trước".

### F-11 — P1 — Slice Wokwi (`simulation/wokwi_v2/`) không compile và không tới được broker

* **File/line:** `simulation/wokwi_v2/` gồm `sketch.ino` (**byte-identical** với `firmware/main.cpp`), `diagram.json`, `libraries.txt`, `README.md` — **không có** `ca_cert.h`; `README.md` (bước 2-5) không hề nhắc `ca_cert.h`.
* **Quan sát độc lập:** `cmp simulation/wokwi_v2/sketch.ino firmware/main.cpp` ⇒ identical ⇒ sketch **bắt buộc** include `ca_cert.h` mà Wokwi project không có ⇒ **compile error** khi dán vào Wokwi theo đúng README.
* **Hệ quả thứ hai (mạng):** `firmware/main.cpp:54` mặc định `MQTT_HOST="mypet-mqtt"` — tên **container Docker trên laptop**, không phân giải được từ Wokwi; `MQTT_USER` mặc định `feeder01` ✔ khớp ACL; `MQTT_PASS` mặc định rỗng ⇒ fail closed ✔. Đường Wokwi→laptop **chưa chốt** (đúng như RUNBOOK §6 nói) — nhưng README hiện vẫn hướng dẫn kiểm chứng bằng `mqttx … test.mosquitto.org:1883` (broker **công cộng**, plaintext) ⇒ **hướng dẫn cũ của B còn sót**, trái D-13.
* **Closure test:** (1) `simulation/wokwi_v2/` phải có `ca_cert.h` **được sinh từ CA đã provision** (hoặc README dẫn rõ bước sinh trước khi dán) — kiểm bằng `wokwi-cli lint`/build thật; (2) mọi lệnh trong README phải trỏ broker **cục bộ** và nói rõ đường Wokwi đang Not run; (3) không còn `test.mosquitto.org` trong tài liệu Wokwi.

### F-12 — P1 — Flow không thể kết nối broker ngay sau khi import

* **File/line:** `nodered/mypet-flow.json`: node `tls-local` có `"ca": ""` + `"verifyservercert": true`; node `brk-mypet27` có `"credentials": {}` (không có user/password), `usetls:true`, `protocolVersion:"4"`, `port:"8883"`.
* **Hệ quả:** broker bắt buộc `allow_anonymous false` ⇒ flow **không** đăng nhập được ⇒ không có telemetry ⇒ dashboard trống, và người vận hành dễ hiểu nhầm là broker hỏng. `ca:""` ⇒ TLS fail (thiết kế fail-closed là đúng, nhưng phải nói rõ trong runbook). Node-RED chỉ lưu credential broker trong `credentials` (không nằm trong export JSON) ⇒ bắt buộc nhập tay trong editor sau khi import.
* **RUNBOOK §5 chỉ ghi `docker network connect`**, không nói 2 bước bắt buộc này ⇒ thiếu hướng dẫn vận hành.
* **Closure test:** import flow (chưa nhập CA/credential) ⇒ Node-RED log phải nói rõ nguyên nhân (thiếu CA / thiếu credential); nhập CA + user `nodered` ⇒ kết nối TLS thành công, log mức `connected`; mọi bước này phải có trong RUNBOOK.

### F-13 — P2 — `private/log/` không được `provision.sh` tạo

* **File/line:** `provision.sh` (không có chỗ nào `mkdir` cho `log/` hay `backups/` — `backups/` do `backup.sh` tạo); `mosquitto/config/mosquitto.conf:23` (`log_dest file /mosquitto/log/mosquitto.log`); `docker-compose.mqtt.yml:22` bind-mount `${MYPET_PRIVATE:-./private}/log` → `/mosquitto/log`; `RUNBOOK.md:17-18` nói `private/` có `log/ backups/`.
* **Quan sát độc lập (đã chạy):** sau `provision.sh` trên root mới, cây `private/` **không** có `log/`; tôi phải tự tạo `/…/log` thì broker mới ghi được `mosquitto.log` (183 dòng trong lần thử của tôi).
* **Hệ quả:** Docker Desktop tự tạo thư mục bind-mount còn thiếu bằng **root:root** ⇒ broker (tự chạy với user `mosquitto`, theo log của chính nó) có thể **không ghi được** file log ⇒ `log_dest file` lỗi ⇒ trạng thái "healthy" và log vận hành của người dùng đều hỏng.
* **Closure test:** provision trên root mới ⇒ assert `private/log` tồn tại mode 0700 **trước** `compose up`; assert broker khởi động và file log tăng dòng.

### F-14 — P2 — Ma trận không chạy được ở môi trường cô lập và **phá hủy** broker thật nếu chạy

* **File/line:** `mqtt-test.sh:50` (`docker inspect mypet-mqtt`), `mqtt-test.sh:224` (`docker restart mypet-mqtt`), `mqtt-test.sh:241` (`docker kill -s KILL mypet-mqtt`); `mqtt-lib.sh:61-62` (`docker logs mypet-mqtt`).
* **Hệ quả:** (a) **tôi không thể** chạy lại ma trận độc lập trong container/project/network khác mà không sửa script ⇒ hạng mục "rerun ma trận độc lập" của prompt = **Not run** (lý do kỹ thuật, không phải do thiếu thời gian); (b) nếu người dùng chạy `mqtt-test.sh` trên broker **thật** (đã provision CA/credential thật), script sẽ **restart** và **SIGKILL** broker, đồng thời ghi/publish vào cây `iotmypet27/feeder01/...` thật (T5/T8 publish lên topic production) — RUNBOOK §3 **không cảnh báo** điều này.
* **Closure test:** thêm biến `--container/--project/--port/--host` để chạy cô lập; hoặc tối thiểu in cảnh báo lớn ở đầu script ("sẽ restart/kill broker `mypet-mqtt` và publish vào cây production") + chặn chạy khi `private/` chứa credential thật mà không có `--i-know`.

### F-15 — P2 — "Invalid ≠ 0%" mới chỉ đúng ở tầng hàm, chưa chứng minh ở dashboard

* **File/line:** `fn-telemetry` đặt `msg.level = valid ? t.levelPct : null` và gửi `null` vào `gauge-level` (`ui_gauge`, `format:"{{msg.level}}"`, min 0/max 100).
* **Quan sát:** test hàm chỉ assert `inv.ret[0] === null` (đúng) — nhưng `ui_gauge` với giá trị null có thể hiển thị **0** (mốc dưới) ⇒ mục tiêu "invalid sensor is never 0%" **chưa được chứng minh ở UI**.
* **Closure test:** import flow, inject telemetry `{"levelPct":0,"sensorValid":false,…}` ⇒ chụp/screenshot gauge (hoặc đọc DOM) và assert **không** hiển thị "0 %" mà hiện trạng thái `SENSOR FAULT (invalid)`.

### F-16 — P2 — `messageRetain()` trả `-1` sẽ bị đọc thành `retained = true` ⇒ **bỏ rơi lệnh hợp lệ**

* **File/line:** `firmware/main.cpp:377` — `bool retained = mqttClient.messageRetain();`
* **Bằng chứng thư viện:** `ArduinoMqttClient` 0.1.8 — `int MqttClient::messageRetain() const { if (_rxState == MQTT_CLIENT_RX_STATE_READ_PUBLISH_PAYLOAD) return _rxMessageRetain; return -1; }`.
* **Hệ quả:** nếu thư viện gọi callback ngoài trạng thái đó, `-1 → true` ⇒ lệnh **hợp lệ** bị bỏ (im lặng) — hậu quả nặng hơn việc nhận nhầm retained. Hiện tại callback luôn chạy trong đúng trạng thái (MqttClient.cpp:568/595 ⇒ sau đó mới chuyển state), nên **chưa** xảy ra trên đường đi hiện tại — đây là **defect phòng thủ**, không phải lỗi đang xảy ra.
* **Closure test:** đổi thành `mqttClient.messageRetain() == 1` và thêm assert tĩnh (grep) trong CI/review checklist.

### F-17 — P2 — `poll()` trong FEEDING không có read timeout ⇒ trễ đóng cửa tới keepalive

* **File/line:** `firmware/main.cpp:607` (`mqttClient.poll()` chạy cả khi FEEDING), `:576` (`setKeepAliveInterval(30000)`), `:577` (`setConnectionTimeout(8000)`).
* **Hệ quả:** `poll()` đọc socket TLS; nếu kết nối "treo" (half-open), thao tác đọc có thể chặn tới ngưỡng keepalive 30 s. Vì `updateFeeding()` chạy **trước** khối network mỗi vòng lặp (`main.cpp:589`), vòng lặp kế tiếp mới đóng servo ⇒ **trễ đóng cửa tới vài giây–30 s**. Không có mốc thời gian nào ràng buộc điều này ở tầng source.
* **Phân biệt:** đây là **phân tích source**, chưa phải **đo động**; Wokwi runtime = Not run.
* **Closure test:** đặt socket read timeout ngắn cho phiên FEEDING (hoặc bỏ `poll()` khi FEEDING và dời xử lý lệnh sang vòng sau), rồi đo `closed - opened` khi broker ngắt kết nối giữa chừng.

### F-18 — P2 — Build không tái lập (thư viện/platform không pin)

* **File/line:** `firmware/platformio.ini:5-12` — `platform = espressif32` (không pin), `lib_deps = madhephaestus/ESP32Servo / arduino-libraries/ArduinoMqttClient / bblanchon/ArduinoJson` (không pin phiên bản).
* **Quan sát độc lập (đã chạy, chỉ đọc):** `.pio/libdeps/esp32dev/` hiện có `ArduinoJson 7.4.3`, `ArduinoMqttClient 0.1.8`; platform cài `espressif32 7.1.3`; framework `framework-arduinoespressif32 4.20017.260907`.
* **Hệ quả:** code dùng **API ArduinoJson v7** (`JsonDocument`, `vIssued.is<long>()`) — nếu registry resolve xuống v6 thì **build hỏng**; đây cũng là rủi ro cho **slice Wokwi** (`libraries.txt` ghi "ArduinoJson" không phiên bản).
* **Closure test:** pin `ArduinoJson@7.4.3`, `ArduinoMqttClient@0.1.8`, `ESP32Servo` và `platform` theo phiên bản đang dùng; build lại từ cache sạch và ghi hash lockfile vào evidence.

### F-19 — P2 — Backup/restore: volume name hardcode, `rm -f /data/*` không xóa dotfile, không tự verify

* **File/line:** `backup.sh:11` (`VOL="mypet-mqtt_mqtt_data"`), `:42-44` (`docker run … sh -c 'rm -f /data/* && cp -a /stage/. /data/'`), `:46-49` (in `RESTORE OK` **không** kiểm chứng), `:8` (`ROOT="${MYPET_PRIVATE:-$BASE/private}"`).
* **Quan sát độc lập (đã chạy, chỉ đọc archive):** `evidence/W06/backup-ephemeral-20261019.tgz` chứa **đúng 1 entry**: `./mosquitto.db` (212 byte) — không có `mosquitto.db` ẩn/dotfile ⇒ `rm -f /data/*` hiện đủ cho dữ liệu hiện tại, nhưng **không** bảo đảm nếu broker tạo file ẩn/khác trong `/mosquitto/data`.
* **Hệ quả:** nếu người dùng đổi `MYPET_PRIVATE` hoặc chạy compose bằng project name khác, `VOL` **vẫn trỏ** volume cũ ⇒ `docker run -v mypet-mqtt_mqtt_data:/data` có thể **ghi đè volume rỗng** hoặc không ghi vào volume đang dùng ⇒ mất dữ liệu mà báo "RESTORE OK".
* **Closure test:** restore phải **tự kiểm chứng** (retained-only sub + healthcheck) và **fail** nếu không đạt; volume name lấy từ `docker compose config`/label thay vì hardcode; dùng `rm -rf /data/*` có kiểm soát trong container tạm (không phải host).

### F-20 — P2 — Hai lệnh `docker compose` trong tài liệu **không tương thích**, một lệnh **fail**

* **File/line:** `IMPLEMENT_LOCAL_BROKER.md` §6.2 dùng `MYPET_PRIVATE=mosquitto/private docker compose -f mosquitto/docker-compose.mqtt.yml up -d`; `RUNBOOK.md` §2 dùng `cd mosquitto && docker compose -f docker-compose.mqtt.yml up -d` (mặc định `${MYPET_PRIVATE:-./private}`).
* **Quan sát độc lập (đã chạy, chỉ render config, **không** start):** lệnh trong report ⇒ exit 1, `service "mqtt" refers to undefined volume mosquitto/private/acl: invalid compose project` (vì `MYPET_PRIVATE` là đường dẫn **tương đối không có `./`**, compose hiểu là *named volume*). Lệnh trong RUNBOOK ⇒ render đúng, bind-mount trỏ `…/mosquitto/private/{acl,passwd,certs,health.opts,log}`.
* **Hệ quả:** người dùng làm theo report sẽ **không start được broker**; người dùng làm theo RUNBOOK thì được. Phải chốt **một** lệnh duy nhất (và `MYPET_PRIVATE` nên là **đường dẫn tuyệt đối**).

### F-21 — P2 — Dashboard không biết "thiết bị đã cũ" (status/LWT không có age)

* **File/line:** `firmware/main.cpp:424` (will `TOPIC_STATUS` payload `"offline"`, retained), `:431` (birth `"online"`, retained); flow: `in-status` → `text-status` (`format:"{{msg.payload}}"`), không có node nào đo tuổi của status.
* **Hệ quả:** nếu thiết bị mất điện/broker chết, retained `status` vẫn là `"online"` ⇒ dashboard hiện "online" **mãi** ⇒ operator tin là thiết bị còn sống. `fn-freshness` chỉ đo tuổi của **telemetry**, không đo tuổi của **status**; firmware cũng không gửi timestamp/seq trong status.
* **Closure test:** firmware gửi `status` có `msgSeq`/`uptimeS`/timestamp; flow tính last-seen của status và hiện "STALE (N s)" khi quá hạn; test bằng cách dừng publish và chờ ngưỡng.

### F-22 — P2 — `ttlMs` số thập phân bị cắt cụt thay vì từ chối; `is<long>()` vô nghĩa trên ESP32

* **File/line:** `firmware/main.cpp:308-311` (`(vIssued.is<long>() || vIssued.is<double>())`, `(vTtl.isNull() || vTtl.is<long>() || vTtl.is<double>())`), `:322` (`vTtl.as<int64_t>()`).
* **Quan sát độc lập (đã chạy: biên dịch và chạy test với **ArduinoJson 7.4.3** đúng bản trong `.pio/libdeps`):**
  ```
  {"issuedAt":1792403396000,"ttlMs":30000}   → typesOk=1  ttl.as=30000
  {"issuedAt":"1792403396000",...}            → typesOk=0  (string bị từ chối ✔)
  {"ttlMs":"30000"}                           → typesOk=0  ✔
  {"ttlMs":2.5}                               → typesOk=1  ttl.as=2   ← cắt cụt
  {"ttlMs":120001}                            → typesOk=1  → bị từ chối ở tầng range ✔
  ```
* **Hệ quả:** `ttlMs: 2.5` bị hiểu thành 2 ms ⇒ lệnh **hết hạn tức thì** (nhưng vẫn "hợp lệ" về kiểu ⇒ bị từ chối bởi tầng range/expired chứ không phải "malformed" — thông báo sai nguyên nhân). Về `is<long>()`: trên ESP32 32-bit, `long` là 32-bit ⇒ epoch-ms **không** vừa `long` ⇒ chỉ đi qua được nhánh `is<double>()`; biểu thức nên viết là `is<int64_t>()`/`is<double>()` để đúng ý nghĩa.
* **Closure test:** test bảng type/range (string, số thập phân, 0, âm, > 120000, thiếu field) với kỳ vọng rõ ràng cho từng case.

### F-23 / F-24 / F-25 / F-26 — P3 (tóm tắt)

* **F-23:** `mqtt-lib.sh:63` `denied_pub()` không được dùng ở đâu và pattern `'Denied PUBLISH'` là **DEBUG** (RUNBOOK §9 nói rõ) ⇒ nếu ai đó dùng hàm này sẽ luôn nhận 0 ⇒ dead code gây hiểu sai.
* **F-24:** Verdict publish-denial phụ thuộc **chuỗi** `"Not authorized"` của client (MQTT v5). Quan sát độc lập: client in `Warning: Publish 1 failed: Not authorized.` với **exit 0**, còn connect-denial in `Connection error: Not authorized` với **exit 135** ⇒ logic hiện tại đúng, nhưng gắn vào chuỗi của client là **thay đổi theo phiên bản**; nên assert theo **exit code + mã lý do** nếu có, và ghi rõ phiên bản client vào evidence.
* **F-25:** `provision.sh:43` `mkpriv()` định nghĩa nhưng **không được gọi** (dead code) — chế độ file được set rải rác; nên dùng `mkpriv` để có một nơi duy nhất cho 0700/0600.
* **F-26:** `firmware/main.cpp:344-352` lệnh bị từ chối `no_time_sync` cũng được `markSeen` ⇒ cùng một `requestId` **không bao giờ** dùng lại được (kể cả khi đồng hồ đã đồng bộ) — tương thích với "không retry" nhưng cần nói rõ trong hợp đồng, vì `nodered` tạo `requestId` mới mỗi lần nên ảnh hưởng nhỏ.

---

## 4. Bảng đóng C-B01–C-B05 (nguồn đã giải quyết ≠ runtime đã chứng minh)

| Mã | Source resolution (Review đã đọc) | Kết quả runtime | Khoảng trống còn lại |
|---|---|---|---|
| **C-B01** ACK vòng đời | `fn-ack` có máy trạng thái terminal (`completed/rejected/timeout`), `accepted` không terminal, ACK trễ/trùng/thứ tự-sai **không** phá trạng thái (đã kiểm bằng node:vm: `accepted` sau `completed` bị bỏ ✔) | **Not run** (flow chưa import, broker chưa có trong Node-RED) | F-09 (timeout 10 s < TTL 30 s; `completed` sau `timeout` bị bỏ ⇒ báo timeout giả ⇒ rủi ro cho ăn trùng); F-08 (lịch sử hỏng ⇒ ACK khó theo dõi); `fn-sweep` **prune** có thể xóa request còn `pending` (chưa có test) |
| **C-B02** no_time_sync / type / range | `handleCommand` (`main.cpp:300-360`): `no_time_sync` **trước** khi ra lệnh, kiểm tra kiểu `requestId/action/issuedAt/ttlMs`, range `ttl ∈ (0, 120000]`, `age ∈ [-5000, ttl]`, duplicate không bao giờ ra lệnh; nút cục bộ **không** bị ảnh hưởng (`requestFeedLocal` không qua `handleCommand`) | **Not run** | F-22 (`ttlMs` thập phân bị cắt cụt; `is<long>()` sai nghĩa trên 32-bit); F-26 (`no_time_sync` đánh dấu "đã thấy" ⇒ không dùng lại được `requestId`); cờ `timeSync` trong ACK có nhưng flow **không** dùng để cảnh báo "thiết bị chưa đồng bộ đồng hồ" |
| **C-B03** retained | Firmware: `messageRetain()` (`main.cpp:377`) ⇒ lệnh retained **bị bỏ trước khi** ra lệnh ✔; Flow: `out-cmd` có `"retain":"false"` ✔; `ca_cert.h` được sinh cục bộ, không commit ✔ | **Not run** | F-06 (assertion "no cmd retained" của ma trận là rỗng ⇒ bằng chứng C-B03 hiện **không đáng tin**); F-10/F-11 (header CA sinh hỏng ⇒ chưa build được; slice Wokwi thiếu header); chưa có ca retained/reconnect/reboot trong cây cô lập `iotmypet27/testbed/`; giới hạn reboot (dedup ring 20 mục trong RAM) **chưa** được ghi rõ trong hợp đồng |
| **C-B04** retained vs live, stale, invalid | `fn-telemetry` (`live = msg.retain !== true`, invalid ⇒ `level:null` + `SENSOR FAULT (invalid)`, lưu `lastTelemetry`), `fn-freshness` (nhãn NO DATA / LIVE / STALE > 15 s, history 1 lần) — đã kiểm bằng node:vm, 7/7 khớp log Implement | **Not run** | F-15 (gauge null có thể hiện 0%); F-08 (panel lịch sử hỏng ⇒ "once-only history" không hiện được); F-21 (status/LWT không có age ⇒ "online" giả khi thiết bị chết); firmware `publishTelemetry` retained ✔ nhưng **không** có heartbeat riêng cho status |
| **C-B05** không chặn servo khi FEEDING | `loop()` (`main.cpp:589` `updateFeeding` **trước** khối network), `:603` bỏ `ensureMqtt()` khi FEEDING, `:608-611` không publish telemetry khi FEEDING | **Not run** (không có đo động nào; Wokwi runtime chưa chạy) | **F-05** (publish ACK ngay sau khi mở servo ⇒ chặn tới 8 s ⇒ không bound thời gian đóng cửa); **F-17** (`poll()` không có read timeout); **F-04** (cảm biến lỗi trong FEEDING ⇒ servo **không đóng** — chặn tín hiệu ngay cả khi mọi thứ mạng đúng) |

---

## 5. Kiểm tra độc lập đã thực sự chạy vs bằng chứng chỉ có của Implement

**Đã chạy độc lập (lượt trước của session Review, đúng phạm vi `REVIEW_LOCAL_PROMPT.md`):**

| # | Kiểm tra | Kết quả |
|---|---|---|
| I-1 | `shasum -a 256 -c SHA256SUMS` trong snapshot | 19/19 OK; hash manifest `756998e4…` khớp |
| I-2 | So working tree ↔ snapshot (7 file) | không drift ảnh hưởng; `simulation/wokwi_v2/sketch.ino` ≡ `firmware/main.cpp` |
| I-3 | `bash -n` cho 4 script `mosquitto/scripts/*` + `evidence/regress-lib.sh` | tất cả syntax OK |
| I-4 | `docker compose config` (2 dạng) | lệnh RUNBOOK OK; lệnh trong report **fail** (F-20) |
| I-5 | `provision.sh ca` trên root mới | `cp`/`chmod` lỗi, `certs/` không tồn tại, exit 0 (F-01) |
| I-6 | `provision.sh server-cert` sau đó | SAN đúng: `mypet-mqtt, host.docker.internal, localhost, host.wokwi.internal, 127.0.0.1` |
| I-7 | `provision.sh users` với 8 cặp mật khẩu throwaway | tạo đủ 7 user, `passwd`/`health.opts`/`acl` mode 0600, hash `$7$`; chạy lại ⇒ `KEEP` hết (idempotent) |
| I-8 | `provision.sh users` khi stdin **EOF** | lỗi/thoát (nhánh 2) — cùng gốc với treo vô hạn (F-02) |
| I-9 | `provision.sh fw-header` | fail "CA missing" (F-10); sau khi copy `ca.crt` vào `certs/` thì sinh header đúng |
| I-10 | `mosquitto --test-config` **trong image đã pin** với conf + vật liệu throwaway | "Configuration file is OK", exit 0 |
| I-11 | Kiểm tra path `.so` **trong image đã pin** | `/usr/lib/mosquitto_password_file.so` và `mosquitto_acl_file.so` **tồn tại** ⇒ đường dẫn plugin trong `mosquitto.conf` đúng |
| I-12 | Broker throwaway **cô lập** (container tên riêng, network riêng, `127.0.0.1:18883`, credential throwaway) — anonymous, plaintext, ACL theo vai trò, retained, healthcheck, đọc file log | anon → `Not authorized` exit 135 ✔; plaintext tới cổng TLS → lỗi ✔; publish bị chặn → `Warning: Publish 1 failed: Not authorized.` (exit 0) ✔; publish được trong phạm vi ✔; retained cmd **có** giao tới subscriber (r1=1) và **không** xuất hiện trong capture payload-only ⇒ **F-06**; `health.opts` lệch mật khẩu → exit 5 ⇒ **F-03**; `feeder01` subscribe cây `feeder02` vẫn **SUBACK thành công** ⇒ **F-07**; `mosquitto_acl_file.so` cảnh báo "world readable" khi file 0644 ⇒ cần 0600 như script đã làm |
| I-13 | `regress-lib.sh` (chạy từ bản **staged** có hash khớp manifest) | 5/5 PASS, exit 0 — xác nhận fix shell-hang của `ask_pw` là thật |
| I-14 | `function-tests.js` chạy lại với flow của snapshot | 7/7 PASS, exit 0 (khớp log Implement) |
| I-15 | Kiểm tra wiring `tpl-history` bằng node:vm | 4/5 producer gửi **object** không phải mảng dòng ⇒ **F-08** |
| I-16 | `openssl verify` trên cert sinh từ `san.cnf` | `verify_hostname mypet-mqtt` OK; `wrong.example` → hostname mismatch ✔; IP 127.0.0.1 OK qua `verify_ip` |
| I-17 | Bảng type/range ArduinoJson 7.4.3 (biên dịch + chạy) | ⇒ **F-22** |
| I-18 | Đọc source `WiFiClientSecure` (framework 4.20017.260907) | có CA ⇒ `MBEDTLS_SSL_VERIFY_REQUIRED`; `mbedtls_ssl_set_hostname` theo host ⇒ **xác nhận claim "CA set ⇒ verify + SNI hostname"**; `setInsecure` **không** được gọi trong source của dự án ✔ |
| I-19 | Đọc source `ArduinoMqttClient` 0.1.8 | `messageRetain()` trả `-1` ngoài state ⇒ **F-16**; `endMessage()` chờ PUBACK tới `connectionTimeout` ⇒ **F-05** |
| I-20 | Quét bí mật trong snapshot + `evidence/W06` | không có private key, không có hash `$7$`, không có nội dung `health.opts`; chỉ `ca_cert.h.example` chứa khối PEM **placeholder** ✔; `nodered/mypet-flow.json` không có credential nhúng ✔ |
| I-21 | Đọc source Node-RED 5.0.8 (trong image) | `mqtt out` chỉ publish khi `node.connected` ⇒ **lệnh khi broker rớt bị rơi, không queue** (khớp `tab.info`) — nhưng node cũng **không** báo lỗi cho flow ⇒ người vận hành không thấy "lệnh đã mất" ⇒ xem F-09/ghi chú §8 |
| I-22 | `node-red-dashboard` trong image `nodered/node-red:latest` | **KHÔNG** có sẵn (đã cài vào `/data` theo W04) ⇒ import flow cần module dashboard đã cài (đúng trạng thái laptop) |

**Bằng chứng CHỈ của Implement (chưa được kiểm chứng độc lập):** ma trận 15/15 (T1–T13b), backup/restore, `pio run` với CA throwaway, `wokwi-cli lint`. Lý do không rerun: script **hardcode** tên container `mypet-mqtt` và **restart/SIGKILL** broker ⇒ không chạy được trong môi trường cô lập mà không sửa file của Implement (F-14) ⇒ **Not run**.

**Chưa chạy (Not run) tuyệt đối:** Wokwi runtime (ESP32 thật trong trình duyệt, TLS handshake, NTP, feed cycle, ACK thật); import flow vào Node-RED; dashboard hiển thị; E2E; mọi chứng nhận thủ công của người dùng. **Không có PASS nào cho các mục này.**

---

## 6. Sẵn sàng theo ba hướng

### 6.1 Tín dụng cục bộ (provision CA/user/cert) — **CHƯA SẴN SÀNG (chặn bởi P0)**

Đường đi được tài liệu mô tả (`provision.sh` → `compose up` → `mqtt-test.sh`) **gãy ở bước đầu**: F-01 (CA copy vào `certs/` hỏng), F-02 (EOF treo), F-03 (healthcheck không bao giờ healthy nếu 2 lần nhập lệch), F-13 (`log/` không được tạo), F-20 (hai lệnh compose mâu thuẫn). Chưa có **credential thật** nào trên máy (đúng như báo cáo) — đây là điều **tốt** (không rò rỉ), nhưng nghĩa là **chưa có** bằng chứng nào rằng luồng provision tạo ra một broker **healthy** trên laptop này.

### 6.2 Tích hợp Node-RED — **CHƯA SẴN SÀNG (chặn bởi P1)**

Cần: 2 bước thủ công sau import (paste CA, nhập user `nodered`) chưa được RUNBOOK ghi (F-12); attach network đã có hướng dẫn + rollback đúng (`RUNBOOK.md` §5, không recreate Node-RED ✔); panel lịch sử hỏng (F-08); chưa có bằng chứng nào cho dashboard. Ghi chú môi trường: container `iot-nodered` hiện ở trạng thái **Exited (137)** (tôi **không** tự khởi động lại).

### 6.3 Wokwi / E2E — **NOT RUN (chưa có đường, chưa có token, chưa có bằng chứng)**

Slice `simulation/wokwi_v2/` **không compile được** (F-11) và `MQTT_HOST` mặc định không phân giải được ngoài laptop; đường Wokwi→local **chưa chốt** (RUNBOOK §6 nêu 3 lựa chọn, đều cần quyết định của người dùng/Control, và **không** nên tự chọn tunnel công khai). Không có bằng chứng Wokwi nào trong workspace cho checkpoint này.

---

## 7. Vấn đề phụ thuộc nhau (điểm giao)

```
F-01 (certs/ca.crt không được tạo)
   ├──► F-10 (fw-header fail ⇒ firmware không build được)
   ├──► F-03 (health.opts trỏ /mosquitto/certs/ca.crt ⇒ healthcheck không bao giờ healthy)
   └──► F-11 (slice Wokwi không có ca_cert.h ⇒ không compile)
F-06 (assertion "no cmd retained" rỗng) ──► làm mất giá trị bằng chứng C-B03
F-04 (cảm biến lỗi trong FEEDING)        ──► làm hỏng C-B05 dù mọi thứ mạng đúng
F-08 + F-09 (lịch sử hỏng, timeout sai)  ──► làm hỏng C-B01/C-B04 ở tầng dashboard
```

---

## 8. Các test **nên** chạy sau (chưa chạy, đề xuất cho Implement/Review lượt sau)

1. **Rerun ma trận độc lập** — cần `mqtt-test.sh` nhận `--container/--project/--port/--network` và **không** được chạm broker thật (F-14). Chỉ khi đó mới có "matrix rerun độc lập"; hiện tại là **Not run**.
2. **Chốt chặn EOF của `read_pw_twice`** rồi chạy 3 ca: EOF ngay; sai-một-lần-rồi-EOF; nhập đủ ⇒ hỏi lại với EOF ⇒ kết luận rõ (F-02).
3. **Healthcheck âm tính có chẩn đoán**: provision với `health.opts` lệch ⇒ health log phải chỉ ra nguyên nhân, không phải chỉ "unhealthy" (F-03).
4. **Test "no cmd retained" có nghĩa**: publish retained cmd ⇒ T13a **phải FAIL**; sửa bằng capture `-v` (F-06).
5. **Test cách ly subscribe→delivery**: `feeder01` subscribe `feeder02/cmd`, publish hợp lệ vào đó, assert **không** nhận message (F-07).
6. **Đo động C-B05 trong Wokwi**: timestamp mở/đóng servo khi (a) broker ngắt kết nối giữa chừng, (b) ACK chậm; assert `closed-opened ≤ 1×FEED_OPEN_MS + ngân sách` (F-05/F-17). **Chỉ Wokwi mới cho bằng chứng chuyển động.**
7. **Test cảm biến lỗi giữa FEEDING**: ép FAULT khi đang xả ⇒ assert servo đóng và ACK `completed` còn tới (F-04).
8. **Test dashboard**: import flow, inject telemetry invalid/valid/stale, bấm nút, kiểm tra gauge ≠ 0% khi invalid, panel lịch sử có dòng, ACK hiển thị đúng (F-08/F-15).
9. **Test Node-RED mất broker**: dừng broker ⇒ bấm nút ⇒ assert (a) không có lệnh nào được queue/phát lại khi broker lên, (b) người dùng **thấy** cảnh báo "lệnh không gửi được" (hiện Node-RED im lặng — I-21).
10. **Build sạch + tái lập**: xoá `.pio`, pin thư viện, build lại, ghi hash lockfile (F-18).

---

## 9. Bài giao tối thiểu cho Implement (gợi ý, không tự sửa)

> Phạm vi: **chỉ** gói broker/flow/firmware nguồn; **không** provision credential thật, **không** start/restart Node-RED thật, **không** mua/đăng ký gì, **không** chọn đường Wokwi, **không** import flow thật.

**L-1 — Bắt buộc (P0), gói `mosquitto/scripts/provision.sh` + `mosquitto/config` + `mosquitto/RUNBOOK.md`:**
* Tạo `certs/` **trước** khi copy CA (F-01) và **fail loudly** nếu bất kỳ bước nào lỗi (không exit 0 kèm lỗi).
* Chặn EOF trong `read_pw_twice` (thoát với thông báo tường minh, không quay vòng) (F-02).
* `health.opts` **dùng lại** đúng mật khẩu vừa tạo cho account `healthcheck` (không hỏi lần hai) (F-03).
* Tạo `private/log/` (0700) trong provision (F-13).
* Chốt **một** lệnh `docker compose` duy nhất trong RUNBOOK (đường dẫn tuyệt đối) và dùng nhất quán ở mọi tài liệu (F-20).
* **Không** sửa `firmware/`, `nodered/`, `simulation/` trong gói này.

**L-2 — Bắt buộc (P1), gói `firmware/main.cpp`:**
* Khôi phục guard FEEDING của W2 trong `updateSensor` (F-04).
* Không publish ACK (QoS1) **giữa** mở servo và đóng servo: dời ACK ra khỏi đường đồng bộ của chu kỳ xả (F-05); cân nhắc `messageRetain() == 1` (F-16).
* `ttlMs` phải là số nguyên; dùng `is<int64_t>()`; bổ sung giới hạn/định nghĩa cụ thể cho `requestId` (F-22).

**L-3 — Bắt buộc (P1), gói `nodered/mypet-flow.json` (+ `evidence/function-tests.js`):**
* Sửa wiring `tpl-history` để mọi producer gửi **mảng dòng lịch sử** (F-08).
* Đồng bộ timeout của `fn-sweep` với TTL lệnh và **không bỏ** ACK `completed` tới muộn sau `timeout` (ghi "completed sau timeout" thay vì giữ "timeout" làm trạng thái cuối) (F-09).
* Không prune request còn `pending` (hoặc chỉ prune sau khi đã terminal).

**L-4 — Bắt buộc (P1), gói build/tài liệu:**
* Pin phiên bản thư viện + platform; thêm `extra_scripts`/hướng dẫn build với CA header (F-18).
* Cập nhật `simulation/wokwi_v2/README.md`: bỏ lệnh `test.mosquitto.org`, nói rõ cần `ca_cert.h` và đường Wokwi đang **Not run** (F-11).

**L-5 — P2, gói test harness:** tham số hoá `mqtt-test.sh` để chạy cô lập (`--container/--port/--network`), cảnh báo phá hủy khi chạy với broker thật, sửa assertion T13a (topic-level), bổ sung ca subscribe-isolation (F-06/F-07/F-14).

**Điều kiện nhận lại:** Review lượt sau chỉ cần **3 file** thay đổi (`provision.sh`, `main.cpp`, `mypet-flow.json`) + `RUNBOOK.md` + `mqtt-test.sh`, kèm hash mới và log chạy lại **giới hạn thời gian, có cleanup child process** (yêu cầu từ `CONTROL_REVIEW_ABORT_CHECK.md`).

---

## 10. Giới hạn của lượt review này

* Lượt resume là **static-only** theo `REVIEW_LOCAL_RESUME_PROMPT.md`; các quan sát động lập ở §5 đến từ **lượt trước** của chính session Review (được phép theo `REVIEW_LOCAL_PROMPT.md`), không phải từ lượt resume.
* **Không** có PASS cho Wokwi/E2E/dashboard; **không** có xác nhận thủ công của người dùng; **không** có sửa file nào (snapshot lẫn Implement files đều nguyên vẹn — kiểm tra lại bằng `shasum -c SHA256SUMS` sau khi review).
* Ma trận 15/15 của Implement **chưa** được tái lập độc lập (lý do kỹ thuật: F-14). Các ô "PASS" trong `evidence/W06/` là **claim của Implement**, chỉ một phần được hỗ trợ bởi các kiểm tra độc lập ở I-12/I-13/I-14.
* Các cơ chế Mosquitto/Node-ESP32 được kết luận **qua source của image/thư viện đã pin** (I-10/I-11/I-18/I-19/I-21), không phải qua hành vi runtime của ESP32.
* Hạng mục "chứng minh chuyển động" (F-04/F-05/F-17) **bắt buộc** cần Wokwi runtime — hiện Not run.

---

## 11. Đối chiếu yêu cầu môn học (workbook) — mức đáp ứng của checkpoint LOCAL

Theo `docs/DOI_CHIEU_YEU_CAU_GIANG_VIEN.md` (đọc workbook gốc, đề tài 27): kiến trúc 4 tầng, uplink/downlink/ACK, và demo "command và lịch đều tạo được chu kỳ xả định lượng" là phần bắt buộc; phần cứng thật là bonus ≤ 5 điểm.

| Deliverable bắt buộc | Mức đáp ứng của LOCAL-20261019 | Ghi chú |
|---|---|---|
| Tầng 2 — MQTT over TLS | **Đạt ở mức cấu hình** (broker TLS-only 8883, loopback, CA riêng, không `setInsecure`) | Chưa có **bằng chứng runtime** từ ESP32 (F-11) |
| Tầng 3 — Broker + Node-RED Scheduler | **Đạt ở mức cấu hình**: broker có auth/ACL theo vai trò; flow có cron 07:00/18:00 + 2 nút | Flow **chưa import**; xem F-12; lịch chạy theo **giờ container** (tab.info đã ghi rõ) |
| Uplink (sensor → broker → dashboard) | **Đạt ở mức source** (`publishTelemetry` retained, `publishEvent`) | Chưa chạy; xem F-21 (status không có age) |
| Downlink (dashboard/schedule → servo) | **Đạt ở mức source** (`fn-build-cmd` → `out-cmd` retain=false; firmware `handleCommand`) | Chưa chạy; **rủi ro C-B05 chưa đo** (F-04/F-05/F-17) |
| Phản hồi ACK | **Đạt ở mức source** (accepted→completed/rejected, timeout=UNKNOWN) | F-09 (báo timeout giả), F-08 (lịch sử hỏng) |
| Simulation hoạt động | W2 giữ nguyên ✔; V2 **không compile được** | F-11 |
| Dashboard / cảnh báo từ xa | **Chưa** | F-08/F-15 |
| Video demo bình thường + cảnh báo/lỗi | **Chưa** (không có bằng chứng mới) | Không suy ra từ log broker |
| Topic map + payload mẫu | **Đạt** (nhất quán giữa firmware/ACL/flow) | Xem F-22 cho phần validation |
| BOM chi tiết cho mẫu thật | **Đạt ở mức khung** (`docs/BOM_MOUNTING_CHECKLIST.md`, ghi rõ "đề xuất, chưa đo") | Đúng ranh giới bằng chứng |

⇒ Checkpoint LOCAL **tiến triển đúng hướng** ở tầng cấu hình, nhưng **chưa** tạo ra bằng chứng runtime nào cho rubric; ba P0 ở §3 là blocker cho bước "tín dụng thật", và F-04 là blocker cho bước "chu kỳ xả đúng" (nếu cảm biến lỗi giữa lúc xả, cửa không đóng).

## 12. Standards / maintainability (tách riêng)

* **Tích cực:** tách `mqtt-lib.sh` thành **definitions-only** (đúng bài học của `CONTROL_HUNG_MQTT_DIAGNOSIS`); mật khẩu không bao giờ nằm trong argv (opts-file 0600, `health.opts` mount read-only); `docker-compose` **pin theo digest**; cấu hình Mosquitto **2.1-valid** (đã kiểm `--test-config` trong chính image đã pin); không có `setInsecure`/plaintext/public-broker fallback trong source; `ca_cert.h` **không** commit; `.gitignore` loại `private/`, `ca_cert.h`.
* **Cần cải thiện:** `mkpriv()` chết trong khi quyền file được set rải rác (F-25); `denied_pub()` chết (F-23); `provision.sh` 216 dòng làm 4 việc (CA/cert/users/header) với `case` phẳng — tách `ca|server-cert|users|fw-header` thành hàm con đã có, nhưng `all` chạy tuần tự nên lỗi ở bước đầu **không chặn** bước sau (chính là F-01); `mqtt-test.sh` 264 dòng trộn ma trận với hậu xử lý container (restart/kill) — nên tách "verdict" khỏi "hành động phá hủy"; flow `tab.info` dài nhưng **có** ghi rõ giới hạn (container time, drop khi broker rớt) — điểm tốt, nên giữ và cập nhật khi đổi hợp đồng (F-09, F-21).
* **Quy ước bằng chứng trong workspace được tôn trọng:** không viết số đo/kích thước chưa đo, không quy kết quả mô phỏng thành bằng chứng cơ khí, không trình bày Wokwi/ESP32 là đã chạy. Điểm lệch duy nhất tôi thấy là thông báo verdict của ma trận (F-06/F-07) — "pass" vượt quá phạm vi đo.

## 13. Kiểm tra toàn vẹn sau review

* Snapshot: `shasum -a 256 -c SHA256SUMS` → **19/19 OK**; hash manifest vẫn `756998e42f73c8d8bb37080dd95b3d75336427a480401d7773423b3a268ecaa9` (đo lại **sau** khi review).
* Working tree: `firmware/pet_feeder_esp32/src/main.cpp` = `ed885b6e…`, `nodered/mypet-flow.json` = `f7171e9a…`, `firmware/pet_feeder_esp32/platformio.ini` = `ea3559e4…`; toàn bộ 9 file gói `mosquitto/` (compose, 3 config, 4 script, RUNBOOK) **SAME** với snapshot.
* Task packet: **chỉ** thêm `REVIEW_LOCAL.md`; không sửa file của Implement, không sửa snapshot, không commit/push, không provision credential thật, không start/restart Node-RED thật, không chọn đường Wokwi.
