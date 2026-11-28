# BOM CHI TIẾT — mẫu vật lý đề xuất (IoT MyPet #27)

**Phiên bản:** 2 (sửa theo Review) · **Ngày:** 22/10/2026
**Trạng thái:** **THIẾT KẾ ĐỀ XUẤT — CHƯA MUA, CHƯA LẮP, CHƯA ĐO.**
Không có món nào trong tài liệu này đã được mua hoặc đã được xác nhận lắp vừa.

**Phạm vi:** 1 thùng hạt khô · 1 cửa xả · 1 chén · ESP32 · HC-SR04 · servo · nút FEED/FAULT.
Mục tiêu dung tích 2–2,5 kg (D-02). HX711/load cell **không** thuộc BOM bắt buộc (§9).

---

## 0. Sửa so với bản nháp 1 (các lỗi phải đọc trước khi dùng bảng)

| Mã | Bản nháp 1 nói | **Thực tế / cách sửa** |
|---|---|---|
| **A1** | "Bo ESP32 DevKit 30P có 4 lỗ mounting 2,54 mm cách nhau 25,4 mm (chuẩn DevKit) — 4 trụ M3" | **Sai hai lần.** (a) 2,54 mm là **bước chân header**, không phải chuẩn lỗ gá; các biến thể DevKit 30P khác nhau về vị trí/đường kính lỗ, nhiều bo chỉ có 2–4 lỗ và một lỗ nằm sát anten. (b) Trụ/vít **M3 (3 mm) không lắp vừa lỗ 2,54 mm**. ⇒ Bỏ giả định "4 trụ M3". Phương án: **khay/kẹp giữ bo** (§5, M-09) hoặc chọn đúng SKU có bản vẽ lỗ; số lỗ/vị trí để `CHƯA XÁC ĐỊNH`. |
| **A3** | "Tai servo MG996R có 4 lỗ ren M3" | Tai servo MG996R thường là **lỗ xuyên không ren** để bắt vít M3 + đai ốc hoặc vít tự khoan; **không** phải ren M3. ⇒ Dùng vít M3 × độ dày tai + **đai ốc**, hoặc vít tự khoan. Số lỗ/đường kính đọc trên **đúng biến thể mua được** — `CHƯA XÁC ĐỊNH`. |
| **A5** | "Tay đòn ≤ 60 mm là servo đủ lực" | Mô-men **stall** của nhà sản xuất **không** chứng minh đủ lực mở cửa dưới tải hạt. Cần đo mô-men cản thật của cửa + kiểm tra sụt áp. ⇒ Giữ là **giả thuyết cần thử**, không dùng để chốt mua. |
| Tổng tiền | "Tổng 356.640₫" | Đây là tổng **một phần** (10/38 dòng có giá), **không phải** chi phí xây dựng. Xem §7. |
| Ngày | "trước 20/10", "trước 21/10" | Đã hết hạn và **không** có nghĩa là các phép đo đã xảy ra. Đổi thành **bước hành động** ở §10. |

---

## 1. Điện tử (bắt buộc)

| ID | Linh kiện / SKU ứng viên | Gá | SL lắp | Dự phòng | Cần mua | Phụ kiện kèm (không tính thêm) | Đơn giá | Nguồn / ngày kiểm | Trạng thái |
|---|---|---|---|---|---|---|---|---|---|
| E-01 | ESP32 DevKit V1 30P, CH340, Type-C. Ứng viên: bo "ESP32 DevKit 30P CH340 Type-C" (51,5 × 28,5 mm) | M-ESP | 1 | 0 | 1 | bo + header | 95.000₫ | chotroihn.vn, 19/10/2026 | Giá xác minh / **lỗ gá `CHƯA XÁC ĐỊNH`** |
| E-02 | HC-SR04 module 4 chân | M-HCSR | 1 | 0 | 1 | header (kiểm khi nhận) | 27.000₫ | hshop.vn, 24/09/2026 | **Giá cũ — báo lại** |
| E-03 | Servo MG996R bánh răng kim loại (42,9 × 19,7 × 40,7 mm) | M-SERVO | 1 | 0 | 1 | horn + vít horn + tay đòn | 96.000₫ | hshop.vn, 19/10/2026 | Giá xác minh / **biến thể chốt khi nhận** |
| E-04 | Nút nhấn tactile 12 mm 4 chân + nắp + 2 đai ốc M3 | M-GATE, M-BOX | 2 | 0 | 2 | đai ốc + nắp | CHƯA CÓ GIÁ | — | Đề xuất |
| E-05 | LED 5 mm + điện trở 330 Ω 1/4 W | M-BOX | 1 | 0 | 1 | — | CHƯA CÓ GIÁ | — | Đề xuất |
| E-06 | Board đực–cái 2,54 mm 1×40 | không cố định | 1 | 0 | 1 | — | CHƯA CÓ GIÁ | — | Đề xuất |

