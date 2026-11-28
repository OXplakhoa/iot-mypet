# REVIEW_S3A — Independent review of the S3A actual-module probe (module-handler scope only)

**Ngày review:** 26/10/2026 · session Review độc lập. Viết duy nhất file này + evidence JSON.
**Trạng thái:** `REVIEW DELIVERED — MODULE-HANDLER SCOPE ONLY; KHÔNG NODE-RED RUNTIME, KHÔNG FIRMWARE/MQTT/WOKWI, KHÔNG PHYSICAL GRAMS, KHÔNG MANUAL_PASS.`
Không sửa candidate/shared/product, không patch package, không rerun S2 in place, không server/
Docker/runtime-import/MQTT/tunnel/LAN/Telegram, không dừng process, không mua/commit/push, không
đọc secret/token/private-key/môi trường process. Model giữ nguyên; không liên hệ session khác.

## 0. Readiness và fixed target

- Baseline pins khớp toàn bộ: REVIEW_S2 `f58c1ea5…`, IMPLEMENT_S2 `0bc2d34a…`, S2_MANIFEST
  `e2783af0…`, S2_READY `8ca358a0…`, flow `e99dea69…`, main.cpp `36c00fff…`; manifests
  S0/S0.1/S2 = 9/9, 9/9, 7/7; W2/V2 nguyên; không Git. Đây là resume của WAITING 25/10
  (`ba678a77…`, giữ nguyên như lịch sử).
- Pane `iot:1.1` (cùng workspace, DeepSeek v4.1): handoff S3A mới + idle, hết Working/thinking
  (bounded capture có lọc, không gửi input, không lưu nguyên văn).
- OBS1 02:19:00Z = OBS2 02:19:19Z (cách 19 s): 10/10 candidate hash + report/marker khớp pins.
  Recheck sau review: manifest S3A **11/11 OK**, report/marker khớp pins, baseline nguyên.

| File | SHA-256 fixed (before = after) |
|---|---|
| `probe/run.mjs` | `02cf40da…633675d` |
| `probe/red-shim.mjs` | `ccf2c150…fd785fb` |
| `README.md` | `8fd61dd4…5ded2460c9` |
| `package.json` / `package-lock.json` | `8a1acd8e…a6092` / `df623ecd…97d31` |
| `provenance.json` / `install.log` | `ad7356fa…8226f4` / `29c9bc1d…8226f4` |
| `evidence/final-run.json` (+ stdout/stderr) | `f03063e6…9973c59` (+ `d88f3f03…`, `e3b0c442…` rỗng) |
| `IMPLEMENT_S3A.md` / manifest / READY | `bb0832a7…415d652f` / `cb9c080b…9629b1a3` / `e1449b4d…83fbbd5a2` |
| Module `sqlite.js` (installed bytes, tự đo) | `5c2aba0e…fd4b45` = pin |
| Native binding (installed bytes, tự đo) | `ba14c3b1…d2ee91f2` = pin |

Marker timestamps đúng ngữ nghĩa (bài học S2-F1 đã sửa): evidence run 02:11:44.339Z →
02:11:47.070Z; marker `run_finished_at` = 02:11:47.070Z khớp evidence; `candidate_published_at` =
02:13:31Z riêng biệt.

## 1. Chạy độc lập và dọn dẹp (chi tiết ở evidence JSON)

- Đọc toàn bộ `red-shim.mjs`, `probe/run.mjs` (857 dòng), README, provenance, lock entries,
  evidence, report; `grep`вил source đã cài (`sqlite.js`: close `done()` dòng 31, batch
  `db.exec(msg.topic)` dòng 78, prepared `db.all(node.sql, bind|msg.params)` dòng 95/114, lỗi →
  `node.error` không send).
- Chạy độc lập trên bản copy + `--out` file temp riêng (không viết vào candidate): **exit 0,
  8/8 nhóm, 98/98 assertions**, Node v26.7.0 / sqlite3 6.0.1 / SQLite nhúng 3.52.0 / darwin arm64,
  02:20:06.697Z → 02:20:09.446Z (~2.7 s, dưới deadline 150 s), `temp_dirs_left: 0`.
- Probe SQLite có mục tiêu (temp riêng): `SUM` toàn NULL → NULL; `UNIQUE` với NULL cho trùng;
  lỗi ghi read-only code `ERR_SQLITE_ERROR` khớp pattern retry — các semantics T-quan trọng đến
  từ engine thật, không phải JS.
