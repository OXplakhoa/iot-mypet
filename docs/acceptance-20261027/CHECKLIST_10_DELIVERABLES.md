# Checklist 10 deliverables

| # | Deliverable | Trạng thái | Đường dẫn / bằng chứng | Việc còn thiếu |
|---:|---|---|---|---|
| 1 | Source code | **ĐÃ CHẠY một phần** | `firmware/pet_feeder_esp32/`, `nodered/` (export cũ), runtime flow production `3012a90f…` | Đồng bộ export source với flow runtime 3012a90f; không sửa flow trong bước demo |
| 2 | Kiến trúc 4 tầng | **THIẾT KẾ + ĐÃ CHẠY từng phần** | `docs/THIET_KE_3_PHAN.md`, `KIEN_TRUC_4_TANG.md`; testbed Wokwi E2E 30/30 | Vẽ lại sơ đồ bằng ảnh vector cho báo cáo |
| 3 | Wiring / sơ đồ đấu dây | **THIẾT KẾ** | `WIRING.md`, `firmware/pet_feeder_esp32/diagram.json` | Ảnh mạch thật/đo nguồn nếu làm hardware |
| 4 | Node-RED flow | **ĐÃ CHẠY** (production) | runtime `/data/flows.json` `3012a90f…`, 132 node; shim `b36d0c10…` đã gỡ; backup `~/IoT_MyPet_backups/portA-20261027-114840` | Export source khớp runtime; ảnh flow tab |
| 5 | MQTT topic/payload map | **ĐÃ CHẠY production + testbed** | `MQTT_TOPIC_MAP.md`; production `mvq8kebbsuvpi6` accepted→completed; testbed `wokwi-cycle-20261027-1005-align-final.json` | Không còn blocker row; shim Wokwi phải ghi rõ |
| 6 | Application/dashboard | **ĐÃ CHẠY** | `evidence/portA-production-live-20261027.jpg`; Hôm nay 1 cữ —; `/ui` 200 | Video thao tác production |
| 7 | Simulation / Wokwi | **ĐÃ CHẠY production + testbed** | production row `evidence/PRODUCTION_DEMO_ROW_20261027.json`; testbed 2 lần PASS 30/30 | Không rerun live; hardware/grams vẫn ngoài scope |
| 8 | Video demo | **CHƯA QUAY** | Kịch bản `DEMO_3_RUNS.md` | Quay 3–5 phút: uplink, click, ACK, history, abnormal |
| 9 | Báo cáo | **DRAFT SẴN SÀNG** | `BAO_CAO_DRAFT.md` (10 tuần, số liệu thật/giới hạn); outline `REPORT_SLIDE_POSTER_OUTLINE.md` | Rà soát/chốt bản cuối; không dùng số gram giả |
| 10 | Slide/poster | **DRAFT SẴN SÀNG** | `SLIDE_DRAFT.md` (11 slide + speaker notes + poster outline) | Chốt thiết kế/ảnh; poster A1/A0 |

## Ghi chú bắt buộc

- Production DB hiện **2 commands / 2 cycles**: `mvq8kebbsuvpi6` completed (gram NULL/not_reported),
  `mvq8hfzp9nc8rt` rejected/expired (guard evidence). Ảnh production live:
  `evidence/portA-production-live-20261027.jpg` (SHA-256 `cd7cf107…`).
- Cữ production dùng **Wokwi simulated device**, không hardware; temporary production-flow
  clock-align shim `b36d0c10…` (133 node) đã gỡ, final flow `3012a90f…` 132 node.
- Port A production đã promote; đây là UI aggregate, không phải ledger từng cữ (Port B).
- Telegram chỉ là tùy chọn, chưa có bằng chứng gửi thật trong packet này.
