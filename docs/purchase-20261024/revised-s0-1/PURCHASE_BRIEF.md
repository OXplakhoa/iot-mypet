# PURCHASE BRIEF — IoT MyPet #27 (Checkpoint A)

**Ngày lập:** 24/10/2026 (Asia/Ho_Chi_Minh)
**Người lập:** session Implement (bên ngoài), giao cho người dùng chuyển tiếp
**Trạng thái:** **BẢN ỨNG VIÊN S0.1 — CHƯA MUA, CHƯA LẮP, CHƯA ĐO.**
Đây là bản sửa tiếp sau delta Review S0 (R1–R7), **chưa được review**. Bản gốc: `../PURCHASE_BRIEF.md`.
Bản S0 đã review: `../revised-s0/PURCHASE_BRIEF.md` (không bị sửa). Xem `README.md` cùng thư mục.
Không có món nào đã đặt hàng, không có giỏ hàng, không có báo giá, không có tổng chi phí hoàn chỉnh.

**Tài liệu đi kèm**

| File | Nội dung |
|---|---|
| `SHOPPING_LIST.csv` | Danh sách dạng bảng, có cột SL lắp / dự phòng / SL cần mua / đóng gói |
| `QUOTE_EVIDENCE.csv` | Từng trang bán hàng đã mở, giá đọc được, tồn kho, thời điểm |
| `TIN_NHAN_GUI_NGUOI_QUEN.md` | Tin nhắn tiếng Việt gửi thẳng cho người quen cơ khí/IoT |
| `MEASUREMENT_AND_HISTORY_PLAN.md` | Cách đo gram thật, hiệu chuẩn, lưu lịch sử |
| `WOKWI_PLAN.md` | Kế hoạch V3 mô phỏng HX711 |

---

## 0. Cách đọc tài liệu này

1. **Giá trong tài liệu là giá niêm yết đọc trên trang người bán**, không phải báo giá, không phải
   giá đã gồm ship. Mỗi dòng có ngày + URL trong `QUOTE_EVIDENCE.csv`.
2. **Dòng "CHƯA CÓ GIÁ" không phải 0 đồng.** Không cộng chúng thành tổng.
3. **Không có tổng ≤ 500.000đ hoàn chỉnh.** Mục §5 chỉ trình bày một *subtotal 6 món linh kiện
   chính* và một *phân bổ ngân sách đề xuất*; cả hai đều không thay báo giá.
4. **Không giả định miễn phí** công hàn, cắt laser, in 3D, vận chuyển, hoặc "nhà có sẵn". Mọi
   dòng đó nằm trong nhóm chưa có giá và phải hỏi người quen.
5. **Bo ESP32 hiện có:** quyết định D-01 ghi người dùng **đã có bo ESP32**. Tài liệu này vẫn liệt
   kê 1 bo như *phương án mua* nhưng đánh dấu rõ: nếu bo hiện có đúng loại 30 chân, USB nạp được,
   đủ chân thì **mua 0**; xác nhận bằng ảnh/đo trước khi chốt, không mặc định.
6. Mọi số đo cơ khí trong tài liệu là **giả thiết thiết kế**, không phải số đo thật.

---

## 1. Yêu cầu đã chốt và phần còn là đề xuất

### 1.1 Đã chốt (không hỏi lại)

| Mã | Nội dung | Nguồn |
|---|---|---|
| D-01 | Giữ **ESP32**, không chuyển ESP8266 | SOURCE_OF_TRUTH D-01 |
| D-02 | Thùng mục tiêu chứa **2–2,5 kg hạt khô** (khối lượng, không phải lít) | D-02 |
| D-03 | Một thùng, một cửa xả, một chén, cấp lượng tổng | D-03 |
| D-04 | Giữ **HC-SR04** làm cảm biến mức thùng | D-04 |
| D-09 | **Không cắt** nguồn/dây/đầu nối để ép 500.000đ | D-09 |
| D-17 | Thêm **load cell + HX711**; số liệu là **gram máy cấp vào chén**, không phải gram mèo ăn | D-17 |
| D-18 | Thống kê theo giờ/ngày + khoảng ngày; **không** sửa lịch/khẩu phần đợt này | D-18 |
| D-19 | Ngân sách khoảng **500.000đ**, ưu tiên chức năng chính; chưa xác nhận công/gia công có tính trong khoản này | D-19 |
| — | ACK `completed` chỉ chứng minh chu kỳ điều khiển, **không** chứng minh gram | SOURCE_OF_TRUTH §4 |

### 1.2 Đề xuất của session này (cần người dùng/người quen xác nhận)

| Mã | Đề xuất | Vì sao |
|---|---|---|
| P-01 | Servo **MG996R 180°** (không phải bản 360°) | Cần giữ vị trí cửa; bản 360° không có phản hồi góc |
| P-02 | Load cell **thanh 5 kg** + **chặn quá tải cơ khí** | Chén + hạt ~0,3–1 kg; mèo bước lên có thể tới 5 kg; 2 kg sẽ bão hoà |
| P-03 | Chọn A/B/C/D cho HX711: board tách rail, level shifter + 5 V, hoặc cụm 3,3 V có tài liệu | Seller ghi kích thích cell 5–10 V; **không** thể tuyên bố cấp cả board 3,3 V là đúng. Xem §6.2 |
| P-04 | Chia áp Echo **1 kΩ / 2 kΩ** cho HC-SR04 | Echo 5 V → ~3,33 V |
| P-05 | Dây nguồn servo **20 AWG** (đề xuất), tín hiệu **24 AWG** | Giảm cỡ so với 14 AWG cho dễ hàn; tiết diện cuối xác nhận bằng đo sụt áp, không phải giả định |
| P-06 | Cửa xả **trượt ngang** có mép quét, miệng xả ≥ 40 mm | Ưu tiên hình học chống kẹt trước khi nghĩ tới servo khoẻ hơn (D-07) |
| P-07 | Nút nhấn 12 mm loại **4 chân** đấu chéo | Hai chân cùng phía thông nhau bên trong |

