# IoT MyPet #27 — nguồn điều phối chung

**Cập nhật:** 15/11/2026 (bổ sung D-28 về migration/model và entry kiểm runtime 15/11; kết quả tháng 10 giữ ngày gốc)  
**Vai trò:** tài liệu điều phối cho các session `control`, `grill`, `implement`, `review` dùng chung thư mục này. Session control duy trì tài liệu này từ quyết định của người dùng và kết quả có bằng chứng; các session khác báo phát hiện tại file được giao và chuyển lại cho control. Đây không phải bằng chứng rằng một chức năng đã chạy.

Prompt chuyển việc đã soạn sẵn ở [SESSION_PROMPTS.md](SESSION_PROMPTS.md). Người dùng là người gửi chúng sang ba session.

**Điều phối hiện tại, người dùng xác nhận 19/10:** session này là **Control**, hai session ngoài là **Implement** và **Review**, người dùng tự chuyển prompt. Không cần session Grill riêng trong đợt này. Kế hoạch và prompt hiện hành: [.agent/tasks/deadline-2026-10-22/PLAN.md](.agent/tasks/deadline-2026-10-22/PLAN.md). Các phân vai/phạm vi cũ bên dưới là lịch sử khi khác với kế hoạch mới.

[Roadmap và tiến độ đối chiếu 06/10](docs/ROADMAP_VA_TIEN_DO_2026-10-06.md) cập nhật kế hoạch từ workbook và khuyến nghị ưu tiên các mốc mạng/middleware bắt buộc. Prompt HX711 cũ trong SESSION_PROMPTS vẫn là đề xuất cho slice nâng cấp, không phải toàn bộ lộ trình môn học.

## 1. Thứ tự tin cậy và nơi tìm thông tin

1. **Yêu cầu môn học:** [workbook gốc](references/Danh_sach_58_de_tai_IoT_Ke_hoach_10_tuan_60h.xlsx), đề tài 27, rubric và kế hoạch 10 tuần; [bản đối chiếu](docs/DOI_CHIEU_YEU_CAU_GIANG_VIEN.md) chỉ là diễn giải ngắn. Mô phỏng, bốn tầng IoT, uplink/downlink là phần bắt buộc; phần cứng thật là bonus tối đa 5 điểm.
2. **Quyết định mới nhất của người dùng:** bảng ở mục 2 của file này. Nếu tài liệu cũ khác với quyết định mới, báo chỗ xung đột rồi dùng quyết định mới cho thiết kế tiếp theo. Không tự biến một đề xuất hoặc lời góp ý thành quyết định đã chốt.
3. **Việc đã làm và bằng chứng:** [STATUS](.agent/tasks/iot-pet-feeder/STATUS.md), [REVIEW](.agent/tasks/iot-pet-feeder/REVIEW.md), `evidence/`, [T2 CSV](simulation/wokwi_week2/test-cases.csv). Quan sát người dùng thuật lại được ghi rõ là quan sát; chỉ log/ảnh/video thực sự có trong workspace mới là minh chứng lưu được để nộp.
4. **Tiêu chí và phạm vi các slice:** [TASK](.agent/tasks/iot-pet-feeder/TASK.md). Phần “slice đang mở: S1” trong đó là mốc lịch sử; xem `STATUS.md` để lấy việc tiếp theo đã cập nhật.
5. **Thiết kế và nghiên cứu:** [baseline](docs/WEEK1_BASELINE.md), [quyết định Tuần 3](docs/TUAN_3_NGUOI_DUNG_VA_LUA_CHON_KY_THUAT.md), [ghi chú sau góp ý của thầy](docs/PHAN_TICH_GOI_Y_SAU_BAO_CAO_2026-09-27.md). Những file này có cả đề xuất chưa làm, nên không dùng chúng để khẳng định kết quả chạy.
6. **Code hiện hành:** `firmware/pet_feeder_esp32/`; `simulation/wokwi_week2/` là snapshot đối chiếu, V2 ở `simulation/wokwi_v2/`. Checkpoint LOCAL có snapshot cố định dưới task deadline. Slide, script, handoff ngày 25/09 và `START_HERE_CODE_SESSION.md` có thể chứa trạng thái cũ; kiểm tra lại với các nguồn trên trước khi báo cáo.

## 2. Quyết định đã chốt và đề xuất chưa chốt

