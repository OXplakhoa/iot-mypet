# Hồ sơ nghiệm thu IoT MyPet #27 — 27/10/2026

Đây là **packet tài liệu**, không phải bằng chứng chạy mới. Bằng chứng gốc nằm trong
`evidence/`, `work/wokwi-e2e-20261026/evidence/`, `work/trial-nodered-20261026/evidence/` và
`work/portA-20261027/`. Production hiện có **2 commands / 2 cycles**: một cữ completed
`mvq8kebbsuvpi6` và một lệnh bị `rejected/expired` `mvq8hfzp9nc8rt` giữ làm bằng chứng guard.
Flow runtime đã restore `3012a90f…` (132 node, không còn shim); dashboard `/ui` 200,
`/settings` 401; Hôm nay **1 cữ · — · thiếu 1**, 7 ngày **1 cữ · — · thiếu 1 · trễ 0**.
Cữ production dùng Wokwi simulated device và một **temporary clock-align shim** `b36d0c10…`
(133 node) đã được gỡ; production source `b4c00740…` không đổi. Không hardware/grams.

## Tài liệu

| File | Nội dung |
|---|---|
| `CHECKLIST_10_DELIVERABLES.md` | 10 hạng mục bắt buộc, đường dẫn và trạng thái thật |
| `KIEN_TRUC_4_TANG.md` | Sơ đồ 4 tầng, uplink/downlink, ranh giới tin cậy |
| `MQTT_TOPIC_MAP.md` | Topic, payload, QoS/retain, ACL, lifecycle |
| `WIRING.md` | Chân Wokwi, đấu dây thật, nguồn, giới hạn chưa kiểm |
| `DEMO_3_RUNS.md` | Kịch bản 3 lượt nội bộ + abnormal/alert |
| `REPORT_SLIDE_POSTER_OUTLINE.md` | Dàn báo cáo, slide, poster |
| `QA_THANH_VIEN.md` | Câu hỏi theo từng thành viên và đáp án ngắn |
| `PRODUCTION_LIVE_ROW.md` | Cữ production thật 12:21 + shim/restore |
| `STEP3_PLAN.md` | Plan Port B / P3 / hardware, chưa thực thi |
| `BAO_CAO_DRAFT.md` | Bản nháp báo cáo 10 tuần, số liệu thật/giới hạn |
| `SLIDE_DRAFT.md` | 11 slide + speaker notes + poster outline |
| `AC_RUBRIC_MAP.md` | AC-01…AC-10 ↔ rubric 100 điểm |

## Nhãn trạng thái

- **ĐÃ CHẠY**: có log/JSON/ảnh trong workspace.
- **THIẾT KẾ**: source/config đã đọc hoặc build, chưa chạy đúng môi trường.
- **CHƯA CHẠY**: chưa có bằng chứng; không được nói là đã đạt.

Không dùng chữ `MANUAL_PASS`, không claim phần cứng/gram thật/Telegram thật khi chưa có bằng chứng.
