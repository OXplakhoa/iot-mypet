# Grill RISK-01/02 — “Servo khỏe hơn sẽ giải quyết kẹt hạt?”

**Ngày:** 27/09/2026. **Trạng thái:** phân tích/đề xuất để người dùng chuyển cho control; **không** phải quyết định mua hoặc kết quả thử phần cứng. Phạm vi: một thùng 2–2,5 kg hạt khô, một cửa xả, một chén, dùng thử có theo dõi; giữ ESP32. RISK-03 (lịch/mất mạng) không phải lý do chọn motor: bản đầu dùng Node-RED, bỏ cữ lỡ, không xả bù. Xem [SOURCE_OF_TRUTH](../SOURCE_OF_TRUTH.md), [TASK](../.agent/tasks/iot-pet-feeder/TASK.md), [STATUS](../.agent/tasks/iot-pet-feeder/STATUS.md), [REVIEW](../.agent/tasks/iot-pet-feeder/REVIEW.md) và [ghi chú sau góp ý thầy](PHAN_TICH_GOI_Y_SAU_BAO_CAO_2026-09-27.md).

## Giả thuyết cần bác bỏ trước khi mua

**H:** Cửa không mở/đóng hết vì servo thiếu mô-men **khi điện áp ngay tại servo vẫn đúng dải vận hành và hạt/đường xả không khóa cứng**; thay servo có mô-men thích hợp, cùng hình học, sẽ cải thiện. Đây là giả thuyết có điều kiện, không suy ra từ Wokwi. [TowerPro MG996R chính hãng][towerpro] công bố *stall torque* 9,4 kg·cm tại 4,8 V, 11 kg·cm tại 6 V, *stall current* 1,4 A, dải hoạt động 4,8–6,6 V. Stall torque không phải mô-men làm việc liên tục, không cho biết lực ở mép cửa nếu chưa biết tay đòn/góc/linkage; servo trong BOM chưa xác thực chính hãng hay cùng thông số. Càng tăng lực ở mép cửa bị kẹp, nguy cơ nghiền hạt, kẹt cứng, nóng servo hoặc gây thương tích càng lớn.

| Dấu hiệu tại mẫu cơ khí thật (quan sát đồng thời cửa, đường hạt và điện áp) | Phân biệt bằng phép thử ngắn | Hướng xử lý **nếu** xác nhận |
|---|---|---|
| Servo quay không tới góc, rung/khựng; cửa kẹt cả khi không có hạt | Thử cửa **rỗng**, cắt điện rồi kiểm tra cọ xát/tay đòn/điểm chặn; quay video góc thực, không lấy log `ACTION completed` thay vị trí | Sửa gá, hành trình, ma sát trước; nếu tải vẫn quá lớn với nguồn ổn mới so mô-men. |
| Servo yếu đúng lúc kéo tải, ESP32 reset/đèn chập chờn; điện áp rơi | Đo tại đầu adapter, **ngay chân +/− servo**, và **3,3 V/GND trên bo** khi cửa kéo tải và khi Wi-Fi hoạt động; đối chiếu từng điểm | Nguồn/dây/jack/nhánh ổn áp trước servo: adapter rơi thì thử nguồn phù hợp; adapter ổn nhưng đầu servo rơi thì sửa dây/đầu nối/đường phân phối; 5 V ổn nhưng 3,3 V rơi thì xem nhánh ESP32/ổn áp. Chung GND, không cấp servo qua chân 3,3 V/đường nguồn mỏng của bo. |
| Cửa mở đủ nhưng không có hạt ngay trên miệng phễu; đôi khi gõ thì rơi | Thùng trong/cửa quan sát: xác định **cầu hạt phía trên cửa** hay hạt bám thành/tạo kênh; tháo nguồn trước khi gỡ; thử mặt hạt ở hai mức tải | Sửa góc/vật liệu thành, tiết diện cổ phễu, chống ẩm/vụn; servo khỏe hơn không phá cầu ở phía trên. [Jenike & Johanson][jenike] phân biệt cầu do hạt đan nhau hoặc kết dính và hiện tượng kênh chảy. |
| Cửa mở/đóng khó ở mép, có hạt vỡ/kẹp, đóng xong vẫn rò | Video cận mép và hạt sau mỗi chu kỳ; thử không hạt rồi đúng hạt lớn/dẹt; xác nhận cửa đóng **thật**, không dựa vào góc đặt | Tăng khoảng hở hợp lý, đổi mép/kết cấu cửa để không cắt hạt; không dùng mô-men lớn để ép đóng. |
| Cửa mở đủ, phễu có dòng nhưng chén trống/ít; ống dẫn còn hạt | Dùng đoạn ống quan sát/tháo rời, cân hạt trước và sau ống, kiểm tra bẻ góc, cặn, miệng ra | Rút ngắn/làm thoáng ống, tránh chỗ đọng; đổi servo không xử lý tắc **sau cửa**. |
| Chỉ kẹt ở một lô hạt, có hạt dẹt/lớn, vụn hoặc ẩm | Đo ba chiều các hạt lớn nhất, ghi loại/lô và độ khô; phân loại vụn/hạt vỡ; thử cùng cơ cấu và cùng tải | Chỉnh tiết diện/vệ sinh/giữ khô hoặc giới hạn loại hạt tương thích; không bê giới hạn kích cỡ hãng khác sang MyPet. [Catit][catit] nêu mức tương thích **sản phẩm của họ** đến 9 mm, không phải chuẩn chung. |