---

## 2. Sơ đồ khối và chân (đề xuất, khớp firmware hiện hành)

```
 Adapter 5V/3A ──┬── jack DC ── công tắc ── fuse 2A ──┬── ESP32 VIN (5V)
                 │                                   ├── servo V+ (20AWG, 1000µF tại servo)
                 │                                   └── HC-SR04 VCC
                 └── GND chung ────────────────────── tất cả GND

 ESP32 GPIO18 → HC-SR04 TRIG        HC-SR04 ECHO → 1k/2k → GPIO19
 ESP32 GPIO23 → servo PWM
 ESP32 GPIO27 → nút FEED (12 mm)    ESP32 GPIO26 → nút FAULT
 ESP32 GPIO2  → LED + 330Ω
 ESP32 GPIO32 → HX711 DT            ESP32 GPIO33 → HX711 SCK   (HX711 VCC = 3,3 V)
```

Chân 18/19/23/27/26/2 là chân **firmware hiện hành** (`firmware/pet_feeder_esp32/src/main.cpp`,
đã đối chiếu). GPIO32/33 là **đề xuất mới** cho HX711, chưa có trong code.

> **Khác biệt Wokwi ↔ thật:** diagram Wokwi V2 nối `servo V+` vào `ESP:VIN`. Đó là cách mô phỏng.
> Bản thật **không** lấy nguồn servo từ chân bo; servo phải lấy từ nhánh adapter riêng.

---

## 3. Danh sách mua theo nhóm

Ký hiệu: **SL lắp** = số lượng cần trên máy · **DP** = dự phòng · **Mua** = số gói/số món cần đặt.
"Đóng gói" ghi rõ khi cửa hàng bán theo gói và gói đó **không** bằng số lượng lắp.

Cột `scope_status` trong `SHOPPING_LIST.csv` phân biệt ba loại:

| Giá trị | Nghĩa | Ví dụ |
|---|---|---|
| `confirmed_scope` | Chức năng đã được chốt bởi D-xx, **phải có** | ESP32, HC-SR04, HX711, load cell, servo, adapter, thùng 2–2,5 kg, chén, cửa xả |
| `proposed_choice` | Chi tiết/kiểu loại **đề xuất**, cần người quen xác nhận | mica, phễu 45–60°, vít, phụ kiện, dây |
| `alternative_not_additive` | Phương án thay thế hoặc tuỳ chọn, **không cộng dồn** | HX711 18k thay 12k, servo nguồn 2, quả cân (hoặc mượn), vít tự khoan thay vít M3 |

Biến thể cụ thể (MG996R **180°**, load cell **5 kg**, HX711 cấp **3,3 V**) nằm ở cột
`spec_requirement`, không phải ở `scope_status`.

### 3.1 Điện tử chính

| ID | Món | Yêu cầu kỹ thuật (điều kiện chấp nhận) | Lắp | DP | Mua | Giá | Nguồn |
|---|---|---|---|---|---|---|---|
| E-01 | ESP32 DevKit V1 30 chân, CH340, Type-C | Đúng 30 chân, nạp được qua USB-C, có header 2,54 mm; **không** dùng bước chân header để suy ra lỗ gá | 1 | 0 | 1* | 95.000₫ | chotroihn.vn (24/10) |
| E-02 | HC-SR04 | Module 4 chân, 5 V; kiểm tra chân ECHO thực sự 5 V | 1 | 1 | 2 | 27.000₫/cái | hshop.vn (24/10) |
| E-03 | Servo MG996R **180°**, bánh răng kim loại | Phải là **180°**; đo đường kính lỗ tai servo; đọc nhãn biến thể trên túi | 1 | 0 | 1 | 75.000₫ | dientutuyetnga.com (24/10) |
| E-04 | Module HX711 12.000₫ | **Hết hàng 24/10 — chỉ tham chiếu, không đưa vào giỏ** | 0 | 0 | 0 | 12.000₫ (niêm yết) | hshop.vn (24/10) |
| E-04B | Module HX711 18.000₫ (phương án chọn) | Board xanh lá; **kiểm tra rail/DOUT** theo MEASUREMENT §2.2.1 | 1 | 0 | 1 | 18.000₫ | chotroihn.vn (24/10) |
| E-04C | Cụm cell + board công bố 3,3 V (nếu A/B không đạt) | Chỉ mua khi M10 không đạt; báo giá riêng | 0 | 0 | 0 | chưa giá | — |
| E-05 | Load cell thanh 5 kg | Thanh nhôm, 4 dây; seller ghi kích thích 5–10 V, 1,0 ± 0,1 mV/V; **đo ren/lỗ trên đúng chiếc nhận** | 1 | 0 | 1 | 38.000₫ | hshop.vn (24/10) |
| E-06 | Nút nhấn 12 mm + nắp | 4 chân, có nắp màu; mua gói 5 | 2 | 1 | 1 gói 5 | chưa giá | — |
| E-07 | LED 5 mm + trở 330 Ω | 1 LED (GPIO2) + 1 trở; mua gói trở 100 | 1 | 1 | 1 gói | chưa giá | — |
| E-08 | Board lỗ 5×7 cm (perfboard) | 1 tấm hàn mạch nguồn/chia áp; mua 2 | 1 | 1 | 2 | chưa giá | — |
| E-09 | Header 2,54 mm đực–cái | 1×40; cắt theo nhu cầu | 1 bộ | 0 | 1 bộ | chưa giá | — |
| E-10 | Jack DC 5,5×2,1 mm cái + dây | Khớp đúng jack adapter | 1 | 1 | 2 | chưa giá | — |
| E-11 | Công tắc nguồn (rocket) | 250 V/10 A, lắp được vào thành hộp | 1 | 0 | 1 | chưa giá | — |
| E-12 | Tụ 1000 µF/16 V + 100 nF + trở xả 1 kΩ | **Đề xuất mạch đệm nguồn servo** (chưa dựng/chưa đo); không kèm diode | 1 bộ | 0 | 1 bộ | chưa giá | — |
| E-13 | Trở 1 kΩ + 2 kΩ (1 %) cho chia áp Echo | Cùng bộ với E-12 nếu mua gói trở | 1 bộ | 1 bộ | 1 gói | chưa giá | — |
| E-14 | Quả cân chuẩn 200 g (phương án mua) | **Chọn một** với CAL-01; chưa chọn thì mua 0 | 0 | 0 | 0 | chưa giá | — |
| E-15 | Dây nối dài servo 30 cm | Nếu dây servo không tới hộp | 1 | 0 | 1 | chưa giá | — |

