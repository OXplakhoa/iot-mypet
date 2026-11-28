# Kịch bản thuyết trình Tổng quan về IoT – 34 trang Canva

Tài liệu này bám theo đúng thứ tự 34 trang trong bản Canva `DAHUPM23PLo`. Mỗi trang gồm phần **LIẾC NHANH** để nhìn trên điện thoại, phần **LỜI NÓI**, câu **CHUYỂN TRANG**, và một số **TƯƠNG TÁC TÙY CHỌN**. Các con số về khoảng cách, tốc độ, giá thành và mức tiết kiệm nên giới thiệu là số liệu minh họa trên slide vì kết quả thực tế phụ thuộc thiết bị và môi trường triển khai.

## Bản đồ nội dung để nhớ nhanh

1. Kiến trúc IoT tổng quát
2. Ba tầng: nhận thức, mạng, ứng dụng
3. Phần cứng và phần mềm IoT
4. Arduino, ESP32, Raspberry Pi
5. So sánh ba nền tảng phần cứng
6. Vai trò và cấu tạo module cảm biến
7. Các cảm biến phổ biến
8. Thiết bị IoT đeo được
9. Tổng quan truyền thông IoT
10. Wi-Fi, BLE, ZigBee
11. Thread, Z-Wave, NFC
12. LoRaWAN, NB-IoT, Sigfox
13. LTE-M và 5G IoT
14. MQTT, HTTP/REST, CoAP
15. WebSocket và AMQP
16. Vai trò phân tích dữ liệu
17. Mô tả, dự đoán, đề xuất
18. Cloud và Edge Computing
19. Các nền tảng cloud IoT
20. ThingsBoard, Node-RED, Blynk
21. Tổng quan ứng dụng IoT
22. Y tế thông minh
23. Bán lẻ thông minh
24. Amazon Go
25. Gương AR và giỏ hàng thông minh
26. Tòa nhà thông minh
27. Nhà thông minh
28. Nông nghiệp thông minh
29. Tiện ích thông minh
30. Giao thông thông minh
31. IoT công nghiệp
32. Sản phẩm IoT thương mại
33. Thách thức bảo mật
34. Kết luận và cảm ơn

---

## Trang 1 – Tổng quan kiến trúc hệ thống IoT

**LIẾC NHANH**

- Cảm biến thu dữ liệu
- Mạng truyền dữ liệu
- Edge/cloud xử lý dữ liệu
- Ứng dụng đưa kết quả đến người dùng
- Bảo mật cần xuyên suốt hệ thống

**LỜI NÓI**

“Ở phần này, nhóm em bắt đầu bằng kiến trúc tổng quát của một hệ thống Internet of Things. Một hệ thống IoT không chỉ có cảm biến hoặc một thiết bị thông minh riêng lẻ. Nó gồm nhiều thành phần nối tiếp nhau, từ thế giới thực đến ứng dụng mà người dùng nhìn thấy.

Đầu tiên, thiết bị và cảm biến thu thập dữ liệu như nhiệt độ, độ ẩm, ánh sáng hoặc chuyển động. Tiếp theo, tầng kết nối truyền dữ liệu bằng Wi-Fi, Bluetooth, ZigBee, LoRaWAN hoặc mạng di động. Dữ liệu sau đó được xử lý tại thiết bị biên hoặc trên nền tảng cloud. Cuối cùng, tầng ứng dụng trình bày kết quả và cung cấp dịch vụ cho người dùng.

Bảo mật cần xuất hiện trong toàn bộ quá trình này vì dữ liệu đi qua nhiều thiết bị và nhiều kết nối khác nhau. Điểm cần nhớ là các thành phần phải phối hợp với nhau thì mới tạo thành một hệ thống IoT hoàn chỉnh.”

**TƯƠNG TÁC TÙY CHỌN:** “Trong một chiếc smartwatch, thành phần nào thu dữ liệu và thành phần nào gửi dữ liệu sang điện thoại?” Nếu lớp im lặng: “Cảm biến thu dữ liệu, còn Bluetooth hoặc Wi-Fi hỗ trợ truyền dữ liệu.”

**CHUYỂN TRANG:** “Sau phần nhìn tổng thể, chúng ta sẽ tách hệ thống thành các tầng để hiểu rõ nhiệm vụ của từng phần.”

## Trang 2 – Kiến trúc phân tầng IoT

**LIẾC NHANH**

- Perception Layer: thu dữ liệu
- Network Layer: truyền dữ liệu
- Application Layer: xử lý và phục vụ người dùng
- Gateway nối thiết bị với cloud

**LỜI NÓI**

“Trang này trình bày kiến trúc IoT theo ba tầng chính. Tầng nhận thức, hay Perception Layer, tiếp xúc trực tiếp với môi trường. Cảm biến nhiệt độ, độ ẩm, ánh sáng, camera, RFID và GPS thuộc tầng này. Nhiệm vụ của nó là chuyển hiện tượng vật lý thành dữ liệu số.

Tầng mạng, hay Network Layer, truyền dữ liệu giữa thiết bị và các thành phần xử lý. Những công nghệ được nêu gồm Wi-Fi, Bluetooth, ZigBee và LoRa. Gateway đóng vai trò kết nối thiết bị với cloud. Khi thiết kế tầng mạng, chúng ta còn phải quan tâm đến bảo mật, băng thông và độ trễ.

Tầng ứng dụng là phần người dùng trực tiếp tiếp xúc. Tầng này xử lý, phân tích và hiển thị dữ liệu trên dashboard, cho phép quản lý thiết bị từ xa và có thể tích hợp AI hoặc Machine Learning. Các ví dụ gồm nhà thông minh, y tế và công nghiệp.”

**TƯƠNG TÁC TÙY CHỌN:** “Nếu cảm biến đo được nhiệt độ nhưng không có tầng mạng thì người dùng ở xa có xem được dữ liệu không?” Đáp án: “Không, hoặc chỉ xem được khi có một cách khác để lấy dữ liệu trực tiếp.”

**CHUYỂN TRANG:** “Để xây dựng các tầng này, chúng ta cần cả phần cứng lẫn phần mềm.”

## Trang 3 – Công nghệ IoT

**LIẾC NHANH**

- Hardware: bo mạch, cảm biến, actuator, module kết nối
- Software: hệ điều hành, cloud, phân tích, giao thức
- Hai nhóm phải phối hợp

**LỜI NÓI**

“Công nghệ IoT có thể chia thành hai nhóm lớn là phần cứng và phần mềm.

Phần cứng gồm vi điều khiển như Arduino, ESP32 và STM32; vi xử lý hoặc máy tính nhúng như Raspberry Pi và NVIDIA Jetson; các loại cảm biến; bộ truyền động như relay, động cơ, van; cùng các module kết nối Wi-Fi, Bluetooth hoặc LoRa.

Phần mềm gồm hệ điều hành nhúng như FreeRTOS, Zephyr hoặc Linux; nền tảng cloud; công cụ phân tích và trực quan hóa dữ liệu; các giao thức như MQTT, CoAP và HTTP/REST; cùng chức năng bảo mật và quản lý thiết bị từ xa.

Phần cứng giúp hệ thống cảm nhận và tác động lên môi trường. Phần mềm giúp quản lý, xử lý và khai thác dữ liệu. Một dự án IoT thực tế thường phải kết hợp cả hai nhóm.”

