# Stage 3 — data map trước khi lập trình

Base DATEFIX r2 SHA-256 `6ba212c403125ff8e2ab1b7f2e3c85711ba9547a44476a2d1e84ba9215d01271`; snapshot candidate, chưa promote. Các nguồn dưới đây là đối chiếu mã, chưa chạy runtime.

| Thành phần mẫu | Nguồn thực tế và ranh giới |
|---|---|
| Mun, câu chào, bữa kế tiếp | Tên Mun do người dùng xác nhận. `sched-morning`, `sched-evening` inject lúc 00:00/11:00 UTC tương ứng 07:00/18:00 VN. Có thể tính bữa kế tiếp theo giờ VN; lịch chỉ chạy khi Node-RED chạy. `range-rows` có các cycle đã ghi, nhưng không chứng minh mọi bữa dự kiến đã xảy ra hay bị lỡ: không tự suy diễn “Lỡ bữa”. |
| Chip kết nối | `fn-status` nhận heartbeat live; retained đặt `statusStale` và `deviceOnline=false`. `mp-ui-model` yêu cầu trạng thái online live không quá 45 giây. Không coi retained là hiện tại. |
| Mức hạt, Mới/Cũ | `fn-telemetry` lưu `lastTelemetry` gồm `data`, thời điểm nhận, `live`; `mp-ui-model` kiểm hợp lệ `sensorValid`, khoảng 0–100, fresh nếu live không quá 15 giây. Dữ liệu retained hoặc quá hạn là Cũ; đọc lỗi/thiếu là chưa rõ, không tự biến thành 0%. |
| Hôm nay | `hist-sql-range-rows` trả cycle, `dispensed_g` có thể NULL, `event_at_utc` và source. Tổng chỉ có thể tính từ các giá trị đo hợp lệ; cần chỉ rõ nếu một phần cữ chưa cân, không xem NULL là 0 g. Không có số đo thì “Chưa cân”. |
| Nút cho ăn và ba bước | `btn-feed` gửi `{topic:'source',payload:'manual'}` đến `fn-build-cmd`; guard backend vẫn bắt buộc. `pending` được tạo bởi `fn-build-cmd`, `fn-ack` đổi pending → accepted → completed/rejected, `fn-sweep` đổi timeout thành kết quả chưa rõ; không suy ra hoàn tất từ timeout hoặc hoạt ảnh. |
| Lịch bữa 7/30 ngày và chi tiết | `fn-hist-query` / `fn-hist-range-query` → `hist-writer` → `hist-router` → `hist-sql-range-rows` → `fn-hist-ui-result`; batch ID và expected loại bỏ kết quả muộn. SQL JOIN chỉ trả cycle có `event_at_utc`, `source` manual/schedule/unknown; không bảo đảm có bản ghi bữa bỏ lỡ. `dispensed_g` NULL = “Chưa cân”. Dùng ranh giới ngày VN UTC+7 như `parseVn`; refresh 30s phải giữ khoảng được chọn. |
| Đường mức hạt, dự báo số ngày | `mp-chart-value` chuyển telemetry hợp lệ tới `chart-level`; biểu đồ cấu hình giữ một giờ, dữ liệu nằm trong bộ nhớ dashboard, không có chuỗi lịch sử bền vững đã xác minh sau restart. Retained cũng có thể đi tới chart nên không được khẳng định điểm đó mới. Không có dữ liệu lưu cùng quy tắc tiêu hao để dự báo “đủ N ngày”; bỏ dự báo. |
| Bảng dev | `lastTelemetry.data.state`, `msgSeq`, `uptimeS`, `lastTelemetry.live` và tuổi; `lastStatus`, `statusStale`; `pending`, `lastAck`, `lastResolve`; thông báo chặn từ output 4 `fn-build-cmd`. `fn-resolve-options` lấy requestId trạng thái timeout từ pending. `sel-resolve` gửi chuỗi ID topic resolve tới `fn-resolve`; `btn-resolve` gửi `{topic:'resolve',payload:{action:'resolve',confirm:true}}`. Nút thử lịch gửi `{topic:'source',payload:'schedule'}` đến `fn-build-cmd`; không đổi lịch. |
| Mô hình máy/chén và hạt rơi | Mức thùng có thể từ telemetry hợp lệ; chén không có nguồn trạng thái lượng hạt thực. Hoạt ảnh chỉ được kích hoạt bởi người dùng và không phải bằng chứng hạt đã rơi hoặc đo gram. |

