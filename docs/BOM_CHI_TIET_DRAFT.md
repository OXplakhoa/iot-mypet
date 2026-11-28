# BOM CHI TIẾT — DRAFT (mẫu vật lý tương lai, IoT MyPet #27)

**Ngày:** 19/10/2026 · **Trạng thái:** bản nháp đầu tiên. **Chưa có món nào được mua.**
**Phạm vi:** mẫu vật lý 1 thùng chứa hạt khô · 1 cửa xả · 1 chén · ESP32 · HC-SR04 ·
servo MG996R · nút FEED/FAULT. Mục tiêu dung tích 2–2,5 kg hạt khô (giữ nguyên D-02).
HX711/load cell **không** nằm trong BOM bắt buộc (mục 9).

## Quy ước bảng

- **Vị trí gá** dùng mã M-* trong `docs/BOM_MOUNTING_CHECKLIST.md` (M-ESP, M-HCSR,
  M-SERVO, M-GATE, M-HOP, M-BOWL, M-BOX, M-PWR). Mỗi mục chưa đo ghi rõ mã cần xác minh.
- **SL lắp / dự phòng / đóng gói / cần mua**: 4 cột riêng. Phụ kiện đã kèm linh kiện
  (ví dụ hộp chứa gồm ốc, túi hạt gồm gạch) **không** tính thêm.
- **Đơn giá / nguồn / ngày**: giá chỉ ghi khi có trang bán hàng thật truy cập được;
  ngày = ngày kiểm tra giá (19/10/2026 cho các dòng có ghi). Không có giá → `CHƯA CÓ GIÁ`.
- **Trạng thái**: `XÁC MINH` (có trang nguồn + giá + ngày) · `GIÁ THAM KHẢO CŨ` (giá
  baseline 24/09/2026, cần báo giá lại) · `ĐỀ XUẤT` (quy cách chưa chốt, cần đo) ·
  `TÁI DÙNG` (dùng vật có sẵn, không phát sinh tiền).
- **Ký hiệu giả định hình học** (bắt buộc để đọc lịch vít): `A1`…`A6` là giả định
  về số lỗ/khoảng cách ở mục 8; mọi con số dùng giả định này đều ghi
  `ĐỀ XUẤT — cần xác minh`, không phải số đã kiểm chứng.

---

## 1. Điện tử (bắt buộc)

| ID | Linh kiện / quy cách đề xuất | Vị trí gá | SL lắp | Dự phòng | Đóng gói | Cần mua | Phụ kiện kèm (không tính thêm) | Đơn giá | Nguồn / ngày | Trạng thái |
|---|---|---|---|---|---|---|---|---|---|---|---|
| E-01 | ESP32 DevKit V1 30P, chip CH340, cổng Type-C (51,5 × 28,5 mm) | M-ESP | 1 | 0 | 1 | 1 | bo + header, không có ốc | 95.000₫ | chotroihn.vn, 19/10/2026 | XÁC MINH (giá) / biến thể chốt |
| E-02 | HC-SR04 module 4 chân, kèm header 4 chân | M-HCSR | 1 | 0 | 1 | 1 | header đã cắm sẵn ở nhiều biến thể — **kiểm tra khi mua** | 27.000₫ | baseline 24/09/2026 (hshop.vn) | GIÁ THAM KHẢO CŨ — báo giá lại |
| E-03 | Servo MG996R (bánh răng kim loại, 4,8–7,4 V, 42,9 × 19,7 × 40,7 mm) | M-SERVO | 1 | 0 | 1 | 1 | kèm horn + 2–3 vít horn + tay đòn; **loại horn/vít phải đọc ký hiệu khi mua** | 96.000₫ | hshop.vn (TIANKONGRC "loại tốt"), 19/10/2026 | XÁC MINH (giá) / biến thể chốt |
| E-04 | Nút nhấn tactile 12 mm, 4 chân, kèm nắp nút + 2 đai ốc M3 | M-GATE (nút FEED), M-BOX (nút FAULT) | 2 | 0 | 2 | 2 | **đi kèm**: 2 đai ốc M3 mỗi nút, nắp nút | CHƯA CÓ GIÁ | — | ĐỀ XUẤT (loại/nhà sản xuất chưa chốt) |
| E-05 | LED 3,3 V 5 mm + điện trở 330 Ω 1/4 W | M-BOX (cảnh báo lỗi) | 1 | 0 | 1 | 1 | — | CHƯA CÓ GIÁ | — | ĐỀ XUẤT |
| E-06 | Board đực cái 2,54 mm, 1 hàng × 40 chân (test điện, kẹp servo) | không lắp cố định | 1 | 0 | 1 | 1 | — | CHƯA CÓ GIÁ | — | ĐỀ XUẤT |
| E-07 | Nút nhấn kiểm tra FAULT **tạm** (đã có trong Wokwi) | — | — | — | — | — | — | — | — | Tái dùng mô phỏng; bản thật dùng E-04 |