Các ca có thể đồng thời xảy ra: nguồn yếu **và** hình học kẹp hạt; thấy nguồn sụt không có nghĩa đã loại trừ kẹt mép. Adapter dự toán **5 V 3 A chưa được đo**: nhãn 3 A không chứng minh đủ hoặc thiếu vì còn xung tải, sụt dây/jack và ổn áp ESP32. [Espressif][espressif] khuyến nghị nguồn chip 3,3 V có khả năng ít nhất 500 mA và cảnh báo xung RF có thể làm sụt rail; con số này **không phải** phép đo tổng của bo + servo.

## So ba cơ cấu, không chốt thay

Chi phí bên dưới là **tương đối cho mẫu tự làm**, không phải báo giá, BOM hay hứa vừa 500.000đ. Cả ba cần đường hạt kín với tay/chân mèo, đầu ra không thò tới cơ cấu chuyển động, khoang mạch khô, chén/đường hạt tháo vệ sinh và thử chống lật ở tải đầy.

| Tiêu chí | Cửa trượt/lật kéo bởi servo hiện tại | Bánh chia ngăn quay (rotor/impeller) | Băng tải chia phần (conveyor) |
|---|---|---|---|
| Chi phí/công | Thấp nhất **nếu** tái dùng servo, phễu và gá; cửa cắt đúng mép và chặn hành trình vẫn tốn công | Cao hơn: bánh, buồng, motor/hộp số và gá đồng tâm; chế tạo khe hở khó | Cao nhất trong ba phương án tự làm: băng tải/truyền động/vỏ kín và nhiều điểm gá; cần xác minh chi phí bằng giỏ hàng thực |
| Điểm kẹt/kiểm tra | Mép cửa cắt hạt, cầu ở cổ phễu và tắc ống độc lập nhau; quan sát được nếu có cửa kiểm tra | Kẹt ở tiếp giáp ngăn/vách quét hoặc cầu phía trên; [Catit PIXI][catit] dùng 5 ngăn, vách quét mềm và đảo chiều khi tắc — **ví dụ thiết kế hãng**, không chứng minh MyPet sẽ hết kẹt | Hạt kẹp ở băng tải/vỏ hoặc rơi kẹt cuối băng; [PetSafe Simply Feed][petsafe] là ví dụ hệ conveyor, không bảo đảm cơ cấu tự làm chạy với hạt này |
| Vệ sinh | Cửa/phễu đơn giản nhất nếu tháo được; khe sát mép dễ giữ bụi dầu | Ngăn/vách/nắp cần tháo để lau; chú ý chỗ vụn lọt ổ trục | Nhiều bề mặt/khe; PetSafe hướng dẫn **rửa tay băng tải**, còn chén/nắp/phễu có thể cho máy rửa — không suy ra mọi băng tải đều rửa máy được [PetSafe][petsafe] |
| An toàn chân mèo | Dễ gây kẹp ở mép nếu chân chạm được; đặt cửa sâu trong vỏ và ngắt điện trước bảo trì | Vùng quay có khe cuốn; che chắn chắc và không cho mèo tiếp cận | Nhiều khe cuốn; che chắn toàn bộ truyền động và miệng lấy hạt |
| Định lượng | Thời gian mở chỉ cho lượng *xấp xỉ* phụ thuộc tải/mặt hạt/kích thước; cân chén sau xả để xác nhận gram | Đếm ngăn/vòng cho lượng thể tích định danh; gram/ngăn thay theo hạt/độ đầy, phải cân hiệu chuẩn | Điều khiển thời gian/quãng chạy để cấp thể tích; PetSafe công bố khẩu phần **1/8–4 cup** cho sản phẩm của họ, không phải gram MyPet [PetSafe][petsafe]. Cần cân gram sau xả |