Rủi ro cần giải khi nối: `hist-tab` và tab MyPet có flow context riêng; các tin dashboard, kết quả batch và lệnh chọn khoảng cần chuyển qua wires/link phù hợp. `ui_template` AngularJS có lifecycle và thay thế `msg` trên mỗi tin; phải giữ từng nguồn trạng thái tách biệt. Không thay các node Telegram, MQTT, writer, SQL, guard, lịch hay ledger.

## Chốt triển khai theo Control

- Không ghi nhận: ngày không có cycle hiện dấu tròn rỗng và chi tiết “Không có ghi nhận”. Chỉ record có `cycle_status`/`command_status` là `rejected` hiện “Lỡ bữa”; timeout/resolved_unknown hiện “Chưa rõ kết quả”. `range-rows` JOIN cycles không cung cấp đầy đủ mọi lần bị chặn, nên không kết luận lỡ bữa khi thiếu dòng.
- Chén là hình tượng trưng khoảng 10 hạt mỗi cycle hoàn tất đã ghi hôm nay, giới hạn bởi số hạt vẽ có sẵn; nhãn thể hiện tổng gram chỉ khi mọi cycle đếm được có gram, nếu đo một phần thì hiện số bữa và lượng đã cân. Các giá trị này không thể hiện hạt còn trong chén.
- Kết quả qua `s3-history` tại hist-tab và link nodes; không đọc flow context từ tab khác. `s3Range` do lựa chọn 7/30 quản lý, tick 30 giây dùng lại cùng khoảng, chuyển ngày theo UTC+7. DATEFIX-F2 liên quan picker cũ không còn áp dụng cho trang mới.
- Không vẽ đường mức hạt và không dự báo số ngày. `chart-level` cũ bị gỡ khỏi candidate; lịch sử mức hạt bền vững vẫn là khoảng trống.

## FIX2 — biểu diễn slot

`range-rows` không có mã slot lịch, chỉ có `source` và thời gian cycle. Template ghép mỗi record `schedule` gần nhất trong ±30 phút với mốc 07:00/18:00; đây là phép xấp xỉ hiển thị, không chứng minh nguồn cron hoặc cữ thực tế (nút thử lịch cũng dùng source schedule). Các record khác vẫn xuất hiện ở giờ của chính nó. Slot quá giờ mà không có record ghép hiện rỗng xám; slot tương lai hôm nay hiện nét đứt; record từ chối hiện Lỡ bữa; timeout hiện chưa rõ. Từng slot không có ghi nhận không phải bằng chứng đã bỏ lỡ.

Gram được mang dưới dạng `gramsValue` kiểu số hoặc NULL cùng chuỗi cho phần chi tiết; kích thước hạt và tổng tính bằng số. `nowMinutes` và `todayKey` theo UTC+7, làm mới qua query 30 giây. Chén vẽ khoảng 10 hạt cho mỗi cycle đã ghi hoàn tất; chỉ minh họa số bữa, không phải hạt trong chén. Câu “đã được cho ăn” mô tả máy báo hoàn tất, không xác nhận Mun đã ăn hoặc có gram thực.

## FIX3 — view model và trạng thái tương lai

Các dấu, style, lớp CSS, tổng ngày, caption và chữ hero được tính một lần khi nhận message rồi lưu trong `s3.view`; binding chỉ đọc giá trị đã lưu. Với ngày hôm nay, slot lịch sau `nowMinutes` luôn hiển thị “Chưa tới” và bỏ khỏi tổng, kể cả khi record có thời điểm tương lai; record vẫn nằm trong chi tiết. Với ngày chưa có gram, thanh dùng số cycle hoàn tất chia hai cữ như mốc hiển thị, không phải phép đo gram. Chấm cữ chiều đã hoàn tất dùng màu nhạt; cữ thêm có viền ở cả hai mật độ 7/30 ngày.