## 2. Nguồn và ổn định nguồn (bắt buộc — không cắt để ép giá, D-09)

| ID | Linh kiện / quy cách đề xuất | Vị trí gá | SL lắp | Dự phòng | Đóng gói | Cần mua | Phụ kiện kèm | Đơn giá | Nguồn / ngày | Trạng thái |
|---|---|---|---|---|---|---|---|---|---|---|
| P-01 | Adapter AC-DC 5 V / 3 A, đầu jack DC 5,5 × 2,1 mm | M-PWR | 1 | 0 | 1 | 1 | dây nguồn 220 V đi kèm | 50.000₫ (**chưa VAT**) | caka.vn, 19/10/2026 | XÁC MINH (giá) / chuẩn jack phải đối chiếu khi nhận |
| P-02 | Jack DC 5,5 × 2,1 mm cái + cáp 2 dây (30 cm) | M-PWR (ra chân cấp servo) | 1 | 0 | 1 | 1 | — | CHƯA CÓ GIÁ | — | ĐỀ XUẤT |
| P-03 | Tụ nhớ 1000 µF / 16 V + điện trở xả + diode SS34 (chống nghịch/khi đóng servo) | M-PWR (ngay jack) | 1 bộ | 0 | 1 | 1 bộ | — | CHƯA CÓ GIÁ | — | ĐỀ XUẤT (giảm sụt áp) |
| P-04 | Bộ chia áp cho Echo: điện trở 1 kΩ + 2 kΩ (5 V → 3,3 V) | M-HCSR → M-ESP | 1 bộ | 0 | 1 | 1 bộ | — | CHƯA CÓ GIÁ | — | ĐỀ XUẤT (bắt buộc cho bản thật) |

> Ghi chú nguồn: dùng chung GND giữa servo, ESP32 và HC-SR04; đo điện áp nhánh 5 V
> và 3,3 V lúc servo kéo tải (chưa đo — mục kiểm thử cơ khí).

## 3. Dây, đầu nối, vật tư điện (bung từ dòng gộp "1 gói dây, board, nút, jack DC…")

| ID | Linh kiện / quy cách đề xuất | Vị trí gá | SL lắp | Dự phòng | Đóng gói | Cần mua | Phụ kiện kèm | Đơn giá | Nguồn / ngày | Trạng thái |
|---|---|---|---|---|---|---|---|---|---|---|
| W-01 | Dây jumper breadboard 20 cm, bộ 40 sợi (M-M/M-F/F-F) | test/tiến trình | — | — | 40 sợi | 1 bộ | — | 20.000₫ (**chưa VAT**) | caka.vn, 19/10/2026 | XÁC MINH (giá) |
| W-02 | Dây silicone 22 AWG (tín hiệu) | M-ESP ↔ cảm biến/nút | ~1,5 m | 0,5 m | 1 cuộn | 1 cuộn | — | CHƯA CÓ GIÁ | — | ĐỀ XUẤT |
| W-03 | Dây silicone 14 AWG (nguồn servo) | M-PWR → M-SERVO | ~0,5 m | 0,2 m | 1 cuộn | 1 cuộn | — | CHƯA CÓ GIÁ | — | ĐỀ XUẤT (dòng lớn, không dùng dây jumper cho nhánh này) |
| W-04 | Cáp USB-C ngắn 0,3 m (cấp ESP32 khi nạp/test) | M-ESP | 1 | 0 | 1 | 1 | — | CHƯA CÓ GIÁ | — | ĐỀ XUẤT |
| W-05 | Đầu nối JST-XH 2,54 mm 2P + 3P (cắt bằng cho điện tử) | M-ESP | 2 bộ | 0 | 1 | 1 bộ | — | CHƯA CÓ GIÁ | — | ĐỀ XUẤT |
| W-06 | Ống co nhiệt (bộ nhiều kích cỡ) + băng keo cách điện | tất cả mối nối | — | — | 1 bộ | 1 bộ | — | CHƯA CÓ GIÁ | — | ĐỀ XUẤT |
| W-07 | Header đực cái 2,54 mm 1×8 (ra chân cho servo/cảm biến) | M-ESP | 2 | 0 | 1 | 1 | — | CHƯA CÓ GIÁ | — | ĐỀ XUẤT |

