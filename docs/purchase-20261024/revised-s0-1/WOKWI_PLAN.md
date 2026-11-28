# WOKWI PLAN V3 — thêm HX711, giữ nguyên W2 và V2

**Ngày:** 24/10/2026 · **Trạng thái:** **BẢN ỨNG VIÊN S0.1 — KẾ HOẠCH, CHƯA TẠO V3, CHƯA CHẠY.** Bản gốc: `../WOKWI_PLAN.md`; bản S0 đã review: `../revised-s0/WOKWI_PLAN.md`.
Không mở tunnel, không provision CA, không chạy broker, không import flow trong lượt này.

---

## 1. Hiện trạng (đọc source + log có sẵn, không chạy lại)

| Đối tượng | Trạng thái thật | Bằng chứng |
|---|---|---|
| `simulation/wokwi_week2/` | Snapshot Tuần 2, **phải giữ nguyên** | `sketch.ino` SHA-256 `4042376d2a20…`; `test-cases.csv` 7 ca Pass 25/09 |
| `simulation/wokwi_v2/` | Slice mạng, **giữ nguyên** khi làm V3 | 7 file: sketch, 3 header, diagram, libraries, README |
| `sketch.ino` V2 ↔ `firmware/.../src/main.cpp` | **Giống hệt** (cùng hash `36c00fff99ce…`) | `cmp`/sha256 ngày 24/10 |
| V2 `diagram.json` | 5 part: ESP32, HC-SR04, servo, 2 nút; **13 dây; KHÔNG có HX711** | đọc JSON |
| V2 `libraries.txt` | `ESP32Servo@3.2.1`, `ArduinoMqttClient@0.1.8`, `ArduinoJson@7.4.3` (đã ghim) | file |
| Firmware build config | `platformio.ini`: `espressif32@7.1.3`, libs ghim; `wokwi.toml` trỏ `.pio/build/esp32dev/firmware.{bin,elf}` | file |
| Header CA | **`src/ca_cert.h` KHÔNG có trong repo**, chỉ có `.example` | `ls src/` |
| HX711 trong firmware | **Không có** (grep `hx711/loadcell/gram` chỉ khớp README) | grep 24/10 |
| Token Wokwi | Env `WOKWI_CLI_TOKEN`/`WOKWI_CI_TOKEN` **vắng trong phiên này**; `~/.wokwi/user.tok` **có** (573 B, 26/09/2026) | `ls`, `env` — **không in nội dung** |
| Wokwi CLI | `0.27.1 (ffde06bde1ae)` tại `/Users/khoado/bin/wokwi-cli` | `--version` |
| V2 runtime 24/10 | Firmware **boot được** (banner V2) nhưng log kết thúc ở `NET wifi connecting…` lặp lại, CLI báo `Timeout: simulation did not finish in 6000ms` → **chưa tới MQTT** | `evidence/demo-local-20261024/wokwi-serial.log`, `wokwi-run.log` |
| MQTT trên laptop 24/10 | Do **mock Python** (`simulation/mock_esp32_local.py`) phát payload, **không phải firmware Wokwi** | `evidence/demo-local-20261024/mock.log`, `mqtt-payloads.log` |

### 1.1 Ba kết luận audit

1. **Cây hiện tại thiếu `ca_cert.h`** (chỉ còn `.example`) nên `#include "ca_cert.h"` sẽ làm build
   fail cho tới khi file được sinh lại. Build W05 ngày 19/10 thành công; log đó không chứng minh cây
   hôm nay build được. Bất kỳ lượt V3 nào cũng phải sinh CA trước (hoặc thêm header CA giả **chỉ cho
   môi trường test**, đánh dấu rõ và không commit).
2. **V2 runtime chưa từng chứng minh MQTT E2E.** Log 24/10 dừng trước Wi-Fi/NTP/MQTT. Payload trên
   broker đến từ mock Python. Không được ghi "Wokwi V2 đã gửi MQTT".
3. **`mypet-mqtt` là tên Docker DNS**, không phân giải được từ Internet/Wokwi. README V2 đã ghi đúng;
   V3 phải dùng `MQTT_HOST_OVERRIDE` = **hostname tunnel thật** + port thật.

---

## 2. Nguyên tắc: V3 là slice mới, không sửa W2/V2

```
simulation/
  wokwi_week2/     ← ĐÓNG BĂNG (không sửa bất kỳ file nào)
  wokwi_v2/        ← ĐÓNG BĂNG sau checkpoint này
  wokwi_v3/        ← MỚI: HX711 + đo gram + logic hợp lệ
```

