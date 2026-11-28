# UI STAGE 1 — Audit, hướng thiết kế, đề xuất

**Ngày:** 24/10/2026 · **Trạng thái:** **BẢN ỨNG VIÊN S0.1 — STAGE 1, CHƯA TRIỂN KHAI, CHƯA DUYỆT HƯỚNG.**
Bản gốc: `../UI_STAGE1.md`; bản S0 đã review: `../revised-s0/UI_STAGE1.md` (không bị sửa). Không có
dashboard mới, không có prototype mới, không sửa `nodered/mypet-flow.json`.

Tài liệu này trả lời prompt UI do người dùng cung cấp (Stage 1: Discovery & Grill). Stage 2
(foundation), Stage 3 (motion), Stage 4 (handoff) **chỉ bắt đầu sau khi người dùng chọn hướng**.

---

## 1. Bằng chứng đã đọc và giới hạn

| Nguồn | Đã đọc | Ghi chú |
|---|---|---|
| `nodered/mypet-flow.json` | Có — parse JSON, đọc từng node | SHA-256 `e99dea6991a177fc7eec6ebf3a48bf66d815a2be2fe55cbef1bb44b561c6fb23`, **67 node** |
| `nodered/mypet-ui-update.json` | Có (đối chiếu tên node) | SHA-256 `d3ab6e8d8b3a…` |
| `evidence/W07/shots/staging-dashboard-desktop.png` | Có — xem ảnh | Ảnh staging **22/10**, bản cũ; giao diện **chưa áp theme** |
| `evidence/W07/shots/staging-dashboard-phone-390x844.png` | Có — xem ảnh | Ảnh staging **22/10** bản cũ, 390×844; **không** đại diện runtime hiện tại |
| `evidence/W07/logs/staging-run*.log` | Có | Dashboard 3.6.6; `/ui` trả 200 **không cần auth** |
| `docs/THIET_KE_3_PHAN.md` | Có | Thiết kế 3 phần, không phải bằng chứng chạy |
| `docs/RUNTIME_TZ_CONTRACT.md` | Có | UTC lưu, VN hiển thị, không DST |
| `docs/DEMO_LOCAL_NHANH_20261024.md` | Có | Mock Python, không phải Wokwi |
| Prompt UI gốc (343 dòng) | Có — đọc toàn bộ | Stage gate: chọn hướng trước khi làm |

**Không** đọc/không có: ảnh chụp UI **đã áp theme** trên runtime thật; dữ liệu gram thật; trạng thái
`/ui` sau 24/10; bất kỳ phiên bản Dashboard 2.0 nào.

> Ảnh 22/10 cho thấy chrome mặc định (toolbar xanh "MyPet Feeder", progress bar xanh lá, nhãn ASCII
> "Trang thai / Cap nhat / Su kien / ACK / Timeout") và **không** có theme `mp-theme`. Vì vậy ảnh này
> dùng để đánh giá **kiến trúc thông tin**, không dùng để đánh giá giao diện hiện tại.

### 1.1 Cấu trúc UI hiện tại (đọc từ flow)

- 1 tab `MyPet`, 8 group, **7 `ui_template`**, 10 `ui_text`, 3 `ui_button`, 1 `ui_chart`, 1
  `ui_dropdown`, 2 toast, 4 `mqtt in`, 1 `mqtt out`.
- Không có node `ui_base` trong flow → theme/site do runtime hoặc template bơm CSS.
- Theme: `mp-theme` bơm CSS toàn cục + `<script>` gắn `MutationObserver` để thêm class
  `mypet-active` vào `<body>`. Đây là cách vá giao diện Angular từ bên ngoài.
- Font: `'Avenir Next','Segoe UI',sans-serif` — không self-host; trên Windows/Android sẽ rơi về font
  khác.
- Chart: `removeOlder: 1`, `removeOlderUnit: '3600'` → **chỉ giữ 1 giờ**, chỉ vẽ `levelPct`.
- Buttons: "Cho ăn ngay" và "**Thử một cữ theo lịch**" luôn hiện; nút thứ hai là công cụ test nhưng
  nằm ngang hàng với hành động chính.
- Lịch: 2 inject crontab `0 0 * * *` / `0 11 * * *` (07:00/18:00 VN) + 1 nút "thử một cữ".
- Nhóm "Kiểm tra lệnh chưa rõ kết quả": dropdown + nút "Tôi đã kiểm tra thiết bị" (resolve thủ công).

---

## 2. Năng lực thật của hệ thống (phân biệt đã có / đề xuất)

