# Port A P3 — polish bảng Lịch sử cân (stage candidate, fallback render)

**Trạng thái:** **PASS stage candidate + invariant tests**, chưa promote production. Base flow
`3012a90f…` (132 node) copy-only; candidate `ce146205…` (132 node); stage flow `95d3c83c…`
(118 node). Không sửa production/flow/DB/container, không MQTT/feed/Wokwi/Telegram, không schema/DDL.
**Một phần evidence render là prototype-harness fallback**; Node-RED stage runtime không được chạy
trong slice này (ghi rõ §5).

## 1. Thay đổi (8 id)

| id | Thay đổi |
|---|---|
| `fn-hist-range-query` | range >48h (`days > 2`) bỏ query hourly, `expected` không có hourly, `hourlySkipped`; batch vẫn complete |
| `fn-hist-ui-result` | hourly object `{rows,note,skipped,truncated,total}`; cap 240 mới nhất; note >48h/truncated; today/week **no ui_control**; mode prefix in value |
| `ui-hist-hourly` | template đọc `msg.payload.rows`, note; scroll wrapper; height 5→3 |
| `ui-hist-daily` | scroll wrapper quanh table; height 6→4; giữ caption/scope |
| `ui-hist-error` | `ui_text`→`ui_template` với `role="status" aria-live="polite"` |
| `ui-hist-today` | label tĩnh **Tóm tắt** (mode nằm trong value) |
| `ui-hist-week` | label tĩnh **Tóm tắt** (mode nằm trong value) |
| `mp-theme` | `.mp-hist` flex column/height 100%; `.mp-hist-scroll` flex-grow/min-height/no px cap; sticky header, `.mp-status`, mobile scroll; giữ font Warm Tech |

## 2. P3-1 hourly cap

- Default 7-day: `fn-hist-query` giữ nguyên, hourly vẫn gửi.
- Range ≤48h (`days <= 2`): hourly vẫn gửi.
- Range >48h: **không gửi hourly**, `expected` bỏ hourly, `hourlySkipped=true`, batch complete
  không treo/không báo lỗi; template hiện note “Theo giờ bị ẩn cho khoảng >48 giờ…”.
- Bất kỳ mode: nếu hourly >240 rows, render **240 mới nhất** (`slice(-240)`), note `total` và
  `truncated=true`.
- Test chạy function thật với fake flow/timers: 3-day không hourly; 2-day có hourly.

## 3. P3-2 labels

- Đã **gỡ** `msg.ui_control` khỏi `fn-hist-ui-result`; value vẫn giữ mode:
  `Hôm nay: …` / `7 ngày: …` hoặc `Trong khoảng: …` / `Khoảng đã chọn: …`.
- Hai `ui_text` dùng label tĩnh **“Tóm tắt”**, luôn đúng cả hai mode.
- Control đã **bác bỏ** dynamic `ui_control` trong Node-RED 3.6.6: label chỉ áp lần paint đầu;
  chuyển sang range 4 ngày vẫn thấy “Hôm nay”/“7 ngày”. Screenshot:
  `evidence/control-range-1440.png`. Dynamic path đã bị xoá, không giữ trong flow.

## 4. P3-3 accessibility / contrast

- `ui-hist-error` render `role="status"` + `aria-live="polite"`; captions/`scope` giữ; focus ring giữ.
- WCAG 2.x calculated (normal ≥4.5, large ≥3), all used pairs pass:

| Pair | Ratio | Normal |
|---|---:|---|
| ink on white | **16.00** | pass |
| ink on paper | **15.22** | pass |
| muted on white | **5.42** | pass |
| muted on paper | **5.16** | pass |
| ember on white | **7.11** | pass |
| ember on ember-soft | **5.77** | pass |
| pine on white | **8.03** | pass |
| pine-ink on white | **10.38** | pass |
| ink on ember-soft | **12.97** | pass |

Mobile prototype 390×844: `scrollWidth=390`, `clientWidth=390` (no horizontal overflow), before and
after. This is prototype-harness measurement, not dashboard render.

## 5. P3-4 card whitespace

- Daily card **4** units, hourly **3** units; `.mp-hist` is `display:flex;flex-direction:column;
  height:100%;min-height:0`; `.mp-hist-scroll` is `flex:1 1 auto;min-height:0;max-height:none`;
  footer is `flex:0 0 auto`. Thus the footer stays inside the card for any row count; no hardcoded
  190/145 px cap.
- **Control measured in a real Node-RED 3.6.6 stage (7-row DB copy, 1440×900):** daily card 210 px
  but content 233 px, footer clipped by 24 px; hourly >48h path rendered both note and empty block.
  Fixed: flex layout/no px cap; empty block hidden when `payload.skipped` true (only note shows).
- This slice did **not** rerun the stage; the fix is verified by source/invariants and the Control
  measurement note, not by a new Node-RED screenshot. Prototype screenshot remains fallback.

## 6. Evidence / tests

- `node tests/check-p3.mjs`: **22/22 PASS**, exit0; includes function syntax, >48h skip, ≤48h keep,
  hourly 241→240, skipped batch completes, labels, aria, scroll, tick30, idempotent apply.
- `evidence/P3_STAGE_EVIDENCE.json`: hashes, node counts, changed ids, DB counts, contrast, widths, Control screenshot,
  hourly cases, strings, limitations.
- Screenshots (prototype fallback): `evidence/before-1440x900.png`, `before-390x844.png`,
  `after-1440x900.png`, `after-390x844.png`.
- Stage flow: `stage/stage-flows.json`; DB copy `stage/stage-history.sqlite` (1 command/1 cycle,
  `mvq4o8ne6pit0k`, `dispensed_g NULL`); commands/limits `stage/COMMANDS.md`, `stage/stage-state.json`.
- Candidate/base/stage sha: `ce146205…` / `3012a90f…` / `95d3c83c…`; stage 118 node.
- P3_MANIFEST.sha256 was regenerated after Control’s real-stage captures; it now includes the control screenshots and `control/*.cjs` scripts.

## 7. Không chứng minh / hạn chế

- **Node-RED stage runtime/render not run**; screenshots are prototype-harness fallback, not the real
  dashboard. Missing: actual 1440/390 dashboard screenshots, one-row/7-row card measurement, stage
  DB/UI runtime evidence.
- No E2E/MQTT/feed/Wokwi; no production migration/promotion; no schema/DDL; no hardware/grams.
- No `MANUAL_PASS`; no production UI change.
