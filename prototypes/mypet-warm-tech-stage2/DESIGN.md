# MyPet — Stage 2 design foundation (Hướng C)

**Ngày:** 27/10/2026 · **Trạng thái:** STAGE 2 CANDIDATE — static prototype +
visual QA. Chưa nối broker, chưa import flow, chưa đổi production.

Người dùng đã chọn **Hướng C — Warm Tech Hybrid** và chấp nhận mặc định
Q1–Q5 của docs/purchase-20261024/UI_STAGE1.md:

| Mã | Quyết định đã chốt |
|---|---|
| Q1 | Chỉ số lớn nhất là **gram đã cấp hôm nay**, không phải mức hạt thùng. |
| Q2 | Chưa làm dark mode ở v1; token đã tách sẵn để bật sau. |
| Q3 | Preset **Hôm nay / 7 ngày / 30 ngày** + **Tùy chọn** (date picker). |
| Q4 | Giữ **node-red-dashboard 3.6.6**, không migrate Dashboard 2.0. |
| Q5 | Resolve UNKNOWN nằm trong **Công cụ**, không đặt ở trang chính. |

## 1. Ý tưởng thiết kế

Sản phẩm là **sổ theo dõi bữa ăn của một chú mèo**, không phải dashboard thiết
bị. Người dùng mở lên để trả lời ba câu, theo đúng thứ tự:

1. Hôm nay mèo đã được cấp bao nhiêu gram?
2. Bữa kế tiếp là khi nào?
3. Cữ vừa rồi có thật sự xong và có số đo không?

Vì vậy giao diện có hai lớp rõ ràng:

- **Lớp chăm sóc:** giấy ấm, chữ serif cho số gram, nhịp bữa ăn, lịch sử như
  một trang sổ có ngày và tổng.
- **Lớp máy:** dải lệnh 4 bước, requestId, trạng thái thiết bị, cảm biến,
  độ tươi dữ liệu. Lớp này dùng sans, số tabular, chip có chữ.

Điểm nhấn duy nhất là **bảng Lịch sử cân**: một cuốn sổ có nhóm ngày, tổng
ngày, số gram căn phải và dấu “—” rõ ràng cho cữ thiếu số đo. Các phần còn lại
giữ im để bảng nổi bật.

## 2. Token

### Màu

| Token | Hex | Dùng cho |
|---|---|---|
| paper | #F3EDE1 | nền trang |
| panel | #FBF7EF | panel, mặt bảng |
| white | #FFFDF8 | hàng bảng, vùng nổi nhẹ |
| ink | #22201C | chữ chính |
| muted | #6F685C | chú thích, nhãn phụ |
| pine | #23584C | hành động chính, trạng thái tốt, viền nhấn |
| pine-soft | #E2EEE7 | chip đo được, nhóm ngày |
| pine-ink | #1B463D | chữ trên pine-soft |
| ember | #C2603C | dấu thiếu đo, cảnh báo nhẹ |
| ember-ink | #8F3F24 | chữ cảnh báo trên nền sáng |
| ember-soft | #F5E2D8 | nền chip thiếu đo |
| brass | #C9A227 | đường kẻ nhấn, dấu ngày hôm nay |
| brass-ink | #7A5F12 | chữ nhấn nhỏ |
| brass-soft | #F1E5C5 | nền chip nguồn tay |
| line | #DED3BF | đường kẻ 1 px |
| line-strong | #C9BBA3 | đường kẻ tiêu đề bảng |

Không dùng gradient, không dùng shadow mềm kiểu SaaS. Độ sâu đến từ đường kẻ,
giấy và tương phản chữ.

### Chữ

| Vai trò | Font | Ghi chú |
|---|---|---|
| Display / số lớn | Georgia, Times New Roman, serif | số gram, giờ bữa kế tiếp, tổng ngày; Georgia full 178/178 ký tự tiếng Việt |
| UI / nhãn | Avenir Next, SF Pro Text, Segoe UI, Helvetica Neue, Arial, sans-serif | câu, nhãn, nút, bảng; Avenir Next Regular/Medium/Demi/Bold full tiếng Việt |
| Số trong bảng | cùng font UI + font-variant-numeric: tabular-nums | căn phải, không nhảy cột |