**TƯƠNG TÁC TÙY CHỌN:** “Theo các bạn, relay thuộc phần cứng hay phần mềm?” Đáp án: “Phần cứng, cụ thể là bộ truyền động dùng để đóng hoặc ngắt thiết bị điện.”

**CHUYỂN TRANG:** “Trước tiên, chúng ta đi sâu hơn vào ba nền tảng phần cứng quen thuộc.”

## Trang 4 – Phần cứng IoT

**LIẾC NHANH**

- Arduino: đơn giản, dễ học
- ESP32: tích hợp Wi-Fi và Bluetooth
- Raspberry Pi: máy tính mini chạy Linux

**LỜI NÓI**

“Ba nền tảng trên slide đại diện cho các mức khả năng khác nhau.

Arduino là vi điều khiển mã nguồn mở, dễ lập trình bằng C hoặc C++. Nó phù hợp với dự án đơn giản như đọc cảm biến và điều khiển thiết bị ngoại vi. Arduino có chi phí thấp và cộng đồng hỗ trợ lớn.

ESP32 cũng là vi điều khiển nhưng có khả năng xử lý mạnh hơn, đồng thời tích hợp Wi-Fi và Bluetooth. Nhờ đó, ESP32 thuận tiện cho những ứng dụng cần kết nối không dây mà vẫn quan tâm đến mức tiêu thụ điện.

Raspberry Pi là một máy tính nhúng đầy đủ hơn và có thể chạy Linux. Thiết bị hỗ trợ Python, Node-RED cùng nhiều ngôn ngữ khác. Raspberry Pi thường phù hợp khi hệ thống cần làm gateway hoặc xử lý dữ liệu phức tạp hơn.”

**TƯƠNG TÁC TÙY CHỌN:** “Trong lớp mình có ai từng dùng Arduino hoặc ESP32 chưa? Các bạn đã dùng để đọc cảm biến hay điều khiển thiết bị gì?”

**CHUYỂN TRANG:** “Trang tiếp theo sẽ so sánh trực tiếp để thấy mỗi nền tảng phù hợp với tình huống nào.”

## Trang 5 – So sánh phần cứng IoT

**LIẾC NHANH**

- Arduino: điều khiển cơ bản, rẻ, tiết kiệm điện
- ESP32: IoT kết nối mạng
- Raspberry Pi: Linux, edge, AI
- Chọn theo yêu cầu, không chọn theo độ mạnh đơn thuần

**LỜI NÓI**

“Arduino hoạt động ở mức tài nguyên thấp, với xung nhịp và bộ nhớ nhỏ hơn. Nó phù hợp cho việc đọc cảm biến cơ bản hoặc điều khiển đơn giản. Ưu điểm là dễ sử dụng, tiết kiệm năng lượng và chi phí thấp.

ESP32 có CPU mạnh hơn, RAM và flash lớn hơn, đồng thời tích hợp Wi-Fi và Bluetooth. Thiết bị hỗ trợ các giao thức phổ biến như MQTT và HTTP, nên phù hợp với hệ thống cần gửi dữ liệu qua mạng.

Raspberry Pi có CPU, RAM và hệ điều hành Linux như một máy tính mini. Nó có thể chạy Python, Node-RED và các tác vụ xử lý tại biên. Đổi lại, chi phí và mức tiêu thụ năng lượng thường cao hơn.

Các mức giá trên slide chỉ mang tính tham khảo. Khi chọn phần cứng, chúng ta cần xét yêu cầu xử lý, kết nối, năng lượng và chi phí thay vì chỉ chọn thiết bị mạnh nhất.”

**TƯƠNG TÁC TÙY CHỌN:** “Nếu cần đo nhiệt độ rồi gửi thẳng qua Wi-Fi, các bạn chọn thiết bị nào?” Đáp án gợi ý: “ESP32 vì có Wi-Fi tích hợp.”

**CHUYỂN TRANG:** “Dù dùng bo mạch nào, hệ thống vẫn cần cảm biến để quan sát môi trường.”

## Trang 6 – Cảm biến IoT

**LIẾC NHANH**

- Cảm biến là đầu vào của hệ thống
- Chuyển tín hiệu vật lý thành tín hiệu điện tử
- Module gồm nguồn, sensing và RF

**LỜI NÓI**

“Cảm biến thường được ví như mắt và tai của hệ thống IoT. Nó thu dữ liệu từ môi trường thực tế và chuyển các đại lượng vật lý thành tín hiệu điện tử để hệ thống có thể xử lý.

Một module cảm biến thường có ba phần. Phần quản lý năng lượng cung cấp nguồn và duy trì hoạt động. Sensing module trực tiếp đo đại lượng cần quan sát. RF module đảm nhiệm truyền và nhận dữ liệu không dây.

Ví dụ, trong một thiết bị đo nhiệt độ từ xa, phần tử cảm biến ghi nhận nhiệt độ, bộ nguồn duy trì hoạt động và module RF gửi kết quả về gateway hoặc server. Thiếu một trong các thành phần cần thiết thì thiết bị có thể đo được nhưng chưa chắc truyền dữ liệu ổn định.”

**TƯƠNG TÁC TÙY CHỌN:** “Wi-Fi và Bluetooth thuộc phần cảm biến hay phần truyền nhận dữ liệu?” Đáp án: “Phần truyền nhận dữ liệu.”

**CHUYỂN TRANG:** “Tùy đại lượng cần đo, chúng ta sẽ lựa chọn một loại cảm biến khác nhau.”

## Trang 7 – Cảm biến phổ biến trong IoT

**LIẾC NHANH**

- Nhiệt độ và độ ẩm
- Chuyển động và khoảng cách
- Ánh sáng và âm thanh
- Chọn cảm biến theo mục tiêu ứng dụng

**LỜI NÓI**

“Nhóm đầu tiên là cảm biến nhiệt độ và độ ẩm, với các ví dụ như DHT11, DHT22 và SHT31. Chúng được dùng trong nhà thông minh, nông nghiệp hoặc kho lạnh.

Nhóm thứ hai là cảm biến chuyển động và khoảng cách, gồm PIR, HC-SR04 và LiDAR. PIR có thể phát hiện chuyển động. HC-SR04 hỗ trợ đo khoảng cách bằng sóng siêu âm. LiDAR thường được dùng khi cần đo khoảng cách và mô tả không gian chính xác hơn. Các ứng dụng gồm bảo mật, robot và phương tiện tự hành.

Nhóm cuối là cảm biến ánh sáng và âm thanh, ví dụ LDR, microphone và MEMS. Chúng có thể phục vụ đèn thông minh, trợ lý giọng nói hoặc giám sát môi trường.

Điểm chính là phải xác định loại dữ liệu cần thu trước khi chọn cảm biến.”

**TƯƠNG TÁC TÙY CHỌN:** “Nếu muốn đèn tự bật khi trời tối, chúng ta cần cảm biến nào?” Đáp án: “Cảm biến ánh sáng, chẳng hạn LDR.”

**CHUYỂN TRANG:** “Một ứng dụng rất gần gũi của cảm biến là thiết bị IoT đeo được.”

## Trang 8 – IoT đeo được

**LIẾC NHANH**

- Smartwatch: vận động, thông báo, điều khiển
- Health tracker: SpO2, giấc ngủ, hoạt động
- Cảm biến kết hợp kết nối không dây

