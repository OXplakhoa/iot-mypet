"""Create a curated handoff snapshot. No runtime/provider access or credential reads."""
from pathlib import Path
import hashlib
import json
import re
import shutil
import zipfile

ROOT = Path(__file__).resolve().parents[2]
PACKET = ROOT / 'docs/migration-claude-code-20261115'
OUTPUT = ROOT / 'outputs/IoT_MyPet_Claude_Code_20261115'
ARCHIVE = ROOT / 'outputs/IoT_MyPet_Claude_Code_Refs_20261115.zip'
selected = {}


def add(path, category):
    path = Path(path)
    if not path.is_absolute():
        path = ROOT / path
    rel = path.relative_to(ROOT)
    if path.is_symlink() or not path.is_file():
        return
    if any(part in {'private', 'node_modules', '.pio', '.git', '__pycache__'} for part in rel.parts):
        raise ValueError('Excluded tree: ' + str(rel))
    if path.name in {'ca_cert.h', 'flows_cred.json', 'settings.local.json', '.env'} or path.suffix in {'.sqlite', '.db', '.key', '.pem', '.log'}:
        raise ValueError('Excluded runtime file: ' + str(rel))
    selected[rel.as_posix()] = category


def tree(base, suffixes, category):
    for path in (ROOT / base).rglob('*'):
        if any(part in {'private', 'node_modules', '.pio', '.git', '__pycache__'} for part in path.relative_to(ROOT).parts):
            continue
        if path.suffix in suffixes:
            add(path, category)


for path in ROOT.glob('*.md'):
    add(path, 'root_instructions_or_history')
for path in (ROOT / 'docs').rglob('*.md'):
    if not any(part.startswith('migration-claude-code-') for part in path.relative_to(ROOT).parts):
        add(path, 'project_documentation')
for task in ['iot-pet-feeder', 'upgrade-mass-history-20261024']:
    tree('.agent/tasks/' + task, {'.md', '.json'}, 'task_review_and_evidence')
for name in ['PLAN.md', 'TASK.md', 'STATUS.md', 'REVIEW.md']:
    add('.agent/tasks/deadline-2026-10-22/' + name, 'historical_deadline')
for path in ROOT.iterdir():
    if path.suffix.lower() in {'.pdf', '.pptx', '.docx', '.xlsx'}:
        add(path, 'course_reference')
tree('references', {'.pdf', '.pptx', '.docx', '.xlsx', '.md'}, 'course_reference')
tree('firmware/pet_feeder_esp32', {'.cpp', '.h', '.ini', '.toml', '.json', '.md', '.example'}, 'firmware_source')
for name in ['wokwi_week2', 'wokwi_v2']:
    tree('simulation/' + name, {'.ino', '.h', '.json', '.txt', '.md', '.csv'}, 'simulation_source')
add('simulation/mock_esp32_local.py', 'mock_source_not_hardware')
for path in (ROOT / 'evidence').glob('*.json'):
    add(path, 'historical_runtime_evidence')
for name in ['flows-telegram.json', 'TELEGRAM_COMMANDS_REPORT.md', 'build-telegram.mjs']:
    add('work/telegram-cmd-20261027/' + name, 'latest_evidenced_flow')
tree('work/portb-20261027-rebase/history', {'.cjs', '.mjs', '.js', '.sql', '.json', '.md'}, 'portb_writer_and_migration')
for name in ['PORTB_REPORT.md', 'UI_MAPPING.md']:
    add('work/portb-20261027-rebase/' + name, 'portb_report')
tree('mosquitto/scripts', {'.sh'}, 'public_broker_scripts')
tree('mosquitto/config', {'.conf', '.cnf'}, 'public_broker_config')
add('mosquitto/config/acl', 'public_broker_config')
for name in ['RUNBOOK.md', 'docker-compose.mqtt.yml', 'docker-compose.dashboard.yml', 'dashboard/README.md', 'dashboard/nginx.conf', 'dashboard/htpasswd.example']:
    add('mosquitto/' + name, 'public_broker_docs_config')
tree('prototypes/mypet-warm-tech-stage2', {'.md', '.html', '.css', '.js', '.json', '.svg', '.png'}, 'approved_ui_prototype')
for name in ['diagram.json', 'sketch.ino', 'libraries.txt', 'HUONG_DAN.md', 'so_dan_day.svg', 'so_dan_day.png']:
    add('outputs/mypet-wokwi-handoff-20261028/' + name, 'mechanical_teammate_handoff')

# Only scan selected text; never read private files or print matching values.
patterns = [
    r'-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----',
    r'\b(?:sk-ant-|sk-proj-|ghp_|github_pat_)[A-Za-z0-9_-]{16,}',
    r'\b\d{7,12}:[A-Za-z0-9_-]{30,}\b',
    r'''(?i)(?:password|passwd|api_key|apiKey|auth_token|MQTT_PASS)["']?\s*[=:]\s*["'][^"'\n]{8,}["']''',
]
flags = []
for rel in selected:
    path = ROOT / rel
    if path.suffix.lower() in {'.pdf', '.pptx', '.docx', '.xlsx', '.png'}:
        continue
    try:
        contents = path.read_text()
    except UnicodeDecodeError:
        continue
    for pattern in patterns:
        if re.search(pattern, contents):
            flags.append(rel)