| Năng lực | Trạng thái | Bằng chứng |
|---|---|---|
| Mức hạt % từ HC-SR04 | **Đã có trong firmware + UI** | `levelPct`, `sensorValid`, chart |
| Trạng thái thiết bị online/offline | Đã có | `status` retained + heartbeat |
| Lệnh cho ăn thủ công | Đã có | `ui_button` → `build feed cmd` |
| Vòng đời lệnh pending/accepted/completed/rejected | Đã có | fn-ack, fn-sweep, text ACK |
| UNKNOWN + resolve thủ công | Đã có | fn-sweep, fn-resolve, nhóm resolve |
| Chặn lệnh khi offline/stale/lỗi cảm biến/mức thấp | Đã có | fn-build-cmd gates |
| Lịch cố định 07:00/18:00 | Đã có (inject), **không sửa được từ UI** | 2 inject |
| Lịch sử | 30 dòng trong RAM theo flow; `contextStorage` runtime **chưa xác minh** | `flow.set('history')` |
| Gram đã cấp | **Chưa có** | không có HX711 trong firmware |
| Thống kê giờ/ngày/khoảng ngày | **Chưa có** | không có node DB, chart 1 giờ |
| Chỉnh khẩu phần/sửa lịch | **Ngoài phạm vi** (D-18) | TASK |
| Nhiều thiết bị / nhiều mèo / hồ sơ mèo | **Không hỗ trợ** | 1 device, 1 topic |
| Thông báo Telegram | Logic có; **người dùng đã cung cấp ảnh xác nhận bot cũ nhận tin**; luồng hiện tại **chưa gửi thật** | fn-telegram + ảnh người dùng |
| Xác thực dashboard | Staging **22/10** trả `/ui` 200 không auth; **runtime hiện tại chưa kiểm** | staging log |
| Mobile | Ảnh **22/10 bản cũ** bị cắt ở 390 px; **runtime hiện tại chưa kiểm** | ảnh 22/10 |

---

## 3. Hành trình người dùng hiện tại (as-is)

### J1 — "Mèo đã ăn chưa?" (câu hỏi số 1)
`Mở /ui` → thấy số **80 %** rất lớn (mức hạt trong thùng, **không phải** lượng đã cấp) → nhìn bảng
"Hoạt động gần đây" 30 dòng → tự suy ra dòng `ack completed` là đã cho ăn.
**Vấn đề:** không có tổng hôm nay, không có gram, không phân biệt "chu kỳ xong" với "đã có hạt
trong chén".

### J2 — Cho ăn ngay
`Bấm "Cho ăn ngay"` → nếu bị chặn, lý do hiện ở text "Thông báo lệnh gần nhất" (xa nút) → nếu gửi
được, trạng thái đi qua các text rời (ACK, Timeout) chứ không có một khối duy nhất.
**Vấn đề:** người dùng phải ghép 3–4 text để biết lệnh đang ở đâu.

### J3 — Lệnh không rõ kết quả
`Timeout` → text "Lệnh quá thời gian chờ" → nhóm "Kết quả cần kiểm tra" → chọn requestId → bấm xác
nhận.
**Vấn đề:** đúng về logic, nhưng nằm cuối trang, không gắn với lệnh vừa bấm; dễ bấm "Cho ăn ngay"
lần nữa (đã bị chặn, nhưng chỉ bằng text).

### J4 — Xem lịch sử
Chart 1 giờ + bảng 30 dòng trong RAM.
**Vấn đề:** tải lại trang/restart là mất; không xem được hôm qua; không gộp giờ/ngày.

### J5 — Điện thoại
Mở cùng Wi-Fi → ảnh 390px cho thấy nội dung rộng hơn màn hình, nút thứ hai và cột phải bị cắt;
phải cuộn ngang.

---

## 4. Vấn đề thiết kế, xếp theo mức ảnh hưởng

| # | Vấn đề | Mức | Bằng chứng | Hệ quả |
|---|---|---|---|---|
| P1-1 | Không trả lời được "hôm nay đã cho ăn chưa / bao nhiêu gam" | **Cao** | không có gram; history 30 dòng | Người dùng phải suy đoán; đúng lúc cần tin cậy nhất |
| P1-2 | Vòng đời lệnh bị xé thành nhiều text rời | **Cao** | `text-ack`, `text-timeout`, `text-blocked` | `accepted` dễ bị hiểu là đã xong → tưởng đã cho ăn |
| P1-3 | Lịch sử không bền, không truy vấn được | **Cao** | context RAM; chart 1 giờ | Restart mất dữ liệu; không có thống kê |
| P1-4 | Số **80 %** là mức hạt thùng nhưng được trình bày như chỉ số chính | **Cao** | `tpl-level`, số 76px | Hiểu sai "80 %" là "đã cho ăn 80 %" |
| P1-5 | Mobile có nguy cơ cắt nội dung | **Cao** | ảnh 22/10 bản cũ, 390×844 | Chưa chứng minh bản hiện tại; phải chụp lại trước khi kết luận |
| P2-1 | Nút test "Thử một cữ theo lịch" ngang hàng nút chính | Vừa | 2 `ui_button` cạnh nhau | Bấm nhầm tạo cữ ngoài lịch |
| P2-2 | Không có trạng thái gram hợp lệ/không hợp lệ (vì chưa có gram) | Vừa | schema hiện tại | Khi thêm cân, dễ hiển thị 0 g sai |
| P2-3 | Theme vá CSS toàn cục + MutationObserver | Vừa | `mp-theme` | Dễ vỡ khi dashboard đổi cấu trúc; khó kiểm thử |
| P2-4 | Nhãn ASCII ("Trang thai", "Cap nhat") trong ảnh staging | Vừa | ảnh 22/10 | Thiếu nhất quán ngôn ngữ; lỗi hiển thị tiếng Việt |
| P2-5 | Chart tự cắt dữ liệu 1 giờ, không có nhãn đơn vị/thời gian | Vừa | `removeOlder` | Người dùng tưởng là "lịch sử" đầy đủ |
| P3-1 | Không có skip-link/landmark rõ; table thiếu caption | Thấp | template | Điều hướng bàn phím kém |
| P3-2 | Emoji 🐾 làm logo, không có alt text thương hiệu | Thấp | `mp-header` | Không sai a11y (aria-hidden) nhưng thiếu bản sắc |
| P3-3 | Toast + text trùng thông tin | Thấp | 2 toast | Nhiễu thông báo |