## 2. Nguồn (bắt buộc — không cắt để ép giá, D-09)

| ID | Linh kiện / SKU ứng viên | Gá | SL lắp | Dự phòng | Cần mua | Phụ kiện kèm | Đơn giá | Nguồn / ngày | Trạng thái |
|---|---|---|---|---|---|---|---|---|---|
| P-01 | Adapter AC-DC 5 V / 3 A, jack DC 5,5 × 2,1 mm | M-PWR | 1 | 0 | 1 | dây nguồn | 50.000₫ (**chưa VAT**) | caka.vn, 19/10/2026 | Giá xác minh / **chuẩn jack đối chiếu khi nhận** |
| P-02 | Jack DC 5,5 × 2,1 mm cái + cáp 2 dây 30 cm | M-PWR | 1 | 0 | 1 | — | CHƯA CÓ GIÁ | — | Đề xuất |
| P-03 | Tụ 1000 µF/16 V + trở xả + diode SS34 | M-PWR | 1 bộ | 0 | 1 bộ | — | CHƯA CÓ GIÁ | — | Đề xuất (giảm sụt áp khi servo khởi động) |
| P-04 | Chia áp Echo: 1 kΩ + 2 kΩ (5 V → 3,3 V) | M-HCSR→M-ESP | 1 bộ | 0 | 1 bộ | — | CHƯA CÓ GIÁ | — | Đề xuất — **bắt buộc** cho bản thật (chân ESP32 không chịu 5 V) |

> Chung GND giữa servo, ESP32 và HC-SR04. **Chưa đo** điện áp nhánh 5 V / 3,3 V khi servo
> kéo tải — đó là phép đo của bản thật, không suy ra từ datasheet.

## 3. Dây, đầu nối, vật tư điện

| ID | Linh kiện / quy cách | Gá | SL lắp | Cần mua | Phụ kiện kèm | Đơn giá | Nguồn / ngày | Trạng thái |
|---|---|---|---|---|---|---|---|---|
| W-01 | Dây jumper 20 cm, bộ 40 sợi (M-M/M-F/F-F) | test | — | 1 bộ | — | 20.000₫ (**chưa VAT**) | caka.vn, 19/10/2026 | Giá xác minh |
| W-02 | Dây silicone 22 AWG (tín hiệu) | M-ESP↔cảm biến/nút | ~1,5 m | 1 cuộn | — | CHƯA CÓ GIÁ | — | Đề xuất |
| W-03 | Dây silicone 14 AWG (nguồn servo) | M-PWR→M-SERVO | ~0,5 m | 1 cuộn | — | CHƯA CÓ GIÁ | — | Đề xuất — **không** dùng jumper cho nhánh này |
| W-04 | Cáp USB-C 0,3 m | M-ESP | 1 | 1 | — | CHƯA CÓ GIÁ | — | Đề xuất |
| W-05 | Đầu nối JST-XH 2,54 mm 2P + 3P | M-ESP | 2 bộ | 1 bộ | — | CHƯA CÓ GIÁ | — | Đề xuất |
| W-06 | Ống co nhiệt + băng keo cách điện | mối nối | — | 1 bộ | — | CHƯA CÓ GIÁ | — | Đề xuất |
| W-07 | Header đực–cái 2,54 mm 1×8 | M-ESP | 2 | 1 | — | CHƯA CÓ GIÁ | — | Đề xuất |