**LỜI NÓI**

“Thiết bị IoT đeo được kết hợp cảm biến, khả năng xử lý và kết nối trong một sản phẩm nhỏ gọn.

Đồng hồ thông minh có thể theo dõi nhịp tim, số bước chân và lượng calo tiêu thụ. Nó cũng nhận thông báo hoặc điều khiển một số thiết bị thông minh. Các ví dụ trên slide gồm Apple Watch, Samsung Galaxy Watch và Garmin.

Nhóm health tracker tập trung nhiều hơn vào theo dõi sức khỏe và hoạt động. Tùy sản phẩm và cảm biến được trang bị, thiết bị có thể theo dõi SpO2, giấc ngủ hoặc hoạt động thể chất. Slide đưa ra các ví dụ như Fitbit, Mi Band, Whoop và Oura Ring.

Các số liệu từ thiết bị đeo giúp người dùng theo dõi xu hướng cá nhân, nhưng không nên mặc định mọi sản phẩm đều thay thế được thiết bị y tế chuyên dụng.”

**TƯƠNG TÁC TÙY CHỌN:** “Khi nghe đến wearable, sản phẩm đầu tiên các bạn nghĩ tới là gì? Trong lớp có ai đang dùng smartwatch hoặc smartband không?”

**CHUYỂN TRANG:** “Để dữ liệu từ wearable đến được điện thoại hoặc cloud, chúng ta cần công nghệ truyền thông.”

## Trang 9 – Công nghệ truyền thông IoT

**LIẾC NHANH**

- Tầm gần: Wi-Fi, BLE, ZigBee, Thread
- Tầm xa: LoRaWAN, NB-IoT
- Di động: 4G, 5G
- Chọn theo phạm vi, băng thông, năng lượng, chi phí

**LỜI NÓI**

“Truyền thông là nền tảng giúp các thiết bị IoT kết nối và trao đổi dữ liệu.

Wi-Fi cung cấp băng thông cao và phù hợp với thiết bị cố định trong nhà. Bluetooth Low Energy ưu tiên tiết kiệm năng lượng và kết nối tầm ngắn. ZigBee và Thread hỗ trợ mô hình mesh, phù hợp khi có nhiều thiết bị trong nhà thông minh.

LoRaWAN và NB-IoT hướng đến truyền dữ liệu xa với mức tiêu thụ năng lượng thấp. Mạng 4G và 5G hỗ trợ kết nối di động và các ứng dụng có yêu cầu cao hơn.

Không có công nghệ phù hợp cho mọi trường hợp. Nhóm phát triển phải cân nhắc phạm vi, lượng dữ liệu, năng lượng và chi phí.”

**TƯƠNG TÁC TÙY CHỌN:** “Smartwatch kết nối với điện thoại ở khoảng cách gần thì các bạn sẽ nghĩ đến Wi-Fi hay BLE trước?” Đáp án gợi ý: “BLE vì ưu tiên kết nối gần và tiết kiệm năng lượng.”

**CHUYỂN TRANG:** “Trước hết, chúng ta xem ba giao thức tầm ngắn thường gặp.”

## Trang 10 – Giao thức tầm ngắn

**LIẾC NHANH**

- Wi-Fi: băng thông cao
- BLE: tiết kiệm năng lượng
- ZigBee: mesh nhiều nút

**LỜI NÓI**

“Wi-Fi theo họ tiêu chuẩn IEEE 802.11 có tốc độ cao và phù hợp với thiết bị cần truyền dữ liệu liên tục, chẳng hạn camera IP hoặc smart TV. Đổi lại, nó thường cần nhiều năng lượng hơn các giao thức dành riêng cho cảm biến.

Bluetooth Low Energy có mức tiêu thụ năng lượng thấp và phù hợp với wearable, cảm biến sức khỏe, beacon hoặc thiết bị di động.

ZigBee dựa trên IEEE 802.15.4 và hỗ trợ mạng mesh. Các nút có thể phối hợp để mở rộng vùng phủ và kết nối nhiều thiết bị. Vì vậy, ZigBee thường xuất hiện trong chiếu sáng, nhà thông minh và cảm biến công nghiệp.

Các khoảng cách trên slide là mức tham khảo vì tường, nhiễu và thiết bị phát có thể làm kết quả thay đổi.”

**TƯƠNG TÁC TÙY CHỌN:** “Camera cần truyền video liên tục nên ưu tiên băng thông hay tiết kiệm pin?” Đáp án: “Ưu tiên băng thông, vì vậy Wi-Fi thường phù hợp hơn.”

**CHUYỂN TRANG:** “Ngoài ba công nghệ này, IoT còn có Thread, Z-Wave và NFC.”

## Trang 11 – Giao thức bổ sung

**LIẾC NHANH**

- Thread: mesh IPv6 cho nhà thông minh
- Z-Wave: mesh, tránh dải Wi-Fi phổ biến
- NFC: giao tiếp cực gần

**LỜI NÓI**

“Thread là giao thức mạng mesh sử dụng IPv6, hướng đến các thiết bị nhà thông minh với mức tiêu thụ năng lượng thấp và độ trễ nhỏ. Nó cũng xuất hiện trong các hệ sinh thái nhà thông minh hiện đại.

Z-Wave hoạt động trên dải tần khác Wi-Fi phổ biến nên có thể giảm xung đột với mạng Wi-Fi trong nhà. Nó hỗ trợ mesh và được dùng trong nhiều sản phẩm nhà thông minh.

NFC là giao tiếp ở khoảng cách rất gần, thường dưới 10 centimet. Công nghệ này phù hợp với thao tác chủ động như chạm để thanh toán, đọc thẻ hoặc ghép nối và xác thực nhanh.

Ba công nghệ này giải quyết ba nhu cầu khác nhau: mạng thiết bị trong nhà, kết nối hệ sinh thái nhà thông minh và tương tác chạm ở khoảng cách gần.”

**TƯƠNG TÁC TÙY CHỌN:** “Khi chạm điện thoại vào máy thanh toán, công nghệ nào đang được sử dụng?” Đáp án: “NFC.”

**CHUYỂN TRANG:** “Nếu thiết bị ở xa hàng kilomet và chỉ gửi một lượng dữ liệu nhỏ, chúng ta cần nhóm LPWAN.”

## Trang 12 – Giao thức tầm xa LPWAN

**LIẾC NHANH**

- LoRaWAN: xa, ít năng lượng
- NB-IoT: dùng hạ tầng mạng di động
- Sigfox: dữ liệu nhỏ, chi phí thấp

**LỜI NÓI**

“LPWAN là nhóm mạng diện rộng công suất thấp, phù hợp với cảm biến gửi lượng dữ liệu nhỏ trong thời gian dài.

LoRaWAN có thể truyền xa và tiêu thụ ít năng lượng. Khoảng cách tối đa trên slide là trường hợp tham khảo, còn thực tế phụ thuộc địa hình và vật cản. Ứng dụng gồm nông nghiệp, đô thị thông minh và theo dõi tài sản.

NB-IoT hoạt động trên hạ tầng mạng di động. Nó có độ phủ rộng và khả năng xuyên vật cản tốt, phù hợp với số lượng lớn thiết bị trong đô thị.

