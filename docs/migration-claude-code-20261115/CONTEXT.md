# IoT MyPet #27 — context chuyển công cụ

Bản context cập nhật cho packet 15/11/2026; tái sử dụng audit có ngày 11/11. Đây là bản chỉ dẫn tới nguồn hiện có, không thay SOURCE_OF_TRUTH.md
và không xác nhận lại kết quả runtime tháng 10.

## Mục tiêu và cách làm việc

Máy cho thú cưng ăn: ESP32, một thùng mục tiêu 2–2,5 kg hạt, một cửa xả và một chén.
Giữ bốn tầng theo workbook môn học: thiết bị; mạng; middleware; ứng dụng.
Broker Mosquitto riêng có TLS/auth/ACL và Node-RED chạy trên laptop; tắt laptop thì dừng.
Lịch ở Node-RED, không xả bù cữ đã lỡ. Không đổi kiến trúc chỉ vì textbook dùng mô hình ba lớp.

User duyệt thiết kế Warm Tech Hybrid (C), ưu tiên Lịch sử cân dễ đọc và font đầy đủ dấu tiếng Việt.
SQLite được giữ cho lịch sử local; chưa có yêu cầu chuyển MongoDB/Firebase.
Control tổng hợp và điều phối qua người dùng; Implement và Review độc lập. Migrate tool không
đổi phân vai. Không tự mở/gửi chat hay bấm tmux cho các session ngoài.

## Thứ tự đọc và độ tin cậy

1. AGENTS.md và SOURCE_OF_TRUTH.md: quyết định, yêu cầu, evidence boundaries.
2. references/Danh_sach_58_de_tai_IoT_Ke_hoach_10_tuan_60h.xlsx: yêu cầu môn học gốc;
   docs/DOI_CHIEU_YEU_CAU_GIANG_VIEN.md: bản diễn giải.
3. evidence/ và review của slice: kết quả quan sát tại thời điểm ghi.
4. .agent/tasks/iot-pet-feeder/STATUS.md: lịch sử, dừng ở 13:35 ngày 27/10,
   cũ hơn các entry Port B / Telegram trong SOURCE_OF_TRUTH.md.
5. README/handoff/outputs cũ có thể stale; không dùng làm current runtime baseline.

## Trạng thái có evidence cuối cùng

| Hạng mục | Evidence ngày 27/10/2026 | Nguồn |
|---|---|---|
| Port A + polish P3 | Đã promote; baseline P3 ce146205… | evidence/CONTROL_P3_PROMOTION.json |
| Port B | Đã migrate trên copy, Review rồi promote; source + ledger Từng cữ | evidence/CONTROL_PORTB_PROMOTION.json |
| Telegram inbound | Đã promote flow 142 node 9602245e…; /status /feed /help /id, allowlist | evidence/CONTROL_TELEGRAM_PROMOTION.json |
| Cữ Thủ công completed | Python MOCK, request mvqehjm0q12dj4, gram NULL; 5 commands / 5 cycles lúc ghi | evidence/MOCK_MANUAL_ROW_20261027.json |
| Telegram user-originated E2E | Chưa chứng minh vòng /status từ user và /feed với device online | Telegram promotion evidence: not_proven |
| Phần cứng, gram thật | Chưa có bằng chứng mua/lắp/hiệu chuẩn/chạy thật trong packet này | Không tự suy từ ACK/mô phỏng |

Lượt audit ngày 11/11: candidate khớp hash, docker ps trả exit 1. Lượt 15/11 chỉ chuẩn bị file, không kiểm runtime lại.
Không xác nhận được container/listener/DB hiện tại; không tự khởi động Docker hay production.
Quota Wokwi hết là sự kiện ngày 27/10; không suy rằng quota tháng 11 vẫn hết.

## Source map — tránh lấy nhầm bản cũ

| Phần | Đường dẫn tương đối workspace |
|---|---|
| Firmware ESP32 hiện hành | firmware/pet_feeder_esp32/src/main.cpp và các header cùng thư mục |
| Build firmware | firmware/pet_feeder_esp32/platformio.ini |
| Wokwi V2 có mạng | simulation/wokwi_v2/ (cần provisioning CA/config local) |
| Wokwi Week 2 bảo tồn | simulation/wokwi_week2/ |
| Mock device | simulation/mock_esp32_local.py |
| Flow cuối đã promote theo evidence | work/telegram-cmd-20261027/flows-telegram.json |
| Writer Port B phải đi cùng flow | work/portb-20261027-rebase/history/history-writer.cjs |
| Migration Port B | work/portb-20261027-rebase/history/migrate.mjs |
| Review slice hiện tại | .agent/tasks/upgrade-mass-history-20261024/REVIEW_TELEGRAM.md, REVIEW_PORTB_REBASE.md, REVIEW_P3.md |
| Prototype UI đã duyệt | prototypes/mypet-warm-tech-stage2/ |
| Broker/runbook | mosquitto/RUNBOOK.md, mosquitto/scripts/broker.sh, mosquitto/docker-compose.mqtt.yml |
| Front dashboard LAN | mosquitto/dashboard/README.md, mosquitto/docker-compose.dashboard.yml |
| BOM đi mua | docs/purchase-20261027/DI_MUA_VA_HAN.md |
| RFQ/review BOM cũ | docs/purchase-20261024/revised-s0-1/ và task upgrade |
| Wokwi gửi bạn cơ khí | outputs/mypet-wokwi-handoff-20261028/IoT_MyPet_wokwi_20261028.zip |
| Hồ sơ môn học draft | docs/acceptance-20261027/ (slide/video deferred) |

