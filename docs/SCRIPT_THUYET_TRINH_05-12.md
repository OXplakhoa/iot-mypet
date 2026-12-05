# Script thuyết trình cả nhóm — IoT MyPet #27 (05/12/2026)

Bản "nói chuyện" (sửa 05/12 rạng sáng): giọng mềm, có câu hỏi mở cho khán giả, có chỗ dừng và động tác. Không cần
đọc thuộc từng chữ — nắm ý chính in đậm, còn lại nói theo cách của mình.

Ký hiệu: *(dừng)* = ngừng 1–2 giây, nhìn khán giả · *(chỉ)* = chỉ vào slide · *(hỏi)* = câu hỏi mở, không cần ai
trả lời, tự trả lời luôn sau 1 nhịp.

Thời lượng gợi ý: thuyết trình ~9 phút, demo ~8 phút, còn lại hỏi đáp.

## A. Slide còn cần sửa

| Slide | Tình trạng |
|---|---|
| 7 MQTT | **Còn sai, cần sửa trước giờ**: ghi topic `state`, `availability`, `command`. Thật là 5 topic `telemetry`, `status`, `event`, `ack`, `cmd` |
| 5 Tầng 1 | Nên đổi "Wokwi V2" → "Wokwi V3 (nối EMQX thật)", ảnh `07-wokwi-mach.png` |
| 10, 12 | Đã sửa trên Canva (số test có nguồn, giới hạn "chưa đo gam") |

## B. Lời nói theo slide

### Slide 1 — Tựa đề (~20 s)

> "Em chào thầy và các bạn. *(dừng)* Nhà ai có nuôi chó mèo không ạ? *(nhìn quanh, cười)*
> Vậy chắc mọi người hiểu cảm giác đang ở trường mà chợt nhớ ra: *ủa, sáng nay mình cho bé ăn chưa ta?*
> Đề tài 27 của nhóm 6 sinh ra từ đúng câu hỏi đó: **một chiếc máy cho thú cưng ăn mà mình điều khiển và theo dõi
> được từ xa.** Lát nữa tụi em sẽ cho máy chạy thật ngay tại đây."

### Slide 2 — Bài toán → Mục tiêu → Phạm vi (~45 s)

> "Bài toán thật ra rất đời thường, có hai chuyện. *(chỉ ô Bài toán)*
> Một là **bữa ăn dễ bị trễ** — mình bận, mình quên. Hai là **không biết thùng còn bao nhiêu hạt**, phải về nhà mới
> thấy.
> *(chỉ ô Mục tiêu)* Nên mục tiêu của tụi em là: cho ăn được từ xa, cho ăn đúng giờ theo lịch, và quan trọng nhất —
> **bấm xong thì phải biết máy đã làm thật hay chưa**. Không phải bấm rồi… hy vọng.
> *(chỉ ô Phạm vi)* Tụi em cũng xin nói trước phạm vi: đây là mô hình quy mô bàn thí nghiệm cộng mô phỏng, nó hỗ trợ
> mình chứ không thay việc chăm sóc trực tiếp."

### Slide 3 — Tiến độ (~20 s)

> "Trong 10 tuần, nhóm đi theo năm chặng như thế này *(lướt tay từ trái sang phải)*: khảo sát, mô phỏng Wokwi và
> firmware, rồi MQTT và Node-RED, sau đó là dashboard với Telegram bot, và cuối cùng là kiểm thử trên mạch thật."

### Slide 4 — Kiến trúc 4 tầng (~1 phút 30) — *slide quan trọng nhất, nói chậm*

> "Đây là bức tranh toàn cảnh. *(dừng)* Em sẽ đi từ dưới lên, giống như dữ liệu đi.
> *(chỉ tầng 1)* Dưới cùng là **phần cứng**: ESP32 là bộ não, cảm biến siêu âm HC-SR04 đo xem mặt hạt cách nắp bao xa,
> và servo mở cửa xả — servo được điều khiển qua driver PCA9685.
> *(chỉ tầng 2)* Lên một tầng là **mạng**: Wi-Fi, và giao thức MQTT chạy trên TLS cổng 8883 tới broker EMQX Cloud.
> *(chỉ tầng 3)* Tầng thứ ba là **bộ não phía máy chủ**: Node-RED. Nó nhận dữ liệu, giữ lịch cho ăn, kiểm tra điều kiện
> trước khi gửi lệnh, và lưu lịch sử vào MongoDB Atlas.
> *(chỉ tầng 4)* Trên cùng là thứ người dùng chạm vào: **dashboard web và Telegram bot.**
> *(dừng)* Thầy để ý hai mũi tên ở giữa nhé. *(chỉ)* Chiều đi lên mang dữ liệu: cứ 5 giây máy báo một lần còn bao nhiêu
> hạt. Chiều đi xuống mang lệnh cho ăn — và sau mỗi lệnh, máy luôn **trả lời lại** để hệ thống biết lệnh đã xong."

### Slide 5 — Tầng 1: mạch và công thức (~1 phút)

> "*(hỏi)* Vậy làm sao một cái cảm biến đo khoảng cách lại biết còn bao nhiêu phần trăm hạt?
> Cảm biến gắn trên nắp, nhìn xuống. **Hạt càng đầy thì mặt hạt càng gần.** Tụi em quy ước 5 cm là đầy — 100 %, 25 cm
> là hết — 0 %, ở giữa thì chia đều theo công thức này. *(chỉ công thức)*
> Còn dưới 20 % là máy báo sắp hết; phải lên trên 25 % mới tắt cảnh báo. *(hỏi)* Tại sao lại lệch nhau 5 %? — Vì nếu
> dùng đúng một mốc, hạt nằm sát 20 % thì cảnh báo sẽ bật tắt liên tục, rất phiền.
> *(chỉ mạch Wokwi)* Đây là mạch trên Wokwi. Điểm hay là nó chạy **cùng code** với mạch thật và nối **cùng broker
> thật**. Khác duy nhất: Wokwi không có linh kiện PCA9685, nên servo nối thẳng vào chân 23."