Sigfox hướng đến thông điệp nhỏ và tốc độ thấp. Nó phù hợp với các ứng dụng chỉ cần gửi trạng thái, vị trí hoặc cảnh báo theo chu kỳ.

LPWAN đánh đổi tốc độ để đạt phạm vi xa và thời lượng pin tốt hơn.”

**TƯƠNG TÁC TÙY CHỌN:** “Một cảm biến độ ẩm đặt ngoài ruộng cần gửi vài giá trị mỗi giờ có cần băng thông như camera không?” Đáp án: “Không. Một công nghệ LPWAN có thể phù hợp hơn.”

**CHUYỂN TRANG:** “Bên cạnh LPWAN, mạng di động cũng có các lựa chọn được tối ưu cho IoT.”

## Trang 13 – Mạng di động IoT

**LIẾC NHANH**

- LTE-M: thiết bị di động, băng thông vừa
- 5G IoT: độ trễ thấp, mật độ thiết bị cao
- Ứng dụng phụ thuộc yêu cầu thực tế

**LỜI NÓI**

“LTE-M, hay LTE Cat-M1, sử dụng hạ tầng 4G nhưng được tối ưu cho thiết bị IoT. Công nghệ này hỗ trợ thiết bị đang di chuyển và có thể phù hợp với smartwatch, thiết bị y tế hoặc GPS tracker.

5G mở rộng khả năng IoT theo nhiều hướng, trong đó slide nhắc đến RedCap và mMTC. Các mục tiêu quan trọng gồm giảm độ trễ, tăng băng thông và hỗ trợ mật độ thiết bị lớn. Những đặc điểm này phù hợp với nhà máy thông minh, phương tiện kết nối hoặc các ứng dụng công nghiệp.

Các con số độ trễ và tốc độ trên slide thể hiện khả năng hoặc mục tiêu kỹ thuật trong điều kiện phù hợp. Hiệu năng thực tế còn phụ thuộc mạng, vùng phủ và thiết bị.”

**TƯƠNG TÁC TÙY CHỌN:** “GPS tracker gắn trên xe cần duy trì kết nối khi xe di chuyển. Yếu tố nào quan trọng?” Đáp án: “Khả năng hỗ trợ di động và vùng phủ.”

**CHUYỂN TRANG:** “Sau khi có kết nối mạng, thiết bị cần giao thức ứng dụng để trao đổi dữ liệu.”

## Trang 14 – Giao thức ứng dụng IoT

**LIẾC NHANH**

- MQTT: nhẹ, publish/subscribe
- HTTP/REST: phổ biến, dễ tích hợp web
- CoAP: nhẹ, chạy trên UDP

**LỜI NÓI**

“MQTT là giao thức nhẹ theo mô hình publish và subscribe. Thiết bị gửi dữ liệu đến broker theo một topic, còn bên nhận đăng ký topic cần theo dõi. MQTT tiết kiệm băng thông, hoạt động trên TCP/IP và có các mức QoS 0, 1, 2.

HTTP/REST rất phổ biến trong ứng dụng web. Nó dễ tích hợp với API và thường trao đổi dữ liệu dạng JSON hoặc XML. Tuy nhiên, lượng thông tin kèm theo thường lớn hơn các giao thức tối ưu riêng cho thiết bị hạn chế.

CoAP được thiết kế cho mạng và thiết bị IoT có tài nguyên thấp. Giao thức chạy trên UDP, nhẹ và có độ trễ thấp.

Việc lựa chọn phụ thuộc tài nguyên thiết bị, độ tin cậy mong muốn và cách hệ thống tổ chức trao đổi dữ liệu.”

**TƯƠNG TÁC TÙY CHỌN:** “Một dashboard web gọi API để lấy dữ liệu thường khiến các bạn nghĩ đến giao thức nào?” Đáp án: “HTTP/REST.”

**CHUYỂN TRANG:** “Ngoài ba giao thức này, hệ thống thời gian thực và doanh nghiệp còn dùng WebSocket hoặc AMQP.”

## Trang 15 – WebSocket và AMQP

**LIẾC NHANH**

- WebSocket: kết nối hai chiều liên tục
- AMQP: hàng đợi và độ tin cậy cao
- Chọn theo quy mô và mô hình giao tiếp

**LỜI NÓI**

“WebSocket duy trì kết nối hai chiều giữa client và server. Nhờ đó, server có thể đẩy dữ liệu mới đến dashboard ngay khi nhận được dữ liệu cảm biến mà không cần client liên tục gửi yêu cầu. Nó phù hợp với dashboard trực tiếp và luồng dữ liệu thời gian thực.

AMQP là giao thức hàng đợi tin nhắn hướng đến hệ thống doanh nghiệp. Nó hỗ trợ xác nhận giao nhận, hàng đợi và định tuyến linh hoạt. AMQP phù hợp khi hệ thống cần độ tin cậy và quản lý luồng tin nhắn rõ ràng, chẳng hạn trong Industrial IoT.

WebSocket nổi bật ở tương tác trực tiếp giữa client và server. AMQP nổi bật ở cơ chế hàng đợi và giao nhận tin nhắn trong hệ thống lớn.”

**TƯƠNG TÁC TÙY CHỌN:** “Nếu dashboard cần cập nhật số đo liên tục mà không bấm tải lại, giao thức nào trên slide phù hợp?” Đáp án: “WebSocket.”

**CHUYỂN TRANG:** “Khi dữ liệu đã được truyền về hệ thống, bước tiếp theo là phân tích để tạo ra giá trị.”

## Trang 16 – Phân tích dữ liệu IoT

**LIẾC NHANH**

- Dữ liệu thô chưa tự tạo ra giá trị
- Phát hiện xu hướng và bất thường
- Hỗ trợ quyết định và tự động hóa
- Có thể phản hồi theo thời gian thực

**LỜI NÓI**

“Thiết bị IoT tạo ra một lượng dữ liệu rất lớn. Tuy nhiên, dữ liệu thô chỉ có ý nghĩa khi chúng ta phân tích và đặt nó trong đúng bối cảnh.

Phân tích dữ liệu giúp phát hiện xu hướng, nhận ra giá trị bất thường và hỗ trợ ra quyết định. Nếu dữ liệu được xử lý gần thời gian thực, hệ thống có thể phản hồi nhanh hơn, chẳng hạn phát cảnh báo khi nhiệt độ vượt ngưỡng.

Khi kết hợp với mô hình học máy, hệ thống còn có thể ước lượng nguy cơ xảy ra sự cố dựa trên dữ liệu lịch sử. Mục tiêu cuối cùng là chuyển dữ liệu cảm biến thành hành động hoặc thông tin có ích.”

**TƯƠNG TÁC TÙY CHỌN:** “Một con số nhiệt độ 38 độ đứng riêng có đủ để kết luận hệ thống bất thường không?” Đáp án: “Chưa đủ. Cần biết loại thiết bị, ngưỡng cho phép và dữ liệu theo thời gian.”

**CHUYỂN TRANG:** “Có ba mức phân tích chính được trình bày ở trang tiếp theo.”

## Trang 17 – Phương pháp phân tích dữ liệu IoT

**LIẾC NHANH**

- Descriptive: đã xảy ra gì
- Predictive: có thể xảy ra gì
- Prescriptive: nên làm gì

**LỜI NÓI**

