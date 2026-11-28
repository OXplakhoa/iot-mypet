# MEASUREMENT & HISTORY PLAN — gram thật, lịch sử bền, thống kê giờ/ngày

**Ngày:** 24/10/2026 · **Trạng thái:** **BẢN ỨNG VIÊN S0.1 — KẾ HOẠCH, CHƯA TRIỂN KHAI.** Bản gốc: `../MEASUREMENT_AND_HISTORY_PLAN.md`; bản S0 đã review: `../revised-s0/MEASUREMENT_AND_HISTORY_PLAN.md`.
Không có HX711 trong firmware hiện hành, không có bảng SQLite nào được tạo, không có node DB nào
được cài. Tài liệu này mô tả **hợp đồng đề xuất** để một lượt build sau thực hiện.

Đọc cùng: `PURCHASE_BRIEF.md` §6–§8 (điện, cơ khí, số đo), `WOKWI_PLAN.md` (mô phỏng),
`.agent/tasks/iot-pet-feeder/STATUS.md` (trạng thái thật).

---

## 1. Câu hỏi phải trả lời đúng

| Câu hỏi | Câu trả lời được phép | Câu trả lời **không** được phép |
|---|---|---|
| Máy đã cấp bao nhiêu gram vào chén? | Số đo được, có điều kiện hợp lệ, có thể NULL | Suy từ thời gian mở servo; suy từ ACK `completed`; lấy 0 khi không đo |
| Mèo đã ăn bao nhiêu? | **Không trả lời trong đợt này** | Lấy "gram cấp" trừ "gram còn lại" rồi gọi là gram ăn |
| Hôm nay cho ăn mấy lần? | Đếm chu kỳ `completed` | Đếm số bản tin MQTT nhận được (QoS 1 có thể giao lặp) |
| Mức hạt trong thùng? | % ước tính từ HC-SR04, có `sensorValid` | Gọi % là khối lượng; coi 0 % là hết hạt chắc chắn |
| Lệnh trước có chạy không? | `completed` / `rejected` / **UNKNOWN** | Coi timeout là "chưa chạy"; tự gửi lại |

---

## 2. Đo gram: đặt load cell ở đâu, chọn tải bao nhiêu

### 2.1 Vị trí

**Đề xuất: load cell đặt dưới bàn cân của chén, không đặt dưới thùng hạt.**

| Phương án | Ưu | Nhược | Kết luận |
|---|---|---|---|
| **A. Dưới bàn chén (chọn)** | Đo trực tiếp thứ người dùng quan tâm; tải nhỏ (0,3–1 kg); thay chén không ảnh hưởng thùng; thấy được mèo ăn | Mèo/người chạm chén làm nhiễu; cần chống quá tải | **Chọn** |
| B. Cả máy trên load cell | Một điểm đo | Tải 3–5 kg, thùng cao → mô-men lật; rung; khó chống quá tải; đổi hạt/thùng làm lệch | Không chọn |
| C. Load cell ở chân đế từng phần | Cân bằng | Nhiều cell/đường tải, phức tạp, sai số cộng dồn | Không chọn |

### 2.2 Tải định mức

- Chén rỗng + hạt kỳ vọng: **0,3–1,0 kg**.
- Mèo bước lên vành chén: có thể **3–5 kg** trong vài giây.
- Chọn **load cell thanh 5 kg** (không phải 1–2 kg): 2 kg sẽ bão hoà khi mèo tì vào, mất dữ liệu
  và có thể hỏng cơ học.
- **Chặn quá tải cơ khí** (2 vít, khe hở ban đầu 0,3–0,5 mm): giá trị 0,3–0,5 mm là **giá trị tạm**;
  giá trị cuối = f(độ võng định mức của đúng cell, hình học lắp), chốt tại phép đo M5/M8 trước khi
  gia công. Không có khe chung nào được coi là bảo vệ đúng cho mọi cell.
- Một load cell **không** chứng minh được mặt bàn đã tì vít chặn hay chưa. Khi số đọc bất thường,
  firmware chỉ được ghi **`overload_suspected` / NULL**, không được khẳng định "đã chạm chặn".

#### 2.2.1 Kích thích load cell và mức logic HX711 (chọn A/B/C/D bằng phép đo M10)

Thông tin seller do Control kiểm ngày 24/10/2026 trên
https://hshop.vn/cam-bien-loadcell-5kg: cell 5 kg kích thước 80 × 12,7 × 12,7 mm, **kích thích
5–10 V**, độ nhạy 1,0 ± 0,1 mV/V; trang được kiểm **không** cung cấp bản vẽ ren/độ võng theo model.
Đây là thông tin seller, chưa phải datasheet đầy đủ của đúng chiếc cell sẽ nhận.

Vì vậy **không** được tuyên bố "cấp cả board HX711 bằng 3,3 V là đúng" như bản A:

| Phương án | Điều kiện | Rủi ro | Quyết định |
|---|---|---|---|
| A. Board HX711 có **hai rail riêng** (AVDD 5 V cho cell, DVDD 3,3 V cho logic) | Xác nhận board thật có tách rail; M10 đo DOUT mức cao ≤ 3,3 V | Board giá rẻ thường nối chung VCC; mua nhầm là sai | Chọn A **chỉ khi** M10 đạt; nếu không, chuyển B |
| B. HX711 cấp 5 V + **level shifter hai chiều** cho DOUT/SCK | Đo VIH của HX711 và mức SCK 3,3 V; DOUT 5 V không vào GPIO | Thêm 2 kênh level shifter, thêm điểm hỏng | Chọn B khi board chỉ có một VCC 5 V; đo lại M10 sau khi lắp |
| C. Cấp cả board 3,3 V | Nằm **ngoài** khoảng kích thích 5–10 V của seller | Tín hiệu nhỏ hơn, sai spec cell | **Loại C** — không dùng |
| D. Mua cụm cell + board đã công bố chạy 3,3 V | Có tài liệu của đúng cụm | Giá chưa có | Thêm dòng RFQ **E-04C** (cell + board 3,3 V) để so giá |

Thứ tự quyết định: (1) nhận board HX711; (2) đo M10 (DOUT cao, SCK 3,3 V); (3) chọn A hoặc B;
(4) nếu cả A và B không đạt, chuyển D và lấy báo giá E-04C. Không có phương án nào được coi là đã
kiểm chứng trong tài liệu này.

### 2.3 Hiệu chuẩn

Trình tự (làm trên máy đã lắp, mặt bàn không chạm thành hộp):

**Quy ước chuẩn (duy nhất): tare trên bàn cân trống, không có chén.** Zero nội bộ = mặt bàn trống.
Khối lượng chén rỗng được ghi **riêng** và dùng để suy ra giá trị hiển thị; không tare lại theo chén.

1. **Zero nội bộ**: bàn cân trống, không chén, không chạm tay. Ghi `raw_zero`.
2. Đặt **quả cân chuẩn 200 g** đúng tâm bàn (không chén). Ghi `raw_200`.
3. `scale_counts_per_g = (raw_200 − raw_zero) / 200`.
4. **Chén rỗng**: đặt chén rỗng lên bàn, đọc 3 lần, ghi `emptyBowlMassG` (trung bình). Đây là mốc
   `bowlPresent`, **không** phải zero nội bộ.
