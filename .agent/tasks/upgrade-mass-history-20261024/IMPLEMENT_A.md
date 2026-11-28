# IMPLEMENT_A — Checkpoint A (discovery, purchasing readiness, design proposals)

**Ngày:** 24/10/2026 (Asia/Ho_Chi_Minh) · **Vai trò:** session Implement (bên ngoài)
**Phạm vi:** chỉ đọc + viết tài liệu mới. **Không** sửa production code/flow, **không** provision,
**không** import flow, **không** mở dịch vụ/tunnel/LAN, **không** gửi Telegram, **không** commit/push.

**Trạng thái checkpoint:** `DISCOVERY DELIVERED — CHƯA DUYỆT, CHƯA TRIỂN KHAI`.
Không có mục nào dưới đây là `PASS` triển khai, `E2E`, hay `MANUAL_PASS`.

---

## 1. File được phép ghi (allowlist) + SHA-256

Chỉ 7 tài liệu mới trong `docs/purchase-20261024/` + file này; không sửa file cũ:

| File | SHA-256 (sau khi ghi) |
|---|---|
| `docs/purchase-20261024/PURCHASE_BRIEF.md` | `0d4fd7ec4d23d73ed487e1107044675e6a034d7aab121176766ded0d7553744d` |
| `docs/purchase-20261024/SHOPPING_LIST.csv` | `1c7192b501616a3c049b4edff5503c591df7ba587487f69a7755093d18839bf1` |
| `docs/purchase-20261024/QUOTE_EVIDENCE.csv` | `c9cca04321f02e19c46a9faaae5d9ae7ac7f4ddc0f322beaf82a1ae66ea8b5d7` |
| `docs/purchase-20261024/TIN_NHAN_GUI_NGUOI_QUEN.md` | `6b91417870629d0e164d1f34058376f062015679b87949d0bd49efa527eff004` |
| `docs/purchase-20261024/MEASUREMENT_AND_HISTORY_PLAN.md` | `944ad26666bc2dc3c973ce2bae3c789fcbc8c245508b7d96c587e6d807d4bce3` |
| `docs/purchase-20261024/WOKWI_PLAN.md` | `acea73d47b1a66b2e3b6bcdb2f0dd2793c8db537f41dbce00e2868a740dd676c` |
| `docs/purchase-20261024/UI_STAGE1.md` | `2e801d0634cf2cf9e48e7d98ee63053dc837a372e4df4d91ac1624a2c54c6351` |
| `.agent/tasks/upgrade-mass-history-20261024/IMPLEMENT_A.md` | (file này — hash tự thay đổi nếu sửa; Review tính lại) |

> Ghi chú: hash của chính `IMPLEMENT_A.md` không thể nhúng chính nó. Review dùng `shasum -a 256`
> trên file để lấy giá trị.

### 1.1 File đã đọc (không sửa) — hash tại thời điểm đọc

| File | SHA-256 |
|---|---|
| `nodered/mypet-flow.json` | `e99dea6991a177fc7eec6ebf3a48bf66d815a2be2fe55cbef1bb44b561c6fb23` |
| `firmware/pet_feeder_esp32/src/main.cpp` | `36c00fff99ce5d68d7b59ee0f848acc4d59f9fc881e6fa0eb0bf0883464a8d07` |
| `simulation/wokwi_v2/sketch.ino` | `36c00fff…` (**giống hệt** `main.cpp`) |
| `simulation/wokwi_v2/diagram.json` | `f39c897159cac9617fe6d0944388ee508b1e45c9e907ecd3141b624268781ecd` |
| `simulation/wokwi_week2/sketch.ino` | `4042376d2a2029ce7d926245dd54c184419441bd2ad46b3f50b35b518d5daf93` |
| `simulation/wokwi_week2/diagram.json` | `f39c8971…` (trùng V2) |
| `docs/BOM_CHI_TIET.md` | `729df33b9dd16874d0e0e443d21eec6cc5eab9dc9743711363263f824c349da8` |
| `docs/TUNNEL_FEASIBILITY.md` | `5ba25f99698c4491afae4e578b45df52ca718d53ecfd291d21c1c4c3142418b9` |
| `docs/RUNTIME_TZ_CONTRACT.md` | `8e4ff12bd0e01bdb749fcfd69b0909e9515e56b3ced7986cce9705f3534052eb` |
| `.agent/tasks/iot-pet-feeder/STATUS.md` | `08f5b05272c0b71b5df15a70ca9552c66748b4130105e0809ea98d62fa11aa45` |
| `SOURCE_OF_TRUTH.md` | `80903b0a5cf8d77fe10da7d7b9615aae2fb9fe3b0064f2c8fb21bc7c5b9bc3a4` |