## 4. Cơ khí, đường hạt, vỏ (bung từ dòng gộp "1 bộ vật tư cơ cấu và gá")

| ID | Linh kiện / quy cách đề xuất | Vị trí gá | SL lắp | Dự phòng | Đóng gói | Cần mua | Phụ kiện kèm | Đơn giá | Nguồn / ngày | Trạng thái |
|---|---|---|---|---|---|---|---|---|---|---|
| M-01 | Tấm mica acrylic 3 mm, khổ A4 (dùng làm vỏ, cửa xả, tay đòn, gá) | M-BOX, M-GATE, M-SERVO | ~1 tấm | 0 | 1 | 1 | — | 45.000₫ | dientu360.com, 19/10/2026 | XÁC MINH (giá) / kích thước tấm dùng thật còn chờ layout |
| M-02 | Hộp chứa hạt khô, thể tích 2–2,5 kg (kích thước theo cỡ hạt thật) | M-HOP | 1 | 0 | 1 | 0 nếu tái dùng | hộp có nắp | TÁI DÙNG (0₫) | — | TÁI DÙNG — **dung tích phải đo bằng hạt thật** (M-HOP) |
| M-03 | Khay/chén nhựa tháo rửa, đường kính ≥ [chưa đo] | M-BOWL | 1 | 0 | 1 | 1 | — | CHƯA CÓ GIÁ | — | ĐỀ XUẤT — cần đo đường kính miệng xả + chiều cao chén |
| M-04 | Cửa xả (mica 3 mm) + bản lề/thử khớp | M-GATE | 1 | 0 | 1 | 1 | — | CHƯA CÓ GIÁ | — | ĐỀ XUẤT — cần bản vẽ sau khi biết góc servo & hành trình |
| M-05 | Tay đòn servo (mica 3 mm) + cọc đực/cái | M-SERVO ↔ M-GATE | 1 | 0 | 1 | 1 | — | CHƯA CÓ GIÁ | — | ĐỀ XUẤT — chiều dài tay đòn chưa chốt |
| M-06 | Vỏ che mạch (mica 3 mm, có lỗ thoát nhiệt + lỗ luồn dây) | M-BOX | 1 | 0 | 1 | 1 | — | CHƯA CÓ GIÁ | — | ĐỀ XUẤT — kích thước sau khi chốt layout bo + nguồn |
| M-07 | Khay cố định dưới cửa xả (chặn rơi vãi) | M-GATE | 1 | 0 | 1 | 1 | — | CHƯA CÓ GIÁ | — | ĐỀ XUẤT |
| M-08 | Chân đế chống trượt (nút cao su 4 chân) | M-BOX | 4 | 0 | 1 bộ | 1 bộ | — | CHƯA CÓ GIÁ | — | ĐỀ XUẤT |

## 5. Fastener — lịch vít theo giả định hình học (mục 8)

