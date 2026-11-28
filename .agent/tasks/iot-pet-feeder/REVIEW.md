# Review — IoT Pet Feeder #27

**Loại:** audit 24/09 và review độc lập S1 ngày 25/09/2026; chưa có Git commit làm fixed point. **Verdict hiện tại:** 7/7 ca có bằng chứng chạy mô phỏng và kết quả Serial phù hợp, nhưng S1/AC-01 chưa đủ bằng chứng hình ảnh/video cho LED và chuyển động servo; không gọi là 7/7 được xác minh đầy đủ về actuator.

## Findings đang mở

| ID | Mức | Phát hiện và tác động | Điều kiện liên quan | Cách đóng |
|---|---|---|---|---|
| R-01 | Closed 25/09 | PlatformIO build thành công; Wokwi CLI lint (0 lỗi, 1 info) và run in banner. Có phiên bản tool và exit code trong `STATUS.md`, build/lint log trong `evidence/W02/`. Việc đã chạy CLI không chứng minh phần cứng thật. | AC-01, AC-02 | Đóng phần thiếu toolchain/build/run; không suy rộng thành AC-02 |
| R-02 | Closed 25/09 (phạm vi chạy ca) | CSV đã ghi actual/Pass và có YAML + Serial log riêng cho T2-01–T2-07; không còn là `Not run`. Mức chứng minh của LED/servo được tách thành R-07/R-08. | AC-01 | Đóng việc chưa chạy 7 ca, không đóng xác minh actuator |
| R-03 | P1 | Chưa có MQTT, Node-RED, Dashboard; chưa đạt uplink/downlink và 4 tầng vận hành | AC-03 đến AC-08 | Hoàn thành slices S3–S5 và demo E2E |
| R-04 | Closed 24/09 | Đã sửa user flow, slide 13 và script: thiết bị ra lệnh đóng, người dùng kiểm tra cửa trực tiếp; bản cơ sở chưa có cảm biến vị trí | AC-02, AC-10 | Mở lại nếu code/slide về sau khẳng định tự xác nhận vị trí cửa |
| R-05 | P2 | BOM 500.000đ dựa trên dự toán cũ và hỗ trợ cơ khí; chưa có giỏ hàng đã xác nhận | Hardware bonus | Kiểm tra giá và phí ship trước khi mua; ghi BOM thực tế sau mua |
| R-06 | P2 | Slide và roadmap mô tả một số chức năng tương lai; khi báo cáo tiến độ phải phân biệt “dự kiến” với “đã chạy” | AC-09, AC-10 | Cập nhật PPT/DOCX theo `STATUS.md` và bằng chứng checkpoint |
| R-07 | P1 | T2-05: `scenarios/t2-05.yaml` dùng `x`, thấy `FAULT` và `expect-pin esp:D2 value:1`; log Serial không hiển thị mức chân hoặc LED, diagram không có LED rời. GPIO2 HIGH theo scenario/`STATUS.md` không phải bằng chứng trực quan đèn trên board đã sáng. Chưa có video/ảnh tại `evidence/W02/`. | T2-05, AC-01 | Lưu video/ảnh thấy LED khi FAULT (hoặc sửa cách diễn đạt thành chỉ xác nhận GPIO2 HIGH); nếu muốn xác nhận nút đỏ, chạy thêm nhánh bấm FAULT |
| R-08 | P1 | T2-06: `T2-06-feed-cycle-20260925.log` ghi `ACTION accepted servo=open`, `FEEDING`, `ACTION completed servo=closed`, `IDLE`, nhưng đây là chuỗi thông báo do firmware in, không đo góc PWM/chuyển động servo; scenario không `expect-pin` servo và không có video. Không thể xác nhận servo thực sự mở rồi đóng từ log này. | T2-06, AC-01 | Lưu video mô phỏng thấy servo mở/đóng một lần hoặc phép đo tín hiệu/góc độc lập; kiểm tra cơ khí thật riêng nếu khẳng định đã xả hạt |
| R-09 | P2 | T2-07: scenario giữ `button1.pressed=1` qua `wait-serial ACTION completed` và thêm 700 ms mới nhả; log có đúng 1 `accepted`, 1 `completed`, 0 `rejected` và các dòng `IDLE` sau đó. Điều này hỗ trợ kết luận không lặp trong **một lần chạy này**, chưa chứng minh mọi độ dài giữ/rung nút. Log riêng không chứa timestamp hay exit marker (exit 0 chỉ được ghi trong `STATUS.md`), nên không nên diễn đạt là đã thử độ bền nhiều lần. | T2-07, AC-01/AC-02 | Giữ verdict Pass có giới hạn; nếu cần khẳng định độ bền, chạy thêm các lần giữ dài/rung nút, lưu output có timestamp/exit code |

## Quy tắc review từng slice