Không deploy từ nodered/mypet-flow.json hoặc work/hooks-stage-20261026/real-flows-range-ui-fixed.json:
chúng là bản cũ; bản latter còn hash 3012a90f… khi kiểm 11/11.
Không gọi hash flow là Git SHA; root không phải Git repo khi kiểm.

## Runtime/data — vị trí lịch sử, phải kiểm lại trước thao tác

- Node-RED container iot-nodered, dashboard local http://localhost:1880/ui;
  /settings trả 401 trong evidence cũ. Không xem URL như đã online hôm nay.
- Flow runtime /data/flows.json; writer /data/nodes/mypet-history-writer.js;
  DB SQLite /data/mypet/history.sqlite trong volume node_red_data (theo handoff cũ, chưa inspect live).
- Broker mypet-mqtt, TLS port 8883, production topics iotmypet27/feeder01/*;
  testbed/feederT1 là vùng mô phỏng cô lập. Không publish lệnh retained.
- Backup Port B: /Users/khoado/IoT_MyPet_backups/portb-20261027-143618.
- Backup Telegram: /Users/khoado/IoT_MyPet_backups/telegram-cmd-20261027-153809.
- Chưa kiểm lại các backup/volume trong migration. Không đóng gói secrets/DB/customer data.
- Port B có whitelist range-rows trong writer module: đổi flow mà thiếu writer làm batch kẹt.
  Thay production cần backup, migrate bản copy, independent Review trên đúng revision,
  rồi promotion theo quyền user cấp và rollback cụ thể.
- NULL gram hiển thị “— / Thiếu số đo”; ACK completed không chứng minh số gram.
  Retained telemetry không được trở thành fresh chỉ vì mới nhận lại.

## Hardware/BOM và chỗ cần thận trọng khi tiếp quản

- Mua core/test trên bàn trước, HX711/load cell và bàn cân sau, mica/vỏ sau khi đo thật.
  Ngân sách ~500k là mục tiêu cũ; giá và stock tháng 10 phải tra lại trước đặt hàng.
- HC-SR04: TRIG18, ECHO19; servo PWM23; FEED27, FAULT26, LED2.
  Mạch mô phỏng nối ECHO trực tiếp và servo từ VIN; mạch thật cần giảm mức ECHO và
  nhánh nguồn servo phù hợp, GND chung. Đây không phải sơ đồ điện đã được nghiệm thu.
- Bộ Wokwi gửi bạn cơ khí có diagram hiện hành nhưng sketch Week 2 cố ý dùng để xem nhanh,
  không có HX711 và không phải full networked V2. Chưa run lại simulator trong migration.
- User đề xuất mép cửa vát và tay nối servo mềm; chưa chốt hình học hay kiểm chứng kẹt hạt.
  HUONG_DAN.md trong ZIP ghi cắt đôi hạt/nhả tránh hỏng bánh răng quá chắc chắn;
  phải coi là ý tưởng cần review cơ khí, không phải hiệu quả đã chứng minh.
  Tay nối mềm có thể nhún mà cửa vẫn hở; không suy servo tới góc = cửa đã đóng.
- Kích thước miệng xả, tay đòn, khe quá tải trong BOM cũ là thông số đề xuất,
  cần đo và thử đúng servo/load cell/hạt trước gia công. Chưa có evidence mua hàng tháng 11 trong nguồn đã đọc; cần hỏi tình hình linh kiện thực tế khi user bắt đầu hardware.

## Ba hướng tiếp theo để trao đổi với user

1. Xác nhận linh kiện đã mua/thay đổi thực tế; chuẩn bị core trên bàn và chỉnh bản đấu dây
   theo board/nguồn/servo nhận được; review cơ khí chống kẹt trước chế tạo.
2. Khi user muốn demo: kiểm lại runtime và dữ liệu read-only, sau đó chọn rõ mô phỏng hay
   hardware để kiểm chu trình; giữ nhãn MOCK và không hạ guard expired để đạt demo.
3. Khi core ổn: cân HX711/load cell, hiệu chuẩn, xác định gram cấp/gram tồn và guard chén đầy;
   tiếp tục code theo slice Implement → Review → user promotion. Chưa tự bật guard chưa kiểm.

Không replay deadline 13:30/22-10 hay gửi các prompt cũ như việc đang chạy.

## Model và migration ngày 15/11

User chọn Fable 5.2 ở Medium và dùng thêm GPT 6.1 Sol/Terra. Không giữ ràng buộc GPT-only
của gói cũ, không mặc định chia ba model cho ba vai. Tên/effort là yêu cầu của user,
chưa kiểm mapping provider hoặc inference. Không cần launcher env GPT cũ để đọc packet.
SOURCE_OF_TRUTH.md đã ghi D-28; BOOTSTRAP_PROMPT.md trong thư mục 20261115 là prompt hiện hành.
REFERENCES.md và FILE_INDEX.json liệt kê bản sao file thật trong ZIP. Các Markdown cũ giữ ngày
lịch sử; nguồn có kết quả runtime gần nhất vẫn từ 27/10, không được coi là chạy thật hôm nay.