**Khuyến nghị có điều kiện:** Giữ cửa servo làm baseline rẻ để đo trước; nếu kẹp mép/rò dai dẳng mặc dù đã sửa hình học, so mẫu rotor tháo rửa được trên **cùng hạt và cùng phép cân**. Chỉ cân nhắc conveyor khi rotor/cửa đều không đạt và nhóm có thời gian, tiền, phương án vệ sinh/che chắn. Không tuyên bố rotor/conveyor luôn chống kẹt; không mua/đổi cơ cấu trong tài liệu này.

## Phép thử tối thiểu trước quyết định (đề xuất, chưa chạy)

1. **Lấy mẫu hạt:** dùng **đúng nhãn, loại và lô hạt người dùng sẽ đo**, ghi ảnh thước của hạt lớn/dẹt (dài × rộng × dày), vụn và tình trạng khô/ẩm; cân 1 thể tích đong để tính lít/kg cho thùng mục tiêu 2–2,5 kg. Không suy thể tích từ một mẫu hãng khác.
2. **Dựng mẫu cửa 1:1:** cố định góc servo/hành trình, kích thước cổ phễu, ống dẫn, chén; che cơ cấu khỏi chân mèo. Thử cửa rỗng vài chu kỳ, quay video đối chiếu góc/cửa thực, kiểm tra không va chạm trước khi thêm hạt.
3. **Chạy ma trận hai mức:** ở **gần rỗng nhưng vẫn còn đủ hạt để cấp nhiều lượt**, và **2–2,5 kg** (ưu tiên thử đầu dải 2,5 kg), chạy thử tối thiểu **10 lượt liên tiếp/mức** với cùng lệnh mở và nguồn; bổ sung hạt để giữ mức gần đầy nếu cần, ghi trước/sau mỗi lượt. Đây là cỡ mẫu sàng lọc đề xuất, **không** là xác nhận độ tin cậy lâu dài. Ghi gram vào chén bằng cân độc lập, góc/cửa thực, rò sau đóng, hạt kẹp/nghiền, số lần không có hạt và vị trí tắc; ghi biến động giữa lượt, không chỉ trung bình. Nếu kẹt: **dừng, cắt nguồn trước khi tháo**, chụp vị trí kẹt rồi thử lại có kiểm soát, không ép motor đang stall.
4. **Đo điện ngay khi kéo tải:** dùng đồng hồ số DC hoặc logger đo **trực tiếp giữa + và GND ở giắc servo** trong mở/đóng với hạt, lặp lại tại đầu adapter và 3,3 V/GND trên bo ESP32; ghi giá trị thấp nhất (MIN/MAX nếu máy đủ nhanh), trạng thái Wi-Fi, servo rung/nóng, reset/brownout. Nếu nghi xung ngắn mà đồng hồ bỏ lỡ, dùng oscilloscope/logger phù hợp (que mass đúng GND, không chập chân), không kết luận “không sụt” từ một số đo tĩnh. Có thể đo dòng bằng dụng cụ/đầu dò phù hợp **nối đúng cách**, không đặt ampe kế trực tiếp ngang hai cực nguồn. So với **dải của đúng servo và thông số đúng bo/ổn áp được lắp**, không dùng nhãn adapter một mình để kết luận.
5. **Khoanh vùng khi trượt:** nếu thiếu hạt mà cửa vẫn mở đủ, quan sát trên cổ phễu và ống; nếu cửa không mở đủ, lặp với cửa rỗng và với hạt, giữ cùng nguồn rồi so sánh điện áp ở adapter/servo/3,3 V. Chỉ thay **một yếu tố** mỗi lần: sửa jack/dây/nguồn, sửa mép/ống, hoặc thử servo khác. Sau sửa chạy lại hai mức tải và kiểm rò/vệ sinh/an toàn.

