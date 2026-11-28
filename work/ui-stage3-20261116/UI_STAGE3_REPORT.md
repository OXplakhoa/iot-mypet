# UI Stage 3 — FIX3 Implement

Candidate `3eeb7ce96be0994045787c800b4e38f7980be833b2e90958d0fbfafdb7a0c709`, 111 node; trước FIX3 `df67ce85589eaa96f342a5732d6f80917f52aa7227c185ec1215d18006fc5f10`. Delta so với base DATEFIX r2: thêm 9, sửa 15, gỡ 42; ID đầy đủ trong [delta.json](evidence/delta.json). Base không đổi; builder tạo cùng hash qua hai lần.

## FIX3

- Đã tái hiện lỗi `[$rootScope:infdig]` với AngularJS 1.8.3: `ng-repeat` gọi `s3marks(day)` và nhận object mới mỗi vòng. Chuyển marks, style, CSS classes, tổng ngày và hero sang `s3.view`, tính khi nhận message; binding không còn gọi hàm sinh object.
- Slot sau giờ hiện tại ở hôm nay luôn là nét đứt “Chưa tới”, kể cả khi có record future bất thường; record giữ trong chi tiết, không đưa vào tổng hiện tại. Fixture mặc định nhất quán 10:00 và bữa sáng 07:00.
- Bữa chiều hoàn tất dùng class `pm` (màu nhạt); cữ thêm dùng class `extra` và giữ viền cả ở mật độ 30 ngày. Khi chưa có gram, thanh tổng dùng số cycle hoàn tất / 2 cữ, hiển thị tooltip số bữa.

## Dữ liệu và giới hạn

SQL không có mã slot; source schedule được ghép gần mốc 07:00/18:00 trong ±30 phút, có thể sai và không phân biệt được cron với nút thử lịch. Slot thiếu record không chứng minh lỡ bữa. Tên “đã được cho ăn” mô tả máy báo hoàn tất, không chứng minh Mun đã ăn hoặc gram thực; chén minh họa số bữa. Thanh 40 g là mốc hiển thị, không phải khẩu phần. Không có dự báo số ngày còn hạt, chọn khoảng ngày tùy ý, bảng giờ hoặc toàn bộ nhật ký thô như flow cũ. Xem [DATA_MAP.md](DATA_MAP.md).

## Kiểm tra

- `node tests/stage3.mjs`: 39/39 PASS; `node tests/preview-bootstrap.mjs`: 12/12 PASS; `node tests/calendar-fix2.mjs`: 10/10 PASS; `node tests/digest-fix3.mjs`: 6/6 PASS.
- Kiểm thử digest bootstrap logic template với scope/$digest AngularJS 1.8.3 thật, tái tạo các watchCollection của lịch và style trên cả 5 fixture, thu mọi lỗi $exceptionHandler; cũng kiểm record tương lai, class pm/extra, và thanh số bữa. DOM và $compile là shim, không phải render dashboard đầy đủ.
- Control đã render FIX2 ở 1440/390 px; chưa render FIX3 hoặc kiểm console thật ở lượt Implement. Chưa chạy Node-RED runtime, SQL thật, MQTT, Telegram, thiết bị hay E2E; chưa Review độc lập hoặc promote.

Nếu người dùng duyệt promote sau Review độc lập, Control backup flow hiện tại, ghi hash và chuẩn bị rollback, sau đó mới promote flow candidate cùng DATEFIX r2; writer/schema không đổi.