## 4. Cơ khí, đường hạt, vỏ

| ID | Linh kiện / quy cách | Gá | SL lắp | Cần mua | Phụ kiện kèm | Đơn giá | Nguồn / ngày | Trạng thái |
|---|---|---|---|---|---|---|---|---|
| M-01 | Mica acrylic 3 mm, khổ A4 | M-BOX, M-GATE, M-SERVO | ~1 tấm | 1 | — | 45.000₫ | dientu360.com, 19/10/2026 | Giá xác minh / **số tấm thật chờ layout** |
| M-02 | Hộp chứa hạt 2–2,5 kg | M-HOP | 1 | 0 nếu tái dùng | nắp | TÁI DÙNG (0₫) | — | **Dung tích phải đo bằng hạt thật** |
| M-03 | Chén/khay nhựa tháo rửa | M-BOWL | 1 | 1 | — | CHƯA CÓ GIÁ | — | Đề xuất — đường kính chờ đo |
| M-04 | Cửa xả mica 3 mm + bản lề | M-GATE | 1 | 1 | — | CHƯA CÓ GIÁ | — | Đề xuất — chờ bản vẽ |
| M-05 | Tay đòn servo (mica 3 mm) + cọc | M-SERVO↔M-GATE | 1 | 1 | — | CHƯA CÓ GIÁ | — | Đề xuất — chiều dài chưa chốt |
| M-06 | Vỏ che mạch mica 3 mm | M-BOX | 1 | 1 | — | CHƯA CÓ GIÁ | — | Đề xuất |
| M-07 | Khay hứng dưới cửa xả | M-GATE | 1 | 1 | — | CHƯA CÓ GIÁ | — | Đề xuất |
| M-08 | Chân đế chống trượt (4 nút cao su) | M-BOX | 4 | 1 bộ | — | CHƯA CÓ GIÁ | — | Đề xuất |
| **M-09** | **Khay/kẹp giữ bo ESP32** (thay cho giả định "4 trụ M3") | M-ESP | 1 | 1 | — | CHƯA CÓ GIÁ | — | **Mới** — giải pháp cho lỗi A1: giữ bo bằng kẹp/thềm, không phụ thuộc lỗ gá |

## 5. Fastener — lịch vít theo giả định đã sửa

| ID | Linh kiện | Gá | SL lắp | Dự phòng | Cần mua | Đơn giá | Nguồn / ngày | Trạng thái |
|---|---|---|---|---|---|---|---|---|
| F-01 | Trụ nhựa M3 × 10 mm đực–cái | M-SERVO, M-BOX | **4** | 2 | 6 | 1.620₫ | dke.vn, 19/10/2026 | Đề xuất — **không** dùng cho bo (xem A1) |
| F-02 | Trụ nhựa M3 × 20 mm cái–cái | M-SERVO (nâng servo) | 2 | 1 | 3 | 2.160₫ | dke.vn, 19/10/2026 | Đề xuất — chiều dài chờ layout |
| F-03 | Cọc nhựa M3 × 5 mm đực–cái | M-SERVO | 4 | 2 | 6 | 400₫ | kme.com.vn, 19/10/2026 | Đề xuất — **số lỗ servo `CHƯA XÁC ĐỊNH`** |
| F-04 | Vít pake nhựa KM3 M3 × 10 mm | siết vào F-03 | 4 | 2 | 6 | 420₫ | dientukhaidinh.com, 19/10/2026 | Đề xuất — chiều dài chờ độ dày |
| F-05 | Bu-lông M3 × 10 inox + đai ốc + long đen | tai servo, nắp vỏ | 6 | 2 | 8 bộ | CHƯA CÓ GIÁ | — | Đề xuất — **cần đai ốc** vì tai servo không ren (A3) |
| F-06 | Vít tự khoan M3 × 10 (phương án thay F-04/F-05) | nhựa mica | 8 | 4 | 12 | CHƯA CÓ GIÁ | — | Đề xuất — chọn **một** trong F-04/F-05/F-06 |

> **Không cộng dồn F-04 + F-05 + F-06.** Ba dòng là ba phương án cho cùng vị trí; khi chốt
> phương án sẽ gạch hai dòng còn lại và tính lại tổng.