**Dấu hiệu ra quyết định:**

- **Giữ servo hiện có:** cửa thực mở/đóng kín ổn định ở cả hai mức, không nghiền/rò/kẹt, gram/lượt nằm trong **dung sai người dùng chấp nhận**; rail tại servo/ESP32 ổn theo thông số của linh kiện thật và không reset. Không có dung sai gram đã chốt nên chưa thể tuyên bố đạt.
- **Sửa nguồn/dây/đầu nối trước:** adapter sụt khi kéo tải, **hoặc** adapter ổn nhưng điện áp ở servo rơi, **hoặc** 3,3 V trên bo sụt/reset. Đối chiếu 5 V ở adapter và ngay giắc servo để phân biệt nguồn với đường dây; thử thay bằng nguồn/dây phù hợp có kiểm soát, rồi chạy lại. Không cắt chi phí nguồn, dây, jack để ép BOM 500.000đ (D-09).
- **Chỉ cân nhắc servo khỏe hơn:** với cửa/phễu không cắt hạt và ống thông, nguồn ngay servo và 3,3 V ổn, servo vẫn không tới góc dưới tải nhưng tới góc khi cửa rỗng; xác minh tay đòn/lực cần thiết, yêu cầu dòng nguồn và tránh stall kéo dài. Nếu kẹt tại mép hoặc cầu/ống dù góc mở đúng, đổi servo **không** phải lời giải.
- **Đổi hình học hoặc thử rotor/conveyor:** cửa đạt góc mà vẫn cầu hạt/tắc ống, hoặc liên tục kẹp/nghiền/rò, hoặc sai số gram vượt dung sai sau hiệu chỉnh hợp lý. Cân chén (HX711 nếu lắp thật và hiệu chuẩn) có thể xác nhận chênh khối lượng, **không** thay kiểm tra an toàn cửa hay giải được mọi dạng tắc. Wokwi W2 chỉ chứng minh điều khiển mô phỏng; chưa đo điện, hạt, gram hoặc chuyển động cơ khí thật.

## Câu hỏi chỉ người dùng mới trả lời được — frontier vòng 1

❓ **Q1 — Hạt đích**: Nhãn/loại hạt khô thực tế sẽ dùng, kích thước lớn/dẹt/vụn và tình trạng khô của lô hạt nào? Người dùng có thể cung cấp mẫu, ảnh cạnh thước và số liệu thể tích–khối lượng không?

➡️ **Khuyến nghị:** thử đúng lô sẽ dùng; chưa ghi giới hạn kích thước MyPet trước phép đo.

---

