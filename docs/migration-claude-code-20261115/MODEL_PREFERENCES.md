# Lựa chọn model — người dùng xác nhận 15/11/2026

| Lựa chọn của người dùng | Cách ghi trong handoff | Trạng thái |
|---|---|---|
| Fable 5.2 Medium | Fable 5.2, effort Medium | Chưa kiểm ID/callability trong client/provider |
| GPT 6.1 Sol | Tên người dùng cung cấp | Chưa kiểm ID hoặc gateway mapping |
| GPT 6.1 Terra | Tên người dùng cung cấp | Chưa kiểm ID hoặc gateway mapping |

Packet này chuyển context project; không cài/cấu hình provider hay gọi inference.
Không tự suy Sol/Terra là model ID API chính thức hoặc viết ID giả vào settings.
Không suy Medium của Fable phải áp dụng cho GPT. Chưa gán model cố định cho Control,
Implement hay Review; dùng lựa chọn hiện tại của user cho session tương ứng.

Mở Claude Code bằng cấu hình/model bạn đang dùng rồi dán BOOTSTRAP_PROMPT.md.
Nếu cần đổi model/effort, chọn đúng entry client/provider của bạn. Nếu thiếu entry, cần
xác định cấu hình provider thực tế trước; không fallback âm thầm sang model khác.

Gói 11/11 có launch.sh đòi GPT gateway env. Gói 15/11 thay yêu cầu đó bằng lựa chọn
Fable hoặc GPT của user và không phụ thuộc launcher cũ. Không sửa ~/.claude/settings.json,
~/.codex/config.toml, keychain, token hay proxy trong lượt chuẩn bị packet.

Khi cần chứng minh model đang chạy: xem metadata client và mapping/response của provider.
Model tự nói tên của nó không đủ xác nhận backend. Inference/tool/stream roundtrip chưa chạy
trong migration này. Giữ bí mật credential khi kiểm.
