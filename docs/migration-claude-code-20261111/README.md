# Chuyển IoT MyPet sang Claude Code — 11/11/2026

**Workdir giữ nguyên:** `/Users/khoado/Documents/ChatGPT/IoT_MyPet`.
Không cần copy toàn bộ workspace sang thư mục mới. Lịch sử chat Codex không tự chuyển;
prompt + context + đường dẫn evidence trong packet thay phần context cần tiếp quản.

## Bắt đầu

Nếu Claude Code của bạn đã được wrapper/gateway cấu hình GPT: mở terminal ở workdir,
chạy wrapper đó, kiểm model/route, rồi dán file **BOOTSTRAP_PROMPT.md**.

Nếu dùng gateway qua environment: làm theo **GPT_ROUTING.md**, rồi chạy:

```sh
cd /Users/khoado/Documents/ChatGPT/IoT_MyPet
bash docs/migration-claude-code-20261111/launch.sh
```

Script yêu cầu ID GPT thực tế do gateway cung cấp, endpoint và credential có sẵn trong env.
Không chạy plain `claude` rồi mặc định rằng nó vẫn dùng GPT: user settings được kiểm
trong migration đang chọn `opus`. Có thể có wrapper khác chưa kiểm.

Copy prompt nhanh trên macOS (thao tác do user thực hiện):

```sh
pbcopy < docs/migration-claude-code-20261111/BOOTSTRAP_PROMPT.md
```

## Packet có gì

| File | Mục đích |
|---|---|
| CLAUDE.md ở root workspace | Entry point cho Claude Code, import AGENTS.md |
| BOOTSTRAP_PROMPT.md | Prompt tiếng Anh để tiếp quản vai Control |
| CONTEXT.md | Quyết định, trạng thái có evidence, source map, việc tiếp theo |
| GPT_ROUTING.md | Cách dùng env/wrapper và giới hạn xác minh model |
| launch.sh | Khởi động trong đúng workdir với model chỉ định |
| CHECKPOINT.json | Snapshot kiểm metadata/file hash, không có secret |
| FILE_INDEX.json | Index file nguồn để mở từ workspace, không đóng gói chúng |
| MANIFEST.sha256 | Hash các file handoff (không tự bao gồm manifest) |

## Đã kiểm và chưa kiểm

Đã kiểm: CLI cài sẵn 2.1.318; không có CLAUDE.md root trước migration;
root không có Git metadata; flow cuối 9602245e… và writer 68e75261… khớp evidence;
STATUS.md cũ hơn SOT; đường dẫn trong FILE_INDEX tồn tại ở ngày chuẩn bị.

Chưa kiểm: inference GPT qua Claude Code, auth/gateway thực tế, Docker runtime/DB/volume,
Telegram do người dùng nhắn, ESP32/servo/load cell/gram thật. docker ps thất bại ở lượt đọc;
không mở Docker hay khởi động service để hoàn tất migration tài liệu.

Archive `outputs/IoT_MyPet_Claude_Code_Migration_20261111.zip` chỉ chứa docs/script của
migration và bản sao CLAUDE.md root. Nó không phải backup workspace hay database.
Source/evidence/private runtime vẫn ở workdir cũ. Nếu đổi máy, cần gói source và chuyển
credential/volume riêng theo phạm vi được user cho phép; không gửi nguyên private/.

## Khi muốn quay lại Codex

AGENTS.md và nguồn cũ được giữ nguyên. Tiếp tục dùng cùng workdir. File thêm bởi migration
là CLAUDE.md root, thư mục packet này, và ZIP output; không thay config global hay runtime.

Tài liệu Claude Code dùng trong chuẩn bị: [project memory/imports](https://code.claude.com/docs/en/memory),
[gateway](https://code.claude.com/docs/en/llm-gateway),
[gateway connection](https://code.claude.com/docs/en/llm-gateway-connect),
[API compatibility](https://code.claude.com/docs/en/llm-gateway-protocol),
[model config](https://code.claude.com/docs/en/model-config). Các hành vi gateway ngoài Claude
phải được kiểm bằng inference thực tế; đọc tài liệu không xác nhận route GPT đã hoạt động.
