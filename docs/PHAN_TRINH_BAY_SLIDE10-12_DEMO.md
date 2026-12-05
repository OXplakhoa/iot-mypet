# Phần của bạn: slide 10 → 12 + demo (05/12/2026)

Bản "nói chuyện": giọng mềm, có câu hỏi mở và chỗ dừng. Nắm ý in đậm, phần còn lại nói theo cách của bạn.
*(dừng)* = ngừng 1–2 giây · *(chỉ)* = chỉ vào slide/máy · *(hỏi)* = câu hỏi mở, tự trả lời sau 1 nhịp.

Slide 10 và 12 đã sửa trên Canva. Thời gian: slide ~2 phút 30, demo ~8 phút.

## Slide 10 — "Kiểm thử có thể lặp lại" (~50 s)

> "Dạ, phần của em là: **làm sao tụi em biết hệ thống này chạy đúng?** *(dừng)*
> Tụi em kiểm ở ba lớp. *(chỉ thẻ cam)* Lớp đầu tiên là **133 bài test cho firmware** — code của ESP32 được chạy thử
> ngay trên máy tính, để thử những tình huống khó tạo bằng tay: lệnh bị gửi trùng, lệnh đến trễ, hạt sắp hết.
> *(chỉ thẻ thứ hai)* Lớp thứ hai là **112 bài test cho dashboard, Node-RED và lịch cho ăn**, chạy trên trình duyệt thật.
> *(chỉ danh sách bên trái)* Nhưng test trên máy tính thì vẫn là… trên máy tính. Nên lớp thứ ba là thử trên **ESP32
> thật**, ngay hôm qua. Bấm cho ăn — khoảng 1,3 giây sau máy báo xong. Cữ 18:00 theo lịch — cũng vậy.
> *(chỉ thẻ '1 lệnh / cữ')* Và con số em thích nhất là cái này: tối qua tụi em đặt hai cữ lúc 23:03 và 23:13, **mỗi
> cữ đúng một lệnh, không thừa không thiếu.** *(hỏi)* Nghe thì hiển nhiên, nhưng hệ thống kiểm tra giờ bốn lần mỗi
> phút — nếu không có khoá chống trùng, Mun đã được ăn bốn lần rồi. *(cười)*"

## Slide 11 — "Phần cứng · Bench 04/12" (~50 s)

> "Còn đây là bằng chứng thật — *(chỉ)* ảnh chụp từ trang Kỹ thuật lúc máy đang chạy.
> Ô này là telemetry: khoảng cách, phần trăm hạt, trạng thái 'IDLE' tức là đang rảnh. Ô này là ack — máy nói
> 'completed', tức là đã cho ăn xong. Và bảng dưới là nhật ký: mỗi lệnh có một mã riêng, có giờ nhận, giờ xong.
> *(dừng)* Nhưng em muốn kể thầy một chuyện. *(chậm lại)* Lúc 6 giờ chiều hôm qua, máy báo 'completed' — mà servo
> thì **không quay**. Vì servo bị đặt nằm sai tư thế, kẹt lại.
> *(hỏi)* Vậy 'completed' nghĩa là gì? — Nghĩa là firmware **đã gửi tín hiệu mở cửa** đủ thời gian. Nó **không chứng
> minh hạt đã rơi.** Bài học này dẫn thẳng tới slide cuối của tụi em."

## Slide 12 — "Đánh giá trung thực" (~50 s)

> "Nên tụi em muốn đánh giá thật thà. *(chỉ thẻ xanh)* Đã làm được: dữ liệu đi hai chiều qua đủ bốn tầng, lệnh được
> bảo vệ hai lớp, có dashboard và bot, và chủ tự đặt lịch cho ăn được.
> *(chỉ thẻ đen)* Còn giới hạn: **máy chưa đo được gam** — tụi em định lượng bằng thời gian mở cửa 0,8 giây. Node-RED
> đang chạy trên laptop, nên laptop tắt là lịch dừng. Dây cảm biến dễ lỏng khi máy rung. Và mới thử ở quy mô bàn thí
> nghiệm.
> *(chỉ thẻ cam)* Hướng tiếp theo cũng từ chính những giới hạn đó: gắn **cân loadcell** để đo gam thật, đưa Node-RED lên
> Raspberry Pi hoặc máy chủ, bot báo khi lỡ bữa, và cập nhật firmware từ xa.
> *(dừng, quay về phía máy)* Nói nhiều rồi — giờ mời thầy và các bạn xem máy chạy thật nhé."

## Demo (~8 phút)

Chuẩn bị trước giờ (tab **Chạy demo**): Docker chạy, dashboard "Đã kết nối", mức hạt trên 25 %, Telegram mở sẵn, laptop
cắm sạc, **không gập máy**. Cầm sẵn một tấm bìa.