### 1.2 Không chạm (đã kiểm bằng hash trước/sau)

- `simulation/wokwi_week2/*` — **không đổi**.
- `simulation/wokwi_v2/*` — **không đổi**.
- `firmware/pet_feeder_esp32/*` — **không đổi**.
- `nodered/mypet-flow.json`, `nodered/mypet-ui-update.json` — **không đổi**.
- `mosquitto/*`, `tests/*`, `evidence/*`, `prototypes/*` — **không đổi** (không mở, không sửa).
- `prototypes/mypet-warm-tech-stage1/` vẫn là thử nghiệm bị ngắt của Control; **không** dùng làm
  bằng chứng, **không** tính là hướng đã duyệt.

---

## 2. Nguồn quan sát vs việc thực sự đã chạy

### 2.1 Quan sát tĩnh (đọc/parse, **không** phải test)

| Quan sát | Cách kiểm | Kết quả |
|---|---|---|
| Flow 67 node, không có node DB | `python3 json.load` + đếm `type` | 13 function, 10 ui_text, 8 ui_group, 7 ui_template, 6 debug, 6 inject, 4 mqtt in, 3 ui_button, 2 ui_toast, 1 ui_chart, 1 ui_dropdown, 1 mqtt out, 1 http request, 1 tab, 1 ui_tab, 1 mqtt-broker, 1 tls-config |
| Không có `ui_base` | đếm type | 0 |
| History là context 30 dòng | đọc `fn-event`/`fn-ack` | `hist.slice(-30)`, `flow.set('history')` |
| Không có `settings.js` | `find . -name "settings*.js"` | 0 file → context mặc định là memory |
| Chart chỉ giữ 1 giờ | đọc node `chart-level` | `removeOlder:1`, `removeOlderUnit:'3600'` |
| HX711 không có trong firmware | `grep -ri hx711/loadcell/gram firmware simulation/wokwi_v2` (bỏ `.pio`) | chỉ khớp README/README V2 |
| `ca_cert.h` thiếu | `ls firmware/.../src` | chỉ có `ca_cert.h.example` |
| V2 diagram không có HX711 | parse JSON | 5 part, 13 dây |
| Broker host là Docker DNS | đọc `mqtt-broker` | `broker:"mypet-mqtt"`, port 8883, TLS verify CA `/data/certs/ca.crt` |
| Token Wokwi | `env` (không in giá trị) + `ls -l ~/.wokwi/user.tok` | env **vắng**; file **có**, 573 B, 26/09/2026 |
| Wokwi CLI | `wokwi-cli --version` | `0.27.1 (ffde06bde1ae)` |
| Node/PIO | `node -v`, `command -v pio` | Node `v26.7.0`; pio `~/Library/Python/3.14/bin/pio` |
| V2 runtime 24/10 | đọc log có sẵn | boot + banner V2, dừng ở `NET wifi connecting…`, `Timeout … 6000ms` |
| MQTT 24/10 | đọc log có sẵn | payload do **mock Python**, không phải Wokwi |

### 2.2 Lệnh thực sự đã chạy (bounded, không dịch vụ)

| Lệnh | Mục đích | Kết quả |
|---|---|---|
| `shasum -a 256 <11 file>` | hash nguồn | in ở §1 |
| `python3 -c "json.load(...)"` trên flow | kiểm cấu trúc node | OK, 67 node |
| `python3` kiểm CSV | đếm cột | `SHOPPING_LIST.csv` 52 dòng × 16 cột; `QUOTE_EVIDENCE.csv` 14 × 10 |
| `grep -ril …` | tìm HX711 | không có trong source |
| `curl -sL <7 trang người bán>` | đọc giá/tồn kho | xem §3 |
| `curl registry.npmjs.org` (2 gói) | phiên bản module | dashboard 3.6.6; node-red-node-sqlite 2.0.1; @flowfuse 1.34.0 |
| `curl api.registry.platformio.org` (HX711) | phiên bản lib | `0.7.5` |
| `curl -I` 6 trang tham chiếu | kiểm truy cập | xem UI_STAGE1 §6.2 |
| `wokwi-cli --version` | toolchain | 0.27.1 |

### 2.3 **Không** chạy (và không được suy ra là đã chạy)

