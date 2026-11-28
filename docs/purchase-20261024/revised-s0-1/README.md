# revised-s0-1 — bản ứng viên sau delta Review S0 (chưa review)

**Ngày:** 25/10/2026 · **Trạng thái:** **CANDIDATE S0.1 — CHƯA ĐƯỢC REVIEW ĐỘC LẬP.**
Thư mục này chứa 8 tài liệu sửa tiếp từ bản S0 đã review, chỉ cho các lỗi S0-R1…R6 (R7 là lỗi
tham chiếu trong báo cáo, không sửa báo cáo cũ). Không có sản phẩm, firmware, flow, DB hay UI nào
được thay đổi.

## 1. Ba thế hệ tài liệu — đọc đúng bản

| Thế hệ | Vị trí | Trạng thái |
|---|---|---|
| **Gốc Checkpoint A** | `../PURCHASE_BRIEF.md`, `../SHOPPING_LIST.csv`, … | Đã review A (`REVIEW_A.md`); **không sửa** |
| **S0 đã review** | `../revised-s0/` | Đã delta review (`REVIEW_S0.md`); **không sửa** |
| **S0.1 (bản này)** | `./` | **Chưa review**; chỉ dùng sau delta Review S0.1 |

Không trộn số dòng/giá trị giữa ba bản. Link trong thư mục này trỏ tới bản cùng thư mục; link tới
bản gốc/S0 ghi rõ `../` và có nhãn.

## 2. Sửa gì trong S0.1

| Mã | Sửa | File |
|---|---|---|
| **S0-R1** | Bỏ câu "cấp HX711 bằng 3,3 V" trong tin nhắn; hướng dẫn đo DOUT/SCK theo A/B/D, phân biệt **trước** và **sau** level shifter; không tuyên bố module/circuit/đo đã kiểm | `TIN_NHAN_GUI_NGUOI_QUEN.md` |
| **S0-R2** | E-02: spare ngoài **giỏ A**, đã gồm trong **giỏ B** | `SHOPPING_LIST.csv` |
| **S0-R3** | INSERT accepted đặt `accepted_time_source='receipt'`; T1 kiểm | `MEASUREMENT_AND_HISTORY_PLAN.md` |
| **S0-R4** | Timeout có `event_at_utc=NULL`, quality `unknown_outcome`; không vào completed/hour; ACK muộn mới điền mốc; resolve không tạo mốc/gram; UNKNOWN đếm riêng | `MEASUREMENT_AND_HISTORY_PLAN.md` |
| **S0-R5** | Mirror `commands` đầy đủ: pending trước publish, accepted, terminal, sweep (cả pending chưa accepted), resolve, fallback khi thiếu dòng; SQL tham số hoá; không thêm scheduler | `MEASUREMENT_AND_HISTORY_PLAN.md` |
| **S0-R6** | Một quy ước tare chuẩn: **bàn trống** = zero nội bộ; `emptyBowlMassG` ghi riêng; UI hiển thị `bowlMassG − emptyBowlMassG`; sửa acceptance/M11/T10 | `MEASUREMENT_AND_HISTORY_PLAN.md`, `PURCHASE_BRIEF.md`, `TIN_NHAN_GUI_NGUOI_QUEN.md`, `UI_STAGE1.md`, `WOKWI_PLAN.md` |
| **S0-R7** | Không sửa `IMPLEMENT_S0.md`; ghi nhận lệch một dòng trong `IMPLEMENT_S0_1.md` | báo cáo S0.1 |

Các file không có nội dung cần sửa (`QUOTE_EVIDENCE.csv`) được giữ nguyên byte-for-byte từ S0;
`SHOPPING_LIST.csv` chỉ đổi đúng note E-02. Không có giá/tồn kho mới nào được thêm.

## 3. Tám tài liệu trong thư mục này

| File | Nội dung |
|---|---|
| `README.md` | File này |
| `PURCHASE_BRIEF.md` | Brief mua hàng; R6 ở §8/M6/M11 |
| `SHOPPING_LIST.csv` | 51 data / 18 cột; R2 ở dòng E-02 |
| `QUOTE_EVIDENCE.csv` | 13 data / 11 cột; giữ nguyên quan sát giá 24/10 |
| `TIN_NHAN_GUI_NGUOI_QUEN.md` | Tin nhắn gửi người quen; R1 ở §3(6), R6 ở §3(3) |
| `MEASUREMENT_AND_HISTORY_PLAN.md` | R3–R6: schema, SQL, thời gian, tare, test |
| `WOKWI_PLAN.md` | Baseline V3-01 ghi gross/bowlPresent; không chạy gì |
| `UI_STAGE1.md` | Trạng thái chén rỗng/derived value; không đổi hướng A/B/C |

## 4. Điều vẫn chưa đúng/chưa chốt

- **Chưa có** báo giá, hóa đơn, tồn kho thực, công/ship; giá vẫn là quan sát 24/10 (và 22/10 cho
  mục carried).
- **Chưa chọn** M1/M2/M3; mặc định M3 → không có gram hợp lệ.
- **Chưa chọn** UI A/B/C, hero, dark/light, date-range, giữ 3.6.6 hay migrate.
- **Chưa đo** M1–M12; ren cell, khe chặn, tai servo, độ võng vẫn mở.
- **Chưa kiểm** PlatformIO build-flag mechanism, SQLite transaction/binding, runtime contextStorage.
- Không có gram/E2E/hardware nào được chứng minh. Không có món nào được mua.

## 5. Gate

Delta Review S0.1 kiểm hash, R1–R7, tính nhất quán schema/SQL/test, CSV/arithmetic và việc không có
tuyên bố PASS. Chỉ sau đó Control/người dùng mới quyết định dùng S0.1 thay S0.
