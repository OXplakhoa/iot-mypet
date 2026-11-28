# IoT MyPet — packet Claude Code 15/11/2026

**Workdir chính:** `/Users/khoado/Documents/ChatGPT/IoT_MyPet`.
**Model người dùng chọn:** Fable 5.2 ở Medium; có dùng GPT 6.1 Sol/Terra.
Tên trên là lựa chọn của user, chưa xác nhận ID/provider hay inference.

## Bắt đầu trên cùng máy

1. Mở Claude Code tại workdir chính, dùng cấu hình/model của bạn.
2. Copy BOOTSTRAP_PROMPT.md rồi dán vào session mới:

```sh
cd /Users/khoado/Documents/ChatGPT/IoT_MyPet
pbcopy < docs/migration-claude-code-20261115/BOOTSTRAP_PROMPT.md
```

3. Session đọc CLAUDE.md, SOURCE_OF_TRUTH.md và evidence rồi báo tiến độ trước khi nhận việc mới.

Không cần giải nén đè lên workspace này. Chat Codex không tự chuyển lịch sử;
prompt/context và các file gốc trong packet cung cấp phần context cần tiếp quản.

## Khi muốn mang file sang thư mục/máy khác

Giải nén `IoT_MyPet_Claude_Code_Refs_20261115.zip` vào một thư mục trống. Thư mục
`IoT_MyPet_Claude_Code_20261115/` bên trong là root để mở trong Claude Code.
Các đường dẫn tương đối được giữ nguyên. Giữ đường dẫn runtime/backup cũ chỉ làm reference;
không coi Docker volumes hoặc private credentials đã được chuyển theo ZIP.

## Nội dung gói

- Bản sao thật của SOURCE_OF_TRUTH.md, AGENTS.md, CLAUDE.md và các Markdown gốc.
- Markdown trong docs/ và hai task chính: iot-pet-feeder, upgrade-mass-history-20261024;
  plan/TASK/STATUS/REVIEW của deadline trước được giữ làm lịch sử.
- Workbook môn học trong references/, slide/PDF/đề cương gốc ở root.
- Firmware ESP32, Wokwi Week 2 và V2, flow Telegram cuối theo evidence, writer/migration
  Port B, public broker config/scripts và prototype UI đã duyệt.
- Các JSON evidence/review chọn lọc, BOM, source map, danh sách file và hash.

FILE_INDEX.json liệt kê chính xác file được đưa vào; REFERENCES.md hướng dẫn thứ tự đọc.
Gói này là bản source/ref để onboarding, không phải full runtime backup. Không có
private/, ca_cert.h sinh local, database, node_modules, .pio builds hay provider credentials.
Các file review/manifest gốc có thể tham chiếu log/ảnh/build không nằm trong gói;
đừng chạy manifest lịch sử rồi kết luận code thiếu chỉ vì packet chọn lọc không kèm artifact đó.

## Độ mới và kiểm chứng

SOURCE_OF_TRUTH.md được bổ sung D-28 về migration/model ngày 15/11. Các kết quả sản phẩm
vẫn có ngày tháng gốc (cuối 27/10), không được đổi thành kiểm chứng ngày 15/11.
Packet mới thay phần onboarding của gói 11/11; file lịch sử gốc được giữ tại workspace.
Không khởi động dịch vụ, chạy inference hoặc phát lệnh thiết bị khi tạo packet.

Kiểm integrity sau giải nén, từ root của packet:

```sh
shasum -a 256 -c docs/migration-claude-code-20261115/MANIFEST.sha256
```

Nếu đi tiếp trên workspace chính, so hash chọn lọc để nhận biết source đã thay đổi;
không restore snapshot đè lên source mới hơn. Các model preference không thay độc lập Review
hoặc quyền quyết định promote production của người dùng.
