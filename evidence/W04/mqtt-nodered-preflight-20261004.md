# Kiểm tra hiện trạng MQTT / Node-RED — 04/10/2026

Phạm vi: workspace `/Users/khoado/Documents/ChatGPT/IoT_MyPet`, môi trường shell của phiên kiểm tra và dịch vụ local trên máy này. Đây là kiểm tra tiền điều kiện; không phải phép thử MQTT publish/subscribe hay chạy Node-RED Scheduler thành công.

## Kết quả đã quan sát

| Kiểm tra | Kết quả | Cách kiểm tra |
|---|---|---|
| Firmware có Wi-Fi/MQTT | Chưa triển khai trong source hiện hành | Đọc `firmware/pet_feeder_esp32/src/main.cpp`: chỉ include `ESP32Servo.h`; chưa có Wi-Fi/MQTT client, publish/subscribe hoặc ACK qua mạng |
| Dependency MQTT | Chưa khai báo | `platformio.ini` chỉ khai báo `madhephaestus/ESP32Servo` |
| Node-RED flow/project | Chưa tìm thấy trong workspace | Liệt kê source/config, loại trừ build, node_modules, ảnh/tài liệu xuất; không có flow hoặc project Node-RED |
| Node-RED global | Không có trong npm global của phiên này | `command -v node-red` không trả đường dẫn; `npm list -g --depth=0 --json` không có `node-red` |
| Thư mục mặc định Node-RED | Không tồn tại | Kiểm tra `/Users/khoado/.node-red` |
| Local TCP 1880 (Node-RED mặc định) | Connection refused | TCP connect `127.0.0.1:1880`, timeout 2 giây |
| Local TCP 1883 (MQTT mặc định) | Connection refused | TCP connect `127.0.0.1:1883`, timeout 2 giây |
| Local TCP 8883 (MQTT TLS thường dùng) | Connection refused | TCP connect `127.0.0.1:8883`, timeout 2 giây |
| Process Node-RED/Mosquitto/EMQX/HiveMQ | Không thấy tên phù hợp | `ps -axo comm=`; không đọc command arguments có thể chứa bí mật |
| Docker đang chạy | Không có container Node-RED/MQTT trong danh sách | `docker ps` chạy thành công, exit 0; các container quan sát được thuộc dự án khác |
| MQTT/HiveMQ/Node-RED env | Không thấy tên biến liên quan trong phiên này | Chỉ kiểm tra tên biến, không đọc/in giá trị |

TCP, process và Docker ban đầu bị sandbox chặn. Đã thực hiện lại kiểm tra chỉ đọc với quyền được cấp; các kết quả `Connection refused` trên là từ lần chạy thành công sau đó, không suy ra từ lỗi quyền truy cập.

## Ca chức năng chưa chạy

| Ca | Trạng thái | Thiếu tiền điều kiện |
|---|---|---|
| MQTT/TLS authentication và topic permission | Not run | Chưa có endpoint/cấu hình kết nối trong phiên này |
| ESP32 telemetry → broker → Node-RED | Not run | Chưa có code mạng và Node-RED flow |
| Node-RED command → ESP32 → ACK | Not run | Chưa có code subscribe/ACK và flow |
| Lịch tạo đúng một chu kỳ | Not run | Chưa có Scheduler triển khai |
| Lệnh trùng/quá hạn, reconnect, không xả bù | Not run | Chưa có hợp đồng lệnh và hệ thống mạng để kiểm thử |

Kết luận: chưa có căn cứ để nói MQTT/Node-RED đã ổn. Workspace hiện tại chưa triển khai hai phần này; các dịch vụ local mặc định không chạy. Kết quả không loại trừ dịch vụ cloud, máy khác, userDir khác hoặc cổng khác mà người dùng chưa cung cấp. Không cài dịch vụ, sửa firmware, deploy flow hoặc gửi lệnh FEED trong lần kiểm tra này.