1. Chọn một checkpoint cố định: danh sách file + thời điểm hoặc bản ZIP; nếu sau này có Git thì ghi base/head SHA. Mọi reviewer xem cùng checkpoint.
2. Một review theo **brief/spec**: đối chiếu từng acceptance criterion với source và bằng chứng chạy.
3. Một review theo **code/standards**: kiểm tra logic, giới hạn sensor/servo, giữ code dễ giải thích cho nhóm.
4. Một người sở hữu runtime/Wokwi để tránh các reviewer chạy đè một mô phỏng hoặc sửa cùng CSV.
5. Findings phải nêu kịch bản lỗi, file/vị trí, bằng chứng, ảnh hưởng và cách sửa nhỏ nhất. Không đánh dấu xong bằng suy đoán.

## Review log

### 24/09/2026 — Audit khởi đầu

- Đối chiếu trực tiếp workbook của giảng viên và các file trong workspace.
- Tạo `docs/WEEK1_BASELINE.md` và task packet để lộ trình, code và slide dùng cùng tiêu chí.
- Không sửa firmware trong audit này.
- S1 vẫn chờ build và kiểm thử local.
- PowerPoint V10.2: 26 slide, chỉ slide 13 đổi text, slide 25 vẫn Hidden; shape/media/notes counts giữ nguyên và kiểm tra layout không báo lỗi. Script V10.2: render 16 trang, kiểm tra từng trang và câu slide 13 khớp slide mới.

### 25/09/2026 — Review độc lập checkpoint S1

Phạm vi đọc: `TASK.md`, `STATUS.md`, `REVIEW.md`, source/config/diagram `firmware/pet_feeder_esp32/`, `simulation/wokwi_week2/test-cases.csv`, toàn bộ scenario và log `evidence/W02/`. Không chạy lại mô phỏng, không sửa firmware/CSV. `src/main.cpp` khớp byte-for-byte `simulation/wokwi_week2/sketch.ino`; hai diagram cũng khớp. Không có Git SHA, video hoặc ảnh trong `evidence/W02/`. `pio-run-20260925-build2.log` có SUCCESS; lint ghi exit 0; run banner ghi TEST PASSED. `STATUS.md` ghi exit 0 cho các scenario, nhưng log Serial từng ca không tự chứa exit marker, vài dòng cuối bị cắt khi kết thúc capture.

| Ca | Đối chiếu scenario → log thực tế | Kết luận theo bằng chứng |
|---|---|---|
| T2-01 | Đặt 5 cm → 5,1 cm, 99,7%, IDLE | Pass mức sensor/state mô phỏng |
| T2-02 | Đặt 15 cm → 15,2 cm, 49,1%, IDLE | Pass mức sensor/state mô phỏng |
| T2-03 | Đặt 22 cm → `low_food_enter`, 22,3 cm, 13,5–13,6%, `lowFood:true` | Pass cảnh báo mô phỏng |
| T2-04 | Đặt 24 cm rồi bấm FEED → 24,3 cm, 3,4–3,5%, `ACTION rejected reason=food_level_at_or_below_5_percent` | Pass nhánh từ chối; không có `accepted` trong log |
| T2-05 | Gửi `x` (nhánh hợp lệ của CSV), log `sensorValid:false`, `FAULT`; scenario kiểm `esp:D2=1`, theo `STATUS.md` exit 0 | Pass fault/state và kiểm chân theo CLI; **chưa xác minh bằng hình ảnh LED sáng**, chưa thử nút đỏ (R-07) |
| T2-06 | Đặt 15 cm, bấm/nhả FEED; log `accepted` → `FEEDING` → `completed` → `IDLE` | Pass luồng điều khiển; **chưa đo/quan sát servo mở rồi đóng** (R-08) |
| T2-07 | Giữ FEED qua `completed` và 700 ms tiếp, rồi nhả; log 1 `accepted`, 1 `completed`, 0 `rejected`, IDLE sau chu kỳ | Pass một lần giữ nút trong scenario; giới hạn bằng chứng theo R-09 |

Đối chiếu code: `updateButton()` chỉ gọi `requestFeed()` ở sườn nhấn LOW đã debounce 35 ms; `requestFeed()` chặn khi không IDLE, sensor lỗi hoặc `levelPct <= 5`; `updateFeeding()` viết góc đóng sau 800 ms, rồi in `completed`. Các quan sát tương thích code nhưng Serial là lời báo của firmware, **không phải phép đo độc lập trên actuator**. `updateIndicators()` viết HIGH cho GPIO2 ở FAULT; `expect-pin` kiểm mức chân theo scenario, không kiểm độ sáng bằng camera. T2-07 có chứng cứ giữ qua hết chu kỳ nhờ thứ tự scenario, không nhờ timestamp trong log.

**Ranh giới kết luận:** simulation/Serial và nhánh từ chối đã có bằng chứng; AC-01 theo `TASK.md` còn yêu cầu video và phản ứng actuator quan sát được nên chưa đóng trọn. Không có phép đo nguồn, Echo 5 V, mô-men/góc servo, cửa xả, hạt hoặc gram trên hardware; `ACTION completed` không xác nhận lượng hạt hay cửa đóng vật lý. AC-02 (W3) và AC-03–08 không được suy ra từ 7 log W2; R-03, R-05, R-06 giữ mở theo mốc riêng. Chưa bắt đầu MQTT.
