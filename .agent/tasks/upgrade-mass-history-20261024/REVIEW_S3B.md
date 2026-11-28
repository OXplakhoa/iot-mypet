# REVIEW_S3B — Independent review of the S3B isolated Node-RED integration (test-flow scope only)

**Ngày review:** 26/10/2026 · session Review độc lập. Viết duy nhất file này + evidence JSON.
**Trạng thái:** `REVIEW DELIVERED — ISOLATED TEST-FLOW SCOPE ONLY; KHÔNG USER-RUNTIME, KHÔNG FIRMWARE/MQTT/WOKWI, KHÔNG PHYSICAL GRAMS, KHÔNG MANUAL_PASS.`
Không sửa candidate/shared/product, không patch package, không rerun S2 in place, không runtime
import/server, Docker, MQTT/tunnel/LAN/Telegram, không dừng process, không mua/commit/push, không
đọc secret/token/private-key/môi trường process. Model giữ nguyên; không liên hệ session khác.

## 0. Readiness và fixed target

- Baseline pins khớp toàn bộ: REVIEW_S3A `9de94726…`, evidence `bdf46519…`, IMPLEMENT_S3A
  `bb0832a7…`, S3A_MANIFEST `cb9c080b…`, S3A_READY `e1449b4d…`, flow `e99dea69…`, main.cpp
  `36c00fff…`; manifests S0/S0.1/S2/S3A = 9/9, 9/9, 7/7, 11/11; W2/V2 nguyên; không Git. WAITING cũ
  (`720fb3c3…`) giữ nguyên như lịch sử, không phải verdict.
- Pane `iot:1.1` (cùng workspace, DeepSeek): handoff S3B mới + STOP + idle, hết Working/thinking
  (bounded capture có lọc, không gửi input, không lưu nguyên văn).
- OBS1 = manifest 16/16; OBS2 cách 19 s + recheck sau review: manifest S3B **16/16 OK**,
  report/marker khớp pins. Marker phân biệt `run_finished_at` 03:09:54Z / `candidate_published_at`
  03:10:19Z (đúng bài học timestamp).

| File | SHA-256 fixed (before = after) |
|---|---|
| `nodes/history-writer.cjs` | `df887d4a…89064acf` |
| `nodes/sql-router.cjs` / `test-sink.cjs` | `ee7f18cc…43220b7` / `5257701b…f9663f6a7` |
| `flow/test-flow.json` / `build-flow.mjs` / `schema.sql` | `46e7f354…9a8c43` / `ede105d6…41984b` / `697022aa…5e16ae` |
| `runner/run.mjs` | `96d10054…4f5e16ae` |
| `README.md` / package / lock / provenance / install.log | `e754122d…` / `62b61f86…` / `58c63770…` / `679e5f46…` / `edfbe640…` |
| `evidence/final-run.json` (+ stdout, stderr rỗng) | `5cd8f718…f3860` |
| `IMPLEMENT_S3B.md` / manifest / READY | `a06f08f1…07653f7` / `7381e6f2…4ae01c3e` / `16a67ecd…6dbe2e0f` |

## 1. Chạy độc lập và dọn dẹp (chi tiết ở evidence JSON)

- Đọc toàn bộ writer (30 KB), router, sink, build-flow, test-flow (29 nodes), runner (23 KB),
  README, provenance, lock entries, evidence, report; `grep` source sqlite đã cài (close `done()`
  sớm dòng 31, batch không params dòng 78, prepared `db.all` dòng 95/114).
- Chạy độc lập bằng documented nonmutating path (`node runner/run.mjs --out` file temp riêng,
  **0 write vào candidate**): **exit 0, 10/10 nhóm, 174/174 assertions**
  (20/19/20/21/16/19/12/17/22/8), 02:20:06 → 02:20:09Z (~2.7 s, dưới cap 210 s), Node v26.7.0 /
  Node-RED 5.0.8 / helper 0.3.6 / module 2.0.1 / sqlite3 6.0.1 / SQLite 3.52.0, 10 ports loopback
  đóng hết, `temp_dirs_left: 0`, candidate sau chạy vẫn manifest 16/16.
- Out file của Review đã xóa bằng `rm` thường; không DB sót (`mypet-s3b-*` vắng). Tồn đọng duy nhất:
  bản copy scratch vòng S3A (`/tmp/s3a-review-U33df9`, guard-blocked, đã công bố ở REVIEW_S3A) —
  vòng này không tạo residual tương tự; không bypass guard.

## 2. I1–I10: runtime thật, không tin summary

- **Runtime thật, không shim:** helper init/startServer/load/unload/stopServer; constructor
  `SqliteNodeDB`/`SqliteNodeIn`/`CatchNode` assert trực tiếp (I1); `sqlite3.Database` thật; server
  127.0.0.1 port ephemeral (10 ports 62262–62400/63240, all closed sau mỗi group); temp userDir/DB
  riêng; baseline schema trống. Flow 29 nodes đủ x/y (sửa đúng lỗi config-node của helper, không
  bỏ Catch), Catch scope đúng 23 node SQL → writer, 23 node sqlite đều prepared + SQL cố định +
  cùng db1 placeholder thay theo session.
