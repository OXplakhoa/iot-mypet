# BOM + HÀN

## 0. Chia giai đoạn — mua gì trước

**Giai đoạn 1 (mua ngay): core chạy được trên bàn.** ESP32, HC-SR04, servo, adapter 5 V,
jumper, điện trở chia áp, tụ, nút/LED. Không cần mica, không cần vít, không cần jack/công tắc.
Ở giai đoạn này **không phải hàn**: cắm breadboard là chạy được, chỉ hàn khi đóng gói.

**Giai đoạn 2 (sau khi core chạy): đo gram.** HX711 + load cell + bàn cân cơ khí.

**Giai đoạn 3 (sau khi đo thùng/chén thật): vỏ và cơ khí.** Mica, cắt laser, vít/trụ, jack DC,
công tắc, cầu chì, gland, ống co. Lúc đó mới có kích thước để cắt, mua sớm là mua theo số đoán.

**Giai đoạn 4: hàn harness cuối và lắp hộp.**

## 1. Mua theo cửa hàng

### hshop.vn
| Món | SL | Giá | Ghi chú |
|---|---:|---:|---|
| HC-SR04 (cảm biến siêu âm 4 chân, 5V) | 2 (1 dự phòng) | 27.000₫/cái | Đo ECHO thật khi nhận |
| Load cell thanh 5 kg, 4 dây | 1 | 38.000₫ | Đo ren/lỗ trên đúng chiếc nhận được |

### chotroihn.vn
| Món | SL | Giá | Ghi chú |
|---|---:|---:|---|
| ESP32 DevKit V1 30 chân CH340 Type-C | 1 | 95.000₫ | **Bỏ nếu đã có bo đúng loại nạp được** |
| Module HX711 (ADC 24-bit) | 1 | 18.000₫ | hshop hết hàng 24/10; kiểm DOUT khi cấp 3,3 V |

### dientutuyetnga.com
| Món | SL | Giá | Ghi chú |
|---|---:|---:|---|
| Servo MG996R **180°**, bánh răng kim loại | 1 | 75.000₫ | **Không mua loại 360°**; kiểm horn + vít kèm theo |

### caka.vn
| Món | SL | Giá | Ghi chú |
|---|---:|---:|---|
| Adapter 5 V / 3 A, jack DC 5,5 × 2,1 mm | 1 | 50.000₫ (chưa VAT) | Đối chiếu ký hiệu cực tính trên adapter |
| Dây jumper đực–cái 20 cm, 40 sợi | 1 bộ | 22.000₫ (chưa VAT) | Loại dùng nhiều nhất |
| Dây jumper đực–đực 20 cm, 40 sợi | 1 bộ | 25.000₫ (chưa VAT) | Chỉ mua nếu cần nối trên perfboard |

### dientu360.com
| Món | SL | Giá | Ghi chú |
|---|---:|---:|---|
| Mica acrylic 3 mm khổ A4 | 2 tấm | 45.000₫/tấm | **Mua ở giai đoạn 3**, sau khi đo thùng/chén và chốt bản vẽ cắt |

### dke.vn
| Món | SL | Giá | Ghi chú |
|---|---:|---:|---|
| Trụ nhựa M3 × 10 mm đực–cái | gói 10 | 16.200₫ | **Không dùng cho bo ESP32** (lỗ gá chưa xác định) |

### Cửa hàng linh kiện bất kỳ (món rẻ, chưa có giá)
- Nút nhấn tactile 12 mm 4 chân + nắp: gói 5 cái (cần 2).
- LED 5 mm + điện trở 330 Ω: mỗi thứ một gói nhỏ.
- Điện trở 1 kΩ và 2 kΩ (loại 1%) — **bắt buộc** để chia áp ECHO.
- Tụ 1000 µF/16 V và 100 nF (1 bộ) — đặt sát nguồn servo.
- Perfboard 5 × 7 cm: 2 tấm.
- Header đực–cái 2,54 mm 1×40: 1 bộ.
- Jack DC 5,5 × 2,1 mm cái + dây: 2 bộ (1 dự phòng).
- Công tắc nguồn bật/tắt: 1.
- Ống co nhiệt nhiều cỡ + băng keo cách điện: 1 bộ.
- Dây silicone 20 AWG (~1 m, nhánh nguồn servo) và 24 AWG (~3 m, tín hiệu).

## 2. Checklist tại quầy

1. **ESP32:** 30 chân, CH340, cổng USB-C, cắm máy tính phải hiện cổng nạp.
2. **Servo:** đúng 180°, có 3 dây (nâu/đỏ/cam), kèm horn nhựa + vít.
3. **HC-SR04:** 4 chân (VCC/Trig/Echo/GND), mặt cảm biến không xước.
4. **HX711:** board xanh/đỏ 24-bit; hỏi người bán "chạy 3,3 V được không", nếu không chắc thì mua loại ghi rõ 3,3 V.
5. **Load cell:** thanh 5 kg, 4 dây, đo chiều dài và ren bằng thước kẹp trước khi trả tiền.
6. **Adapter:** đầu ra 5 V 3 A, jack 5,5 × 2,1; xem ký hiệu tâm dương hay âm.
7. **Mica:** đúng 3 mm, còn nilon bảo vệ.

## 3. Chưa mua vội