> **E-16 đã gộp vào F-04** (vít load cell) — trước đây bị liệt kê hai lần. Không mua hai bộ vít
> cho cùng một load cell.

\* E-01: nếu bo ESP32 hiện có (D-01) đúng loại và nạp được thì **mua 0**, giữ bo cũ làm máy chính
và ghi lại model. Không mặc định bo cũ dùng được.

### 3.2 Nguồn — không cắt (D-09)

| ID | Món | Yêu cầu | Lắp | DP | Mua | Giá | Nguồn |
|---|---|---|---|---|---|---|---|
| P-01 | Adapter 5 V / 3 A, jack 5,5×2,1 mm | Đo điện áp thật khi không tải; sau đó đo lại khi servo kéo | 1 | 0 | 1 | 50.000₫ **chưa VAT** | caka.vn (24/10) |
| P-02 | Cầu chì + đế | **Loại và dòng chốt sau** khi biết dây/tải/inrush servo; không dùng "2 A" như yêu cầu an toàn đã kiểm | 1 | 1 | 1 bộ | chưa giá | — |

> Adapter trang caka ghi "Giao hàng tận nơi miễn phí" — **không** dùng câu đó làm giả định miễn
> phí cho các cửa hàng khác. Chưa kiểm tra phí ship thật.

### 3.3 Dây, đầu nối, giảm căng

| ID | Món | Quy cách | Lắp | Mua | Giá |
|---|---|---|---|---|---|
| W-01A | Dây jumper đực–cái 20 cm, gói 40 sợi | Nối từ bo ESP32 ra perfboard | 1 gói | **22.000₫** chưa VAT (caka.vn, 24/10) |
| W-01B | Dây jumper đực–đực 20 cm, gói 40 sợi | Nối giữa các điểm trên perfboard | 1 gói | **25.000₫** chưa VAT (caka.vn, 24/10) |
| W-02 | Dây silicone 20 AWG | Nhánh nguồn servo, ~0,5 m | 0,5 m | 1 m | chưa giá |
| W-03 | Dây silicone 24 AWG | Tín hiệu/cảm biến, ~2 m | 2 m | 3 m | chưa giá |
| W-04 | Ống co nhiệt nhiều cỡ | Mối nối, đầu jack | — | 1 hộp | chưa giá |
| W-05 | Gland cáp PG7 | 2 lỗ: nguồn vào, dây load cell ra | 2 | 2 | chưa giá |
| W-06 | Dây rút + đế dán | Cố định dây trong hộp | — | 1 gói | chưa giá |

### 3.4 Cơ khí — thùng, cửa xả, bàn cân, vỏ

