# Tin nhắn gửi người quen (copy nguyên khối bên dưới)

> Ghi chú nội bộ (không copy) — bản ứng viên S0.1 (sau S0 đã review): tin nhắn này **không** hứa mức giá cuối, **không** giả định công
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
   (Mình kiểm tra bo ESP32 hiện có và gửi ảnh mặt sau; nếu đúng loại 30 chân và nạp được thì bỏ món này.)
2. HC-SR04 (cảm biến siêu âm) — SL **2** (1 lắp + 1 dự phòng).
3. Servo **MG996R bản 180°**, bánh răng kim loại — SL 1. **Nhất định không lấy bản 360°** vì mình
   cần servo giữ đúng góc để đóng/mở cửa.
4. Module **HX711** (ADC 24-bit cho load cell) — SL 1. Loại 12.000đ đang **hết hàng**; báo giúp
   loại 18.000đ. Hỏi thêm: board có **tách rail AVDD/DVDD** hay chỉ một VCC?
5. **Load cell thanh 5 kg**, loại 4 dây — SL 1. Trang bán ghi kích thích **5–10 V**, độ nhạy
   1,0 ± 0,1 mV/V; gửi giúp datasheet/ảnh nhãn nếu có.
6. Nút nhấn 12 mm có nắp (loại 4 chân) — SL 2 (mua gói 5 nếu chỉ bán gói).
7. LED 5 mm + trở 330Ω — SL 1 bộ.
8. Board lỗ 5×7 cm (perfboard) — SL 2.
9. Header 2,54 mm đực–cái 1×40 — 1 bộ.
10. Jack DC cái 5,5×2,1 mm + dây — SL 2.
11. Công tắc nguồn (rocket) — SL 1; cầu chì + đế — SL 1 bộ (**loại/dòng chốt tại phép đo M9**).
12. Tụ 1000µF/16V, tụ 100nF, trở xả 1k — mỗi thứ 1 (mạch đệm đề xuất, chưa kiểm).
13. Trở 1k + 2k (loại 1%) để chia áp chân Echo — 1 bộ.
14. Dây nối dài servo 30 cm (nếu dây servo không với tới hộp) — SL 1.
15. Báo giúp giá **level shifter 2 chiều 3,3/5 V**; mình mua nếu phép đo M10 cho thấy board không tách rail.

**Nguồn**
16. Adapter **5V / 3A**, jack 5,5×2,1 mm — SL 1 (trang bán ghi "chưa VAT", không ghi suất).

**Dây & phụ kiện**
17. Dây jumper 20 cm, gói 40 sợi: 1 gói **đực–cái** + 1 gói **đực–đực**.
18. Dây silicone **20 AWG** (nguồn servo) ~1 m; dây silicone **24 AWG** (tín hiệu) ~3 m.
19. Ống co nhiệt nhiều cỡ, dây rút, đế dán dây.
20. Gland cáp PG7 — SL 2 (giảm căng dây).
21. Ốc vít: M3×8 + đai ốc, M3×12 + đai ốc, trụ nhựa M3×10, vít M4×20 + đai ốc hãm (chặn quá tải),
    và **vít load cell (ren M4 hoặc M5 — mình đo tại M5)**. Số lượng chính xác theo bản vẽ layout;
    mình gửi bản vẽ trước khi bạn đặt. Bạn báo giá **theo gói bán sẵn (10/20/50 cái)**.

**Cơ khí / gia công (nhờ bạn báo giá riêng)**
22. Mica 3 mm khổ A4 — SL 2 tấm (giá tham khảo 45.000đ/tấm, ngày 22/10).
23. Cắt laser mica theo file: báo giúp **giá theo bộ** (hoặc theo m² + số đường cắt).
24. In 3D phễu + giá đỡ servo (nếu bạn có máy): báo theo gram nhựa + giờ máy.
25. Công hàn/đấu dây/bấm cos: báo giúp **công tính bao nhiêu**.
26. Vật tư tiêu hao: thiếc hàn, nhựa hàn, flux, keo nóng, silicone, keo dán mica, giấy nhám.
27. Chén ăn nhựa tháo rời — mình gửi đường kính sau phép đo M6; bạn báo giá theo cỡ đó.
28. Vận chuyển: mình gom 2–4 đơn; bạn báo giúp phí ship từng đơn.

**Mình đã xem giá tham khảo trên web ngày 24/10/2026** (chỉ để bạn đối chiếu, không phải giá chốt):
ESP32 30 chân CH340 Type-C 95.000đ · HC-SR04 27.000đ · load cell 5 kg 38.000đ · HX711 **18.000đ**
(loại 12.000đ đang **hết hàng**) · MG996R 180° 75.000đ · adapter 5V 3A 50.000đ (chưa VAT).
Cộng 6 món chính khoảng **303.000đ chưa VAT, chưa ship** — còn thiếu dây, vít, mica, chén, phễu,
cửa xả, công và ship, nên mình **không** coi đó là tổng.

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
8. **HX711:** board có tách rail AVDD/DVDD không, hay chỉ một VCC? Có level shifter 3,3/5 V không?
9. **Chuẩn hiệu chuẩn:** bạn có cân điện tử đã kiểm để mình mượn, hoặc quả cân 200 g không?

## 3. Điều kiện mình cần đạt sau khi lắp (để cả hai cùng kiểm)

1. Servo mở/đóng **hết hành trình khi thùng có hạt thật**, không kẹt, không nghiến nát hạt.
2. Đóng/mở 20 lần: cửa vẫn kín, mỗi lần rò không quá 1–2 viên.
3. Cân: đặt 50 g và 200 g đọc lại trong **±2 g** (đo trên bàn cân). Chén rỗng: **số nội bộ** của bàn
   cân là khối lượng chén (không phải 0); giá trị hiển thị sau khi trừ khối lượng chén mới là
   **0 ± 1 g**.
4. Bàn cân **nhấc ra rửa được**, không phải tháo load cell; có **vít chặn quá tải** để mèo nhảy
   lên không làm hỏng load cell.
5. Không có dây trần/mối nối hở; có cầu chì; dây nguồn servo được giữ chặt (không truyền lực vào
   chân servo).
6. Đo giúp mình mức cao của **DOUT/SCK theo đúng phương án đã chọn** (A/B/D), trước khi nối vào GPIO:
   - **A** — board tách rail AVDD/DVDD: cấp cell 5 V, logic 3,3 V; đo DOUT tại chân board, phải ≤ 3,3 V.
   - **B** — board chỉ có một VCC 5 V + level shifter: DOUT **trước** shifter là 5 V (bình thường);
     chỉ đo và nối phía **sau** shifter, phải ≤ 3,3 V.
   - **D** — cụm cell + board 3,3 V có tài liệu: đo theo tài liệu cụm, vẫn xác nhận DOUT ≤ 3,3 V.
   Mình **không** cấp mặc định cả board bằng 3,3 V: phương án C đã loại vì ngoài khoảng kích thích
   5–10 V của load cell. Đo thêm 5 V tại servo lúc mở cửa và 3,3 V của ESP32 cùng lúc.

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
