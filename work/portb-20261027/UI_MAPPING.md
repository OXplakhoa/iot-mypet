# Port B — UI mapping / render plan

**Sample only; test data, không phải production.** Candidate flow adds the `range-rows` SQL node;
full dashboard wiring is intentionally left for Review/Step 3B. This document defines the contract.

## Columns

| API field | Label | Rule |
|---|---|---|
| `event_at_utc` | Thời gian | convert `Asia/Ho_Chi_Minh`; newest first |
| `source` | Nguồn | `manual` → **Thủ công**; `schedule` → **Theo lịch**; `unknown` → **Không rõ** |
| `command_status` / `cycle_status` | Trạng thái | completed/completed_after_timeout; rejected; timeout/resolved_unknown |
| `dispensed_g` | Gram đo | `NULL` → **—** + chip “Thiếu số đo”; never `0 g` |
| `mass_status` | Ghi chú | `not_reported`, `unverified_access`, `no_bowl`, etc.; show raw short label |
| `late_ack` | Ghi chú | `1` → “ACK muộn”; `event_time_quality` shown as secondary |
| `request_id` | Mã | short/truncated, tooltip/full copy |

## Range semantics

- `startUtc <= event_at_utc < endUtc` (half-open).
- Rows with `event_at_utc = NULL` are not in a time range.
- Each cycle is one row; no aggregate/count substitution.
- Empty result: “Chưa có cữ trong khoảng này”.
- Loading: keep old rows with `aria-busy`; do not clear to zero.
- Error: banner with retry; keep last-known rows, label stale.

## Source fallback

- `manual` / `schedule` only when exact.
- `NULL`, empty, whitespace, or any other value → `unknown`.
- Legacy rows before migration therefore render **Không rõ**, not a guessed source.

## Mobile / accessibility

- Desktop table 5 columns; mobile cards with labels (Thời gian/Nguồn/Trạng thái/Gram).
- Gram right-aligned; `—` with text “Thiếu số đo”, not colour only.
- Sort by event desc; stable requestId tiebreaker.
- Test 390×844, 1440; contrast ≥4.5:1; keyboard focus; caption/ARIA labels.
- Sample: `ui/UI_SAMPLE.html` (static test rows; not production data).