“Phân tích mô tả trả lời câu hỏi ‘đã xảy ra điều gì’. Hệ thống tóm tắt dữ liệu lịch sử, hiển thị trạng thái, tạo dashboard và phát hiện xu hướng. Grafana, Kibana hoặc Power BI là các ví dụ trên slide.

Phân tích dự đoán trả lời câu hỏi ‘có thể xảy ra điều gì tiếp theo’. Mô hình Machine Learning và phân tích chuỗi thời gian có thể hỗ trợ dự báo sự cố hoặc bảo trì dự đoán.

Phân tích đề xuất đi thêm một bước và trả lời ‘hệ thống nên làm gì’. Dựa trên dữ liệu và quy tắc, hệ thống có thể đề xuất hoặc tự động thực hiện hành động để tối ưu vận hành.

Có thể nhớ ngắn gọn theo ba câu hỏi: đã xảy ra gì, sắp xảy ra gì và nên làm gì.”

**TƯƠNG TÁC TÙY CHỌN:** “Dashboard hiển thị nhiệt độ của tuần trước thuộc loại phân tích nào?” Đáp án: “Phân tích mô tả.”

**CHUYỂN TRANG:** “Để xử lý dữ liệu, chúng ta có thể đưa lên cloud hoặc xử lý ngay gần thiết bị.”

## Trang 18 – Điện toán đám mây và điện toán biên

**LIẾC NHANH**

- Cloud: máy chủ từ xa, mở rộng và lưu dài hạn
- Edge: xử lý gần nguồn dữ liệu
- Edge giảm độ trễ và băng thông
- Hai mô hình có thể kết hợp

**LỜI NÓI**

“Cloud Computing lưu trữ và xử lý dữ liệu trên máy chủ từ xa. Cloud dễ mở rộng và phù hợp với dữ liệu lớn hoặc nhu cầu lưu trữ lâu dài.

Edge Computing xử lý dữ liệu ngay trên thiết bị hoặc tại một gateway gần nguồn dữ liệu. Vì không phải gửi mọi dữ liệu lên cloud trước khi phản hồi, edge có thể giảm độ trễ và lượng băng thông cần sử dụng.

Ví dụ, một hệ thống giám sát có thể xử lý cảnh báo khẩn cấp tại edge để phản hồi nhanh, sau đó gửi dữ liệu tổng hợp lên cloud để lưu trữ và phân tích dài hạn.

Cloud và edge không loại trừ nhau. Nhiều hệ thống thực tế kết hợp cả hai để cân bằng tốc độ, chi phí và khả năng quản lý.”

**TƯƠNG TÁC TÙY CHỌN:** “Xe cần phát hiện vật cản để phanh ngay. Nên chờ cloud xử lý hay ưu tiên xử lý gần xe?” Đáp án: “Ưu tiên edge để giảm độ trễ.”

**CHUYỂN TRANG:** “Nếu lựa chọn cloud, có một số nền tảng IoT lớn được giới thiệu trên trang tiếp theo.”

## Trang 19 – Nền tảng Cloud IoT

**LIẾC NHANH**

- AWS IoT Core
- Azure IoT Hub
- Hệ sinh thái Google Cloud trong ví dụ của slide
- Kết nối, quản lý, xử lý dữ liệu thiết bị

**LỜI NÓI**

“AWS IoT Core hỗ trợ kết nối và quản lý số lượng lớn thiết bị, đồng thời tích hợp với các dịch vụ AWS như Lambda, S3 và DynamoDB. Nền tảng hỗ trợ những giao thức như MQTT, HTTP và WebSocket.

Azure IoT Hub tập trung vào giao tiếp và quản lý thiết bị trong hệ sinh thái Microsoft Azure. Nó có thể kết hợp với các dịch vụ AI, Machine Learning và quản lý bảo mật.

Slide cũng trình bày hệ sinh thái Google Cloud với BigQuery, TensorFlow và Pub/Sub cho phân tích dữ liệu, AI và xử lý luồng. Khi nói, nên xem đây là ví dụ về cách các dịch vụ cloud phối hợp trong một giải pháp IoT, vì danh mục sản phẩm cloud có thể thay đổi theo thời gian.

Điểm chung của các nền tảng là hỗ trợ kết nối thiết bị, tiếp nhận dữ liệu và tích hợp với dịch vụ lưu trữ hoặc phân tích.”

**CHUYỂN TRANG:** “Ngoài nền tảng cloud lớn, người phát triển còn có những công cụ giúp tạo dashboard và luồng xử lý nhanh hơn.”

## Trang 20 – Công cụ phát triển IoT

**LIẾC NHANH**

- ThingsBoard: quản lý và trực quan hóa dữ liệu
- Node-RED: lập trình dạng luồng
- Blynk: điều khiển qua smartphone

**LỜI NÓI**

“ThingsBoard là nền tảng IoT mã nguồn mở hỗ trợ thu thập, xử lý và trực quan hóa dữ liệu thiết bị theo thời gian thực.

Node-RED là công cụ lập trình trực quan dạng flow. Người phát triển có thể nối các node để nhận dữ liệu, xử lý và gửi sang API hoặc cloud. Điều này thuận tiện cho việc thử nghiệm và xây dựng luồng IoT nhanh.

Blynk hướng đến việc xây dựng giao diện điều khiển thiết bị từ smartphone. Nó giúp người dùng nhanh chóng tạo nút điều khiển, biểu đồ hoặc trạng thái thiết bị.

Ba công cụ phục vụ các nhu cầu khác nhau: nền tảng quản lý, xây dựng luồng xử lý và giao diện điều khiển di động.”

**TƯƠNG TÁC TÙY CHỌN:** “Nếu muốn kéo thả một luồng nhận dữ liệu cảm biến rồi gửi lên API, công cụ nào trên slide phù hợp?” Đáp án: “Node-RED.”

**CHUYỂN TRANG:** “Khi kết hợp phần cứng, truyền thông và công cụ phát triển, IoT có thể được ứng dụng trong nhiều lĩnh vực.”

## Trang 21 – Ứng dụng IoT

**LIẾC NHANH**

- Y tế, nhà ở, nông nghiệp
- Công nghiệp, giao thông, thành phố
- Mẫu chung: cảm biến, kết nối, dữ liệu, hành động

**LỜI NÓI**

“IoT xuất hiện trong nhiều lĩnh vực của đời sống và công nghiệp.

Trong y tế, thiết bị có thể hỗ trợ theo dõi sức khỏe từ xa. Trong nhà thông minh, hệ thống tự động hóa chiếu sáng, năng lượng và an ninh. Trong nông nghiệp, cảm biến giúp giám sát đất và điều khiển tưới.

Trong công nghiệp, IoT hỗ trợ tối ưu sản xuất và bảo trì dự đoán. Trong giao thông, thiết bị kết nối giúp theo dõi phương tiện và quản lý giao thông. Ở quy mô thành phố, IoT hỗ trợ quản lý hạ tầng và tiện ích.

Dù lĩnh vực khác nhau, mô hình chung vẫn là thu thập dữ liệu, truyền dữ liệu, xử lý và đưa ra hành động.”

**TƯƠNG TÁC TÙY CHỌN:** “Trong sáu lĩnh vực trên, các bạn thấy lĩnh vực nào gần với cuộc sống hằng ngày nhất?”

**CHUYỂN TRANG:** “Ứng dụng đầu tiên chúng ta xem cụ thể là y tế thông minh.”