5. Kiểm tuyến tính: **50 g** và **200 g** đặt **trong chén** phải đọc lại trong **±2 g** (sau khi
   trừ `emptyBowlMassG`); nếu lệch, ghi lại và tăng số mẫu trung bình. Đây là **mục tiêu nghiệm thu**,
   chưa phải độ chính xác đã chứng minh.
6. Ghi hệ số + `emptyBowlMassG` + `calVersion` + ngày hiệu chuẩn vào **NVS** (không hard-code).
7. **Sao lưu** hệ số + `emptyBowlMassG` + `calVersion` ra ngoài thiết bị (bảng giấy hoặc DB backup).
   Khi flash lại/đổi partition/erase NVS, phải hiệu chuẩn lại; **không** mặc định mọi lần nạp
   firmware đều xoá NVS — điều đó phụ thuộc quy trình nạp và partition.
8. Kiểm drift: sau 10 phút, chén rỗng phải đọc `emptyBowlMassG ± 1 g` (không phải 0 nội bộ). Nếu
   trôi nhiều, ghi nhận và chỉ tare lại khi **bàn trống**; nếu đã tare nhầm khi có chén, hiệu chuẩn
   lại từ bước 1 và đánh dấu `calVersion` mới.

**Không hiệu chuẩn = không có gram.** Trạng thái `uncalibrated` → `dispensedG: null`,
`massStatus: "uncalibrated"`. Trung bình nhiều mẫu **không** sửa được tare sai hay phi tuyến hệ thống.

---

## 3. Chu kỳ đo: trước – xả – lắng – sau

### 3.0 Metric được phép công bố

`dispensedG` chỉ được định nghĩa là **khối lượng máy đã cấp trong một cửa sổ mà tiếp cận của mèo
được kiểm soát hoặc quan sát**. Nó không phải "chênh lệch khối lượng chén" nói chung.

Ba chế độ truy cập; người dùng chọn một. Khi chưa có quyết định, mặc định là M3:

| Mã | Chế độ | Cách đảm bảo | Được ghi `dispensedG`? | Giới hạn |
|---|---|---|---|---|
| M1 | **Giám sát không tiếp xúc** (demo) | Người vận hành giữ mèo ra khỏi chén trong toàn bộ cửa sổ và xác nhận | Có, nhãn `supervised` | Phụ thuộc con người; không dùng được khi vắng nhà |
| M2 | **Kiểm soát truy cập vật lý** | Hốc/nắp chắn chỉ mở sau khi xả và đóng trước khi mèo tới; cần thử cơ khí | Có, nhãn `access_controlled` | Cần chế tạo thêm; chưa có thiết kế/giá |
| M3 | **Không giám sát, mèo tự do** | Không có gì chặn | **Không** | Chỉ lưu `net_bowl_delta_g` + `mass_status='unverified_access'`; không cộng vào gram |

**Mặc định khi chưa chọn: M3.** Không có gram hợp lệ nào được ghi ở M3.

> **Bất biến:** hai đầu ổn định **không** chứng minh không có tiếp xúc ở giữa. Không được suy
> "không thấy nhiễu ⇒ không có mèo". Vì vậy M3 không được thăng cấp thành số đo chỉ vì `beforeG`
> và `afterG` ổn định.

### 3.1 Trình tự và biên thời gian

```
 t0        t1                t2              t3                    t4
 │         │                 │               │                     │
 accepted  gate mở          gate đóng       settle 2,5 s         cửa sổ 1,0 s
           (servo 90°)      (servo 0°)      (tối đa 4,0 s)       → afterG
 │ baseline B (1,0 s, tối đa 1,5 s) │
```

| Bước | Biên cứng | Nếu không đạt |
|---|---|---|
| Baseline B | 1,0 s ổn định, tối đa 1,5 s | `beforeValid=false` → kết quả NULL |
| Mở cửa | 800 ms (theo firmware hiện hành) | — |
| Đóng cửa | ngay sau 800 ms | — |
| Lắng | 2,5 s, tối đa 4,0 s | `unstable` |
| Cửa sổ after | 1,0 s, tối đa 2,0 s | `unstable` |
| **Tổng cửa sổ khoá** | **≤ 12 s** kể từ `accepted` | watchdog giải phóng busy |

Mọi thời gian chờ đều có trần; không có vòng lặp "chờ đến khi ổn định" không giới hạn.

### 3.2 Điều kiện công nhận số đo

Số đo chỉ được coi là `mass_status='ok'` khi **tất cả** đúng:

1. `calValid=true`, `calVersion` khớp.
2. `beforeValid` và `afterValid`.
3. `bowlPresent=true` khi `emptyBowlMassG` khác NULL **và** `bowlMassG` nằm trong
   `[emptyBowlMassG − 100 g, emptyBowlMassG + maxFoodG]`; `maxFoodG` là ngưỡng thực nghiệm tạm **300 g**
   (chốt theo khẩu phần thật, **không** dùng để điều khiển khẩu phần). Cận dưới phát hiện mất chén;
   cận trên phát hiện tải lạ/mèo tì (cùng `overload_suspected`). `bowlMassG` là **gross gồm chén**.
   `emptyBowlMassG=NULL` → `bowlPresent=false`, trạng thái `no_bowl`/`uncalibrated`, không đo gram.
4. Không có `overload_suspected`.
5. Không có `interference_suspected` theo các dấu hiệu ở §3.3.
6. `netDeltaG` nằm trong `[no_food_floor, 200 g]`.
7. **Chế độ truy cập là M1 hoặc M2** và đã được ghi kèm (`access_mode`, `access_confirmed_by`).

Điều kiện 6–7 do **Node-RED** áp dụng; firmware chỉ báo `netDeltaG` + chất lượng, không biết
`access_mode`. Thiếu bất kỳ điều kiện nào → `dispensedG = NULL`, `mass_status` là lý do cụ thể.

`no_food_floor` là **ngưỡng thực nghiệm**, chốt sau M11 (đo nhiễu). Giá trị tạm để viết test:
**2,0 g**. Không được hạ ngưỡng trên giấy để "cho qua" một ca.

### 3.3 Nhiễu, tiếp xúc, ăn trong cửa sổ

Một load cell **không** phân biệt được:
- hạt rơi 8 g rồi mèo ăn 8 g;
- mèo tì nhẹ làm tăng biểu kiến 2–5 g;
- hạt rơi 3 g (dưới ngưỡng nhiễu).

Các dấu hiệu **chỉ để nghi ngờ**, không phải bằng chứng:
bước nhảy > 40 g trong < 300 ms; |dM/dt| > 15 g/s kéo dài; đảo chiều liên tiếp; `netDeltaG < −2 g`.

- Nếu có dấu hiệu → `interference_suspected`, NULL.
- Nếu **không** có dấu hiệu nhưng chế độ là M3 → `unverified_access`, NULL.
- Nếu **không** có dấu hiệu, chế độ M1/M2, nhưng `netDeltaG < no_food_floor` → `no_food_suspected`,
  NULL. **Không** ghi 0 g.
