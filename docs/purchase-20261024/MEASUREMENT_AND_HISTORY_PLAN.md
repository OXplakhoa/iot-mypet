# MEASUREMENT & HISTORY PLAN — gram thật, lịch sử bền, thống kê giờ/ngày

**Ngày:** 24/10/2026 · **Trạng thái:** **KẾ HOẠCH — CHƯA TRIỂN KHAI.**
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
- **Chặn quá tải cơ khí** (2 vít M4, khe 0,3–0,5 mm) bảo vệ cell khi có lực lớn. Chặn quá tải
  **không** thay thế phát hiện nhiễu: khi mặt bàn đã tì vào vít chặn, số đọc là "kẹt cơ khí", phải
  coi là **không hợp lệ**, không phải khối lượng thật.

### 2.3 Hiệu chuẩn

Trình tự (làm trên máy đã lắp, mặt bàn không chạm thành hộp):

1. **Zero (tare)** khi bàn cân rỗng, không chén, không chạm tay. Ghi `raw_zero`.
2. Đặt **quả cân chuẩn 200 g** (hoặc vật đã cân bằng cân đã kiểm) đúng tâm bàn. Ghi `raw_200`.
3. `scale_counts_per_g = (raw_200 − raw_zero) / 200`.
4. Kiểm tuyến tính: **50 g** và **200 g** phải đọc lại trong **±2 g**; nếu lệch, ghi lại và tăng
   số mẫu trung bình.
5. Ghi hệ số + `calVersion` vào **NVS** của ESP32 (không hard-code trong code).
6. Kiểm drift: sau 10 phút, chén rỗng phải vẫn 0 ± 1 g. Nếu trôi nhiều, ghi nhận và bật tare lại
   theo chu kỳ (chỉ khi bàn cân rỗng và ổn định).

**Không hiệu chuẩn = không có gram.** Trạng thái `uncalibrated` → `dispensedG: null`,
`massStatus: "uncalibrated"`.

---

## 3. Chu kỳ đo: trước – xả – lắng – sau

```
 t0        t1                t2              t3                    t4
 │         │                 │               │                     │
 acceptance  gate mở          gate đóng       settle ≥ 2,5 s       cửa sổ ổn định 1,0 s
             (servo 90°)      (servo 0°)      chờ hạt rơi hết      → afterG
 │ baseline B (1,0 s ổn định) │
```

| Bước | Điều kiện | Nếu không đạt |
|---|---|---|
| Baseline B | 10 mẫu @10 SPS; `max−min ≤ 2 g`; `|slope| ≤ 0,5 g/s`; `massStatus=ok`; không có chạm | `beforeValid=false` → kết quả **NULL**, không đoán |
| Mở cửa | servo 0° → 90°, giữ 800 ms (theo firmware hiện hành) | — |
| Đóng cửa | servo về 0° | — |
| Lắng | chờ **2,5 s**, sau đó lấy cửa sổ 1,0 s | chờ tối đa **12 s**; quá hạn → `unstable` |
| After A | cùng tiêu chí ổn định như B | → `unstable` → NULL |
| Delta | `deltaG = A − B` | `deltaG < −2 g` → `interference` → NULL |
| Hợp lệ | xem §3.1 | ngược lại `dispensedG = null` |

**Số mẫu thực tế:** 10 SPS → cửa sổ 1,0 s = 10 mẫu; dùng trimmed mean (bỏ 1 cao/1 thấp) để giảm
nhiễu. Nếu đo được nhiễu > 2 g (M11 trong PURCHASE_BRIEF), tăng cửa sổ lên 2,0 s **và ghi lại**;
không được lặng lẽ nới ngưỡng.

### 3.1 Điều kiện công nhận `dispensedG`

Chỉ công nhận khi **tất cả** đúng:

1. `calValid = true` (đã hiệu chuẩn, `calVersion` khớp).
2. `beforeValid = true` và `afterValid = true`.
3. `bowlPresent = true` (khối lượng nền trong khoảng chén rỗng ± 100 g, hoặc đã tare có chén).
4. `deltaG ≥ 0` và `deltaG ≤ 200 g` (một cữ hợp lý; lớn hơn = bất thường).
5. Không có dấu hiệu chạm/ăn trong cửa sổ: không có bước nhảy > 40 g trong < 300 ms, không có
   `|dM/dt| > 15 g/s` kéo dài, không có dao động đảo chiều liên tiếp.