## Trang 22 – Y tế thông minh

**LIẾC NHANH**

- Theo dõi bệnh nhân từ xa
- Thiết bị y tế kết nối
- Quản lý thuốc thông minh
- Dữ liệu sức khỏe cần bảo mật

**LỜI NÓI**

“Trong theo dõi bệnh nhân từ xa, cảm biến sinh hiệu có thể ghi nhận nhịp tim, SpO2 hoặc huyết áp rồi gửi dữ liệu đến hệ thống theo dõi. Nhân viên y tế có thể quan sát tình trạng mà không cần bệnh nhân luôn có mặt tại bệnh viện.

Thiết bị y tế kết nối gồm máy đo đường huyết, thiết bị đeo hoặc một số thiết bị hỗ trợ điều trị. Khả năng kết nối giúp gửi cảnh báo và hỗ trợ theo dõi từ xa.

Hộp thuốc thông minh có thể nhắc thời gian uống thuốc, theo dõi việc sử dụng và gửi cảnh báo cho người thân hoặc nhân viên y tế.

Vì đây là dữ liệu nhạy cảm, hệ thống y tế IoT phải chú ý độ chính xác, quyền riêng tư và bảo mật.”

**TƯƠNG TÁC TÙY CHỌN:** “Theo các bạn, lợi ích lớn nhất của theo dõi bệnh nhân từ xa là gì?” Gợi ý: “Theo dõi liên tục và hỗ trợ phát hiện tình trạng bất thường sớm hơn.”

**CHUYỂN TRANG:** “Ngoài y tế, IoT cũng thay đổi cách cửa hàng quản lý hàng hóa và phục vụ khách hàng.”

## Trang 23 – Bán lẻ thông minh

**LIẾC NHANH**

- RFID theo dõi kho
- NFC, QR và ví điện tử hỗ trợ thanh toán
- Dữ liệu giúp hiểu hành vi khách hàng
- Cần tôn trọng quyền riêng tư

**LỜI NÓI**

“Trong quản lý kho, RFID và cảm biến IoT giúp theo dõi hàng hóa theo thời gian thực, cảnh báo khi sắp hết hàng và hỗ trợ tối ưu chuỗi cung ứng.

Thanh toán không tiếp xúc sử dụng các công nghệ như NFC, QR Code hoặc ví điện tử để rút ngắn thao tác tại quầy.

Camera và cảm biến còn có thể cung cấp dữ liệu về lộ trình di chuyển hoặc cách khách hàng tương tác với sản phẩm. Doanh nghiệp có thể dùng dữ liệu để bố trí cửa hàng và cá nhân hóa dịch vụ.

Tuy nhiên, khi thu thập dữ liệu hành vi, cửa hàng phải chú ý tính minh bạch, quyền riêng tư và cách bảo vệ dữ liệu khách hàng.”

**TƯƠNG TÁC TÙY CHỌN:** “Khi siêu thị tự phát hiện một mặt hàng sắp hết, đó là lợi ích cho khách hàng hay cho cửa hàng?” Đáp án: “Cả hai: cửa hàng quản lý kho tốt hơn và khách hàng ít gặp tình trạng hết hàng.”

**CHUYỂN TRANG:** “Một ví dụ nổi bật của bán lẻ ứng dụng nhiều cảm biến là mô hình Amazon Go.”

## Trang 24 – Amazon Go

**LIẾC NHANH**

- Mô hình cửa hàng không thu ngân tiêu biểu
- Vào cửa hàng, lấy hàng, rời đi
- Camera, cảm biến kệ và AI
- Thanh toán qua tài khoản ứng dụng

**LỜI NÓI**

“Amazon Go là một mô hình cửa hàng không thu ngân được biết đến rộng rãi. Khách hàng xác thực bằng ứng dụng, lấy sản phẩm và rời cửa hàng mà không cần thực hiện quy trình thanh toán truyền thống tại quầy.

Hệ thống Just Walk Out kết hợp camera thị giác máy tính, cảm biến trọng lượng trên kệ và AI để nhận biết sản phẩm được lấy hoặc đặt trở lại. Hệ thống liên kết các sự kiện đó với phiên mua sắm của khách hàng và thực hiện thanh toán qua tài khoản.

Ví dụ này cho thấy IoT không hoạt động bằng một cảm biến duy nhất. Nhiều nguồn dữ liệu phải phối hợp để nhận diện chính xác hành động trong cửa hàng.”

**TƯƠNG TÁC TÙY CHỌN:** “Nếu khách hàng lấy sản phẩm rồi đặt lại kệ, hệ thống cần nhận biết điều gì?” Đáp án: “Phải cập nhật lại giỏ hàng ảo và không tính tiền sản phẩm đó.”

**CHUYỂN TRANG:** “Bên cạnh cửa hàng không thu ngân, trải nghiệm mua sắm còn được hỗ trợ bởi gương AR và giỏ hàng thông minh.”

## Trang 25 – Mua sắm thông minh

**LIẾC NHANH**

- Gương AR: thử sản phẩm ảo
- Smart Cart: quét hàng và tính tiền
- Kết nối với quản lý kho

**LỜI NÓI**

“Gương thử đồ AR cho phép khách hàng xem trước quần áo hoặc sản phẩm theo màu sắc và kích cỡ mà không cần thử toàn bộ theo cách truyền thống. Hệ thống có thể sử dụng cảm biến nhận diện cơ thể và phần mềm để đặt hình ảnh sản phẩm lên hình ảnh người dùng.

Giỏ hàng thông minh có thể tự động nhận biết hoặc quét sản phẩm khi khách bỏ vào giỏ, hiển thị tổng tiền và hỗ trợ thanh toán ngay tại giỏ. Dữ liệu từ giỏ hàng có thể đồng bộ với hệ thống quản lý kho.

Hai ví dụ này hướng đến việc giảm thao tác thủ công và làm trải nghiệm mua sắm liền mạch hơn.”

**TƯƠNG TÁC TÙY CHỌN:** “Các bạn thích gương thử đồ AR vì tiết kiệm thời gian, hay vẫn muốn thử sản phẩm thật?” Đây là câu hỏi mở, không cần chốt đáp án.

**CHUYỂN TRANG:** “IoT không chỉ thay đổi cửa hàng mà còn được triển khai ở quy mô cả tòa nhà.”

## Trang 26 – Tòa nhà thông minh

**LIẾC NHANH**

- Quản lý năng lượng
- HVAC điều chỉnh theo môi trường và số người
- An ninh tự động
- Mức tiết kiệm phụ thuộc cách triển khai

**LỜI NÓI**

“Tòa nhà thông minh sử dụng cảm biến và hệ thống điều khiển để quản lý năng lượng, HVAC và an ninh.

Hệ thống có thể giám sát lượng điện và nước theo thời gian thực, sau đó tự động tắt hoặc điều chỉnh thiết bị khi không cần thiết. Slide nêu khả năng giảm chi phí vận hành đến 30 phần trăm, nhưng mức thực tế sẽ phụ thuộc hiện trạng và cách triển khai.

HVAC gồm điều hòa, thông gió và sưởi. Hệ thống có thể điều chỉnh dựa trên nhiệt độ, độ ẩm hoặc số người trong phòng.

Về an ninh, camera, khóa cửa và cảnh báo xâm nhập có thể kết nối với ứng dụng di động để quản lý tập trung.”

