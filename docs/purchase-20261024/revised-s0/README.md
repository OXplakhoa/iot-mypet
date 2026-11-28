# revised-s0 — bản ứng viên sửa Checkpoint A (S0)

**Ngày:** 24/10/2026 · **Trạng thái:** **CANDIDATE — chưa thay bản gốc.**
Thư mục này chứa bản sửa trên giấy của 7 tài liệu Checkpoint A, theo Review A (F-01…F-25) và
`CONTROL_REVIEW_A_DISPOSITION.md`. **Chỉ sau khi delta Review chấp nhận**, các file này mới được coi
là bản thay thế. Cho tới lúc đó, bản gốc trong `../` vẫn là bản đã được review.

## 1. Bản gốc được giữ nguyên

Không file gốc nào bị sửa. Hash gốc (đã được Review A xác nhận):

| File gốc | SHA-256 |
|---|---|
| `../PURCHASE_BRIEF.md` | `0d4fd7ec4d23d73ed487e1107044675e6a034d7aab121176766ded0d7553744d` |
| `../SHOPPING_LIST.csv` | `1c7192b501616a3c049b4edff5503c591df7ba587487f69a7755093d18839bf1` |
| `../QUOTE_EVIDENCE.csv` | `c9cca04321f02e19c46a9faaae5d9ae7ac7f4ddc0f322beaf82a1ae66ea8b5d7` |
| `../TIN_NHAN_GUI_NGUOI_QUEN.md` | `6b91417870629d0e164d1f34058376f062015679b87949d0bd49efa527eff004` |
| `../MEASUREMENT_AND_HISTORY_PLAN.md` | `944ad26666bc2dc3c973ce2bae3c789fcbc8c245508b7d96c587e6d807d4bce3` |
| `../WOKWI_PLAN.md` | `acea73d47b1a66b2e3b6bcdb2f0dd2793c8db537f41dbce00e2868a740dd676c` |
| `../UI_STAGE1.md` | `2e801d0634cf2cf9e48e7d98ee63053dc837a372e4df4d91ac1624a2c54c6351` |

Hash của từng file revised nằm trong `S0_MANIFEST.sha256` ở thư mục task.

## 2. Đọc bản nào?

- Đọc **bản trong thư mục này** nếu bạn là delta Review hoặc đang chuẩn bị quyết định tiếp.
- Đọc **bản gốc ở `../`** nếu bạn cần đối chiếu Review A đã review cái gì.
- Không trộn số dòng/giá trị giữa hai bản. Mọi trích dẫn trong `IMPLEMENT_S0.md` dùng bản revised.

Link trong các file revised trỏ tới tài liệu cùng thư mục (ví dụ `PURCHASE_BRIEF.md`) hoặc lên repo
bằng `../../../` (ví dụ `../../../SOURCE_OF_TRUTH.md`, `../../../docs/RUNTIME_TZ_CONTRACT.md`).
Không có link nào silently trỏ về bản gốc như thể bản gốc đã được sửa.

## 3. Đã sửa gì (tóm tắt theo Review A)

| File | Sửa chính | F-ID |
|---|---|---|
| `MEASUREMENT_AND_HISTORY_PLAN.md` | Metric chỉ hợp lệ khi tiếp cận được kiểm soát/giám sát (M1/M2/M3); mặc định M3 = không công bố gram. Cửa sổ đo có trần, khoá mọi nguồn cấp, `completed` sau khi đo, luôn trả kết quả cuối. Bỏ `dispensedG` khỏi firmware; Node-RED quyết định theo access mode. Sửa `event_at_utc`, literal `timeout`/`resolved_unknown`, UPDATE theo trạng thái, CAST giây, provenance giờ nhận vs giờ xả. 10 test khớp schema. | F-01, F-02, F-03, F-05, F-06, F-07, F-12, F-21, F-22 |
| `WOKWI_PLAN.md` | `MQTT_PORT` (không phải `MQTT_PORT_OVERRIDE`); `pio run` không có `-D` → dùng file `-c`/env; Control xác nhận trước khi ghi runbook. V3-02 bước 25 g; thêm ca cấp trong lúc lắng; tách tải nặng khỏi "chạm chặn"; 8 kịch bản. | F-04, F-13, F-07 |
| `PURCHASE_BRIEF.md` | HX711 12k hết hàng = tham chiếu, giỏ dùng 18k; bỏ phong bì 488k, thay bằng giỏ A 303k / B 467k + danh sách chưa giá; bỏ VAT 10% giả định, giữ nguyên văn seller; mica 2 tấm 90k + cắt chưa giá; LED 1; gộp vít load cell; fuse/capacitor/diode là đề xuất; kích thích cell 5–10 V tách khỏi logic 3,3 V. | F-09, F-10, F-11, F-15, F-16, F-19, F-25 |
| `SHOPPING_LIST.csv` | Thêm `choice_group` (HX711, fastener_scheme, calibration_reference, servo_source); `buy_qty=0` cho nhánh không chọn; E-16 gộp vào F-04; E-04C cho cụm 3,3 V; M-02 không còn 0đ tự động; M-08 mua 1 gói 10; ghi giá/chiếc + gói. | F-09, F-15, F-16, F-19 |
| `QUOTE_EVIDENCE.csv` | Thêm `page_notes`; VAT chỉ ghi nguyên văn seller; nêu rõ HX711 12k hết hàng; nêu thông tin seller 5–10 V do Control kiểm. | F-11, F-25 |
| `TIN_NHAN_GUI_NGUOI_QUEN.md` | Báo giá theo gói bán sẵn (10/20/50); HX711 18k thay 12k; hỏi rail/level shifter; hỏi chuẩn hiệu chuẩn; tách mica và cắt; bỏ diode; nói rõ "chưa mua". | F-11, F-20, F-09 |
| `UI_STAGE1.md` | Thêm trạng thái ngày sai, DB đọc/ghi lỗi, dữ liệu lưu vs live, M3, no-food, ACK muộn; hạ tuyên bố mobile/auth thành "ảnh 22/10 bản cũ, runtime chưa kiểm"; ghi 3.6.6 deprecated là tradeoff, không migrate. | F-14, F-24, F-12 |

## 4. Không có gì được coi là đã xong

- Không code, không dashboard, không firmware, không DB, không build, không dịch vụ.
- Không có gram/E2E/hardware nào được chứng minh.
- Không có báo giá; giá vẫn là quan sát trang bán ngày 24/10 (và 22/10 cho mục carried).
- Không có lựa chọn UI (A/B/C) hay chế độ đo (M1/M2/M3) nào được chốt thay người dùng.
- Không có món nào được mua, không có tunnel/LAN/Telegram nào được mở.

## 5. Quyết định còn mở (người dùng/Control)

1. UI: A/B/C, hero, light/dark, date-range, giữ 3.6.6 vs migrate.
2. Đo: M1 giám sát / M2 kiểm soát truy cập / M3 không giám sát (mặc định hiện tại là M3 → không có
   gram hợp lệ).
3. Mua: báo giá, công/gia công/ship, bo ESP32 hiện có, chuẩn hiệu chuẩn.
4. Đo vật lý M1–M12 trước khi cắt/đặt vít.

## 6. Gate

Delta Review kiểm hash, F-01…F-25, tính nhất quán CSV/SQL/test, và việc không có tuyên bố PASS.
Chỉ sau đó Control/người dùng mới quyết định dùng bản revised thay bản gốc.
