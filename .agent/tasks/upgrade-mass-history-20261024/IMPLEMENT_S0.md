# IMPLEMENT_S0 — Planning repairs after Review A

**Ngày:** 24/10/2026 · **Vai trò:** Implement (bên ngoài)
**Phạm vi:** chỉ sửa tài liệu trên giấy. **Không** code/dashboard/firmware/DB, không build/cài, không
dịch vụ/broker/tunnel/LAN/Telegram, không dừng tiến trình, không mua, không commit/push.
**Trạng thái:** `S0 DELIVERED — CHỜ DELTA REVIEW`. Không có `PASS`, `E2E`, `HARDWARE` hay
`MANUAL_PASS` nào trong báo cáo này.

## 0. Xác minh đầu vào

| Mục | Kết quả |
|---|---|
| `REVIEW_A.md` SHA-256 | `299da982adc16185fc2c0230cabad1284b1ab2ee92648622010b772a230be401` — **khớp** yêu cầu |
| 7 tài liệu gốc | **Không đổi**; hash khớp Review A (xem §2) |
| `nodered/mypet-flow.json` | `e99dea69…` — không đổi |
| `firmware/.../src/main.cpp` | `36c00fff…` — không đổi |
| `simulation/wokwi_week2/sketch.ino` | `4042376d…` — không đổi |
| Thư mục revised | Chỉ chứa 7 bản sao + `README.md`; không có file production |

## 1. Bản giao

| File | Vai trò |
|---|---|
| `docs/purchase-20261024/revised-s0/README.md` | Giải thích candidate, hash gốc, phạm vi sửa |
| `docs/purchase-20261024/revised-s0/PURCHASE_BRIEF.md` | Bản revised |
| `docs/purchase-20261024/revised-s0/SHOPPING_LIST.csv` | Bản revised (51 data, 18 cột) |
| `docs/purchase-20261024/revised-s0/QUOTE_EVIDENCE.csv` | Bản revised (13 data, 11 cột) |
| `docs/purchase-20261024/revised-s0/TIN_NHAN_GUI_NGUOI_QUEN.md` | Bản revised |
| `docs/purchase-20261024/revised-s0/MEASUREMENT_AND_HISTORY_PLAN.md` | Bản revised |
| `docs/purchase-20261024/revised-s0/WOKWI_PLAN.md` | Bản revised |
| `docs/purchase-20261024/revised-s0/UI_STAGE1.md` | Bản revised |
| `S0_MANIFEST.sha256` | Hash của 8 file revised + báo cáo này |

## 2. Hash: gốc → revised

| Tài liệu | SHA-256 gốc (không đổi) | SHA-256 revised |
|---|---|---|
| `PURCHASE_BRIEF.md` | `0d4fd7ec4d23d73ed487e1107044675e6a034d7aab121176766ded0d7553744d` | `c7885327378f1d045636baf53fcb5d7b72a9e0d5a0fef0044275bc7ee0a408c7` |
| `SHOPPING_LIST.csv` | `1c7192b501616a3c049b4edff5503c591df7ba587487f69a7755093d18839bf1` | `eb479a05c7186edd50033c588215cb0601ac03bf4d4680fc14befb3684cb32ef` |
| `QUOTE_EVIDENCE.csv` | `c9cca04321f02e19c46a9faaae5d9ae7ac7f4ddc0f322beaf82a1ae66ea8b5d7` | `25aa0d2a68fbf0357bdadaa704a05a3995197069ef1b33cf6abeb8a2b0f15afa` |
| `TIN_NHAN_GUI_NGUOI_QUEN.md` | `6b91417870629d0e164d1f34058376f062015679b87949d0bd49efa527eff004` | `47d5123829a00b7d2d6a578f17ea6029f40fc139e2e6bff4224f9294e41c8426` |
| `MEASUREMENT_AND_HISTORY_PLAN.md` | `944ad26666bc2dc3c973ce2bae3c789fcbc8c245508b7d96c587e6d807d4bce3` | `8e21ca5d21dcd9d0e8c2022a934596feef2eb07af6e78ec55015f30196e69e1a` |
| `WOKWI_PLAN.md` | `acea73d47b1a66b2e3b6bcdb2f0dd2793c8db537f41dbce00e2868a740dd676c` | `c0768cce0baf722af1e62383c414d71145d2814cce066ff9ff5696b9a5034399` |
| `UI_STAGE1.md` | `2e801d0634cf2cf9e48e7d98ee63053dc837a372e4df4d91ac1624a2c54c6351` | `6ebd95e482dd89c53697c10403a89ee5ce08112b3c723cc9895824cb6f3d2690` |
| `README.md` (mới) | — | `20f948484b6aced7958f22ad93a9ebd4beca8f453c0b4d06ae4ad7fd6e24fd07` |