6. Không ở trạng thái kẹt chặn quá tải (mặt bàn đã tì vít chặn).

Nếu thiếu bất kỳ điều kiện nào → `dispensedG = null`, `massStatus` là lý do cụ thể.

### 3.2 Mèo chạm chén / đang ăn

Đây là giới hạn vật lý, phải nói thẳng:

- Nếu mèo **chạm hoặc ăn trong cửa sổ đo**, `A − B` không còn bằng lượng máy vừa cấp. Không có
  thuật toán nào khôi phục được lượng đã cấp từ chênh lệch ròng đó.
- Cách duy nhất đúng: **phát hiện** và **trả NULL**. Cảm biến hiện có không nhìn thấy mèo; phát
  hiện dựa trên động học khối lượng (bước nhảy, tốc độ thay đổi, dao động).
- Vì vậy UI phải nói "chưa đo được (có thể mèo chạm chén)", **không** hiện 0 g và **không** hiện
  số ước lượng.
- Muốn giảm nhiễu thật: đặt chén trong hốc kín phía trước, cửa xả cách mặt hạt 8–12 cm, đo ngay
  sau khi đóng cửa (2,5 s) thay vì chờ lâu.

### 3.3 Vì sao không đo bằng "trước và sau khi mèo ăn"

Không có cảm biến hiện diện mèo, không có lịch sử từng lần ăn, và mèo có thể ăn nhiều lần. Mọi
phép trừ kiểu "gram còn lại hôm qua − hôm nay" là suy diễn, không phải đo. Đợt này **không** làm.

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
  "massValid": true,
  "massStatus": "ok",
  "calVersion": 3,
  "massSeq": 907
}
```

- `bowlMassG`: khối lượng trên bàn cân (đã trừ tare), **không** phải gram vừa cấp.
- `massValid=false` → `bowlMassG` phải là `null`, không phải 0.
- `massStatus` ∈ `ok | unstable | no_bowl | interference | overload_stop | uncalibrated | sensor_fault`.
- `bootId`: cần cho chống trùng event (xem §6.3). Nếu chưa có, Node-RED phải chấp nhận rằng
  `msgSeq` **reset sau reboot**.

### 4.2 ACK `completed` (thêm object `mass`)

```json
{
  "requestId": "m3k2x9ab", "status": "completed", "reason": "ok",
  "state": "IDLE", "levelPct": 62.1, "msgSeq": 425,
  "mass": {
    "beforeG": 120.4, "afterG": 132.9, "deltaG": 12.5,
    "dispensedG": 12.5,
    "status": "ok",
    "samples": 10, "stableMs": 1000,
    "interference": false,
    "calVersion": 3
  }
}
```

- Khi không hợp lệ: `"dispensedG": null, "status": "interference"` (hoặc lý do khác).
- `deltaG` vẫn có thể có để debug, nhưng **UI/thống kê chỉ dùng `dispensedG`**.
- `samples`/`stableMs` để chứng minh chất lượng đo, không phải để trang trí.

### 4.3 Event (thêm `bootId`, giữ nguyên phần còn lại)

```json
{ "event": "low_food_enter", "levelPct": 18.2, "msgSeq": 430, "bootId": "b7f3a1c2" }
```

### 4.4 Không thêm gì vào lệnh

Lệnh `feed` giữ nguyên `{requestId, action, source, issuedAt, ttlMs}`. Gram là **kết quả**, không
phải tham số điều khiển trong đợt này (không có "cho 12 g").

---

## 5. Vòng đời lệnh — giữ nguyên, không nới

Hợp đồng hiện có trong `nodered/mypet-flow.json` (fn-build-cmd / fn-ack / fn-sweep / fn-resolve)
đã đúng và **không được thay đổi** bởi việc thêm gram:

| Trạng thái | Nghĩa | Có đo gram? | Có retry? |
|---|---|---|---|
| `pending` | Đã gửi, chưa có ACK | Không | Không |
| `accepted` | Thiết bị nhận, đang chạy | Không | Không |
| `completed` | Thiết bị báo xong chu kỳ | **Có thể** (`mass.dispensedG`) | Không |
| `rejected` | Thiết bị từ chối, có `reason` | Không | Không |
| `timeout` | **UNKNOWN** — không có ACK cuối trong TTL+15 s | Không | **Không tự gửi lại** |
| `completed_after_timeout` / `rejected_after_timeout` | ACK muộn sau UNKNOWN | Có thể, nhưng đánh dấu muộn | Không |
| `resolved_unknown` | Người vận hành xác nhận đã kiểm tra thực tế; kết quả **vẫn UNKNOWN** | Không | Không |

Bất biến phải giữ:

1. `completed` **không** đồng nghĩa có gram: `mass` có thể vắng/null.
2. Timeout **không** bị prune; chỉ resolve thủ công.
3. Không tự retry, không gửi bù cữ lỡ (D-10).
4. `duplicate` từ firmware không mở lại vòng đời đã accepted.
5. Chỉ chặn gửi lệnh mới khi có lệnh `pending`/`accepted` hoặc UNKNOWN chưa resolve.

---

## 6. Lưu lịch sử: so sánh và khuyến nghị

### 6.1 Hiện trạng (đọc từ source, không phải suy đoán)

- `nodered/mypet-flow.json` dùng `flow.set('history'|'pending'|'lastTelemetry'…)`.
- Trong workspace **không có `settings.js`** → Node-RED dùng context store mặc định là **memory**.
  Theo tài liệu Node-RED: *"By default, context is stored in memory only… cleared whenever Node-RED
  restarts."*
- `history` bị cắt còn **30 dòng**; `pending` là map trong RAM.
- Không có node `sqlite`/`mysql`/`postgres` trong 67 node của flow.
- Hệ quả: **restart/redeploy làm mất lịch sử, pending và UNKNOWN**. `LOGIC_REVIEW.md` (24/10) đã ghi
  đúng điểm này.

### 6.2 So sánh 4 phương án

| Tiêu chí | 0. Memory (hiện tại) | 1. `localfilesystem` context | 2. SQLite (node-red-node-sqlite) | 3. DB ngoài (Postgres…) |
|---|---|---|---|---|
| Thêm dependency | Không | Không (có sẵn trong Node-RED) | **Có** (`sqlite3 ^6.0.1`, native) | Có + service riêng |
| Sống qua restart | **Không** | Có | Có | Có |
| Mất dữ liệu khi crash | Toàn bộ | Tới **30 s** (ghi theo chu kỳ) | Gần như không (WAL) | Không |
| Chống trùng bằng ràng buộc | Không | Không (phải tự lọc) | **UNIQUE(request_id)** | Có |
| Truy vấn khoảng ngày/giờ | Không | Không (đọc cả file) | **SQL** | SQL |
| Ghi nguyên tử nhiều bảng | Không | Không | **Transaction** | Có |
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

### 6.4 Schema v1 (đề xuất)

```sql
PRAGMA journal_mode = WAL;
PRAGMA busy_timeout = 2000;