| ID | Món | Yêu cầu / ghi chú | Lắp | Mua | Giá |
|---|---|---|---|---|---|
| M-01 | Mica 3 mm khổ A4 | Mua **2 tấm**; số tấm cuối theo layout | 1–2 | 2 | 45.000₫/tấm (BOM 22/10; đặt theo báo giá mới) |
| M-02 | Thùng chứa hạt 2–2,5 kg | **Chỉ dùng lại nếu người dùng xác nhận sở hữu và miệng/nắp đạt**; chưa xác nhận → chưa có giá | 1 | 0 | 0 | chưa giá (không tính 0₫) |
| M-03 | Chén ăn tháo rời | Đường kính theo M6; đáy phẳng, vành không cong | 1 | 1 | chưa giá |
| M-04 | Phễu chuyển tiếp 45–60° | In 3D hoặc mica; miệng xả ≥ 40 mm | 1 | 1 | chưa giá |
| M-05 | Cửa trượt + 2 ray dẫn | Mica 3 mm + ray nhôm/nhựa; mép quét | 1 bộ | 1 bộ | chưa giá |
| M-06 | Giá đỡ servo | Mica hoặc in 3D; tay đòn ≤ 40 mm (theo M4) | 1 | 1 | chưa giá |
| M-07 | Bàn cân: đế + mặt bàn tháo rời | Mica; 3 chốt định vị chén | 1 bộ | 1 bộ | chưa giá |
| M-08 | Vít chặn quá tải M4×20 + đai ốc hãm | 2 vít; khe 0,3–0,5 mm là **tạm**, chốt sau M5/M8 | 2 | 2 | 1 gói 10 | chưa giá |
| M-09 | Vỏ hộp điện tử | Mica 3 mm, có nắp tháo | 1 bộ | 1 bộ | chưa giá |
| M-10 | Bản lề + chốt nắp thùng, gioăng xốp | Giữ hạt khô, hạn chế vón | 1 bộ | 1 bộ | chưa giá |
| M-11 | Chân cao su chống trượt | 4 chân | 4 | 4 | chưa giá |
| M-12 | Ống lót/đệm cao su cho vít mica | Chống nứt mica khi siết | — | 1 gói | chưa giá |

### 3.5 Ốc vít — **gói tạm, chưa phải số lượng cuối**

Số lượng dưới đây là **số tạm** để mua được một gói; số lắp thật chỉ chốt sau khi có bản vẽ và đo
tai servo/lỗ load cell. Không cộng các dòng thay thế với nhau.

| ID | Món | Lắp (tạm) | DP | Mua (gói) | Ghi chú |
|---|---|---|---|---|---|
| F-01 | Vít M3×8 + đai ốc + long đen | 12 | 6 | gói 50 | Panel mica, giá servo |
| F-02 | Vít M3×12 + đai ốc | 8 | 4 | gói 50 | Chỗ cần xuyên dày hơn |
| F-03 | Trụ nhựa M3×10 đực–cái | 4 | 2 | gói 10 | Đỡ perfboard; **không** dùng cho bo ESP32. 1.620₫/chiếc; gói 10 ≈ 16.200₫ (22/10) |
| F-04 | Vít load cell (M4 **hoặc** M5) + đai ốc | 4 | 4 | gói 20 | **Gộp E-16**; ren/chiều dài đo trên đúng chiếc load cell |
| F-05 | Vít tự khoan M3×10 | 8 | 4 | gói 50 | **Phương án thay** F-01/F-02 cho mica, không cộng cả hai |
| F-06 | Keo khóa ren (loctite nhẹ) | — | — | 1 lọ | Chống lỏng vít chặn/chân đế |

> BOM cũ ghi "tai servo MG996R có 4 lỗ ren M3" — **sai**. Tai servo là lỗ xuyên (có thể có ê-cu
> đồng), cần vít + đai ốc hoặc vít tự khoan. Vít giữ **cánh tay đòn (horn)** đi kèm servo **không
> phải** vít bắt servo xuống giá.

### 3.6 Vật tư tiêu hao, gia công, vận chuyển — **chưa có giá, không mặc định 0đ**

| ID | Hạng mục | SL | Ghi chú |
|---|---|---|---|
| FAB-01 | Cắt laser mica theo bản vẽ | 1 bộ | Chỉ báo giá được khi có file; hỏi theo m² và số đường cắt |
| FAB-02 | In 3D phễu/giá servo (nếu dùng) | 1 bộ | Hỏi giá theo gram nhựa + thời gian máy |
| FAB-03 | Công hàn, đấu dây, bấm đầu cos | 1 | **Hỏi rõ có tính công hay không** — không giả định miễn phí |
| FAB-04 | Que hàn, nhựa hàn, flux, keo nóng, silicone, keo mica, giấy nhám, cồn | 1 bộ | Mua gói nhỏ |
| SHIP-01 | Vận chuyển | 2–4 đơn | Mỗi cửa hàng một phí; hỏi trước khi chốt |
| CAL-01 | Chuẩn hiệu chuẩn | 1 | **Chọn một** với E-14: mượn cân đã kiểm **hoặc** mua quả cân; chưa chọn → mua 0 |

---

## 4. Giá đã kiểm ngày 24/10/2026 (chỉ những dòng này)

Phương pháp: mở trực tiếp trang sản phẩm bằng HTTP, đọc khối "Giá bán / Tình trạng". Không đăng
nhập, không thêm giỏ hàng, không thanh toán. Chi tiết từng URL ở `QUOTE_EVIDENCE.csv`.