- **Không bypass driver cho writes:** mọi write/query đi writer → router → sqlite `db.all`; raw
  `sqlite3` chỉ ở fixture-schema trước runtime và reads quan sát sau shutdown (I8) — đúng khai báo
  instrumentation. Không interpolation (SQL cố định trong flow, params bind).
- **I1 (20/20):** pins version từ package đã cài; routing/cloning/context thật (message đi wires
  runtime). Sink chỉ là instrument assert.
- **I2 (19/19):** accepted→completed 24.7 g; M3/legacy/interference/unknown/missing-mode NULL đúng
  status; reopen bền vững.
- **I3 (20/20):** missing/extra/undefined/NaN/bad-mass reject pre-SQL, 0 dòng ghi; quote là data;
  duplicate → TERMINAL_CONFLICT; timeout-sau-completed → STATE_CONFLICT qua read-back (UPDATE khớp
  0 dòng nhưng không thành success giả — đúng yêu cầu "không suy từ []").
- **I4 (21/21):** overlap thật — A held sau BEGIN (barrier tường minh, không sleep ngẫu nhiên);
  B/C submit khi A mở; D `QUEUE_FULL` (capacity 2); không SQL B/C trước release (assert trên sink
  records); FIFO + commit-order qua trace timestamps; grams A/B/C đúng, D vắng.
- **I5 (16/16):** failAfter → lỗi SQLite thật qua **core Catch** (không phải shim error callback);
  rollback giữ accepted + không grams; B commit độc lập sau rollback của A (trace order assert);
  retry `SQLITE_BUSY` thật bằng lock độc lập (attempts≥2 → success); constraint/validation không
  retry (attempts==1 trên SQLITE_ERROR). Đúng khai báo: read-only cùng-connection không tái hiện
  được nên dùng forced-error + lock thật, không giả vờ.
- **I6 (19/19):** duplicate/conflict codes; timeout NULL/unknown; late cùng dòng + approx;
  resolve không event/grams + late-sau-resolve; pending fallback `fallback_terminal`.
- **I7 (12/12):** hai id đồng thời, input gốc không bị mutate (writer clone params); retained
  LAST-KNOWN, 0 dòng history; ACK là fixture tổng hợp (ghi rõ, không phải MQTT).
- **I8 (17/17):** A held sau uncommitted write + B queued + input-during; A nhận SHUTDOWN hoặc
  STEP_TIMEOUT (cả hai đều là failure — xem §3), B/SHUTDOWN, during SHUTDOWN; DB reads trực tiếp:
  A rollback về accepted + không grams, B/during vắng; DB closed quan sát (poll `db.open`, không
  tin callback); reload giữ accepted, request mới commit; server stopped + address null.
- **I9 (22/22):** day/hour/range half-open, biên 23/24/25, timeout ngoài, late ngoài hour + trong
  day với approx, M3 SUM-NULL, UNKNOWN riêng + resolve. Late-hour exclusion giữ nguyên provisional
  (limitation), không chốt thay người dùng.
- **I10 (8/8):** history-failure quan sát được, không false completion/grams, request sau phục hồi,
  không resend (2 commands).
- Không skip trá PASS; exit ≠ 0 khi fail; watchdog 180 s; `--out` từ chối overwrite.

## 3. Soi shutdown I8 — limitation được công bố, không phải success giấu

- **Kết luận:** đây là **managed-shutdown limitation đã công bố đúng**, không phải requirement failure
  bị che: SQL nodes đóng trước nên ROLLBACK của writer không có response → job nhận STEP_TIMEOUT
  (thay vì SHUTDOWN), và **DB close mới là cơ chế rollback thật**. Cả hai code đều là failure; các
  assert trạng thái dòng là vô điều kiện nên dual-outcome không mask gì.
- **Không success-khi-chưa-commit:** trace source (`history-writer.cjs`) cho thấy finishSuccess chỉ
  qua `runNext`/read-back-OK; đường close ép về `finishFailure` (SHUTDOWN/STEP_TIMEOUT). Settle-once
  bởi cờ `rollbacking` (không loop retry), `closeDone` null-on-call, backup `closeTimer` 1500 ms;
  response SQL muộn bị loại bởi mismatch jobId/step. Không có đường nào treo owner trong paths đã
  test (suite hoàn tất, ports đóng, temp sạch — tự tái hiện).
- **DB close trước verdict:** `unloadFlows` poll `!db.open` (4000 ms) — quan sát, không suy từ
  `runtime.stop` hay sleep cố định.
- **Reload:** accepted (+cycle) giữ, không replay/resend (không tồn tại đường resend), request mới
  commit. Chưa test trực tiếp: durability của dòng **đã commit** qua biên shutdown (chỉ reload
  accepted) — ghi nhận biên (S3B-N2), thuộc semantics file/WAL hơn là code writer.
- **F2 (S3A-F2) đóng:** I8 poll `db.open=false`; early-`done()` của module giữ nguyên không patch.
  Đảm bảo này giới hạn ở tested path; unload/redeploy/restart ngoài harness vẫn mở.