- Không có thuật toán nào khôi phục lượng đã cấp từ chênh lệch ròng khi có ăn/tiếp xúc. Tài liệu
  này không hứa điều đó.

### 3.4 Khoá nguồn cấp trong cửa sổ

Trong toàn bộ `accepted → terminal`, **mọi nguồn cấp** đều bị chặn:

| Nguồn | Cách chặn | Lý do trả về |
|---|---|---|
| Lệnh MQTT mới | `fn-build-cmd` đã chặn khi có `pending/accepted`; giữ nguyên | `blocked` (flow) |
| Lịch (inject) | cùng đường `fn-build-cmd` | `blocked` |
| Nút FEED tay | firmware từ chối khi `state != IDLE` (đang giữ `FEEDING` suốt cửa sổ) | `device_not_idle` |
| Nút FAULT | được phép; không mở cửa | — |

- Firmware **giữ `state='FEEDING'`** đến khi đo xong (không thêm enum mới), để flow và test hiện
  hành vẫn hiểu. Nếu sau này thêm state mới, phải cập nhật gate/test trước khi dùng.
- `completed` chỉ được phát **sau** khi có kết quả đo (ok hoặc lỗi). `accepted` vẫn phát ngay.
- Nếu đo lỗi, chu kỳ vẫn kết thúc bằng `completed` + `mass.status` lỗi; **không** trả `rejected`
  cho một lần đã mở cửa.
- Busy được giải phóng trong `finally`/watchdog; không có khoá vô hạn.
- Đóng servo và mở khoá **không** phụ thuộc mạng: ACK được đưa vào outbox, không gọi MQTT trong
  cửa sổ mở→đóng (giữ F-05/F-17 của firmware hiện hành).

### 3.5 Vì sao không đổi metric thành "chênh lệch ròng"

Nếu công bố `netDeltaG` là "gram đã cấp" thì mọi cữ không giám sát đều có thể sai mà vẫn mang nhãn
"đo". Đó là giảm phạm vi ngầm, không được phép. Chênh lệch ròng chỉ được lưu như **dữ liệu phụ**
(`net_bowl_delta_g`) với nhãn `unverified_access`, và không bao giờ được cộng vào tổng gram.

---

## 4. Hợp đồng dữ liệu đề xuất (additive — chưa tồn tại trong code)

Nguyên tắc: **không đổi field cũ**, chỉ thêm field mới; consumer cũ bỏ qua field lạ. Mọi field
mới đều có thể vắng mặt ở firmware cũ.

### 4.1 Telemetry (thêm vào bản tin hiện có)

```json
{
  "distanceCm": 12.4, "levelPct": 62.5, "sensorValid": true,
  "lowFood": false, "state": "IDLE", "msgSeq": 421, "uptimeS": 8123,
  "bootId": "b7f3a1c2",
  "bowlMassG": 143.2,
  "emptyBowlMassG": 120.4,
  "bowlPresent": true,
  "massValid": true,
  "massStatus": "ok",
  "calVersion": 3,
  "massSeq": 907
}
```

- `bowlMassG`: **gross** trên bàn cân theo zero nội bộ (bàn trống), **gồm chén**; không phải gram
  vừa cấp.
- `emptyBowlMassG`: khối lượng chén rỗng đã hiệu chuẩn; `null` nếu chưa có.
- `bowlPresent`: `bowlMassG` trong `[emptyBowlMassG − 100 g, emptyBowlMassG + maxFoodG]`
  (`maxFoodG` tạm 300 g, chốt sau; không phải tham số khẩu phần).
- Giá trị hiển thị cho người dùng `foodMassG = bowlMassG − emptyBowlMassG` là **suy ra ở UI/Node-RED**,
  không phải firmware tuyên bố. Chén rỗng hiển thị `0 ± 1 g`; zero nội bộ vẫn là bàn trống.
- `massValid=false` → `bowlMassG` phải là `null`, không phải 0.
- `massStatus` ∈ `ok | unstable | no_bowl | interference_suspected | overload_suspected |
  uncalibrated | sensor_fault`.
- `bootId`: cần cho chống trùng event (xem §6.5). Nếu chưa có, Node-RED phải chấp nhận rằng
  `msgSeq` **reset sau reboot**.
- Telemetry **không** mang `dispensedG`: firmware không biết chế độ truy cập M1/M2/M3.

### 4.2 ACK `completed` (thêm object `mass`)

```json
{
  "requestId": "m3k2x9ab", "status": "completed", "reason": "ok",
  "state": "IDLE", "levelPct": 62.1, "msgSeq": 425, "timeSync": true,
  "mass": {
    "beforeG": 120.4, "afterG": 145.1, "netDeltaG": 24.7,
    "status": "ok",
    "samples": 10, "stableMs": 1000,
    "interferenceSuspected": false,
    "overloadSuspected": false,
    "calVersion": 3
  }
}
```

- `beforeG`/`afterG` là **gross gồm chén** (cùng zero nội bộ); hiệu của chúng triệt tiêu khối lượng
  chén. Firmware chỉ báo **`netDeltaG` + chất lượng**, **không** báo `dispensedG`. Việc gọi một số là
  "đã cấp" là quyết định của lớp Node-RED theo chế độ truy cập (§4.3).
- Khi không hợp lệ: `"status": "interference_suspected"` (hoặc lý do khác), `netDeltaG` vẫn có
  thể có để debug, nhưng **không** dùng để tính tổng.
- `samples`/`stableMs` để chứng minh chất lượng đo, không phải để trang trí.
- Firmware cũ không có object `mass` → Node-RED ghi `mass_status='not_reported'`, `dispensed_g=NULL`.
- Nếu lần xả đã mở cửa, ACK cuối vẫn là `completed` kể cả khi đo lỗi; `rejected` chỉ dùng khi
  chưa hề mở cửa.

### 4.3 Chính sách truy cập → `dispensed_g` (Node-RED/DB)

`dispensed_g` là **khái niệm của Node-RED/DB**, không phải lời khai của firmware.

| `mass.status` | `access_mode` | `netDeltaG` | `dispensed_g` | `mass_status` lưu |
|---|---|---|---|---|
| `ok` | M1 `supervised` hoặc M2 `access_controlled` | ≥ `no_food_floor` | = `netDeltaG` | `ok` |
| `ok` | M3 `unattended` | bất kỳ | **NULL** | `unverified_access` |
| `ok` | M1/M2 | < `no_food_floor` | **NULL** | `no_food_suspected` |
| `unstable` / `no_bowl` / `overload_suspected` / `uncalibrated` / `sensor_fault` | bất kỳ | — | **NULL** | đúng lý do |
| `interference_suspected` | bất kỳ | — | **NULL** | `interference_suspected` |
| không có `mass` | bất kỳ | — | **NULL** | `not_reported` |

- `access_mode` do người vận hành/UI chọn và được ghi vào DB; firmware không suy ra.
- Không có nhánh nào biến NULL thành 0.
- M3 **không** bị chặn: hệ vẫn chạy, nhưng UI chỉ hiện "chưa xác minh", không hiện gram.

