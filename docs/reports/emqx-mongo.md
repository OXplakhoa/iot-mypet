# Implement R2 EMQX và MongoDB ngoại tuyến

Ứng viên `flows-emqx-mongo.json` có 93 node. SHA-256 R2 `acb49284b81455455dd7fc26267c60c359900fe2c5675d0d2bc1cc6cab8b9b92`, so với R1 `934ab12caa88b5de3b8bc3b5daecea48f25ea832a54b4d69d10f8b76c7395253`. R2 xử lý EMQX-F1, F5, F6 và F7 từ Review độc lập của R1. Findings F2 được ghi trong DESIGN.md theo quyết định giữ Atlas. F3/F4 vẫn là các giới hạn kiểm chứng.

## Delta so với R1

| Finding | Thay đổi |
|---|---|
| EMQX-F1 | Thêm `firmware/f1-feeding-loop.patch`. Callback MQTT chỉ đưa lệnh đã parse vào ô chờ, kể cả khi bị gọi lồng trong SUBACK hoặc PUBACK. Sau khi lời gọi trả về, vòng lặp mới áp quy tắc thời gian/điều kiện và mở servo nếu hợp lệ. Trong FEEDING, các thao tác mạng bị hoãn. Lệnh đến giữa lần drain dừng lần publish kế tiếp và để ACK tiếp tục theo FIFO sau khi đóng. |
| EMQX-F5 | `history/history-writer-mongo.cjs` gửi lý do tiếng Việt cụ thể và gắn cờ cho thông báo từ gate. Generator thay đúng một biểu thức trong `s3-correlate` để hiển thị lời đó theo token hiện có. Dashboard và Telegram nhận cùng nội dung khi gate từ chối. |
| EMQX-F6 | Generator đổi hai điều kiện trong `s3-template`. Lỗi đọc mức hạt ẩn cả dự tính lẫn dòng thiếu dữ liệu. |
| EMQX-F7 | `mock_esp32_emqx.py` kiểm tuổi lệnh, chặn dữ liệu thời gian không hợp lệ và chặn mức ≤5%. Thiếu `issuedAt` trả `malformed`; thiếu hoặc null `ttlMs` dùng 30 giây theo firmware. |

Flow R2 đổi đúng hai node **s3-correlate** và **s3-template**, 0 thêm, 0 xóa. Các node dựng lệnh, guard, lịch và Telegram giữ đúng byte R1. `firmware/emqx-serverless.patch` giữ đúng byte R1. Hai patch áp được lên bản chép firmware theo cả hai thứ tự với fuzz bằng 0. Store, Mongo writer policy/repository, CLI migration, package và flow nguồn giữ đúng byte R1.

## Kiểm tra đã chạy

| Lệnh | Kết quả |
|---|---|
| `node --test tests/*.test.mjs` | 35/35, 0 fail, 0 skip. Chạy lại bộ R1, kiểm delta flow, nội dung/correlation của gate và các trạng thái thẻ mức hạt. |
| `python3 -B -m unittest discover -s tests -p test_mock.py -v` | 9/9. Dùng đồng hồ cố định và MQTT stub trong tiến trình. Có dữ liệu thiếu, null, sai kiểu, đúng biên TTL, quá hạn, tương lai và ngưỡng 5%. |
| `python3 -B tests/run-firmware-tests.py --variant base` | Tái hiện trên firmware gốc. 14 assertion qua và 18 assertion fail, trong đó có network I/O khi servo mở. |
| `python3 -B tests/run-firmware-tests.py` | 75/75 gồm 43 assertion W07 và 32 assertion mới chạy `main.cpp` đã patch trên host với stub ngoại vi. Kiểm lệnh đến trong poll/subscribe/PUBACK, broker chậm và mất kết nối, đóng đúng tick 800 ms trên đồng hồ giả lập, ACK sau đóng theo thứ tự, burst lệnh và ACK rejected. |
| `python3 -B tests/run-firmware-tests.py --variant f1` và `--variant reverse` | Mỗi lượt 75/75. Kiểm patch F1 độc lập và khi áp trước patch EMQX. Các lượt này lặp cùng assertion. |

Firmware source và R1 được kiểm đối chiếu lại; các bản chép và file thực thi của test nằm trong thư mục tạm dưới R2 và tự dọn. Bài test chạy C++ thực của `main.cpp` với stub host. Thời lượng xả và hành vi reconnect qua broker thật còn cần đo trên ESP32. Bản build/link đích ESP32, dashboard render trong trình duyệt, Atlas driver/transactions/TTL và EMQX Cloud TLS/ACL/LWT, Telegram thật, stage và promote vẫn chưa được kiểm chứng ở lượt R2. Bằng chứng Review độc lập kèm R1 áp dụng cho SHA của R1.
