# Ghi chú nghiên cứu sau buổi báo cáo: máy cho mèo ăn hạt khô

Ngày 27/09/2026. Tài liệu này tổng hợp góp ý người dùng thuật lại từ thầy, quan sát ảnh minh họa và nguồn gốc Anh/Trung/Nhật/Âu. Đây là ghi chú thiết kế và quyết định, không phải bản vẽ cơ khí có kích thước, kết quả phần cứng, hay thay đổi firmware.

## Ranh giới hiện tại

- Brief gốc của đề tài 27 ghi HC-SR04, ESP32, Wi-Fi/MQTT, Node-RED Scheduler, servo/stepper, mô phỏng bắt buộc. Xem [đối chiếu yêu cầu](DOI_CHIEU_YEU_CAU_GIANG_VIEN.md). Thầy gợi ý ESP8266 để giảm giá, còn nhóm đã chốt giữ ESP32 vì có sẵn bo.
- [Trạng thái dự án](../.agent/tasks/iot-pet-feeder/STATUS.md) ghi mô phỏng Tuần 2 đã chạy các ca Serial. Ngày 27/09, người dùng báo đã trực tiếp quan sát nút FEED/FAULT, servo, đèn xanh và việc chặn FEED trong FAULT trên Wokwi; [review](../.agent/tasks/iot-pet-feeder/REVIEW.md) vẫn cần ảnh/video hoặc phép đo độc lập lưu trong dự án nếu muốn đóng tiêu chí bằng chứng nộp bài. Chưa có cân, cơ cấu xả/hạt thật, Node-RED Scheduler hay kiểm thử mèo ăn.
- Ảnh đính kèm là hình minh họa: trông chén bị đặt sâu dưới thân máy và bo mạch/dây lộ ra. Ảnh không cho tỷ lệ/kích thước đủ để kết luận mèo thật có vừa hay không.

## Những quyết định đề xuất