`S0_MANIFEST.sha256` chứa hash của 8 file trên + `IMPLEMENT_S0.md`; manifest không tự băm chính nó.

## 3. F-01…F-25 — bảng đóng

**Loại:** `C` = sửa lỗi kế hoạch trên giấy · `H` = quyết định người dùng còn mở · `M` = đo vật lý
hoãn lại · `D` = bất đồng có nguồn (Review vs seller/Control) · `I` = nghiệm thu implementation/runtime
sau này. Một dòng có thể nhiều loại.

| F | Đã sửa gì trong bản revised | Loại | Revised file:line | Điều kiện còn lại |
|---|---|---|---|---|
| **F-01** | Tách metric khỏi "net delta": `dispensedG` chỉ hợp lệ ở M1 (giám sát) hoặc M2 (kiểm soát truy cập); M3 mặc định = `unverified_access`, NULL, không cộng. Bất biến: hai đầu ổn định **không** chứng minh không tiếp xúc. Firmware không báo `dispensedG`; Node-RED áp chính sách. | C, H, M | `MEASUREMENT_AND_HISTORY_PLAN.md:91` (3.0), `:106` (bất biến), `:248` (4.3) | Người dùng chọn M1/M2/M3; quy trình M1; thiết kế/giá M2; M11 đo nhiễu. Không có gram hợp lệ trước khi chọn. |
| **F-02** | Query dùng `event_at_utc` (không phải `ts`), lọc `IS NOT NULL`, `CAST(... AS INTEGER)`, nửa mở; `event_at_utc` NULL khi chưa terminal. | C, I | `MEASUREMENT_AND_HISTORY_PLAN.md:554` (giờ), `:572` (ngày) | Chạy T1/T5 trên DB tạm ở slice sau; chưa chạy ở S0. |
| **F-03** | Enum đúng literal flow (`timeout`, `resolved_unknown`, `completed_after_timeout`, `rejected_after_timeout`); bảng chuyển trạng thái; UPDATE tường minh cho **đường bình thường** `accepted→completed` và nhánh late; `CHECK` enum; comment "không có literal `unknown`". | C, I | `MEASUREMENT_AND_HISTORY_PLAN.md:296` (5.1), `:496` (6.5), `:425` (CHECK) | T2 (duplicate sau completed) + T3 (late ACK) trên DB tạm; chưa chạy. |
| **F-04** | `MQTT_PORT` (không phải `MQTT_PORT_OVERRIDE`). Phát hiện thêm: `pio run` **không có option `-D`** (đã chạy `pio run --help`), nên khối lệnh cũ sai cú pháp. Đề xuất file `-c`/`PLATFORMIO_BUILD_FLAGS`, placeholder, không secret trong argv. | C, D, I | `WOKWI_PLAN.md:180` (5.2) | Control xác nhận cách truyền cuối cùng theo tài liệu PlatformIO; L1 chưa chạy. |
| **F-05** | `no_food_floor` là ngưỡng **thực nghiệm** (tạm 2,0 g), dưới ngưỡng → `no_food_suspected` + NULL; không ghi 0 g; `no_bowl`/`unstable`/`interference_suspected` tách riêng. | C, M, I | `MEASUREMENT_AND_HISTORY_PLAN.md:146` (3.2–3.3) | M11 chốt ngưỡng; T4a/b/c; người dùng chấp nhận ngưỡng. |
| **F-06** | Khe 0,3–0,5 mm là **tạm**, chốt từ độ võng cell + hình học (M5/M8). Không hứa detector chạm chặn: chỉ `overload_suspected` + NULL. | C, M | `MEASUREMENT_AND_HISTORY_PLAN.md:45`; `PURCHASE_BRIEF.md` §7.3 | Đo M5/M8 + datasheet cell; V3-04 chỉ mô phỏng tải nặng, không chứng minh cơ khí. |
| **F-07** | Giữ `FEEDING` suốt cửa sổ; chặn MQTT/lịch/nút; `completed` chỉ sau đo; đo lỗi vẫn trả `completed` + mass lỗi; watchdog ≤ 12 s; ACK qua outbox, không mạng trong cửa sổ mở→đóng. | C, I | `MEASUREMENT_AND_HISTORY_PLAN.md:166` (3.4), `:319` (5.3) | Firmware slice sau + V3-07; chưa sửa code. |
| **F-08** | Báo cáo này ghi đúng: `SHOPPING_LIST.csv` = **51 data/18 cột**; `QUOTE_EVIDENCE.csv` = **13 data/11 cột**. Không sửa CSV vì lỗi nằm ở báo cáo cũ. | C | `IMPLEMENT_S0.md` §5 | Không còn. |
| **F-09** | `choice_group` (`HX711`, `fastener_scheme`, `calibration_reference`, `servo_source`); E-04 (hết hàng) `buy=0`, E-04B (nhánh chọn) `buy=1`; F-05, E-14, CAL-01 `buy=0`; giỏ A 303k / B 467k / C 483,2k. | C, H | `SHOPPING_LIST.csv:7` (E-04B), `:45` (F-05), `:52` (CAL-01); `PURCHASE_BRIEF.md:228` | Người dùng/người quen chọn HX711, chuẩn hiệu chuẩn, kiểu vít. |
| **F-10** | Bỏ "phong bì 488k"; thay bằng A/B/C chỉ gồm dòng **đã biết giá**; C = 483.200₫; danh sách chưa giá tách riêng; không có tổng hoàn chỉnh. | C | `PURCHASE_BRIEF.md:246` | Báo giá cắt/công/chén/phễu/cửa/vít/ship. |
| **F-11** | Bỏ giả định VAT 10% và mọi phép cộng VAT; giữ **nguyên văn** seller: caka "Chưa bao gồm VAT" (không suất); hshop "SKU cuối V = giá đã gồm thuế" **chỉ** cho HS0247V/HS0211V; HX711 HS0650 không có V → `khong ghi`. Hoá đơn chưa xác nhận. | C, D | `PURCHASE_BRIEF.md:223`; `QUOTE_EVIDENCE.csv` cột `vat_note` | Seller xác nhận hoá đơn/suất/thuế ship; chưa có. |
| **F-12** | Phân biệt **project giao** (không cấu hình store bền) vs **runtime** (`contextStorage` chưa kiểm); thêm bước đọc `settings.js` runtime trước khi chọn store; không khẳng định container đang dùng memory. | C, I | `MEASUREMENT_AND_HISTORY_PLAN.md:342` (6.1) | Kiểm runtime ở slice DB; chưa làm. |
| **F-13** | V3-02 dùng **+25 g** (0,35→0,375 kg, ≈10,5 count), dung sai ±3 g; không hứa ±2 g từ mô phỏng; thêm V3-07 cấp trong lúc lắng. | C, I | `WOKWI_PLAN.md:128` | Chạy L3; chưa chạy. |
| **F-14** | Thêm vào ma trận UI: ngày sai (Từ>Đến/định dạng/ngoài biên), DB đọc lỗi, DB ghi lỗi, dữ liệu lưu vs live, M3, no-food, ACK muộn — đều không hiện 0 g. | C | `UI_STAGE1.md:335`–`:337` | Stage 2 mới thiết kế chi tiết; hướng UI chưa chọn. |
| **F-15** | LED: **1 lắp + 1 dự phòng**, khớp sơ đồ GPIO2; không còn "2 lắp". | C | `PURCHASE_BRIEF.md:119`; `SHOPPING_LIST.csv:11` | Không còn. |
| **F-16** | F-03 ghi rõ 1.620₫/chiếc, gói 10 = 16.200₫; `unit_price_vnd` của gói = 16.200₫ để phép cộng không lệch. | C | `PURCHASE_BRIEF.md:183`; `SHOPPING_LIST.csv:43` | Báo giá lại theo gói tại cửa hàng. |
| **F-17** | Bỏ ví dụ 6,3 L như thể chốt; ghi 0,35–0,45 kg/L là **tham khảo không nguồn**, không dùng để chốt thùng; M1 quyết định. | C, M | `PURCHASE_BRIEF.md:348` | Đo M1 (3 lần) trước khi cắt thùng. |
| **F-18** | E-09 có SL lắp = 1 bộ; W-04 = 1 hộp; W-06 = 1 gói. | C | `PURCHASE_BRIEF.md:121`; `SHOPPING_LIST.csv:13` | Không còn. |
| **F-19** | M-08: `buy_qty=1`, `pack_note='goi 10'`, lắp 2 + dự phòng 2 (4 ≤ 10). | C | `SHOPPING_LIST.csv:36` | Khe chặn thật chốt sau M5/M8. |
| **F-20** | Tin nhắn đổi "gói 50" → "**theo gói bán sẵn (10/20/50 cái)**"; thêm vít load cell. | C | `TIN_NHAN_GUI_NGUOI_QUEN.md:50` | Không còn. |
| **F-21** | `CAST(event_at_utc / 1000 AS INTEGER) + 25200` cho cả query giờ và ngày. | C, I | `MEASUREMENT_AND_HISTORY_PLAN.md:544`, `:562` | T5 biên ngày trên DB tạm. |
| **F-22** | Thêm bước sao lưu hệ số + `calVersion` ra ngoài; hiệu chuẩn lại sau flash/erase/đổi partition; **không** nói mọi lần nạp firmware đều xoá NVS. | C, M | `MEASUREMENT_AND_HISTORY_PLAN.md:78` | Quy trình flash/partition thật; chưa có phần cứng. |
| **F-23** | Không sửa tài liệu; ghi nhận `mock.log` bị tiến trình mock ngoài phạm vi ghi tiếp (mtime 16:27), không phải bằng chứng Wokwi; không dừng tiến trình. | — | `README.md:46`; §6 báo cáo | Người dùng dừng mock trước khi đóng gói bằng chứng; **chưa làm**. |
| **F-24** | Giữ dark mode ở mức token; thêm điều kiện Stage 2: **contrast pass WCAG AA 4.5:1** + target ≥ 44 px trước khi chốt. | C, H | `UI_STAGE1.md:449`; Q2 `:404` | Stage 2; người dùng chọn dark/light. |
| **F-25** | Giữ yêu cầu ảnh nhãn 180°, horn, tồn kho; ghi 75k ≠ MG995R 70k; không mua online khi chưa xác nhận. | C, D, M | `PURCHASE_BRIEF.md:217`; `QUOTE_EVIDENCE.csv:7` | Seller gửi ảnh/nhãn/tồn kho; chưa có. |