CREATE TABLE IF NOT EXISTS schema_version (version INTEGER NOT NULL);
INSERT INTO schema_version(version) SELECT 1 WHERE NOT EXISTS (SELECT 1 FROM schema_version);

CREATE TABLE IF NOT EXISTS cycles (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  request_id    TEXT    NOT NULL UNIQUE,          -- chống double-count
  source        TEXT    NOT NULL,                 -- manual | schedule
  status        TEXT    NOT NULL,                 -- completed | rejected | unknown | ...
  reason        TEXT,
  accepted_at   INTEGER,                          -- epoch ms UTC
  completed_at  INTEGER,                          -- epoch ms UTC
  before_g      REAL,
  after_g       REAL,
  delta_g       REAL,
  dispensed_g   REAL,                             -- NULL = chưa đo được (KHÔNG phải 0)
  mass_status   TEXT,                             -- ok | unstable | interference | ...
  cal_version   INTEGER,
  boot_id       TEXT,
  recorded_at   INTEGER NOT NULL,                 -- epoch ms UTC, lúc ghi
  raw           TEXT                              -- payload gốc để đối chiếu
);

CREATE TABLE IF NOT EXISTS events (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  boot_id    TEXT,
  msg_seq    INTEGER,
  event      TEXT NOT NULL,
  level_pct  REAL,
  request_id TEXT,
  ts         INTEGER NOT NULL,                    -- epoch ms UTC
  UNIQUE (boot_id, msg_seq, event)                -- chống giao lặp
);

