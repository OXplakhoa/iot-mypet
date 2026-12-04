# Phần trình bày của bạn: slide 10 → 12 + demo (05/12/2026)

Slide 10 và 12 đã sửa trực tiếp trên Canva (04/12 ~23:45). Tổng thời gian: slide khoảng 2 phút, demo khoảng 8 phút.

## Slide 10 — "Mô phỏng ổn định · kiểm thử có thể lặp lại" (~40 s)

> "Nhóm kiểm thử ở ba mức. Thứ nhất, **133 test firmware** chạy trên máy tính: máy trạng thái, chống lệnh trùng,
> lệnh hết hạn, các ngưỡng mức hạt. Thứ hai, **112 test** cho dashboard, Node-RED và lịch cho ăn, chạy bằng trình
> duyệt thật. Thứ ba là thử trên ESP32 thật hôm 04/12: cho ăn bằng nút thì máy báo xong sau khoảng 1,3 giây; cữ 18:00
> theo lịch cũng xong sau 1,3 giây; lịch do chủ tự đặt lúc 23:03 và 23:13 thì **mỗi cữ đúng một lệnh**, không trùng.
> Khi cảm biến mất tín hiệu, máy chuyển FAULT và hệ thống tự khoá cho ăn. Mô phỏng Wokwi cũng chạy qua broker EMQX
> thật và nhận lệnh như mạch thật."

Nếu thầy hỏi "test chạy bằng gì": firmware: code C++ của ESP32 được biên dịch và chạy trên máy tính với Arduino giả lập (`work/fw-port-20261203-r3/tests`, chạy bằng `python3 tests/run-fw-port-tests.py`);
dashboard dùng `npm test` trong `work/ui-a2-20261203` (Chromium thật + AngularJS thật). Có thể chạy lại ngay trên laptop.

## Slide 11 — "Phần cứng · Bench 04/12" (~40 s)

> "Đây là gói tin thật lấy từ trang Kỹ thuật. Ô telemetry: `distanceCm`, `levelPct`, `state` IDLE, `msgSeq` — máy
> gửi mỗi 5 giây. Ô ack: `status: completed` — máy báo đã cho ăn xong. Bảng nhật ký: mỗi lệnh có `requestId`, có mốc
> nhận và mốc xong."

Câu chuyện thật nên kể (dẫn sang slide 12):
> "Có một bài học: cữ 18:00 hôm 04/12 máy báo *completed* nhưng servo bị kẹt vì đặt sai tư thế. Ack chỉ chứng minh
> firmware đã phát xung điều khiển, **không chứng minh hạt đã rơi**. Vì vậy nhóm ghi rõ giới hạn này."

## Slide 12 — "Đánh giá trung thực" (~40 s)

> "Đạt: luồng hai chiều đủ bốn tầng, bảo vệ hai lớp ở Node-RED và firmware, dashboard cùng Telegram bot, và lịch cho
> ăn do chủ tự đặt số cữ, giờ từng cữ. Giới hạn: **chưa đo được gam** — máy định lượng bằng thời gian mở cửa 0,8 giây;
> Node-RED đang chạy trên laptop nên laptop tắt là lịch dừng; dây cảm biến dễ lỏng khi rung; mới thử ở quy mô bàn thí
> nghiệm. Hướng tiếp: gắn loadcell để đo gam, chuyển Node-RED lên Raspberry Pi hoặc VPS, bot báo khi lỡ bữa, cập nhật
> firmware từ xa có ký số. Em xin phép demo."

## Demo (~8 phút) — chuẩn bị theo `docs/CHAY_DEMO_05-12.md` mục 0–1

Trước giờ: Docker chạy, `http://localhost:1880/ui` hiện "Đã kết nối", mức hạt > 25 %, Telegram mở sẵn trên điện thoại,
laptop cắm sạc và **không gập máy**.

| # | Làm | Nói ngắn |
|---|---|---|
| 1 | Chỉ header "Đã kết nối" + % hạt | "Telemetry thật, 5 giây một lần." |
| 2 | Đưa bìa lại gần / ra xa cảm biến | "Khoảng cách đổi → % đổi: chiều lên." |
| 3 | Bấm **Cho Mun ăn ngay**, chỉ servo | "Gửi lệnh → Máy đã nhận → Đã cho ăn; Telegram cũng báo: chiều xuống." |
| 4 | Telegram gõ `/feed` | "Kênh thứ hai, cùng cổng kiểm tra." |
| 5 | Bìa ra xa → dưới 20 % | "Cảnh báo sắp hết hạt." |
| 6 | Bìa xa hơn → ≤ 5 %, bấm cho ăn | "Nút khoá có lý do — guard chặn." |
| 7 | Trả mức hạt về bình thường, **Sửa lịch → + Thêm bữa** cách hiện tại 2–3 phút → Lưu | "Chủ tự đặt lịch; tới giờ máy tự cho ăn đúng một lần." |
| 8 | Mở trang **Kỹ thuật** trong lúc chờ | "Gói tin MQTT thô: telemetry, cmd có requestId, issuedAt, ttlMs." |
| 9 | Cữ lịch chạy | "Lệnh do lịch tạo, lịch sử ghi 'Theo lịch'." |
| 10 | Rút điện ESP32 | "Mất điện đột ngột: tối đa ~45 giây sau broker phát LWT → 'Mất kết nối'." |
| 11 | Cắm lại | "Tự kết nối lại." |

Lưu ý khi demo lịch: phải **thêm** cữ mới, cách cữ khác ít nhất 30 phút; đừng dời cữ vừa chạy sang phút sau (máy sẽ
cho ăn thêm một lần). Demo xong: xoá cữ thử, để lại 07:00 và 18:00.

## 6 câu thầy dễ hỏi nhất trong phần của bạn

1. **"Completed có nghĩa là hạt đã rơi chưa?"** — Chưa. Chỉ nghĩa là firmware đã mở cửa 0,8 s rồi đóng. Muốn biết hạt
   rơi cần loadcell (hướng phát triển).
2. **"Mỗi cữ đúng một lệnh, làm sao chắc?"** — Bộ hẹn giờ kiểm tra mỗi 15 giây nhưng có khoá "ngày + giờ cữ" lưu trong
   file; đã chạy rồi thì bỏ qua, kể cả khi Node-RED khởi động lại. Thử thật 23:03 và 23:13: mỗi cữ đúng 1 lệnh.
3. **"Mất mạng giữa chừng thì sao?"** — Không có ack sau 45 giây → "chưa rõ kết quả", **không tự gửi lại** để tránh cho
   ăn hai lần.
4. **"Sao rút điện không báo ngay?"** — Broker chỉ biết thiết bị mất khi hết keepalive (30 s, cộng thời gian chờ), rồi
   mới phát LWT.
5. **"Lịch nằm ở đâu, sao không để ESP32 giữ?"** — Ở Node-RED (middleware). Đổi lịch không cần nạp lại firmware, và
   mọi lệnh theo lịch đều qua cùng cổng kiểm tra như lệnh bấm tay.
6. **"Nếu laptop tắt?"** — Lịch dừng, máy không tự cho ăn (đã ghi ở giới hạn); hướng sửa là chạy Node-RED trên Pi/VPS.

Toàn bộ 20 câu hỏi về MQTT, payload, Node-RED, Wokwi: `docs/GOI_ON_TAP_BAO_VE.md` mục 10.