### 4.4 Event (thêm `bootId`, giữ nguyên phần còn lại)

```json
{ "event": "low_food_enter", "levelPct": 18.2, "msgSeq": 430, "bootId": "b7f3a1c2" }
```

### 4.5 Không thêm gì vào lệnh

Lệnh `feed` giữ nguyên `{requestId, action, source, issuedAt, ttlMs}`. Gram là **kết quả**, không
phải tham số điều khiển trong đợt này (không có "cho 12 g").

---

## 5. Vòng đời lệnh — giữ nguyên, không nới

Nguồn: `nodered/mypet-flow.json` (`fn-build-cmd`, `fn-ack`, `fn-sweep`, `fn-resolve`) và
`firmware/pet_feeder_esp32/src/feed_controller.h`. Đây là **hợp đồng hiện có**, không phải đề xuất
mới.

### 5.1 Trạng thái thực tế

| Trạng thái | Nghĩa | Có đo gram? | Retry? |
|---|---|---|---|
| `pending` | Đã gửi, chưa có ACK | Không | Không |
| `accepted` | Thiết bị nhận, đang chạy | Không | Không |
| `completed` | Thiết bị báo xong chu kỳ (sau khi đo xong) | **Có thể**, theo §4.3 | Không |
| `rejected` | Thiết bị từ chối, có `reason` | Không | Không |
| `timeout` | **UNKNOWN** — không có ACK cuối trong TTL+15 s | Không | **Không tự gửi lại** |
| `completed_after_timeout` / `rejected_after_timeout` | ACK muộn sau UNKNOWN | Có thể, đánh dấu muộn | Không |
| `resolved_unknown` | Người vận hành xác nhận đã kiểm tra; kết quả **vẫn UNKNOWN** | Không | Không |

Không có literal `unknown` trong flow. UNKNOWN được mã hoá bằng `timeout` / `resolved_unknown`.
Mọi schema/SQL/test phải dùng đúng các literal này.

`cycles` chỉ sinh dòng từ **accepted** (đã có khả năng mở cửa); `commands` sinh dòng từ **pending**.
Vì vậy lệnh pending timeout chỉ có dòng `commands`, không có `cycles`, và không bị đếm là chu kỳ.

### 5.2 Bảng chuyển trạng thái (theo flow hiện hành)

| Từ | Sự kiện | Sang | Ghi chú |
|---|---|---|---|
| (chưa có) | lệnh mới qua `fn-build-cmd` | `pending` | có `requestId`, `ttlMs` |
| `pending` | ACK `accepted` | `accepted` | `ackAt` cập nhật |
| `pending` / `accepted` | ACK `completed` | `completed` | sau khi đo xong |
| `pending` / `accepted` | ACK `rejected` | `rejected` | lưu `reason` |
| `pending` / `accepted` | quá TTL + 15 s | `timeout` | UNKNOWN; không prune |
| `timeout` | ACK `completed` muộn | `completed_after_timeout` | 1 dòng, cờ muộn |
| `timeout` | ACK `rejected` muộn | `rejected_after_timeout` | 1 dòng |
| `timeout` | người vận hành resolve | `resolved_unknown` | vẫn UNKNOWN, không gửi lại |
| `resolved_unknown` | ACK `completed` muộn | `completed_after_timeout` | flow ghi chú "record already resolved" |
| `resolved_unknown` | ACK `rejected` muộn | `rejected_after_timeout` | như trên |
| `completed` / `rejected` / `*_after_timeout` | ACK lặp | không đổi | duplicate bị bỏ |
| `pending` / `accepted` / `timeout` | ACK `duplicate` + `rejected` | không đổi | firmware báo lệnh trùng |
| terminal đã biết | quá retention 30 phút | bị prune | chỉ terminal đã biết |
| bất kỳ | quá retention | **không** prune nếu `timeout`/`resolved_unknown` | giữ UNKNOWN |

### 5.3 Bất biến

1. `completed` **không** đồng nghĩa có gram: `mass` có thể vắng hoặc lỗi.
2. Timeout **không** bị prune; chỉ resolve thủ công.
3. Không tự retry, không gửi bù cữ lỡ (D-10).
4. `duplicate` từ firmware không mở lại vòng đời đã accepted.
5. Chỉ chặn gửi lệnh mới khi có `pending`/`accepted` hoặc UNKNOWN chưa resolve.
6. `completed` chỉ phát sau khi kết thúc cửa sổ đo (thành công hay lỗi).
7. `rejected` chỉ dùng khi cửa chưa hề mở.
8. Busy được giải phóng có trần (watchdog ≤ 12 s), không khoá vĩnh viễn.

### 5.4 Ảnh hưởng lên flow hiện hành

- Flow đã chặn lệnh mới khi `pending`/`accepted`, nên việc giữ `accepted` đến hết cửa sổ đo là
  **tương thích**, không cần sửa gate.
- Điều kiện bắt buộc: firmware không được phát `completed` ngay sau khi đóng servo (hiện tại phát
  ngay). Đây là thay đổi firmware của slice sau, không phải thay đổi flow.
- Không thêm trạng thái device mới: giữ `FEEDING` suốt cửa sổ. Nếu thêm, phải sửa gate/test trước.
- Không đổi mục tiêu gram/khẩu phần/lịch trong đợt này (D-18).

---

## 6. Lưu lịch sử: so sánh và khuyến nghị

### 6.1 Hiện trạng: source giao vs runtime

- `nodered/mypet-flow.json` dùng `flow.set('history'|'pending'|'lastTelemetry'…)`.
- Trong **project giao** không có `settings.js`, nên project **không cấu hình** một store bền/truy vấn
  được. Điều này **không** chứng minh container/userDir đang chạy dùng memory: runtime có thể có
  `settings.js` riêng. **`contextStorage` thực tế của runtime chưa được kiểm trong tài liệu này.**
- Trong flow, `history` bị cắt còn **30 dòng**; `pending` là map trong RAM. Ngay cả khi runtime bật
  `localfilesystem`, dữ liệu vẫn không phải bảng sự kiện truy vấn được và có thể mất tới 30 s khi
  crash (theo tài liệu Node-RED).
- Không có node `sqlite`/`mysql`/`postgres` trong 67 node của flow.
- Hệ quả chắc chắn: **flow hiện tại không có lịch sử bền/truy vấn được**. Việc restart có làm mất
  `pending`/UNKNOWN hay không phụ thuộc runtime store, và **chưa được xác minh**.
- Bước kiểm tra bắt buộc trước khi chọn store: đọc `settings.js` của runtime đang chạy (hoặc
  `docker exec … cat /data/settings.js`) và ghi lại `contextStorage`; không suy từ checkout.

### 6.2 So sánh 4 phương án