- V3 là **bản sao** của V2 + thay đổi tối thiểu; `sketch.ino` V3 vẫn phải **giống hệt**
  `firmware/pet_feeder_esp32/src/main.cpp` tại thời điểm build (kiểm bằng `cmp`), giống quy ước V2.
- Không copy ngược V3 vào V2. Không sửa `wokwi_week2`.
- Nếu phải sửa firmware, sửa trong `firmware/pet_feeder_esp32/` rồi copy sang V3 — không sửa trực
  tiếp file sketch của V3 rồi bỏ quên firmware.

### 2.1 Cấu trúc V3 đề xuất

| File | Nội dung |
|---|---|
| `sketch.ino` | Bản sao `main.cpp` + khởi tạo HX711, đọc cân, phát `mass` trong telemetry/ACK |
| `feed_controller.h` | Giữ nguyên state machine; thêm hook đo (không đặt I/O trong controller) |
| `scale.h` (mới) | Đọc HX711, lọc, phát hiện ổn định/nhiễu; **không** phụ thuộc Arduino để test host được |
| `cmd_parser.h`, `mqtt_outbox.h` | Giữ nguyên |
| `diagram.json` | V2 + `wokwi-hx711` type `5kg`, nối VCC/DT/SCK/GND |
| `libraries.txt` | V2 + `HX711@0.7.5` (bogde — bản mới nhất trên registry PlatformIO) |
| `scenarios/*.yaml` | 8 kịch bản §4 |
| `test-cases.csv` | Cột: ID, mục tiêu, input, kỳ vọng, actual, evidence |
| `README.md` | Cách chạy, giới hạn mô phỏng, trạng thái bằng chứng |

### 2.2 Đấu dây HX711 trong diagram (đề xuất)

```json
{ "type": "wokwi-hx711", "id": "scale", "top": 330, "left": 40,
  "attrs": { "type": "5kg" } }
```

| Từ | Đến | Ghi chú |
|---|---|---|
| `esp:VIN` (5 V) | `scale:VCC` | Mô phỏng dùng 5 V cho kích thích; **không** chứng minh mức logic thật |
| `esp:GND.1` | `scale:GND` | GND chung |
| `esp:D32` | `scale:DT` | Đề xuất |
| `esp:D33` | `scale:SCK` | Đề xuất |

`D32/D33` chưa dùng trong firmware hiện hành; không đụng 18/19/23/27/26/2.

> **Wokwi không mô hình hoá mức logic.** Nó cho phép nối DT 5 V vào GPIO 3,3 V mà không báo lỗi.
> Vì vậy việc mô phỏng chạy được **không** chứng minh phần cứng an toàn. Chọn phương án A/B/C/D
> theo `MEASUREMENT_AND_HISTORY_PLAN.md` §2.2.1 và đo M10 trước khi nối GPIO thật.

> **Giới hạn mô phỏng quan trọng:** Wokwi HX711 `type="5kg"` cho raw **0–2100**. Nếu firmware quy đổi
> tuyến tính 0–5000 g thì **1 count ≈ 2,38 g**. Vì vậy:
> - Kịch bản phải dùng bước khối lượng **≥ 20 g** (≥ 8,4 count) để kết quả có nghĩa; bước 25 g
>   (≈ 10,5 count) là giá trị đề xuất.
> - **Không** được tuyên bố "độ phân giải ±2 g" từ mô phỏng. ±2 g là mục tiêu **phần cứng**, kiểm
>   bằng cân thật (M11 trong `PURCHASE_BRIEF.md`).
> - Không có library nào trong Wokwi mô phỏng nhiễu, trôi nhiệt, lực lệch tâm hoặc mức logic.

---

## 3. Wokwi HX711: những gì docs chính thức nói

Nguồn: https://docs.wokwi.com/parts/wokwi-hx711 (đọc 24/10/2026)

| Điều | Giá trị |
|---|---|
| Pin tương tác | `VCC`, `DT`, `SCK`, `GND` (E±/A±/B± chỉ để hiển thị) |
| Thuộc tính | `type`: `"50kg"` (mặc định), `"5kg"`, `"gauge"` |
| Điều khiển automation | `load` — **float, đơn vị kg** |
| Raw | 0–2100 (`5kg`), 0–21000 (`50kg`) |
| Hạn chế | Không có channel B, không có gain 32/64/128 |
| API | `HX711` library: `begin`, `set_scale`, `tare`, `get_value`, `get_units` |