| ID | Linh kiện / quy cách đề xuất | Vị trí gá | SL lắp | Dự phòng | Đóng gói | Cần mua | Phụ kiện kèm | Đơn giá | Nguồn / ngày | Trạng thái |
|---|---|---|---|---|---|---|---|---|---|---|
| F-01 | Trụ nhựa M3 × 10 mm, đực–cái (hex nylon) | M-ESP (4 lỗ) + M-BOX | 4 | 2 | 1/1 | 6 | — | 1.620₫/cái (1.500₫ chưa VAT) | dke.vn, 19/10/2026 | ĐỀ XUẤT — số lắp theo giả định A1 |
| F-02 | Trụ nhựa M3 × 20 mm, cái–cái (hex nylon) | M-SERVO (nâng bo khỏi đáy) | 2 | 1 | 1/1 | 3 | — | 2.160₫/cái | dke.vn, 19/10/2026 | ĐỀ XUẤT — số lắp theo giả định A2 |
| F-03 | Cọc nhựa M3 × 5 mm (đực–cái 5+6) | M-SERVO (chân servo vào gá) | 4 | 2 | 1/1 | 6 | — | 400₫/cái | kme.com.vn, 19/10/2026 | ĐỀ XUẤT — số lắp theo giả định A3 |
| F-04 | Vít pake nhựa đầu dấu tròn KM3 M3 (dài 6–25 mm, chọn 10 mm) | siết vào cọc F-03 | 8 | 4 | 1/1 | 12 | — | 420₫/cái | dientukhaidinh.com, 19/10/2026 | ĐỀ XUẤT — chiều dài chốt sau khi biết độ dày |
| F-05 | Chốt ốc đầu trụ M3 × 10 mm inox 304 + đai ốc M3 + washer M3 | M-BOX (ghép nắp vỏ) | 6 | 2 | 1/1 | 8 | **đai ốc + washer đi kèm** | CHƯA CÓ GIÁ | — | ĐỀ XUẤT — số lắp theo giả định A4 |
| F-06 | Trụ cách nhựa M3 × 5 mm (cho bo, giữ bo khỏi vỏ) | M-ESP | 4 | 0 | 1/1 | 4 | — | CHƯA CÓ GIÁ | — | ĐỀ XUẤT — trùng chức năng F-01, chọn 1 trong 2 |

> F-01 và F-06 cùng chức năng: **mua một loại**, không cả hai. Giữ cả hai trong bảng để
> Review chọn; khi chốt sẽ gạch bỏ dòng thừa và cập nhật tổng.

## 6. Gia công, tiêu hao, vận chuyển

| ID | Hạng mục | SL | Đơn giá | Nguồn / ngày | Trạng thái |
|---|---|---|---|---|---|
| FAB-01 | Cắt laser mica 3 mm (vỏ, cửa xả, tay đòn, gá) | 1 bộ | CHƯA CÓ GIÁ | — | ĐỀ XUẤT — chỉ báo giá khi có bản vẽ |
| FAB-02 | Hàn mạch (ESP32 ↔ servo ↔ cảm biến ↔ nút ↔ nguồn) | 1 | CHƯA CÓ GIÁ | — | ĐỀ XUẤT — công lao động, không thuộc ngân sách linh kiện |
| FAB-03 | Keo dán nóng silicone (lắp ghép mica) | 1 | CHƯA CÓ GIÁ | — | ĐỀ XUẤT |
| FAB-04 | Que hàn + nhựa hàn | 1 bộ | CHƯA CÓ GIÁ | — | ĐỀ XUẤT |
| SHIP-01 | Vận chuyển (gộp nhiều cửa hàng) | 1 | CHƯA CÓ GIÁ | — | ĐỀ XUẤT — dự trù cũ 45.000₫ (24/09) **không còn tin cậy** vì giỏ chia nhiều nơi |
| CONT-01 | Dự phòng linh kiện điện tử (1 bộ ESP32 + 1 servo + 1 HC-SR04) | 1 bộ | ~218.000₫ (theo E-01+E-02+E-03) | 19/10/2026 | ĐỀ XUẤT — dùng khi phát sinh hỏng, **không** mua ngay |

## 7. Tổng tiền — trạng thái hiện tại (không phải tổng chi phí hoàn chỉnh)

**Chỉ các dòng có giá đã xác minh (10 dòng, giá kiểm 19/10/2026):**

