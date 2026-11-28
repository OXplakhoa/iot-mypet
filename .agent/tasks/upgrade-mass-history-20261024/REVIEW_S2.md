# REVIEW_S2 — Independent review of the S2 isolated SQLite candidate (paper + reproduced run)

**Ngày review:** 25/10/2026 (Asia/Ho_Chi_Minh)
**Vai trò:** session Review độc lập. Viết duy nhất file này.
**Trạng thái:** `REVIEW DELIVERED — ISOLATED TESTS REPRODUCED; KHÔNG NODE-RED PASS, KHÔNG FIRMWARE/E2E/HARDWARE, KHÔNG MANUAL_PASS.`
Không sửa candidate/shared/product, không cài package, không Docker/Node-RED/MQTT/service,
không provision/import/tunnel/LAN/Telegram, không dừng process, không mua/commit/push, không đọc
secret/token/private-key/môi trường process. Model/provider giữ nguyên; không liên hệ session khác.

## 0. Readiness gate (không trích nguyên văn terminal)

- Nhận assignment ~12:13:52+07. Baseline pins (REVIEW_S0_1, S0_1_MANIFEST, IMPLEMENT_S0_1, plan S0.1,
  flow, main.cpp) khớp toàn bộ; manifest S0 và S0.1 đều 9/9; không Git.
- Implement (`iot:1.1`, cùng workspace, DeepSeek v4.1) Working → màn hình hiện handoff S0.1 rồi nội
  dung S2 mới (10/10, 182/182, manifest 7/7) + trạng thái xong, hết Working/thinking. Chỉ capture
  có lọc từ khóa trạng thái; không gửi phím, không lưu nguyên văn pane.
- **Minh bạch quan sát:** OBS1 12:32:05 bắt đúng lúc candidate còn sửa (run.mjs/results/report/
  manifest đổi ở OBS2 12:35:26). Gate lập lại: OBS3 12:35:29 = OBS4 12:36:42 (cách 73 s, > 10 s),
  cả 10 hash giống hệt. Marker `candidate_complete=true`, 10 nhóm / 182 assertions, scoping trung
  thực (`node_red_integration/firmware/mqtt_wokwi/physical_grams: not_tested`).
- Manifest S0.1 9/9 entries khớp byte; slice đúng 6 file + report, không traversal/DB/cache/private.

## 1. Fixed target hashes (before/after giống hệt)

| File | SHA-256 (OBS3 = OBS4 = after-review) |
|---|---|
| `work/history-s2-20261025/README.md` | `6afa1bb2…28c5b99` |
| `work/history-s2-20261025/schema.sql` | `e87e0338…4481848102` |
| `work/history-s2-20261025/queries.sql` | `d8e86c3c…19eea04c5f` |
| `work/history-s2-20261025/adapter.mjs` | `6513b7c9…bdded7895` |
| `work/history-s2-20261025/tests/run.mjs` | `17cf765f…f0ac9fc54f04` |
| `work/history-s2-20261025/results.json` | `1f437463…634a76f0` |
| `IMPLEMENT_S2.md` | `0bc2d34a…4cd61e733c1` |
| `S2_MANIFEST.sha256` | `e2783af0…3c9095fe5` |
| `S2_READY.json` | `8ca358a0…74343680a8d` |

`shasum -c S2_MANIFEST` **7/7 OK** trước và sau review. Baseline sau review: 6 pins khớp, S0/S0.1
9/9, W2 (`4042376d…`) / V2 (`36c00fff…`) nguyên.

## 2. Lệnh và runtime độc lập đã chạy

- Kiểm tra: `shasum`, `shasum -c` (3 manifest), `csv`/đọc file, `grep`, `diff` S0→S0.1 đã làm ở vòng
  trước; vòng này đọc toàn bộ `adapter.mjs` (19 KB), `tests/run.mjs` (34 KB), schema/queries/
  report/README/results.
- **Chạy độc lập 1 lần:** copy slice sang thư mục temp riêng của Review (`/tmp/s2-review-*`),
  `node tests/run.mjs`, deadline 150 s (suite có watchdog 110 s nội bộ). Không viết gì vào candidate.
- Kết quả Review-run: `10/10 groups, 182/182 assertions`, exit 0, Node v26.7.0, SQLite 3.53.4,
  `temp_dirs_left: 0`, scope `not_tested` cả 4 mục — khớp báo cáo Implement từng con số.
- **Probe SQLite có mục tiêu** (thư mục temp riêng, đã dọn): `SUM` trên toàn NULL → `NULL`;
  `UNIQUE` với NULL cho trùng lặp (đúng semantics T9 vẫn trung thực ghi "may repeat");
  ghi trên DB read-only lỗi code `ERR_SQLITE_ERROR` khớp pattern retry của adapter (T6 retry thật).