---

## 5. Before | After | Why (bảng audit bắt buộc)

| Before | After | Why |
|---|---|---|
| Chỉ số lớn nhất là `80 %` mức hạt thùng | Chỉ số lớn nhất là **gram đã cấp hôm nay** + cữ kế tiếp | Trả lời câu hỏi số 1 của chủ nuôi; % thùng là thông tin phụ |
| `accepted` hiện như text "ACK" | Một khối trạng thái lệnh duy nhất: Đã gửi → Thiết bị nhận → Xong → **12,5 g (đo)** | Người dùng không phải ghép 3 text; không suy diễn "đã cho ăn" từ ACK |
| `history` 30 dòng trong RAM | Bảng lịch sử bền + lọc Hôm nay/7 ngày/30 ngày/khoảng ngày | Restart không mất; trả lời được "hôm qua thế nào" |
| Chart 1 giờ, chỉ % | Chart gram theo ngày, có nhãn đơn vị và khoảng thời gian | Đúng đơn vị người dùng quan tâm; không gây hiểu nhầm |
| 6 dòng `ui_text` chi tiết rời | Một dải "Thiết bị" 3 thông tin + mở rộng khi cần | Giảm nhiễu; thông tin kỹ thuật vẫn tra được |
| Nút "Thử một cữ theo lịch" cạnh nút chính | Chuyển vào mục "Công cụ" (thu gọn) | Tránh bấm nhầm tạo cữ ngoài lịch |
| Không nói vì sao nút bị khoá | Lý do khoá đặt **ngay dưới** nút | Người dùng biết phải làm gì (chờ, sạc, châm hạt) |
| Gram không có → dễ hiện `0 g` khi thêm cân | `—` + chip lý do (`Chưa hiệu chuẩn`, `Mèo chạm chén`) | 0 g là **sai**; NULL phải hiển thị là "chưa đo" |
| Theme CSS toàn cục + MutationObserver | Token + template theo từng khối, selector có phạm vi | Ít vỡ khi dashboard đổi; dễ review |
| Mobile: card cố định, tràn ngang | Một cột, target ≥ 44 px, không cuộn ngang | Ảnh 390 px hiện bị cắt |
| Chart tự animate mỗi tick | Không animate chart; chỉ transition trạng thái | Dữ liệu đang đọc không nên chuyển động |
| Trạng thái chỉ bằng màu chip | Màu + icon + chữ | Không phụ thuộc màu (a11y) |

---

## 6. Nghiên cứu tham chiếu (đã mở trang nào, học gì)

### 6.1 Truy cập được

| Nguồn | Pattern cụ thể | Vì sao hiệu quả | Áp dụng cho MyPet | Tránh |
|---|---|---|---|---|
| **Linear** — linear.app (trang công khai) + docs/inbox | Inbox tách **Priority** (cần chú ý) khỏi **Other**; trạng thái là icon + nhãn gọn; mỗi item có hành động tại chỗ | Người dùng quét nhanh cái cần xử lý, không đọc hết | Tách "Cần chú ý" (offline, UNKNOWN, lỗi cân) khỏi "Hoạt động" | Bắt chước mật độ phím tắt/J-K của công cụ cho dev |
| **Home Assistant** — home-assistant.io/dashboards | Card theo entity: trạng thái + "last changed" + hành động; view/section; badge | Mô hình "một thiết bị = một card có trạng thái và thời điểm" rất gần bài toán | Card thiết bị: online/stale + lần cuối + nút cho ăn | Chế độ edit kéo-thả, cấu hình nặng |
| **ThingsBoard** — thingsboard.io/docs/pe/user-guide/dashboards | Widget + **time window** tường minh + filter + state | Khoảng thời gian phải hiện rõ, không ngầm định | Chip khoảng ngày ("Hôm nay", "7 ngày", "Từ…đến…") luôn hiển thị | Widget library đồ sộ, dashboard tự dựng |
| **Motion.dev examples** — motion.dev/examples | Thư viện snippet theo category (lists, overlays, layout) | Có công thức cụ thể cho enter/exit, không phải style | Stage 3 dùng cho row enter, drawer | Dùng làm phong cách trang |
| **Emil Kowalski skills** — github.com/emilkowalski/skills | Gate 4 câu hỏi (tần suất, mục đích, tốc độ, chức năng); bảng Before/After/Why | Ngăn animation trang trí | Áp dụng §9 | Animation cho hành động lặp hàng ngày |