**Hệ quả cốt lõi:** thay đổi số cân trong Wokwi là **input mô phỏng do người viết kịch bản đặt**.
Servo quay **không** làm cân tăng. Vì vậy V3 chỉ chứng minh được **logic đo và hợp lệ hoá**, không
chứng minh "xả hạt làm tăng gram".

---

## 4. Kịch bản V3 (đề xuất)

Mỗi kịch bản là một file YAML trong `wokwi_v3/scenarios/`, chạy bằng `--scenario`. Thời gian mô
phỏng phải **lớn hơn** 6 s mặc định (dùng `--timeout` rõ ràng, ví dụ 60 000 ms) vì lần chạy 24/10
bị cắt ở 6 s.

**Mọi thay đổi khối lượng là input tay** (`set-control … load`). Servo quay **không** làm cân tăng.
Vì vậy V3 chứng minh **logic đo/hợp lệ hoá/khoá cửa sổ**, không chứng minh cơ cấu xả hạt.

| ID | Tên | Chuỗi thao tác (rút gọn) | Kỳ vọng serial/MQTT | Bằng chứng |
|---|---|---|---|---|
| **V3-01** | Baseline hợp lệ | boot → `set-control scale.load = 0.35` → chờ 3 s | telemetry `bowlMassG≈350` (gross gồm chén), `bowlPresent=true`, `massValid=true`, `massStatus=ok`; giá trị thức ăn hiển thị = 0 nếu `emptyBowlMassG=350`; không có ACK | log serial + payload |
| **V3-02** | Xả + đo delta (input tay) | đặt 0.35 → gửi feed → sau khi servo đóng, `load = 0.375` (**+25 g**, ≈10,5 count) → chờ 4 s | ACK `completed` có `mass.beforeG≈350`, `afterG≈375`, `netDeltaG = 25 ± 3`, `status=ok`; **không** có `dispensedG` từ firmware | log + payload |
| **V3-03** | Đang lắng, chưa ổn định | tăng dần `load` 5 bước × 3 g trong 1,5 s (hạt đang rơi) | `massStatus=unstable`, `netDeltaG` có thể có nhưng `dispensedG=null`; **không** ghi 0 | log |
| **V3-04** | Tải nặng / nghi chặn | `load = 3.0` (mèo tì) | `massValid=false`, `massStatus=overload_suspected`; `bowlMassG=null`; **không** khẳng định đã chạm vít chặn (mô phỏng không có cơ khí) | log + payload |
| **V3-05** | Mất chén | `load = 0` | `massValid=false`, `massStatus=no_bowl`; `dispensedG=null` | log + payload |
| **V3-06** | Nhiễu trong cửa sổ đo | baseline 0.35 → feed → trong lúc lắng, `load` giảm 5 g (mèo ăn) | `massStatus=interference_suspected`, `dispensedG=null`; UI hiện "chưa đo được" | log |
| **V3-07** | Cấp trong lúc lắng | baseline 0.35 → feed → trong cửa sổ lắng, bấm nút FEED (và gửi lệnh MQTT thứ hai) | Cả hai bị từ chối (`device_not_idle` / `blocked`); `afterG` không đổi; **không** có chu kỳ thứ hai; `completed` chỉ 1 lần | log + payload |
| **V3-08** | Lệnh lặp / ACK lặp | gửi cùng `requestId` 2 lần; ACK `completed` phát 2 lần | firmware từ chối bản 2 (`duplicate`); flow chỉ ghi 1 chu kỳ | log + DB test T2 |

Không đưa vào V3: kẹt hạt thật, mô-men servo, nhiệt độ, độ ẩm, mức logic 3,3/5 V. Wokwi không mô
phỏng các yếu tố đó.

### 4.1 Điều kiện "pass" của một kịch bản

1. `wokwi-cli` exit 0 và serial chứa dòng kỳ vọng.
2. Payload MQTT (nếu có) khớp schema §4.1 của `MEASUREMENT_AND_HISTORY_PLAN.md`.
3. Với ca `null`: chứng minh **không** có số 0 thay thế (grep payload).
4. Ảnh/log lưu vào `evidence/W08/` (hoặc thư mục evidence của lượt đó) — không chỉ nói miệng.

---

## 5. Endpoint và build define