`pio run`, `wokwi-cli run|lint`, Node-RED runtime, Docker, broker/Mosquitto, provision CA, import
flow, tunnel, Telegram, SQLite, bất kỳ test suite nào, bất kỳ lệnh mua hàng.

### 2.4 Điều kiện môi trường phát hiện trong lượt (không do session này tạo)

- Một tiến trình **mock ESP32 Python** (từ phiên demo trước) vẫn đang chạy khi kiểm tra: log
  `evidence/demo-local-20261024/mock.log` được ghi tiếp (uptime ~3.400 s, mtime 11:58). Session này
  **không** khởi động và **không** dừng tiến trình đó.
- Hệ quả: file log bằng chứng đang bị thay đổi ngoài ý muốn; Review nên bỏ qua
  `evidence/demo-local-20261024/mock.log` hoặc ghi nhận mtime. Cần người dùng/Control quyết định
  dừng tiến trình trước khi đóng gói bằng chứng.
- `~/.wokwi/user.tok` tồn tại từ 26/09/2026; **không** đọc nội dung.

---

## 3. Giá đã kiểm ngày 24/10 — tóm tắt (chi tiết trong `QUOTE_EVIDENCE.csv`)

| Món | Giá đọc được | Tồn kho | Khác với Control dẫn? |
|---|---:|---|---|
| ESP32 30P CH340 Type-C (chotroihn) | 95.000₫ | Còn hàng | Không |
| HC-SR04 (hshop) | 27.000₫ | Còn hàng | Không |
| Load cell 5 kg (hshop) | 38.000₫ | Còn hàng | Không |
| HX711 (hshop) | 12.000₫ | **Hết hàng** | **Có** — Control chỉ dẫn giá, chưa nói tồn kho |
| HX711 (chotroihn) | 18.000₫ | Còn hàng | Phương án thay |
| MG996R 180° (dientutuyetnga) | **75.000₫** | Trang không ghi | **Có** — Control dẫn 70k |
| MG996R (thegioichip) | 100.000₫ | **Hết hàng** | Control dẫn đúng giá, thiếu tồn kho |
| Adapter 5V 3A (caka) | 50.000₫ **chưa VAT** | Còn hàng | Không |
| Jumper M-F / M-M (caka) | 22.000₫ / 25.000₫ chưa VAT | Còn hàng | **Có** — BOM ghi "bộ 40 sợi 20k"; thực tế 20k là loại cái–cái, mỗi loại một giá |

**Subtotal 6 món chính: 297.000₫** (HX711 12k, đang hết hàng) hoặc **303.000₫** (HX711 18k).
Cộng VAT adapter (+jumper) → **304.200–312.700₫**. **Không phải tổng dự án.**

---

## 4. Nguồn mới đã dùng

| Nguồn | URL | Ngày |
|---|---|---|
| Wokwi HX711 part reference | https://docs.wokwi.com/parts/wokwi-hx711 | 24/10/2026 |
| Wokwi automation scenarios | https://docs.wokwi.com/wokwi-ci/automation-scenarios | 24/10/2026 |
| HX711 datasheet (SparkFun) | https://cdn.sparkfun.com/assets/0/2/7/d/1/HX711_datasheet.pdf | 24/10/2026 |
| Espressif ESP32 datasheet | https://www.espressif.com/sites/default/files/documentation/esp32_datasheet_en.pdf | 24/10/2026 |
| Node-RED context docs | https://nodered.org/docs/user-guide/context | 24/10/2026 |
| home-assistant.io/dashboards | https://www.home-assistant.io/dashboards/ | 24/10/2026 |
| ThingsBoard dashboards docs | https://thingsboard.io/docs/pe/user-guide/dashboards/ | 24/10/2026 |
| emilkowalski/skills | https://github.com/emilkowalski/skills | 24/10/2026 |
| motion.dev/examples | https://motion.dev/examples | 24/10/2026 |
| linear.app/docs/inbox | https://linear.app/docs/inbox | 24/10/2026 |
| 7 trang người bán | xem `QUOTE_EVIDENCE.csv` | 24/10/2026 |

---

## 5. Bất định và điều kiện **không** được bỏ qua

