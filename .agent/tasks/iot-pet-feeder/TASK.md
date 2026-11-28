# Task packet — IoT Pet Feeder #27

**Điểm vào cho mọi session:** đọc [`SOURCE_OF_TRUTH.md`](../../../SOURCE_OF_TRUTH.md) trước file này. Acceptance criteria bên dưới vẫn dùng để đối chiếu, còn trạng thái và quyết định mới nhất nằm trong `SOURCE_OF_TRUTH.md` và `STATUS.md`. Phần “Slice đang mở: S1” dưới đây là kế hoạch gốc, không tự chứng minh S1 vẫn chưa chạy.

## Goal

Hoàn thành đề tài “Máy cho cá/gà/thú cưng ăn” trong 10 tuần: mô phỏng máy cấp hạt khô theo lệnh/lịch, cảnh báo mức hạt thấp, có đủ 4 tầng IoT và demo dữ liệu đi lên/lệnh đi xuống. Phần cứng là nhánh bonus và chỉ làm khi mô phỏng ổn định, chi phí/cơ khí phù hợp.

**Loại task:** dự án lớn. Mỗi mốc dưới đây là một vertical slice đủ nhỏ để build, chạy và review riêng. **Tracker:** file local trong `.agent/tasks/iot-pet-feeder/`; thư mục hiện chưa là Git repository nên chưa có PR, base commit hoặc review commit.

## Canonical sources và thứ tự ưu tiên

1. Brief giảng viên: `references/Danh_sach_58_de_tai_IoT_Ke_hoach_10_tuan_60h.xlsx`; đặc biệt `Danh sách 58 đề tài!A28:S28`, `Checklist Deliverables!A2:C13`, `Rubric 100 điểm!A3:D12`, `Kế hoạch 10 tuần - 60h!A3:G12` và `Chuẩn kiến trúc 4 tầng!A3:C8`.
2. Quyết định hiện tại của người dùng và ranh giới bằng chứng: `SOURCE_OF_TRUTH.md`; góp ý trực tiếp của giảng viên do nhóm thuật lại ở `docs/TUAN_3_NGUOI_DUNG_VA_LUA_CHON_KY_THUAT.md` và `docs/PHAN_TICH_GOI_Y_SAU_BAO_CAO_2026-09-27.md`.
3. Thiết kế nhóm: `docs/WEEK1_BASELINE.md`, `docs/DOI_CHIEU_YEU_CAU_GIANG_VIEN.md`, `outputs/iot-pet-roadmap-v2/Lo_trinh_IoT_Pet_10_tuan_V2.docx`.
4. Trạng thái thực thi: `STATUS.md`, log/video gốc và `simulation/wokwi_week2/test-cases.csv`. Chỉ nguồn này xác nhận một tính năng đã chạy.
5. Slide và script là tài liệu trình bày; nếu khác trạng thái thực thi thì sửa slide/script theo bằng chứng.

## Phạm vi thiết kế hiện tại

- Baseline device: ESP32 DevKit + HC-SR04 + servo + nút FEED/FAULT mô phỏng. Thầy cho phép controller/cảm biến khác; thay đổi phải nêu chi phí, tác dụng và khả năng đáp ứng rubric.
- Network: Wi-Fi + MQTT/TLS.
- Middleware: HiveMQ Cloud Broker + Node-RED Scheduler/rules/log.
- Application: FlowFuse Dashboard; Telegram là tùy chọn.
- Sản phẩm: một hộp hạt khô, một cửa xả, một khay, cấp lượng tổng có theo dõi. Không nhận diện từng thú cưng.
- `levelPct` là ước tính chiều cao hạt, không phải khối lượng. ACK firmware xác nhận chu kỳ điều khiển, không chứng minh số gram.
- Hardware 500.000đ là mục tiêu dự toán; trần mở rộng 1.500.000đ. Chỉ mua sau khi đối chiếu báo giá và rủi ro cơ khí/nguồn.

## Acceptance criteria toàn dự án

| ID | Điều kiện quan sát được | Mốc | Bằng chứng cần nộp |
|---|---|---|---|
| AC-01 | Simulation thay đổi ít nhất một input và actuator phản ứng hợp lệ; có trường hợp từ chối/lỗi | W2 | Project file/link Wokwi, sơ đồ, serial log, video, bảng test |
| AC-02 | Firmware xử lý nhiều đầu vào, threshold/timeout, state và các chu kỳ lặp lại | W3 | Source, simulation V2, bảng Input → Processing → Output |
| AC-03 | ESP32 publish telemetry/event và subscribe command, có reconnect và ACK, không xả lại do reconnect/lệnh trùng | W4 | MQTT topic map, payload, log hai chiều, clip M2 |
| AC-04 | Middleware thực sự xử lý lịch/rule/threshold và phát command xuống thiết bị | W5 | Node-RED flow export, log xử lý và ACK |
| AC-05 | Dashboard/ứng dụng hiển thị trạng thái và có ít nhất một điều khiển hoặc cảnh báo từ xa | W6 | Ảnh/video ứng dụng, luồng lệnh tới servo |
| AC-06 | Toàn hệ thống thể hiện 4 tầng và ít nhất một uplink cùng một downlink trong cùng bản demo | W6–W8 | Sơ đồ 4 tầng, log E2E, video hai chiều |
| AC-07 | Tối thiểu hai automation rules và một abnormal/alert scenario | W7 | Flow, test case và log/video |
| AC-08 | Demo E2E chạy ổn định, lặp lại được | W8 | Kịch bản, tối thiểu ba lượt thử nội bộ, kết quả và lỗi còn mở |
| AC-09 | Đủ checklist 10 deliverables bắt buộc: source, 4-layer, wiring, flow, MQTT map, application, simulation, video, báo cáo, slide/poster | W10 | Đường dẫn file và bằng chứng trong `STATUS.md` |
| AC-10 | Mỗi thành viên giải thích được luồng, thành phần, giới hạn đo lường và xử lý lỗi | W10 | Q&A và demo luân phiên |