Type scale: 12 nhãn nhỏ, 14 thân bảng, 15 thân trang, 18 tiêu đề mục, 24 tiêu
đề lớn, 28 số ngày, 66 số gram hôm nay. Không dùng all-caps cho nhãn.

### Khoảng cách

Đơn vị 8 px. Lề trang 24 px (16 px dưới 640 px). Bán kính 14 px cho dải lớn,
10 px cho panel nhỏ và nút; bảng không bo góc. Đường kẻ 1 px; đường nhấn bảng
màu brass.

## 3. Bố cục

Desktop, max 1080 px:

    +--------------------------------------------------------------+
    | MyPet   Chăm bữa ăn      Hôm nay  Lịch sử cân  Thiết bị      |
    |                                   Thứ Ba 27/10  ● ổn · 4s   |
    +--------------------------------------------------------------+
    | HÔM NAY                    | BỮA KẾ TIẾP      | THÙNG HẠT   |
    | 32,5 g  đo được            | 18:00            | 62 %        |
    | 2 cữ đo · 1 cữ thiếu       | còn 6h12         | meter       |
    +--------------------------------------------------------------+
    | LỆNH: Đã gửi → Nhận → Xong → 12,5 g        [ Cho ăn ngay ]   |
    +-------------------------------+------------------------------+
    | Nhịp 7 ngày (cột gram/ngày)   | Hoạt động gần đây            |
    +-------------------------------+------------------------------+
    | LỊCH SỬ CÂN        [Hôm nay][7 ngày][30 ngày][Tùy chọn]     |
    | 5 cữ · 62,0 g đo được · 1 thiếu số đo                        |
    | Thứ Ba 27/10/2026                        3 cữ · 32,5 g       |
    | 18:00  Lịch   Đo được      12,5 g   Đo hợp lệ                |
    | 12:40  Tay    Đo được       8,0 g   Đo hợp lệ                |
    | 07:00  Lịch   Thiếu đo         —    Chưa có HX711             |
    +--------------------------------------------------------------+
    | Thiết bị: thùng 62% · cảm biến ổn · cập nhật 4s   [Công cụ]  |
    +--------------------------------------------------------------+

Mobile 390 px: một cột theo thứ tự hôm nay → bữa kế tiếp → lệnh → nhịp 7 ngày
→ hoạt động → lịch sử → thiết bị. Bảng chuyển thành các hàng dạng sổ, không
cuộn ngang; nút và input tối thiểu 44 px.

## 4. Bảng Lịch sử cân — trọng tâm

### Trước

Bảng aggregate hiện tại có 5 cột Ngày/Cữ/Gram/Thiếu/Late, không caption, không
nhóm ngày, số căn trái, cữ thiếu số đo hiện 0.0 g và cột “Thiếu” chỉ là một
con số không lý do. Trên mobile bảng bị ép và khó đọc; vùng trống chiếm phần
lớn thẻ.

### Sau

- **Nhóm theo ngày** bằng một hàng ngày có tổng riêng, ví dụ
  “Thứ Ba, 27/10/2026” và “3 cữ · 32,5 g · 1 thiếu”.
- **Cột rõ nghĩa:** Thời gian · Nguồn · Trạng thái · Gram · Ghi chú.
- **Gram căn phải, tabular**, cỡ 20 px; cữ thiếu hiện **—** màu ember, kèm
  chip “Thiếu số đo” và lý do, không bao giờ hiện 0 g.
- **Nguồn** là chip có icon: Lịch (lịch) hoặc Tay (bàn tay), không phải chữ
  trơ.
- **Trạng thái** là chip có icon + chữ: Đo được (check), Thiếu số đo (gạch),
  Đã chặn (dừng). Không phụ thuộc màu.