**Không có F nào được đánh "đóng vĩnh viễn".** Các dòng `C` chỉ đóng **trên giấy**; `I` cần test/code;
`M/H` cần đo hoặc quyết định của con người.

## 4. Disposition các ghi chú của Control

| Ghi chú Control | Cách xử lý | Bất đồng có nguồn? |
|---|---|---|
| F-11: không giả định 10%, nhưng Hshop ghi rõ SKU cuối V = giá đã gồm thuế | **Giữ** câu seller như quan sát có nguồn cho đúng SKU V; bỏ suy diễn cho SKU khác và bỏ mọi phép cộng VAT | **Có** — Review F-11 đề nghị bỏ mọi nhãn "đã gồm thuế"; seller page hỗ trợ giữ nguyên văn cho HS0247V/HS0211V. Hoá đơn vẫn chưa xác nhận. |
| Load cell 5 kg: 80×12,7×12,7 mm, 5–10 V, 1,0±0,1 mV/V; không có bản vẽ ren/độ võng | Đưa vào §2.2.1 và §6.2; 3,3 V toàn board **không** được tuyên bố đạt; A/B/C/D + M10 | Không |
| SQLite: prepared `msg.params`; Batch `db.exec` không chứng minh atomic/rollback | Ghi là điều kiện nghiệm thu module; 10 test DB tạm chỉ chứng minh schema/protocol, không chứng minh tích hợp | Không |
| Thời gian: cần policy event time vs receipt fallback | `event_at_utc` + `event_time_source`/`event_time_quality`; ACK muộn là `receipt_late_approx`; không gán giờ xả | Không |
| Delay `completed` đến khi đo xong nhưng vẫn phải trả terminal, không khoá vô hạn | §3.4 + §5.3: terminal kể cả mass lỗi, watchdog ≤12 s, mạng không chặn đóng servo | Không |
| Không được bịa detector chạm chặn | `overload_suspected` + NULL; bỏ `overload_stop` khẳng định | Không |
| UI gate và RFQ/geometry gate | Giữ; history software tests không bị chặn bởi phần cứng | Không |
| Trùng vít load cell, hopper 0đ, spare sensor ngoài subtotal, SS34 | Gộp E-16→F-04; M-02 `reuse_unconfirmed` không 0đ; nêu spare ngoài subtotal; bỏ SS34 khỏi bundle, chỉ còn mạch đệm đề xuất | Không |
| NVS: không khẳng định mọi lần nạp xoá calibration | §2.3 bước 6: backup + `calVersion` + hiệu chuẩn lại sau flash/erase; nêu phụ thuộc quy trình | Không |