CREATE TABLE IF NOT EXISTS commands (
  request_id TEXT PRIMARY KEY,
  source     TEXT,
  status     TEXT NOT NULL,
  ttl_ms     INTEGER,
  created_at INTEGER NOT NULL,
  ended_at   INTEGER,
  note       TEXT
);
```

Ghi chú thiết kế:

- `dispensed_g` **NULL** là trạng thái hợp lệ và phải được bảo toàn. Không có `DEFAULT 0`.
- `cycles.status` không thay thế `mass_status`: một chu kỳ `completed` vẫn có thể không đo được.
- `raw` giới hạn 2 KB (cắt an toàn) để debug mà không phình DB.
- Không lưu telemetry 5 s/lần. Chỉ lưu **sự kiện** và **chu kỳ**.

### 6.5 Ghi dữ liệu: chống trùng và ACK muộn

```
on accepted:   INSERT OR IGNORE commands(request_id,status='accepted'…)
on completed:  BEGIN;
               INSERT INTO cycles(request_id,…) VALUES(…)
                 ON CONFLICT(request_id) DO UPDATE SET
                   status=excluded.status, completed_at=excluded.completed_at,
                   dispensed_g=COALESCE(cycles.dispensed_g, excluded.dispensed_g), …
                 WHERE cycles.status IN ('unknown','completed_after_timeout');
               COMMIT;
```

- Bản tin `completed` giao **hai lần** → lần 2 rơi vào nhánh UPDATE nhưng `WHERE` không khớp →
  không đổi gì, **không tạo dòng mới**.
- ACK muộn sau timeout → UPDATE dòng `unknown` thành `completed_after_timeout`, **giữ** `dispensed_g`
  nếu lần đầu đã có.
- Event trùng: `INSERT OR IGNORE` với `(boot_id,msg_seq,event)`. Nếu firmware chưa có `boot_id`,
  dùng `(ts,event,level_pct)` **chỉ để hiển thị**, không dùng để tính thống kê.
- Mọi ghi nằm trong `try/catch`; lỗi DB **không** được chặn đường ACK.

### 6.6 Giờ: lưu UTC, gộp theo Asia/Ho_Chi_Minh

- Lưu `INTEGER` epoch ms UTC (không lưu giờ địa phương).
- `Asia/Ho_Chi_Minh` = UTC+7, **không DST** (đã chốt trong `docs/RUNTIME_TZ_CONTRACT.md`).
- Ngày địa phương là **nửa mở** `[start, end)`:

```
Ngày 24/10/2026 (giờ VN) = [2026-10-23T17:00:00Z, 2026-10-24T17:00:00Z)
```

SQL gộp theo giờ địa phương (offset 25200 s):

```sql
SELECT strftime('%Y-%m-%d %H', ts/1000 + 25200, 'unixepoch') AS hour_local,
       COUNT(*)                                   AS cycles,
       SUM(CASE WHEN status LIKE 'completed%' THEN 1 ELSE 0 END) AS completed,
       COUNT(dispensed_g)                         AS measured,
       SUM(CASE WHEN status LIKE 'completed%' AND dispensed_g IS NULL THEN 1 ELSE 0 END) AS missing,
       SUM(dispensed_g)                           AS grams_sum