❓ **Q2 — Mục tiêu khẩu phần và dung sai**: Bao nhiêu gram/cữ, độ lệch gram tối đa chấp nhận được, và có chấp nhận việc dừng/báo người nuôi ngay khi nghi kẹt trong bản dùng thử có theo dõi không?

➡️ **Khuyến nghị:** đặt mục tiêu/dung sai theo mèo và tư vấn thú y nếu là khẩu phần y khoa; ưu tiên dừng, báo và kiểm tra trực tiếp, không tự lặp xả để bù.

---

❓ **Q3 — Dụng cụ và mức can thiệp**: Nhóm đã có mẫu cơ khí 1:1, đúng servo/adapter/dây dự kiến, cân bếp, đồng hồ đo DC và khả năng quay video cửa/đường hạt chưa; nếu chưa, nhóm có thể mượn các dụng cụ nào để đo an toàn?

➡️ **Khuyến nghị:** ưu tiên mượn cân + đồng hồ trước khi mua servo/cơ cấu; số đo nguồn chỉ có ý nghĩa trên mạch thực sẽ dùng.

**Frontier vòng sau, chưa hỏi chốt:** sau khi Q1–Q3 và bảng thử có kết quả mới chọn dung sai/quy tắc so rotor hay quyết định mua servo/nguồn; control ghi quyết định khi người dùng xác nhận. Không dùng tài liệu này để tự chốt.

## Cập nhật sau trả lời người dùng (27/09) — chưa chốt khẩu phần hay mua đồ

- Người dùng nêu **Catsrang bao 5 kg** đang cho mèo ăn, hiện **không có mẫu hạt để đo**. File ảnh được gửi là **ảnh màn hình Neo4j Browser với đồ thị Khách–Sản phẩm**, không phải bao hạt; vì vậy chưa xác định được công thức Catsrang, kcal/kg, cỡ hạt hay hướng dẫn trên nhãn. [Trang Catsrang của nhà sản xuất Daejoo][daejoo] có nhiều dòng; 5 kg là **khối lượng bao**, không phải cân nặng mèo hay khẩu phần. Không suy kích thước hạt/dung tích thùng từ tên thương hiệu.
- Người dùng chưa mua mẫu cơ khí, servo, nguồn, cân hay đồng hồ. Không cần mua đồng hồ vạn năng trước khi biết mạch thật; mượn/đặt cân phù hợp và đồng hồ DC khi có kế hoạch thử, kiểm tra que đo/đồng hồ an toàn. Tuyệt đối không dùng đồng hồ ở thang dòng nối ngang hai cực adapter. Không tự đặt hàng.
- **Cập nhật 4 mèo, chủ yếu 3 con (2 × 5 kg, 1 × 2–3 kg):** *sửa lại ví dụ một mèo ở bản trước*. **20 g ±2 g chỉ là bài thử khối lượng của MỘT lần kích cơ cấu trên bàn thử, không phải lượng có sẵn trong chén, gram/cữ cho ba mèo hay khẩu phần ngày.** Mốc 20 g đủ lớn để cân rõ sai lệch nhưng đủ nhỏ để lộ độ lặp lại; ±2 g = 10% là **mục tiêu đo cơ khí tự đặt để so mẫu**, không phải khuyến cáo thú y/chứng minh máy đạt. Sai số lặp lại qua nhiều lần cũng phải cộng/đo theo ngày. [WSAVA][wsava] chỉ đưa dải tham khảo cho *mèo trưởng thành khỏe mạnh, thể trạng lý tưởng*: mỗi mèo 5 kg 250–290 kcal/ngày, 2–3 kg 160–210 kcal/ngày; **ba con cộng khoảng 660–790 kcal/ngày** nếu đều đủ điều kiện đó, chưa tính con thứ tư, thức ăn khác, thể trạng, tuổi và khác biệt tiếp cận chén. Không thể chốt gram vì chưa xác thực kcal/kg trên bao. Một chén chung **không** xác nhận từng con nhận khẩu phần; đừng lấy 20 g x 3 cữ = 60 g/ngày để nuôi ba mèo.
- **Không dùng công tắc kiểu `bowlGrams < T => xả nguyên phần cố định`**: nếu T là mục tiêu lượng chén do người dùng chốt sau này, 19,9 g ở ngay dưới T=20 sẽ không được cộng thêm nguyên 20 g. Về nguyên tắc, đo cân ổn định rồi xét **thiếu hụt** `max(0, T − bowlGrams)` cùng giới hạn cữ/ngày và tính khả năng định lượng thực tế; ví dụ *minh họa toán học* T=20, chén 17 g thì thiếu 3 g, **không** thiếu 20 g. Nhưng **T=20 không phải mục tiêu chén cho ba mèo**. Sai số cân/dao động cần vùng dung sai và kiểm tra lại; nếu cơ cấu không cấp đáng tin cậy phần nhỏ thì không ép máy lặp vô hạn, báo/kiểm tra trực tiếp và chỉ hiệu chỉnh sau thử thật. Nếu chén không còn hạt mà lần xả thất bại, cảm biến lỗi, laptop tắt hay cữ bị lỡ thì báo ngay để người nuôi kiểm tra/cho ăn thủ công; không suy rằng từng mèo đã ăn, cũng không tự bù cữ lỡ (D-10). [Cornell][cornell] cảnh báo mèo trưởng thành không ăn khoảng 24 giờ có thể gặp hậu quả nghiêm trọng; **không** được chờ tới 24 giờ mới cảnh báo. Một con đi chơi ngoài có thể ăn nơi khác; chén chung không thể đo nó ăn gì.
- **Phân biệt 2 ngưỡng:** ±2 g ở trên là dung sai **lượng máy cấp/chén mục tiêu để thử máy**, không phải mức báo đói; ngưỡng quan tâm ăn uống phải dựa trên lịch sử lượng hạt thực sự biến mất khỏi chén, quan sát mèo (một chén nhiều mèo không phân biệt cá thể), và báo khi lỡ cữ/không xác nhận ra hạt. W3/V2 mới ở mức đề xuất kiểm tra hạt tồn bằng cân mô phỏng, **chưa** có điều khiển bù thiếu hụt hay đo hạt thật.