## 6. Gia công, tiêu hao, vận chuyển

| ID | Hạng mục | SL | Đơn giá | Nguồn / ngày | Trạng thái |
|---|---|---|---|---|---|
| FAB-01 | Cắt laser mica 3 mm | 1 bộ | CHƯA CÓ GIÁ | — | Đề xuất — chỉ báo giá khi có bản vẽ |
| FAB-02 | Hàn mạch | 1 | CHƯA CÓ GIÁ | — | Đề xuất (công lao động) |
| FAB-03 | Keo dán nóng silicone | 1 | CHƯA CÓ GIÁ | — | Đề xuất |
| FAB-04 | Que hàn + nhựa hàn | 1 bộ | CHƯA CÓ GIÁ | — | Đề xuất |
| SHIP-01 | Vận chuyển (giỏ chia nhiều cửa hàng) | 1 | CHƯA CÓ GIÁ | — | Đề xuất — **dự trù 45.000₫ (24/09) không còn dùng được** |
| CONT-01 | Bộ dự phòng (ESP32 + servo + HC-SR04) | 1 bộ | ~218.000₫ (dẫn xuất) | 19/10/2026 | Đề xuất — chỉ mua khi hỏng |

## 7. Tổng tiền — trạng thái thật

**Các dòng có giá đã kiểm (10 dòng / 38):**

| Nhóm | Tính | Thành tiền |
|---|---|---:|
| E-01 ESP32 | 95.000 × 1 | 95.000₫ |
| E-02 HC-SR04 *(giá cũ 24/09)* | 27.000 × 1 | 27.000₫ |
| E-03 MG996R | 96.000 × 1 | 96.000₫ |
| P-01 Adapter 5 V 3 A *(chưa VAT)* | 50.000 × 1 | 50.000₫ |
| W-01 Jumper 40 sợi *(chưa VAT)* | 20.000 × 1 | 20.000₫ |
| M-01 Mica A4 | 45.000 × 1 | 45.000₫ |
| F-01 Trụ M3×10 | 1.620 × 6 | 9.720₫ |
| F-02 Trụ M3×20 | 2.160 × 3 | 6.480₫ |
| F-03 Cọc M3×5 | 400 × 6 | 2.400₫ |
| F-04 Vít pake M3×10 | 420 × 6 | 2.520₫ |
| **Tổng phần đã có giá** | | **354.120₫** |

**Chưa có giá (24 dòng):** E-04, E-05, E-06, P-02, P-03, P-04, W-02…W-07, M-03…M-09,
F-05, F-06, FAB-01…FAB-04, SHIP-01.
**Không cần mua:** E-07 (mô phỏng), M-02 (tái dùng), CONT-01 (chỉ khi hỏng).

> **354.120₫ KHÔNG phải chi phí xây dựng hoàn chỉnh.** Nó thiếu toàn bộ phần cơ khí (cửa xả,
> tay đòn, vỏ, chén, khay), toàn bộ gia công cắt/hàn, vận chuyển và 3 món điện tử phụ.
> E-02 là giá cũ, P-01/W-01 chưa VAT, F-01…F-04 là giá lẻ. Ngân sách 500.000₫ trong baseline
> là **dự toán**, không phải trần cứng (D-09) — **không** kết luận thiếu/đủ trước khi có báo
> giá của 24 dòng còn lại.

## 8. Giả định hình học (đọc cùng §5)

| Mã | Giả định | Trạng thái | Cần gì để chốt |
|---|---|---|---|
| ~~A1~~ | ~~4 lỗ 2,54 mm cách 25,4 mm, trụ M3~~ | **BỊ BÁC BỎ** | Thay bằng M-09 (khay/kẹp). Nếu muốn bắt vít: cần **bản vẽ lỗ của đúng SKU** |
| A2 | Servo nâng trên trụ M3 × 20 mm | Đề xuất | Layout vỏ (độ dày, khe servo) |
| ~~A3~~ | ~~tai servo ren M3~~ | **SỬA: lỗ xuyên, cần đai ốc** | Đọc ký hiệu trên túi servo khi nhận |
| A4 | Nắp vỏ ghép bằng 6 vít M3 | Đề xuất | Layout vỏ |
| A5 | Tay đòn ≤ 60 mm đủ lực | **CHƯA CHỨNG MINH** | Đo mô-men cản của cửa dưới tải hạt + đo sụt áp |
| A6 | Cửa xả ở đáy phễu, rơi vào chén | Đề xuất | Bản vẽ sau khi biết góc servo + hành trình |

