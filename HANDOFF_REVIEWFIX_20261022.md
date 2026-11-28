# HANDOFF — IoT MyPet #27 — bản `REVIEWFIX-20261022`

**Người nhận:** teammate làm tiếp (Implement hoặc Review).
**Người giao:** chủ máy (`khoado`).
**Ngày:** 23/10/2026.

---

## 0. Đọc 3 file này trước, theo đúng thứ tự

| Thứ tự | File | Đọc để biết gì |
|---|---|---|
| 1 | `SOURCE_OF_TRUTH.md` | Quyết định của chủ máy (D-01…D-16). **Đây là nguồn đúng nhất.** File khác nói khác thì hỏi lại, đừng tự sửa |
| 2 | `IMPLEMENT_REVIEW_FIX_20261022.md` | Lượt vừa rồi đã sửa gì, chạy test gì, kết quả bao nhiêu |
| 3 | `FINDING_CLOSURE.md` (phần cuối) | Từng lỗi của Review đã đóng hay chưa |

Không cần đọc hết `outputs/`, slide, hay các file handoff cũ. Chúng có thể lỗi thời.

---

## 1. Đang ở đâu rồi?

**Một câu:** code, test và tài liệu đã xong và đã kiểm — nhưng **hệ thống chưa chạy thật lần nào** (chưa có Wokwi, chưa có tài khoản thật, chưa mở mạng).

### Đã xong và có bằng chứng

| Việc | Kết quả | Bằng chứng |
|---|---|---|
| 8 bộ test | **309 kiểm tra, 0 lỗi** | `evidence/W07/logs/*.log` |
| 3 lỗi nặng Review nêu (P1-1, P1-2, P1-3) | Đã sửa | bảng trong `FINDING_CLOSURE.md` |
| 6 lỗi mới do chạy test phát hiện | Đã sửa | mục "Product defects" trong `FINDING_CLOSURE.md` |
| Bản đóng băng (snapshot) | 54 file, hash `2bf10147…` | `.agent/tasks/deadline-2026-10-22/snapshots/REVIEWFIX-20261022/` |
| Gói bàn giao | 74 file | `outputs/mypet-reviewfix-20261022-candidate/` |

### Chưa xong (đừng tưởng là xong)

| Chưa làm | Vì sao |
|---|---|
| Chạy Wokwi (ESP32 giả lập) | Chưa có token Wokwi |
| TLS thật từ ESP32 → broker | Phụ thuộc Wokwi + tunnel |
| Servo quay, số gram hạt | Chưa có phần cứng |
| Lịch **07:00 / 18:00 thật** | Mới *tính* ra mapping, và chứng minh "đồng hồ có kích hoạt" bằng cron 1 phút. Chưa ngồi chờ đúng 7h sáng |
| Điện thoại thật mở dashboard | Chưa bật mạng LAN |
| Tài khoản MQTT thật | Chưa ai gõ mật khẩu thật |
| Import flow vào Node-RED thật | Đang chờ review xong |

---

## 2. Máy cần có gì

Mở Terminal, chạy từng dòng. Dòng nào báo `not found` thì cài cái đó.

```bash
docker version --format '{{.Server.Version}}'   # cần Docker Desktop ĐANG CHẠY
node --version                                  # cần >= 18
python3 --version                               # cần >= 3.10
openssl version
mosquitto_sub --help | head -1                  # mosquitto clients
python3 -m platformio --version                 # chỉ cần cho test build firmware
htpasswd 2>&1 | head -1                          # có sẵn trên macOS (không có -h)
```

Nếu thiếu:

```bash
brew install mosquitto node python@3.12
python3 -m pip install platformio
```

**Quan trọng:** mở Docker Desktop và đợi nó báo "running" trước khi chạy test. Test sẽ tự tạo container riêng, tự xoá — **không đụng** Node-RED của chủ máy.

---

## 3. Chạy test — bắt đầu từ cái nhẹ nhất

Tất cả lệnh chạy **từ thư mục gốc** của project:

```bash
cd /Users/khoado/Documents/ChatGPT/IoT_MyPet
```

### Bước 1 — 2 test nhanh (5 giây, không cần Docker)

```bash
node evidence/W07/function-tests.js nodered/mypet-flow.json
```

Mong đợi dòng cuối: `---- summary: PASS=64 FAIL=0`

```bash
bash evidence/W07/test-mqtt-guard.sh
```

Mong đợi: `---- harness: 21 case(s), 0 failure(s)`

### Bước 2 — test firmware (75 giây)

```bash
bash evidence/W07/test-firmware.sh
```

Mong đợi: `---- harness: 23 case(s), 0 failure(s)`

Nếu báo thiếu `ArduinoJson`, chạy 1 lần để tải thư viện:

```bash
python3 -m platformio run -d firmware/pet_feeder_esp32 -e esp32dev
```