## 5. Lệnh/kiểm tra thực sự đã chạy

Không build, không cài, không DB, không dịch vụ.

| Lệnh/kiểm tra | Kết quả |
|---|---|
| `shasum -a 256 REVIEW_A.md` | Khớp `299da98…` |
| `shasum -a 256 docs/purchase-20261024/*` | 7 hash khớp bản gốc đã review; **không đổi** |
| `shasum -a 256 revised-s0/*` | 8 hash ghi ở §2 và manifest |
| `python3 csv.reader` | `SHOPPING_LIST.csv`: 52 dòng (51 data), **18 cột**, mọi dòng đủ; `QUOTE_EVIDENCE.csv`: 14 dòng (13 data), **11 cột**, mọi dòng đủ |
| Kiểm số học | A = 95+27+18+38+75+50 = **303.000**; B = 303+27+47+90 = **467.000**; C = 467+16,2 = **483.200**; tổng `unit_price×buy_qty` của mọi dòng có giá = **483.200** (khớp C) |
| Kiểm `choice_group` | HX711 3 dòng; fastener_scheme 3; calibration_reference 2; servo_source 2; không có dòng nào hai nhánh cùng `buy_qty>0` |
| Kiểm link tương đối trong 8 file revised | **0 link gãy** (script `os.path.exists`) |
| `pio run --help` (chỉ đọc help, **không build**) | Không có option `-D`; có `-c/--project-conf`; xác nhận F-04 |
| `grep` enum/`ts`/`488`/`10%` | Không còn `overload_stop`, không còn `WHERE ts`, không còn phép cộng VAT; các mention `488k` chỉ để nói "đã bỏ" |
| `wokwi-cli`/`pio run`/Node-RED/Docker/broker/tunnel | **NOT RUN** |