| Nhóm | Tính | Thành tiền |
|---|---|---:|
| E-01 ESP32 | 95.000 × 1 | 95.000₫ |
| E-02 HC-SR04 *(giá cũ 24/09)* | 27.000 × 1 | 27.000₫ |
| E-03 MG996R | 96.000 × 1 | 96.000₫ |
| P-01 Adapter 5 V 3 A *(chưa VAT)* | 50.000 × 1 | 50.000₫ |
| W-01 Dây jumper 40 sợi *(chưa VAT)* | 20.000 × 1 | 20.000₫ |
| M-01 Mica 3 mm A4 | 45.000 × 1 | 45.000₫ |
| F-01 Trụ M3×10 | 1.620 × 6 | 9.720₫ |
| F-02 Trụ M3×20 | 2.160 × 3 | 6.480₫ |
| F-03 Cọc nhựa M3×5 | 400 × 6 | 2.400₫ |
| F-04 Vít pake KM3 M3×10 | 420 × 12 | 5.040₫ |
| **Tổng phần đã có giá** | | **356.640₫** |

**25 dòng trong §1–§6 còn lại KHÔNG có giá đã xác minh:** E-04, E-05, E-06, P-02, P-03, P-04, W-02,
W-03, W-04, W-05, W-06, W-07, M-03, M-04, M-05, M-06, M-07, M-08, F-05, F-06, FAB-01,
FAB-02, FAB-03, FAB-04, SHIP-01.

Ngoài ra 3 dòng không có giá độc lập: **E-07** (mô phỏng, không cần mua), **M-02**
(hộp chứa tái dùng → 0₫ nhưng **dung tích phải đo**), **CONT-01** (giá dẫn xuất từ
E-01+E-02+E-03 ≈ 218.000₫, chỉ dùng khi phát sinh hỏng, không cần mua ngay).

Tổng số dòng BOM bắt buộc: **38 dòng** (10 dòng có giá + 25 dòng chưa có giá + 3 dòng nêu trên).

> **356.640₫ KHÔNG phải là chi phí xây dựng hoàn chỉnh.** 25 dòng chưa có giá bao gồm
> toàn bộ cơ khí cắt, gia công hàn, vỏ, khay, hàn/dán, vận chểi và các món điện tử phụ;
> thêm vào đó E-02 là giá cũ 24/09, P-01/W-01 chưa VAT, và F-01–F-04 dùng giá theo
> **cái lẻ**. Ngân sách trần 500.000₫ của baseline (D-09: dự toán, không phải trần cứng)
> **gần như chắc chắn không đủ** khi tính đủ các dòng chưa có giá — cần báo giá thật
> trước khi so sánh ngân sách.

## 8. Giả định hình học dùng cho lịch vít (bắt buộc đọc cùng bảng fastener)

Các con số "SL lắp" ở mục 5 chỉ hợp lệ **nếu** layout đáp ứng các giả định sau.
Giả định sai ⇒ số lắp sai ⇒ phải tính lại.

| Mã | Giả định | Cần xác minh ở |
|---|---|---|
| A1 | Bo ESP32 DevKit 30P có 4 lỗ Mounting 2,54 mm cách nhau 25,4 mm (khoảng cách chuẩn DevKit) — 4 trụ F-01 | M-ESP (đo bo thật) |
| A2 | Vỏ dày 20 mm → trụ F-02 dài 20 mm hợp lý cho khe servo; 2 vị trí gá | M-BOX (layout) |
| A3 | Tai servo MG996R có 4 lỗ (2 cặp), ren M3 → 4 cọc F-03 | M-SERVO (đọc biến thể khi mua) |
| A4 | Nắp vỏ ghép bằng 6 chốt ốc M3×10 (2 bên × 3) | M-BOX (layout) |
| A5 | Tay đòn dài ≤ 60 mm để servo MG996R (momen 13,5 kg·cm theo hshop) đủ lực; **chưa kiểm chứng tải hạt** | M-GATE + phép thử hạt thật |
| A6 | Cửa xả ở đáy phễu, hướng rơi vào chén, không chạm mép khi đóng | M-GATE + M-HOP |

Mọi tiền tố "ĐỀ XUẤT" trong mục 5 đi cùng giả định A1–A6. Khi có số đo thật, cập nhật
cả bảng BOM lẫn `docs/BOM_MOUNTING_CHECKLIST.md` (mã M-*, phép đo, chủ sở hữu).

## 9. Nâng cấp TUỲ CHỌN — không thuộc BOM bắt buộc

Chỉ mua sau khi bản cơ sở chạy và cần đo **gram** thay vì ước tính % mức hạt.