- Servo 360° (sai loại), ESP32 nếu đã có bo đúng.
- Phễu, cửa trượt, giá servo, bàn cân, chưa có giá.
- Quả cân chuẩn 200 g: chỉ mua nếu không mượn được cân điện tử đã kiểm.

## 4. Ước tính tiền

**Chỉ mua cho giai đoạn core (không mica, không phụ kiện vỏ):** ESP32 95k + HC-SR04 ×2 54k +
servo 75k + adapter 50k + jumper 22k + linh tinh (trở, tụ, nút, LED, perfboard) ~50k =
**khoảng 346.000₫**. Nếu đã có bo ESP32 đúng loại thì còn **~251.000₫**.

| Nhóm | Tính | Thành tiền |
|---|---|---:|
| Điện tử bắt buộc (ESP32, HC-SR04 ×2, servo, adapter) | 95 + 54 + 75 + 50 | ~274.000₫ |
| HX711 + load cell (đo gram) | 18 + 38 | ~56.000₫ |
| Mica + trụ + dây jumper | 90 + 16 + 47 | ~153.000₫ |
| Linh tinh (nút, LED, trở, tụ, perfboard, jack, công tắc, ống co) | ước lượng | ~60.000₫ |
| Ship vài đơn | ước lượng | ~35.000₫ |
| **Tổng** |  | **~578.000₫** |

Con số này vượt 500k một chút. Muốn giữ ngân sách thì bỏ 1 tấm mica dư, bỏ bộ jumper M-M, và bỏ ESP32 nếu đã có — sẽ về khoảng 430–450k. Phần cắt laser/in 3D vẫn chưa nằm trong bảng này.

## 5. Phần việc cho bạn cơ khí

1. **Thùng hạt:** đo bằng hạt thật để chốt dung tích 2–2,5 kg; miệng xả ≥ 40 mm; nắp kín để chống ẩm.
2. **Cửa xả trượt + 2 ray:** hành trình = miệng xả + 10 mm, mép quét để không kẹt hạt.
3. **Giá servo + tay đòn ≤ 40 mm:** đo tai servo trên chiếc mua được rồi mới khoan.
4. **Bàn cân (nếu làm load cell):** đế + mặt bàn tháo rời, 3 chốt định vị, 2 vít chặn quá tải cách mặt bàn 0,3–0,5 mm.
5. **Chén ăn:** đo đường kính/chiều cao, khe rơi từ cửa xả.
6. **Vỏ điện tử:** bao bo + nguồn, có lỗ thoát nhiệt và gland PG7 cho dây nguồn.
7. Hỏi trước: có máy cắt laser / in 3D không, giá công bao nhiêu, có nhận hàn phụ không.

## 6. Sơ đồ đấu dây (theo firmware hiện tại)

| Chức năng | Chân ESP32 | Ghi chú |
|---|---|---|
| HC-SR04 TRIG | GPIO 18 | Nối trực tiếp |
| HC-SR04 ECHO | GPIO 19 | **Qua chia áp 1 kΩ + 2 kΩ** (5 V → ~3,3 V) |
| Servo signal | GPIO 23 | Dây cam; nguồn servo lấy từ rail 5 V |
| Nút FEED | GPIO 27 | Nối xuống GND, dùng INPUT_PULLUP |
| Nút FAULT | GPIO 26 | Nối xuống GND, dùng INPUT_PULLUP |
| LED báo lỗi | GPIO 2 | Qua trở 330 Ω xuống GND |
| Nguồn | 5 V adapter | Servo và HC-SR04 dùng 5 V; **GND chung với ESP32** |
| HX711 (sau này) | chân trống, ví dụ 32/33 | Chỉ sau khi có cân và đã kiểm mức 3,3 V |

## 7. Thứ tự hàn và kiểm

1. **Chưa hàn gì vào bo ESP32.** Cắm bo vào breadboard trước để thử logic.
2. Hàn header vào perfboard, hàn mạch chia áp ECHO (1 kΩ từ ECHO tới node, 2 kΩ từ node xuống GND). Đo lại bằng đồng hồ: khi ECHO 5 V thì node phải ~3,3 V.
3. Hàn rail nguồn: jack DC → công tắc → cầu chì → tụ 1000 µF + 100 nF. Cắm adapter đo 5 V **khi chưa nối gì**.
4. Hàn dây nguồn servo bằng dây 20 AWG + đầu JST, bọc ống co. Không dùng jumper cho nhánh này.
5. Cắm ESP32 qua header, nối jumper tín hiệu, kiểm GND chung lần cuối.
6. Test theo thứ tự: rail 5 V → servo quay thử → HC-SR04 đọc khoảng cách → nút/LED → kết nối MQTT.

**Kỹ thuật hàn:** mỏ hàn 350 °C, chấm thiếc vào pad trước rồi mới ghép dây, mỗi mối 2–3 giây, dùng flux, không hàn trực tiếp lên chân bo, mối nối ngoài trời phải có ống co và giằng cơ khí.

**Lỗi hay gặp:** cấp 5 V vào chân 3,3 V; quên GND chung; dùng jumper cho servo gây sụt áp và ESP32 reset; không chia áp ECHO; đảo cực tính jack; cắm USB vừa hàn vừa cấp nguồn ngoài.