FROM cycles
WHERE ts >= ? AND ts < ?          -- half-open, epoch ms UTC
GROUP BY hour_local
ORDER BY hour_local;
```

- `SUM(dispensed_g)` bỏ qua NULL — đúng. `AVG` chỉ tính trên `measured`, **không** chia cho `cycles`.
- Khoảng ngày do UI chọn cũng phải quy đổi thành `[startUTC, endUTC)` trước khi query. Không dùng
  `BETWEEN` với mốc cuối là 23:59:59 (sẽ mất dữ liệu trong giây cuối).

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
2. Đưa bản ghi vào ring buffer RAM (tối đa 100), thử lại tối đa **3 lần**, cách 5 s.
3. Vẫn lỗi → phát `db_write_failed` (một lần/5 phút) + banner trên dashboard.
4. UI hiện "Lịch sử chưa ghi được" và **không** cộng số liệu chưa lưu vào tổng.

---

## 7. Thống kê: định nghĩa để không nói sai

| Chỉ số | Định nghĩa | Công thức |
|---|---|---|
| Chu kỳ đã hoàn tất | Lệnh có ACK cuối `completed` | `COUNT(status LIKE 'completed%')` |
| Chu kỳ có số đo | Có `dispensed_g` khác NULL | `COUNT(dispensed_g)` |
| Chu kỳ thiếu số đo | Completed nhưng NULL | `completed − measured` |
| Tổng gram | Tổng các số đo hợp lệ | `SUM(dispensed_g)` |
| Gram trung bình/cữ | Chỉ trên cữ có số đo | `SUM / measured` (không chia cho completed) |
| Tỉ lệ đo được | Chất lượng hệ đo | `measured / completed` |

UI phải hiện **cả ba** con số: `X cữ · Y đo được · Z thiếu`. Nếu chỉ hiện tổng gram, người dùng
hiểu sai rằng mọi cữ đều đo được.

---

## 8. Test biên — bounded, không cần broker

Chạy trên Node.js với DB tạm (`/tmp/mypet-test-<pid>.sqlite`), không Docker, không MQTT, không
Node-RED runtime. Mỗi ca có input/expected rõ ràng; dọn file sau khi chạy.

| # | Ca | Thao tác | Kỳ vọng |
|---|---|---|---|
| T1 | Restart giữ dữ liệu | Ghi 1 cycle → đóng DB → mở lại → query | Dòng còn; `dispensed_g` giữ nguyên |
| T2 | Giao lặp `completed` | Xử lý cùng payload 3 lần | 1 dòng `cycles`; tổng gram không đổi |
| T3 | ACK muộn | timeout → `completed` sau 40 s | 1 dòng, `completed_after_timeout`, không retry, không tạo dòng 2 |
| T4 | Gram không hợp lệ | `dispensedG:null, status:"interference"` | Lưu NULL; `measured=0`; tổng gram không cộng 0 |
| T5 | Biên ngày | 16:59:59Z và 17:00:00Z | Thuộc 2 ngày VN khác nhau; query nửa mở trả đúng |
| T6 | Ghi DB lỗi | Giả lập readonly/đóng file | ACK vẫn xử lý; có `db_write_failed`; không có 0 g |
| T7 | Retained telemetry | Nhận telemetry `retain=true` | Không tạo cycle; UI đánh dấu LAST-KNOWN |
| T8 | Migration | Chạy v1 hai lần | Không lỗi; `schema_version=1`; không nhân đôi bảng |
| T9 | Thiếu `bootId` | Event trùng `msgSeq` sau reboot | Không cộng trùng vào thống kê; chỉ ảnh hưởng hiển thị |
| T10 | Chén bị nhấc | `massStatus:"no_bowl"` | `dispensed_g=NULL`; UI hiện "chưa có chén", không hiện 0 |

**Điều kiện dừng:** 10/10 pass **trên DB tạm**; không ca nào được "pass" bằng cách bỏ qua NULL.

---

## 9. Việc **không** làm trong đợt này

- Không cài `node-red-node-sqlite`, không tạo bảng, không sửa flow.
- Không sửa firmware để thêm HX711 (chỉ mô tả hợp đồng; Wokwi V3 là bước riêng).
- Không thêm chỉnh lịch/khẩu phần (D-18).
- Không suy gram từ thời gian servo.
- Không tính gram mèo ăn.

---

## 10. Điều kiện sẵn sàng để triển khai (checklist cho lượt sau)

1. `MEASUREMENT_AND_HISTORY_PLAN.md` được duyệt (Control/user).
2. Có phần cứng đã hiệu chuẩn **hoặc** chấp nhận chạy với `dispensedG:null` và UI hiện "chưa đo".
3. Module SQLite cài được trong container + node type xuất hiện.
4. Có biến thể flow không DB để rollback.
5. 10 test ở §8 viết trước, chạy đỏ → xanh.
6. Không đổi hành vi `pending/accepted/completed/rejected/timeout/resolve`.
