# IoT Pet Feeder #27

Đồ án 10 tuần về máy cấp hạt khô cho thú cưng theo lệnh/lịch và cảnh báo mức hạt. Nhóm ưu tiên mô phỏng có thể chạy và giải thích được; phần cứng thật là nhánh dùng thử có theo dõi và chỉ làm khi bản mô phỏng ổn định.

## Bắt đầu từ đâu

| Việc cần làm | File chính |
|---|---|
| Vào một session mới; xem quyết định và việc tiếp theo | `SOURCE_OF_TRUTH.md`, `AGENTS.md` |
| Chuyển việc cho grill, implement, review | `SESSION_PROMPTS.md` |
| Hiểu yêu cầu giảng viên | `references/Danh_sach_58_de_tai_IoT_Ke_hoach_10_tuan_60h.xlsx`, `docs/DOI_CHIEU_YEU_CAU_GIANG_VIEN.md` |
| Hiểu bài toán, use case, mô hình và BOM | `docs/WEEK1_BASELINE.md` |
| Xem task và tiêu chí nghiệm thu | `.agent/tasks/iot-pet-feeder/TASK.md` |
| Xem phần đã chạy thật và lỗi mở | `.agent/tasks/iot-pet-feeder/STATUS.md`, `REVIEW.md` |
| Làm code bằng Pi | `PI_CODE_SESSION.md`, `firmware/pet_feeder_esp32/README.md` |
| Xem simulation Tuần 2 trước khi chuyển local | `simulation/wokwi_week2/` |
| Làm PPT và script | `outputs/iot-pet-presentation/` |

## Trạng thái hiện tại

Đã có tài liệu thiết kế tuần 1, project code local dạng PlatformIO và bản mô phỏng Tuần 2. Build, Wokwi CLI và 7/7 ca T2 đã có log ngày 25/09; người dùng báo đã trực tiếp quan sát servo/LED trên Wokwi ngày 27/09, nhưng chưa lưu clip vào `evidence/`. HX711, MQTT, Node-RED và phần cứng thật chưa triển khai. Xem `SOURCE_OF_TRUTH.md`, `STATUS.md` và `REVIEW.md` để biết ranh giới bằng chứng và việc tiếp theo.

## Mở Pi control session

Trong thư mục này:

```bash
pi --name "iot-pet-feeder-control" @PI_CODE_SESSION.md "Đọc task packet và điều phối slice S1 — Local simulation."
```

Với các session `grill`, `implement`, `review`, người dùng tự chuyển prompt do control soạn. Mỗi session đọc `SOURCE_OF_TRUTH.md` trước task packet. Chỉ cập nhật `STATUS.md`, bảng test và slide theo đúng mức bằng chứng; quan sát thuật lại phải ghi rõ nguồn. Các quyết định đổi controller, sensor, bảng chân hoặc hợp đồng MQTT cần ghi lý do và tác động.

## Kết quả cần nộp

Simulation hoạt động; source firmware; sơ đồ 4 tầng và wiring; topic/payload MQTT; Node-RED flow; dashboard/điều khiển từ xa; video bình thường và cảnh báo/lỗi; báo cáo; slide/poster. Hardware thật là phần bonus tối đa 5 điểm. Xem rubric và checklist gốc trong workbook của giảng viên để kiểm tra trước nghiệm thu.

Không lưu token Wokwi, mật khẩu Wi-Fi, credential HiveMQ hoặc Telegram trong source và tài liệu chia sẻ.