| # | Làm | Nói |
|---|---|---|
| 1 | Chỉ góc trên "Đã kết nối" và con số % | "Đây là Mun lúc này — đang online, còn [xx] % hạt. Con số này cứ 5 giây lại cập nhật một lần." |
| 2 | Đưa bìa lại gần, rồi ra xa cảm biến | "Em giả làm mặt hạt nhé. *(đưa lại gần)* Đầy lên… *(ra xa)* vơi đi. Thầy thấy số nhảy theo chưa ạ? Đây là chiều đi lên." |
| 3 | Bấm **Cho Mun ăn ngay**, chỉ vào servo | "Giờ chiều đi xuống. Em bấm… *(chỉ servo)* cửa mở, đóng. *(chỉ màn hình)* Gửi lệnh, máy đã nhận, đã cho ăn — và điện thoại em cũng vừa rung." |
| 4 | Gõ `/feed` trên Telegram, giơ điện thoại | "Đang ở ngoài đường thì sao? Nhắn cho bot một chữ thôi." |
| 5 | Đưa bìa ra xa, xuống dưới 20 % | "Giả sử hạt sắp hết… *(chờ)* đây, cảnh báo hiện trên dashboard, Telegram cũng báo." |
| 6 | Đưa xa hơn nữa (≤ 5 %), bấm cho ăn | "Còn nếu gần như hết hẳn mà vẫn bấm? *(bấm)* Hệ thống không cho — và nói rõ vì sao." |
| 7 | Trả bìa về, bấm **Sửa lịch → + Thêm bữa** cách hiện tại 2–3 phút → Lưu | "Giờ em đặt thêm một bữa, hai phút nữa. Mình cứ để đó, lát nó tự chạy." |
| 8 | Mở trang **Kỹ thuật** | "Trong lúc chờ, đây là phần 'bên trong': gói tin MQTT thật. Lệnh cho ăn có mã riêng, có giờ gửi, có hạn 30 giây." |
| 9 | Tới giờ, chỉ servo | "*(nhìn đồng hồ)* Tới giờ rồi… *(servo quay)* Không ai bấm cả — lịch tự chạy, và chỉ đúng một lần." |
| 10 | Rút dây điện ESP32 | "Cuối cùng, chuyện xấu nhất: mất điện. *(rút)* Mình chờ chút… broker cần khoảng nửa phút mới chắc là máy mất thật. *(khi hiện)* Đây — 'Mất kết nối', nút cho ăn cũng tự khoá." |
| 11 | Cắm lại | "Cắm lại… và máy tự kết nối lại, không cần làm gì thêm. Phần demo của tụi em tới đây là hết, em cảm ơn thầy và các bạn đã lắng nghe ạ." |

Lưu ý khi demo lịch: **thêm** cữ mới, cách cữ khác ít nhất 30 phút; đừng dời cữ vừa chạy sang phút sau (máy sẽ cho ăn
thêm một lần). Demo xong: xoá cữ thử, để lại 07:00 và 18:00.

Nếu có gì trục trặc, nói nhẹ nhàng: *"Đây đúng là lý do tụi em làm phần kiểm tra trạng thái — thầy thấy hệ thống đang
báo …"* rồi xem bảng sự cố ở tab **Chạy demo**.

## 6 câu thầy dễ hỏi trong phần của bạn

1. **"Completed nghĩa là hạt đã rơi chưa?"** — "Dạ chưa ạ. Nó chỉ nghĩa là firmware đã mở cửa 0,8 giây rồi đóng. Muốn
   biết hạt rơi thật thì cần cân loadcell — đó là hướng phát triển của tụi em."
2. **"Sao chắc mỗi cữ chỉ một lệnh?"** — "Bộ hẹn giờ kiểm tra mỗi 15 giây, nhưng có một 'khoá' ghi ngày và giờ cữ vào
   file. Cữ nào chạy rồi thì bỏ qua, kể cả khi Node-RED khởi động lại. Tối qua thử 23:03 và 23:13, mỗi cữ đúng một
   lệnh."
3. **"Mất mạng giữa chừng thì sao?"** — "45 giây không có trả lời thì ghi 'chưa rõ', và không tự gửi lại — vì có thể
   máy đã cho ăn rồi, gửi lại là ăn hai lần."
4. **"Sao rút điện không báo ngay?"** — "Vì broker phải chờ hết thời gian keepalive mới chắc là máy mất thật, rồi mới
   phát tin 'offline' thay cho máy — đó là LWT."
5. **"Sao lịch để ở Node-RED mà không để ESP32 giữ?"** — "Để đổi lịch không cần nạp lại firmware, và để lệnh theo lịch
   cũng đi qua đúng cổng kiểm tra như lệnh bấm tay."
6. **"Laptop tắt thì sao?"** — "Thì lịch dừng ạ — tụi em đã ghi ở phần giới hạn. Hướng sửa là chạy Node-RED trên
   Raspberry Pi hoặc máy chủ chạy suốt."

20 câu đầy đủ về MQTT, payload, Node-RED, Wokwi: tab **Ôn tập**, mục 10.
