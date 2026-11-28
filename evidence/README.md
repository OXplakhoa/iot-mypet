# Lưu bằng chứng thử nghiệm

Mỗi kết quả dùng trong slide, báo cáo hoặc bảng test phải trỏ về một file ở đây hoặc một link simulation có thể mở lại. Không tạo file minh chứng giả cho ca chưa chạy.

## Cách đặt tên

```text
evidence/W02/T2-01-level-full-YYYYMMDD.log
evidence/W02/T2-06-feed-cycle-YYYYMMDD.mp4
evidence/W04/mqtt-uplink-downlink-YYYYMMDD.log
evidence/W08/e2e-run-01-YYYYMMDD.mp4
```

Lưu kèm môi trường/phiên bản, input, kết quả mong đợi, kết quả quan sát và đường dẫn source tương ứng trong `.agent/tasks/iot-pet-feeder/STATUS.md`. Với Wokwi CLI, lưu Serial log và exit code. Với MQTT, che token/username/password trước khi chia sẻ ảnh hoặc log.

File gốc có thể để trong thư mục tuần tương ứng. Nếu video lớn, giữ đường dẫn hoặc link trong `STATUS.md`; đừng gắn nhãn Pass chỉ vì đã ghi kế hoạch quay video.