- Dọn: toàn bộ file copy + probe + DB/WAL/SHM của Review đã xóa (xác minh không còn
  `/tmp/mypet-s2-*`, `/tmp/s2-review-*`); candidate sau đó vẫn manifest 7/7.

## 3. T1–T10 + nested counts (báo cáo 182 = Review-run 182)

| Group | Assert | Xác minh độc lập chính |
|---|---|---|
| T1 durable 23/23 | 23 | close/reopen cùng file; 1 command + 1 cycle; `accepted_time_source='receipt'`; accepted/terminal/event time; 24.7 g; range 1/1/0 |
| T2 lifecycle/duplicates 27/27 | 27 | completed + 3 lặp = 1 dòng, gram giữ; duplicate accepted giữ giờ; rejected-sau-completed bỏ; duplicate-rejected giữ accepted rồi completed; resolved→late completed/rejected; pending→terminal có `fallback_terminal` |
| T3 timeout/late 23/23 | 23 | timeout `event_at_utc IS NULL` + `unknown_outcome` + `server_sweep`, không gram; late cùng dòng `completed_after_timeout` + late provenance; pending-chưa-accepted chỉ ở commands; resolve không mốc/gram; 1 lệnh, không resend |
| T4 mass/NULL 25/25 | 25 | interference/M3/floor-1.2/legacy/not_reported/Infinity/mystery-access/>200 đều NULL đúng status; raw giữ; `SUM` toàn NULL = NULL (xác nhận là semantics SQLite thật); completed 7/measured 0/missing 7/unverified 2; NaN/string/undefined-access qua `computeMass` |
| T5 VN half-open 23/23 | 23 | 16:59:59.999Z vs 17:00:00.000Z tách ngày; end 17:00Z exclusive; hour 00 đúng nhãn; timeout + late ngoài hour; late trong day + `approx_time=1`; N3 tạo-ngày-1/timeout-ngày-2 đếm ngày 2; resolve vẫn UNKNOWN |
| T6 failure/rollback 22/22 | 22 | read-only fail thật, ACK observe 1 lần, đúng 3 attempts `[1,2,3]`; command/cycle giữ accepted, không gram, 1 lệnh; fault giữa command/cycle rollback cả hai hướng (pending giữ / missing vắng); TypeError không retry; terminal fault giữ accepted |
| T7 retained 9/9 | 9 | `fresh=false/lastKnown/deviceEvidence=false`; 0 dòng DB; live vẫn không ghi |
| T8 idempotent 5/5 | 5 | init 2 lần = 1 version row = 1, dữ liệu giữ; reopen + re-init giữ |
| T9 dedup 9/9 | 9 | trùng boot+seq bỏ; khác boot giữ; thiếu bootId display-only, lặp được, không cycle/command/stats; stats completed NULL (trung thực empty-set) |
| T10 bowl 16/16 | 16 | 50 g present / 0 g absent với predicate mới; legacy demo sai ở 0/50; display 0 vs null; no_bowl NULL + nhãn riêng; measured 0/missing 1 |

Đường bình thường `accepted→completed` được chứng minh tường minh (T1/T2) — lo ngại S0 về điều kiện
UPSERT chặn đường bình thường đã được phủ định bằng test, không chỉ bằng đọc code.

## 4. Review source độc lập (không tin summary)

- **SQLite thật:** `node:sqlite` `DatabaseSync` file-backed, WAL + `busy_timeout`, prepared
  `?` binding mọi câu (ghi + query), close/reopen thật (T1/T8), không Map giả, không interpreter giả.
- **Không bypass adapter/query:** mọi assert đi qua `HistoryStore` methods hoặc đọc lại DB;
  T8 đọc `sqlite_version` trực tiếp là kiểm schema hợp lệ, không phải bypass. Hour/day/UNKNOWN/
  range đều chạy SQL trong `queries.sql` qua adapter.
- **Không hardcode/self-fulfilling:** expected là literal độc lập (24.7, status, counts) đối chiếu
  giá trị DB đọc lại; không có `expected = actual`; không skip có điều kiện; exit ≠ 0 khi fail;
  group in counts thật.
- **Conflict đúng:** `TERMINAL_CONFLICT` gồm 4 terminal nhưng **loại** `resolved_unknown` → late ACK
  sau resolve áp dụng được, khớp `fn-ack` (đây chính là defect Implement tự tìm ở lần chạy đầu,
  đã sửa + thêm assert, không ép pass — đáng tin).
- **Policy đúng plan:** `computeMass` thứ tự interference → access → floor → over-range khớp §4.3;
  nonfinite/string/unknown-mode → invalid/unverified, không bao giờ thành gram; firmware chỉ
  `netDeltaG` + quality (README + code).
- **Predicate chén nhẹ là quy tắc phần mềm:** `max(empty−100, empty/2)` + legacy demo sai + tuyên bố
  "physical thresholds remain unvalidated" ở README/report — đúng giới hạn, không phải detector vật lý.
