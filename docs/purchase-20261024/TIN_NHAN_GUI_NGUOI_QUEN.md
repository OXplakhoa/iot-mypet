# Tin nhắn gửi người quen (copy nguyên khối bên dưới)

> Ghi chú nội bộ (không copy): tin nhắn này **không** hứa mức giá cuối, **không** giả định công
> hàn/cắt laser/in 3D/ship miễn phí, và **không** nói "đã chốt" món nào. Giá bên dưới là giá mình
> đọc trên trang người bán ngày 24/10/2026 để bạn đối chiếu, không phải báo giá của bạn.

---

Chào bạn, mình đang làm mô hình máy cho mèo ăn tự động cho đồ án IoT (ESP32). Mình cần bạn giúp
**báo giá + tư vấn trước khi mình đặt hàng tuần sau**. Mình chưa mua gì cả.

**Ngân sách:** mục tiêu khoảng **500.000đ** cho phần linh kiện + cơ khí cơ bản, ưu tiên chạy được
chức năng chính. Mình hiểu 500k là mục tiêu chứ không phải trần cứng — nếu công hàn, cắt laser, in
3D hoặc ship tính riêng thì cứ báo thật, mình sẽ cân đối. **Mình không muốn bạn làm miễn phí mà
không nói trước.**

## 1. Danh sách linh kiện cần báo giá

**Điện tử (bắt buộc)**
1. ESP32 DevKit V1 **30 chân**, USB-C, chip nạp CH340 — SL 1.
   (Mình có thể đã có 1 bo ESP32; nếu bạn xem bo mình gửi ảnh mà đúng loại thì bỏ món này.)
2. HC-SR04 (cảm biến siêu âm) — SL **2** (1 lắp + 1 dự phòng).
3. Servo **MG996R bản 180°**, bánh răng kim loại — SL 1. **Nhất định không lấy bản 360°** vì mình
   cần servo giữ đúng góc để đóng/mở cửa.
4. Module **HX711** (ADC 24-bit cho load cell) — SL 1.
5. **Load cell thanh 5 kg**, loại 4 dây — SL 1.
6. Nút nhấn 12 mm có nắp (loại 4 chân) — SL 2 (mua gói 5 nếu chỉ bán gói).
7. LED 5 mm + trở 330Ω — SL 1 bộ.
8. Board lỗ 5×7 cm (perfboard) — SL 2.
9. Header 2,54 mm đực–cái 1×40 — 1 bộ.
10. Jack DC cái 5,5×2,1 mm + dây — SL 2.
11. Công tắc nguồn (rocket) — SL 1; cầu chì 2A + đế — SL 1 bộ.
12. Tụ 1000µF/16V, tụ 100nF, diode SS34, trở 1k — mỗi thứ 1.
13. Trở 1k + 2k (loại 1%) để chia áp chân Echo — 1 bộ.
14. Dây nối dài servo 30 cm (nếu dây servo không với tới hộp) — SL 1.

**Nguồn**
15. Adapter **5V / 3A**, jack 5,5×2,1 mm — SL 1.

**Dây & phụ kiện**
16. Dây jumper 20 cm, gói 40 sợi: 1 gói **đực–cái** + 1 gói **đực–đực**.
17. Dây silicone **20 AWG** (nguồn servo) ~1 m; dây silicone **24 AWG** (tín hiệu) ~3 m.
18. Ống co nhiệt nhiều cỡ, dây rút, đế dán dây.
19. Gland cáp PG7 — SL 2 (giảm căng dây).
20. Ốc vít: M3×8 + đai ốc, M3×12 + đai ốc, trụ nhựa M3×10, vít M4×20 + đai ốc hãm (chặn quá tải).
    Số lượng chính xác mình chốt sau khi có bản vẽ — bạn báo giúp **giá theo gói 50 cái** là được.

**Cơ khí / gia công (nhờ bạn báo giá riêng)**
21. Mica 3 mm khổ A4 — SL 2 tấm (có thể cần cắt laser theo bản vẽ mình gửi sau).
22. Cắt laser mica theo file: báo giúp **giá theo bộ** (hoặc theo m² + số đường cắt).
23. In 3D phễu + giá đỡ servo (nếu bạn có máy): báo theo gram nhựa + giờ máy.
24. Công hàn/đấu dây/bấm cos: báo giúp **công tính bao nhiêu**.
25. Vật tư tiêu hao: thiếc hàn, nhựa hàn, flux, keo nóng, silicone, keo dán mica, giấy nhám.
26. Chén ăn bằng nhựa (tháo rời được) — mình chưa chốt loại, xem mục 2.
27. Vận chuyển: báo giúp phí ship từng đơn (mình có thể gom 2–4 cửa hàng).

