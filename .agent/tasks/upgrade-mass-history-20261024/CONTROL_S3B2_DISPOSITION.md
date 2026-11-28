# CONTROL — Nhận S3B.1, mở S3B.2 test-assert closure

**Ngày:** 26/10/2026 · Control. **Phạm vi:** chỉ test-flow cô lập; không user runtime, không promotion.

## 1. Kết quả Review S3B.1

- `REVIEW_S3B1.md` SHA-256 `11f38975b87e1ff92362c9a4ec51f9f73d8a0c7f983d24da091eb2e21269833b`;
  `REVIEW_S3B1_EVIDENCE_20261026.json` SHA-256 `56f1ada8c887ccf98097ca4a9156804737007570cbb79362f955a2a0a9a97cfd`.
- Review tự chạy lại bằng nonmutating `--out`: exit 0, 10/10 nhóm, **224/224 assertions**, ~7,9 s;
  manifest S3B.1 **17/17** trước/sau, ports loopback đóng, temp dọn sạch, candidate nguyên vẹn.
- N1–N3 **CLOSED** trong tested paths; N4 (SHUTDOWN|STEP_TIMEOUT, ROLLBACK timeout, module `done()` sớm)
  giữ nguyên là giới hạn đã biết.
- Hai finding **P3 test-gap**, không phải defect đã chứng minh:
  - **S3B1-F1:** nhánh exhaustion chưa có waiter B đã chờ sẵn tại thời điểm attempt cuối fail;
  - **S3B1-F2:** chưa đếm trực tiếp single-final của job exhausted.

## 2. Control kiểm lại

- Manifests: S0 9/9, S0.1 9/9, S2 7/7, S3A 11/11, S3B 16/16, S3B.1 17/17.
- Candidate S3B.1 khớp pin Review: report `4a130d97…`, manifest `a5453eee…`, READY `95083dc4…`;
  runner `3dd3de49…`, writer `d6d2f89c…`, test-flow `6188c540…`.
- Pane `iot:impl` idle, DeepSeek `max`; pane `iot:rev` idle, Muse `xhigh`. Không đổi model.

## 3. Quyết định

Mở **S3B.2** là một slice mới `work/history-s3b2-20261026/`, chỉ để đóng F1/F2 bằng assert thật:
thêm waiter B đã queued trong lúc A exhausts (assert B tiến sau khi A fail, B commit accepted,
single-final cho A, không row A), và đếm chính xác một final result cho `i5-exhaust`.
**Không** sửa scheduler/writer/flow/schema/package; nếu assert mới lộ lỗi thật thì dừng và báo,
không tự sửa product. Giữ nguyên I1–I10 và các giá trị cũ.

**Không được phép:** promotion vào user runtime, import/sửa Node-RED đang dùng, UI/firmware/MQTT/
Wokwi/gram thật, mua hàng, commit/push. Promotion trial sau S3B.2 phải có phê duyệt riêng của
người dùng và một plan riêng; Review chỉ được đề xuất.

## 4. Bàn giao

- Implement: `IMPLEMENT_S3B2_PROMPT.md`; report `IMPLEMENT_S3B2.md`, manifest + READY ở cả slice và task path.
- Review: `REVIEW_S3B2_DISPATCH_PROMPT.md`; chờ candidate hoàn chỉnh/hash ổn định rồi mới chạy độc lập.
- Log giao việc: `DELEGATION_S3B2_20261026.json`.