### 6.2 Không truy cập được (disclose)

| Nguồn | Tình trạng | Ảnh hưởng |
|---|---|---|
| `app.linear.app` | Không phản hồi trong phiên (cần đăng nhập/JS) | Không đánh giá được UI trong app; chỉ dùng trang công khai + docs |
| `vercel.com/dashboard` | HTTP **404** khi chưa đăng nhập; trang docs tôi thử cũng 404 | Không có bằng chứng dashboard Vercel; không trích dẫn chi tiết |
| `mobbin.com/explore/web/screens/dashboard` | Trang chủ 200, thư viện screen cần tài khoản | Không xem screen; không trích dẫn |
| `refero.design` | 200, nội dung screen bị giới hạn | Không xem screen; không trích dẫn |
| `emilkowal.ski/ui` | 404 tại đường dẫn đó | Dùng repo skills thay thế |

### 6.3 Skill đã dùng (đường dẫn chính xác)

| Skill | Đường dẫn | Dùng thế nào |
|---|---|---|
| `frontend-design` | `/Users/khoado/.pi/agent/skills/frontend-design/SKILL.md` → `/Users/khoado/.agents/skills/frontend-design/SKILL.md` | Đọc; áp dụng nguyên tắc "một điểm nhấn", tránh default AI (kem + serif + terracotta), kiểm tra độ đặc trưng |
| `prototype` | `/Users/khoado/.pi/agent/skills/prototype/SKILL.md` | Đọc; **chưa dùng** — Stage 2 mới dựng prototype so sánh |
| `emil-design-eng` | **Chưa cài** trong `~/.pi/agent/skills` hay `~/.agents/skills`. Repo công khai được fetch về `/private/tmp/pi-github-repos/runtime-vPTmcb/9cd552d8…/skills/emil-design-eng/SKILL.md` (tạm thời) | Đọc; dùng format bảng Before/After/Why + gate animation |
| `find-animation-opportunities` | Cùng repo tạm: `.../skills/find-animation-opportunities/SKILL.md` | Đọc; dùng 4 câu hỏi để **loại** animation |
| `break-ui`, `animate`, `review-animations`, `animation-performance` | Có trong repo, **chưa cài** | Stage 3 mới cần; nếu muốn dùng, cài bằng `npx skills@latest add emilkowalski/skills` (quyết định của người dùng, không phải dependency runtime) |

---

## 7. Ba hướng thiết kế (khác nhau về **cấu trúc**, không chỉ màu)

### Hướng A — Calm Pet Care ("sổ chăm sóc")

**Ý tưởng:** trang là một **dòng thời gian trong ngày**. Mỗi bữa là một mục có giờ, trạng thái và
gram. Thiết bị chỉ là một dòng trạng thái nhỏ. Cảm giác: lịch giấy của người chăm mèo.

```
┌──────────────────────────────────────────────┐
│  Hôm nay, thứ Sáu 24/10        ● Thiết bị ổn │
│                                              │
│  Đã cấp hôm nay            32,5 g · 2 cữ     │
│  Bữa kế tiếp               18:00 (còn 6h12)  │
│                                              │
│  07:00 ┃ ● Đã cấp 14,0 g                     │
│  12:40 ┃ ● Cho ăn tay · 18,5 g               │
│  18:00 ┃ ○ Theo lịch · chờ                   │
│        ┃                                     │
│  ── nhịp 7 ngày ─────────────────────────    │
│  T2 ▁▃▂  T3 ▂▄▃  T4 …                        │
│                                              │
│  Thùng: còn nhiều · cập nhật 8s trước        │
└──────────────────────────────────────────────┘
```

| Thuộc tính | Giá trị |
|---|---|
| Layout | 1 cột, max 720 px; timeline là xương sống; không sidebar; không grid dashboard |
| Hierarchy | Thời gian → sự kiện → gram → thiết bị |
| Typography | Display serif hệ thống (`Iowan Old Style`, `Palatino`, `Georgia`), UI sans (`system-ui`), số **tabular** |
| Màu sáng | giấy `#F6F1E7`, mực `#2B2A26`, sage `#4F7A5C`, đất `#C4764F`, đường `#E4DCCB` |
| Màu tối | nền `#191C18`, chữ `#E8E3D6`, sage `#8FBF9F`, cảnh báo `#E0A46A` |
| Grid/spacing | 8 px; dòng timeline 56 px; lề 24/32 |
| Card | gần như không card; đường kẻ mảnh; chỉ card cho "cần chú ý" |
| Nav | segmented "Hôm nay / Lịch sử" ở đầu; không sidebar |
| Icon | line icon 1,5 px + chấm trạng thái; không emoji |
| Canvas | giấy ấm, không gradient |
| Data viz | tick gram trên timeline + sparkline 7 ngày; không gauge |
| Device state | một câu + chấm; lỗi hiện thành mục "cần chú ý" đầu trang |
| Mobile | chính là bản gốc (1 cột), chỉ thu nhỏ |
| A11y | timeline là `<ol>` có giờ trong heading; trạng thái có chữ |
| Cá tính | bình tĩnh, như sổ tay; nhấn mạnh "nhịp" |
| Dễ nhận ra | mỗi bữa là một "dấu" trên trục thời gian kèm gram |