| ID | Nội dung | Trạng thái | Lý do/ràng buộc |
|---|---|---|---|
| D-01 | Giữ **ESP32**, không chuyển ESP8266 | **Đã chốt 27/09** | Người dùng đã có bo ESP32; gợi ý ESP8266 của thầy nhằm tiết kiệm chi phí. Firmware và brief ban đầu cũng dùng ESP32. |
| D-02 | Thùng mục tiêu chứa **2–2,5 kg hạt khô**, không cố chứa trọn bao 5 kg | **Đã chốt mục tiêu 27/09** | Người dùng muốn kích thước hợp lý cho hộ 1–2 mèo. Thể tích lít và kích thước còn phụ thuộc loại hạt thật; người dùng sẽ đo. |
| D-03 | Bản đầu là **một thùng, một cửa xả, một chén**, cấp lượng tổng, dùng thử có theo dõi | **Đã chốt trong baseline** | Không nhận diện hoặc bảo đảm khẩu phần cho từng con mèo. |
| D-04 | Giữ một HC-SR04 làm cảm biến mức thùng trước mắt | **Hướng thiết kế hiện tại** | Chỉ báo khoảng cách/ước tính chiều cao; mặt hạt nghiêng và đáy phễu cần thử với hạt thật trước khi thêm 2–3 cảm biến. |
| D-05 | Bổ sung một cảm biến cân chén qua HX711 trong Wokwi V2 | **Đề xuất bước triển khai, chưa làm** | [Wokwi hỗ trợ HX711](https://docs.wokwi.com/parts/wokwi-hx711). Mục tiêu đầu là chặn xả khi chén còn nhiều; ngưỡng gram và thuật toán hoãn cữ chờ thử nghiệm. Servo trong Wokwi không tự tăng số cân. |
| D-06 | Giữ Node-RED Scheduler/MQTT và đủ bốn tầng trong lộ trình bắt buộc | **Yêu cầu môn học** | Lịch hiện chưa triển khai. Không hứa lịch chạy khi laptop/Node-RED tắt. |
| D-07 | Dùng servo mạnh hơn để giải quyết kẹt hạt | **Giả thuyết cần kiểm tra; chưa chốt mua/đổi** | Chỉ có ích nếu nguyên nhân là thiếu mô-men hoặc nguồn sụt. Kẹt do hạt mắc ở miệng phễu/ống, hình học cửa, kích cỡ, dầu/vụn hoặc ẩm có thể không được giải bằng servo mạnh. |
| D-08 | Vỏ che mạch; chén thoáng ở phía trước; bộ phận tiếp xúc hạt tháo rửa | **Mục tiêu thiết kế** | Chưa có kích thước và chưa thử với mèo lớn; cần mô hình 1:1. |
| D-09 | Không cắt chi phí nguồn, dây và đầu nối chỉ để ép BOM cơ sở 500.000đ | **Đã chốt 27/09** | Độ ổn định nguồn là điều kiện để thử cửa xả và ESP32; BOM 500.000đ là dự toán, không phải giới hạn buộc phải đạt. |
| D-10 | Bản đầu dùng lịch Node-RED; khi laptop/mạng không chạy thì không xả bù cữ đã lỡ | **Đã chốt 27/09** | Chưa thêm lịch cục bộ trên ESP32. Nếu về sau có hai nơi phát lịch, phải thiết kế chống lệnh trùng trước khi bật. |
| D-11 | Control cùng người dùng quyết định và giao việc; Implement triển khai; Review kiểm tra độc lập; người dùng điều phối hai session ngoài | **Đã chốt 19/10** | Control duy trì quyết định chung, không tự gửi tin/tạo session. |
| D-12 | Hạn thứ Năm 22/10/2026: demo Wokwi + MQTT + Node-RED + dashboard xuyên suốt, thiết kế 3 phần theo ảnh tham chiếu và BOM cho mẫu thật | **Đã chốt 19/10** | Chưa có giờ chốt bài. Người dùng xác nhận chưa mua linh kiện; không yêu cầu mẫu phần cứng thật chạy trước hạn này. |
| D-13 | Bản bàn giao dùng **broker riêng có quản lý và đăng nhập đầy đủ**, không dùng broker test công cộng làm cấu hình chính thức | **Đã chốt 19/10** | Người dùng bác phương án test.mosquitto.org; xác nhận chưa có VPS/server/domain/cluster riêng. Nơi đặt broker, sản phẩm/provider và đường Wokwi chưa chốt. Control đề xuất Mosquitto Docker + tài khoản riêng/phân quyền topic + TLS; đây là đề xuất kỹ thuật, không phải bằng chứng triển khai. |
| D-14 | Broker riêng và Node-RED chạy **trên laptop**, tắt máy thì dừng; không cần VPS/24-7 | **Đã chốt 19/10** | Người dùng chấp nhận máy tắt thì hệ thống tắt. D-14 chốt nơi đặt còn mở trong D-13; vẫn yêu cầu đăng nhập/phân quyền. Đường Wokwi tới local chưa chốt; không tự mua gói gateway/tunnel. |

| D-15 | Wokwi kết nối broker laptop qua **cầu nối TCP qua Internet khi demo**, không thuê VPS | **Đã chốt 21/10** | Giữ broker riêng/TLS/auth; không expose Node-RED editor hoặc dùng broker công cộng. Tool/provider tunnel, endpoint, SAN và đường nạp credential cần Implement chuẩn bị/kiểm thử sau sửa lỗi. Chưa bật tunnel trong lượt Control. |
| D-16 | Dashboard trình chiếu trên laptop là mục tiêu chính; **hỗ trợ điện thoại nếu khả thi** | **Đã chốt/ưu tiên bổ sung 21/10** | Người dùng chọn laptop rồi bổ sung “có trên điện thoại càng tốt”. Control hiểu bước nhỏ nhất là trình duyệt điện thoại cùng Wi-Fi, chưa phải yêu cầu app native hoặc truy cập ngoài Internet. Không hy sinh luồng E2E bắt buộc để thêm mobile; cần kiểm tra auth và responsive trước mở LAN. |

## Bổ sung quyết định 24/10 — nâng cấp cân và thống kê

- **D-17, người dùng xác nhận:** thêm load cell + HX711; thống kê **gram máy cấp vào chén**, không phải gram mèo đã ăn. Đo thật chỉ được công nhận sau hiệu chuẩn/kiểm tra phần cứng; ACK completed không thay bằng chứng cân.
- **D-18, người dùng xác nhận:** chọn tổng hợp theo giờ/ngày và khoảng thời gian trước; chưa thêm chỉnh lịch/khẩu phần trong đợt này.
- **D-19, người dùng xác nhận:** ngân sách khoảng 500.000đ, ưu tiên core; chuẩn bị list gửi người quen cơ khí/IoT để mua tuần sau. Chưa xác nhận công gia công/hàn có tính trong khoản này hay miễn phí.
- **D-20, người dùng nhắc lại:** session này vẫn là **Control**, chỉ điều phối và viết prompt cho Implement/Review (thêm vai nếu cần); không tự triển khai thay các session ngoài. Prompt UI đính kèm yêu cầu Stage 1 trước, người dùng chọn hướng rồi mới full implementation.
- **D-21, người dùng xác nhận 26/10:** cho phép Implement và Review làm tích hợp Node-RED thử nghiệm cô lập, giữ hai model DeepSeek/Muse. Cho phép runtime thử riêng, local dependency pin/cache, loopback port0 và temp userDir/DB; chưa cho phép import/sửa runtime người dùng, promote production hoặc tự chọn UI/cách cân.
- **D-22, người dùng xác nhận 27/10:** chọn **Hướng C — Warm Tech Hybrid** cho UI, dùng mặc định Q1–Q5 và ưu tiên bảng Lịch sử cân dễ đọc. Stage 2 static prototype + visual QA đã có tại prototypes/mypet-warm-tech-stage2/. Sau Review PASS WITH INFO + delta PROMOTE, **Port A đã promote production flow 3012a90f…**; Port B (source + range-rows) vẫn mở. Nguồn: STAGE2_UI_REPORT.md, PORTA_UI_REPORT.md, PORT_PLAN.md.
- **D-23, người dùng xác nhận 27/10 13:35:** slide và quay video **chưa cần bàn tới vội**; không coi là blocker hiện tại. Khi tiếp tục, ưu tiên Port B stage integration/promotion hoặc hardware/BOM; slide/video để sau. Hard stop 13:30 đã qua, không chạy thêm task mới.
- **D-24, người dùng xác nhận 27/10 13:44:** chọn **bước 2 (P3 polish bảng Lịch sử cân) trước**, Port B tính sau. Sau Review PASS WITH INFO, Control promote flow **ce146205…** lên production. Port B cũ (dựng trên 3012a90f) phải **rebase lên ce146205** trước khi migrate/promote.
- **D-25, người dùng xác nhận 27/10 14:20:** làm **Port B** tiếp — rebase lên ce146205, backup DB, migrate trên bản copy, Review xong mới promote. Đã promote flow **fb381b55…** (134 node) + module writer mới; DB production đã có cột `source` (2 hàng cũ NULL → "Không rõ").
- **D-26, người dùng xác nhận 27/10 15:00:** Wokwi CLI đã hết quota tháng và không có board thật, nên chấp thuận chạy **mock simulator** (`simulation/mock_esp32_local.py`) để có một cữ hoàn tất, **với điều kiện ghi rõ là mock** trong evidence; sau đó chuyển sang hardware/BOM. Hàng `mvqehjm0q12dj4` (completed, source manual) là **mock**, không phải bằng chứng firmware/servo/gram.
- **D-27, người dùng xác nhận 27/10 15:21:** thêm lệnh **nhận** cho bot Telegram (`/status`, `/feed`, kèm `/help`, `/id`) để nhắn là có phản hồi. Đã promote flow **9602245e…** (142 node) sau khi Review PASS WITH INFO và sửa TG-F1; allowlist chỉ chat đã cấu hình, chat lạ im lặng.
- Packet mới: `.agent/tasks/upgrade-mass-history-20261024/`. Các file prototype Control đã lỡ cho subagent tạo là thử nghiệm chưa duyệt; subagent đã được yêu cầu dừng. Không coi là dashboard triển khai hoặc hướng thiết kế được chấp thuận.

### Bổ sung 15/11/2026 — chuyển sang Claude Code

- **D-28, người dùng xác nhận 15/11:** chuẩn bị lại prompt và packet có các file Markdown nguồn,
  source of truth và tài liệu tham chiếu thực tế để tiếp quản trong Claude Code. Lựa chọn model:
  **Fable 5.2 với effort Medium**, đồng thời sử dụng **GPT 6.1 Sol/Terra** theo lựa chọn của người dùng.
  Đây là tên model người dùng cung cấp, chưa xác minh ID provider/gateway hoặc inference thực tế.
  Không còn ràng buộc chỉ dùng GPT của gói migration 11/11. Không tự gán model cố định cho từng vai
  hay đổi cấu hình global. Packet hiện hành: `docs/migration-claude-code-20261115/`.
  Việc chuẩn bị migration không thay đổi phân vai Control/Implement/Review hoặc xác nhận runtime,
  hardware/gram; các kết quả production bên dưới vẫn là evidence có ngày tháng.
- **D-29, người dùng xác nhận 15/11 (sáng):** Control **tự delegate** sang Implement/Review, không còn
  chờ người dùng chuyển prompt. Thay câu "Người dùng vẫn tự chuyển prompt" ở mục phân việc 24/10 bên dưới.
  Model người dùng cho phép: GPT 6.1 Sol/Terra (qua `codex exec`), Gemini 3.8 Flash (qua `agy`).
  Control chọn model/effort theo việc và ghi lại từng lượt chạy. Phân công mặc định của Control
  (chưa phải quy định cứng): Implement = `gpt-6.1-terra` effort high; Review = `gpt-6.1-sol` effort high,
  khác model với Implement để giữ độc lập; Gemini 3.8 Flash cho việc đọc/đối chiếu cơ học.
  ID lấy từ catalog/CLI trên máy ngày 15/11; model tự xưng tên không chứng minh backend.
  Người dùng cũng cho phép Control dùng subagent cho việc khảo sát/tra cứu.
  D-29 **không** nới cổng promote: deploy production, migration, Telegram/MQTT thật, lệnh cho ăn và
  phần cứng vẫn cần người dùng duyệt từng lần.
- **D-32, người dùng xác nhận 23/11:** dùng lại cả ba gói: GPT Plus (`codex exec`: `gpt-6.2-sol`, `gpt-6.1-terra`),
  Google Pro (`agy`: Gemini 4 Hydrogen/Neon/Argon), Claude Pro (subagent Opus 5.5/Sonnet). Người dùng xếp ngang hàng:
  GPT 6.2 Sol ≈ Opus 5.5 ≈ Gemini 4 Hydrogen (việc khó); GPT 6.1 Terra ≈ Sonnet (việc gọn). Control không tự làm hết
  mà delegate; Implement và Review nên khác hãng model. Thay D-31.
- **D-33, người dùng xác nhận 23/11:** chuyển broker sang **EMQX Cloud Serverless** (broker công khai, để ESP32 ở nhà
  bạn của người dùng kết nối qua internet) và DB sang **MongoDB Atlas free**. **Node-RED vẫn là nơi ghi DB** và giữ
  logic lệnh/chặn/ACK (không dùng EMQX rule engine). Lịch sử mức hạt gộp vào thiết kế Mongo (không làm bảng SQLite
  riêng). Control đã nói rõ: chỉ để test ESP32 với MQTT thì Mosquitto hiện tại đã đủ; lý do thật là broker công khai.
  Tài khoản EMQX Cloud và Atlas do người dùng tự tạo; mật khẩu không đi qua chat. Mosquitto + SQLite giữ làm
  phương án quay lại cho tới khi bản mới được promote và chạy ổn.
  **23/11 tiến độ:** Implement `gpt-6.2-sol` high → `work/emqx-mongo-20261123/flows-emqx-mongo.json`
  `934ab12c…`, 93 node (thêm 10, sửa 16 gồm `fn-build-cmd`, gỡ 29 node SQL); phụ thuộc `mongodb@6.20.0` + package
  Node-RED nội bộ. Review `gemini-4-hydrogen-high` (`REVIEW_EMQX_MONGO.md`): **PASS WITH INFO**, đủ điều kiện vào
  stage test, chưa được promote. Chạy song song base/candidate trong runtime Node-RED 5.0.8: 8/8. P1 EMQX-F1 ở
  **firmware** (`main.cpp:558`: servo mở rồi vòng lặp có thể chờ PUBACK) — chặn thử ESP32 thật tới khi sửa. Người dùng
  cân nhắc Mongo Docker local rồi quyết **giữ Atlas**; Control đã hướng dẫn tạo cluster M0, user `mypet_nodered`
  (readWrite trên `mypet_stage`), Network Access, file `mosquitto/private/atlas.env`. Đang sửa R2 (Sol, cùng phiên).
  **R2:** `work/emqx-mongo-20261123-r2/flows-emqx-mongo.json` `acb49284…` (so R1 chỉ đổi `s3-correlate`, `s3-template`);
  firmware sửa bằng `firmware/f1-feeding-loop.patch` (không đụng `firmware/` gốc). Control kiểm manifest 25/25.
  Review delta `gemini-4-hydrogen-high` (`REVIEW_EMQX_MONGO_R2.md`): **PASS WITH INFO, 0 P1**; F1 đóng (75/75 kiểm
  firmware host, bản cũ tái hiện lỗi). Còn P2 F3 (driver `mongodb` mới thử trên fake) và P3 nhỏ. **Được phép vào live
  stage test** với EMQX Cloud + Atlas + MOCK; chưa được promote. Chờ người dùng tạo Atlas và EMQX Cloud.
  **Atlas đã tạo (23/11):** project `IoT MyPet`, cluster `mypet-cluster` M0 AWS, host trong `mosquitto/private/atlas.env`,
  IP Access List chỉ một IP nhà người dùng (/32). Người dùng dán mật khẩu DB vào chat và **từ chối đổi** ("không lo bị lộ") — ghi
  nhận là rủi ro người dùng chấp nhận. Control ghi `mosquitto/private/atlas.env` (quyền 600). Kiểm kết nối từ laptop:
  ping ok, replica set `atlas-7ldv4z-shard-0`, transaction ok trên collection tạm đã xoá. User đang có role
  **`atlasAdmin@admin`** (rộng hơn thiết kế `readWrite@mypet_stage`); người dùng chưa thu hẹp.
  **EMQX Cloud đã tạo (28/11):** bản quốc tế `cloud-intl.emqx.com` (bản `emqx.com/zh` đòi số điện thoại Trung Quốc),
  project `iot-mypet`, deployment Serverless `mypet-broker` region asia-southeast1, user `feeder01` và `nodered` mỗi
  user 5 quyền theo bảng thiết kế; console báo đang ở chế độ blacklist. Control lưu `mosquitto/private/emqx.env` và CA
  DigiCert Global Root G2 (`emqxsl-ca.crt`), quyền 600. Kiểm từ laptop với payload probe vô hại: cả hai user kết nối
  TLS ok; feeder01 → telemetry → nodered đi qua; feeder01 publish `cmd` không tới; subscribe ngoài bảng (`#`,
  `other/*`, nodered subscribe `cmd`) bị từ chối. Chưa kiểm được publish lên topic ngoài bảng. **Mật khẩu cả hai user
  là chuỗi rất yếu** — Control khuyên đổi trước khi chạy máy thật vì `nodered` publish được `cmd`.
  **Phần cứng đã mua (28/11, người dùng thuật lại):** một người quen mua, lắp và test; gửi hai sketch Arduino
  (`Downloads/Code.zip`, `TestMQTT.zip`, Control chỉ đọc trong scratchpad, không chạy). `Code.ino`: servo qua driver
  **PCA9685** (I2C SDA21/SCL22, kênh 0, 0x40), HC-SR04 TRIG27/ECHO5, Wi-Fi, lệnh `feed` qua Serial; **lỗi: `loop()`
  gọi `servo_feed()` mỗi vòng nên xả liên tục**. `TestMQTT.ino`: EMQX tự host trong LAN (`192.168.1.x:1883`, không
  TLS), topic `esp32/ultrasonic`, `esp32/led`, HC-SR04 **TRIG5/ECHO27** (ngược với `Code.ino`). Firmware dự án dùng
  servo trực tiếp GPIO23, TRIG18/ECHO19, nút 27 → phải chuyển sang PCA9685 và đổi chân theo dây thật. Người quen chia
  5 giai đoạn (ESP32 → MQTT/EMQX → Node-RED → MongoDB → hoàn thiện lỗi). Chưa có evidence phần cứng trong repo;
  chờ ảnh phần cứng.
  **Ảnh phần cứng (28/11, Control nhận diện từ ảnh, chưa đo):** ESP32 DevKit 38 chân cổng USB-C; driver PCA9685 16
  kênh (cầu đấu xanh cho nguồn servo, tụ lọc); servo **MG90S** (servo nhỏ, không phải MG996R như đoán 15/11); HC-SR04;
  module nguồn **HW-131** (loại MB102, ổn áp tuyến tính 5 V/3,3 V); adapter **9 V 3 A** đầu DC 5,5×2,5 mm; hai điện trở
  trên board đục lỗ (có thể là cầu chia ECHO, chưa xác nhận); dây dupont. Chưa thấy HX711/loadcell, chưa thấy cơ khí
  thùng/cửa xả. Chưa xác nhận chân thật và cách cấp nguồn cho PCA9685 V+.
  **Dò chân trên phần cứng thật (29/11, Control, người dùng cắm USB và adapter):** Mac nhận chip CP2102 ở
  `/dev/cu.usbserial-0001`; PlatformIO 6.2.0 cài qua Homebrew. Nạp `firmware/tools/pin_check` (chỉ đọc, không gửi
  lệnh servo) thay cho `Code.ino`. Kết quả: **PCA9685 trả lời ở 0x40 trên SDA21/SCL22** ✅. **HC-SR04 không có xung
  ECHO** ở cả 3 cặp nghi ngờ và ở mọi cặp trong 14 chân TRIG × 18 chân ECHO an toàn, kể cả khi HW-131 có điện (đèn
  xanh sáng). Ảnh cho thấy hai điện trở nằm rời trên board → giả thuyết: cầu chia ECHO chưa được hàn, HC-SR04 chưa
  nối vào ESP32. Chưa xác nhận.
  **Đã tìm ra (29/11):** nguyên nhân là dây Trig (trắng) bung khỏi chân cảm biến; người dùng quấn lại tạm (chưa hàn).
  Quét lại: **HC-SR04 TRIG = GPIO27, ECHO = GPIO5** (khớp `Code.ino`). `firmware/tools/sonar_live` đo liên tục 20 giây:
  75/75 mẫu hợp lệ, 9,1–245,5 cm, thay đổi theo tay người dùng. HC-SR04 bản "v1.0" có nhãn Rx/Tx/SCL/SDA; ECHO đang
  vào thẳng GPIO5 (chưa có cầu chia, chưa đo được mức điện áp ECHO vì không có đồng hồ). Chưa thử servo qua PCA9685.
  **Servo đã quay thật (29/11, người dùng duyệt "Sẵn sàng, quay đi"):** `firmware/tools/servo_once` (ghi thẳng thanh ghi
  PCA9685, 50 Hz, kênh 0, 500–2500 µs; không phát xung khi khởi động, chỉ chạy khi nhận lệnh Serial). Một lệnh: 0° →
  90° (1 s) → 0° → thả. Log ESP32 đủ các bước; **người dùng quan sát servo mở 90° rồi đóng 90°**, không báo bất thường.
  Chưa có cơ khí cửa xả/thùng hạt, chưa có hạt → không phải bằng chứng hạt rơi hay gram.
  **Port firmware + chạy thật qua đêm (02–03/12, người dùng cho phép "tạo file rồi làm luôn", rút adapter servo):**
  Implement Sonnet → `work/fw-port-20261202/` (2 bản vá EMQX/F1 + PCA9685 + chân 27/5, nút 25/26). Review
  `ocx-kimi-k3` qua proxy opencodex: PASS WITH INFO, P2-01 cổng có thể kẹt mở khi I2C lỗi — **danh tính model của
  lượt này không xác minh được** (người dùng không có gói Kimi; agent `ocx-*` do opencodex tự sinh 21/11), chỉ coi là
  gợi ý. FIX1 Sonnet → `work/fw-port-20261202-r2/` (manifest sha `b7524c3d…`, 118/118 test host). Review Opus
  (`REVIEW_FW_PORT_R2.md`): **PASS WITH INFO, 0 P1/P2**, 6 P3; được nạp cho bench có người xem; demo 05/12 có điều
  kiện sau bench. Lượt DeepSeek V4.1 Flash Free qua `pi` không cho ra kết quả. Trên board thật (chỉ USB, **servo
  không có điện**): r1 rồi r2 đều **vào Wi-Fi, kết nối EMQX Cloud TLS, NTP synced**, telemetry IDLE, PCA9685 trả lời.
  `secrets.h`/`ca_cert.h` chỉ nằm local, gitignored. **Board hiện chạy r2 và online trên EMQX.**
  **Stage test EMQX + Atlas với MOCK (02/12 23:20–23:30):** container `mypet-stage-nodered` (cổng 1881, volume
  `mypet_stage_data` chép từ production, **bỏ** `flows_cred.json`/SQLite/Telegram env), flow R2 `acb49284…`, driver
  `mongodb` cài từ package nội bộ, DB `mypet_stage`. ESP32 thật được nạp sonar_live (rời EMQX) trong lúc test. Kết
  quả: bấm "Cho Mun ăn ngay" → MOCK → ACK completed, Atlas ghi `commands` status completed, `provenance: MOCK`;
  bấm đúp → đúng 1 lệnh; kill MOCK → LWT → dashboard "Máy đang mất kết nối", nút khóa; kill MOCK giữa chu kỳ → Atlas
  `status: timeout`, dashboard "Chưa rõ kết quả". **Chưa test lại** lớp chặn phía server khi lách giao diện (Angular
  debug tắt); lịch 07:00/18:00 chưa chạy thật trên stage. Stage đã dừng sau test. Flow `flow_01` cũ subscribe
  `test.mosquitto.org` (chỉ nghe topic thời tiết, có từ trước, cả production).
  **Bench thật 03/12 (người dùng có mặt):** ESP32 chạy firmware r2 qua EMQX, stage ở device mode (journal
  `/data/journal-device`). Người dùng **tận mắt thấy** servo quay 0→90→0 khi bấm cho ăn; ACK completed, Atlas ghi
  không có nhãn MOCK (requestId `mx7o5rof0wlkd9`, `mx7oeh51ik43dn`). Rút hết nguồn → LWT "Mất kết nối". Mức ≤ 5 % chặn
  nút. **Chỉ cắm USB là đủ chạy cả servo** (người dùng quan sát); chỉ cắm adapter thì ESP32 vẫn online nhưng cảm biến báo
  không hợp lệ ("Hạt chưa rõ"), nguyên nhân chưa rõ (chờ ảnh đi dây). Flow r3 sửa toast `[object Object]` (đã lên stage).
  Chưa đo gram (chưa có cân). Hero 100 % vs thẻ 89.1 % là lỗi giao diện cũ, đã thay bằng A2.
  **Redesign A2 + chạy qua đêm (03→04/12, người dùng cho phép delegate, push, treo máy):** người dùng chọn mẫu A2 "Sân
  khấu máy" và thêm yêu cầu (DESIGN.md §7). ESP32 rút, stage chuyển **MOCK** (mock Python) cả đêm. Implement Sonnet →
  Review Opus (PASS WITH FIXES) → FIX1 → Review (PASS WITH INFO) → FIX2 (chặn tin "chào" giả, giới hạn socket) → Review R3.
  Kết quả trên stage 1881: harness 69/69, E2E live 6/6 (MOCK, mỗi lần chạy 1 lệnh cho ăn tới mock). Thêm tab "Kỹ thuật".
  Firmware r3 (rssi, heapFree, chipTempC, fw) **chưa flash**: 133/133 test host, Opus PASS WITH INFO, được flash có giám
  sát. Đã push `ca85ab8`, `c26b892` lên GitHub. **Chưa production.** Stage hiện chạy MOCK; trước khi nối ESP32 thật phải
  chuyển lại device mode. Báo cáo: `evidence/dashboard-a2-20261204/BAO_CAO_SANG_04-12.md`.
  **Bench r3 sáng 04/12 (người dùng có mặt, chỉ USB):** flash r3 từ `work/fw-port-20261203-r3/` (manifest khớp,
  secrets local chép vào bản build ở scratchpad, Flash 71.5 %), hash verified. Board vào Wi-Fi, NTP synced, EMQX
  connected. Mock tắt; stage tạo lại ở **device mode** (`/data/journal-device`, flow A2 `b700516a…`); container MOCK cũ
  giữ tên `mypet-stage-nodered-mock-old` để rollback. Telemetry có `fw` r3-20261203, `rssi` −53/−54, `heapFree` ~200 KB,
  `chipTempC` 51.7 → 52.2 (không kẹt 53.3). Lúc đầu cảm biến đo 247 cm → 0 %, guard chặn đúng; người dùng chỉnh lại →
  2.1 cm / 100 %. Bấm "Cho Mun ăn ngay" một lần: `mx8i9vleg7kb4r` manual **completed** sau 1.2 s, event
  feed_completed, Atlas ghi ok, state về IDLE. Người dùng **tận mắt thấy servo quay rồi cổng đóng** (04/12). Chưa đo gram.
  **04/12 12:09 — ĐÃ PROMOTE A2** theo duyệt của người dùng ("Đồng ý promote", DB "Dùng chung mypet_stage").
  Production `iot-nodered` (127.0.0.1:1880) chuyển từ broker local/SQLite sang EMQX Cloud + Atlas: flow `605ad400…` →
  `b700516a…`, chép module Mongo từ volume stage, journal `/data/journal-prod` (700), env cloud + Telegram giữ nguyên,
  client id `iotmypet27-nodered-prod`. Backup `/Users/khoado/IoT_MyPet_backups/a2-prod-*`; container cũ giữ tên
  `iot-nodered-pre-a2`. Kiểm: `/ui` 200, `/settings` 401, EMQX connected, history ready, máy online r3, guard "Sẵn sàng".
  Stage đã tắt để chỉ production ra lệnh cho feeder01. Chưa cho ăn trên production (người dùng đi ngủ). Lịch 18:00
  sẽ phát lệnh thật tới ESP32. Evidence `evidence/dashboard-a2-20261204/CONTROL_A2_PROMOTION.json`.
  **04/12 15:44 — ĐÃ PROMOTE FIX3 + FIX4** theo duyệt của người dùng ("Đồng ý promote"). FIX3: 65 tooltip giải thích
  chỉ số trang Kỹ thuật (ngưỡng lấy từ firmware r3/flow), `timeSync` đọc từ ack. FIX4: flow chia 4 khu (MyPet) + 2 khu
  (History), 22 link out/16 link in thay 25 dây chéo khu, build tự xếp và báo lỗi nếu node không thuộc khu nào. Implement
  Sonnet, Review Opus `REVIEW_A2_R4.md` **PASS** (0 P0–P2, 6 P3), harness 84/84, kiểm độc lập 97/97 cạnh tương đương.
  Production `b700516a…` → `858147db…`, backup `/Users/khoado/IoT_MyPet_backups/a2-fix34-prod-*`. Kiểm sau promote:
  `/ui` 200, `/settings` 401, EMQX + Atlas sẵn sàng, telemetry qua link node về dashboard, máy online, guard sẵn sàng.
  Stage chạy device mode song song bị bộ phân loại an toàn chặn (production đang điều khiển máy) → chỉ kiểm tooltip trên
  Node-RED tạm không có cloud. Chưa có lệnh cho ăn nào chạy qua flow mới tại thời điểm ghi.
  P3 mới: ô `timeSync` trang Kỹ thuật đọc từ telemetry nhưng firmware chỉ gửi trong status/ack → luôn "Chưa có dữ liệu".
  **04/12 16:00–16:45 — Đối chiếu đề tài 27 + bổ sung theo yêu cầu người dùng** (bỏ qua video và báo cáo/slide theo lời
  người dùng). Telegram hôm nay im vì chưa có cữ nào qua production mới (cữ bench sáng chạy trên stage không có env
  Telegram; production cũ trước 12:09 trỏ broker nội bộ đã tắt). Mới: `docs/KIEN_TRUC_4_TANG_HIEN_TAI.md` (4 tầng,
  topic MQTT + payload mẫu, luật, đấu dây thật, ghi chú trung thực), ảnh `08-kien-truc-4-tang.png`, ảnh Wokwi 07 chụp
  lại theo chân mới. Wokwi `simulation/wokwi_v3_emqx/` (người dùng chọn: dùng chung user EMQX của ESP32, đóng vai
  feeder01, rút máy thật khi demo): Implement Sonnet, Review Opus `REVIEW_WOKWI_EMQX.md` **PASS** (0 P0–P2, 6 P3; Control
  sửa 3 P3 ở README/comment). Control thử trên wokwi.com với host giả: build OK, Wi-Fi + NTP OK, MQTT lỗi sạch rồi thử
  lại; host không phân giải được thì assert + reboot. **Chưa chạy với EMQX thật** (cần người dùng dán tài khoản).
  **17:20–17:30 — WOKWI E2E VỚI EMQX THẬT PASS (người dùng có mặt, ESP32 thật đã rút USB):** người dùng dán tài khoản
  vào editor Wokwi; `mqtt connected`, `ntp synced`; production thấy `fw r3-20261203-wokwi`, online, guard sẵn sàng.
  4 lệnh đầu bị `rejected expired`: Wokwi chạy ~55 % tốc độ thật, đồng hồ máy ảo trễ so với giờ thật → lệnh như "đến từ
  tương lai" > 5 s. Control vá **chỉ bản SIM** (`dispatchMqttCommand`, lệnh đi trước đồng hồ ảo ≤ 2 h coi là vừa gửi),
  build pio OK; chạy lại: "SIM clock behind wall clock by 96 s", ACK accepted → servo ảo mở/đóng → ACK completed
  (`mx8ucoxqm6v2bb`), người dùng thấy servo trên web. Review Opus `REVIEW_WOKWI_CLOCK.md` **PASS WITH FIXES** (0 P0/P1; P2: trong SIM, TTL không loại lệnh trẻ hơn độ trễ đồng hồ — đã ghi rõ ở comment + README; P3 đề xuất `sntp_set_sync_interval` chưa thử trên Wokwi). Đường mạch thật không đổi (so sánh disassembly). Người dùng bảo "cứ sửa": Control thêm `esp_sntp_set_sync_interval(15000)` (chỉ SIM, gọi 1 lần trước `configTime`) và hạ cửa sổ nới xuống 10 phút; build pio 2 đường OK; thử wokwi.com (host giả): không assert, đồng hồ ảo trễ ≤ ~4 s. Bản này chưa Review riêng, chưa chạy lại với EMQX thật.
  **18:00 — CỮ THEO LỊCH ĐẦU TIÊN QUA FLOW MỚI TRÊN MÁY THẬT:** `mx8vgm8h9gei7a` schedule → máy nhận 1,2 s → `completed`
  1,3 s, Atlas ghi ok (thêm `mx8v6dx6zwjpt8` manual 17:52 completed). Người dùng đi vắng, **không ai quan sát servo**;
  ACK chỉ chứng minh chu kỳ firmware + PCA9685 nhận lệnh. Ngay trong chu kỳ đó HC-SR04 mất tín hiệu (ACK đã mang state
  FAULT, distance null), vẫn FAULT sau 6 phút; guard khoá cho ăn đúng thiết kế. Giả thuyết chính: dây TRIG (trắng, chỉ
  quấn tạm từ 29/11) bung do rung servo; khác: vật chắn đổ/sát < 2 cm, sụt áp. Người dùng sẽ kiểm tra dây tối 04/12. Người dùng cho biết (04/12): báo cáo Word và slide PPT do bạn cùng nhóm làm, không phải việc của Control. Lưu ý demo: tab Wokwi phải
  luôn hiển thị (bị ẩn là mô phỏng dừng → dashboard "Mất kết nối"). Sau chạy Control xoá tài khoản khỏi editor và dừng mô phỏng.
  **~21:58 04/12 — hết FAULT, thử lại có người xem:** người dùng kiểm dây TRIG trắng thấy bình thường; nguyên nhân theo
  người dùng: servo bị đặt nằm xuống nên kẹt không xoay (giả thuyết dây lỏng chưa được xác nhận). Dashboard: Đã kết nối,
  92 %, guard mở. Control bấm "Cho Mun ăn ngay" một lần: `mx93zb9g2cthim` manual → accepted 1,3 s → `completed` ok,
  Atlas ghi; **người dùng tận mắt thấy servo quay** (quan sát thủ công, không phải gam). Không có FAULT sau lệnh.
  **23:00 04/12 — FIX5 LỊCH TỰ ĐẶT ĐÃ PROMOTE** (người dùng: "Đồng ý promote"). Người dùng yêu cầu chủ tự quyết số cữ
  và giờ từng cữ. Sonnet implement (`.agent/tasks/schedule-editor-20261204/IMPLEMENT_SCHEDULE.md`), Opus review
  `REVIEW_SCHEDULE.md` **PASS WITH FIXES**, 0 P0/P1; P2-1 (ghi file lỗi vẫn báo đã lưu) + P3-3 sửa ở FIX5b; HARNESS 112/112.
  Stage e2e không chạy vì stage nối ESP32 thật (device mode). Thay 2 cron 07:00/18:00 bằng tick 15 s đọc
  `/data/mypet-schedule.json` (1–8 cữ, cách ≥ 30 phút, mặc định 07:00/18:00, khoá chống trùng `ngày giờ`, không chạy
  bù); dashboard "Sửa lịch", Telegram `/lich`, thẻ lịch trên Kỹ thuật; lịch sử chấm theo phiên bản lịch có hiệu lực.
  Guard/persist/ACK `fn-build-cmd` không đổi. Production flow `858147db…` → `c804399b…`; backup
  `/Users/khoado/IoT_MyPet_backups/fix5-prod-20261204-230016/`, rollback `work/ui-a2-20261203/evidence/flows-a2-pre-fix5.json`.
  Kiểm sau promote: `/ui` 200, `/settings` 401, EMQX connected, máy online 92 %. Thử thật có người xem: thêm cữ 23:03 →
  `mx96aeaif6iz2k` schedule completed, **đúng 1 lệnh** trong phút đó; dời thành 23:13 → `mx96n9cweh8wu1` schedule
  completed, **người dùng thấy servo quay**; rồi trả lịch về 07:00/18:00. Lỗi Telegram "no response" chỉ 1 lần lúc
  khởi động lại. Lưu ý demo (review P3-2): dời cữ vừa chạy sang phút sau sẽ cho ăn thêm một lần.
- **D-35, người dùng xác nhận 03/12 tối:** chọn layout **A2 "Sân khấu máy"**; máy chỉ mô phỏng, không ghi tên linh kiện;
  bảng lịch sử rõ; biểu đồ có tooltip; thêm tính năng cho chủ; trang dev thành route riêng, chỉ hiện thông số phần cứng
  hiện có (không mua cảm biến mới). Cho phép push GitHub và treo máy làm qua đêm, để máy chạy khi xong.
- **D-34, người dùng xác nhận 02/12:** Codex và Gemini hết quota; thêm **DeepSeek V4.1 Flash Free** (OpenCode Zen qua
  `pi -p --model opencode-zen/deepseek-v4.1-flash-free`). Phân vai: model yếu/free làm **Implement việc gọn, ít rủi ro**;
  Sonnet làm Implement chạm an toàn (servo, đường lệnh); **Opus review**. Không dùng agent `ocx-*` (proxy opencodex,
  nguồn gốc model không xác minh). Model free chỉ nhận bản sao đã lọc, không secrets. Chưa mua gói Mistral.
- **D-31, người dùng xác nhận 17/11:** từ nay Control chỉ delegate cho **model Claude** (subagent), chọn theo độ
  phức tạp: Opus cho việc phức tạp hoặc chạm đường an toàn (sửa flow, đường lệnh cho ăn, Review các việc đó),
  Sonnet cho việc gọn hoặc cơ học (sửa chữ, khảo sát, chụp ảnh, cập nhật tài liệu). Không dùng GPT 6.1 Sol/Terra
  hay Gemini 3.8 Flash cho tới khi người dùng nói lại. Implement và Review vẫn là hai subagent riêng, ngữ cảnh
  riêng. Thay phần chọn model của D-29; cổng promote của D-29 giữ nguyên.
- **D-30, người dùng xác nhận 15/11 (trưa):** đổi ưu tiên sang **phần mềm trước**. Phần cứng chỉ là
  điểm cộng, tạm gác cho tới khi người dùng mở lại (thay thứ tự "core hardware trước" trước đây; khi làm
  lại vẫn core → cân → vỏ). Việc phần mềm hiện tại là **redesign dashboard**:
  - Người xem hiện tại là người dùng trong vai dev; end user còn xa. Thuật ngữ kỹ thuật (seq, uptime,
    retained, stale, lệnh chưa rõ kết quả) gom vào một khu kiểu "bảng dev/console", thu gọn mặc định.
  - **Laptop là chính**, web responsive xem được trên trình duyệt mobile; app native (Swift/Kotlin/Flutter)
    là tương lai xa, không thuộc phạm vi.
  - Không cần bám sát prototype Stage 2; Control đề xuất hướng thị giác, người dùng duyệt. Nguồn tham khảo
    người dùng đưa: refero.design, mobbin.com, land-book.com (UI/UX); motion-primitives.com, animate-ui.com,
    reactbits.dev, motion.dev/examples (motion).
  - D-22 (Warm Tech Hybrid) là hướng đã duyệt ngày 27/10; hướng mới chỉ thay D-22 khi người dùng duyệt
    prototype mới. Chưa duyệt gì ở thời điểm ghi.

### Phân việc sau checkpoint A — người dùng xác nhận 24/10

Control đảm nhiệm tra cứu web, kiểm chứng nguồn chính thức/giá linh kiện và tổng hợp quyết định. Implement tập trung code/config/flow và bằng chứng chạy trên máy; Review kiểm độc lập, không cần lặp lại toàn bộ tìm kiếm. Người dùng vẫn tự chuyển prompt giữa các session ngoài. Checkpoint A đã nhận; chưa đồng nghĩa Review đạt hoặc UI được duyệt. Ghi chú tra cứu Control được lưu riêng, không sửa âm thầm tài liệu đã băm của Implement.

## 3. Trạng thái thực thi đến thời điểm cập nhật

### 2026-11-16 11:30 — Stage 3 (mèo Mun) duyệt hướng, bắt đầu port

- Người dùng: mèo tên **Mun**, ảnh gửi sau. Bản mẫu tĩnh `prototypes/mypet-stage3/index.html` (artifact riêng tư
  P5Bvp7wuwLgEgFBVbzU4Fr, phiên bản 4) qua ba vòng góp ý; vòng hoàn thiện do Codex `gpt-6.1-terra` làm, Control
  soi ảnh desktop 1440 và mobile 390. Chưa soi bằng ảnh: nền tối, mất kết nối, chưa có cân, 30 ngày, hạt rơi.
- Người dùng chọn **port lên Node-RED** (16/11). Implement `gpt-6.1-terra` high theo
  `IMPLEMENT_UI_STAGE3_PROMPT.md`, base là candidate datefix r2 `6ba212c4…` (chưa promote), thư mục
  `work/ui-stage3-20261116/`. Nếu promote thì r2 và Stage 3 lên cùng nhau. Review sẽ là `gpt-6.1-sol`.
- Ý tưởng tương lai người dùng nêu, chưa vào phạm vi: cân dưới chén để mô hình chén phản ánh thật; camera.
- **12:30 cập nhật:** Implement Terra qua bốn vòng sửa theo kiểm preview của Control; candidate
  `work/ui-stage3-20261116/flows-stage3.json` `3eeb7ce9…`, 111 node (thêm 9, sửa 15, gỡ 42). Review Sol dừng vì
  hết hạn mức GPT (mở lại 17:37); người dùng cho dùng Claude, Review chạy bằng subagent Claude độc lập
  (`REVIEW_UI_STAGE3.md`): **FAIL**, không có P1. P2: S3-R1 batch lịch sử 30 s đẩy trạng thái rỗng làm trang
  chớp; S3-R2 ghép lần bấm với lệnh bằng đồng hồ trình duyệt, có thể nhận nhầm lệnh Telegram là "Đã cho ăn".
  Đạt: lệnh cho ăn gửi đúng như nút cũ, chặn bấm đôi/mất kết nối vẫn ở `fn-build-cmd`, resolve đúng, Telegram/
  SQL/MQTT/lịch giống base từng byte, DATEFIX-F2 không còn áp dụng. Sửa tiếp theo `IMPLEMENT_UI_STAGE3_FIX4.md`.
  Production vẫn `9602245e…`.
- **17/11 cập nhật (D-31, chỉ Claude):** Implement vòng năm bằng subagent Opus: `work/ui-stage3-20261116-r2/`
  `b9fad7c8346d164bb619c1589a2785d939e1fd1adfacaf6de6ce9f184fd99ddc`, 112 node (so base: thêm 10, sửa 15, gỡ 42).
  S3-R2 giải bằng token phía trang + `_msgid` qua node `s3-correlate`; code `fn-build-cmd` giữ nguyên, chỉ thêm
  một dây ở output 2 (base chỉ nối `dbg-cmd`). Control kiểm manifest 34/34. Review độc lập subagent Opus khác
  (`REVIEW_UI_STAGE3_R2.md`): **PASS WITH INFO**, không P1/P2; chạy base và candidate song song trong runtime
  Node-RED 5.0.8 thật, 8/8 kịch bản khớp lệnh, Telegram, pending, history. P3 còn mở: `rejected_after_timeout`
  nên hiện "Lỡ bữa"/"Máy không cho ăn" thay "Chưa rõ kết quả"; mobile 390 px có thể cuộn bên trong khung.
  Chưa chứng minh: render dashboard 3.6.6 thật, SQL/MQTT/thiết bị/Telegram thật, nghiệm thu tay. Chưa promote.
- **17/11 11:10 — ĐÃ PROMOTE** theo duyệt của người dùng ("Promote ngay"). Production flow `9602245e…` →
  `b9fad7c8…` (gồm luôn DATEFIX r2). Writer `68e75261…` và schema không đổi. Backup
  `/Users/khoado/IoT_MyPet_backups/ui-stage3-20261117-111006`. Kiểm: hash khớp, `/ui` 200, `/settings` 401,
  broker kết nối, SQLite mở, batch lịch sử 1–3 complete. Desktop 1440 hiển thị đúng thiết kế với dữ liệu thật
  (thiết bị offline, không có cữ từ 27/10). **Mobile 390 trên dashboard thật bị cắt bên phải** → slice sửa sau.
  Evidence `evidence/CONTROL_UI_STAGE3_PROMOTION.json`, ảnh `evidence/dashboard-20261117/`. Sau kiểm, Control tắt
  lại hai container như trạng thái trước đó.
- **17/11 13:00 — sửa mobile (R3), chưa promote.** Người dùng: "Sửa ngay". Implement subagent Opus:
  `work/ui-stage3-20261117-r3/flows-stage3.json` `605ad400…`, chỉ đổi `s3-theme.format`, `s3-template.format`,
  `s3-history.func` (Control diff xác nhận). Nguyên nhân: nhóm 24 cột của dashboard 3.6.6 rộng cố định 1290 px.
  Review subagent Opus khác (`REVIEW_UI_STAGE3_R3.md`): **PASS WITH INFO** cho candidate. **Sự cố quy trình:**
  khi chạy lại test, Review ghi đè 8 file trong `work/ui-stage3-20261116-r2/` (qua symlink); Control xác nhận
  manifest R2 hỏng 8/34, `flows-stage3.json` ở đó giờ là `605ad400…`. Production trong volume không bị ảnh hưởng.
  Bản sạch đã kiểm manifest: `/private/tmp/claude-501/rev-stage3-r2-1794887555/w/ui-stage3-20261116-r2/`; bản
  `b9fad7c8…` cũng còn ở `work/ui-stage3-20261117-r3/source-flow.json` và backup. Chờ người dùng duyệt khôi phục.
- **17/11 12:59 — ĐÃ KHÔI PHỤC VÀ PROMOTE R3** theo duyệt của người dùng ("Khôi phục rồi promote"). Khôi phục 8 file
  r2 từ bản sạch, manifest 34/34. Production `b9fad7c8…` → `605ad400…`; backup
  `/Users/khoado/IoT_MyPet_backups/ui-stage3-r3-20261117-125948`. Kiểm: hash, `/ui` 200, `/settings` 401, broker,
  SQLite, batch complete. Mobile 390 trên dashboard thật: không còn phần tử tràn; desktop không đổi. Evidence
  `evidence/CONTROL_UI_STAGE3_R3_PROMOTION.json`. Hai container tắt lại sau kiểm. Quy tắc mới cho prompt Review:
  làm trên bản chép thật trong thư mục tạm, không dùng symlink trỏ vào `work/`.
- **17/11 13:15 — vòng lệnh MOCK đầu tiên trên giao diện Mun.** Người dùng duyệt chạy MOCK và cho Claude dùng mật
  khẩu feeder01 từ `mosquitto/private/demo-credentials.txt` (truyền qua biến môi trường, không in ra; ngoại lệ một lần
  cho quy tắc không đọc `mosquitto/private/`). Control bấm "Cho Mun ăn ngay": lệnh `mwkats6v09vujl` (manual) → MOCK
  ACK completed → ba bước sáng đủ → DB `completed`, `dispensed_g` NULL, `not_reported` → lịch hôm nay có dấu cho ăn
  thêm. Evidence `evidence/MOCK_FEED_STAGE3_20261117.json`. Hàng này là **MOCK**, không chứng minh firmware, servo,
  hạt rơi hay gram. Đã tắt MOCK và hai container.

### 2026-11-15 10:20 — Slice UI DATEFIX: Control delegate theo D-29, Review r2 PASS WITH INFO, CHƯA promote

- **Kênh/model từng lượt** (đọc từ header log CLI, không phải model tự xưng; log ở
  `.agent/tasks/upgrade-mass-history-20261024/runs/`): Implement r1 và r2 = `gpt-6.1-terra` effort high
  (`codex exec`, sandbox workspace-write); Review r1 và r2 = `gpt-6.1-sol` effort high; đối chiếu
  Telegram = `gemini-3.8-flash-high` (`agy --print`, mode plan, chỉ đọc).
- **r1** `work/ui-datefix-20261115/flows-datefix.json` `599cb278…`, 144 node. Review r1
  (`REVIEW_UI_DATEFIX.md`): **FAIL** vì DATEFIX-F1 (P2): placeholder toàn dòng che `sensor_fault` khi
  `levelPct` null và che `state` khi thiếu metadata. Nguyên nhân gốc: câu chữ mơ hồ trong prompt Control.
- **r2** `work/ui-datefix-20261115-r2/flows-datefix-r2.json`
  `6ba212c403125ff8e2ab1b7f2e3c85711ba9547a44476a2d1e84ba9215d01271`, 144 node. Delta so với base
  `9602245e…`: thêm `inject-hist-vn-today`, `fn-hist-vn-today`; sửa `text-event`, `text-status`,
  `fn-resolve-options`. Control kiểm: manifest 6/6, base khớp, r1 còn nguyên, r2 khác r1 đúng hai node.
  Review r2 (`REVIEW_UI_DATEFIX_R2.md`): **PASS WITH INFO**, F1 đóng bằng `$parse` AngularJS 1.8.3 lấy từ
  gói dashboard 3.6.6 trong cache npm (46/46), 139 node ngoài delta giống base từng byte.
- **Còn mở:** DATEFIX-F2 (P3, có sẵn từ base): `hist-ui-tick` 30 giây gọi `fn-hist-query` xóa
  `histRangeActive` và quay về 7 ngày, nên default nửa đêm có thể thay ngày đã chọn; chờ người dùng quyết
  chấp nhận hay mở slice riêng. DATEFIX-R2-INFO1 (P3): test Implement dùng VM JavaScript, bỏ lọt cú pháp
  không hợp AngularJS.
- **Chưa chứng minh:** Node-RED/scheduler/trình duyệt thật, nửa đêm VN thật, gõ ngày bằng tay, TZ runtime
  (UTC là kiểm của Control ngày 15/11), mọi thứ cần thiết bị. Không có MANUAL_PASS.
- **Production không đổi:** flow vẫn `9602245e…`, hai container vẫn dừng. Promote `6ba212c4…` (flow-only,
  writer/schema giữ nguyên) chờ người dùng duyệt.
- **Telegram `ccc28b37…` vs `9602245e…`:** file `ccc28b37…` không còn trong workspace (bị build ghi đè),
  không diff được; theo tài liệu delta gồm TG-F1/F2/F3 ở `tg-poll`, `tg-getupdates`, `tg-dispatch`
  (chưa kiểm chứng). Quan sát "bản production thiếu Review delta" vẫn mở.

### 2026-11-15 01:10 — Control (Claude Code) tiếp quản, kiểm runtime read-only, xem dashboard

- **Tiếp quản:** packet `docs/migration-claude-code-20261115/` khớp `MANIFEST.sha256` 305/305. Root vẫn
  không phải Git repo.
- **So hash trong volume (container đang dừng, `docker cp`, không khởi động):** `/data/flows.json` =
  `9602245e…` (142 node, đủ 8 node `tg-*`); `/data/nodes/mypet-history-writer.js` = `68e75261…`;
  `/data/mypet/history.sqlite` integrity ok, **5 commands / 5 cycles**, đúng 5 request id trong
  `evidence/MOCK_MANUAL_ROW_20261027.json`. Hai container có `FinishedAt` 30/10 (UTC), tức đã có lần chạy
  sau evidence 27/10 mà nội dung không đổi.
- **Xem dashboard (người dùng cho phép "bật, xem rồi tắt"):** `docker start` broker rồi Node-RED lúc 01:08;
  broker healthy, "Started flows", MQTT TLS connected `iotmypet27-nodered-02`, history batch complete,
  `/ui` 200, `/settings` 401. Tab MyPet (`/ui/#!/1`) render đúng hướng C ở 1440 và 375 px (không tràn ngang);
  "Chưa kết nối thiết bị", 80% gắn nhãn bản lưu retained/chưa cập nhật, hai nút cho ăn bị khoá. Không bấm
  cho ăn, không gửi lệnh Telegram, không publish MQTT. Tắt bằng `docker stop --timeout 30`: Node-RED exit 143,
  broker exit 0, flow sau khi tắt vẫn `9602245e…`.
- **Quan sát Control, chưa Review:**
  - Ô `ui-hist-from`/`ui-hist-to` mặc định 14/11 khi giờ VN là 15/11 01:09. Nguyên nhân đọc từ source
    node-red-dashboard 3.6.6: `ddd: new Date().setUTCHours(0,0,0,0)`, tính theo UTC và chỉ một lần lúc flow
    start. Hiển thị lệch, dữ liệu DB không sai.
  - Telegram poll lỗi 502 hai lần trong ~2,5 phút, flow backoff 15 s; chưa rõ nguyên nhân.
  - Config cũ `test.mosquitto.org:1883` vẫn tự kết nối mỗi lần start; tab `Env` đứng trước tab MyPet.
  - Chữ thô khi chưa có thiết bị: "(lvl )", "(uptime s, seq )", "unknown: khong co lenh nao…".
  - `REVIEW_TELEGRAM.md` ghim `ccc28b37…`, production là `9602245e…` sau sửa TG-F1: chưa có delta Review.
- **Chưa chứng minh:** bảng "Từng cữ" hiển thị 5 hàng 27/10 trong lượt này (ô ngày không nhận ngày gõ bằng
  công cụ tự động; chưa rõ do công cụ hay do UI); vòng `/status` Telegram thật; mọi thứ cần thiết bị.
- **Handoff đã soạn, chưa gửi, chưa có kết quả:** `IMPLEMENT_UI_DATEFIX_PROMPT.md` và
  `REVIEW_UI_DATEFIX_PROMPT.md` trong `.agent/tasks/upgrade-mass-history-20261024/`; thư mục làm việc dự kiến
  `work/ui-datefix-20261115/`. Người dùng tự chuyển prompt.
- **Linh kiện, người dùng thuật lại 15/11 (chưa đo/kiểm):** đã có ESP32 và servo 180°; ảnh từ bạn của người
  dùng còn cho thấy HC-SR04, breadboard, mạch nguồn breadboard kiểu MB102 và một mạch chưa xác định. Adapter
  chưa rõ điện áp; người dùng sẽ hỏi lại. Chưa quyết định mua mạch giảm áp. Không phải bằng chứng lắp/chạy.

### 2026-10-27 15:41 — Bot Telegram nhận lệnh (/status /feed /help /id)

- Nguyên nhân "nhắn không thấy trả lời": bot chỉ có nhánh gửi (`fn-telegram → http-telegram`), không có
  node nhận tin. Ảnh người dùng cho thấy chiều gửi vẫn tốt (tin 15:20 tới máy).
- Candidate `work/telegram-cmd-20261027/` **9602245e…** = base `fb381b55` (134) + 8 node
  (`tg-poll`, `tg-poll-tick`, `tg-getupdates`, `tg-dispatch`, `tg-menu`, `tg-menu-tick`,
  `tg-feed-reply`, `tg-blocked-reply`) + 1 dòng sửa `fn-build-cmd` (blocked giữ `telegram` marker).
  Poll `getUpdates` mỗi 4 giây, dedupe `tgLastUpdateId`, backoff 60 s cho 409/429 (đã gate ở `tg-poll` sau
  khi Review bắt TG-F1), `reqTimeout` 5 s.
- Bảo mật: chỉ chat trong `MYPET_TELEGRAM_CHAT_ID` + `MYPET_TELEGRAM_CHAT_ALLOWLIST` (exact match,
  fail-closed); chat lạ im lặng hoàn toàn; token chỉ đọc bằng `env.get`, không nằm trong flow.
- Review: `REVIEW_TELEGRAM.md` **PASS WITH INFO**; TG-F1 (P2, backoff không enforce) đã sửa, test 20/20;
  TG-F2 (timeout) và TG-F3 (tuổi âm) đóng.
- Promote: backup `/Users/khoado/IoT_MyPet_backups/telegram-cmd-20261027-153809`; `/data/flows.json` =
  `9602245e…` (142 node); `/ui` 200; `/settings` 401; log không có lỗi Telegram; `getMyCommands` trả
  **status/feed/help**; `getWebhookInfo.allowed_updates=["message"]` chứng minh poll đang chạy.
- Chưa chứng minh: một vòng `/status` thật do người dùng gửi (cần người bấm gửi), và `/feed` thật khi
  thiết bị online. Evidence: `evidence/CONTROL_TELEGRAM_PROMOTION.json`.

### 2026-10-27 15:06 — Cữ "Thủ công" hoàn tất bằng MOCK (ghi rõ nguồn gốc)

- Thử Wokwi trên production trước đó tạo đúng `source=manual` nhưng thiết bị từ chối (`expired`) vì đồng hồ mô phỏng
  lệch/NTP không sync; sau đó Wokwi CLI báo **hết quota CI tháng** ("Free plan monthly CI minute quota") và phiên free
  bị giới hạn 5 phút. Không có ESP32 cắm trên máy. Tunnel đã đóng, các build tạm đã xoá, flow production vẫn
  `fb381b55…` (không còn shim).
- Theo D-26, chạy `simulation/mock_esp32_local.py` (client `feeder01-sim`, TLS + credential feeder01) và bấm
  "Cho ăn ngay": lệnh `mvqehjm0q12dj4` **completed**, `source=manual`, cycle completed, `dispensed_g NULL`,
  `mass_status not_reported`.
- Bảng "Từng cữ" hiện dòng đầu: **15:05 27/10/2026 · Thủ công · Hoàn tất · — Thiếu số đo · not_reported**;
  tóm tắt "Hôm nay 2 cữ · — · thiếu 2". Hai hàng `Thủ công · Từ chối · expired` (14:45, 14:47) là lịch sử thử Wokwi,
  giữ nguyên.
- **Đây là MOCK, không phải firmware/hardware**: không chứng minh servo, hành vi firmware hay gram. Evidence:
  `evidence/MOCK_MANUAL_ROW_20261027.json`, ảnh `work/portb-20261027-rebase/evidence/control-ledger-mock-1440.png`
  và `-390.png`. DB hiện 5 commands / 5 cycles.
- Wokwi: bản **web simulator cho project công khai vẫn free**; phần tốn quota là **CLI/CI** (mỗi lần chạy tính vào
  quota phút/tháng, bản free còn giới hạn 5 phút mỗi phiên).

### 2026-10-27 14:39 — Port B promoted production (fb381b55 + writer module)

- Candidate `work/portb-20261027-rebase/` **fb381b55…** (134 node = P3 132 + `hist-sql-range-rows` +
  `ui-hist-ledger`), source-flow byte-identical `ce146205`; 6 node sửa (`fn-build-cmd`, `hist-router`
  outputs **24**, `hist-sql-insert-command`, `fn-hist-query`, `fn-hist-range-query`, `fn-hist-ui-result`).
- **C-4 (điểm chết nếu bỏ qua):** whitelist query nằm trong runtime node `/data/nodes/mypet-history-writer.js`,
  không phải trong flow. Bản cũ từ chối `range-rows` → batch không bao giờ complete; promote **phải** cài
  `history/history-writer.cjs` cùng flow. Control chứng minh: trước khi thay module không có rows result,
  sau khi thay `rows ok rows=2` và batch complete.
- Migration: `migrate.mjs` (guarded, node:sqlite) chạy trên bản copy khi container đã dừng → `changed:true`,
  giữ **2 commands / 2 cycles**, `source IS NULL` ×2, tạo `idx_commands_source` + `idx_cycles_event_at`;
  chạy lại sẽ ra `changed:false`.
- Review độc lập: `REVIEW_PORTB_REBASE.md` **PASS — MAY promote** theo đúng order backup → migrate-guarded →
  deploy flow + module → validate → giữ rollback; không P1/P2.
- Đã promote: `/data/flows.json` fb381b55, `/data/nodes/mypet-history-writer.js` mới, DB đã migrate; container
  healthy, `/ui` 200, `/settings` 401, MQTT connected `iotmypet27-nodered-02`, batch complete với
  `rows rows=2`. Bảng "Từng cữ" hiện 2 hàng thật: `Hoàn tất` (`mvq8kebbsuvpi6`) và `Từ chối · expired`
  (`mvq8hfzp9nc8rt`), Nguồn "Không rõ" cho hàng legacy, gram "—" + "Thiếu số đo".
- Backup rollback: `/Users/khoado/IoT_MyPet_backups/portb-20261027-143618` (flows ce146205, writer cũ
  `d6d2f89c`, router, creds, settings, package, DB trước migrate). Evidence: `evidence/CONTROL_PORTB_STAGE.json`,
  `evidence/CONTROL_PORTB_PROMOTION.json`, ảnh `work/portb-20261027-rebase/evidence/control-prod-ledger-*.png`.
- Chưa chứng minh: một cữ mới có `source = manual|schedule` thật (cần lệnh từ thiết bị), gram thật/HX711,
  `MANUAL_PASS`. Bản workspace: `work/hooks-stage-20261026/real-flows-portb-20261027.json`,
  `mypet-history-writer-portb.js`.

### 2026-10-27 14:12 — P3 polish promoted production (ce146205)

- Candidate `work/portA-p3-20261027/flows-p3.json` **ce146205…** (132 node), base 3012a90f; 8 id đổi:
  `fn-hist-range-query`, `fn-hist-ui-result`, `ui-hist-daily`, `ui-hist-hourly`, `ui-hist-error`,
  `ui-hist-today`, `ui-hist-week`, `mp-theme`. Không schema/DDL, không SQL text, không writer/MQTT/feed.
- Đóng P3: hourly chỉ gửi khi khoảng ≤48 giờ, cap 240 giờ mới nhất; nhãn tĩnh **Tóm tắt** cho cả hai
  mode (mode nằm trong value); 9 cặp contrast WCAG đạt; `role="status"` + `aria-live`; card dùng flex
  để footer không bị cắt.
- Control tự dựng stage Node-RED 3.6.6 thật (copy userDir, DB copy, bỏ node MQTT) và bắt 3 lỗi đã sửa:
  footer daily bị cắt 24 px khi có 7 dòng; note + empty trùng nhau ở khoảng >48h; `msg.ui_control`
  chỉ ăn lần render đầu nên nhãn lệch khi chuyển mode. Evidence: `evidence/CONTROL_P3_STAGE.json`,
  ảnh `work/portA-p3-20261027/evidence/control-*.png`.
- Review độc lập: `REVIEW_P3.md` **PASS WITH INFO — MAY promote**, không P1/P2; checks 22/22.
- Promote: backup `/Users/khoado/IoT_MyPet_backups/portA-p3-20261027-141146` (flows cũ, creds,
  settings, package, DB copy); `/data/flows.json` = ce146205; healthy; `/ui` 200; `/settings` 401;
  MQTT connected `iotmypet27-nodered-02`; DB production vẫn **2/2** (`mvq8kebbsuvpi6` completed,
  `mvq8hfzp9nc8rt` rejected làm guard). Ảnh production: `control-prod-1440.png`, `control-prod-390.png`.
- Chưa: E2E mới sau thay đổi UI, gram thật/HX711, `MANUAL_PASS`. Port B phải rebase lên ce146205.

### 2026-10-27 13:35 — User defers slide/video

- Người dùng nói slide/quay video chưa cần bàn tới vội; không coi là blocker. Hard stop 13:30 đã qua; Implement idle, task Port B stage gửi sau đó bị abort trước khi chạy, không có thay đổi.
- Giữ nguyên production 3012a90f, DB 2/2 (1 completed + 1 rejected guard), dashboard 1 cữ/—/thiếu 1; Port B candidate tests 29/29 + dispatch 14/14, Review PASS WITH INFO + delta PASS, chưa promote; hardware plan. Việc tiếp khi có lượt mới: Port B stage/promotion hoặc hardware; slide/video sau.

### 2026-10-27 12:45 — Checkpoint 3 bước (software/docs done)

- Bước 1 production data: Wokwi simulated device trên production topics tạo mvq8kebbsuvpi6 accepted→completed; DB 2/2 (1 completed + 1 rejected expired guard); dashboard 1 cữ · — · thiếu 1; Review độc lập PASS. Temp clock-align b36d0c10 đã restore flow 3012a90f 132 node; không hardware/grams.
- Bước 2: packet docs/acceptance-20261027/ 13 file, manifest 13/13; BAO_CAO_DRAFT + SLIDE_DRAFT 11 slide/speaker notes; video/bản cuối báo cáo/slide/poster/Q&A còn. Work manifest 7/7.
- Bước 3: Port B candidate work/portb-20261027/ 133 node, migration source + range-rows + writer; tests 29/29 + dispatch 14/14; Review PASS WITH INFO + delta PASS; P3 closed; chưa production migrate/promote. Implement dừng 12:44; không busywork tới 13:30. Không MANUAL_PASS.

### 2026-10-27 12:25 — Production row thật từ Wokwi trên production topics

- Wokwi simulated ESP32 đúng production topics iotmypet27/feeder01/* qua TLS tunnel; lệnh mvq8kebbsuvpi6 accepted → completed; dashboard production 1 cữ · — · thiếu 1; 7 ngày 1 cữ · — · thiếu 1 · trễ 0. Đây là simulated device, không hardware/gram.
- Temp production flow thêm clock-align (133 node, b36d0c10…) để bù RTC Wokwi; sau cữ đã restore flow gốc 3012a90f (132 node), firmware source b4c00740 giữ nguyên, temp build chỉ yield 10 ms. DB production 2/2: one completed + one rejected expired as guard evidence; no manual seed/fake ACK.
- Evidence: evidence/PRODUCTION_DEMO_ROW_20261027.json, portA-production-live-20261027.jpg. Step 2 hồ sơ môn học Implement đang làm; step 3 Port B/P3/hardware chưa.
- Review độc lập production demo PASS; P3 serial path .log → .out.log đã sửa; không P1/P2.

### 2026-10-27 12:00 — Port A promoted production

- Review độc lập Port A PASS WITH INFO; P2-1 baseline đính chính, P2-2 auto-refresh 30 s khôi phục; delta Review PROMOTE. Production flow /data/flows.json 6f9581f2… → 3012a90f… (132 node); workspace base cũng 3012a90f; backup /Users/khoado/IoT_MyPet_backups/portA-20261027-114840.
- Runtime: healthy, /ui 200, /settings 401, 132 node, MQTT connected; DB production 0/0, auto-refresh batch 2; production table empty state với —/thiếu 0/trễ 0. Stage image với 1 cữ thật tách riêng. Không feed/SQL/schema/manual; font 178/178. P3 hourly cap/labels/contrast; Port B source+range-rows vẫn mở.

### 2026-10-27 11:40 — Port A candidate stage-rendered

- Người dùng duyệt C và yêu cầu Port A trước; candidate chỉ đổi 4 node (mp-theme, ui-hist-daily, ui-hist-hourly, fn-hist-ui-result), không SQL/schema/writer/feed/MQTT/topic. Pin a0e5f7a8…; report PORTA_UI_REPORT.md.
- Stage 61427 render với DB seed từ đúng cữ testbed mvq4o8ne6pit0k (1/1, grams null): Hôm nay 1 cữ · — · thiếu 1; 7 ngày 1 cữ · — · thiếu 1 · trễ 0; bảng ngày/giờ có dòng. Ảnh evidence/portA-stage-history-20261027.jpg. Đây là UI render, không phải E2E mới.
- Font PASS 178/178; Avenir Next Regular/Medium/Demi/Bold + Georgia/Times/Arial full; bỏ Iowan/Palatino/weight 720/750. Sau đó Review PASS WITH INFO + delta PROMOTE và production promote 3012a90f ở entry 12:00; prompt REVIEW_PORTA_PROMPT.md.

### 2026-10-27 11:10 — UI Stage 2 (Hướng C) candidate

- Người dùng chốt Hướng C, mặc định Q1–Q5, ưu tiên bảng Lịch sử cân. Static prototype: prototypes/mypet-warm-tech-stage2/index.html; DESIGN.md, PORT_PLAN.md, VISUAL_QA.md, ảnh desktop/mobile/filter/empty/error/loading.
- Bảng mới: nhóm ngày, tổng ngày, cột Thời gian/Nguồn/Trạng thái/Gram/Ghi chú, gram căn phải, “—” + chip Thiếu số đo, caption/scope, filter, mobile cards. Kiểm 26/26 static checks PASS; 1440/1440 và 390/390 không tràn; contrast thấp nhất 4.82; console 0 error.
- Chưa chạm flow/broker/production tại thời điểm Stage 2. DB hiện chưa lưu source và chưa có range-rows, nên port cần chọn Port A (aggregate, không schema) hoặc Port B (ledger từng cữ, thêm source). Người dùng đã duyệt visual ngày 27/10; Port A đã promote production 3012a90f ở entry 12:00.

### 2026-10-27 10:00 — Wokwi testbed E2E PASS; UI range promoted

- **UI range:** candidate 6f9581f2… được Review độc lập PASS (đóng R-UI1…R-UI5), đã promote vào flow production lúc 09:33 và chạy stage runtime PASS (132 node, đúng hash nguồn). Node-RED production đã dừng lại, cổng 1880 đóng.
- **Firmware Wi-Fi/MQTT:** bản sửa b4c00740… đã Review hậu sửa PASS (16/16 host test độc lập + kiểm wraparound 32-bit); Wokwi thật đã lên được Wi-Fi → TLS → MQTT → NTP.
- **Cữ E2E đầy đủ:** PASS 30/30 check, lệnh mvq3s53abdhc8v accepted 601 ms, completed 2 833 ms; SQLite testbed 1 command/1 cycle completed; lịch sử UI sau cữ trả daily/range/hourly rows=1. Evidence: work/wokwi-e2e-20261026/evidence/wokwi-cycle-20261027-1005-align-final.json (7d145a41…); lần 09:57 cũng PASS 30/30 (mvq3ja461tr5kq).
- **Giới hạn đồng hồ Wokwi:** RTC mô phỏng khởi tạo theo lúc bật sim và chạy chậm hơn giờ thật, nên lệnh theo wall clock bị firmware từ chối đúng expired (age −9 018 ms, −35 755 ms ở hai cữ không hiệu chỉnh). Cữ PASS dùng node **chỉ có trong stage** stage-clock-align để đưa issuedAt về mốc boot của thiết bị; guard/TTL/skew và flow production không đổi. Chi tiết: CONTROL_WOKWI_CLOCK_DIAG_20261027.md, CONTROL_WOKWI_E2E_PASS_20261027.md.
- **Chưa claim:** phần cứng thật, gram hạt, NTP thật, bấm nút dashboard production, LAN/điện thoại, MANUAL_PASS. Cần Review độc lập cho delta harness (build-stage-flow.mjs, run-stage-e2e.mjs, README) trước khi coi packet E2E là khép kín.
- **ACL testbed:** hai quyền read telemetry/event của testcmd được giữ thường trực trong nhánh testbed và ghi hash mới; không cấp topic production.

### 2026-10-26 22:41 — User authorizes completion run until 01:00 +07

- User supplied a Wokwi CLI token and requested local env storage. Stored only in `~/.config/iot-mypet/wokwi.env` (0600, parent 0700); do not copy value into docs/logs or prompts.
- User explicitly authorizes autonomous work on current banner/date-range + Wokwi full-cycle scope until 01:00 on 27/10, including delegation to DeepSeek V4.1 Flash Implement and Muse Spark 1.3 Contributor Review, both opencode-go. This supersedes the earlier no-dispatch restriction for this bounded run.
- Continue with testbed-only MQTT topics and credentials, isolated Node-RED/DB, and independent Review. No real feeder command, purchases, commit/push or physical grams claims. Control owns temporary real broker tunnel/SAN/ACL backup+restore; production Node-RED remains stopped during staging.


### 2026-10-26 — Broker demo credential rotation (Control)

- Người dùng cho phép rotate sau sự cố lộ mật khẩu trong tool output. Đã thay 7 mật khẩu demo và cập nhật health.opts + kho credential mã hóa Node-RED; giữ nguyên flow/settings/system key, ACL và TLS.
- Broker TLS kiểm tra thật: 7/7 mật khẩu mới đăng nhập được, 7/7 mật khẩu cũ bị từ chối; healthcheck publish thành công. Không gửi lệnh feed; Node-RED không khởi động. Broker đã tắt lại, cả hai container đang dừng.
- Backup toàn bộ /data và broker private: `/Users/khoado/IoT_MyPet_backups/broker-rotation-20261026-223717` (manifest 2.436 file, quyền truy cập hạn chế). Khôi phục credential cũ từ backup sẽ đảo ngược rotation.
- Chi tiết: [.agent/tasks/upgrade-mass-history-20261024/CONTROL_BROKER_ROTATION.md](.agent/tasks/upgrade-mass-history-20261024/CONTROL_BROKER_ROTATION.md). Node-RED reconnect chưa chạy; Wokwi chờ token mới. UI range delta vẫn chưa có Review độc lập.


- **UI banner lỗi + date-range; Wokwi blocked, 26/10:** thêm banner `Trạng thái đọc lịch sử` (parser 6 outputs), hai date picker Từ/Đến, nút Xem khoảng/Làm mới 7 ngày; bỏ auto-refresh 30 s; default lấy hôm nay nếu picker chưa phát; flow 126→132 node. Test thật: banner đúng khi thiếu state; default range chạy; chọn 25–26/10 sinh query range/daily/unknown; DB 0/0; không bấm feed. Wokwi: ngrok TCP **ERR_NGROK_8013** (free cần card); Serveo `serveousercontent.com:51851` hoạt động, cert re-issue SAN rồi restore gốc; PlatformIO build Wokwi OK 7,6 s; Wokwi CLI **Unauthorized** do token 26/09 hết hiệu lực → **không có cữ Wokwi**, DB 0/0; mock `feeder01-sim` dừng, chưa restart. Đã dọn tunnel/temp/cert; containers stopped. **SECURITY:** `mosquitto/private/demo-credentials.txt` bị in nhầm vào tool output; cần rotate mật khẩu broker demo. Evidence `CONTROL_UI_RANGE_WOKWI_EVIDENCE.json`, `CONTROL_UI_RANGE_WOKWI.md`. Range delta chưa independent Review.

- **Review UI PASS, còn P3 banner lỗi query, 26/10:** Review độc lập xác nhận stage real-broker PASS (topic stage-only, completed 9 g, không publish production, ACL restore byte-identical, stage dọn sạch) và UI source PASS (delta +10 node/0 xóa, writer chỉ nối thêm output 2; query daily/range/hourly/unknown half-open cách 500 ms; parser 5 UI node). Runtime thật 126 node/3 tab, `/ui`200, `/settings`401, DB 0/0, visual 0 cữ/0.0 g, stop 2,7 s. **UI-F1 P3:** query round lỗi không banner, dashboard giữ số cũ; chưa sửa để tránh vòng Review khi user AFK. Info: chưa date-picker, `feeder01-sim` ngoài scope, `test.mosquitto.org` chết có từ trước. Feed thật/firmware/UI-auth NOT TESTED, không MANUAL_PASS. Containers stopped, cổng 1880 đóng. Report `REVIEW_UI.md` `f08038ab…`, evidence `2fde71af…`. Bước tiếp theo: banner lỗi query, date-range picker, feed Wokwi/phần cứng, UI sau auth.

- **Test cữ ăn qua broker thật trên stage + UI thống kê, 26/10:** backup ACL `1459a96e…`, thêm tạm `user nodered: topic readwrite iotmypet27/stage/#`; stage copy `/data` dùng broker TLS thật, đổi topic sang `iotmypet27/stage/feeder01/...`; fake device MQTT trả accepted+completed, stage DB completed **9 g**, không publish production cmd. Ghi nhận `feeder01-sim` subscribe production cmd ngoài scope; Control không gửi. Xóa stage container/volume, restore ACL đúng hash, stop broker. UI mới `Lịch sử cân`: hôm nay/7 ngày/UNKNOWN + bảng ngày/giờ + refresh, query writer daily/range/hourly/unknown cách 500 ms. Runtime thật 116→**126 node**, 3 tab, không test node; start sau 18:02, `/ui`200, `/settings`401, DB **0/0**, dashboard hiển thị 0 cữ/0.0 g, bảng trống; không bấm feed; stop 2,7 s. Evidence `CONTROL_REALBROKER_UI_EVIDENCE.json`, `CONTROL_UI_IMPLEMENTATION.md`, `PROMOTION_UI_20261026_*`, `work/hooks-stage-20261026/`. Review Muse đang kiểm; chưa verdict. Chưa feed thật/firmware/gram/UI auth.

- **Review hooks PASS, dọn stage, 26/10:** Review độc lập xác nhận delta đúng **4 function + 5 link node**, output cũ giữ nguyên; stage PASS completed 9 g/timeout/resolve/rejected/late ACK; real flow 116 node/3 tab, không test node; DB production **0/0**, broker 0 PUBLISH, startup sạch, stop exit143 2,7 s. Verdict **stage + real-apply PASS**; production feed/UI/firmware/grams NOT TESTED, không MANUAL_PASS. Report `REVIEW_HOOKS.md` `bf585a71…`, evidence `9e53ac5e…`. 3 info: `fn-ack` debug output nhận ACK, config `test.mosquitto.org` chết có từ trước, broker log thiếu phiên hooks 8 giây (DB 0/0 + 0 PUBLISH lịch sử). Stage containers/network/volume copy credentials đã xóa; real containers stopped, cổng 1880 đóng; backup trước hook nguyên. Bước tiếp theo: test feed bằng thiết bị giả/Wokwi hoặc phần cứng, rồi UI thống kê; không tự gửi lệnh cho ăn.

- **Nối 4 lifecycle hook + stage fake MQTT, 26/10:** Control thêm output lịch sử vào `fn-build-cmd` (pending), `fn-ack` (accepted/completed/rejected), `fn-sweep` (timeout), `fn-resolve` (resolve), nối `link` tới `hist-writer`. Stage cô lập copy `/data`, broker `mypet-mqtt-stage`, Node-RED 1881, fake device MQTT: completed 9 g; timeout NULL grams; resolve `resolved_unknown`; rejected; late ACK `completed_after_timeout` (grams NULL do thiếu accessMode). Không dùng broker thật trong stage. Áp runtime thật: 111→116 node, 3 tab, không test node; startup history DB mở, MQTT TLS thật connected, `/settings` 401, DB 0/0, stop êm 2,7 s; không bấm lịch/inject, không gửi feed. Backup trước hook `~/IoT_MyPet_backups/iot-nodered-20261026-164408-before-hooks` (manifest `4a51c3ee…`). Evidence `CONTROL_HOOKS_EVIDENCE.json`, `CONTROL_HOOKS_IMPLEMENTATION.md`, `work/hooks-stage-20261026/`. Review Muse đang kiểm độc lập; chưa verdict. Chưa test feed thật/UI/firmware/gram.

- **Promote storage layer vào `iot-nodered`, 26/10:** người dùng duyệt promotion trước 17h. Control backup toàn bộ `/data` ra `~/IoT_MyPet_backups/iot-nodered-20261026-162332` (1.068 file, 31,8 MB, manifest `71ba3206…`, gồm flows/settings/credentials/certs/runtime key), cài `node-red-node-sqlite@2.0.1` + `sqlite3@6.0.1` vào volume (native binding OK trên Node 24.21.0; dashboard 3.6.6), thêm tab `MyPet History` (writer + router + 23 SQL + Catch + debug), flow 82→111 node. DB `/data/mypet/history.sqlite`, schema `commands`/`cycles`, integrity ok. Test runtime thật `promo-test-1` completed 9 g; gỡ inject test, xóa đúng hai dòng test, DB 0/0. Startup `/`200, `/ui`200, `/settings`401, MQTT riêng TLS connected, không missing types. `docker stop --timeout 30` thoát êm 2,5 s/exit143; mặc định 10 s từng SIGKILL khi test inject active. **Chưa nối** `fn-build-cmd`/`fn-ack`/`fn-sweep`/`fn-resolve` vào writer, nên chưa ghi feed thật; chưa MQTT feed/UI/firmware/gram. Container hiện stopped, cổng 1880 đóng. Evidence `PROMOTION_20261026_EVIDENCE.json`, log/DB snapshot; checklist `CONTROL_PROMOTION_READINESS.md`. Không commit/push.

- **Kiểm runtime thật `iot-nodered` (Docker), 26/10:** Docker đã chạy nhưng `iot-nodered` và `mypet-mqtt` đều Exited từ 24/10. Control kiểm offline qua volume `node_red_data` rồi smoke-check ngắn: container **Node-RED 5.0.8 / Node 24.21.0**, chỉ `127.0.0.1:1880`, dashboard 3.6.6, `adminAuth` bật (`/settings` 401), broker riêng `mypet-mqtt` kết nối TLS 1.3, flows started; sau đó stop, cổng 1880 đóng. Không sửa flow/settings, không publish MQTT. `/data`: 82 node/2 tab (`flow_01`, `MyPet`), 8 node MQTT, 37 node dashboard, lịch 07:00/18:00 VN, timer 2–5 s; **chưa có `node-red-node-sqlite`**. `credentialSecret` không đặt, credentials dùng key hệ thống — backup phải gồm `.config.runtime.json`/`certs` hoặc chốt key trước khi sửa. Chưa promotion; checklist `CONTROL_PROMOTION_READINESS.md`; cần backup volume, cài module sqlite, thêm tab lịch sử riêng, giữ auth, test/rollback và cửa sổ bảo trì. Không commit/push.

- **Trial Node-RED thật PASS độc lập, chờ quyết định promotion, 26/10:** người dùng duyệt trial tạm; Implement dựng **Node-RED 5.0.8 thật** trong temp userDir, import bản copy flow S3B.2 và báo **109/109 checks, exit 0**. Review độc lập tự chạy lại **109/109** (09:09Z, port 61868, loopback-only), candidate/manifests 22/22 sau chạy, restart giữ dữ liệu, cleanup sạch. `trial-1` completed 9 g với accepted time hai bảng; `trial-fail` đi qua Catch/rollback thật, giữ accepted, grams/event NULL, settle một lần. Không P1/P2; info: editor/admin chưa auth trong trial, timestamp driver không cover biên ngày, file `/tmp` dev đã dọn. Report `REVIEW_TRIAL.md` SHA256 `2556516aa5dd95bcaebe8364eda91efd2dadda00f38829ad9204c3974a830b3b`, evidence `115e969e54c0eb29e5fa97c43debfb9957d54579b9b62249e57b9309caed4d3d`; trial report `8d869147…`, manifest `637204ed…`, READY `70818a90…`. Trial chỉ là server tạm; **Mac này không có `~/.node-red`**, chưa thấy container Node-RED, nên phải xác định host/runtime thật. Checklist `CONTROL_PROMOTION_READINESS.md`; chưa đọc/sửa runtime thật, chưa MQTT/Telegram/UI/firmware/gram thật, chưa commit/push. Log `DELEGATION_TRIAL_20261026.json`.

- **Duyệt trial tạm và giao real-Node-RED trial, 26/10:** sau khi giải thích, người dùng chọn **trial tạm trước**, chưa đưa vào Node-RED thật. Đã giao Implement dựng **Node-RED 5.0.8 thật** trong temp userDir, chỉ `127.0.0.1`, import bản copy flow S3B.2 (không sửa candidate), chạy `accepted` + `completed` 9 g + một lỗi cố ý qua Catch/rollback, đọc DB, restart cùng userDir rồi cleanup. Không đọc/sửa `~/.node-red`, không MQTT/Telegram/LAN/tunnel/UI/firmware/gram thật. Review Muse chờ gate marker/manifest/hash ổn định rồi chạy lại độc lập từ temp riêng. Trial PASS không đồng nghĩa promotion; import runtime thật vẫn cần phê duyệt riêng. Prompt/log: CONTROL_TRIAL_DISPOSITION.md, IMPLEMENT_TRIAL_PROMPT.md, REVIEW_TRIAL_DISPATCH_PROMPT.md, DELEGATION_TRIAL_20261026.json. Chưa có kết quả.

- **Nhận S3B.2 PASS, chờ duyệt promotion trial, 26/10:** Implement báo **240/240 assertions**, manifest 17/17; Review độc lập tự chạy lại **10/10 nhóm, 240/240, exit 0** lúc 08:32Z, candidate nguyên, loopback ports đóng. F1/F2 CLOSED: B được chứng minh đã queued trong lúc A retry và đọc lại tại retry event attempts==2; A đúng 3 attempts/2 retries/1 final, không commit/dòng/grams; B commit accepted đúng một lần sau settlement; single-final assert đặt sau khi B settle. Chỉ runner tests + docs đổi; writer/flow/schema/package/lock byte-identical với S3B.1. Report `REVIEW_S3B2.md` SHA256 `2424e1c11e5bbbd1aa3c75fd939ee011fedd1863a5782deb8e2f671d39683ccb`, evidence `e21331777c9c83cd0d467c652bb44683790722487f763644b1eacd7bb7d6c7ab`; candidate report `553e387e…`, manifest `ec0059b9…`, READY `a815c262…`. Không P1/P2; ghi nhận tooling `cmp` sai thoáng qua đã bác bỏ. Promotion/user runtime/MQTT/firmware/gram thật/UI NOT TESTED. Bước kế tiếp là promotion trial trong userDir tách biệt + backup/rollback, **cần người dùng phê duyệt tường minh**; chưa import/sửa runtime, chưa commit/push. Log: DELEGATION_S3B2_20261026.json.

- **Nhận S3B.1 PASS, giao S3B.2 test-gap, 26/10:** Review độc lập tái chạy **10/10 nhóm, 224/224 assertions, exit 0**, manifest S3B.1 **17/17** trước/sau, ports loopback đóng và candidate nguyên vẹn; N1–N3 CLOSED trong tested paths, N4 (SHUTDOWN|STEP_TIMEOUT, ROLLBACK timeout, module done() sớm) giữ nguyên. Report `REVIEW_S3B1.md` SHA256 `11f38975b87e1ff92362c9a4ec51f9f73d8a0c7f983d24da091eb2e21269833b`, evidence `56f1ada8c887ccf98097ca4a9156804737007570cbb79362f955a2a0a9a97cfd`; candidate report `4a130d97…`, manifest `a5453eee…`, READY `95083dc4…`. Hai finding P3 chỉ là **test-gap**, không phải defect đã chứng minh: F1 chưa có waiter B đã queued trong lúc A exhaustion, F2 chưa đếm single-final của job exhausted. Control kiểm baseline **9/9,9/9,7/7,11/11,16/16,17/17**. Đã giao **S3B.2 test-only** trong slice mới `work/history-s3b2-20261026/`: chỉ runner tests, cấm sửa writer/flow/schema/package; nếu assert lộ lỗi thật thì dừng báo. Review Muse chờ candidate hoàn chỉnh/hash ổn định. Chưa promotion/user runtime/MQTT/firmware/gram thật/UI. Prompt/log: CONTROL_S3B2_DISPOSITION.md, IMPLEMENT_S3B2_PROMPT.md, REVIEW_S3B2_DISPATCH_PROMPT.md, DELEGATION_S3B2_20261026.json.

- **Kiểm S3B.1 và khôi phục gate, 26/10:** người dùng hỏi hiện làm tới đâu. Implement báo **10/10 nhóm,224/224 assertions,exit0**; Control kiểm nội dung manifest **17/17**. **Review chưa làm**: WAITING vì manifest/READY chỉ đặt trong work/history-s3b1-20261026/, không có task path. Control sao chép đúng hai file metadata nguyên byte sang task path, giữ bản gốc và payload tham chiếu manifest_path cũ vẫn hợp lệ; code/report/evidence không đổi. Manifest hash `a5453eeee5746ade8db2dc03937890229c664d224a42a2d72e45042b7878a3dd`, READY `95083dc43f5b2e8a0eb83c2fb6efa9fd11d42cbdc218580124142efcdb913c4b`, report `4a130d97f0c068a3f65fd7f596bac5f4736ac66044749015f878aff27d7fa5cf`. Đã resume nhiệm vụ Review đã được giao vào đúng Muse; chưa tính224 là independent PASS. S3B cũ vẫn independent PASS174; runtime người dùng/HX711/MQTT/Wokwi/physical/UI còn ngoài nghiệm thu. Log/prompt tại task upgrade: DELEGATION_S3B1_REVIEW_RESUME_20261026.json, REVIEW_S3B1_RESUME_20261026_PROMPT.md. Không giao slice mới/promotion trong lượt báo trạng thái.

- **Nhận Review S3B và giao S3B.1, 26/10:** Review đã tự tái hiện **10/10 nhóm,174/174 assertions,exit0** và source PASS trong test-flow runtime cô lập; Control đọc report/evidence, kiểm baseline manifests **9/9+9/9+7/7+11/11+16/16**. Review không P1/P2, đề nghị N1 accepted time,N2 committed-shutdown,N3 retry fairness. Control thấy cycles schema fixture cũ thiếu hẳn accepted_at_utc (không chỉ INSERT thiếu), và timestamp prose Review trích nhầm02:20; dùng evidence03:42:12.301–03:42:16.954Z. Đã giao S3B.1 sửa gọn trong slice mới `work/history-s3b1-20261026/` và delta Review, đúng DeepSeek/Muse, giữ S3B bất biến. Retry-priority hiện có được giữ nhưng phải công bố/test max3 và B không kẹt; không tự promote vào user runtime. Files task upgrade: CONTROL_S3B1_DISPOSITION.md, IMPLEMENT_S3B1_PROMPT.md, REVIEW_S3B1_DISPATCH_PROMPT.md, DELEGATION_S3B1_20261026.json. Chưa có kết quả S3B.1; UI/M-choice/firmware/MQTT/Wokwi/gram thật vẫn mở.

- **Kiểm S3B, resume Review 26/10:** người dùng báo xong và yêu cầu delegate tiếp, giữ model. Control thấy Implement candidate báo **10/10 nhóm, 174/174 assertions, exit0**; manifest S3B **16/16**, baseline **9/9+9/9+7/7+11/11** khớp. **Review chưa thực hiện**: chỉ có REVIEW_S3B_WAITING.md (hết 30 phút lúc Implement còn làm), chưa có REVIEW_S3B.md. Đã gửi một prompt resume fixed target sang `iot:rev` Muse; giữ DeepSeek Implement idle chờ verdict. Đặc biệt yêu cầu Review đánh giá shutdown STEP_TIMEOUT/DB-close rollback, không mặc định S3A-F2 đã đóng hoàn toàn. Pins report `a06f08f1d1eda5ef19f520ba1460c940fb021a9ab8c076c6f06c8a58d07653f7`, manifest `7381e6f2751900f64994f49cb9279c8022e11ef5350f3a33b247f87f4ae01c3e`, READY `16a67ecda0c7e91b89edbc751ab839858a9e4cddafc84a32ab9aa16c6dbe2e0f`. Prompt/log tại task upgrade: REVIEW_S3B_RESUME_20261026_PROMPT.md, DELEGATION_S3B_REVIEW_RESUME_20261026.json. Chưa independent PASS S3B hoặc promotion vào runtime người dùng.

- **Giao S3B ngày 26/10 theo yêu cầu trực tiếp:** đã gửi một prompt cho `iot:impl` DeepSeek v4.1 và một prompt cho `iot:rev` Muse Contributor, cả hai được xác minh idle/model đúng trước gửi. S3B: real Node-RED runtime + actual sqlite nodes/Catch, writer queue/params validation/explicit rollback/read-back/overlapping dispatch/await-close, test flow riêng trong `work/history-s3b-20261026/`. Test-only pins Node-RED5.0.8/helper0.3.6/sqlite-node2.0.1/driver6.0.1; không chốt version runtime production. Review chờ READY/manifest/completion gate rồi tái hiện độc lập; hết 30 phút chưa có candidate thì ghi WAITING, không được coi đã review. Baseline 9/9+9/9+7/7+11/11 khớp trước giao, chưa có kết quả S3B. Disposition/prompt/log tại task upgrade: CONTROL_S3B_DISPOSITION.md, IMPLEMENT_S3B_PROMPT.md, REVIEW_S3B_DISPATCH_PROMPT.md, DELEGATION_S3B_20261026.json. Runtime người dùng/flow/firmware/UI/MQTT/LAN/Telegram và gram thật giữ ngoài scope.

- **Nhận independent Review S3A ngày 26/10:** đã có REVIEW_S3A.md (SHA256 `9de947260fa1858146bafbc3bf70897a12b2a1e05fda029c1a5712727124074e`) và REVIEW_S3A_EVIDENCE_20261026.json (`bdf465194ea0d60339a1c299bbff7a7ab01470ca562f0f1d16ce9e544ba6f632`). Review xác nhận tự chạy module-handler probe **8/8 nhóm, 98/98 assertions, exit 0**, release node-red-node-sqlite2.0.1/sqlite3 6.0.1/SQLite3.52.0. **PASS chỉ module-handler/shim**; single-writer orchestration mới hợp lệ trên giấy, chưa test overlapping dispatch; Node-RED runtime/production, firmware/MQTT/Wokwi/gram thật/UI chưa nghiệm thu. Không P1/P2 chặn trong phạm vi này; 4 P3 cho bước tích hợp: validate đủ params, await-close, concurrency có dispatch chồng lấp, không mặc định RETURNING portable. Control đọc report/evidence và kiểm manifest S0/S0.1/S2/S3A **9/9+9/9+7/7+11/11**, không rerun suite trong lượt báo trạng thái này. Evidence nói temp DB đã sạch, còn bản copy scratch Review ~15MB do recursive delete bị guard chặn; Control chưa xóa. Probe bổ sung có mã ERR_SQLITE_ERROR trong report không được suy rộng sang driver module; P7 thực báo SQLITE_READONLY/SQLITE_CONSTRAINT. Người dùng đang hỏi trạng thái; lượt này không delegate/sửa product/deploy mới. Bước đề xuất là orchestration/integration cô lập trước khi áp dụng vào runtime người dùng, UI/cách cân vẫn chưa được chọn.

- **Kiểm S3A, resume Review ngày 26/10:** người dùng yêu cầu kiểm và delegate tiếp. Implement đã hoàn tất sáng 26/10, báo **8/8 nhóm, 98/98 assertions, exit 0**; Control kiểm manifest S3A **11/11**, baseline S0/S0.1/S2 **9/9+9/9+7/7**. **Review chưa thực hiện**: chỉ có REVIEW_S3A_WAITING.md ngày 25/10 do hết giờ chờ, chưa có REVIEW_S3A.md lúc kiểm. Đã gửi một prompt resume vào đúng Muse Contributor pane rev, pin report `bb0832a732fc0295b9a967e6be9044d9fb692f9d46ae3c13b7c5bfbe415d652f`, manifest `cb9c080bf2fee325ea79f003d57d5a4a9b34f1c08c7d8e06ef25f9bb9629b1a3`, READY `e1449b4dc4db50c5742830fd161072e8cfe82bf4799cd8bb141d6af83fbbd5a2`. Implement giữ idle chờ independent verdict, chưa giao code mới. Prompt/log tại task upgrade: REVIEW_S3A_RESUME_20261026_PROMPT.md, DELEGATION_S3A_REVIEW_RESUME_20261026.json. Chưa có independent PASS S3A, Node-RED runtime/E2E/gram thật.

- **Nhận S2 và giao S3A, 25/10:** người dùng yêu cầu kiểm kết quả rồi delegate tiếp. Implement và Review báo độc lập **10/10 nhóm, 182/182 assertions, exit 0** trong phạm vi SQLite cô lập. Control đọc report, kiểm manifest S0/S0.1/S2 **9/9 + 9/9 + 7/7**, không rerun suite trong lượt này; Review source PASS, không P1/P2 mới. Nhận xét marker timestamp trong Review có trích sai mốc, Control ghi riêng tại `CONTROL_S3A_DISPOSITION.md`, không sửa report. Đã giao **S3A actual node-red-node-sqlite@2.0.1 module-handler probe** qua harness cô lập; cho phép dependency install cục bộ có lock/deadline, không Node-RED server/userDir/container/runtime thật. Implement DeepSeek và Review Muse giữ model; Review chờ complete/hash gate và chạy lại probe độc lập. Research nguồn release/module: `CONTROL_SQLITE_MODULE_RESEARCH.md`; prompt/log tại `IMPLEMENT_S3A_PROMPT.md`, `REVIEW_S3A_DISPATCH_PROMPT.md`, `DELEGATION_S3A_20261025.json` trong task upgrade. Chưa có kết quả S3A; UI/M-choice, integration thật, firmware/Wokwi/MQTT và gram vật lý vẫn mở.

- **Tiếp tục delegate S2 ngày 25/10:** người dùng báo S0.1 đã xong và yêu cầu giao việc tiếp. Control nhận `REVIEW_S0_1.md` (hash `7078f30aeaefaa2a5e7beed803549c2d7c1141b014777571e6edbefc53e8c82f`), kiểm S0 và S0.1 manifest **9/9 + 9/9**. Review xác nhận R1–R7 sửa đúng trên giấy, không có P1/P2 mới; tin nhắn xin báo giá `docs/purchase-20261024/revised-s0-1/TIN_NHAN_GUI_NGUOI_QUEN.md` gửi được, chưa đặt hàng/gia công. Đã giao S2 SQLite tạm cô lập cho `impl` DeepSeek và Review có gate candidate hoàn chỉnh cho `rev` Muse; giữ model, không sửa product/UI/firmware/runtime. S01-N1 chén nhẹ, N2 timeout NULL, N3 UNKNOWN qua biên ngày được đưa vào test. Chưa có kết quả S2. Disposition/prompt/log tại task upgrade: `CONTROL_S2_DISPOSITION.md`, `IMPLEMENT_S2_PROMPT.md`, `REVIEW_S2_DISPATCH_PROMPT.md`, `DELEGATION_S2_20261025.json`. UI/cách cân/số đo/báo giá vẫn mở; Control còn nghiên cứu build flags Wokwi và SQLite module cho slice sau.

- **Ủy quyền tmux 25/10, sau lượt tiếp quản:** người dùng yêu cầu Control trực tiếp delegate trong tmux `iot`, `impl` dùng `opencode-go/deepseek-v4.1-flash`, `rev` dùng `opencode-go/muse-spark-1.3-contributor`. Cho phép giao S0.1 cho Implement và chuyển candidate hoàn chỉnh sang Review độc lập; không cần người dùng tự chuyển prompt trong phạm vi này. Giữ nguyên model, không ngắt agent đang làm; không mở rộng sang UI/firmware/runtime/mua hàng. Log tại `.agent/tasks/upgrade-mass-history-20261024/DELEGATION_S0_1_20261025.json`. Đây là ủy quyền mới, tách với lượt một lần ngày 24/10 đã dùng.

- **Control tiếp quản ngày 25/10:** người dùng chuyển từ chat **Lập kế hoạch IoT MyPet tuần này** (`01a1520f-0c7f-7021-87c2-79bbc427b110`) bị kẹt sang chat hiện tại, tiếp tục vai trò Control. Đã nhận `upgrade-mass-history-20261024/REVIEW_S0.md` (independent review tài liệu ngày 24/10); Control kiểm lại S0 manifest **9/9 khớp**, flow/firmware khớp pin. Review yêu cầu sửa **S0-R1** về rail HX711/DOUT trước gửi tin nhắn xin báo giá; R2–R6 là patch tài liệu nhỏ, R7 lệch dòng. Chưa được đặt hàng/gia công; UI/cách cân vẫn chờ người dùng chọn; S2 DB tạm là đề xuất bước sau, chưa chạy. Disposition và prompt hiện hành: [.agent/tasks/upgrade-mass-history-20261024/CONTROL_REVIEW_S0_DISPOSITION.md](.agent/tasks/upgrade-mass-history-20261024/CONTROL_REVIEW_S0_DISPOSITION.md), [IMPLEMENT_S0_1_PROMPT.md](.agent/tasks/upgrade-mass-history-20261024/IMPLEMENT_S0_1_PROMPT.md). Người dùng tự chuyển prompt; lượt này không dispatch/tạo lịch, sửa product hoặc chạy dịch vụ/test. Ghi nhận mock còn chạy trong Review là quan sát 24/10, không phải trạng thái process đã kiểm hôm nay. Không suy ra Wokwi E2E, phone, phần cứng hoặc gram thật đã đạt.

- **Dashboard/flow nâng cấp 24/10:** người dùng giao ZIP Tuần8 có Telegram và yêu cầu sửa UI + test flow trực tiếp, cho phép subagent Deepseek. Đã có fullflow67node hash `e99dea6991a177fc7eec6ebf3a48bf66d815a2be2fe55cbef1bb44b561c6fb23`, quickpatch41node giữ nguyên Telegram/MQTT/TLS đang dùng; source tại `nodered/`, gói gọn `outputs/MyPet_Dashboard_UI_20261024.zip`. Function64/64, Telegramlogic54/54, UI/backend36/36, browser+MQTT22/22 và staging cuối59/59 (0skipped) do lượt này chạy. Review source delta độc lập đã đóng các finding; xem `.agent/tasks/dashboard-ui-20261024/RESULT.md`. Ảnh Telegram người dùng cung cấp xác nhận bot cũ nhận tin, không yêu cầu gửi lại. Không import userruntime/gửiTelegram thật/mởLAN hoặc tunnel trong lượt này; teststack đã dọn, iot-nodered giữ nguyên exited137. Wokwi, phone vật lý, actuator/gram và manual acceptance không được suy ra từ test flow. Các ảnh/tuyên bố E2E trong handoff bạn học là nguồn cần phân biệt, không đổi quyết định laptop-only/authTLS.

- **Bàn giao cho teammate, 23/10:** Implement đã trả `IMPLEMENT_REVIEW_FIX_20261022.md` và candidate REVIEWFIX; báo 8 suites/309 assertions không lỗi (các host cases/matrix subcases là số lồng, không cộng lại). Control lần đóng gói kiểm manifest REVIEWFIX **54/54**, hash `2bf1014761b1787c319cefee9756aa1a8f6b1b74f5f85029624b7912a55ca0a0`, toàn bộ snapshot/package mapping khớp; không rerun suite. **REVIEWFIX chưa có independent delta Review**, bất kể tên snapshot hoặc chữ “đã review” trong handoff. Bản REVIEW_OVERNIGHT chỉ áp dụng snapshot cũ. Wokwi/tunnel/TLS từ ESP32, phone thật, real accounts, import user runtime và hardware/grams chưa nghiệm thu. Gói teammate `outputs/IoT_MyPet_TEammate_20261023/` có `00_START_HERE.md`, context hiện tại và prompt Review; không chứa private/runtime/build cache. Deadline22/10 đã qua, chưa có hạn mới được người dùng chốt. Không tự bật lại scheduler cũ; không tự liên hệ phiên terminal của chủ máy.

- **Nhận independent REVIEW_OVERNIGHT, 22/10:** Review kiểm manifest32/32 và baseline19/19; đọc source/log/diff, không rerun suite. Phần sửa source phần lớn đạt; **staging NOT PASS**, **phone dashboard NOT READY**, **tunnel/Wokwi E2E NOT RUN**. Ba P1: scheduler test đọc broker log thay payload; RUNBOOK §5 thiếu CA/credential/import; hướng dẫn mở 1880 LAN để lộ dashboard chưa auth/editor HTTP. F-12 reopened, F-14 guard còn thiếu. Report có số tổng closure21/24 không nhất quán, dùng bảng từng finding thay tổng. Control soạn `IMPLEMENT_REVIEW_FIX_20261022_PROMPT.md`: sửa test+runbook, authenticated TLS dashboard front (HTTP và transport), TZ/unknown-outcome/production guard, staging cô lập có bounded tests, snapshot/package mới rồi Review delta. D-16 đã chốt, không hỏi lại phạm vi phone. Provider TCP entitlement cần kiểm chứng, không mặc định bắt mua reserved endpoint. Chưa provision/import/expose/dispatch trong lượt nhận này.

- **Nhận candidate OVERNIGHT, 22/10 (thay trạng thái thiếu report của handoff sáng):** đã có `OVERNIGHT_RESULT.md`, `FINDING_CLOSURE.md`, snapshot `OVERNIGHT-20261022` và `outputs/mypet-deadline-20261022-candidate/`. Control kiểm hash: snapshot **32/32**, baseline LOCAL **19/19**, mapping snapshot→working **32/32 không drift**. Manifest mới `80556eeb52e3d201093df08686a87faa181a12fc904b46f112b04bb26cbf643b`. Implement báo rerun provision55/55, firmware17, flow36/36, build14/14, matrix16/16+harness20/20 và package27 pairs khớp; Control chưa chạy lại các suite/packagepairs. **Đủ giao Review độc lập, chưa PASS triển khai/E2E.** Prompt `REVIEW_OVERNIGHT_PROMPT.md`. Staging tự động cũ có 3 failures; bằng chứng browser/CLI mới cần Review đối chiếu, không tự coi là suite staging cuối đã xanh. `/ui` loopback chưa auth: điện thoại cùng Wi-Fi còn việc triển khai lớp bảo vệ trước mở LAN, không chỉ chờ user input. Tunnel thực/Wokwi/E2E/phone thật/credential thật/hardware/grams chưa hoàn tất. Scheduler vẫn PAUSED; không suy ra quyền provider đã phục hồi từ report người dùng gửi.

- **Handoff sáng 22/10:** lượt Implement có sửa code và logs W07 nhưng chưa có OVERNIGHT_RESULT/snapshot mới; staging log cuối báo 27 assertions, 3 failures (Node-RED→broker TLS và lịch thật), `/ui` chưa auth trên loopback. Progress checklist đã tick không đồng nghĩa kết quả đạt. Terminal của đúng model `opencode-go/minimax-m3.1-flash-free` bị provider từ chối lặp lại 403 yêu cầu subscription. Control đã pause heartbeat, không đổi model/không gửi retry tiếp. Xem `MORNING_HANDOFF_20261022.md` và `SCHEDULED_CONTROL_LOG.md`. Cần người dùng khôi phục quyền model hoặc chọn thay thế trước tiếp tục điều phối qua hai agent; Review delta/Wokwi/E2E/phone acceptance chưa đạt.

- **Ủy quyền điều phối qua đêm, 21/10 tối:** người dùng yêu cầu lịch 00:15 ngày 22/10 vào tmux `iot`, `1:impl`, kiểm tra và gửi tiếp một prompt Implement/Review phù hợp, tiếp tục đến khi hoàn tất phần có thể thực hiện. Cho phép Control chuyển prompt vào hai session terminal hiện có trong đợt này, thay quy tắc người dùng tự chuyển đối với phạm vi ủy quyền này. Bắt buộc cả hai dùng `opencode-go/minimax-m3.1-flash-free`; đã thấy đúng model ở `iot:1 impl` và `iot:2 rev` khoảng 23:17. Handoff: `SCHEDULED_CONTROL_0015.md`. Không bỏ gate Review/secret/manual, không auto-approve cảnh báo phá hủy. Chưa inject prompt khi Impl đang làm.

- **Chuẩn bị lượt qua đêm 21→22/10:** người dùng muốn một prompt để làm tiếp khi đi ngủ. Control soạn `IMPLEMENT_OVERNIGHT_20261021_PROMPT.md`: gom sửa L-1→L-5, tests có deadline/cleanup, staging cô lập và gói candidate tài liệu/source; không dừng chỉ sau L-1. Gate Review độc lập cho credential thật, import runtime người dùng/public tunnel vẫn giữ. Người dùng tự chuyển prompt; Control chưa dispatch/chạy triển khai. Tại preflight lượt Control: chưa thấy IMPLEMENT_L1.md, Docker socket vắng, token Wokwi không có trong env hiện tại; không suy ra env session khác hoặc toàn máy. `mosquitto/private/` có tồn tại: không coi đó là empty/disposable hoặc credential thật đã provision thành công.

- **Chốt thêm D-15/D-16, 21/10:** TCP tunnel cho Wokwi khi demo; dashboard laptop chính, điện thoại là bổ sung nếu khả thi (phương án đề xuất: trình duyệt cùng Wi-Fi). Không còn cần hỏi lại VPS/Private Gateway hoặc dashboard laptop. Sửa L-1 vẫn ưu tiên; chưa bật tunnel/import/mở LAN. Đường expose broker qua tunnel khác đường truy cập dashboard trên điện thoại; không tự public editor 1880.

- **Nhận Review + 3P/BOM ngày 21/10:** `REVIEW_LOCAL.md` báo 26 findings, gồm lỗi provision CA/EOF/health.opts, hồi quy đóng servo khi sensor fault và blocking ACK, assertion test thiếu, flow history/late ACK và chuỗi build/setup chưa đầy đủ. LOCAL **chưa sẵn sàng provision thật/import/E2E**; không coi 15/15 của Implement là nghiệm thu. Hai draft tại `docs/THIET_KE_3_PHAN_DRAFT.md` và `docs/BOM_CHI_TIET_DRAFT.md` đã có, chưa phải bản nộp/giỏ hàng hoàn chỉnh. Control triage tại `CONTROL_REVIEW_TRIAGE_20261021.md`, prompt kế tiếp `IMPLEMENT_L1_PROVISION_FIX_PROMPT.md`. Đề xuất lịch giờ Việt Nam; Wokwi route/dashboard scope còn hỏi người dùng. Lượt Control chỉ đọc/điều phối, không chạy lại tests hoặc sửa production code.

- **Nhận checkpoint LOCAL, 20/10:** Implement bàn giao `IMPLEMENT_LOCAL_BROKER.md`, package Mosquitto, firmware TLS và sửa C-B01–C-B05, flow 42 nodes. Implement báo 15/15 matrix trên broker ephemeral, regression lib 5/5 và function 7/7, build pass, backup/restore đã thử; các kết quả này chưa được Review độc lập. Control chỉ đọc report/log và xác minh 19/19 file manifest LOCAL-20261019 cùng các working file chính khớp; không chạy lại broker hoặc tests trong lượt nhận này. Manifest hash `756998e42f73c8d8bb37080dd95b3d75336427a480401d7773423b3a268ecaa9`. Chưa provision CA/account dùng thật, chưa import, Wokwi/E2E Not run. Prompt Review tại [.agent/tasks/deadline-2026-10-22/REVIEW_LOCAL_PROMPT.md](.agent/tasks/deadline-2026-10-22/REVIEW_LOCAL_PROMPT.md). Các trạng thái cũ bên dưới là lịch sử.

- **Hosting mới nhất D-14:** broker riêng và Node-RED chạy trên laptop; tắt laptop thì hệ thống dừng, người dùng chấp nhận. Không cần VPS/24-7. Các ghi chú “hosting/ngân sách đang chờ chọn” bên dưới là lịch sử. Đường Wokwi tới broker local cần Implement giải quyết trong kiến trúc laptop, không tự đổi sang cloud hoặc mua gói gateway/tunnel. Prompt `IMPLEMENT_LOCAL_BROKER_PROMPT.md` đã cập nhật.

- **PRIVATE_BROKER_PLAN nhận 19/10:** Implement đã lập kế hoạch Mosquitto local + các hướng hosting, chưa triển khai. Control ghi các hiệu chỉnh tại [.agent/tasks/deadline-2026-10-22/CONTROL_PRIVATE_PLAN_NOTES.md](.agent/tasks/deadline-2026-10-22/CONTROL_PRIVATE_PLAN_NOTES.md), đặc biệt không bắt buộc recreate Node-RED, hostname TLS phải fail khi sai cả trên ESP32, tách broker crash khỏi client LWT. Hosting/ngân sách và quyền Wokwi đang chờ người dùng chọn. Có prompt bounded cho broker local: `IMPLEMENT_LOCAL_BROKER_PROMPT.md`; không coi local-first là chốt hosting cuối.

- **Điều chỉnh sau B:** quyết định D-13 thay đề xuất broker công cộng trong audit/B/CONTROL_B_ASSESSMENT. T0 công cộng vẫn là log lịch sử kiểm tra CLI, không nghiệm thu broker riêng. Chưa có broker riêng triển khai hoặc tài khoản mới. Prompt hiện hành: [.agent/tasks/deadline-2026-10-22/PRIVATE_BROKER_PROMPT.md](.agent/tasks/deadline-2026-10-22/PRIVATE_BROKER_PROMPT.md). Giữ Node-RED/MQTT CLI hiện có; sửa lỗi B vẫn cần làm.

- **Checkpoint B mới, 19/10:** Implement đã sửa firmware hiện hành để thêm Wi-Fi/MQTT, tạo `simulation/wokwi_v2/` và `nodered/mypet-flow.json` (chưa import). Build/lint/T0 và runtime Node-RED có kết quả do Implement báo/có log; Wokwi M-tests và E2E chưa chạy. Control xác minh snapshot hash và tái hiện lỗi ACK bằng chạy function thực từ flow trong Node.js; chưa chạy runtime. Cần sửa expiry khi chưa sync giờ, retained-command handling, ACK lifecycle, freshness và kiểm tra network blocking servo closure. Xem [.agent/tasks/deadline-2026-10-22/CONTROL_B_ASSESSMENT.md](.agent/tasks/deadline-2026-10-22/CONTROL_B_ASSESSMENT.md). Những mô tả firmware chưa có MQTT bên dưới là lịch sử trước checkpoint B. Broker/library/timing/import chưa ghi thành quyết định người dùng khi chưa có xác nhận.

- **Người dùng xác nhận thêm 19/10:** Node-RED đã cài trên máy và đã tải MQTT CLI để debug. Implement kiểm tra executable/phiên bản và runtime hiện có để dùng lại; không mặc định cài lại. Báo cáo 17/10 có ghi `mqttx-cli`; tên/phiên bản CLI hiện hành và kết nối broker cần xác minh. CLI giúp kiểm tra từng đoạn MQTT, không thay bằng chứng firmware Wokwi E2E.

- **Đối chiếu tài liệu/source ngày 19/10:** đã có [báo cáo Node-RED Docker ngày 17/10](evidence/W04/nodered-docker-20261017.md) và ảnh thực hành trong `evidence/W04/`. Báo cáo ghi nhận Node-RED, adminAuth, HTTP flow, MQTT test.mosquitto.org, parser và chart nhiệt độ/độ ẩm; phần chart còn thiếu ảnh hiển thị. Đây là bằng chứng thực hành nền, chưa phải demo MyPet E2E. Lượt Control này chưa kiểm tra runtime Docker/browser/broker đang chạy. `STATUS.md` cũ ghi Node-RED chưa triển khai cần hiểu là lịch sử trước bằng chứng này.
- **Source firmware kiểm tra 19/10:** `main.cpp` và `platformio.ini` vẫn chỉ có ESP32Servo, chưa có Wi-Fi/MQTT/HX711. Chưa thấy flow export MyPet trong workspace. Không kết luận dịch vụ đang triển khai bên ngoài workspace từ việc thiếu file.

- **Kiểm tra MQTT/Node-RED ngày 04/10:** source hiện hành chưa có Wi-Fi/MQTT; chưa tìm thấy Node-RED flow trong workspace; Node-RED không có trong npm global, userDir mặc định không tồn tại; TCP local 1880/1883/8883 từ chối kết nối, Docker đang chạy không có Node-RED/MQTT. Các ca MQTT/TLS, telemetry, command/ACK và lịch đều **Not run** do thiếu hệ thống cần thử. [Bằng chứng kiểm tra](evidence/W04/mqtt-nodered-preflight-20261004.md). Nếu dịch vụ nằm ở cloud/máy khác/cổng khác, cần lấy đúng endpoint hoặc cấu hình trước khi kết luận về môi trường đó.

- **Có trong workspace:** firmware ESP32 Tuần 2, Wokwi diagram HC-SR04/servo/nút, PlatformIO project; build và Wokwi CLI lint/run ngày 25/09; 7/7 ca T2 có log/CSV với giới hạn bằng chứng ghi tại `REVIEW.md`.
- **Người dùng quan sát trực tiếp trên Wokwi ngày 27/09:** FEED làm servo chạy chu kỳ đúng trong lần thử; thao tác nhấn lặp đã thử chỉ có một chu kỳ; FAULT làm LED xanh trên bo sáng và FEED không tác động servo. Chưa thấy file video/ảnh lưu trong `evidence/` cho quan sát này. Không cần làm lại toàn bộ T2 chỉ vì thiếu file video; có thể ghi clip ngắn làm bằng chứng nộp bài.
- **Chưa triển khai:** HX711/cân chén trong firmware và diagram, Wi-Fi/MQTT/TLS, Node-RED Scheduler, dashboard, phần cứng/cơ cấu/hạt thật, phép cân gram thật, thử chống kẹt thật.
- **Giới hạn phát biểu:** `ACTION completed` và góc servo trong Wokwi chứng minh lệnh/chuyển động mô phỏng, chưa chứng minh cửa cơ khí thật đã đóng hoặc gram hạt đã rơi.

## 4. Giả thuyết kẹt hạt: kiểm tra trước khi chọn servo

### Ba rủi ro ưu tiên do người dùng nêu ngày 27/09

| ID | Rủi ro | Kiểm chứng/điều kiện chấp nhận | Ranh giới hiện tại |
|---|---|---|---|
| RISK-01 | Kẹt, nghiền hoặc rò hạt ở cửa xả; thời gian mở servo không cho gram lặp lại | Dùng đúng hạt lớn nhất; thử nhiều lượt ở thùng gần rỗng và tải mục tiêu 2–2,5 kg; ghi gram/lượt, hạt kẹt/nghiền/rò, góc cửa thực tế. So với cân chén khi có phần cứng. | Đây là rủi ro demo cơ khí, chưa có số liệu; Wokwi không mô phỏng tải hạt. |
| RISK-02 | Nguồn chung 5 V 3 A, dây/đầu nối hoặc bộ ổn áp có thể làm sụt áp khi servo kéo tải và ESP32 phát Wi-Fi | Khi có mạch thật, đo điện áp tại nhánh servo và 3,3 V của ESP32 lúc khởi động/kéo tải, quan sát reset/brownout; kiểm tra dòng, dây, đầu nối và chung GND. Không chốt nguồn theo nhãn 3 A một mình. | Chưa đo; không khẳng định adapter 5 V 3 A chắc chắn thiếu hoặc đủ. Không tiết kiệm nguồn/dây để ép 500.000đ. |
| RISK-03 | Mất mạng/điện, laptop Node-RED tắt hoặc hai lịch phát lệnh trùng | Bản đầu: Node-RED là nơi phát lịch; nếu nó không chạy thì ghi mất cữ, không xả bù khi trở lại. Mỗi lệnh về sau có `requestId`/thời hạn, thiết bị từ chối lệnh trùng/quá hạn; không dùng retained feed command. | MQTT/Node-RED chưa triển khai. Không thêm lịch cục bộ ESP32 trong slice hiện tại. |

[TowerPro](https://towerpro.com.tw/product/mg996R/) ghi dòng stall MG996R chính hãng 1,4 A; [Espressif](https://docs.espressif.com/projects/esp-hardware-design-guidelines/en/latest/esp32/schematic-checklist.html) lưu ý xung dòng khi ESP32 phát RF có thể làm sụt rail 3,3 V và khuyến nghị nguồn/đệm phù hợp. Hai thông số này **không** đủ để kết luận adapter 5 V 3 A đang dự toán sẽ reset máy; phải đo cả đường dây, bộ ổn áp trên bo và tải thực. [MQTT 5.0 của OASIS](https://docs.oasis-open.org/mqtt/mqtt/v5.0/mqtt-v5.0.html) cho phép bản tin QoS 1 được nhận lặp, nên `requestId`/chống xả trùng là trách nhiệm ứng dụng khi triển khai W4.

Phân loại ca kẹt trên mẫu hạt thật:

| Dấu hiệu quan sát | Nguyên nhân cần phân biệt | Cách kiểm tra |
|---|---|---|
| Servo không tới góc đặt hoặc rung/khựng | Thiếu mô-men, nguồn sụt, tay đòn quá dài, ma sát cửa | Quay video cửa và servo; đo điện áp nguồn khi tải; thử cùng cửa với thùng gần rỗng và 2–2,5 kg |
| Servo/cửa mở đúng nhưng không có hạt rơi | Hạt tạo cầu phía trên miệng phễu, cửa/ống quá hẹp hoặc đường hạt tắc | Quan sát vùng trên cửa qua cửa sổ/thùng trong; thử các cỡ và hình dạng hạt, phễu đầy/gần cạn |
| Hạt rơi nhưng cửa không đóng kín/rò hạt | Hạt bị kẹp tại mép cửa, hình dạng cửa, độ hở, vị trí hành trình | Kiểm tra hạt bị nghiền, hạt lọt mép, lượng rò sau khi đóng; không tăng lực trước khi sửa hình học |
| Servo chạy và log báo thành công nhưng chén không tăng khối lượng | Hết hạt, kẹt phía trên, rơi lệch chén, hoặc cân lỗi | Kiểm tra chén/cân và đường hạt; log trạng thái `NO_FOOD_DELIVERED` chỉ là dấu hiệu, chưa đủ để kết luận một nguyên nhân duy nhất |

[TowerPro công bố MG996R](https://towerpro.com.tw/product/mg996R/) có mô-men **stall** 9,4 kg·cm ở 4,8 V / 11 kg·cm ở 6 V, dòng khi stall 1,4 A; đây là thông số của hàng chính hãng, chưa xác nhận cho chiếc servo nhóm mua hoặc cho cơ cấu thật. [Jenike & Johanson](https://jenike.com/solutions/solve-or-prevent-poor-flow/) giải thích cầu hạt có thể hình thành **trên** cửa phễu; tăng lực cho cửa không mở được cầu hạt ở vị trí khác. [Trixie](https://backend.trixie.de/de/public/pdf/download/749208/) lưu ý hạt quá lớn/dẹt/nhiều vụn có thể kẹt; [Catit](https://www.catit.com/products/catit-pixi-smart-feeder/) xử lý bằng cả hình học cơ cấu, vách quét mềm và quay ngược khi tắc, chứ không chỉ dùng motor khỏe.

**Quyết định thử nghiệm:** dùng đúng hạt người dùng sẽ đo ở nhà, thử cửa dưới tải gần rỗng và tải mục tiêu, ghi góc thực/gram rơi/lần kẹt/điện áp. Nếu xác nhận thiếu mô-men sau khi nguồn và hình học ổn, mới so servo khác. Không coi Wokwi là phép thử kẹt cơ khí.

## 5. Công việc kế tiếp và quyền sửa

1. **Control:** duy trì file này, `STATUS.md`, quyết định của người dùng và nguồn; chuẩn bị prompt cho `grill`, `implement`, `review`. Control không tự gửi tin nhắn sang ba session; người dùng tự chuyển prompt.
2. **Grill:** kiểm tra giả thuyết servo khỏe, tiêu chí chọn cơ cấu/cảm biến và thử nghiệm ít tốn kém; đề xuất quyết định với trade-off, không sửa firmware hoặc tự chốt kiến trúc.
3. **Implement:** sau khi đọc file này, làm slice W3/V2 hẹp trên bản code hiện có: HX711 mô phỏng ở chén, đọc/đánh dấu hợp lệ, từ chối xả khi còn hạt trên ngưỡng thử nghiệm; giữ W2 snapshot và hành vi FEED/FAULT. Không viết lại toàn bộ hoặc tự đổi servo/cơ cấu/capacity.
4. **Review:** sau một checkpoint implement cố định, đối chiếu với brief, quyết định đã chốt, test và bằng chứng. Phân biệt lỗi code, lỗi mô phỏng, rủi ro phần cứng chưa kiểm chứng và thiếu bằng chứng. Không tự sửa cùng file với implement.

Mỗi session đọc file này lúc bắt đầu và khi nhận lượt mới, rồi trả về: **quyết định đề xuất hoặc file đã sửa, lệnh/test thực chạy, kết quả, giới hạn, và việc còn mở**. Chỉ session control nhập quyết định mới vào bảng D-xx khi người dùng xác nhận. Không commit/push, mua linh kiện hay đổi kiến trúc lớn nếu người dùng chưa yêu cầu.

## Dọn repo 05/12/2026 (sau buổi bảo vệ)

Người dùng yêu cầu dọn repo cho gọn và chuyên nghiệp. Bản đang chạy được chuyển ra khỏi `work/`:
`work/fw-port-20261203-r3/pet_feeder_esp32` → `firmware/pet_feeder_esp32`, `…/tests` → `firmware/tests`;
`work/ui-a2-20261203` → `nodered/dashboard`; `work/emqx-mongo-20261123-r2` → `nodered/mongo-history` (bỏ script build
và bản vá cũ, fixture test giữ trong `tests/fixtures/`); báo cáo implement → `docs/reports/`. Đã xoá khỏi Git: các vòng
`work/` cũ, firmware V2 cũ, `nodered/` 24/10, `tests/`, `mosquitto/`, `prototypes/`, `.pi/`, task `.agent` cũ, handoff
gốc cũ. Các đường dẫn `work/...` trong nhật ký bên trên là lịch sử, xem lại bằng Git trước commit dọn dẹp. Sau khi
chuyển: firmware host tests pass, Mongo history 20/20, dashboard harness 112/112, `npm run build` cho ra
`flows-a2.json` giống hệt byte.
