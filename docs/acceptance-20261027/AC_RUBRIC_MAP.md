# AC-01…AC-10 ↔ rubric

| ID | Yêu cầu | Trạng thái | Bằng chứng / thiếu |
|---|---|---|---|
| AC-01 | Simulation input→actuator, có lỗi | **PASS testbed** | Wokwi V2, T2-01…07, testbed E2E; chưa hardware |
| AC-02 | Firmware nhiều input/threshold/state/lặp | **PASS testbed + host** | `test-firmware` T01–T14; Wokwi |
| AC-03 | MQTT telemetry/event, cmd, reconnect/ACK/dedup | **PASS testbed + production** | production Wokwi `mvq8kebbsuvpi6` ACK; testbed TLS/observer; reconnect/dedup testbed |
| AC-04 | Middleware schedule/rule/threshold/command | **PASS testbed + production** | Node-RED 132 node, schedule; production row `mvq8kebbsuvpi6`; shim removed |
| AC-05 | Dashboard trạng thái + điều khiển/cảnh báo | **PASS production** | Port A live screenshot; Hôm nay 1 cữ — |
| AC-06 | Đủ 4 tầng + uplink/downlink cùng demo | **PASS simulated production** | production Wokwi row; no hardware |
| AC-07 | ≥2 automation + abnormal/alert | **PARTIAL** | schedule + guard + rejected/expired guard row; low-food/sensor-fault E2E chưa đủ |
| AC-08 | E2E ổn định, ≥3 lượt nội bộ | **3 evidence cycles** | 2 testbed PASS + 1 production live (Wokwi shim); video vẫn thiếu |
| AC-09 | Đủ 10 deliverables | **PARTIAL** | báo cáo/slide draft sẵn sàng (`BAO_CAO_DRAFT.md`, `SLIDE_DRAFT.md`); video còn |
| AC-10 | Mỗi thành viên giải thích/xử lý lỗi | **PARTIAL** | Q&A outline; cần tập demo |

## Rubric

| Phần | Điểm | Trạng thái |
|---|---:|---|
| Simulation/Embedded | 20 | testbed PASS; hardware không bắt buộc |
| Kiến trúc 4 tầng | 25 | sơ đồ + testbed + production live row (simulated device) |
| Automation | 20 | schedule/guard/ACK/history; production click done; shim removed |
| Application | 15 | Port A production live: 1 cữ —; không còn empty state |
| Demo | 10 | 3 evidence cycles (2 testbed + 1 production); video vẫn thiếu |
| Báo cáo/deliverables | 10 | báo cáo/slide draft sẵn sàng; video/bản cuối còn |

## Không claim

Không `MANUAL_PASS`, không hardware, không gram thật, không Telegram thật. Production row có thật
nhưng từ Wokwi simulated device và shim clock-align tạm thời; không phải hardware/grams.