### 5.1 Endpoint

| Sai | Đúng |
|---|---|
| `mypet-mqtt` (Docker DNS) | `<hostname-tunnel-thật>` + `<port-thật>` |
| `host.wokwi.internal` (cần gói trả phí — chưa mua) | Không dùng trong lượt này |
| `setInsecure()` / bỏ verify | `WiFiClientSecure` + CA riêng, `verifyservercert` |
| Chỉ đổi host, quên port | Cả **host và port** đều do tunnel cấp; port không nằm trong hostname |

Đã chốt trong `docs/TUNNEL_FEASIBILITY.md`:

- Tunnel chỉ forward **8883/TLS**; không forward 1880 (editor) hay dashboard.
- Hostname **và** port được cấp riêng; hostname không chứa port.
- Cert server phải có **đúng một DNS SAN** = hostname tunnel; **port không tham gia** so khớp cert.
- Đổi hostname → phải cấp lại cert (`provision.sh --extra-san … server-cert --force`).
- Không dùng wildcard.

### 5.2 Build define: tên macro và cách truyền

Mã firmware hiện hành (`firmware/pet_feeder_esp32/src/main.cpp`) dùng:

```c
#ifdef MQTT_HOST_OVERRIDE
constexpr char MQTT_HOST[] = MQTT_HOST_OVERRIDE;
#endif
#ifndef MQTT_PORT
#define MQTT_PORT 8883
#endif
```

- Tên đúng cho port là **`MQTT_PORT`**; `MQTT_PORT_OVERRIDE` **không tồn tại** trong code.
- `pio run --help` (PlatformIO Core trong máy, chạy 24/10/2026) **không có** option `-D`. Khối lệnh
  `pio run -e esp32dev -D …` của bản A là **cú pháp không hợp lệ**, không chỉ sai tên macro.
- Cách truyền đúng (đề xuất, **chưa chạy**):
  1. Tạo file cấu hình cục bộ **không commit** (ví dụ `simulation/wokwi_v3/platformio.test.ini`)
     chứa `build_flags` với các `-D` và giá trị placeholder, rồi
     `pio run -e esp32dev -c <file>`. Option `-c/--project-conf` có trong `pio run --help`.
  2. Hoặc dùng biến môi trường `PLATFORMIO_BUILD_FLAGS` do PlatformIO hỗ trợ; **phải xác nhận**
     hành vi/quoting của đúng phiên bản trước khi dựa vào.
- Không đưa mật khẩu vào argv, log, ảnh chụp hay file được commit. Giá trị thật nằm trong file cục
  bộ đã gitignore hoặc biến môi trường của phiên chạy.
- Quote chuỗi trong `build_flags` khác shell; cách quote chính xác là **điều kiện kiểm chứng** của
  slice V3, không phải giả định trong tài liệu này.

**Trạng thái:** tên macro đã sửa (F-04); cú pháp CLI đã xác định là không dùng `-D`; **cách truyền
cuối cùng (file `-c` hay env) cần Control xác nhận tài liệu PlatformIO** trước khi ghi vào runbook.
Không có lệnh nào được chạy trong checkpoint này.

## 6. Token: kiểm tra mà không lộ bí mật

| Kiểm tra | Kết quả 24/10 | Ý nghĩa |
|---|---|---|
| `WOKWI_CLI_TOKEN` trong env | **vắng** | Phiên này không có biến môi trường |
| `WOKWI_CI_TOKEN` trong env | **vắng** | Như trên |
| `~/.wokwi/user.tok` | **có**, 573 byte, 26/09/2026 | CLI có thể đã đăng nhập; **chưa xác minh hiệu lực** |
| `wokwi-cli --version` | 0.27.1 | CLI chạy được |

**Không** được kết luận "không có token" từ một env. Cách kiểm đúng, bounded:

1. Chạy `wokwi-cli lint <project>` (không cần token) → xác nhận toolchain.
2. Chạy **một** lần `wokwi-cli run` với timeout ngắn trong lượt được duyệt; nếu 401/thiếu token →
   người dùng đăng nhập lại; nếu chạy được → token hợp lệ.
3. Không `cat`, không `echo`, không chép `user.tok` vào log/issue.

---

## 7. Tách bằng chứng: 5 tầng, không trộn