| Tiêu chí | 0. Flow hiện tại (memory mặc định; runtime chưa xác minh) | 1. `localfilesystem` context | 2. SQLite (node-red-node-sqlite) | 3. DB ngoài (Postgres…) |
|---|---|---|---|---|
| Thêm dependency | Không | Không (có sẵn trong Node-RED) | **Có** (`sqlite3 ^6.0.1`, native) | Có + service riêng |
| Sống qua restart | **Không** | Có | Có | Có |
| Mất dữ liệu khi crash | Toàn bộ **nếu** runtime dùng memory | Tới **30 s** (ghi theo chu kỳ) | Gần như không (WAL) | Không |
| Chống trùng bằng ràng buộc | Không | Không (phải tự lọc) | **UNIQUE(request_id)** | Có |
| Truy vấn khoảng ngày/giờ | Không | Không (đọc cả file) | **SQL** | SQL |
| Ghi nguyên tử nhiều bảng | Không | Không | **SQL có transaction**; tích hợp module chưa kiểm | Có |
| Rủi ro khi thiếu module | — | — | Flow báo "missing types" nếu chưa cài | Cần service |
| Vận hành trên laptop | Đơn giản nhất | Đơn giản | Trung bình | Nặng |
| Phù hợp đồ án | Không đủ | Tạm | **Đủ** | Quá mức |

### 6.3 Khuyến nghị

**Dùng SQLite (`node-red-node-sqlite` 2.0.1) làm kho bền cho `cycles`, `commands`, `events`; dùng
memory context cho cache UI.** Lý do: ràng buộc UNIQUE + transaction giải quyết trực tiếp yêu cầu
"không double-count khi MQTT giao lặp", và SQL trả lời khoảng ngày/giờ mà không phải tự viết logic.

Điều kiện bắt buộc trước khi import flow có node DB:

1. Cài module **trong container đang dùng** và restart; xác nhận node type `sqlite` xuất hiện.
   Lý do: tiền lệ N-2 — flow có node type thiếu làm runtime kẹt "Waiting for missing types", MQTT
   không chạy.
2. Giữ một biến thể flow **không có node DB** (`mypet-flow-nodb.json`) làm đường lùi.
3. Volume bền: DB đặt tại `/data/mypet/history.sqlite` — **cùng volume đang giữ `flows.json`**, không
   phải `/tmp`, không nằm trong image. Kiểm bằng `docker inspect` mount + `ls -l` sau restart.
4. Quyền ghi: user trong container phải ghi được thư mục; test bằng một INSERT rồi đọc lại.

### 6.4 Schema v1 (đề xuất, chưa tạo)

```sql
PRAGMA journal_mode = WAL;
PRAGMA busy_timeout = 2000;

CREATE TABLE IF NOT EXISTS schema_version (version INTEGER NOT NULL);
INSERT INTO schema_version(version) SELECT 1 WHERE NOT EXISTS (SELECT 1 FROM schema_version);

-- status dùng ĐÚNG literal của flow:
--   accepted | completed | rejected | timeout
--   completed_after_timeout | rejected_after_timeout | resolved_unknown
-- KHÔNG có literal 'unknown'.
CREATE TABLE IF NOT EXISTS cycles (
  request_id            TEXT PRIMARY KEY,          -- chống double-count
  source                TEXT NOT NULL,             -- manual | schedule
  status                TEXT NOT NULL,             -- xem enum trên
  reason                TEXT,
  accepted_at_utc       INTEGER NOT NULL,          -- epoch ms UTC, lúc Node-RED nhận accepted
  accepted_time_source  TEXT,                      -- receipt | fallback_terminal
  terminal_at_utc       INTEGER,                   -- lifecycle: lúc nhận ACK cuối hoặc lúc sweep timeout
  event_at_utc          INTEGER,                   -- mốc sự kiện để gộp; NULL khi chưa terminal hoặc timeout/resolved
  event_time_source     TEXT,                      -- server_receipt | server_sweep | device_reported
  event_time_quality    TEXT,                      -- receipt_exact | receipt_late_approx | unknown_outcome
  late_ack              INTEGER NOT NULL DEFAULT 0,-- 1 nếu ACK đến sau timeout
  before_g              REAL,
  after_g               REAL,
  net_bowl_delta_g      REAL,                      -- luôn lưu khi đo được (kể cả M3)
  dispensed_g           REAL,                      -- CHỈ khi access_mode M1/M2 + hợp lệ; NULL nếu không
  mass_status           TEXT,                      -- ok | no_food_suspected | unverified_access | ...
  access_mode           TEXT,                      -- supervised | access_controlled | unattended
  access_confirmed_by   TEXT,                      -- người xác nhận (M1) hoặc cơ cấu (M2)
  cal_version           INTEGER,
  boot_id               TEXT,
  device_time_sync      INTEGER,                   -- theo ACK timeSync, chỉ để chẩn đoán
  recorded_at_utc       INTEGER NOT NULL,          -- lúc ghi DB
  raw                   TEXT,                      -- payload gốc, cắt 2 KB
  CHECK (dispensed_g IS NULL OR dispensed_g >= 0),
  CHECK (status IN ('accepted','completed','rejected','timeout',
                    'completed_after_timeout','rejected_after_timeout','resolved_unknown'))
);

CREATE TABLE IF NOT EXISTS events (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  boot_id     TEXT,
  msg_seq     INTEGER,
  event       TEXT NOT NULL,
  level_pct   REAL,
  request_id  TEXT,
  event_at_utc INTEGER NOT NULL,                   -- epoch ms UTC
  UNIQUE (boot_id, msg_seq, event)                 -- chống giao lặp
);

CREATE TABLE IF NOT EXISTS commands (
  request_id      TEXT PRIMARY KEY,
  source          TEXT,
  status          TEXT NOT NULL,                   -- cùng enum với cycles
  ttl_ms          INTEGER,
  created_at_utc  INTEGER NOT NULL,                -- lúc tạo lệnh (pending), trước publish
  accepted_at_utc INTEGER,                         -- lúc nhận ACK accepted; NULL nếu chưa accepted
  ended_at_utc    INTEGER,                         -- lúc terminal (ACK hoặc sweep)
  note            TEXT,
  CHECK (status IN ('pending','accepted','completed','rejected','timeout',
                    'completed_after_timeout','rejected_after_timeout','resolved_unknown'))
);
```

Ghi chú thiết kế:

- `dispensed_g` **NULL** là trạng thái hợp lệ và phải được bảo toàn. Không có `DEFAULT 0`.
- `net_bowl_delta_g` **khác** `dispensed_g`: cái đầu là chênh lệch thô (có thể ở M3), cái sau chỉ
  được điền khi chính sách §4.3 cho phép.
- `cycles.status` không thay thế `mass_status`: một chu kỳ `completed` vẫn có thể không đo được.
- `event_at_utc` NULL khi chưa terminal; mọi query thống kê phải lọc `event_at_utc IS NOT NULL`.
- `raw` giới hạn 2 KB (cắt an toàn) để debug mà không phình DB.
- Không lưu telemetry 5 s/lần. Chỉ lưu **sự kiện** và **chu kỳ**.

### 6.5 Ghi dữ liệu: chống trùng và ACK muộn

Không dùng một câu UPSERT duy nhất cho mọi chuyển trạng thái. Dùng **UPDATE có điều kiện** theo
đúng bảng chuyển trạng thái §5.2:

```sql
-- 1) accepted: tạo dòng một lần; nguồn thời gian accepted là receipt
INSERT OR IGNORE INTO cycles
  (request_id, source, status, accepted_at_utc, accepted_time_source, recorded_at_utc)
VALUES (?, ?, 'accepted', ?, 'receipt', ?);

-- 2) completed, đường bình thường (accepted -> completed)
UPDATE cycles SET
  status='completed', terminal_at_utc=?, event_at_utc=?, event_time_source='server_receipt',
  event_time_quality='receipt_exact', late_ack=0,
  before_g=?, after_g=?, net_bowl_delta_g=?, dispensed_g=?, mass_status=?,
  access_mode=?, access_confirmed_by=?, cal_version=?, boot_id=?, device_time_sync=?, raw=?
WHERE request_id=? AND status='accepted';

-- 3) completed đến sau timeout/resolved (late ACK)
UPDATE cycles SET
  status='completed_after_timeout', terminal_at_utc=?, event_at_utc=?,
  event_time_source='server_receipt', event_time_quality='receipt_late_approx', late_ack=1,
  before_g=?, after_g=?, net_bowl_delta_g=?, dispensed_g=?, mass_status=?,
  access_mode=?, access_confirmed_by=?, cal_version=?, boot_id=?, device_time_sync=?, raw=?
WHERE request_id=? AND status IN ('timeout','resolved_unknown');

-- 4) rejected: cùng hai nhánh, status='rejected' / 'rejected_after_timeout'
-- 5) timeout do sweep: UNKNOWN, KHÔNG có mốc sự kiện vật lý
UPDATE cycles SET status='timeout', terminal_at_utc=?,
  event_at_utc=NULL, event_time_source='server_sweep',
  event_time_quality='unknown_outcome', late_ack=0
WHERE request_id=? AND status='accepted';

-- 6) operator resolve: vẫn UNKNOWN, không tạo mốc hoàn tất/giây
UPDATE cycles SET status='resolved_unknown'
WHERE request_id=? AND status='timeout';
```

- **Đường bình thường `accepted → completed` được xử lý tường minh ở (2).** Không dùng điều kiện
  chỉ cho phép `timeout`, vì sẽ chặn mất đường bình thường (lỗi của bản A).
- Bản tin `completed` giao **hai lần**: lần 2 không khớp `status='accepted'` hay
  `('timeout','resolved_unknown')` → **0 dòng đổi**, không nhân đôi.
- ACK muộn sau timeout cập nhật đúng dòng `timeout`/`resolved_unknown` thành
  `completed_after_timeout`, giữ 1 dòng.
- **R5 — mirror `commands` (không phải scheduler thứ hai).** Các câu dưới được gọi từ chính node
  sweep/ACK hiện hành, trong cùng transaction với `cycles`; không thêm timer DB:

```sql
-- C0) lệnh mới: ghi pending TRƯỚC khi publish (để lệnh không bao giờ accepted vẫn có dòng)
INSERT OR IGNORE INTO commands
  (request_id, source, status, ttl_ms, created_at_utc)
VALUES (?, ?, 'pending', ?, ?);

-- C1) accepted: tạo nếu thiếu, rồi pending -> accepted
INSERT OR IGNORE INTO commands
  (request_id, source, status, ttl_ms, created_at_utc, accepted_at_utc, note)
VALUES (?, ?, 'accepted', ?, ?, ?, 'created_at_fallback');
UPDATE commands SET status='accepted', accepted_at_utc=?
WHERE request_id=? AND status='pending';

-- C2) terminal completed/rejected (normal hoặc late); idempotent
UPDATE commands SET status=?, ended_at_utc=?, note=?
WHERE request_id=? AND status IN ('pending','accepted','timeout','resolved_unknown');

-- C3) timeout sweep: phủ cả pending chưa accepted lẫn accepted
UPDATE commands SET status='timeout', ended_at_utc=?, note='ttl+grace elapsed'
WHERE status IN ('pending','accepted')
  AND COALESCE(accepted_at_utc, created_at_utc) + COALESCE(ttl_ms, 30000) + 15000 < ?;

-- C4) operator resolve
UPDATE commands SET status='resolved_unknown', ended_at_utc=?
WHERE request_id=? AND status='timeout';

-- C5) fallback nếu không có dòng commands (insert pending thất bại)
INSERT OR IGNORE INTO commands
  (request_id, source, status, created_at_utc, ended_at_utc, note)
VALUES (?, ?, ?, ?, ?, 'command_row_missing');
```

- C3 mirror đúng công thức flow (`COALESCE(ackAt, ts) + ttlMs + 15 s`, ttl mặc định 30 s); flow vẫn
  là nơi quyết định thời điểm. Nếu flow dừng, không có timer DB nào chạy.
- Việc chọn nhánh (2) normal hay (3) late, (5) timeout, (6) resolve do **flow** quyết định; các điều
  kiện `WHERE` chỉ để chống ghi đè sai và giữ idempotency, không thay logic flow.
- Nếu C2 trả 0 dòng **và** không có dòng `commands` (insert pending thất bại), ghi một dòng terminal
  với `created_at_utc=ended_at_utc=<receipt>`, `note='command_row_missing'`; không để lệnh mất dấu.
- Lệnh `pending` timeout **không** tạo dòng `cycles` (chưa mở cửa) → không bị đếm là chu kỳ. Nó chỉ
  xuất hiện trong thống kê trạng thái `commands`.
- Nếu bản thân insert pending cũng thất bại, DB không có dòng nào để chứng minh lệnh đã tồn tại;
  đây là giới hạn của mirror, phải hiện `db_write_failed`, **không** bịa trạng thái.
- Event trùng: `INSERT OR IGNORE` với `(boot_id,msg_seq,event)`. Thiếu `boot_id` → chỉ hiển thị,
  không dùng để tính thống kê.
- Transaction: `BEGIN IMMEDIATE; … COMMIT;` và `ROLLBACK` khi lỗi. **Chưa xác minh** module
  Node-RED hỗ trợ transaction nhiều câu trong một node; đây là điều kiện nghiệm thu của slice DB,
  không phải giả định. Nếu module không hỗ trợ, ghi từng câu và kiểm tính nhất quán bằng
  `request_id` + trạng thái.
- Nếu `UPDATE completed` trả 0 dòng **và** không có dòng `cycles` (ví dụ insert lúc accepted thất bại):
  ghi một dòng mới với `accepted_at_utc=terminal_at_utc`, `accepted_time_source='fallback_terminal'`,
  `event_time_quality='receipt_exact'`, rồi ghi phần mass. Không lấy giờ accepted giả; cột nguồn nói rõ.
- Mọi ghi nằm trong `try/catch`; lỗi DB **không** được chặn đường ACK.

### 6.6 Giờ, nguồn thời gian và cách gộp

**Lưu UTC, gộp theo Asia/Ho_Chi_Minh.** `Asia/Ho_Chi_Minh` = UTC+7, không DST (đã chốt trong
`docs/RUNTIME_TZ_CONTRACT.md`).