| # | Bất định | Ảnh hưởng | Cách đóng |
|---|---|---|---|
| U1 | Giá là **niêm yết**, không phải báo giá; tồn kho đổi theo ngày | Không thể chốt tổng | Người quen báo giá; kiểm lại trước khi đặt |
| U2 | Chưa biết người quen có sẵn gì (mica, vít, dây, in 3D, cắt laser) | Có thể giảm mạnh chi phí | Hỏi theo `TIN_NHAN_GUI_NGUOI_QUEN.md` §4 |
| U3 | Chưa rõ công hàn/gia công có tính tiền | 500k có thể không đủ | Hỏi giá trước |
| U4 | Ren load cell M4/M5, ren tai servo, lỗ bo ESP32 | Sai vít → mua lại | Đo theo M3/M5 trong PURCHASE_BRIEF §8 |
| U5 | HX711 3,3 V có đủ độ phân giải hay không | Gram có thể nhiễu | Đo M11 sau lắp; phương án level shifter |
| U6 | Token Wokwi: env vắng, file `user.tok` có | Không biết chạy được ngay | Một lần chạy bounded khi được duyệt |
| U7 | V2 runtime dừng ở Wi-Fi trong log 24/10 | Chưa rõ nguyên nhân (timeout 6 s?) | Tăng timeout, chạy lại có kiểm soát |
| U8 | Tunnel: host + port ngẫu nhiên, cert cần SAN | Không thể E2E nếu chưa cấp | Cấp cert theo host thật; thêm override port |
| U9 | Chưa có ảnh UI **đã áp theme** | Nhận xét thị giác dựa trên code + ảnh 22/10 | Chụp `/ui` sau khi import trong lượt sau |
| U10 | Dashboard `/ui` chưa auth | Không được mở LAN | Làm front auth trước khi mở |
| U11 | `ca_cert.h` thiếu | Cây hiện tại không build được V2/V3 | Sinh CA trong môi trường build |
| U12 | Một tiến trình mock Python vẫn chạy và ghi tiếp `evidence/demo-local-20261024/mock.log` | Bằng chứng thay đổi sau khi đóng gói | Người dùng dừng tiến trình trước khi Review/đóng gói |

---

## 6. Đề xuất lượt kế tiếp (bounded, tuần tự — chọn **một**)

### N1 — Chốt mua hàng (không cần code)
Người dùng gửi tin nhắn cho người quen → thu báo giá → điền giá thật vào `SHOPPING_LIST.csv` (cột
`unit_price_vnd`, `price_status=quoted`) → chốt danh sách cuối. **Không** mua trong lượt Implement.

### N2 — Slice đo gram (sau khi có phần cứng tối thiểu)
Theo `MEASUREMENT_AND_HISTORY_PLAN.md`: viết `scale.h` + 10 test DB trên DB tạm **trước**, rồi mới
sửa firmware/flow. Không bật DB trong container ở bước đầu.

### N3 — Wokwi V3 (không cần phần cứng)
Tạo `simulation/wokwi_v3/`, 6 kịch bản, L1–L3. Không cần tunnel cho L1–L3.

### N4 — UI Stage 2 (sau khi chọn hướng)
Foundation + static prototype + visual QA; **không** nối broker; **không** import flow.

Điều kiện chung: mỗi lượt có allowlist + hash + test bounded + báo cáo `NOT RUN` cho phần chưa làm.

---

## 7. Checklist cho Review độc lập

Review **không** sửa file; chỉ ghi `REVIEW_A.md`.

### 7.1 Tính toàn vẹn
- [ ] 7 file mới tồn tại đúng đường dẫn; SHA-256 khớp §1 (trừ `IMPLEMENT_A.md`).
- [ ] `nodered/mypet-flow.json`, `firmware/.../main.cpp`, `simulation/wokwi_v2/*`,
      `simulation/wokwi_week2/*` **không đổi** so với hash §1.1.
- [ ] Không có file production nào bị sửa; `prototypes/` không được dùng làm bằng chứng.

### 7.2 Mua hàng
- [ ] Mỗi dòng "known price" có URL + ngày trong `QUOTE_EVIDENCE.csv`, và URL mở được.
- [ ] Cột `scope_status` có đủ 3 loại; không dòng `alternative_not_additive` nào bị cộng vào subtotal.
- [ ] Giá trong `PURCHASE_BRIEF.md` §4 khớp `QUOTE_EVIDENCE.csv` (đặc biệt MG996 75k ≠ 70k,
      HX711 12k hết hàng, jumper 22/25k).
- [ ] Không có tổng nào được trình bày như "đủ 500k"; phân bổ ghi rõ là phong bì, không phải báo giá.
- [ ] SL lắp / dự phòng / gói được phân biệt; F-01/F-05 không bị cộng dồn; vít horn không bị tính là
      vít bắt servo; 2,54 mm không bị dùng làm lỗ gá.