- Candidate sau mọi lượt chạy: manifest **11/11 OK**; không DB sót (`mypet-s3a-*` vắng, slice không
  có `*.sqlite*`). Tồn đọng duy nhất: bản copy scratch `/tmp/s3a-review-U33df9` (~15 MB, không DB/
  secret) chưa xóa hết do lệnh `rm -rf` bị guard chặn — xóa bằng `rm -rf /tmp/s3a-review-U33df9`.

## 2. P1–P8: bằng chứng handler thật (không tin summary)

- **Module thật, không thay thế:** `require('node-red-node-sqlite/sqlite.js')(RED)` bản 2.0.1 đúng
  release (hash byte đã cài = Control release-linked source, không phải master trôi); constructor
  `SqliteNodeDB`/`SqliteNodeIn` đã đăng ký được khởi tạo; mọi thao tác qua `db.all`/`db.exec` của
  driver `sqlite3` 6.0.1 + native binding đã load; file DB thật; lockfile ghim 2.0.1/6.0.1 +
  integrity. Không sửa dependency, không monkeypatch DB (chỉ `forcedClose` trong `closeDb` là
  instrumentation có khai báo — và evidence cho thấy **không cần dùng tới**).
- **Shim trung thực:** registration/lifecycle/send/error/status/close-hook tối thiểu, tự khai báo
  không phải server/Catch/clone/runtime. Mọi `run` gọi đúng input listener thật với
  `(msg, send, done)`, chờ send/error + settle 10 ms, timeout 5 s từng operation, watchdog 110 s.
- **P1 (17/17):** version qua handler = 3.52.0; open qua event `open`/`error` (không suy từ status);
  close: `done()` ở 0 ms (defect xác nhận cả runtime lẫn source dòng 31, không patch), `db.open`
  về false trong cửa sổ quan sát; không reconnect tick. Kết luận defect đúng, không giấu.
- **P2 (21/21):** `$`-binding, NULL↔null/`typeof`/IS NULL, 0 thực, quote là data, match/non-match
  chứng minh bằng SELECT độc lập (không suy từ `[]`), RETURNING trả 1 dòng trên SQLite này
  (ghi nhận quan sát, không khuyến nghị portable), missing `$grams` → bound NULL + insert (limitation
  trung thực), extra key → `SQLITE_RANGE`, bad SQL không send + giữ `requestId`.
- **P3 (10/10):** prepared multi-statement chỉ chạy câu đầu; multi-SELECT chỉ tập đầu; batch bỏ
  `msg.params` (`$v`→NULL); batch lỗi giữa chừng giữ A/bỏ B; batch SELECT và prepared UPDATE đều
  gửi `[]`. Không nối chuỗi workaround nào.
- **P4 (9/9):** `BEGIN IMMEDIATE` + lỗi: A hiện cùng connection, vắng ở connection độc lập, B bỏ,
  COMMIT/ROLLBACK sau lỗi bị skip; ROLLBACK tường minh xóa A. Không auto-rollback — đúng quy tắc
  SQLite, không suy diễn.
- **P5 (6/6):** BEGIN → prepared writes hai bảng → COMMIT bền vững sau reopen; failure + ROLLBACK
  không còn dòng nào; queue ghi rõ là orchestration của harness, không phải tính năng module.
- **P6 (8/8):** B trong transaction mở của A cùng rollback/commit với A; connection ngoài chỉ thấy
  committed; nested BEGIN lỗi `cannot start a transaction within a transaction`; queue serialize
  whole-transaction (khai báo là orchestration).
- **P7 (13/13):** `SQLITE_READONLY` (errno 8) / `SQLITE_CONSTRAINT` (errno 19), không send, giữ
  identity, RWC reopen phục hồi; missing-params NULL + insert; malformed params lỗi nhưng error-call
  không có `msg` (mất identity — ghi rõ). Codes `SQLITE_*`, không tái dùng `ERR_SQLITE_ERROR`.
- **P8 (14/14):** accepted→completed 24.7 g, timeout NULL/unknown, late cùng dòng, duplicate giữ
  grams, M3 NULL + raw, SUM-NULL, biên ngày VN — qua handler prepared; khai báo là bridge đại diện,
  không phải migrate 182 assertions.
- Không skip trá PASS: limitation nào cũng đi kèm assert hành vi quan sát được; exit ≠ 0 khi fail;
  defect harness tự tìm ở S2 không lặp lại ở đây; không ép khái niệm "hỗ trợ" cho tính năng thiếu.

## 3. Findings (không có P1/P2 chặn; 4 P3 rào chắn tích hợp)

