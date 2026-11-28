# IoT Pet Feeder — Wokwi local

Đây là project code chính để build và kiểm thử bằng Pi harness, PlatformIO và Wokwi CLI. Bản đầu tiên được chuyển nguyên trạng từ prototype Tuần 2; không thay đổi hành vi firmware trong bước chuyển đổi.

## Cấu trúc

- `src/main.cpp`: firmware ESP32.
- `diagram.json`: ESP32, HC-SR04, servo, nút FEED và nút FAULT.
- `platformio.ini`: cấu hình build Arduino cho ESP32 DevKit V1.
- `wokwi.toml`: đường dẫn firmware và ELF để Wokwi chạy.

Thư mục `simulation/wokwi_week2` được giữ làm mốc đối chiếu Tuần 2. Từ thời điểm bắt đầu build local, thay đổi code mới thực hiện trong thư mục này.

## Công cụ cần có

1. PlatformIO Core (`pio`).
2. Wokwi CLI (`wokwi-cli`).
3. Token từ Wokwi CI Dashboard, lưu trong biến môi trường `WOKWI_CLI_TOKEN`.

Không ghi token Wokwi, Wi-Fi hoặc HiveMQ vào source code, file log, PowerPoint hay Git.

## Chu trình làm việc

Từ thư mục gốc của project:

```bash
cd firmware/pet_feeder_esp32
pio run
wokwi-cli lint
wokwi-cli . --timeout 10000 --expect-text "IoT Pet Feeder - Week 2 Device Prototype"
```

Để nhập `x` hoặc `h` qua Serial:

```bash
wokwi-cli . --interactive --timeout 0
```

Wokwi CLI mặc định dùng máy chủ mô phỏng của Wokwi. Project, quá trình build, lệnh chạy và log nằm trên máy; firmware được gửi tạm thời tới dịch vụ mô phỏng. Đây chưa phải mô phỏng hoàn toàn ngoại tuyến.

## Tiêu chí trước khi thêm MQTT

- Build không lỗi.
- `wokwi-cli lint` không báo lỗi nối chân.
- Serial in được banner khởi động.
- Lệnh `h` và `x` có phản hồi.
- Chạy và ghi bằng chứng thật cho T2-01 đến T2-07.
- Chỉ sau đó mới thêm Wi-Fi, HiveMQ MQTT và Node-RED.