**Điều kiện Pass của brief:** simulation hoạt động; đủ 4 tầng; ít nhất một uplink và một downlink/remote interaction. Hardware thật là bonus tối đa 5 điểm, không thay thế bất kỳ điều kiện nào. Rubric cơ bản: Simulation/Embedded 20, kiến trúc 25, Automation 20, Application 15, Demo 10, báo cáo/deliverables 10.

## Vertical slices và thứ tự

| Slice | Kết quả hữu ích | Gate trước khi chuyển tiếp |
|---|---|---|
| S1 — Local simulation | PlatformIO build, Wokwi CLI lint/run, Serial, T2-01 đến T2-07 | Có log/video cho các ca đã đánh Pass; lỗi mở được ghi rõ |
| S2 — Firmware W3 | Sensor/filter/state/threshold, user flow đối chiếu, bảng test | Chạy lại S1 và ca đầu vào sát ngưỡng |
| S3 — Connected device | MQTT/TLS, topic contract, một telemetry lên và command/ACK xuống | Log publish/subscribe và demo không xả lại sau reconnect |
| S4 — Middleware & app | Node-RED lịch/rule/log, Dashboard xem/truyền lệnh | Một thao tác từ xa và một lịch tạo chu kỳ đúng |
| S5 — Robustness & E2E | Hai rules, abnormal scenario, ba lượt demo | AC-06–08 có bằng chứng; tài liệu khớp bản chạy |
| S6 — Hardware bonus | Nguồn, cửa xả, cân hiệu chỉnh, vệ sinh và dùng thử có theo dõi | Chỉ báo gram/sai số nếu có phép cân thật; simulation vẫn chạy |

## Slice đang mở: S1 — Local simulation

**Source chính:** `firmware/pet_feeder_esp32/src/main.cpp`, `diagram.json`, `platformio.ini`, `wokwi.toml`. `simulation/wokwi_week2/` là snapshot và nơi lưu bảng T2. Tiến hành audit trước khi đổi code.

Điều kiện hoàn thành S1:

- `pio run` build được firmware; `wokwi-cli lint` không có lỗi nối chân nghiêm trọng.
- Wokwi CLI chạy được, Serial có banner và phản hồi `h`, `x`.
- T2-01 đến T2-07 được thực hiện; mỗi dòng Pass/Fail có `Actual result` và file bằng chứng. Chưa chạy giữ `Not run`.
- Ghi môi trường, phiên bản, lệnh chạy và giới hạn Wokwi Cloud/CLI vào `STATUS.md`.
- Review đối chiếu hai trục: tiêu chí brief và tính đúng đắn/duy trì của code; chỉ sửa lỗi đã xác nhận.

## Skill Plan

| Skill đã thấy trên máy | Dùng khi nào | Quyết định cho S1 |
|---|---|---|
| `setup-matt-pocock-skills` | Thiết lập tracker/domain docs một lần nếu muốn dùng trọn bộ engineering skills | Chưa chạy; project không có `AGENTS.md`/`CLAUDE.md`, setup skill yêu cầu người dùng chọn file trước khi tạo |
| `diagnosing-bugs` | Nếu build/Serial/Wokwi lỗi và chưa rõ nguyên nhân | Dùng khi tái hiện được lỗi, không đoán |
| `tdd` | Logic có test seam rõ sau khi chuẩn bị được toolchain | Tùy ca; không ép cho sơ đồ hoặc cấu hình |
| `code-review` | Review một checkpoint code có thay đổi và tiêu chí rõ | Dùng sau S1; không review giả khi chưa build |
| `grill-with-docs`, `implement`, `wayfinder`, `handoff` | Các phase của workflow lớn | Có file skill trên máy; xác minh Pi nạp được trước khi gọi |
| `to-spec`, `to-tickets` | Đóng spec và chia ticket nếu được cài về sau | Chưa thấy file skill ngày 24/09/2026; task packet local hiện thay vai trò bàn giao ban đầu |

## Subagent Plan cho Pi harness

S1 là task vừa. Primary implementer giữ quyền sửa `firmware/` và cập nhật `STATUS.md`. Nếu dùng `pi-subagents`, giao hai nhánh **đọc-only** độc lập: (1) kiểm tra toolchain/Wokwi config và tài liệu gốc, (2) đối chiếu T2-01–T2-07 với firmware và cách lấy bằng chứng. Không cho agents sửa cùng file, chạy trùng một mô phỏng hoặc cùng cập nhật CSV. Chỉ thêm agent khi nhánh công việc thực sự độc lập.

## Ranh giới vận hành

- Không đưa Wokwi token, Wi-Fi password, HiveMQ credentials vào source, slide, log hay task packet.
- Không dùng retained MQTT command cho feed; tránh lệnh cũ chạy lại.
- Lịch là chức năng Node-RED: nếu laptop tắt/mất mạng thì không hứa chạy lịch độc lập.
- Bản cơ sở không có cảm biến vị trí cửa; không nói đã tự xác nhận cửa đóng hoặc phát hiện mọi trường hợp kẹt.
- Khi thay controller/sensor, mô hình cơ khí hoặc hợp đồng MQTT, cập nhật thiết kế và nêu tác động trước khi triển khai rộng.
- Theo dõi thời gian 6 giờ/tuần/sinh viên, tối thiểu 60 giờ/sinh viên theo brief.