**TƯƠNG TÁC TÙY CHỌN:** “Nếu phòng học không có người nhưng điều hòa vẫn chạy, cảm biến nào có thể giúp hệ thống xử lý?” Đáp án gợi ý: “Cảm biến hiện diện hoặc chuyển động.”

**CHUYỂN TRANG:** “Ở quy mô nhỏ hơn, các công nghệ tương tự được ứng dụng trong nhà thông minh.”

## Trang 27 – Nhà thông minh

**LIẾC NHANH**

- Trợ lý ảo điều khiển bằng giọng nói
- Thiết bị gia dụng kết nối
- Chiếu sáng tự động
- Quản lý từ xa qua điện thoại

**LỜI NÓI**

“Trong nhà thông minh, trợ lý ảo như Google Home, Amazon Alexa hoặc Siri giúp người dùng điều khiển thiết bị bằng giọng nói, tạo lịch tự động và quản lý từ xa.

Các thiết bị gia dụng kết nối như tủ lạnh, máy giặt hoặc lò vi sóng có thể gửi trạng thái và nhận lệnh qua smartphone.

Hệ thống chiếu sáng thông minh như Philips Hue hoặc LIFX có thể điều chỉnh độ sáng, màu sắc theo thời gian hoặc phản ứng với cảm biến chuyển động.

Giá trị chính của smart home nằm ở khả năng phối hợp nhiều thiết bị. Một lệnh hoặc một sự kiện cảm biến có thể kích hoạt nhiều hành động trong nhà.”

**TƯƠNG TÁC TÙY CHỌN:** “Nếu được tự động hóa một thiết bị trong nhà, các bạn sẽ chọn thiết bị nào và vì sao?”

**CHUYỂN TRANG:** “Các nguyên tắc cảm biến và tự động hóa cũng được áp dụng trong nông nghiệp.”

## Trang 28 – Nông nghiệp thông minh

**LIẾC NHANH**

- Độ ẩm đất điều khiển tưới
- Theo dõi pH, nhiệt độ, dinh dưỡng
- Drone hỗ trợ quan sát và phun
- Mục tiêu: dùng tài nguyên hiệu quả hơn

**LỜI NÓI**

“Trong tưới tiêu tự động, cảm biến độ ẩm đất giúp hệ thống chỉ tưới khi cần, thay vì tưới theo lịch cố định. Cách này hỗ trợ sử dụng nước hợp lý hơn.

Hệ thống còn có thể theo dõi pH, nhiệt độ, độ ẩm và dinh dưỡng đất. Khi phân tích dữ liệu theo thời gian, người trồng có thêm cơ sở để điều chỉnh chăm sóc hoặc nhận biết dấu hiệu bất thường.

Drone nông nghiệp có thể chụp ảnh, khảo sát khu vực rộng hoặc hỗ trợ phun. Khi kết hợp với dữ liệu cảm biến, người quản lý có góc nhìn tổng thể hơn về đồng ruộng.

IoT trong nông nghiệp hướng đến việc ra quyết định dựa trên dữ liệu và giảm thao tác thủ công.”

**TƯƠNG TÁC TÙY CHỌN:** “Tưới theo giờ cố định và tưới theo độ ẩm đất, cách nào phản ánh đúng nhu cầu cây hơn?” Đáp án: “Tưới dựa trên dữ liệu độ ẩm đất.”

**CHUYỂN TRANG:** “Ngoài nông nghiệp, IoT còn hỗ trợ quản lý điện và nước ở quy mô lớn.”

## Trang 29 – Tiện ích thông minh

**LIẾC NHANH**

- Smart meter theo dõi điện
- Quản lý nước phát hiện rò rỉ
- Smart Grid cân bằng và phân phối điện

**LỜI NÓI**

“Đồng hồ điện thông minh đo mức tiêu thụ theo thời gian thực và tự động gửi dữ liệu lên hệ thống. Dữ liệu giúp người dùng và đơn vị vận hành phát hiện bất thường và tối ưu chi phí.

Trong quản lý nước, cảm biến theo dõi lưu lượng và áp suất. Khi phát hiện biến động bất thường, hệ thống có thể cảnh báo nguy cơ rò rỉ đường ống.

Smart Grid sử dụng dữ liệu và điều khiển tự động để phân phối điện, cân bằng tải và tích hợp các nguồn năng lượng khác nhau.

Điểm chung là chuyển từ việc kiểm tra thủ công theo chu kỳ sang giám sát liên tục và phản hồi dựa trên dữ liệu.”

**TƯƠNG TÁC TÙY CHỌN:** “Nếu áp suất nước giảm bất thường vào ban đêm, hệ thống nên làm gì trước?” Đáp án gợi ý: “Phát cảnh báo và khoanh vùng khả năng rò rỉ.”

**CHUYỂN TRANG:** “Một hạ tầng khác có thể hưởng lợi từ dữ liệu thời gian thực là giao thông.”

## Trang 30 – Giao thông thông minh

**LIẾC NHANH**

- Xe tự lái: cảm biến, AI, IoT
- Fleet: vị trí, tình trạng, hành vi lái xe
- Đèn giao thông thích ứng theo mật độ

**LỜI NÓI**

“Phương tiện tự hành kết hợp cảm biến, AI và kết nối để nhận biết môi trường, tránh va chạm và lựa chọn lộ trình.

Trong quản lý đội xe, nền tảng IoT theo dõi vị trí GPS, tình trạng phương tiện và một số dữ liệu vận hành. Đơn vị quản lý có thể điều phối xe, lên kế hoạch bảo trì và phản ứng nhanh khi xảy ra sự cố.

Đèn giao thông thông minh sử dụng dữ liệu mật độ xe để điều chỉnh chu kỳ đèn thay vì chỉ chạy theo lịch cố định. Mục tiêu là giảm thời gian chờ và sử dụng hạ tầng hiệu quả hơn.

Các ứng dụng giao thông thường cần dữ liệu chính xác, kết nối ổn định và phản hồi nhanh.”

**TƯƠNG TÁC TÙY CHỌN:** “Nếu đường A đang đông nhưng đường B gần như trống, đèn theo chu kỳ cố định có tối ưu không?” Đáp án: “Không. Hệ thống thích ứng có thể phân bổ thời gian đèn theo mật độ thực tế.”

**CHUYỂN TRANG:** “Trong nhà máy, yêu cầu về độ ổn định và phản hồi còn cao hơn. Đây là lĩnh vực Industrial IoT.”

## Trang 31 – IoT công nghiệp

**LIẾC NHANH**

- Bảo trì dự đoán
- Giám sát thiết bị
- Tự động hóa nhà máy
- Mục tiêu: giảm ngừng máy, tối ưu sản xuất

**LỜI NÓI**

“Industrial IoT, hay IIoT, ứng dụng cảm biến và kết nối trong môi trường sản xuất.

Bảo trì dự đoán theo dõi dữ liệu như nhiệt độ hoặc rung động để nhận biết dấu hiệu suy giảm trước khi máy hỏng. Mục tiêu là giảm thời gian ngừng máy và lên kế hoạch bảo trì hợp lý.

Giám sát thiết bị giúp theo dõi hiệu suất, năng lượng và trạng thái hoạt động theo thời gian thực. Dữ liệu có thể được tổng hợp thành báo cáo và cảnh báo.