## 4. Findings (không P1/P2; 4 P3 + 1 info)

**S3B-N1 (P3) — `cycles.accepted_at_utc` không bao giờ được điền.**
- `flow/build-flow.mjs`: `insert-cycle` chỉ ghi `(request_id, status, accepted_time_source)`;
  `fallback-cycle` cũng thiếu `$accepted`. Plan S0.1 đặt `accepted_at_utc` ở cả hai.
- Hậu quả hiện tại: không có (không query nào đọc cột này; sweep dùng bảng commands). Rủi ro
  promotion: code sau này đọc sẽ thấy NULL.
- Sửa: thêm `$accepted` vào hai SQL + allowlist, hoặc ghi rõ "cố ý không dùng" trong plan. Nhỏ,
  làm trước promotion.

**S3B-N2 (P3) — Chưa test committed-before-shutdown.**
- I8 chỉ reload accepted. Bổ sung một ca: commit xong → shutdown → reload thấy completed + grams.
  Không cần vòng review mới nếu gộp vào slice promotion.

**S3B-N3 (P3) — Retry chen ngang hàng đợi (`unshift`).**
- `history-writer.cjs` `retryOrFail`: job retry vào **đầu** queue, có thể vượt jobs đang chờ; FIFO
  chỉ đúng cho lần chạy đầu. Tài liệu hóa hoặc đổi thành append + starvation bound trước promotion.

**S3B-N4 (P3/info) — Dual-outcome SHUTDOWN|STEP_TIMEOUT là hợp lệ có điều kiện.**
- Chấp nhận được vì cả hai đều là failure codes và invariants dòng assert vô điều kiện. Giữ nguyên
  cách viết test; không "chuẩn hóa" thành một code để đẹp số liệu.

**S3B-N5 (info) — S3A-F1..F4 đóng thật:** allowlist + read-back (F1), await-close quan sát (F2),
overlap thật + queue (F3), không RETURNING (F4) — đều là code+tests mới, không phải bless-pattern.
Residual `/tmp/s3a-review-U33df9` vòng trước vẫn chờ user xóa (mục 1).

## 5. Verdicts riêng biệt

1. **Isolated real-Node-RED integration: PASS** — 10/10 nhóm, 174/174 assertions, tự tái hiện toàn
   phần trên runtime/helper/module/driver đã ghim.
2. **Concurrency/rollback/shutdown: PASS trong tested paths** — single-owner queue + overlap thật +
   Catch rollback + shutdown không partial + DB-closed quan sát + reload; giới hạn ghi rõ (không
   contention-load, không committed-before-shutdown, shutdown-guarantee giới hạn tested path).
3. **Source review: PASS** — writer/router/sink/flow/runner đã đọc hết; không bypass/hardcode/skip;
   provenance đầy đủ (tarballs/integrity/engines/native hash/lockfile).
4. **Actual user-runtime promotion: NOT TESTED** — helper runtime ≠ userDir/settings/auth/Catch
   production; chưa import flow người dùng.
5. **Firmware/MQTT/Wokwi: NOT TESTED. Physical grams: NOT TESTED. UI/manual: NOT TESTED.**
   Không `MANUAL_PASS`. M1/M2/M3, thresholds, purchasing, framework/UI vẫn của người dùng.

## 6. Bước kế tiếp nhỏ nhất (đề xuất, không thực hiện)

1. Vá S3B-N1 (điền `accepted_at_utc`) + thêm ca committed-before-shutdown (S3B-N2) + tài liệu hóa
   retry-fairness (S3B-N3) — nhỏ, trong slice thử nghiệm.
2. Sau đó: promotion trial plan riêng (import flow vào userDir thử, settings/auth/Catch runtime thật,
   quyết định pin module) — chưa phải production. Không thực hiện ở đây.

## 7. Handoff tiếng Việt cho Control

> Control thân mến — Review S3B xong, kết luận độc lập, chỉ phạm vi test-flow cô lập.
> Gate sạch: pins/manifest 16/16/baseline/W2/V2 khớp; OBS cách 19 s ổn định; marker phân biệt
> run_finished/published.
> Tự chạy lại toàn bộ bằng nonmutating path: exit 0, 10/10 nhóm, 174/174 assertions, 10 ports
> loopback đóng, dọn sạch, candidate nguyên; byte module/native/lockfile khớp pins.
> I8 được soi kỹ: STEP_TIMEOUT + DB-close-rollback là limitation công bố đúng, settle-once và
> no-partial đã chứng minh; reload giữ accepted, request mới commit.
> S3A-F1..F4 đóng thật bằng code+tests. Còn 4 P3 nhỏ (accepted_at_utc chưa điền, thiếu ca
> committed-shutdown, retry chen hàng, dual-outcome hợp lệ) + 1 residual scratch cũ chờ xóa.
> Verdict: integration cô lập + source PASS; user-runtime promotion/firmware/MQTT/grams/UI đều
> NOT TESTED, không MANUAL_PASS. Đề nghị vá N1–N3 rồi lập promotion trial plan. Dừng tại đây.