**Điểm yếu:** vòng đời lệnh (pending/accepted/unknown) khó nổi bật; khi cần kiểm tra máy, người dùng
phải đọc dòng thời gian.

---

### Hướng B — Precision Smart Home ("bảng điều khiển thiết bị")

**Ý tưởng:** trang là **console của một thiết bị**: rail trái để chuyển mục, dải trạng thái trên
cùng, pipeline lệnh, bảng telemetry dày. Cảm giác: thiết bị công nghiệp cao cấp.

```
┌──────────┬───────────────────────────────────────────────┐
│ MyPet    │ ● Online · 4s · seq 421 · boot b7f3  [Làm mới]│
│          ├───────────────────────────────────────────────┤
│ Tổng quan│ LỆNH HIỆN TẠI                                 │
│ Lịch sử  │ [Đã gửi]──[Thiết bị nhận]──[Xong]──[12,5 g]   │
│ Thiết bị │ requestId m3k2x9ab · nguồn tay · 3,8 s        │
│          │                                               │
│          │ ┌ Gram hôm nay ─┬ Cữ tiếp theo ┬ Mức thùng ─┐ │
│          │ │ 32,5 g · 2 cữ  │ 18:00        │ 62 %       │ │
│          │ └────────────────┴──────────────┴────────────┘ │
│          │ ┌ Bảng lịch sử (bền) ──────────────────────┐ │
│          │ │ giờ     nguồn  trạng thái  gram   lý do   │ │
│          │ └───────────────────────────────────────────┘ │
└──────────┴───────────────────────────────────────────────┘
```

| Thuộc tính | Giá trị |
|---|---|
| Layout | rail 220 px + vùng chính 12 cột; bảng là trung tâm; dark-first |
| Hierarchy | trạng thái thiết bị → lệnh hiện tại → số liệu → lịch sử |
| Typography | UI sans (`Inter` fallback system), số **mono/tabular**; nhãn nhỏ 12 px |
| Màu tối | nền `#0E1418`, panel `#131C22`, chữ `#E6EDF1`, signal `#4CC2FF`, warn `#FFB020`, lỗi `#FF6B6B`, đường `#23303A` |
| Màu sáng | nền `#F4F7F9`, panel `#FFFFFF`, chữ `#12202A`, signal `#1673AA` |
| Grid | 12 cột, gutter 16, radius 8 |
| Card | panel phẳng, viền 1 px, không shadow |
| Nav | rail dọc có mục đang chọn |
| Icon | icon 16 px đồng nhất, không minh hoạ |
| Canvas | nền tối, lưới mờ |
| Data viz | chart có trục + đơn vị; bảng có số căn phải |
| Device state | dot + nhãn + tuổi dữ liệu; pipeline 4 bước |
| Mobile | rail thành tab trên; bảng cuộn ngang **có chỉ báo**; pipeline thu thành dòng |
| A11y | bảng có `<caption>`, header `scope`; focus order theo rail |
| Cá tính | chính xác, kỹ thuật, không cảm xúc |
| Dễ nhận ra | pipeline lệnh + dải freshness luôn hiện |

**Điểm yếu:** lạnh với sản phẩm chăm mèo; mật độ cao cho một thiết bị duy nhất; dễ thành "admin
dashboard".

---

### Hướng C — Warm Tech Hybrid ("sổ chi tiêu của nhà + dải máy")  ← đề xuất

**Ý tưởng:** hai lớp rõ ràng — **lớp chăm sóc** (hôm nay cấp bao nhiêu, bữa kế tiếp) và **lớp máy**
(dải lệnh đang chạy + thông tin thiết bị). Không dùng timeline làm xương sống, không dùng rail.

```
┌────────────────────────────────────────────────────────────┐
│ MyPet · Chăm bữa ăn            ● Ổn · cập nhật 4s   [⚙]  │
├────────────────────────────────────────────────────────────┤
│  HÔM NAY                        BỮA KẾ TIẾP                │
│  32,5 g  đo được · 2/2 cữ       18:00 · còn 6h12           │
│  (một cữ chưa đo được)          Theo lịch                  │
├────────────────────────────────────────────────────────────┤
│  LỆNH: Đã gửi → Thiết bị nhận → Xong → 12,5 g (đo)         │
│  requestId m3k2x9ab · 3,8 s                                │
├───────────────────────────────┬────────────────────────────┤
│  Nhịp 7 ngày (gram/ngày)      │  Hoạt động gần đây         │
│  ▁▃▂▅▄▃█  (cột thiếu = gạch)  │  17:48  Cho ăn tay 12,5 g  │
│                               │  07:00  Theo lịch 14,0 g   │
├───────────────────────────────┴────────────────────────────┤
│  Thùng 62 % · cảm biến ổn · lần cuối 4s   [Chi tiết thiết bị]│
└────────────────────────────────────────────────────────────┘
```