- **Retry giới hạn:** chỉ lỗi DB (`ERR_SQLITE*`/readonly/lock), tối đa 3, sleep injectable; TypeError
  không retry; không resend lệnh; rollback hai bảng nguyên tử đã chứng minh cả hai hướng.
- **Deltas D1–D7:** đều truy được ý định plan (D1 UNKNOWN filter; D2 range total; D3 S01-N1; D4 tên
  status >200 g; D5 khớp fn-ack; D6 DB-only retry; D7 per-id sweep). Schema không đổi cột/ràng buộc
  so với plan (CHECK literals khớp flow). Không phát hiện mâu thuẫn yêu cầu thật nào; không yêu cầu
  giữ bug đã biết.
- **Retained telemetry:** pure metadata, 0 dòng DB — đúng "display-only trong harness".

## 5. Findings (không có P1/P2; 3 P3)

**S2-F1 (P3/info) — Marker `completed_at_utc` lệch 37 s với `results.json`.**
- `S2_READY.json`: `completed_at_utc` 05:31:16Z vs `results.json` `completed_at` 05:31:53Z.
  Hashes marker khớp file cuối nên không ảnh hưởng verdict; đề nghị lần sau sinh marker từ run
  (hoặc ghi rõ hai mốc). Không cần sửa vòng này.

**S2-F2 (P3/hygiene) — Hai assert/check-name yếu.**
- `tests/run.mjs`: T10 `assert.notEqual(foodMassG, 0)` đúng tầm thường bên cạnh check null tường
  minh; T3 có hai check cùng tên (`pending resolve no grams`). Không sai kết quả; sửa khi chạm file.

**S2-F3 (P3/process) — `results.json` trong manifest bị vô hiệu bởi mọi rerun.**
- File generated (chứa `completed_at`) nên rerun dù không đổi code cũng đổi hash manifest. Cách làm
  đúng (chạy trên bản copy như Review đã làm) nên thành quy ước; hoặc tách results khỏi manifest.
  Không chặn verdict này.

## 6. Verdicts riêng biệt

1. **Isolated tests: PASS** — 10/10 nhóm, 182/182 assertions, exit 0, tự tái hiện độc lập toàn phần.
2. **Independent source review: PASS** — adapter/schema/queries/tests đúng, SQLite thật, binding
   thật, không bypass/hardcode/skip, deltas có lý do, giới hạn khai báo trung thực.
3. **Future Node-RED integration: NOT TESTED** — cần kiểm module `node-red-node-sqlite` 2.0.1
   (multi-statement transaction, conditional-UPDATE binding, failure semantics) trước mọi slice tích hợp.
4. **Firmware/Wokwi/MQTT: NOT TESTED** — giữ `FEEDING`, delay `completed`, `netDeltaG`/bowl fields
   chưa tồn tại ngoài harness.
5. **Physical grams: NOT TESTED** — floor 2.0 g, bound 300 g, predicate chén, M-choice, M10/M11 đều mở.
6. **UI/manual acceptance: NOT TESTED** — không `MANUAL_PASS`, không chọn UI/framework/M1-M2-M3/parts.

## 7. Bước kế tiếp nhỏ nhất (đề xuất, không thực hiện)

Điều kiện tiên quyết tích hợp: Control trả lời nghiên cứu module SQLite (transaction nhiều câu một
node + binding + failure) + quyết định người dùng (M-choice, late-hour policy, UI) + M6/M10/M11.
Không mở slice code mới trong lượt này.

## 8. Handoff tiếng Việt cho Control

> Control thân mến — Review S2 xong, kết luận độc lập.
> Gate đạt sau một lần candidate sửa giữa chừng (minh bạch ở mục 0); target chốt OBS3=OBS4, manifest
> 7/7, baseline/pins/W2/V2 nguyên.
> Tự chạy lại toàn bộ trên bản copy: exit 0, 10/10 nhóm, 182/182 assertions, dọn sạch, candidate
> nguyên vẹn; probe xác nhận SUM-NULL, NULL-UNIQUE và readonly-error là semantics SQLite thật.
> Source đúng: SQLite file-backed, binding, transaction hai bảng, retry DB-only ≤3, deltas D1–D7 có
> lý do, không hardcode/bypass/skip; defect resolved-late Implement tự tìm đã sửa đúng.
> Còn 3 P3 nhỏ (lệch mốc marker 37 s, 2 assert yếu, results-trong-manifest), không cần vòng sửa.
> Verdict: isolated tests + source review PASS; Node-RED/firmware/MQTT/grams/UI đều NOT TESTED, không
> MANUAL_PASS. Đề nghị tiếp theo là nghiên cứu module SQLite + quyết định M/UI của người dùng trước
> mọi slice tích hợp. Dừng tại đây.