**Vòng kế:** người dùng đã xác nhận 4 con (chủ yếu 3 con: hai con 5 kg và một con 2–3 kg), chỉ làm hạt khô trước, chấp nhận 20 g ±2 g là *mốc kiểm thử kỹ thuật có lý do*, **chưa** mua phần cứng và sẽ đo/cho thông tin tiếp khi về nhà. Link người dùng gửi [FagoPet Catsrang 5 kg][fagopet] ghi “Catsrang All Life Stage” của Daejoo, nhưng là **cửa hàng**, không thay nhãn bao/nguồn hãng để xác thực năng lượng/cỡ hạt. Còn cần tuổi, thể trạng, tình trạng sức khỏe, lượng hạt ăn thực tế, vị trí và quyền tiếp cận chén của con thứ tư, ảnh bảng năng lượng/hướng dẫn của đúng bao, hạt lớn nhất và thể tích/kg khi tiện đo; sau đó mới đề xuất gram/cữ và mức cảnh báo. Không chốt giải pháp phân khẩu phần từng con bằng một chén.

### Kiểm chứng nguồn Catsrang qua subagent — phạm vi chỉ là tìm tài liệu

- [Trang FagoPet người dùng chỉ định][fagopet] có tên **Catsrang All Life Stage**, Dae Joo, bao 5 kg, viên nâu, quảng cáo cho mèo >3 tháng; **không công bố kcal/kg, bảng gram/ngày hay kích thước hạt**. Đây là lời cửa hàng mô tả sản phẩm, không phải phép đo trên bao của người dùng.
- [Trang Catsrang của Daejoo][daejoo] xác nhận nhà sản xuất có thương hiệu Catsrang; chi tiết bảng sản phẩm không trích xuất được qua trình đọc web. Subagent không tìm được **nguồn hãng có thể xác minh trực tiếp** cho kcal/kg, hướng dẫn ăn hay cỡ hạt của đúng dòng/đúng thị trường. Các số 3.375/3.495 kcal/kg và 8–12 mm xuất hiện ở những nguồn thứ cấp/biến thể khác nhau **không được phép dùng làm thông số MyPet**; bảng protein/chất béo của nguồn bán lẻ cũng mâu thuẫn với ảnh đọc nhãn của bên thứ ba. Không lấy kích thước xấp xỉ bên thứ ba làm tiết diện cổ phễu/ống hoặc chốt mua cơ cấu.
- **Tiêu chí đủ cho thiết kế tiếp:** ảnh nhãn bao thực tế (tên biến thể, kcal/kg hoặc kcal/100 g, khuyến cáo hãng và lô/nhập khẩu nếu có) + ảnh thước đo nhiều hạt đại diện và hạt lớn/dẹt nhất, thể tích–khối lượng mẫu. Chưa có thì tiếp tục W3/V2 **chỉ như mô phỏng điều khiển**; không đặt khẩu phần thật và không khẳng định chống kẹt. Tài liệu subagent là khảo sát nguồn, **không phải thử hạt/mèo, đo điện hay bằng chứng cơ cấu**.