| Thuộc tính | Giá trị |
|---|---|
| Layout | 2 dải ngang (hôm nay + lệnh) rồi 2 cột (chart ∥ log); max 1080 px; **không** sidebar, **không** timeline dọc |
| Hierarchy | "hôm nay" → "bữa kế tiếp" → "lệnh đang chạy" → lịch sử → thiết bị |
| Typography | display serif hệ thống cho số lớn (`Iowan Old Style`), UI sans cho nhãn; **tabular numerals** bắt buộc |
| Màu sáng | yến mạch `#F3EDE1`, panel `#FBF7EF`, mực `#22201C`, pine `#23584C`, ember `#C2603C`, brass `#C9A227`, đường `#DED3BF` |
| Màu tối | nền `#151A17`, panel `#1D2420`, chữ `#EDE7DA`, pine sáng `#8BC4AA`, ember `#E08A63` |
| Grid | 12 cột, gutter 24, radius 14 cho dải, 10 cho panel; không shadow nặng |
| Card | dải lớn cho "hôm nay" và "lệnh"; panel nhỏ cho chart/log; 1 loại viền |
| Nav | tab trên: **Hôm nay · Thống kê · Thiết bị**; không rail |
| Icon | line icon + chấm; icon cho nguồn (tay/lịch) |
| Canvas | giấy ấm, không gradient; đường kẻ mảnh phân tách dải |
| Data viz | cột gram/ngày; phần **thiếu đo** là cột gạch chéo, không phải 0; tooltip có "đo được / thiếu" |
| Device state | dải lệnh 4 bước; chip gram có lý do; banner "cần chú ý" chỉ khi có |
| Mobile | 1 cột: hôm nay → lệnh → log → chart → thiết bị; nút 48 px; không cuộn ngang |
| A11y | landmark `header/main/section`; `aria-live="polite"` cho dải lệnh; chip có icon + chữ |
| Cá tính | ấm ở chủ thể (mèo, bữa ăn), chính xác ở số máy |
| Dễ nhận ra | chữ số lớn "32,5 g" + dải lệnh 4 bước ngay dưới |

**Điểm yếu:** cần kỷ luật để không biến thành "nhiều card"; nếu làm ẩu sẽ giống dashboard SaaS.

---

## 8. Ma trận trạng thái (áp dụng cho cả 3 hướng, khác nhau ở cách bày)

| Trạng thái | Dữ liệu | UI phải nói | Không được |
|---|---|---|---|
| Chưa có thiết bị | không status | "Chưa kết nối thiết bị" + cách kiểm | Hiện 0 % |
| Offline | status stale > 45 s | "Thiết bị không phản hồi từ 2 phút" + nút cho ăn **khoá** | Cho bấm rồi báo lỗi |
| Stale telemetry | age > 15 s | chip "Dữ liệu cũ 32s" + thời điểm cuối | Vẽ như dữ liệu sống |
| Empty history | 0 dòng | "Chưa có cữ nào. Cữ đầu tiên sẽ xuất hiện ở đây." | Bảng trắng không giải thích |
| Pending | đã gửi, chưa ACK | "Đã gửi — chờ thiết bị" + requestId + đồng hồ | "Đang cho ăn" |
| Accepted | thiết bị nhận | "Thiết bị đã nhận — đang xả" | "Đã cho ăn" |
| Completed + đo được | `dispensedG` số | "Đã cấp 12,5 g (đo)" | Làm tròn thành 13 g nếu chưa đủ tin cậy |
| Completed + không đo | `dispensedG=null` | "Xong chu kỳ — chưa đo được (mèo chạm chén)" | `0 g` |
| Rejected | reason | Lý do dịch sang tiếng Việt + gợi ý | Mã lỗi thô |
| UNKNOWN/timeout | timeout | "Chưa rõ kết quả — kiểm tra chén trước khi thử lại" + resolve | Tự gửi lại |
| Cân lỗi | `massStatus` | "Cân chưa sẵn sàng (chưa hiệu chuẩn)" | Ẩn số gram cũ |
| Chén bị nhấc | `no_bowl`, `bowlPresent=false` | "Không thấy chén trên bàn cân" | Coi là 0 g |
| Chén rỗng | `bowlMassG ≈ emptyBowlMassG` | "0 g thức ăn" (đã trừ khối lượng chén) | Hiện khối lượng chén như thức ăn |
| Chưa hiệu chuẩn chén | `emptyBowlMassG = null` | "Chưa hiệu chuẩn chén" + không hiện số thức ăn | Lấy 0 g |
| Không thấy hạt rơi | `no_food_suspected` | "Không thấy hạt rơi (nghi ngờ) — chưa đo được" | Ghi 0 g |
| Không giám sát (M3) | `unverified_access` | "Chưa xác minh — mèo có thể đã chạm chén" | Hiện số như gram đã cấp |
| ACK muộn | `completed_after_timeout` | "Xong (ACK muộn) — giờ gần đúng" | Trình bày như giờ xả chính xác |
| Khoảng ngày sai | Từ > Đến, sai định dạng, ngoài biên | "Khoảng ngày không hợp lệ — chọn lại" + khoá nút Áp dụng | Chạy query, hiện "0 cữ" |
| Không đọc được lịch sử | DB read lỗi | "Không đọc được lịch sử" + lần đọc thành công cuối | Hiện số cũ như số hiện tại hoặc 0 |
| Không ghi được lịch sử | DB write lỗi | Banner "Lịch sử chưa ghi được"; tổng **không** gồm cữ chưa lưu | Hiện 0 g cho cữ vừa xong |
| Dữ liệu lưu vs live | DB đọc được nhưng telemetry cũ | Ghi rõ "dữ liệu lưu lúc …"; không gọi là live | Trình bày dữ liệu cũ như hiện tại |

