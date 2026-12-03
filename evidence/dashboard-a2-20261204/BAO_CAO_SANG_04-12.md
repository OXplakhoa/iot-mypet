# Báo cáo sáng 04/12/2026: dashboard A2 + firmware r3

## Mở xem ngay
- Trang chủ: http://localhost:1881/ui/#!/1
- Trang Kỹ thuật: http://localhost:1881/ui/#!/2 (hoặc bấm "Kỹ thuật" góc phải header)
- Stage đang chạy **MOCK** (máy giả lập Python). Header có chip "Máy giả lập". Số liệu là dữ liệu thử, không phải
  máy thật.

## Đã làm qua đêm
| Việc | Kết quả |
|---|---|
| Push code cũ (firmware r2, flow r3, docs, prototype) | `ca85ab8` trên `main` (đã quét secret, che hostname EMQX trong log) |
| Dashboard A2 + tab Kỹ thuật | Implement Sonnet → Review Opus → 2 vòng sửa → Review lại |
| Test | Harness offline **69/69**, E2E live trên stage **6/6** (MOCK) |
| Push dashboard + firmware r3 | `c26b892` trên `main`; FIX2 (chặn tin "chào" giả) trong commit tiếp theo |
| Review cuối FIX2 (Opus) | **PASS**, 69/69; 2 ghi chú P3 nhỏ |
| Firmware r3 (Wi-Fi RSSI, RAM trống, nhiệt độ chip, phiên bản) | 133/133 test, Opus PASS WITH INFO, **chưa flash** |

## Trang chủ có gì mới
- Header đen, mắt Mun là đèn kết nối, "Bữa tới", chip "Máy giả lập" khi MOCK.
- Máy mô phỏng: chai úp ngược trên giá, hạt theo mức thật, cổng mở chỉ khi máy báo "đã nhận", chén có hạt sau "đã cho ăn".
  Không còn ghi tên linh kiện.
- Câu trả lời ("Hôm nay Mun chưa ăn bữa nào"...), bữa tới + đếm ngược, nút cho ăn có câu lý do khi bị khóa
  (kể cả lúc đang tải lịch sử), 3 bước Gửi lệnh · Máy đã nhận · Đã cho ăn.
- Cho Mun: dự báo hết hạt, Tuần này (theo lịch / cho thêm / lỡ bữa / chưa rõ / không có ghi nhận), lịch hôm nay,
  hoạt động gần đây (gộp dòng lặp), sức khỏe máy.
- Lịch sử bữa ăn: bảng theo ngày, 7/30 ngày, dải chấm tóm tắt (tối đa 2 chấm/ngày + "+N").
- Biểu đồ mức hạt và số bữa mỗi ngày: hover/focus ra tooltip; ít dữ liệu thì trục co lại theo khoảng có mẫu.
- Một quy tắc thống nhất: bữa theo lịch đã qua mà không có bản ghi = **"Không có ghi nhận"** (không phải "Chưa rõ").

## Trang Kỹ thuật
Thiết bị (state, seq, uptime, khoảng cách cm, mức %, sensorValid…), MQTT (broker, client id, tin/phút từng topic),
Database (sẵn sàng, journal, lần ghi cuối), Node-RED (phiên bản, uptime, RAM), số socket dashboard, điều kiện cho ăn,
gói tin thô gần nhất, nhật ký lệnh, và chỗ xác nhận lệnh "chưa rõ". RSSI / RAM trống / nhiệt độ chip hiện
"Chưa có dữ liệu (firmware chưa gửi)" cho tới khi flash r3. Không có dòng điện (không có cảm biến).

## Cần bạn làm / quyết định
1. **Xem bằng mắt** hai trang trên, nói chỗ chưa ưng.
2. **Flash firmware r3** khi bạn có mặt (cắm USB): mình build + flash, kiểm 3 điểm: 4 trường mới xuất hiện, nhiệt độ
   chip không kẹt 53.3 °C, cho ăn vẫn đóng cổng đúng.
3. Trước khi dùng máy thật: mình chuyển stage từ MOCK về **device mode**.
4. **Production** (cho buổi demo 05/12): cần bạn đồng ý rõ trước khi promote.

## Giới hạn, chưa kiểm
- Chưa chạy với ESP32 thật (rút cả đêm). Cổng/chén chỉ kiểm bằng test và mock.
- Lịch 07:00/18:00 trên stage MOCK có thể đã phát lệnh tới **máy giả lập** (không phải máy thật).
- Nhật ký "Hoạt động gần đây" nằm trong bộ nhớ, mất khi Node-RED khởi động lại.
- Chỉ test trên Chromium. Font Be Vietnam Pro cần Internet (không có thì dùng font hệ thống).
- Mở tab chủ lần thứ 4 trong 60 giây có thể phải chờ tới ~30 s mới có lịch sử (P3, sửa sau).
- Review cuối chạy test với node_modules liên kết từ workspace (không cài lại); E2E live chỉ do Implement chạy.
- Việc để sau: ghi lệnh bị guard từ chối vào sổ (chạm guard, cần review riêng), mật độ bảng, gộp "Bữa tới" lặp ở
  header/hero.