**S3A-F1 (P3) — Missing-binding-thành-NULL là hazard sắc nhất cho integration.**
- `probe/run.mjs` P2/P7 + evidence: `$key` gõ sai/thiếu insert NULL grams mà vẫn success-send.
- Hậu quả production: gram 0/NULL sai lặng lẽ đi vào history với nhãn completed.
- Sửa ở tầng tích hợp (không phải module): allowlist `msg.params` theo từng câu lệnh + assert
  read-back sau UPDATE (vốn đã bắt buộc vì payload `[]`). Chưa tồn tại code nào làm việc này.

**S3A-F2 (P3) — Close phải chờ `db.open=false`, không chờ callback.**
- Module `sqlite.js:31` + runtime P1: `done()` trước async close. Harness đã làm đúng (poll 120+300 ms,
  không force). Integration (kể cả redeploy/restart Node-RED) phải await-close tường minh, nếu không
  có thể mất writes cuối hoặc rò handle.

**S3A-F3 (P3) — P6 là sequential-barrier, không phải overlapping-dispatch.**
- Hai message chạy nối tiếp qua `await` trên một connection: chứng minh *phạm vi chia sẻ*
  transaction, không chứng minh hành vi khi hai dispatch chồng lấp thật sự, cũng không chứng minh
  queue an toàn dưới contention. Queue single-owner vẫn là đề xuất **chưa test dưới tải**.
- Sửa: slice tích hợp sau cần thêm overlapping-dispatch có barrier xác định + assert serialize;
  đến lúc đó queue mới được coi là verified.

**S3A-F4 (P3/info) — RETURNING quan sát được, không nên thành pattern.**
- P2 trên SQLite 3.52.0/driver 6.0.1 trả 1 dòng; tính portable qua version khác chưa kiểm. Giữ
  nguyên tắc plan: conditional UPDATE + read-back bằng SELECT.

**Quy trình (info):** file scratch `/tmp/s3a-review-U33df9` của Review còn sót (mục 1); DB artifacts
sạch toàn bộ. Không cần vòng sửa candidate.

## 4. Verdicts riêng biệt

1. **Module-handler compatibility: PASS (phạm vi shim).** Release 2.0.1 + sqlite3 6.0.1 + native
   thật, handler paths thật, 8/8 nhóm 98/98 assertions tự tái hiện, 18 limitations khai báo trung thực.
2. **Proposed writer orchestration: HỢP LỆ TRÊN GIẤY, CHƯA VERIFIED.** Explicit BEGIN→prepared→
   COMMIT/ROLLBACK + single-owner queue + read-back + params-allowlist + await-close là hướng đúng
   từ bằng chứng, nhưng queue/allowlist chưa tồn tại dưới dạng code được test.
3. **True Node-RED runtime/production integration: NOT TESTED** — routing server, Catch, clone/
   context, userDir/container, serialize runtime đều ngoài phạm vi shim.
4. **Firmware/MQTT/Wokwi/physical grams/UI/manual: NOT TESTED.** Không `MANUAL_PASS`. M1/M2/M3,
   thresholds vật lý, purchasing, framework/UI vẫn của người dùng.

## 5. Bước kế tiếp nhỏ nhất (đề xuất, không thực hiện)

Slice tích hợp giới hạn trong Node-RED dùng thử (không phải user runtime): single-writer queue +
params-allowlist + explicit transaction + read-back + await-close + overlapping-dispatch test, trên
DB tạm, với cùng release đã ghim. Điều kiện trước: Control/người dùng chốt module này có được pin
trong runtime thật hay không. Không chọn UI/M1-M3/parts/architecture thay người dùng.

## 6. Handoff tiếng Việt cho Control

> Control thân mến — Review S3A xong, kết luận độc lập, chỉ phạm vi module-handler.
> Gate sạch: pins/manifest 11/11/baseline/W2/V2 khớp; OBS cách 19 s ổn định; marker phân biệt
> run_finished/published đúng bài học S2-F1.
> Tự chạy lại toàn bộ trên bản sao: exit 0, 8/8 nhóm, 98/98 assertions, dọn sạch, candidate nguyên;
> byte module/native/lockfile tự đo khớp pins; source đã cài xác nhận close-`done()` sớm, batch
> không params, prepared một câu.
> Không có P1/P2; 4 P3 đều là rào chắn tích hợp (allowlist params, await-close, overlapping-dispatch
> chưa test, RETURNING không thành pattern) + 1 việc dọn file scratch của Review (`rm -rf
> /tmp/s3a-review-U33df9`).
> Verdict: module-handler PASS; orchestration hợp lệ trên giấy; Node-RED runtime/firmware/MQTT/
> grams/UI đều NOT TESTED, không MANUAL_PASS. Đề nghị tiếp theo là slice tích hợp giới hạn sau khi
> chốt pin module ở runtime thật. Dừng tại đây.