Mọi giá trị thức ăn trên UI là **suy ra**: `foodMassG = bowlMassG − emptyBowlMassG`. Zero nội bộ của
bàn cân là **bàn trống**, nên chén rỗng không được hiển thị bằng 0 ở tầng thô.

Bảng dịch lý do (đề xuất, Stage 2 chốt):

| Mã | Tiếng Việt |
|---|---|
| `ok` | Thành công |
| `device_not_idle` | Thiết bị đang bận |
| `sensor_invalid` | Cảm biến mức hạt báo lỗi |
| `food_level_at_or_below_5_percent` | Mức hạt quá thấp |
| `expired` | Lệnh quá hạn |
| `duplicate` | Lệnh trùng đã bị bỏ qua |
| `no_time_sync` | Thiết bị chưa đồng bộ giờ |
| `malformed` | Lệnh không hợp lệ |

---

## 9. Motion (Stage 3 sẽ làm, đây là danh sách **được phép**)

| # | Trigger | Mục đích | Từ → đến | Thời lượng / easing | Ngắt được | A11y | Hiệu năng |
|---|---|---|---|---|---|---|---|
| M1 | Nhấn nút chính | Feedback | scale 1 → 0,97 | 120 ms `cubic-bezier(.23,1,.32,1)` | Có | `prefers-reduced-motion` tắt | transform/opacity |
| M2 | Lệnh đổi trạng thái | State indication | mờ 0 → 1, dịch 4 px | 180 ms ease-out | Có | `aria-live=polite` | không layout |
| M3 | Có dòng lịch sử mới | Spatial consistency | mờ + 6 px | 160 ms ease-out | Có | tắt khi reduced | chỉ dòng mới |
| M4 | Dữ liệu thành stale | Feedback | đổi màu chip | 150 ms ease | Có | có chữ, không chỉ màu | không |
| M5 | Mở "Chi tiết thiết bị" | Spatial consistency | chiều cao + mờ | 220 ms `cubic-bezier(.77,0,.175,1)` | Có | focus trap, ESC | max-height |

**Bị loại (ghi rõ lý do):**

- Đếm số gram chạy lên: gợi ý độ chính xác không có; dữ liệu đang đọc không nên động.
- Chart tự animate mỗi 5 s: người dùng đang nhìn số liệu.
- Chấm trạng thái nhấp nháy: không thêm thông tin, gây lo.
- Skeleton shimmer vô hạn: chỉ dùng skeleton ≤ 300 ms, hoặc không.
- Chuyển trang: 3 tab, không cần.
- Hiệu ứng khi "completed": không ăn mừng trước khi có gram hợp lệ.

---

## 10. Đề xuất: **Hướng C**, có mượn kỷ luật của B

**Vì sao C:**

1. Đúng định hướng người dùng đã nêu (Warm Tech), không phải tôi tự chọn phong cách.
2. Trả lời đúng thứ tự câu hỏi: hôm nay thế nào → bữa tới → lệnh đang chạy → lịch sử → thiết bị.
3. Giữ được "chủ thể là con mèo" (gram, bữa ăn) mà vẫn làm rõ hợp đồng máy (dải lệnh 4 bước) —
   đây là điều A và B mỗi bên đánh đổi.
4. Cấu trúc 2 dải + 2 cột dễ hạ xuống 1 cột trên mobile, không cần hack CSS như hiện tại.

**Tradeoff phải chấp nhận:**

- Nhiều "khối" hơn A → nguy cơ thành dashboard template nếu không tiết chế (chỉ 2 dải + 2 panel).
- Không dày như B → khi debug sâu vẫn cần "Chi tiết thiết bị".
- Cần dữ liệu gram + lịch sử bền mới đạt thiết kế; nếu chưa có, Stage 2 phải có trạng thái "chưa
  đo" trung thực (đã định nghĩa §8).