| Vấn đề | Bằng chứng | Quyết định thử nghiệm |
|---|---|---|
| Mặt hạt nghiêng | [ElecFreaks HC-SR04](https://www.elecfreaks.com/download/HC-SR04.pdf) công bố dải 2–400 cm, góc đo 15°, nguồn 5 V; còn khuyến nghị mục tiêu thử phẳng, diện tích đủ lớn. [TI](https://www.ti.com/lit/pdf/slaa907) giải thích góc bề mặt ảnh hưởng echo. Dải đo danh định không chứng minh đo đúng hạt trong phễu nhỏ. | Giữ một HC-SR04 trước mắt; thử nhiều mức hạt, nhiều độ nghiêng và so với gram thật. Chỉ tăng số điểm đo nếu sai số/ca bỏ sót không đạt tiêu chí. Nếu thêm nhiều siêu âm, kích lần lượt để tránh nhiễu chéo theo [MaxBotix](https://maxbotix.com/pages/sensor-selection-set-up-and-troubleshooting-overview). `%` suy từ chiều cao không phải `%` khối lượng, nhất là ở đáy hình phễu. |
| ESP8266 hay ESP32 | [Espressif](https://documentation.espressif.com/0a-esp8266ex_datasheet_en.html) ghi ESP8266EX không khuyến nghị cho thiết kế mới. Brief cũ nêu ESP32; người dùng đã có bo ESP32. | **Đã chốt giữ ESP32** cho đồ án và mẫu thử. Góp ý ESP8266 của thầy là phương án tiết kiệm để nêu trong bảng so sánh, không còn là phương án chuyển bo hiện tại. |
| Lịch cho ăn | [FelineVMA](https://catvets.com/resource/how-to-feed-how-to-feed-a-cat-consensus-statement/) khuyên chia tổng khẩu phần thành nhiều bữa nhỏ và bố trí nhiều điểm ăn trong nhà nhiều mèo. | Cấu hình gram/ngày và các mốc giờ; mỗi lịch là một yêu cầu có ID. Cả lệnh tay và lịch đều đi qua kiểm tra an toàn, có giới hạn gram mỗi lần/ngày; không tự đổ bù sau khi mạng trở lại. Lịch Node-RED hiện chỉ là thiết kế, chưa triển khai. |
| Hạt thừa trong chén | [Xiaomi FAQ tiếng Trung](https://www.mi.com/tw/support/faq/details/KA-491196/) và [FAQ tiếng Nhật](https://www.mi.com/jp/support/faq/details/KA-479186/) mô tả cân chén, đợi số đo ổn định rồi tạm dừng lịch khi chén đầy. Ngưỡng 150 g của hãng không phải ngưỡng cho MyPet. | Ưu tiên load cell + HX711 dưới khay/chén, cân trước và sau xả. Nếu chén còn quá ngưỡng tùy chỉnh: hoãn cữ trong hạn rồi bỏ qua, báo người dùng, không tích lũy khẩu phần. Chén tháo/đặt lệch/cân lỗi: dừng tự động cho tới khi ổn định và hiệu chuẩn lại. Cân đo biến thiên khối lượng, không xác nhận mèo nào ăn. |
| Cơ cấu và chén | [ELECOM Nhật](https://www.elecom.co.jp/support/manual_web/products/type_01/pet-af05ca/) cảnh báo loại/kích thước/hình dạng hạt có thể làm sai lượng hoặc kẹt; [Xiaomi Nhật](https://www.mi.com/jp/support/faq/details/KA-479186/) ghi nhận lỗi cân khi nhấc chén. | Làm mô hình 1:1 với chén đặt chìa ra phía trước; thử với mèo lớn ở tư thế ăn thật. Cân cần tách tải khỏi vách/ống dẫn; khay và đường hạt tháo rửa được, mạch ở khoang khô riêng. |
| Dung tích thùng | [Xiaomi Nhật](https://www.mi.com/jp/product/xiaomi-smart-pet-food-feeder-2/) nêu ví dụ 5 L khoảng 2,5 kg tùy hạt; [FDA](https://www.fda.gov/animal-veterinary/animal-health-literacy/proper-storage-pet-food-treats) khuyên bảo quản thức ăn khô mát, giữ thông tin bao bì gốc và làm sạch/khô hộp giữa các bao. | **Đã chốt mục tiêu 2–2,5 kg hạt**, phù hợp định hướng hộ 1–2 mèo và kích thước máy; đo lít/kg của đúng hạt sẽ dùng để đổi mục tiêu này thành thể tích và kích thước thùng. Không thiết kế thùng 5 kg cho bản đầu. |

## Luồng khuyến nghị cho bản mẫu có cân chén

1. Đến giờ: đọc khối lượng chén **ổn định**, xác nhận chén có mặt, sensor hợp lệ và máy ở trạng thái bình thường.
2. Nếu chén trên ngưỡng còn thừa: ghi `SKIPPED_LEFTOVER`, thông báo người dùng và chờ lần lịch kế tiếp hoặc lệnh tay có giới hạn; không cộng dồn phần bỏ qua.
3. Nếu được xả: mở một bước nhỏ, đóng lại, chờ hạt ngừng rơi rồi cân lại. Chênh khối lượng là bằng chứng hạt đã vào chén, với điều kiện không có mèo đang chạm chén hoặc hạt văng ra ngoài.
4. Nếu khối lượng không tăng như kỳ vọng: dừng, báo `NO_FOOD_DELIVERED`/kẹt hoặc hết hạt chưa phân biệt được. Không lặp vô hạn. Nếu cân lỗi, không được tự coi chén rỗng.
5. Cân riêng cả kho hạt là nâng cấp về sau nếu cần phân biệt cạn/kẹt. [Bằng sáng chế CN219644787U](https://patents.google.com/patent/CN219644787U/zh) mô tả hai cân; bằng sáng chế chỉ là ý tưởng kỹ thuật, chưa là xác nhận hiệu quả cho MyPet.

## Ca thử trước khi chốt mua và cơ khí

- HC-SR04: đầy/vơi, mặt phẳng/dốc/lõm; có và không có mép phễu; ghi cm, gram thật, số lần không nhận echo.
- Loại hạt: đo kích thước hạt lớn nhất và lít/kg; cấp nhiều lần rồi cân mỗi lần, thử gần hết hạt và hạt kẹt.
- Cân chén: rỗng/đầy, chén bị nhấc/rửa/đặt lệch, mèo đụng chén, hạt văng, mất nguồn và khởi động lại; không tự xả lúc số đo chưa ổn định.
- Cửa xả: thử ở cả kho gần rỗng và tải hạt tối đa; xác nhận cửa đóng thật, không rò hạt sau khi đóng, và không kẹt/nghiền hạt. Nếu cửa mở theo thời gian không lặp lại được gram, thử xả từng bước rồi cân lại thay vì hứa định lượng bằng thời gian servo.
- Lịch: hai lệnh trùng, mất Wi-Fi/Node-RED, bật lại sau khi qua giờ, chén còn hạt, override bằng tay, đạt giới hạn mỗi ngày.
- Cơ khí: mèo to ăn bằng mô hình đúng cỡ, khay tháo rửa, đường hạt không kẹt, cửa xả tránh chỗ mèo thò chân vào, khung chịu tải và không lật ở mức hạt tối đa.

## Đối chiếu ý tưởng châu Âu và mức độ mới (bổ sung 27/09/2026)

| Nguồn gốc | Thiết kế đã được công bố | Bài học cho MyPet |
|---|---|---|
| [Sure Petcare, trang tiếng Đan Mạch](https://www.surepetcare.com/da-dk/foderautomater/microchip-pet-feeder-connect) và [trang tiếng Đức](https://www.surepetcare.com/de-at/futterautomat/microchip-pet-feeder-connect) | Sản phẩm thiết kế tại Cambridge, Anh: cân trong chén, nhận diện chip/RFID, ghi thói quen ăn để tránh con này ăn phần con kia. Đây không phải phát minh của Đan Mạch chỉ vì có trang bán tiếng Đan Mạch. Người dùng vẫn tự đặt thức ăn vào chén, thay vì một thùng tự xả. | RFID/cân/app đều đã có trên thị trường. Một chén mở chung của MyPet không thể báo chắc từng mèo đã ăn; không hứa cấp khẩu phần riêng cho bốn mèo. |
| [MOVA PF10 Pro](https://www.mova.tech/products/mova-pf10-pro-automatic-cat-feeder) tại thị trường châu Âu | Hãng công bố thùng tự xả theo lịch, cân chén, phát hiện hạt thừa/kẹt, nguồn dự phòng và phần chứa tháo rửa. Đây là thông tin hãng công bố, chưa phải thử nghiệm độc lập. | Không gọi tổ hợp “tự xả + cân chén + chống đầy” là đầu tiên trên thế giới. |
| [Trixie TX8 Smart 2.0, Đức](https://backend.trixie.de/de/public/pdf/download/749208/) | Hướng dẫn hãng nói lịch đã lập vẫn chạy khi mất điện nếu lắp pin dự phòng; app không truy cập được trên pin. Dầu/vụn hạt và hình dạng hạt có thể gây kẹt; chén, thùng và cơ cấu xả tháo vệ sinh. | Thử mất mạng/điện, đường hạt bẩn, và quy trình rửa; lịch cục bộ là phương án sản phẩm về sau, phải tránh xả trùng với Node-RED. |
| [Catit PIXI, trang tiếng Đức](https://www.catit.com/de/produkte/catit-pixi-smart-futterautomat/) | Hãng có cơ cấu chia phần/khắc phục kẹt, nắp kín và chén tháo rửa. | Cửa servo mở theo thời gian chỉ là baseline; cần cân thật để biết lượng đã rơi và thử tải hạt đầy. |
| [ĐH Copenhagen, Đan Mạch](https://animalethics.ku.dk/companion-animals/behavior/dealing-with-annoying-cats/) | Nghiên cứu hành vi về dụng cụ kiếm ăn/puzzle và trò chơi ở mèo; không cho phép kết luận puzzle feeder luôn tốt hơn đồ chơi. | Khay puzzle/ăn chậm tháo rời có thể là nhánh tùy chọn, chỉ dùng sau khi mèo chấp nhận và không cản trở ăn. |
| [Dyrenes Beskyttelse, Đan Mạch](https://www.dyrenesbeskyttelse.dk/familiedyr/pasningsvejledninger/kat/kat) | Tài liệu chăm sóc mèo nêu nhu cầu môi trường ăn phù hợp trong nhà nhiều mèo. | Thử mèo thực tế và vị trí chén; một chén/cân chỉ cho dữ liệu tổng. |

**Kết luận về tính mới:** Lịch ăn, HC-SR04, cân chén, RFID, chống đầy, chống kẹt và app đều có tiền lệ. Đồ án có thể có **đổi mới cấp thiết kế/triển khai được kiểm chứng**: điều khiển theo phản hồi khối lượng chén, có phân biệt số đo chắc chắn và không chắc chắn, hoãn cữ trong hạn, không cộng dồn cữ bị bỏ qua, xác nhận gram thật đã rơi và công bố lý do từ chối/cảnh báo. Chỉ gọi đây là kết quả của MyPet khi đã triển khai và đo được; chưa nhận là phát minh mới toàn cầu hay sản phẩm đã chứng minh an toàn.

### Câu trình bày đề xuất cho báo cáo

> Nhóm đề xuất cơ chế cấp hạt có phản hồi: lịch tạo yêu cầu theo khẩu phần, cân chén kiểm tra hạt tồn và xác nhận khối lượng thật đã cấp, cảm biến thùng cảnh báo gần cạn; hệ thống hoãn/bỏ qua cữ có giới hạn, không tự xả bù và ghi rõ trạng thái lỗi. Nhóm đối chiếu với cách mở servo theo thời gian bằng các thử nghiệm trên hạt, chén và cơ cấu thật.

Đây là **mục tiêu thiết kế**, chưa phải chức năng hoặc kết quả đã đạt. Rubric gốc không có hàng điểm riêng cho “ý tưởng mới”; những điểm có thể chứng minh cho rubric nằm ở Automation/Control, Demo/độ ổn định và phần cứng bonus. Xem [workbook giảng viên](../references/Danh_sach_58_de_tai_IoT_Ke_hoach_10_tuan_60h.xlsx), sheet `Rubric 100 điểm`.

## Bản sửa đổi sau góp ý thầy — quyết định tạm thời

| Hạng mục | Trước góp ý | Phương án mới để kiểm chứng | Trạng thái |
|---|---|---|---|
| Đo thùng hạt | Một HC-SR04 suy ra `%` chiều cao | Một HC-SR04 làm baseline, so với gram thật ở mặt hạt nghiêng/lõm; cân cả thùng hoặc thêm điểm đo chỉ khi dữ liệu yêu cầu | Chưa thử hạt thật |
| Bộ điều khiển | ESP32 DevKit | **Giữ ESP32**, không chuyển ESP8266; nêu ESP8266 là phương án so sánh chi phí theo gợi ý của thầy | Đã chốt |
| Hẹn giờ | Có trong thiết kế Node-RED | Giờ + gram/cữ + hạn mức ngày, lệnh có ID và kết quả; mọi nguồn lệnh qua cùng kiểm tra | Chưa triển khai Node-RED |
| Tránh thức ăn tích tụ | Chưa đo chén | Đề xuất load cell + HX711 dưới chén; hoãn có hạn, báo chủ, không cộng dồn; đo khối lượng sau xả để kiểm chứng | Chưa lắp cân |
| Cơ khí cho mèo | Chén nằm sâu dưới thân trong ảnh | Dời chén ra trước, thùng/hộp sau; mockup 1:1 thử với mèo lớn, chống lật và bảo vệ cửa xả | Chưa có bản vẽ kích thước |
| Ngoại hình | Bo/dây lộ trong ảnh | Khoang mạch khô, nắp bảo trì, đường dây kín; phần tiếp xúc hạt/chén tháo rửa | Chưa thiết kế vỏ |
| Dung tích | Thùng minh họa nhỏ | **Mục tiêu chứa 2–2,5 kg**; đo mật độ loại hạt thật và gram/ngày để ra kích thước, kiểm tra tải cao nhất | Đã chốt khối lượng mục tiêu; chưa chốt thể tích/kích thước |
| Mục tiêu sáng tạo | Không định nghĩa rõ | Cơ chế phản hồi, xử lý lỗi minh bạch và phép so sánh định lượng với baseline | Chưa kiểm chứng |

## Việc tiếp theo và bằng chứng cần tạo

1. **Nhánh đồ án bắt buộc:** bổ sung video hoặc phép đo độc lập cho servo ở S1 theo [review hiện tại](../.agent/tasks/iot-pet-feeder/REVIEW.md); sau đó làm firmware W3, MQTT hai chiều và Node-RED Scheduler theo task packet. Giữ được simulation và bốn tầng trước khi coi phần cứng bonus là hoàn thành.
2. **Nhánh khảo sát cơ khí song song:** dựng phễu/chén bằng vật liệu rẻ ở kích thước 1:1, dùng đúng loại hạt nhà nuôi; cân gram bằng cân bếp trước. Ghi ba mức thùng × ba dạng mặt hạt × tối thiểu ba lần lặp (27 quan sát) cho HC-SR04, kèm tải hạt đầy/gần cạn cho cửa xả. Đây là đề xuất thí nghiệm, không phải tiêu chuẩn hay kết quả đã chạy.
3. **Chốt thí nghiệm sáng tạo:** so sánh hai cách trên cùng hạt và cơ cấu: A = servo mở cố định theo thời gian; B = xả ngắn, chờ ổn định, cân chén và quyết định bước tiếp theo. Ghi gram mục tiêu/thật, sai số tuyệt đối, số lần không ra hạt, số lần chén vượt ngưỡng, số cữ bị hoãn nhầm. Không tuyên bố B tốt hơn trước khi có dữ liệu.
4. **Sau số liệu:** chốt thể tích và kích thước cho mục tiêu 2–2,5 kg, clearance cho mèo, loại cửa xả, cảm biến và BOM thực tế. Chỉ lúc đó quyết định có cần thêm HC-SR04/cân kho. Giữ ESP32. Nếu mở rộng hướng sản phẩm, kiểm tra thêm mất mạng/điện, chân mèo gần cửa, chén tháo ra, vệ sinh, chống lật và độ tươi của hạt.

## Quyết định bước Wokwi V2 sau cập nhật của người dùng

[Wokwi có linh kiện `wokwi-hx711`](https://docs.wokwi.com/parts/wokwi-hx711), hỗ trợ loại mô phỏng `5kg` và điều khiển `load` theo đơn vị **kg** trong Automation Scenarios. Đây là dữ liệu mô phỏng đưa vào HX711; servo quay không tự làm số cân tăng. Wokwi dùng để kiểm tra quyết định của firmware, còn gram hạt thực cấp phải đo bằng cơ cấu thật. `type: 5kg` trong Wokwi không tự xác định tải trọng phù hợp của load cell thật dưới chén.

**Đề xuất triển khai tiếp theo:** giữ nguyên snapshot W2; tạo phiên bản W3/V2 riêng với ESP32 + HC-SR04 + FEED/FAULT + servo và thêm một HX711 dưới chén. Trước khi nối thêm dây, chốt telemetry `bowlGrams`, `bowlValid` và kết quả lệnh `FEED_ACCEPTED`, `SKIPPED_LEFTOVER`, `REJECTED_SCALE_INVALID`. Bước đầu chỉ cần kiểm tra hạt còn trong chén rồi cho phép/từ chối xả; hiệu chuẩn gram/xả từng bước và hoãn theo thời hạn là slice tiếp theo. Không thêm màn hình, RFID hoặc 2–3 HC-SR04 vào V2 này.

Ca W3/V2 cần thể hiện trong mô phỏng: chén rỗng được xả một chu kỳ; chén trên ngưỡng thì không xả; cân không sẵn sàng thì báo lỗi; nút FEED nhấn giữ không lặp; FAULT vẫn chặn xả; thay đổi tải mô phỏng từ thấp lên cao giữa các lần chạy. Ngưỡng gram cụ thể phải lấy từ khẩu phần/chén thử thật, không dùng ngưỡng sản phẩm thương mại làm số mặc định cho MyPet.

**Khi mua HX711 thật:** sơ đồ điện phụ thuộc đúng breakout được mua. [SparkFun](https://learn.sparkfun.com/tutorials/load-cell-amplifier-hx711-breakout-hookup-guide/all?print=1) phân biệt nguồn tương tự VCC và mức logic VDD trên board của họ; ESP32 dùng logic 3,3 V nên phải kiểm tra mức DOUT và nguồn của module cụ thể trước khi nối. Sơ đồ Wokwi không thay thế kiểm tra điện áp thật.

**Ngoài phạm vi bản đầu:** nhận diện từng mèo bằng RFID, camera/AI, tự chẩn đoán bệnh, bảo đảm máy chạy không giám sát dài ngày. Đây là hướng nghiên cứu tương lai nếu nhóm có thời gian và bằng chứng cần thiết.