**Mình đã xem giá tham khảo trên web ngày 24/10/2026** (chỉ để bạn đối chiếu, không phải giá chốt):
ESP32 30 chân CH340 Type-C 95.000đ · HC-SR04 27.000đ · load cell 5 kg 38.000đ · HX711 12.000đ
(nhưng đang **hết hàng**, chỗ khác 18.000đ) · MG996R 180° 75.000đ · adapter 5V 3A 50.000đ
(chưa VAT). Cộng 6 món chính khoảng **297–303k chưa VAT, chưa ship** — còn thiếu dây, vít, mica,
chén, phễu, cửa xả, công và ship, nên mình **không** coi đó là tổng.

## 2. Mấy số đo mình cần bạn xác nhận trước khi chốt mua/cắt

Mình cần các số này để không mua sai vít và không cắt mica sai:

1. **Hạt thức ăn:** viên lớn nhất dài/rộng/dày bao nhiêu mm? 1 lít hạt nặng khoảng bao nhiêu gam?
   (Đổ đầy hộp 1 lít rồi cân — mình cần để tính thùng 2–2,5 kg.)
2. **Bo ESP32:** dài × rộng bao nhiêu, có lỗ bắt vít không, đường kính lỗ? (Ảnh chụp mặt sau càng tốt.)
3. **Servo:** nhãn trên túi ghi 180° hay 360°? Khoảng cách 4 lỗ trên tai servo, đường kính lỗ?
4. **Load cell:** ren là **M4 hay M5**, sâu bao nhiêu, hai lỗ cách nhau bao nhiêu mm?
5. **Chén:** đường kính ngoài, chiều cao, nặng bao nhiêu khi rỗng?
6. **Thùng nhựa** bạn định dùng: miệng thùng rộng bao nhiêu, thành dày bao nhiêu, có nắp kín không?
7. **Hộp điện tử:** có đủ chỗ cho ESP32 + perfboard + jack + gland không?

## 3. Điều kiện mình cần đạt sau khi lắp (để cả hai cùng kiểm)

1. Servo mở/đóng **hết hành trình khi thùng có hạt thật**, không kẹt, không nghiến nát hạt.
2. Đóng/mở 20 lần: cửa vẫn kín, mỗi lần rò không quá 1–2 viên.
3. Cân: đặt 50 g và 200 g đọc lại trong **±2 g**; chén rỗng về 0 ± 1 g.
4. Bàn cân **nhấc ra rửa được**, không phải tháo load cell; có **vít chặn quá tải** để mèo nhảy
   lên không làm hỏng load cell.
5. Không có dây trần/mối nối hở; có cầu chì; dây nguồn servo được giữ chặt (không truyền lực vào
   chân servo).
6. Đo giúp mình: 5V tại servo lúc mở cửa, 3,3V của ESP32 cùng lúc, và mức cao của chân DOUT HX711
   (mình cấp HX711 bằng 3,3V nên DOUT phải ≤ 3,3V).

## 4. Mình cần bạn trả lời

1. Bo ESP32 của mình có dùng được không (mình gửi ảnh), hay phải mua bo mới?
2. Bạn có sẵn món nào trong danh sách (mica, vít, dây, tụ/trở, jack, gland, công tắc, máy in 3D,
   máy cắt laser)? Món nào bạn có thì mình không mua trùng.
3. Công hàn + gia công tính bao nhiêu?
4. Có cân điện tử đã kiểm để mình mượn làm chuẩn hiệu chuẩn không?
5. Nên gom một đơn hay mua nhiều cửa hàng cho rẻ ship?
6. Món nào bạn khuyên đổi loại (rẻ hơn/bền hơn) mà vẫn đúng yêu cầu ở mục 1?

Cảm ơn bạn. Mình chỉ cần **báo giá trước**, chưa cần mua ngay — khi có giá mình sẽ chốt danh sách
cuối rồi nhờ bạn đặt.