| ID | Linh kiện | SL | Đơn giá | Nguồn / ngày | Trạng thái |
|---|---|---|---|---|---|
| OPT-01 | Load cell 5 kg (đơn vị tính theo loại cân) | 1 | CHƯA CÓ GIÁ | — | ĐỀ XUẤT — biến thể phải khớp với tải chén (chén + hạt) |
| OPT-02 | Module HX711 | 1 | CHƯA CÓ GIÁ | — | ĐỀ XUẤT — Wokwi có part HX711 |
| OPT-03 | Cáp 4 dây + board test cho load cell | 1 bộ | CHƯA CÓ GIÁ | — | ĐỀ XUẤT |
| OPT-04 | Giá đỡ load cell dưới chén (mica 3 mm, 4 cọc) | 1 | CHƯA CÓ GIÁ | — | ĐỀ XUẤT |

Baseline đã dự trù 140.000₫ cho nhóm này (24/09) — tham khảo, cần báo giá thật.

## 10. Điều chưa có giá / chưa chốt — xếp theo mức ảnh hưởng

| # | Vấn đề | Ảnh hưởng | Ai làm, khi nào |
|---|---|---|---|
| 1 | Dung tích thùng 2–2,5 kg theo **hạt thật** (M-HOP) | quyết định kích thước vỏ, cửa xả, chén → mọi dòng cơ khí | User đo hạt thật (cân + thước kẹp), trước 20/10 |
| 2 | Layout vỏ + kích thước lỗ thật (M-BOX, M-ESP) | quyết định toàn bộ lịch vít mục 5 và giả định A1/A2/A4 | User đo bo; Implement vẽ layout, trước 21/10 |
| 3 | Biến thể servo (horn, tai, vít kèm) | quyết định cọc/vít M-GATE, M-SERVO và độ bền cơ khí | User đọc ký hiệu túi khi nhận hàng, trước 21/10 |
| 4 | Chuẩn jack DC thực tế của adapter | quyết định P-02 | User đối chiếu khi nhận adapter, trước 21/10 |
| 5 | Báo giá 25 dòng chưa có giá (§1–§6) | quyết định tổng chi phí thật vs ngân sách 500.000₫ | User báo giá từ 2–3 cửa hàng, trước 21/10 |
| 6 | Hình thức gia công (cắt laser tại chỗ vs in 3D) | quyết định FAB-01 và độ cứng của cửa xả | User hỏi giá cắt laser, trước 21/10 |

## 11. Nguồn giá đã dùng (kiểm tra 19/10/2026)

- ESP32 CH340 Type-C 30P — chotroihn.vn (95.000₫; thông số 51,5 × 28,5 mm).
- MG996R "loại tốt" (TIANKONGRC) — hshop.vn (96.000₫ theo baseline; trang hiện có đặc
  tả 4,8–7,4 V, 13,5 kg·cm @4,8 V, 42,9 × 19,7 × 40,7 mm, 0,15 s/60°). *Lưu ý: số
  momen của nhà sản xuất khác với số "stall 9,4 kg·cm" của TowerPro trong tài liệu
  nội bộ → lấy số của **đúng biến thể sẽ mua**, không trộn hai nguồn.*
- HC-SR04 — 27.000₫ (giá baseline 24/09/2026, hshop.vn) → cần báo giá lại.
- Adapter 5 V 3 A jack 5,5 × 2,1 mm — caka.vn (50.000₫, **chưa VAT**).
- Dây jumper 20 cm 40 sợi — caka.vn (20.000₫, **chưa VAT**).
- Mica acrylic 3 mm A4 — dientu360.com (45.000₫).
- Trụ nhựa M3×10 — dke.vn (1.620₫, chưa VAT); trụ M3×20 — dke.vn (2.160₫).
- Cọc nhựa M3×5 — kme.com.vn (400₫).
- Vít pake nhựa KM3 M3 — dientukhaidinh.com (420₫).

> Mọi giá trên là **giá niêm yết tại trang bán hàng ngày 19/10/2026**, chưa gồm phí
> vận chuyển và có thể đã đổi. Chưa có giỏ hàng thật ⇒ **chưa có báo giá tổng**.