## 6. Câu hỏi còn mở cho người dùng

1. **Chế độ đo:** M1 (giám sát demo) / M2 (kiểm soát truy cập vật lý) / M3 (không giám sát, không có
   gram hợp lệ). Mặc định hiện tại là M3.
2. **UI:** A/B/C (C là đề xuất, không phải quyết định); hero; light/dark; date-range; giữ 3.6.6 hay
   migrate.
3. **Mua:** bo ESP32 hiện có dùng được không; chọn chuẩn hiệu chuẩn (mượn/mua); chấp nhận vượt 500k
   nếu tính công; chọn HX711/level shifter sau M10.
4. **Đo:** M1–M12 trước khi cắt/đặt vít; đặc biệt M4 (tai servo), M5 (ren load cell), M8 (khe chặn).
5. **Tiến trình mock:** dừng trước khi đóng gói bằng chứng.

## 7. Câu hỏi còn mở cho Control (research, không lặp vendor search)

1. **PlatformIO:** xác nhận cách truyền `-D` đúng trong phiên bản đang dùng — `build_flags` + `-c`
   file, hay `PLATFORMIO_BUILD_FLAGS`; cách quote chuỗi; không đưa secret vào argv.
2. **SQLite module:** `node-red-node-sqlite` 2.0.1 có hỗ trợ transaction nhiều câu trong một node
   (`BEGIN IMMEDIATE`/`COMMIT`/`ROLLBACK`) và parameter binding cho `UPDATE` không? Ghi kết quả vào
   file riêng.