| Tầng | Việc | Bằng chứng hợp lệ | Không được suy ra |
|---|---|---|---|
| **L1 Compile** | `pio run -e esp32dev` (thêm `-c <file cấu hình cục bộ>` nếu cần define; **không** dùng `-D`) | exit 0 + log + kích thước | Không nói "chạy được" |
| **L2 Lint** | `wokwi-cli lint simulation/wokwi_v3` | exit 0, 0 error | Không nói "kịch bản pass" |
| **L3 Simulator runtime** | `wokwi-cli run --scenario ...` | serial + exit code + payload | Không nói "MQTT E2E" |
| **L4 MQTT E2E** | Wokwi → tunnel → broker laptop → Node-RED | log broker + payload + trạng thái Node-RED | Không nói "gram thật" |
| **L5 Hardware** | Mạch thật + cân thật | ảnh/video + bảng hiệu chuẩn + số đo | Không suy từ L3/L4 |

Quy tắc viết báo cáo: mỗi tầng có dòng trạng thái riêng `PASS / FAIL / NOT RUN`. Không có "PASS"
chung cho cả 5 tầng.

---

## 8. Thứ tự thực hiện đề xuất (khi được duyệt)

| Bước | Việc | Điều kiện dừng |
|---|---|---|
| 1 | Tạo `simulation/wokwi_v3/` bằng copy V2; thêm `scale.h`, diagram HX711, `HX711@0.7.5` | Không sửa W2/V2 (`git`-less: so SHA-256 trước/sau) |
| 2 | Sinh `ca_cert.h` **chỉ trong môi trường build** từ trust material dùng-một-lần (không phải CA production, không chứa private key) | Không commit CA thật/khóa; ghi rõ file là throwaway |
| 3 | L1: build local | exit 0; nếu fail vì CA → dừng, báo |
| 4 | L2: lint V3 | 0 error |
| 5 | L3: chạy V3-01 → V3-08 **không cần broker** (telemetry in serial) | 8/8 theo kỳ vọng |
| 6 | L4: chỉ khi có tunnel host+port thật + cert SAN khớp + tài khoản broker | Host/port/SAN ghi vào biên bản trước khi chạy |
| 7 | L5: phần cứng | Sau khi mua/lắp/hiệu chuẩn; không thuộc checkpoint này |

**Không làm trong checkpoint A:** bước 1–7. Chỉ lập kế hoạch.

---

## 9. Rủi ro và câu hỏi mở

| # | Rủi ro | Xử lý |
|---|---|---|
| W-1 | `ca_cert.h` thiếu → không build | Sinh lại trước L1; ghi rõ nguồn CA |
| W-2 | Token CLI hết hạn dù file còn | Kiểm bằng một lần chạy bounded; không in token |
| W-3 | Wi-Fi Wokwi không lên trong 6 s (log 24/10) | Chạy lại với `--timeout 60000` và đọc dòng `NET wifi connected`; nếu vẫn lặp, thu log verbose và dừng trước bước MQTT |
| W-4 | NTP bị chặn → `no_time_sync` | Đây là hành vi đúng; kịch bản phải chờ `NET ntp synced` trước khi gửi lệnh |
| W-5 | Port tunnel ngẫu nhiên | Truyền `MQTT_PORT=<port>` qua build_flags (không phải `MQTT_PORT_OVERRIDE`); nếu tunnel giữ 8883 thì không cần define |
| W-6 | Raw 0–2100 → ≈2,38 g/count | Chỉ dùng bước ≥ 20 g; không hứa ±2 g từ mô phỏng |
| W-7 | Servo không làm tăng cân | Kịch bản phải nói rõ đây là input tay; không quay video "xả hạt" từ Wokwi |
| W-8 | Flow/DB chưa có | V3 chỉ kiểm firmware; không giả định có SQLite |

---

## 10. Định nghĩa hoàn thành của V3 (khi triển khai)

- [ ] `simulation/wokwi_v3/` tồn tại; W2 và V2 có SHA-256 **không đổi**.
- [ ] `sketch.ino` V3 == `firmware/.../main.cpp` (cmp sạch).
- [ ] Diagram có HX711 type `5kg`, đúng 4 dây; không đổi chân cũ.
- [ ] `libraries.txt` ghim `HX711@0.7.5`.
- [ ] 8 kịch bản (V3-01…V3-08) có YAML + log + kết quả từng ca.
- [ ] Tầng L1/L2/L3 ghi trạng thái riêng; L4/L5 ghi **NOT RUN** nếu chưa làm.
- [ ] Không có payload nào dùng `0` thay cho "chưa đo".
