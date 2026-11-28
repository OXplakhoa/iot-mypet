# Claude Code client + GPT backend

Kiểm 11/11/2026: CLI `/Users/khoado/.local/bin/claude`, version 2.1.318.
Chỉ đọc metadata settings user: model đang là `opus`, không có env block.
Shell của lượt migration không có ANTHROPIC_BASE_URL / AUTH_TOKEN / API_KEY / MODEL.
Chưa kiểm shell alias, Keychain hay wrapper khác; đây không phải kết luận máy chưa có GPT gateway.
Không sửa global settings, không đăng nhập, cài proxy hay gọi inference trong migration.

## Điều kiện

Claude Code dùng `ANTHROPIC_BASE_URL` cho gateway nói giao thức Anthropic Messages.
Gateway phải nhận `/v1/messages` và chuyển được tool calls/streaming sang backend GPT.
Đổi tên model đơn thuần chưa chứng minh kết nối. Endpoint chỉ nói OpenAI Responses/Chat
cần lớp chuyển giao thức phù hợp. Xem [compatibility guide](https://code.claude.com/docs/en/llm-gateway-protocol).

Anthropic ghi rõ không hỗ trợ route Claude Code tới non-Claude models; cấu hình GPT phụ thuộc
gateway bên thứ ba của bạn. Xem [gateway overview](https://code.claude.com/docs/en/llm-gateway).

Tên model phải là ID gateway thực sự hỗ trợ và map tới GPT. Không lấy tên GPT trong cuộc chat
Codex làm bằng chứng gateway có model đó. Kiểm route server/provider metadata để xác nhận;
model tự giới thiệu tên trong câu trả lời không đủ.

## Khi đã có gateway

Dùng terminal zsh, nhập endpoint/model theo cấu hình gateway đang dùng; không dùng placeholder như ID thật:

```zsh
cd /Users/khoado/Documents/ChatGPT/IoT_MyPet
read -r 'ANTHROPIC_BASE_URL?Gateway base URL: '
read -r 'MYPET_CLAUDE_MODEL?Exact gateway model ID mapped to GPT: '
read -rs 'ANTHROPIC_AUTH_TOKEN?Gateway bearer token (hidden): '
printf '\n'
export ANTHROPIC_BASE_URL MYPET_CLAUDE_MODEL ANTHROPIC_AUTH_TOKEN
bash docs/migration-claude-code-20261111/launch.sh
```

Nếu gateway dùng `x-api-key`, nhập/export `ANTHROPIC_API_KEY` thay AUTH_TOKEN;
unset biến auth không dùng để tránh xung đột. Nhập token qua prompt ẩn, không paste vào
file project hoặc command có token literal. Script cũng hoạt động với env đã export sẵn.

`launch.sh` chỉ cd workdir, chọn model cho process này và nạp prompt tiếp quản.
Nó cần env endpoint + ID + một loại credential; nếu auth do wrapper/apiKeyHelper quản lý,
dùng wrapper của bạn, chọn model GPT rồi dán BOOTSTRAP_PROMPT.md thay vì ép cách auth này.

Nguồn: [gateway connection/auth](https://code.claude.com/docs/en/llm-gateway-connect),
[model selection](https://code.claude.com/docs/en/model-config).

## Khi đã có wrapper GPT dùng được

1. Chạy wrapper từ workdir project ở trên.
2. Kiểm `/status` và `/model`; đối chiếu ID đó với route GPT ở gateway.
3. Dán toàn bộ BOOTSTRAP_PROMPT.md. CLAUDE.md ở root import AGENTS.md để giữ luật project.
4. Chưa gọi API trong migration: model/endpoint/auth và tool roundtrip vẫn cần chứng minh tại session mới.
   Nếu wrapper tạo subagents hoặc model nền, kiểm mapping của chúng; đừng để rơi về Claude alias.

## Nghiệm thu route (session mới, sau khi tự cấu hình gateway)

Gửi prompt nhỏ yêu cầu đọc một file công khai trong packet bằng tool rồi tóm tắt một dòng.
Đối chiếu log gateway đã che secrets: upstream/provider/model GPT thực sự được gọi,
tool request → tool result → final response hoạt động; kiểm stream nếu dùng interactive.
Đây là bước cần inference và có thể tính phí; chưa chạy bởi migration packet.

## Chưa có gateway nói Messages

Packet context vẫn sẵn sàng. Phần còn thiếu là chọn gateway/provider bạn đang có quyền dùng,
xác nhận model ID, auth và phép chuyển tool/stream tương thích. Không trỏ thẳng URL OpenAI
vào ANTHROPIC_BASE_URL rồi coi đã cấu hình xong. Không migrate credential Codex/OAuth
bằng cách copy file auth sang Claude Code.