3. **Seller:** hoá đơn/suất VAT/ship thực tế cho 4 seller; ảnh nhãn/horn/tồn kho servo.
4. **Load cell:** datasheet/độ võng theo đúng model (ren M4/M5) để chốt khe chặn.
5. **Dashboard:** đối chiếu migration guide FlowFuse với 33 node `ui_*` (khối lượng viết lại) để giữ
   khuyến nghị "3.6.6 là tradeoff" có căn cứ; không migrate.

## 8. Slice kế tiếp tối thiểu (chọn một; chưa làm)

| Option | Nội dung | Gate |
|---|---|---|
| **S1** | Gửi tin nhắn → thu báo giá → điền `unit_price_vnd`/`price_status=quoted` → chốt theo M1–M8 | Có báo giá + số đo; không mua trong Implement |
| **S2** | 10 test DB trên `/tmp` (schema/§4.3/§5.2), gồm T2 normal+duplicate, T3 late, T4a/b/c, T5 biên | Delta Review chấp nhận revised; không cài module/không flow |
| **S3** | Wokwi V3 L1–L3: copy V2→V3, `scale.h`, HX711 5kg, 8 kịch bản, CA throwaway | Chọn cách build define; không tunnel |
| **S4** | UI Stage 2 foundation + static prototype + contrast | Người dùng chọn A/B/C + Q1–Q5 |

Thứ tự: S0 (báo cáo này) → delta Review → chọn UI/M1-M3 + báo giá/M-đo → S2/S3 → S4.

## 9. Checklist cho delta Review

- [ ] `REVIEW_A.md` hash đúng `299da98…`.
- [ ] 7 file gốc **không đổi**; 8 file revised khớp manifest; không file production nào đổi.
- [ ] `PURCHASE_BRIEF.md` không còn phong bì 488k, không còn VAT 10%, không còn giỏ dùng HX711 12k;
      A/B/C = 303/467/483,2k và chỉ là dòng đã biết giá.
- [ ] CSV 51 data/18 cột, 13 data/11 cột; `choice_group` không có hai nhánh cùng `buy_qty>0`;
      E-16 không còn; F-04 đã gộp; M-02 không còn 0đ tự động; F-03 = 16.200/gói.
- [ ] `MEASUREMENT...`: M3 mặc định → không gram; `dispensedG` không có trong payload firmware;
      `event_at_utc` thay `ts`; literal `timeout`/`resolved_unknown`; UPDATE normal **và** late;
      `CAST`; 10 test khớp schema (T2 normal+duplicate, T3 late, T4a/b/c, T5).
- [ ] `WOKWI...`: `MQTT_PORT`, không còn `-D` như lệnh hợp lệ; V3-02 25 g; V3-07; 8 kịch bản;
      L1–L5 vẫn NOT RUN.
- [ ] `UI...`: có ngày sai/DB read/DB write/lưu-vs-live/M3/no-food/ACK muộn; mobile/auth chỉ là ảnh
      22/10; 3.6.6 deprecated là tradeoff; A/B/C chưa duyệt.
- [ ] Không có `PASS`/`E2E`/`HARDWARE`/`MANUAL_PASS`; không claim đã mua/chạy/đo.
- [ ] Link tương đối trong revised-s0 phân giải đúng; không silently trỏ bản gốc.

## 10. Không được suy ra từ S0

- Không có gram thật, không có cân, không có hiệu chuẩn.
- Không có build/lint/simulator/MQTT E2E.
- Không có quyết định UI, không có chế độ đo, không có báo giá.
- Không có xác nhận rằng SQL sẽ chạy trên module Node-RED thật.
- Không có xác nhận rằng tunnel/endpoint/TLS sẽ hoạt động.