| Món | Giá niêm yết | Tồn kho đọc được | Thuế / ghi chú |
|---|---:|---|---|
| ESP32 CH340 Type-C 30P (chotroihn.vn) | **95.000₫** (giá cũ gạch 105.000₫) | Còn hàng | Trang không ghi thuế; mã PVN126 |
| HC-SR04 (hshop.vn) | **27.000₫** | Còn hàng | Trang ghi: "SKU có chữ cuối V là hàng CTY giá đã bao gồm thuế" — HS0247V; hoá đơn chưa xác nhận |
| Load cell 5 kg (hshop.vn) | **38.000₫** | Còn hàng | Cùng câu ghi chú V; HS0211V; hoá đơn chưa xác nhận |
| HX711 (hshop.vn) | **12.000₫** | **HẾT HÀNG** | **Chỉ tham chiếu — không đưa vào giỏ**; SKU HS0650 không có hậu tố V |
| HX711 (chotroihn.vn) | **18.000₫** | Còn hàng | Phương án chọn cho giỏ; "còn hàng" chỉ là trạng thái trang, chưa đặt được |
| MG996R 180° (dientutuyetnga.com) | **75.000₫** | Trang **không ghi** tồn kho | Control dẫn 70k là MG995R liên quan, không phải chiếc này; biến thể/horn chưa xác nhận |
| MG996R (thegioichip.com.vn) | 100.000₫ | **HẾT HÀNG** | Không dùng làm nguồn chính |
| Adapter 5V 3A (caka.vn) | **50.000₫** | Còn hàng | Trang ghi **"Chưa bao gồm VAT"**; **không** ghi suất thuế |
| Jumper M-F 40 sợi (caka.vn) | **22.000₫** | Còn hàng | "Chưa bao gồm VAT" |
| Jumper M-M 40 sợi (caka.vn) | **25.000₫** | Còn hàng | "Chưa bao gồm VAT" |

> **Không áp một suất VAT chung.** Caka chỉ nói "chưa VAT"; hshop chỉ nói câu V-SKU ở trên.
> Không cộng 10% (hay 8%) vào bất kỳ tổng nào. Khi có báo giá/hoá đơn, ghi đúng số trên chứng từ.
> Việc "giá đã gồm thuế" của HS0247V/HS0211V là **câu của seller trên trang**, không phải xác nhận
> hoá đơn; không chuyển câu này sang SKU khác.

### 4.1 Giỏ tối thiểu đã biết giá — **không phải tổng dự án**

Giỏ dùng **HX711 18k đang còn hàng** (E-04B). **Không** dùng HX711 12k đã hết hàng để tính.

| Cách tính | Thành tiền |
|---|---:|
| **A. 6 món chính**: ESP32 95k + HC-SR04 27k + HX711 18k + load cell 38k + servo 75k + adapter 50k | **303.000₫** |
| B. A + HC-SR04 dự phòng 27k + jumper M-F 22k + M-M 25k + 2 tấm mica 90k | **467.000₫** |
| C. B + gói trụ M3×10 (10 chiếc, 16.200₫) | **483.200₫** |

Giỏ A **không** gồm: dây, jack, công tắc, cầu chì, tụ/trở, nút, LED, perfboard, header, mica, chén,
phễu, cửa, bàn cân, vít, gia công, chuẩn hiệu chuẩn, ship. Giỏ B **không** gồm phần lớn các món đó;
giỏ C chỉ thêm đúng một gói trụ M3. Cả ba đều **chưa có VAT** và **chưa có ship**.

**Không có tổng hoàn chỉnh ≤ 500.000₫.** C = 483.200₫ chỉ là cộng các dòng **đã biết giá**. Các dòng
chưa giá (cắt laser, vít, chén, phễu, cửa, bàn cân, công, ship) sẽ đẩy tổng lên; chỉ lập tổng sau
khi có báo giá. 500k là **mục tiêu**, không phải trần cứng (D-09/D-19).

### 4.2 Phần chưa có giá — không được cộng thành tổng

| Nhóm | Dòng | Trạng thái |
|---|---|---|
| Mica + cắt | M-01 2 tấm (90.000₫, giá 22/10) + FAB-01 cắt laser | Mica có giá cũ; **cắt chưa có giá** |
| Vít/keo | F-01…F-06 | chưa giá |
| Dây/đầu nối | W-02…W-06 | chưa giá |
| Điện phụ | E-06, E-08…E-13, E-15 | chưa giá |
| Cơ khí | M-03…M-12 | chưa giá |
| Công | FAB-02, FAB-03 | chưa giá **và chưa xác nhận có tính công** |
| Ship | SHIP-01 | chưa kiểm |
| Chuẩn | E-14/CAL-01 | chọn một; chưa giá |

Không dòng nào trong bảng này được coi là 0₫. Không lập "phong bì 488k" hay bất kỳ con số nào trình
bày như tổng hoàn chỉnh.

### 4.3 Câu hỏi bắt buộc trước khi chốt mua

1. Bo ESP32 hiện có đúng 30 chân và nạp được không? (nếu có → bỏ E-01, tiết kiệm 95k)
2. Người quen có sẵn: mica, vít, dây, tụ/trở, jack, gland, công tắc, máy in 3D, máy cắt laser?
3. Công hàn/gia công tính bao nhiêu? (FAB-01/02/03)
4. Có cân điện tử đã kiểm để mượn làm chuẩn không? (chọn E-14 **hoặc** CAL-01)
5. Mua gom một đơn hay nhiều cửa hàng? (ảnh hưởng ship)
6. Loại hạt thật: kích thước viên lớn nhất và khối lượng riêng xốp (xem §7).
7. **HX711/load cell:** board HX711 có tách rail AVDD/DVDD hay chỉ một VCC? Có level shifter
   3,3/5 V? (quyết định A/B/C/D — xem MEASUREMENT §2.2.1)
8. Servo: gửi ảnh nhãn 180° + horn + tồn kho thực.

---

## 5. Audit BOM cũ — cái gì sai, cái gì phải sửa

Đã đọc `docs/BOM_CHI_TIET.md` (SHA-256 `729df33b…`, 22/10) và bản nháp. Không copy nguyên bảng.