#### 6.6.1 Nguồn thời gian (không được bịa giờ xả)

- Protocol hiện tại **không** gửi timestamp tuyệt đối trong telemetry/ACK; chỉ có `timeSync` (bool).
- Vì vậy mốc thời gian thực tế duy nhất là **lúc Node-RED nhận bản tin**:
  `event_time_source='server_receipt'`.
- `event_at_utc` = thời điểm nhận ACK cuối. Đây **không** phải thời điểm vật lý cửa xả đóng.
  Không lưu `physical_dispense_at_utc` khi không biết; không suy ra từ `accepted_at_utc`.
- ACK muộn (sau timeout) có thể lệch hàng giờ: ghi `event_time_quality='receipt_late_approx'`,
  `late_ack=1`, và **không** được trình bày như giờ xả chính xác.
- `device_time_sync` chỉ là cờ chẩn đoán. Nếu `timeSync=false`, lệnh có thể bị từ chối
  (`no_time_sync`); điều đó không đổi cách ghi thời gian nhận.
- **Timeout / `resolved_unknown`:** `event_at_utc=NULL`, `event_time_quality='unknown_outcome'`,
  `terminal_at_utc` = lúc sweep (hoặc lúc resolve) chỉ để tra vòng đời. Không có mốc sự kiện vật lý.
  ACK muộn sau đó mới điền `event_at_utc` = lúc nhận ACK, chất lượng `receipt_late_approx`.
  Resolve thủ công **không** điền `event_at_utc` và **không** tạo gram.

#### 6.6.2 Bộ lọc nửa mở

```
Ngày 24/10/2026 (giờ VN) = [2026-10-23T17:00:00Z, 2026-10-24T17:00:00Z)
```

UI chọn khoảng → quy đổi thành `[start_utc_ms, end_utc_ms)` trước khi query. Không dùng `BETWEEN`
với mốc cuối 23:59:59.

#### 6.6.3 SQL gộp giờ/ngày (đúng cột, CAST số nguyên)

```sql
-- Biểu đồ theo giờ: chỉ terminal có mốc sự kiện chính xác.
-- timeout/resolved_unknown có event_at_utc=NULL nên KHÔNG vào; ACK muộn bị loại.
SELECT strftime('%Y-%m-%d %H', CAST(event_at_utc / 1000 AS INTEGER) + 25200, 'unixepoch') AS hour_local,
       COUNT(*) AS terminal_rows,
       SUM(CASE WHEN status IN ('completed','completed_after_timeout') THEN 1 ELSE 0 END) AS completed,
       SUM(CASE WHEN dispensed_g IS NOT NULL THEN 1 ELSE 0 END) AS measured,
       SUM(CASE WHEN status IN ('completed','completed_after_timeout')
                 AND dispensed_g IS NULL THEN 1 ELSE 0 END) AS missing,
       SUM(CASE WHEN mass_status = 'unverified_access' THEN 1 ELSE 0 END) AS unverified,
       SUM(dispensed_g) AS grams_sum
FROM cycles
WHERE event_at_utc IS NOT NULL
  AND event_at_utc >= ? AND event_at_utc < ?          -- half-open, epoch ms UTC
  AND event_time_quality = 'receipt_exact'            -- loại ACK muộn khỏi bucket giờ
GROUP BY hour_local
ORDER BY hour_local;
```

```sql
-- Tổng theo ngày: gồm cả ACK muộn, nhưng đếm riêng số có giờ gần đúng
SELECT strftime('%Y-%m-%d', CAST(event_at_utc / 1000 AS INTEGER) + 25200, 'unixepoch') AS day_local,
       SUM(CASE WHEN status IN ('completed','completed_after_timeout') THEN 1 ELSE 0 END) AS completed,
       SUM(CASE WHEN dispensed_g IS NOT NULL THEN 1 ELSE 0 END) AS measured,
       SUM(CASE WHEN status IN ('completed','completed_after_timeout')
                 AND dispensed_g IS NULL THEN 1 ELSE 0 END) AS missing,
       SUM(CASE WHEN mass_status = 'unverified_access' THEN 1 ELSE 0 END) AS unverified,
       SUM(CASE WHEN late_ack = 1 THEN 1 ELSE 0 END) AS approx_time,
       SUM(dispensed_g) AS grams_sum
FROM cycles
WHERE event_at_utc IS NOT NULL
  AND event_at_utc >= ? AND event_at_utc < ?
GROUP BY day_local
ORDER BY day_local;
```

- `SUM(dispensed_g)` bỏ qua NULL — đúng. `AVG` chỉ trên `measured`, **không** chia cho `completed`.
- `terminal_rows` (giờ) đếm các dòng terminal có giờ nhận chính xác, gồm cả `rejected`; **không** phải
  số chu kỳ hoàn tất. `completed` là cột riêng và **không** gồm `timeout`/`resolved_unknown`.
- Tổng ngày **không** lọc `event_time_quality`, nên gồm `completed_after_timeout` (giờ gần đúng) và
  vẫn loại `timeout`/`resolved_unknown` vì `event_at_utc=NULL`.
- Quyết định còn mở: ACK muộn có được đưa vào **biểu đồ giờ** hay chỉ vào tổng ngày. Mặc định đề
  xuất: chỉ tổng ngày + nhãn "giờ gần đúng"; biểu đồ giờ loại ra. Người dùng chọn.

**UNKNOWN/timeout hiện riêng, không trộn vào chu kỳ/gram:**

```sql
SELECT status, COUNT(*) AS n
FROM commands
WHERE COALESCE(ended_at_utc, created_at_utc) >= ?
  AND COALESCE(ended_at_utc, created_at_utc) < ?
GROUP BY status;
```

- `timeout`/`resolved_unknown` chỉ xuất hiện ở đây; UI hiện "chưa rõ kết quả" và số lượng riêng.
- Không cộng các dòng này vào `completed`, `measured`, `missing` hay `grams_sum`.

### 6.7 Dung lượng, lưu trữ, migration, rollback

| Hạng mục | Đề xuất |
|---|---|
| Dung lượng | 2 cữ/ngày → ~730 dòng/năm; mỗi dòng < 1 KB → **< 1 MB/năm**. Giữ toàn bộ `cycles`. |
| Events | Giữ 90 ngày hoặc 20.000 dòng, xoá theo lô 1.000 (có `VACUUM` định kỳ thủ công). |
| Backup | `sqlite3 history.sqlite ".backup '/data/mypet/backup-YYYYMMDD.sqlite'"` trước mỗi migration. |
| Migration | `schema_version`: v1 tạo bảng; v2… chỉ `ALTER TABLE` thêm cột. Không `DROP`. |
| Nhập dữ liệu cũ | Chỉ một lần: đọc 30 dòng `flow.get('history')` (nếu còn) → `events` với `source='migrated'`. Không bịa gram. |
| Rollback | (1) restore file backup; (2) import `mypet-flow-nodb.json`; (3) flow vẫn chạy khi không có DB, nhưng UI hiện "lịch sử chưa bật" chứ không hiện số 0. |
| Mất DB | Flow khởi động, tạo DB rỗng, hiện banner; **không** suy ra gram từ bất cứ đâu. |