- [ ] Load cell: ren/khoảng cách lỗ được yêu cầu **đo**, không đoán.
- [ ] Echo 5 V có chia áp; HX711 3,3 V có bước đo DOUT; servo không lấy nguồn từ bo.
- [ ] Hopper 2–2,5 kg được xử lý như **khối lượng** (có công thức thể tích), không phải lít.
- [ ] Chống kẹt nêu hình học; **không** hứa mô-men.
- [ ] Có danh sách số đo chấp nhận với người quen + điều kiện sau lắp.

### 7.3 Đo & lưu trữ
- [ ] `dispensedG = null` cho mọi trường hợp không hợp lệ; không có `DEFAULT 0`.
- [ ] Có phát hiện chạm/ăn; không hứa khôi phục gram từ chênh lệch ròng.
- [ ] Vòng đời lệnh giữ nguyên; không auto-retry; late ACK xử lý đúng; resolve vẫn UNKNOWN.
- [ ] SQLite: UNIQUE(request_id), transaction, `COALESCE` cho ACK muộn, chống giao lặp event.
- [ ] Volume bền `/data/mypet/…`, không `/tmp`; có backup/migration/rollback; có cảnh báo "missing
      types" nếu module chưa cài.
- [ ] UTC lưu; gộp giờ/ngày bằng offset +7; khoảng **nửa mở**; ví dụ biên 16:59:59Z/17:00:00Z đúng.
- [ ] Ba chỉ số tách biệt: completed / measured / missing; không chia trung bình cho completed.
- [ ] 10 test bounded có expected rõ; không test nào "pass" bằng cách bỏ qua NULL.
- [ ] Không có DB runtime nào được tạo trong checkpoint này.

### 7.4 Wokwi
- [ ] W2/V2 hash không đổi; V3 nằm thư mục riêng.
- [ ] Nêu đúng: servo **không** làm tăng cân; `load` là input tay.
- [ ] Nêu giới hạn raw 0–2100 (≈2,4 g/count) và không hứa ±2 g từ mô phỏng.
- [ ] Token: không khẳng định "không có"; không in `user.tok`.
- [ ] Endpoint dùng host **và** port thật; cert SAN khớp host; không `setInsecure`; Docker DNS không
      được dùng làm endpoint Internet.
- [ ] 5 tầng bằng chứng tách riêng; L4/L5 ghi NOT RUN nếu chưa làm.

### 7.5 UI
- [ ] Ba hướng khác nhau về **cấu trúc**, không chỉ màu.
- [ ] Có layout, hierarchy, typography, mobile, a11y, và **đủ** trạng thái offline/stale/empty/
      pending/accepted/completed/rejected/unknown/gram-invalid.
- [ ] Có bảng Before | After | Why.
- [ ] Có đề xuất + tradeoff, không tự nhận đã duyệt.
- [ ] Nêu đúng skill đã cài/không cài (đường dẫn chính xác); không nhận đã dùng Emil skills như đã cài.
- [ ] Nêu rõ nguồn không truy cập được (Linear app, Vercel dashboard, Mobbin/Refero).
- [ ] Không coi `prototypes/mypet-warm-tech-stage1/` là đã duyệt/đã test.
- [ ] Có lý do giữ Node-RED 3.6.6; không migrate ngầm.

### 7.6 Trung thực trạng thái
- [ ] Không có chữ `PASS` cho bất kỳ tầng chưa chạy.
- [ ] Không có `MANUAL_PASS`.
- [ ] Phần "không chạy" ở §2.3 khớp với toàn bộ tài liệu.

---

## 8. Tự đánh giá (không phải PASS)

| Hạng mục | Trạng thái |
|---|---|
| Danh sách mua để **gửi báo giá** | **Sẵn sàng gửi** (có giá tham khảo + dòng chưa giá) |
| Danh sách mua để **đặt hàng ngay** | **Chưa** — thiếu báo giá, số đo M1–M8, xác nhận công/ship |
| Kế hoạch đo gram | **Đề xuất**, chưa code, chưa test |
| Kế hoạch lịch sử/SQLite | **Đề xuất**, chưa cài, chưa tạo bảng |
| Kế hoạch Wokwi V3 | **Đề xuất**, chưa tạo thư mục, chưa chạy |
| Hướng UI | **3 hướng đã mô tả**, người dùng chưa chọn |
| Triển khai / E2E / phần cứng | **NOT RUN** |