if flags:
    raise SystemExit('Review possible credentials before packaging (paths only): ' + ', '.join(sorted(set(flags))))

course_refs = [p for p, c in selected.items() if c == 'course_reference']
refs = '''# Tài liệu tham chiếu được kèm thật trong packet

## Đọc trước

1. SOURCE_OF_TRUTH.md: quyết định hiện hành, bao gồm D-28 ngày 15/11.
2. AGENTS.md, CLAUDE.md: hướng dẫn session và phân vai.
3. docs/DOI_CHIEU_YEU_CAU_GIANG_VIEN.md và workbook gốc bên dưới.
4. Task STATUS/REVIEW và evidence/ JSON: đọc theo ngày; STATUS cũ hơn Port B/Telegram.
5. docs/purchase-20261027/DI_MUA_VA_HAN.md: BOM/phân giai đoạn mua; giá cũ phải kiểm lại.
6. docs/migration-claude-code-20261115/CONTEXT.md: bản đồ source, evidence và giới hạn.

## Workbook, bài giảng và tài liệu gốc

Các file sau được copy nguyên byte, giữ tên/đường dẫn tương đối. Thông tin trong sách/slide
không thay thế workbook quy định đề tài hoặc kết quả runtime. Hai PDF sách ở root được giữ
nguyên vì chưa xác minh chúng có cùng nội dung hay chỉ là hai phiên bản khác nhau.

'''
for rel in sorted(course_refs):
    refs += '- ' + rel + '\n'
refs += '''
## Nhóm Markdown/source khác

- Root Markdown: quyết định, README, prompt/handoff lịch sử; không replay deadline cũ.
- docs/: thiết kế, roadmap, phân tích cơ khí, BOM, RFQ, hồ sơ môn học draft.
- .agent/tasks/iot-pet-feeder/: TASK / STATUS / REVIEW lịch sử.
- .agent/tasks/upgrade-mass-history-20261024/: Implement/Review và JSON evidence liên quan.
- Firmware/Wokwi/flow/writer/prototype: để Claude Code có code cụ thể đối chiếu.
- outputs/mypet-wokwi-handoff-20261028/: handoff dùng sketch Week 2; không có HX711.

FILE_INDEX.json liệt kê toàn bộ file kèm dung lượng và hash; MANIFEST.sha256 kiểm bản sao.
Đường dẫn trong Markdown cũ có thể trỏ tới artifact không được chọn vào packet; khi cần
log/ảnh/build đó, quay lại workspace gốc thay vì tự suy đã có bằng chứng trong gói này.
'''
(PACKET / 'REFERENCES.md').write_text(refs)

for path in PACKET.iterdir():
    if path.is_file() and path.name not in {'FILE_INDEX.json', 'MANIFEST.sha256'}:
        add(path, 'current_migration_packet')

entries = []
for rel, category in sorted(selected.items()):
    path = ROOT / rel
    entries.append({'path': rel, 'category': category, 'bytes': path.stat().st_size,
                    'sha256': hashlib.sha256(path.read_bytes()).hexdigest()})
index = {'prepared_date': '2026-11-15', 'original_workdir': str(ROOT),
         'model_preferences': ['Fable 5.2, effort Medium', 'GPT 6.1 Sol', 'GPT 6.1 Terra'],
         'provider_ids_verified': False, 'inference_run': False, 'runtime_checked_today': False,
         'scope': 'Curated source/reference snapshot; no private credentials or runtime DB/volumes.',
         'file_count_excluding_index_manifest': len(entries), 'files': entries}
(PACKET / 'FILE_INDEX.json').write_text(json.dumps(index, ensure_ascii=False, indent=2) + '\n')
add(PACKET / 'FILE_INDEX.json', 'current_migration_index')
manifest = ''.join(hashlib.sha256((ROOT / rel).read_bytes()).hexdigest() + '  ' + rel + '\n'
                   for rel in sorted(selected))
(PACKET / 'MANIFEST.sha256').write_text(manifest)
add(PACKET / 'MANIFEST.sha256', 'current_migration_manifest')

# Snapshot is created only in a new directory; do not overwrite an older handoff.
OUTPUT.mkdir(parents=True, exist_ok=False)
for rel in sorted(selected):
    target = OUTPUT / rel
    target.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(ROOT / rel, target)
with zipfile.ZipFile(ARCHIVE, 'w', zipfile.ZIP_DEFLATED) as archive:
    for rel in sorted(selected):
        archive.write(OUTPUT / rel, OUTPUT.name + '/' + rel)

print(json.dumps({'files_in_snapshot': len(selected), 'markdown_files': sum(p.endswith('.md') for p in selected),
                  'course_reference_files': len(course_refs), 'archive_bytes': ARCHIVE.stat().st_size,
                  'archive': str(ARCHIVE)}, ensure_ascii=False))