### Bước 3 — 4 test cần Docker (chạy lần lượt, đừng chạy song song)

```bash
bash evidence/W07/test-provision.sh            # ~100 giây → 55 case
bash evidence/W07/test-dashboard-security.sh   # ~200 giây → 51 case
bash evidence/W07/test-staging.sh              # ~210 giây → 59 case
bash evidence/W07/test-broker-matrix.sh        # ~290 giây → 22 case
```

> Test thứ 4 (`matrix`) **có phá** container — nhưng chỉ phá container **tạm do nó tự tạo**. Nó sẽ **từ chối** nếu bạn trỏ vào broker thật. Đó là tính năng, không phải lỗi.

### Cách đọc kết quả

```
PASS  tên việc đã kiểm tra          ← đạt
FAIL  tên việc (expected=… actual=…) ← hỏng, xem log
---- harness: N case(s), M failure(s) ← M phải = 0
```

Muốn xem chi tiết: `evidence/W07/logs/`. File `staging-run-REVIEWFIX-20261022.log` là log quan trọng nhất.

### Nếu 1 test fail

1. Đừng sửa test cho nó xanh. Sửa **code** hoặc báo lại.
2. Xem `FAIL` nói gì — thường ghi rõ `expected` và `actual`.
3. Xem log tương ứng trong `evidence/W07/logs/`.
4. Kiểm tra còn container rác không:
   ```bash
   docker ps -a --format '{{.Names}}' | grep mypet
   ```
   Nếu còn, xoá đúng tên đó: `docker rm -f <tên>`.

---

## 4. Việc cần làm tiếp — theo thứ tự này

### Ưu tiên 1: Đưa bản này cho session Review (bắt buộc, không bỏ qua)

Đây là **cửa chặn**. Chưa review xong thì **không được** làm gì với máy thật.

Nội dung cần Review kiểm:
1. 10 mục trong `REVIEW_OVERNIGHT.md` §7 đã đóng chưa.
2. 2 lỗi mới (mục N-1, N-2 trong `FINDING_CLOSURE.md`) sửa có gây hỏng chỗ khác không.
3. Front dashboard (`mosquitto/dashboard/nginx.conf`) có mở đường nào cho editor Node-RED không.

Hash để Review đối chiếu: `2bf1014761b1787c319cefee9756aa1a8f6b1b74f5f85029624b7912a55ca0a0`

### Ưu tiên 2: Nếu bạn là người làm tiếp phần kỹ thuật

Làm được ngay, không cần chờ, **không cần máy chủ thật**:

| Việc | File cần sửa |
|---|---|
| Điền 24 giá còn thiếu trong BOM | `docs/BOM_CHI_TIET.md` |
| Viết bảng test case cho báo cáo (gộp từ log) | file báo cáo nộp |
| Làm slide (tái dùng `outputs/iot-pet-presentation/`) | — |

### Ưu tiên 3: Sau khi Review đồng ý (chỉ làm lúc này)

Đọc `mosquitto/RUNBOOK.md` **§5**, làm đúng từng bước. Đó là quy trình 10 bước để nối Node-RED vào broker, có cả cách hoàn tác (rollback).

---

## 5. Những điều **TUYỆT ĐỐI KHÔNG** làm

| ❌ Không | Vì sao |
|---|---|
| Đổi `0.0.0.0:1880` | Mở dashboard **không cần mật khẩu** + editor ra Wi-Fi. Ai trong nhà cũng cho mèo ăn được |
| `docker rm -f iot-nodered` | Xoá Node-RED của chủ máy (có bài tập khác trong đó) |
| Chạy `test-broker-matrix.sh` với `--container mypet-mqtt` | Sẽ restart/SIGKILL broker thật |
| Mở tunnel công khai (ngrok) | Chưa qua review |
| Đưa `mosquitto/private/` lên git/Drive/chat | Chứa private key + mật khẩu thật |
| Commit `ca_cert.h` | Là file sinh tự động, đã được ignore |
| Sửa snapshot `OVERNIGHT-20261022` hay `LOCAL-20261019` | Là bằng chứng đã đóng băng, không được ghi đè |
| Nói "đã chạy E2E" / "đã test trên điện thoại" | Chưa làm. Xem mục 6 |

---

## 6. Việc **chỉ chủ máy** làm được

Giao lại cho chủ máy, đừng tự làm:

1. **Gõ 7 mật khẩu MQTT thật** — `./mosquitto/scripts/provision.sh` (mỗi cái ≥12 ký tự, gõ 2 lần).
2. **Đặt mật khẩu dashboard riêng** — phải khác mật khẩu MQTT và khác mật khẩu editor.
3. **Quyết định có bật LAN 8443 hay không** — cho điện thoại vào. Chỉ sau khi Review xong.
4. **Kiểm tra tài khoản ngrok** — có "phương thức thanh toán" chưa, có "TCP Address" chưa. **Chưa mua gì.** Xem `docs/TUNNEL_FEASIBILITY.md` §5.
5. **Chạy Wokwi + quay video demo**, chụp màn hình **điện thoại thật** cùng Wi-Fi.
6. **Điền giá BOM**, và xác nhận kích thước thùng/hạt thật.