### 6.8 Khi ghi DB thất bại

1. Bắt lỗi, **không** đổi trạng thái lệnh, **không** ghi 0 g.
2. Đưa bản ghi vào ring buffer RAM (tối đa 100) và **chỉ thử lại thao tác ghi DB** tối đa **3 lần**,
   cách 5 s. Không retry lệnh, không đổi trạng thái lệnh.
3. Vẫn lỗi → phát `db_write_failed` (một lần/5 phút) + banner trên dashboard.
4. UI hiện "Lịch sử chưa ghi được" và **không** cộng số liệu chưa lưu vào tổng.

---

## 7. Thống kê: định nghĩa để không nói sai

| Chỉ số | Định nghĩa | Công thức |
|---|---|---|
| Chu kỳ đã hoàn tất | ACK cuối `completed` hoặc `completed_after_timeout` | `status IN ('completed','completed_after_timeout')` |
| Chu kỳ có số đo | `dispensed_g` khác NULL | `COUNT(dispensed_g)` |
| Chu kỳ thiếu số đo | Hoàn tất nhưng `dispensed_g` NULL | `completed − measured` |
| Chu kỳ chưa xác minh (M3) | `mass_status='unverified_access'` | `COUNT(...)` |
| Tổng gram | Chỉ các số đo hợp lệ | `SUM(dispensed_g)` |
| Gram trung bình/cữ | Chỉ trên cữ có số đo | `SUM / measured` (không chia cho completed) |
| Tỉ lệ đo được | Chất lượng hệ đo | `measured / completed` |
| Số có giờ gần đúng | ACK muộn | `SUM(late_ack)` |
| Lệnh UNKNOWN/timeout | `commands.status IN ('timeout','resolved_unknown')`; **không phải chu kỳ** | đếm riêng từ `commands`, không cộng completed/gram |

UI phải hiện **bốn** con số: `X cữ · Y đo được · Z thiếu · W chưa xác minh`. Nếu chỉ hiện tổng
gram, người dùng hiểu sai rằng mọi cữ đều đo được.

---

## 8. Test biên — bounded, không cần broker

Chạy trên Node.js với DB tạm (`/tmp/mypet-test-<pid>.sqlite`), không Docker, không MQTT, không
Node-RED runtime. Mỗi ca có input/expected rõ ràng; dọn file sau khi chạy. Kỳ vọng dưới đây dùng
đúng schema §6.4, literal §5.1 và chính sách §4.3.

| # | Ca | Thao tác | Kỳ vọng |
|---|---|---|---|
| T1 | Restart giữ dữ liệu | accepted → completed (M1, 24,7 g) → đóng DB → mở lại | `cycles`: 1 dòng, `accepted_time_source='receipt'`, `dispensed_g=24.7`, `event_at_utc` còn; `commands`: 1 dòng `completed`, `accepted_at_utc` khác NULL |
| T2 | Đường bình thường + giao lặp | accepted → completed → gửi lại `completed` 3 lần | `cycles`: 1 dòng `completed`, gram không đổi, không tạo dòng 2; `commands`: 1 dòng `completed` (chứng minh UPDATE (2) chạy) |
| T3 | ACK muộn | accepted → timeout → completed sau 40 s | Trước ACK muộn: `cycles.event_at_utc IS NULL`, `event_time_quality='unknown_outcome'`, `commands.status='timeout'`. Sau: `cycles` 1 dòng `completed_after_timeout`, `event_at_utc` được điền, `event_time_quality='receipt_late_approx'`, `late_ack=1`; `commands='completed_after_timeout'`; không retry |
| T4 | Không có số đo | (a) `interference_suspected`; (b) M3 `ok`; (c) M1 `netDeltaG=1.2` | (a) NULL, `interference_suspected`; (b) `dispensed_g=NULL`, `net_bowl_delta_g` vẫn lưu, `unverified_access`; (c) NULL, `no_food_suspected`; cả ba: `measured=0`, `SUM` không cộng 0 |
| T5 | Biên ngày + timeout | 2 cữ completed tại 16:59:59Z và 17:00:00Z; thêm 1 timeout có `event_at_utc=NULL` | 2 cữ thuộc 2 ngày VN khác nhau; query nửa mở đúng; timeout **không** vào `completed`, `measured`, `grams_sum` hay `terminal_rows` giờ; chỉ xuất hiện ở đếm `commands.status='timeout'` |
| T6 | Ghi DB lỗi | đóng file/readonly khi ghi completed | ACK vẫn xử lý; có `db_write_failed`; không có 0 g; `commands` **không** bị đánh dấu completed khi chưa ghi được; retry DB bounded, không retry lệnh |
| T7 | Retained telemetry | nhận telemetry `retain=true` | Không tạo cycle/command; UI đánh dấu LAST-KNOWN; không cộng cữ |
| T8 | Migration | chạy v1 hai lần | Không lỗi; `schema_version=1`; không nhân đôi bảng; dữ liệu cũ còn |
| T9 | Thiếu `bootId` | event trùng `msgSeq` sau reboot | Không cộng trùng vào thống kê; chỉ ảnh hưởng hiển thị |
| T10 | Chén bị nhấc | `mass.status='no_bowl'`; `bowlMassG` gần zero nội bộ (bàn trống), `bowlPresent=false` | `dispensed_g=NULL`; `mass_status='no_bowl'`; UI hiện "chưa có chén", **không** hiện 0 g thức ăn; `emptyBowlMassG` vẫn là mốc riêng |

**Điều kiện dừng:** 10/10 pass **trên DB tạm**; không ca nào được "pass" bằng cách bỏ qua NULL.
Các ca này **không** chứng minh tích hợp Node-RED module (transaction/binding) — đó là test riêng
ở slice DB.

---

## 9. Việc **không** làm trong đợt này

- Không cài `node-red-node-sqlite`, không tạo bảng, không sửa flow.
- Không sửa firmware để thêm HX711 (chỉ mô tả hợp đồng; Wokwi V3 là bước riêng).
- Không thêm chỉnh lịch/khẩu phần (D-18).
- Không suy gram từ thời gian servo.
- Không tính gram mèo ăn.

---

## 10. Điều kiện sẵn sàng để triển khai (checklist cho lượt sau)

1. Người dùng chọn **chế độ truy cập M1/M2/M3** (F-01); chưa chọn thì mặc định M3 và không có gram
   hợp lệ.
2. `MEASUREMENT_AND_HISTORY_PLAN.md` (bản revised) được delta Review chấp nhận.
3. Có phần cứng đã hiệu chuẩn **hoặc** chấp nhận chạy với `dispensed_g=NULL` và UI hiện "chưa đo".
4. Module SQLite cài được trong container + node type xuất hiện; transaction/binding được kiểm.
5. Có biến thể flow không DB để rollback.
6. 10 test ở §8 viết trước, chạy đỏ → xanh trên DB tạm.
7. Không đổi hành vi `pending/accepted/completed/rejected/timeout/resolve`; không đổi lịch/khẩu phần.
