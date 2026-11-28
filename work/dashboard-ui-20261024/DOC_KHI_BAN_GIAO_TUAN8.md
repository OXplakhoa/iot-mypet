# HƯỚNG DẪN BÀN GIAO DỰ ÁN IOT MYPET — MỐC TUẦN 8 (M4 END-TO-END)
*Ngày bàn giao: 24/10/2026*

Chào bạn teammate nhận bàn giao! Dưới đây là tóm tắt nhanh để bạn nắm bắt dự án và tiếp tục thực hiện Tuần 9 & Tuần 10.

---

## 1. Hiện trạng dự án (Đã hoàn thành mốc Tuần 8)
- **Hạ tầng 4 tầng IoT đã thông suốt:**
  - **Tầng 1 (Sensing/Actuator):** ESP32 đọc cảm biến HC-SR04, điều khiển Servo MG90S xả thức ăn. Có sẵn script mô phỏng `simulation/mock_esp32.py` và slice Wokwi `simulation/wokwi_v2/`.
  - **Tầng 2 (Network):** Mosquitto MQTT Broker chạy trên Docker cổng `8883` với mã hóa bảo mật TLS và phân quyền ACL.
  - **Tầng 3 (Middleware):** Node-RED (cổng `1880`) quản lý bộ lập lịch (07:00 & 18:00), chống trùng lệnh (`requestId`), phát hiện mất mạng (`stale > 15s`).
  - **Tầng 4 (Application):** 
    - Dashboard trên web máy tính: `http://localhost:1880/ui`
    - Web App bảo mật trên điện thoại qua Wi-Fi: `https://<IP_LAPTOP>:8443/ui/`
    - Cảnh báo tức thời qua Bot Telegram: `@mypet_alert_2026_bot` (báo khi thức ăn < 20% và báo khi cho ăn xong).

---

## 2. Thông tin tài khoản & Mật khẩu mặc định
Để tránh nhầm lẫn, toàn bộ hệ thống lab đang dùng chung một bộ mật khẩu:
- **Tài khoản MQTT Broker (7 accounts):**
  - Danh sách: `healthcheck`, `feeder01`, `nodered`, `observer`, `testpub`, `feedertest`, `testcmd`
  - Mật khẩu chung: `123456123456`
- **Tài khoản Dashboard Điện thoại (Cổng 8443):**
  - Username: `mypet`
  - Password: `123456123456`
- **Bot Telegram:**
  - Username: `@mypet_alert_2026_bot`
  - Token & Chat ID đã được tích hợp sẵn trong Node-RED.

---

## 3. Các file tài liệu quan trọng trong thư mục
1. `Huong_dan_Setup_va_Kien_truc_IoT_MyPet_Tuan8.docx`: File Word hoàn chỉnh chứa 2 Sơ đồ tuần tự (Sequence Diagram), giải thích luồng dữ liệu, danh sách file sửa đổi và hướng dẫn setup từ A-Z.
2. `Bao_Cao_Thiet_Ke_3P_va_Bang_BOM_IoT_MyPet.docx`: File Word báo cáo chi tiết thiết kế 3 phần (Cơ khí, Phần cứng, Phần mềm) và Bảng kê linh kiện chi phí (BOM).
3. `Lo_trinh_10_tuan_du_an_IoT_Pet.docx`: Kế hoạch 10 tuần chi tiết theo barem chấm của giảng viên.

---

## 4. Cách khởi động hệ thống nhanh trên máy của bạn
1. **Bật Docker Desktop:** Đảm bảo Docker hiện chữ màu xanh `Engine running`.
2. **Khởi động Broker Mosquitto & Node-RED:**
   - Mở terminal tại thư mục dự án:
     ```bash
     cd mosquitto
     docker compose -f docker-compose.mqtt.yml up -d
     docker compose -p mypet-dashboard -f docker-compose.dashboard.yml up -d
     ```
   - Chạy container Node-RED (nếu máy mới chưa có):
     ```bash
     docker run -d --name iot-nodered --restart unless-stopped -p 127.0.0.1:1880:1880 --network mypet-mqtt_default -v nodered_data:/data nodered/node-red:latest
     ```
3. **Chạy thiết bị mô phỏng ESP32:**
   - Mở terminal gõ:
     ```bash
     python3 simulation/mock_esp32.py
     ```
4. **Mở trình duyệt:**
   - Vào `http://localhost:1880/ui` để bấm nút "CHO AN NGAY" và theo dõi bồn thức ăn.

---

## 5. Việc cần làm tiếp theo (Tuần 9 & Tuần 10)
- **Tuần 9:** Chạy các bài test kiểm thử giá trị biên (0%, 20%, spam nút liên tục) và hoàn thiện Báo cáo kiểm thử (Test Report). Quay video demo nháp 2 phút.
- **Tuần 10:** Làm Slide thuyết trình bảo vệ đồ án và luyện câu hỏi vấn đáp (Q&A).

*Chúc nhóm bảo vệ đồ án đạt điểm tối đa!*