**Nếu người dùng chọn A:** phải thêm một khối lệnh nổi (sticky) để không mất P1-2; timeline phải
gộp được nhiều cữ/ngày.
**Nếu chọn B:** phải thêm lớp "hôm nay" phía trên bảng, nếu không sẽ không trả lời câu hỏi số 1.

---

## 11. Quyết định còn mở (chỉ 5, đều ảnh hưởng công sức)

| # | Câu hỏi | Mặc định đề xuất | Ảnh hưởng nếu đổi |
|---|---|---|---|
| Q1 | Chỉ số lớn nhất là **gram hôm nay** hay **bữa kế tiếp**? | Gram hôm nay | Đổi hero, đổi thứ tự mobile |
| Q2 | Có làm **dark mode** ngay v1? | Không; token sẵn, bật sau | +1 lượt QA, +contrast pass |
| Q3 | Khoảng ngày: chỉ **preset** (Hôm nay/7/30) hay có **date picker**? | Preset + "Tùy chọn" ở Stage 2; ngày sai hiện lỗi tại chỗ, không query | Date picker + validation + timezone |
| Q4 | Giữ **node-red-dashboard 3.6.6** hay migrate Dashboard 2.0? | **Giữ 3.6.6** | Migrate = viết lại 33 node `ui_*` + test + CSS |
| Q5 | Nút "resolve UNKNOWN" ở trang chính hay trong "Công cụ"? | Trong "Công cụ", banner nhắc khi có | Ảnh hưởng an toàn thao tác |

---

## 12. Ràng buộc kỹ thuật & lý do **không** đổi framework

| Sự thật | Hệ quả |
|---|---|
| UI hiện tại là `node-red-dashboard@3.6.6` (AngularJS + Material), phục vụ tại `/ui` | Mọi thành phần phải nằm trong `ui_template`/`ui_*`; không có bundler |
| `node-red-dashboard` 3.6.6 **đã deprecated** (công bố 27/06/2024); giữ lại là **tradeoff tương thích** cho bản vá nhỏ, không phải nền tảng được bảo trì dài hạn | Trước một lần viết lại lớn, phải so effort bảo trì/an toàn với FlowFuse Dashboard hoặc UI riêng; **không migrate ngầm** trong đợt này |
| Flow có 33 node `ui_*`; test STRUCT kiểm từng loại node tồn tại | Đổi framework = sửa toàn bộ + viết lại test |
| `/ui` **chưa có auth** trên staging 22/10; cần front xác thực trước khi mở LAN. Runtime hiện tại chưa kiểm | Việc bảo vệ là implementation, không phải thiết kế |
| Demo chạy LAN, không Internet | Không dùng font CDN/CDN JS; không phụ thuộc mạng ngoài |
| Không có build step trong Node-RED | React/Vue cần build + host tĩnh + cầu nối dữ liệu → thêm 3 điểm hỏng |

**Khuyến nghị:** giữ 3.6.6 cho đợt này; dựng **một `ui_template` toàn chiều rộng** cho mỗi dải, CSS
token trong một template, JS thuần cho tương tác nhỏ. Đây là **tradeoff tương thích**, không phải
chứng nhận 3.6.6 là lựa chọn dài hạn. Chỉ migrate sang `@flowfuse/node-red-dashboard` (Vue 3,
1.34.0, Apache-2.0) sau khi so khối lượng viết lại 33 node `ui_*` + test + CSS; migration không phải
thay tên node tự động (một số widget/template phải sửa tay). **Không migrate trong đợt này.**

---

## 13. Không phải thiết kế, không phải bằng chứng

- `prototypes/mypet-warm-tech-stage1/` (DESIGN.md + index.html) là **thử nghiệm bị ngắt của
  Control**, **chưa được duyệt**, **chưa được test**, không phải đầu vào của tài liệu này. Không
  dùng nó để nói hướng C "đã có prototype".
- Không có ảnh chụp UI đã áp theme sau 24/10 → mọi nhận xét thị giác dựa trên ảnh 22/10 (chưa theme)
  và đọc code.
- Không có gram thật → mọi con số gram trong tài liệu này là **ví dụ minh hoạ trạng thái**, không
  phải dữ liệu đo.

---

## 14. Điều kiện để sang Stage 2

1. Người dùng chọn **A / B / C** (đề xuất C).
2. Trả lời 5 câu ở §11 (hoặc chấp nhận mặc định).
3. Chấp nhận: Stage 2 chỉ làm **foundation + static prototype**, chưa nối broker.
4. Chấp nhận: gram/lịch sử chỉ hiện đúng khi `MEASUREMENT_AND_HISTORY_PLAN.md` được triển khai;
   trước đó UI hiện trạng thái "chưa đo".
5. Stage 2 phải có **contrast pass (WCAG AA 4.5:1)** và target ≥ 44 px trước khi chốt; dark mode
   giữ ở mức token, chưa bật (F-24).
