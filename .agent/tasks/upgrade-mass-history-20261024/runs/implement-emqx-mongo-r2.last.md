Đã hoàn thành R2 trong `work/emqx-mongo-20261123-r2/`. [Flow ứng viên](/Users/khoado/Documents/ChatGPT/IoT_MyPet/work/emqx-mongo-20261123-r2/flows-emqx-mongo.json) có **93 node**, SHA-256 `acb49284b81455455dd7fc26267c60c359900fe2c5675d0d2bc1cc6cab8b9b92`. So với R1, flow chỉ đổi `s3-correlate` và `s3-template`.

**Patch firmware**

- [f1-feeding-loop.patch](/Users/khoado/Documents/ChatGPT/IoT_MyPet/work/emqx-mongo-20261123-r2/firmware/f1-feeding-loop.patch) đưa lệnh từ callback MQTT vào một ô chờ. Vòng lặp chỉ mở servo sau khi lời gọi MQTT trả về, hoãn thao tác mạng trong lúc cửa mở và giữ thứ tự ACK sau khi đóng.
- [emqx-serverless.patch](/Users/khoado/Documents/ChatGPT/IoT_MyPet/work/emqx-mongo-20261123-r2/firmware/emqx-serverless.patch) giữ nguyên từ R1. Hai patch áp sạch theo cả hai thứ tự trên bản chép firmware.

**Kết quả ngoại tuyến** — **35/35** test Node.js, **9/9** test mock Python, **75/75** assertion firmware host gồm 43 assertion W07 và 32 assertion vòng lặp mới. Firmware gốc tái hiện lỗi với 18 assertion fail. Mock trả `malformed` khi thiếu `issuedAt`, dùng TTL mặc định 30 giây khi thiếu `ttlMs` và chặn cho ăn ở mức ≤5%. Manifest khớp **25/25**. [Báo cáo R2](/Users/khoado/Documents/ChatGPT/IoT_MyPet/work/emqx-mongo-20261123-r2/IMPLEMENT_REPORT.md) · [Manifest](/Users/khoado/Documents/ChatGPT/IoT_MyPet/work/emqx-mongo-20261123-r2/EMQX_MONGO_MANIFEST.sha256)

**Còn chưa kiểm chứng** — build/link đích ESP32 và thời gian đóng servo trên thiết bị thật, render dashboard trong trình duyệt, giao dịch và TTL trên Atlas, TLS/ACL/LWT trên EMQX Cloud và Telegram thật. Review độc lập hiện có áp dụng cho R1. [Thiết kế R2](/Users/khoado/Documents/ChatGPT/IoT_MyPet/work/emqx-mongo-20261123-r2/DESIGN.md)