## 9. Tuỳ chọn — KHÔNG thuộc BOM bắt buộc

| ID | Linh kiện | SL | Đơn giá | Trạng thái |
|---|---|---|---|---|
| OPT-01 | Load cell 5 kg | 1 | CHƯA CÓ GIÁ | Đề xuất — chỉ sau khi bản cơ sở chạy |
| OPT-02 | Module HX711 | 1 | CHƯA CÓ GIÁ | Đề xuất (Wokwi có part HX711) |
| OPT-03 | Cáp 4 dây + board test load cell | 1 bộ | CHƯA CÓ GIÁ | Đề xuất |
| OPT-04 | Giá đỡ load cell dưới chén | 1 | CHƯA CÓ GIÁ | Đề xuất |

## 10. Việc cần làm (thay cho các mốc ngày đã hết hạn)

Các mốc "trước 20/10", "trước 21/10" trong bản nháp 1 **đã qua và không có nghĩa là phép đo đã
xảy ra**. Danh sách dưới đây là **bước hành động**, làm khi có điều kiện:

| # | Bước | Khi nào | Kết quả ghi vào |
|---|---|---|---|
| 1 | Cân + đo hạt thật (khối lượng riêng xốp) để chốt dung tích thùng | Khi có hạt | M-HOP, §4 M-02 |
| 2 | Đo bo ESP32 thật: đường kính/vị trí lỗ (nếu có) → chọn khay M-09 hoặc bản vẽ | Khi có bo | §5, A1 |
| 3 | Đọc ký hiệu tai servo + horn trên túi khi nhận hàng | Khi nhận servo | §5 F-03/F-05, A3 |
| 4 | Đối chiếu chuẩn jack DC của adapter | Khi nhận adapter | P-02 |
| 5 | Báo giá 24 dòng còn lại (2–3 cửa hàng), ghi ngày + VAT + phí ship | Trước khi mua | §7 |
| 6 | Hỏi giá cắt laser theo bản vẽ (sau khi có layout) | Sau khi có layout | FAB-01 |
| 7 | Thử cửa xả dưới tải hạt thật, ghi gram/lượt + kẹt/rò + điện áp | Khi lắp xong | RISK-01/02 (SOURCE_OF_TRUTH) |

## 11. Nguồn giá (kiểm 19/10/2026, trừ khi ghi khác)

- ESP32 DevKit 30P CH340 Type-C — chotroihn.vn, 95.000₫.
- MG996R "loại tốt" — hshop.vn, 96.000₫ (4,8–7,4 V, 13,5 kg·cm @4,8 V, 42,9 × 19,7 × 40,7 mm).
  *Số mô-men này là của biến thể bán ra, khác số "stall 9,4 kg·cm" của TowerPro chính hãng —
  không trộn hai nguồn, và **không** dùng để chốt đủ lực.*
- HC-SR04 — hshop.vn, 27.000₫ (**giá 24/09/2026**).
- Adapter 5 V 3 A — caka.vn, 50.000₫ (**chưa VAT**).
- Dây jumper 40 sợi — caka.vn, 20.000₫ (**chưa VAT**).
- Mica 3 mm A4 — dientu360.com, 45.000₫.
- Trụ M3×10 — dke.vn, 1.620₫; trụ M3×20 — dke.vn, 2.160₫.
- Cọc nhựa M3×5 — kme.com.vn, 400₫.
- Vít pake KM3 M3 — dientukhaidinh.com, 420₫.

> Giá là **giá niêm yết** tại trang bán hàng ngày 19/10/2026, **chưa gồm VAT/shipping** trừ khi
> ghi rõ, và có thể đã thay đổi. Chưa có giỏ hàng thật ⇒ **chưa có báo giá tổng**.
