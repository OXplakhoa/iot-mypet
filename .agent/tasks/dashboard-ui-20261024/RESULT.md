# Kết quả kiểm tra — 24/10/2026

Full flow SHA-256: `e99dea6991a177fc7eec6ebf3a48bf66d815a2be2fe55cbef1bb44b561c6fb23`. 67 node, JSON/wiring hợp lệ. Đây là source đã chạy test, không phải bản overlay.

| Bộ kiểm tra | Kết quả | Phạm vi |
|---|---:|---|
| Function regression | 64/64 | Logic từ function trong flow thực tế |
| Telegram / ACK / status | 54/54 | Env giả, 0%, dedup, ACK lạ, retained/stale; không gửi HTTP |
| UI model / backend gate | 36/36 | Offline, cũ, sensor fault, busy, unknown, cạn, chart số, wiring |
| Browser + MQTT bản cuối | 22/22 | Nút thật trong browser → broker TLS → ACK giả lập, lịch inject, FAULT bị chặn, stale, canvas và responsive |
| Staging cuối | 59/59, 0 skipped | Node-RED + broker TLS cô lập, telemetry thực qua MQTT, cron clock và negative controls, UTC mapping, mất broker và reconnect |

Staging cuối chạy 206 giây sau các sửa logic; source không thay đổi trong lúc chạy. Test clock dùng cron một phút, không khẳng định đã quan sát đúng 07:00/18:00. Browser cuối chụp ở 1440×1100 và 390×844, không có JavaScript error, không cắt nội dung header/mức hạt. Đây là viewport giả lập, không phải điện thoại vật lý.

Hai subagent dùng `opencode-go/deepseek-v4.1-flash`: một xử lý logic/test Telegram, một Review source độc lập và xác nhận delta các finding. Xem UI_REVIEW.md. Parent chạy Docker/browser/MQTT; Review không tự nhận các test này là đã rerun độc lập.

## Bản cập nhật nhanh

`mypet-ui-update.json` được tạo bằng diff node-ID so với ZIP Tuần 8 người dùng gửi. Ghép vào baseline được67node, tất cả wires hợp lệ. Telegram function, HTTP node, broker config và TLS config giữ byte-for-byte. Các function ngoài formatter Telegram giống bản đầy đủ đã test. Khác biệt UI duy nhất so với full-flow test là câu mô tả panel Telegram, để không báo “chưa cấu hình” khi bot cũ dùng token tại node.

Không chạy bản quick-merged có token thật qua mạng. Đường Telegram cũ có ảnh nhận tin do người dùng cung cấp ngày24/10; không suy ra formatter nâng cấp đã giao tin thật. Telegram transport-error/retry và persistent-context là giới hạn vận hành được nêu trong README.

Không cấp E2E Wokwi/hardware/grams/physical-phone PASS hoặc MANUAL_PASS. Không import vào runtime người dùng trong lượt này. Tài nguyên test đã dọn; `iot-nodered` vẫn exited(137) như trước kiểm tra.