| Mã | BOM cũ | Vấn đề | Cách xử lý trong tài liệu này |
|---|---|---|---|
| A1 | "4 lỗ mounting 2,54 mm cách 25,4 mm, trụ M3" | **Sai hai lần**: 2,54 mm là bước chân header, không phải lỗ gá; M3 không lọt lỗ 2,54 mm. Biến thể 30P khác nhau về lỗ | Không dùng trụ M3 cho bo; dùng khay/kẹp hoặc đo lỗ thật. Đã ghi ở F-03/M-09 |
| A3 | "Tai servo có 4 lỗ ren M3" | Tai servo là lỗ xuyên; cần đai ốc/vít tự khoan. Vít horn không phải vít bắt servo | F-01/F-04/F-05 tách vai trò; ghi rõ vít horn đi kèm |
| A5 | "Tay đòn ≤ 60 mm là đủ lực" | Mô-men stall của nhà sản xuất không chứng minh mở được cửa dưới tải hạt | Bỏ; thay bằng thử cơ khí + đo dòng/áp (§7, §8) |
| W-03 | Dây 14 AWG cho servo | Quá cỡ, khó hàn vào chân servo 3 chân | Đổi 20 AWG (P-05) |
| P-04 | Chia áp Echo 1 kΩ + 2 kΩ | Đúng hướng nhưng phải **đo** Echo thật | Giữ, thêm bước đo §6.2 |
| §9 | HX711/load cell là "tuỳ chọn" | D-17 đã chốt là **bắt buộc** cho số liệu gram | Chuyển vào nhóm chính E-04/E-05 |
| §7 | "Tổng 354.120₫" | Tổng một phần của 10/38 dòng, không phải chi phí | Không tái sử dụng; thay bằng subtotal 6 món có ngày |
| Dung tích | "2–2,5 kg" kèm bảng lít | Khối lượng ≠ thể tích | Tính thể tích từ khối lượng riêng xốp đo được (§7.1) |
| Vít | F-01…F-06 trộn lẫn | F-04/F-05/F-06 là **phương án thay thế**, không cộng dồn | Ghi rõ "chọn một"; số lượng là gói tạm |

---

## 6. Điện: ba điểm dễ làm hỏng bo

### 6.1 Nguồn servo

- Servo MG996R có dòng stall lớn (TowerPro công bố 1,4 A cho bản chính hãng; bản clone khác). Adapter
  5 V 3 A **chưa được chứng minh đủ**; phải đo, không suy từ nhãn.
- Nhánh servo: **đề xuất** dây 20 AWG, cặp xoắn, tụ 1000 µF đặt sát servo, GND chung với ESP32.
  20 AWG là lựa chọn theo tính toán sụt áp sơ bộ, **chưa đo**; 14 AWG trong BOM cũ là quá cỡ và khó
  hàn vào chân servo, nhưng không phải "sai an toàn".
- Tụ/trở xả là **đề xuất mạch đệm**, chưa dựng, chưa đo. Không trình bày như giải pháp chống
  brownout đã kiểm chứng.
- **Không** đặt diode flyback ngang nguồn servo: servo không phải tải cảm đơn giản; mẫu diode của
  motor DC không được chuyển sang servo mà chưa có thiết kế/đo.
- Cầu chì: **loại và dòng chốt sau** khi biết dây, tải và inrush; không dùng "2 A" như yêu cầu an
  toàn phổ quát.
- **Không** cấp servo qua chân 5V/VIN của bo trong bản thật.
- Phép đo bắt buộc sau lắp: điện áp 5 V tại servo lúc mở cửa có tải; điện áp 3,3 V của ESP32 cùng
  lúc; quan sát reset/brownout. Ghi số vào biên bản.

### 6.2 HX711, kích thích load cell và mức logic (chọn A/B/C/D bằng M10)

- Datasheet HX711: *"Digital power supply (DVDD) should be the same power supply as the MCU power
  supply."* (DVDD 2,6–5,5 V).
- ESP32: mức tối đa tuyệt đối trên chân IO là **3,6 V** (Espressif, Absolute Maximum Ratings). Đưa
  DOUT 5 V vào GPIO là **sai thiết kế**.
- **Nhưng** seller load cell 5 kg (hshop, Control kiểm 24/10) ghi **kích thích 5–10 V**, độ nhạy
  1,0 ± 0,1 mV/V. Vì vậy **không** được tuyên bố "cấp cả board HX711 bằng 3,3 V là đúng": 3,3 V nằm
  ngoài khoảng kích thích của cell.
- Bốn phương án A/B/C/D (board tách rail / level shifter + 5 V / 3,3 V toàn board / cụm 3,3 V có
  tài liệu) nằm ở `MEASUREMENT_AND_HISTORY_PLAN.md` §2.2.1. Thứ tự: nhận board → đo M10 → chọn A/B
  → nếu không đạt, lấy báo giá E-04C.
- Đo DOUT mức cao và SCK trước khi nối GPIO; đo nhiễu M11 sau hiệu chuẩn. Không kết luận "chắc chắn
  chạy" từ datasheet.
- Trung bình nhiều mẫu không sửa được tare sai/phi tuyến; đó là giới hạn của phép đo, không phải
  mẹo cấu hình.

### 6.3 Echo 5 V của HC-SR04

- Chia áp 1 kΩ (nối tiếp) + 2 kΩ (xuống GND): 5 V × 2/3 = 3,33 V.
- Đo lại bằng đồng hồ tại chân GPIO19 trước khi cắm vào ESP32. Nếu > 3,4 V, dừng lại.
- TRIG chỉ cần 3,3 V là đủ với HC-SR04 cấp 5 V (ngưỡng vào thường ~2 V), nhưng vẫn kiểm tra.