---

## 7. Cấu trúc thư mục — chỉ cần nhớ 5 chỗ

```
IoT_MyPet/
├── SOURCE_OF_TRUTH.md              ← quyết định của chủ máy (đọc đầu tiên)
├── IMPLEMENT_REVIEW_FIX_20261022.md← lượt này làm gì, kết quả ra sao
├── FINDING_CLOSURE.md              ← từng lỗi đã đóng chưa
│
├── firmware/pet_feeder_esp32/      ← code ESP32 (PlatformIO)
├── simulation/wokwi_v2/            ← bản copy để dán vào Wokwi
├── nodered/mypet-flow.json         ← flow Node-RED (không có mật khẩu bên trong)
├── mosquitto/                      ← broker: config, script, RUNBOOK, dashboard/
│
├── evidence/W07/                   ← test + log
│   ├── test-*.sh                   ← 8 bộ test
│   └── logs/                       ← kết quả chạy
│
├── .agent/tasks/deadline-2026-10-22/snapshots/
│   ├── REVIEWFIX-20261022/         ← bản đóng băng MỚI (54 file)
│   ├── OVERNIGHT-20261022/         ← bản cũ (ĐỪNG SỬA, 32 file)
│   └── LOCAL-20261019/             ← bản cũ hơn (ĐỪNG SỬA, 19 file)
│
└── outputs/mypet-reviewfix-20261022-candidate/  ← gói gửi đi (74 file)
```

---

## 8. Từ viết tắt — đọc nhanh

| Từ | Nghĩa đơn giản |
|---|---|
| **MQTT** | Giao thức nhắn tin nhẹ cho thiết bị IoT |
| **Broker** | "Bưu điện" trung chuyển tin MQTT (ở đây là Mosquitto trên laptop) |
| **TLS** | Lớp mã hoá đường truyền (ổ khoá trên thanh địa chỉ trình duyệt) |
| **ACL** | Danh sách ai được đọc/ghi topic nào |
| **Node-RED** | Công cụ nối các khối xử lý bằng chuột (cũng là nơi chạy dashboard) |
| **Flow** | Sơ đồ các khối trong Node-RED (file `mypet-flow.json`) |
| **Dashboard** | Trang web hiển thị mức hạt, nút cho ăn (chạy ở `/ui`) |
| **Editor** | Trang sửa flow của Node-RED (chạy ở `/`, **phải giữ riêng tư**) |
| **Wokwi** | Trang web giả lập ESP32 trên trình duyệt |
| **Snapshot** | Bản đóng băng các file, có mã hash để chứng minh không bị sửa |
| **Manifest hash** | Chuỗi mã dài xác nhận "đúng bản này, không sửa gì" |
| **Suite** | Một bộ test |
| **Negative control** | Ca test cố tình làm sai, để chứng minh test **biết** báo lỗi |
| **Cron** | Lịch chạy tự động (ở đây: 07:00 và 18:00 giờ VN) |
| **ACK** | Tin thiết bị báo lại "tôi làm xong rồi" |
| **Unknown outcome** | Máy không biết lệnh có chạy hay không (mất ACK) — **không được tự gửi lại** |

---

## 9. Nếu cần hỏi

Ghi rõ 3 thứ này thì chủ máy trả lời nhanh hơn:

1. Bạn chạy **lệnh nào** (copy nguyên dòng).
2. Nó in ra **dòng FAIL nào** (copy nguyên dòng).
3. Bạn đang ở **bước mấy** trong file này.

---

## 10. Cam kết — không được nói quá

| Đừng nói | Nói đúng |
|---|---|
| "Hệ thống chạy end-to-end rồi" | "8 bộ test xanh; Wokwi và E2E thật chưa chạy" |
| "Đã test trên điện thoại" | "Đã kiểm khung 390×844 trong trình duyệt; điện thoại thật chưa kiểm" |
| "Dashboard bảo mật rồi" | "Editor vẫn loopback; dashboard chỉ ra LAN qua front có mật khẩu — **chưa bật LAN**" |
| "Lịch 7h/18h đã chạy" | "Đã tính mapping; đã chứng minh đồng hồ kích hoạt; **giờ thật chưa quan sát**" |
| "Đã có tài khoản thật" | "Chưa có. Test dùng mật khẩu tạm rồi xoá" |
| "Đã review độc lập" | "Đang chờ session Review làm delta review" |

---

*Hết. Bản đóng băng để đối chiếu: `REVIEWFIX-20261022`, manifest `2bf1014761b1787c319cefee9756aa1a8f6b1b74f5f85029624b7912a55ca0a0`.*