### Slide 6 — FeedController, an toàn tại biên (~50 s)

> "Có một nguyên tắc tụi em rất tâm đắc: **máy chủ chỉ được *nhờ*, còn ESP32 mới là bên *quyết*.** *(dừng)*
> Mỗi lệnh xuống, firmware tự hỏi lại: lệnh này có trùng không? Có cũ quá 30 giây không? Cảm biến còn sống không? Còn
> hạt không? Chỉ cần một câu trả lời 'không' là máy từ chối, và nói rõ lý do.
> Còn khi đã mở cửa thì cửa chỉ mở 0,8 giây rồi **luôn luôn đóng lại**, kể cả có lỗi giữa chừng. Với một cái máy cho
> ăn, kẹt cửa mở là chuyện tệ nhất."

### Slide 7 — MQTT (~1 phút) *(sau khi sửa slide)*

> "Giờ tới phần 'ngôn ngữ' mà các tầng nói với nhau: MQTT. *(hỏi)* Mọi người hình dung như một nhóm chat có nhiều
> kênh: ai đăng ký kênh nào thì nhận tin kênh đó.
> Tụi em có năm kênh. *(chỉ lần lượt)* **telemetry** — số đo mỗi 5 giây; **status** — máy đang online hay offline;
> **event** — những chuyện đáng chú ý như sắp hết hạt; **ack** — câu trả lời cho từng lệnh; và **cmd** — kênh duy nhất
> đi xuống, mang lệnh cho ăn.
> Có một chi tiết nhỏ mà quan trọng: hai kênh telemetry và status được broker **giữ lại tin cuối**, nên mở dashboard ra
> là có số ngay. Nhưng kênh cmd thì **tuyệt đối không giữ lại**. *(hỏi)* Vì sao? — Vì nếu giữ, mỗi lần ESP32 kết nối
> lại sẽ nhận lại lệnh cũ… và Mun được ăn thêm một bữa không ai gọi. *(cười)*
> Còn khi máy mất điện đột ngột thì sao? Broker tự phát tin 'offline' thay cho máy — đó là cơ chế LWT, tí nữa em demo.
> Về bảo mật: kết nối mã hoá TLS, mỗi bên một tài khoản, và thiết bị chỉ được ghi vào đúng kênh của nó."

### Slide 8 — Node-RED (~1 phút)

> "Đây là Node-RED — nhìn thì hơi rối *(cười)*, nhưng thật ra chỉ có bốn nhóm: nhận dữ liệu, xử lý lệnh cho ăn,
> dashboard và Telegram.
> Điều em muốn thầy để ý là: lệnh từ nút bấm, từ Telegram, hay từ lịch — **đều đi qua chung một cánh cổng kiểm tra.**
> Máy có online không? Số liệu có cũ không? Cảm biến có lỗi không? Còn hạt không?
> Qua được cổng thì hệ thống **ghi lệnh vào cơ sở dữ liệu trước**, rồi mới gửi xuống. Và nếu 45 giây không thấy máy
> trả lời, nó ghi là 'chưa rõ' — chứ **không tự gửi lại.** *(hỏi)* Tại sao không gửi lại cho chắc? — Vì có thể máy đã
> cho ăn rồi, chỉ mất câu trả lời thôi. Gửi lại là Mun ăn hai lần.
> Lịch cho ăn thì giờ chủ tự đặt được: bao nhiêu cữ, mấy giờ, tuỳ mình."

### Slide 9 — Dashboard + Telegram (~40 s)

> "Còn đây là thứ người dùng thật sự nhìn thấy. *(chỉ ảnh trang chủ)* Trang chủ dành cho chủ nuôi: còn bao nhiêu hạt,
> bữa tới lúc mấy giờ, một nút cho ăn — bấm xong thấy ba bước 'Gửi lệnh, Máy đã nhận, Đã cho ăn'.
> *(chỉ ảnh Kỹ thuật)* Trang Kỹ thuật là cho tụi em — gói tin thô, trạng thái kết nối, cơ sở dữ liệu.
> *(chỉ điện thoại)* Và Telegram: máy nhắn khi cho ăn xong, khi sắp hết hạt; mình gõ `/feed` là máy cho ăn.
> Phần tiếp theo bạn [tên] sẽ nói về kiểm thử và demo."

### Slide 10 → 12 + demo
Xem tab **Phần của bạn** (`docs/PHAN_TRINH_BAY_SLIDE10-12_DEMO.md`).

## C. Mẹo trình bày chung

- Mở đầu bằng câu hỏi ở slide 1 — chỉ cần vài bạn cười là không khí nhẹ hẳn.
- Slide 4 là xương sống: nói chậm, chỉ tay theo từng tầng. Nếu thầy chỉ nhớ một slide, đó là slide này.
- Gọi máy bằng tên **"Mun"** thay vì "thiết bị" khi kể chuyện — nghe gần hơn; khi trả lời câu hỏi kỹ thuật thì dùng
  đúng thuật ngữ.
- Mỗi lần dùng câu *(hỏi)*: hỏi xong dừng 1 nhịp rồi tự trả lời, đừng chờ lâu.
- Chuyển người nói bằng một câu nối: "Phần tiếp theo bạn … sẽ …".