---

## 7. Cơ khí: hình học trước, mô-men sau

### 7.1 Thùng 2–2,5 kg là **khối lượng**

Không có "2,5 lít = 2,5 kg". Công thức:

```
Thể tích cần (L) = khối lượng hạt (kg) / khối lượng riêng xốp (kg/L)
```

Khoảng 0,35–0,45 kg/L là **tham khảo không nguồn**, chỉ để hình dung; **không** dùng để chốt kích
thước thùng. Phải đo bằng hạt thật: đổ đầy hộp đã biết thể tích, cân, lặp 3 lần (M1). Kết quả đo
quyết định kích thước thùng, không phải ngược lại.

### 7.2 Chống kẹt bằng hình học (không hứa mô-men)

| Nguyên tắc | Con số đề xuất | Vì sao |
|---|---|---|
| Thành phễu | 45–60° so với mặt ngang | Hạt khô trượt; góc thoải hơn dễ tạo vòm |
| Miệng xả | ≥ 3× chiều dài viên hạt lớn nhất (≥ 40 mm nếu hạt 12 mm) | Vòm hạt hình thành **trên** cửa, không phải tại cửa |
| Cổ đứng dưới phễu | ≤ 20 mm | Cổ dài = nơi nghẽn |
| Cửa | Trượt ngang, mép vát, hành trình = miệng xả + 10 mm | Mép quét cắt khối hạt thay vì kẹp |
| Góc trong | Bo tròn, không góc 90° | Tránh treo hạt |
| Nắp | Gioăng + chốt | Ẩm làm hạt vón → kẹt |
| Khuấy | Chỉ thêm **sau khi** thử và thấy vòm hạt; dùng chung servo qua cơ cấu, không thêm motor | Tránh phức tạp hoá trước khi có bằng chứng |

Dữ liệu công khai (Jenike & Johanson; Trixie; Catit) cho thấy vòm hạt hình thành phía trên cửa và
được xử lý bằng hình học/vách quét, không chỉ bằng motor khoẻ. Vì vậy tài liệu này **không** hứa
"servo khoẻ hơn sẽ hết kẹt" (D-07 vẫn là giả thuyết cần thử).

### 7.3 Bàn cân và chặn quá tải

```
        chén (tháo rời)
   ┌──────────────────────┐
   │  mặt bàn mica 3 mm   │  ← 3 chốt định vị chén
   └───────┬──────────────┘
           │ (1 vít cố định, tháo được)        2 vít chặn
   ┌───────┴──────────────┐   ← khe tạm 0,3–0,5 mm ┌──┐
   │ load cell thanh 5 kg │                         │  │
   └───────┬──────────────┘                         └──┘
   ┌───────┴──────────────┐
   │  đế gỗ/mica cứng     │
   └──────────────────────┘
```

- Đầu **cố định** của load cell bắt xuống đế; đầu **tự do** bắt lên mặt bàn. Không bắt ngược.
- Khe 0,3–0,5 mm là **giá trị tạm**. Giá trị cuối phải suy từ độ võng định mức của đúng cell +
  hình học lắp, chốt tại M5/M8 trước khi gia công.
- Một load cell **không** phân biệt được "mặt bàn tì vít chặn" với "tải nặng ổn định". Firmware chỉ
  được ghi `overload_suspected` + NULL, không khẳng định đã chạm chặn.
- Mặt bàn **không** được chạm thành hộp/chén; kiểm bằng tờ giấy 0,1 mm.
- Chén tháo rời: nhấc lên khỏi 3 chốt, không tháo load cell.
- Dây load cell có vòng dịch chuyển (service loop) để lực kéo dây không truyền vào cell.

---

## 8. Số đo phải xác nhận **trước** khi mua/gia công

Đây là danh sách chốt với người quen. Không có các số này thì số lượng vít, kích thước mica và
đường kính miệng xả vẫn là phỏng đoán.

| # | Đo gì | Dụng cụ | Dùng để chốt |
|---|---|---|---|
| M1 | Hạt: chiều dài/rộng/dày viên lớn nhất (3 mẫu), khối lượng riêng xốp (kg/L) | Thước kẹp, hộp đong, cân | Miệng xả, thể tích thùng |
| M2 | Thùng: kích thước trong, đường kính/khung miệng, độ dày thành, có nắp kín không | Thước kẹp | M-02, vít, gioăng |
| M3 | ESP32: dài × rộng, vị trí/đường kính lỗ (nếu có), hướng USB-C | Thước kẹp + ảnh | Khay giữ bo, vị trí khoét |
| M4 | Servo: nhãn biến thể (180°/360°), khoảng cách 4 lỗ tai, đường kính lỗ, chiều cao | Thước kẹp + ảnh | F-01/F-04, giá servo, tay đòn |
| M5 | Load cell: ren M4 hay M5, chiều sâu ren, khoảng cách 2 lỗ mỗi đầu, chiều dài cáp, kích thước thanh | Thước kẹp + thử vít | F-04, bản vẽ đế, khe chặn |
| M6 | Chén: đường kính ngoài, chiều cao, khối lượng rỗng, đáy phẳng | Cân + thước | M-03, `emptyBowlMassG` (mốc riêng, không phải zero nội bộ) |
| M7 | Cửa xả: miệng thực tế sau khi cắt, hành trình cửa cần thiết | Thước | M-05, tay đòn servo |
| M8 | Hộp điện tử: không gian cho ESP32 + perfboard + jack + gland | Thước | M-09 |
| M9 | Điện áp: 5 V không tải, 5 V khi servo kéo, 3,3 V ESP32 cùng lúc | Đồng hồ VOM | Nghiệm thu nguồn (sau lắp) |
| M10 | DOUT HX711 ở mức cao khi board được cấp theo phương án A hoặc B; SCK 3,3 V có được nhận không | Đồng hồ VOM | Chọn A/B (trước khi nối GPIO) |
| M11 | Nhiễu cân: đặt 50 g **trong chén**, đọc 20 mẫu; báo cả gross và giá trị đã trừ chén | Firmware/serial | Chốt `no_food_floor`; xác nhận độ phân giải; zero nội bộ = bàn trống |
| M12 | Nhiệt độ/độ ẩm nơi đặt máy | — | Chọn vị trí, tránh ẩm |