- **Dòng tổng** ngay dưới tiêu đề: mặc định 7 ngày hiển thị
  5 cữ · 62,0 g đo được · 1 thiếu số đo; “cập nhật 10:31” ở cuối. Preset
  “Hôm nay” thu về 3 cữ · 32,5 g · 1 thiếu.
- **Bộ lọc** là các nút chữ nhật nhỏ: Hôm nay / 7 ngày / 30 ngày / Tùy chọn;
  mặc định mở 7 ngày để thấy nhóm ngày; Tùy chọn mở hai input ngày và nút
  Xem khoảng.
- **Caption và scope** đầy đủ; header bảng dính khi cuộn trong vùng bảng.
- **Trạng thái trống** nói rõ chưa có cữ trong khoảng và gợi ý đổi khoảng.
- **Trạng thái lỗi** giữ bảng cũ (last known) và đặt banner lỗi phía trên,
  không xoá trắng số liệu.
- **Mobile** chuyển mỗi dòng thành một thẻ sổ hai cột: thời gian + gram ở
  dòng đầu, chip trạng thái + ghi chú ở dòng sau; nhóm ngày vẫn giữ.

### Vì sao

Người dùng cần trả lời “cữ này có xong và có đo được không” nhanh hơn “tổng
tháng là bao nhiêu”. Nhóm ngày + gram căn phải giúp mắt quét cột số; “—” kèm
lý do ngăn hiểu sai 0 g là “không cho ăn”; chip nguồn/trạng thái tách được
lệnh tay và lệnh lịch mà không phải đọc chuỗi kỹ thuật.

## 5. Trạng thái mẫu

Prototype có thanh “Stage 2 · dữ liệu mẫu” ở đáy trang để chuyển:

- **Có dữ liệu** — 2 nhóm ngày, 5 cữ, 1 cữ thiếu số đo.
- **Trống** — chưa có cữ trong khoảng; bảng ẩn, empty state có nút “Xem 7 ngày”.
- **Lỗi đọc** — banner lỗi + giữ bảng cũ (last known), nút “Thử lại”.
- **Đang tải** — skeleton hàng bảng, không nháy toàn trang.

Thanh này không phải UI sản phẩm; thêm ?clean=1 để chụp ảnh sạch.

## 6. Accessibility

- Landmark header/main/footer, skip link, focus-visible 2 px.
- Bảng có caption, thead, scope col/colgroup; nhóm ngày là th scope colgroup.
- Chip trạng thái có icon + chữ; không chỉ dùng màu.
- Command status và history summary dùng aria-live polite.
- Chart có role img, aria-label tóm tắt và bảng số liệu trong details.
- Target tối thiểu 44 px; tôn trọng prefers-reduced-motion.

## 7. Phạm vi và giới hạn

- Đây là **static prototype**, dữ liệu mẫu; không đọc broker, không ghi DB,
  không sửa flow production, không import Node-RED.
- Chưa có HX711/gram thật; mọi số gram là ví dụ minh hoạ trạng thái.
- Chưa làm dark mode (Q2); token đã tách để bật sau.
- Chưa port CSS/markup vào ui_template; đó là slice sau khi người dùng duyệt
  visual. Bảng thật trên production/stage vẫn là bản cũ trong lúc chờ.
- Không có backend/filter thật; các nút lọc chỉ minh hoạ tương tác.
- Bảng prototype có cột Nguồn và từng cữ; DB hiện chưa lưu source và chưa
  có query range-rows. Xem PORT_PLAN.md cho hai cách port A/B.

## 8. File

- index.html — prototype chạy được, không dependency ngoài.
- DESIGN.md — tài liệu này.
- VISUAL_QA.md — ảnh, kích thước, kiểm tra.
- PORT_PLAN.md — dữ liệu hiện có, hai cách port A/B.
- FONT_CHECK.md — audit 178 ký tự tiếng Việt cho stack đang dùng.
- visual-qa/ — ảnh desktop/mobile/empty/error.