Trong tự động hóa nhà máy, robot, băng chuyền, PLC và hệ thống SCADA có thể trao đổi dữ liệu để phối hợp quy trình sản xuất.

IIoT cần chú trọng độ tin cậy và an toàn vì sự cố có thể ảnh hưởng trực tiếp đến hoạt động sản xuất.”

**TƯƠNG TÁC TÙY CHỌN:** “Bảo trì sau khi máy đã hỏng và bảo trì dự đoán khác nhau ở điểm nào?” Đáp án: “Bảo trì dự đoán cố gắng nhận biết dấu hiệu trước khi sự cố xảy ra.”

**CHUYỂN TRANG:** “Những công nghệ trên đã xuất hiện trong nhiều sản phẩm thương mại quen thuộc.”

## Trang 32 – Sản phẩm IoT thương mại

**LIẾC NHANH**

- Loa thông minh
- Thiết bị đeo
- Đèn thông minh
- Nền tảng doanh nghiệp và công nghiệp

**LỜI NÓI**

“Ở thị trường tiêu dùng, các sản phẩm tiêu biểu gồm loa thông minh như Amazon Echo, Google Nest và Apple HomePod; thiết bị đeo như Fitbit, Apple Watch và Samsung Galaxy Watch; cùng hệ thống đèn Philips Hue hoặc LIFX.

Ở quy mô doanh nghiệp, Cisco cung cấp giải pháp kết nối. Siemens MindSphere hướng đến IoT công nghiệp và phân tích dữ liệu. Bosch IoT Suite hỗ trợ quản lý thiết bị và tích hợp hệ thống.

Danh sách này cho thấy IoT không phải một sản phẩm duy nhất. Nó là tập hợp thiết bị, nền tảng và dịch vụ giải quyết các nhu cầu từ cá nhân đến doanh nghiệp.”

**TƯƠNG TÁC TÙY CHỌN:** “Trong các sản phẩm trên, thiết bị nào các bạn đã từng trực tiếp sử dụng?”

**CHUYỂN TRANG:** “Càng nhiều thiết bị được kết nối, vấn đề bảo mật càng trở nên quan trọng.”

## Trang 33 – Thách thức bảo mật IoT

**LIẾC NHANH**

- Firmware cũ và mật khẩu yếu
- DDoS, Man-in-the-Middle, botnet
- Dữ liệu không mã hóa
- Bảo mật phải được duy trì suốt vòng đời thiết bị

**LỜI NÓI**

“Thách thức đầu tiên là lỗ hổng trên thiết bị. Nhiều thiết bị IoT sử dụng mật khẩu mặc định, không được cập nhật thường xuyên hoặc chạy firmware đã lỗi thời. Đây có thể trở thành điểm xâm nhập cho kẻ tấn công.

Thách thức thứ hai là tấn công mạng. DDoS, Man-in-the-Middle và botnet có thể làm gián đoạn dịch vụ, chiếm quyền điều khiển hoặc đánh cắp dữ liệu.

Thách thức thứ ba là mã hóa yếu. Nếu thiết bị truyền dữ liệu không được mã hóa hoặc dùng giao thức bảo mật lỗi thời, thông tin có thể bị nghe lén hoặc giả mạo.

Vì vậy, bảo mật không nên chỉ được bổ sung ở cuối dự án. Nó cần xuất hiện từ khâu thiết kế, cấu hình, cập nhật cho đến khi thiết bị ngừng sử dụng.”

**TƯƠNG TÁC TÙY CHỌN:** “Khi mua một camera IoT mới, thao tác bảo mật đầu tiên nên làm là gì?” Đáp án gợi ý: “Đổi mật khẩu mặc định và kiểm tra cập nhật firmware.”

**CHUYỂN TRANG:** “Đó cũng là nội dung cuối cùng trong phần tổng quan của nhóm em.”

## Trang 34 – Cảm ơn

**LIẾC NHANH**

- IoT nối thế giới thực với thế giới số
- Giá trị đến từ cả hệ thống
- Cảm ơn và mời đặt câu hỏi

**LỜI NÓI**

“Qua phần trình bày, chúng ta đã đi từ kiến trúc và phần cứng, đến cảm biến, công nghệ truyền thông, phân tích dữ liệu, cloud, edge và các ứng dụng thực tế.

Điểm nhóm em muốn nhấn mạnh là IoT tạo ra giá trị khi các thành phần phối hợp thành một hệ thống: cảm biến thu dữ liệu, mạng truyền dữ liệu, nền tảng xử lý dữ liệu và ứng dụng đưa ra thông tin hoặc hành động phù hợp. Cùng với đó, bảo mật cần được xem xét xuyên suốt.

Phần trình bày của nhóm em đến đây là hết. Nhóm em xin cảm ơn thầy và các bạn đã lắng nghe. Nhóm em xin mời thầy và các bạn đặt câu hỏi.”

---

## Bộ câu hỏi cứu nguy khi cần tương tác

Chỉ chọn khoảng 4 đến 6 câu trong toàn bài để tránh kéo dài thời gian.

1. “Một thiết bị có cảm biến nhưng không kết nối mạng có phải lúc nào cũng là IoT không?”  
   Gợi ý trả lời: “Không phải lúc nào cũng vậy. IoT nhấn mạnh khả năng kết nối và trao đổi dữ liệu trong một hệ thống.”

2. “Sensor và actuator khác nhau thế nào?”  
   Gợi ý trả lời: “Sensor thu dữ liệu, actuator thực hiện hành động tác động lên môi trường.”

3. “Arduino và Raspberry Pi khác nhau cơ bản ở đâu?”  
   Gợi ý trả lời: “Arduino là vi điều khiển, còn Raspberry Pi là máy tính mini có thể chạy hệ điều hành.”

4. “Tại sao wearable thường ưu tiên BLE?”  
   Gợi ý trả lời: “Vì BLE phù hợp với kết nối tầm ngắn và được thiết kế để giảm mức tiêu thụ năng lượng.”

5. “Khi nào nên xử lý ở edge?”  
   Gợi ý trả lời: “Khi cần phản hồi nhanh, giảm dữ liệu gửi lên cloud hoặc vẫn phải hoạt động khi kết nối không ổn định.”

6. “MQTT và HTTP khác nhau ở điểm dễ nhớ nào?”  
   Gợi ý trả lời: “MQTT nhẹ và dùng mô hình publish/subscribe, còn HTTP/REST quen thuộc với mô hình API web.”

7. “Vì sao hệ thống IoT dễ gặp rủi ro bảo mật?”  
   Gợi ý trả lời: “Vì có nhiều thiết bị, nhiều điểm kết nối và không phải thiết bị nào cũng được cập nhật hoặc cấu hình an toàn.”

## Cách dùng trên điện thoại

- Khi luyện tập, đọc toàn bộ phần **LỜI NÓI**.
- Khi lên thuyết trình, chỉ mở đúng trang và nhìn phần **LIẾC NHANH**.
- Dùng chức năng tìm kiếm trong ứng dụng ghi chú với từ khóa `Trang 17`, `Trang 24`... để nhảy nhanh.
- Tăng cỡ chữ và bật chế độ không làm phiền trước khi lên trình bày.
- Chỉ hỏi lớp khi bạn đã biết câu trả lời cứu nguy ở ngay bên dưới.