**Điều kiện chấp nhận với người quen (ghi vào tin nhắn):**

1. Tất cả linh kiện đúng biến thể đã ghi (servo 180°, ESP32 30 chân, load cell 5 kg).
2. Servo quay đủ hành trình mở/đóng cửa **khi có tải hạt thật**, không kẹt, không nghiến hạt.
3. Sau 20 lần đóng/mở, cửa vẫn kín, không rò hạt quá 1–2 viên/lần.
4. Cân đọc lại được 50 g và 200 g trong ±2 g sau hiệu chuẩn (đo trong chén). Chén rỗng: zero nội bộ là **bàn trống**; giá trị **hiển thị sau khi trừ `emptyBowlMassG`** mới là 0 ± 1 g.
5. Không có dây trần, mối nối hở; có cầu chì **đúng loại/dòng đã chốt**; có giảm căng dây.
6. Bàn cân nhấc ra được để rửa; load cell không bị uốn khi tháo chén.

---

## 9. Rủi ro đã biết (không giấu)

| Rủi ro | Ảnh hưởng | Cách giảm |
|---|---|---|
| HX711 12k hết hàng | Không dùng được trong giỏ thật | Dùng E-04B 18k; 12k chỉ tham chiếu |
| Servo không rõ biến thể/tồn kho | Mua sai 360° → không giữ được cửa | Yêu cầu ảnh nhãn + tồn kho trước khi giao |
| Load cell ren khác dự đoán | Thiếu vít, phải mua lại | Đo M5 trước |
| Mica 1 tấm không đủ | Thiếu vật liệu giữa chừng | Mua 2 tấm hoặc chốt layout trước |
| Kích thích cell 5–10 V vs logic 3,3 V | Hỏng GPIO hoặc sai spec cell | Đo M10; chọn A/B/C/D; không tuyên bố 3,3 V toàn board |
| Cân nhiễu/sai tuyến | Gram không đáng tin | Đo M11; NULL thay vì 0; không hứa ±2 g |
| Mèo/người chạm chén | Delta sai, không phát hiện được mọi tiếp xúc | Chế độ M1/M2/M3; M3 không công bố gram (MEASUREMENT §3) |
| Công/gia công/ship không miễn phí | Không thể khẳng định ≤500k | Không lập tổng; hỏi giá trước |
| Hạt vón do ẩm | Kẹt, gram sai | Nắp gioăng, thùng khô, thử hạt thật |

---

## 10. Nguồn và thời điểm

Chi tiết từng URL, giá đọc được và tồn kho: **`QUOTE_EVIDENCE.csv`** (cùng thư mục).
Tất cả giá trong §4 được đọc ngày **24/10/2026** (giờ máy: UTC+7). Giá BOM 22/10 (mica, trụ M3)
được giữ nguyên nhãn ngày riêng, **không** trộn với giá đã kiểm hôm nay.

Nguồn kỹ thuật:

- Wokwi HX711 part reference — https://docs.wokwi.com/parts/wokwi-hx711 (control `load`, đơn vị kg;
  `type` = 5kg/50kg/gauge; VCC/DT/SCK/GND; raw 0–2100 với 5 kg).
- HX711 datasheet (SparkFun) — DVDD 2,6–5,5 V; "DVDD should be the same power supply as the MCU".
- Espressif ESP32 datasheet — Absolute Maximum Ratings, VDD33 max 3,6 V.
- TowerPro MG996R — https://towerpro.com.tw/product/mg996R/ (stall 9,4 kg·cm @4,8 V, 1,4 A — **của
  hãng**, không phải của chiếc servo sẽ mua).
- Jenike & Johanson — vòm hạt hình thành phía trên cửa phễu.

**Thông tin seller do Control kiểm (không phải giá):**

- https://hshop.vn/cam-bien-loadcell-5kg — 80 × 12,7 × 12,7 mm, kích thích **5–10 V**, độ nhạy
  1,0 ± 0,1 mV/V; không có bản vẽ ren/độ võng theo model trong nội dung được kiểm.
- Hshop: câu "SKU có chữ cuối V là hàng CTY giá đã bao gồm thuế" xuất hiện trên trang sản phẩm;
  chỉ áp dụng cho đúng SKU có hậu tố V, không chuyển sang SKU khác.
- Caka: "Chưa bao gồm VAT" — không ghi suất thuế.

Các quan sát này được dùng ở §4 và §6.2; chúng **không** thay báo giá/hoá đơn.