## Nguồn sơ cấp và ranh giới

- [Daejoo Catsrang — nhà sản xuất][daejoo]: nhận diện thương hiệu/dòng sản phẩm; chưa xác nhận biến thể bao 5 kg của người dùng.
- [WSAVA — năng lượng mèo trưởng thành khỏe mạnh][wsava]: dải tham khảo theo cân nặng/thể trạng; không phải khẩu phần riêng cho mọi mèo.
- [Cornell Feline Health Center — mất ăn][cornell]: rủi ro lâm sàng cần liên hệ thú y; không phải thuật toán tự động cấp bù.

- [TowerPro MG996R — thông số hãng][towerpro]: dải điện áp, stall torque/current **chỉ cho hàng hãng**, không xác minh chiếc nhóm mua.
- [Espressif ESP32 Schematic Checklist][espressif]: thiết kế rail chip 3,3 V và lưu ý xung RF; không dự báo điện áp bo MyPet ở thực địa.
- [Jenike & Johanson — Arching/Ratholing][jenike]: cơ chế dòng hạt trong phễu; kiến thức nguyên lý, không phải thí nghiệm trên hạt của nhóm.
- [Catit PIXI Smart Feeder][catit]: hãng mô tả rotor, vách quét, đảo chiều và giới hạn hạt cho sản phẩm hãng; không chuyển thông số/tuyên bố hiệu quả sang MyPet.
- [PetSafe Healthy Pet Simply Feed][petsafe]: hãng mô tả conveyor, phần chia theo cup và hướng dẫn vệ sinh; không chứng minh chi phí/kết quả prototype.

[towerpro]: https://towerpro.com.tw/product/mg996r/
[espressif]: https://docs.espressif.com/projects/esp-hardware-design-guidelines/en/latest/esp32/schematic-checklist.html
[jenike]: https://jenike.com/solutions/solve-or-prevent-poor-flow/
[catit]: https://www.catit.com/products/catit-pixi-smart-feeder/
[petsafe]: https://www.petsafe.com/p/healthy-pet-simply-feed/PFD00-14574/
[daejoo]: https://daejoo.imweb.me/brand-catsrang
[wsava]: https://wsava.org/wp-content/uploads/2020/07/Calorie-Needs-for-Healthy-Adult-Cats-updated-July-2020.pdf
[cornell]: https://www.vet.cornell.edu/departments-centers-and-institutes/cornell-feline-health-center/health-information/feline-health-topics/anorexia
[fagopet]: https://fagopet.vn/san-pham/thuc-an-hat-cho-meo-catsrang-5kg/
