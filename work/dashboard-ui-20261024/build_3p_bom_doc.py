import os
import docx
from docx import Document
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml import OxmlElement, parse_xml
from docx.oxml.ns import nsdecls, qn

def set_cell_background(cell, fill_hex):
    tcPr = cell._tc.get_or_add_tcPr()
    shd = parse_xml(f'<w:shd {nsdecls("w")} w:fill="{fill_hex}"/>')
    tcPr.append(shd)

def set_cell_margins(cell, top=100, bottom=100, left=150, right=150):
    tcPr = cell._tc.get_or_add_tcPr()
    tcMar = parse_xml(f'<w:tcMar {nsdecls("w")}><w:top w:w="{top}" w:type="dxa"/><w:bottom w:w="{bottom}" w:type="dxa"/><w:left w:w="{left}" w:type="dxa"/><w:right w:w="{right}" w:type="dxa"/></w:tcMar>')
    tcPr.append(tcMar)

def create_table_header(table, headers, col_widths, bg_hex="2980B9"):
    for i, h in enumerate(headers):
        cell = table.cell(0, i)
        cell.width = col_widths[i]
        set_cell_background(cell, bg_hex)
        set_cell_margins(cell, 90, 90, 110, 110)
        p = cell.paragraphs[0]
        p.paragraph_format.space_after = Pt(2)
        r = p.add_run(h)
        r.font.name = "Calibri"
        r.font.bold = True
        r.font.color.rgb = RGBColor(255, 255, 255)
        r.font.size = Pt(10)

def populate_table_rows(table, rows_data, col_widths, highlight_col=-1):
    for row_idx, row_content in enumerate(rows_data, start=1):
        bg = "FFFFFF" if row_idx % 2 != 0 else "F8F9FA"
        for col_idx, text in enumerate(row_content):
            cell = table.cell(row_idx, col_idx)
            cell.width = col_widths[col_idx]
            set_cell_background(cell, bg)
            set_cell_margins(cell, 70, 70, 90, 90)
            p = cell.paragraphs[0]
            p.paragraph_format.space_after = Pt(2)
            r = p.add_run(str(text))
            r.font.name = "Calibri"
            r.font.size = Pt(9.5)
            if col_idx == 0 or col_idx == highlight_col:
                r.font.bold = True

def add_callout_box(doc, text, title=None, bg_hex="F0F4F8", border_color="2980B9"):
    tbl = doc.add_table(rows=1, cols=1)
    tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    cell = tbl.cell(0, 0)
    set_cell_background(cell, bg_hex)
    set_cell_margins(cell, 110, 110, 140, 140)
    p = cell.paragraphs[0]
    p.paragraph_format.space_after = Pt(2)
    if title:
        r_title = p.add_run(f"📌 {title}\n")
        r_title.font.name = "Calibri"
        r_title.font.bold = True
        r_title.font.size = Pt(10.5)
        r_title.font.color.rgb = RGBColor(41, 128, 185)
    r_body = p.add_run(text)
    r_body.font.name = "Calibri"
    r_body.font.size = Pt(9.5)
    p_spacer = doc.add_paragraph()
    p_spacer.paragraph_format.space_before = Pt(0)
    p_spacer.paragraph_format.space_after = Pt(4)

def add_code_block(doc, code_text):
    tbl = doc.add_table(rows=1, cols=1)
    tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    cell = tbl.cell(0, 0)
    set_cell_background(cell, "2C3E50")
    set_cell_margins(cell, 100, 100, 120, 120)
    p = cell.paragraphs[0]
    p.paragraph_format.space_after = Pt(0)
    r = p.add_run(code_text)
    r.font.name = "Consolas"
    r.font.size = Pt(8.5)
    r.font.color.rgb = RGBColor(236, 240, 241)
    doc.add_paragraph().paragraph_format.space_after = Pt(4)

def build_document():
    doc = Document()

    # Căn lề chuẩn văn bản
    for section in doc.sections:
        section.top_margin = Inches(0.8)
        section.bottom_margin = Inches(0.8)
        section.left_margin = Inches(0.8)
        section.right_margin = Inches(0.8)

    # Bảng màu thương hiệu kỹ thuật
    NAVY = RGBColor(26, 82, 118)
    DARK_BLUE = RGBColor(41, 128, 185)
    EMERALD = RGBColor(39, 174, 96)
    DARK_GRAY = RGBColor(50, 50, 50)

    # =========================================================================
    # TIÊU ĐỀ BÁO CÁO & METADATA
    # =========================================================================
    p_title = doc.add_paragraph()
    p_title.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_title.paragraph_format.space_before = Pt(8)
    p_title.paragraph_format.space_after = Pt(4)
    run_title = p_title.add_run("BÁO CÁO KỸ THUẬT VÀ HỒ SƠ THIẾT KẾ")
    run_title.font.name = "Calibri"
    run_title.font.size = Pt(20)
    run_title.font.bold = True
    run_title.font.color.rgb = NAVY

    p_sub = doc.add_paragraph()
    p_sub.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_sub.paragraph_format.space_after = Pt(16)
    run_sub = p_sub.add_run("THIẾT KẾ 3 PHẦN (3P) & BẢNG KÊ VẬT TƯ (BOM) KÈM GIẢI TRÌNH KỸ THUẬT\nĐỀ TÀI #27: HỆ THỐNG MÁY CHO THÚ CƯNG ĂN TỰ ĐỘNG QUA IoT (IoT MyPet)")
    run_sub.font.name = "Calibri"
    run_sub.font.size = Pt(12)
    run_sub.font.bold = True
    run_sub.font.color.rgb = DARK_BLUE

    # Meta card box
    add_callout_box(
        doc,
        "• Đơn vị học tập: Học phần Thực tập / Đồ án Internet of Things — Đề tài #27.\n"
        "• Mục tiêu báo cáo: Thuyết minh chi tiết Mô hình kiến trúc 3 phần (3P) đối chiếu chuẩn 4 tầng IoT và Bảng kê danh mục vật tư BOM (Bill of Materials) với đầy đủ căn cứ kỹ thuật phục vụ gia công mẫu thật.\n"
        "• Tiêu chuẩn tham chiếu: Workbook giảng viên Đề tài 27, Hồ sơ thiết kế THIET_KE_3_PHAN.md, BOM_CHI_TIET.md, RUNBOOK.md.\n"
        "• Phiên bản hồ sơ: V2.0 — Chuẩn nghiệm thu Tuần 8 (Milestone M4: End-to-End Architecture).",
        title="THÔNG TIN HỒ SƠ DỰ ÁN"
    )

    # =========================================================================
    # MỤC 1: BÀI TOÁN KỸ THUẬT VÀ PHẠM VI HỆ THỐNG
    # =========================================================================
    h1 = doc.add_heading("1. BÀI TOÁN KỸ THUẬT VÀ PHẠM VI HỆ THỐNG", level=1)
    h1.paragraph_format.space_before = Pt(12)
    h1.paragraph_format.space_after = Pt(6)

    p_bt = doc.add_paragraph()
    p_bt.paragraph_format.space_after = Pt(6)
    p_bt.add_run(
        "Trong bối cảnh người nuôi thú cưng (chó, mèo) thường xuyên phải đi làm cả ngày hoặc vắng nhà nhiều ngày, việc đảm bảo cho ăn đúng giờ và đủ khẩu phần là nhu cầu cấp thiết. Đề tài #27 giải quyết bài toán tự động hóa hoàn toàn quy trình cho ăn với các yêu cầu kỹ thuật cốt lõi sau:\n"
    )
    p_bt.add_run("1. Cho ăn theo lịch tự động (Schedule): ").font.bold = True
    p_bt.add_run("Cố định 2 cữ sáng (07:00) và chiều (18:00) hàng ngày theo giờ Việt Nam, không phụ thuộc vào việc người dùng có mở ứng dụng hay không.\n")
    p_bt.add_run("2. Cho ăn theo lệnh từ xa (Manual Remote Command): ").font.bold = True
    p_bt.add_run("Cho phép người dùng bấm nút trên giao diện ứng dụng để xả hạt ngay lập tức, có xác nhận phản hồi (ACK) hai chiều.\n")
    p_bt.add_run("3. Giám sát lượng thức ăn trong bồn & Cảnh báo cạn: ").font.bold = True
    p_bt.add_run("Đo khoảng cách từ nắp bồn tới bề mặt hạt bằng cảm biến siêu âm, tính toán phần trăm còn lại và tự động gửi cảnh báo khẩn cấp khi mức thức ăn dưới ngưỡng an toàn (<20%).\n")
    p_bt.add_run("4. An toàn vận hành & Chống sự cố biên: ").font.bold = True
    p_bt.add_run("Tự động ngắt lệnh và khóa cửa xả nếu phát hiện cảm biến bị lỗi, kẹt cơ khí, hoặc khi bồn thức ăn đã cạn kiệt (≤ 5%).\n")

    p_sc = doc.add_paragraph()
    p_sc.paragraph_format.space_after = Pt(8)
    p_sc.add_run("Phạm vi thiết kế cơ sở: ").font.bold = True
    p_sc.add_run("Hệ thống phục vụ 01 thùng hạt khô (dung tích 2.0 – 2.5 kg), 01 cửa xả định lượng gạt bằng động cơ Servo MG996R, 01 chén thức ăn, kết nối vi điều khiển ESP32 qua Wi-Fi và mạng Broker Mosquitto riêng biệt.")

    # =========================================================================
    # MỤC 2: THIẾT KẾ 3 PHẦN (3P) VÀ ÁNH XẠ 4 TẦNG IOT
    # =========================================================================
    h2 = doc.add_heading("2. THIẾT KẾ 3 PHẦN (3P) ĐỐI CHIẾU KIẾN TRÚC 4 TẦNG IoT", level=1)
    h2.paragraph_format.space_before = Pt(14)
    h2.paragraph_format.space_after = Pt(6)

    doc.add_paragraph(
        "Mô hình Thiết kế 3 Phần (3P) là cách tiếp cận phân rã hệ thống theo các ranh giới triển khai thực tế của kỹ thuật phần cứng và phần mềm, ánh xạ trọn vẹn vào Kiến trúc 4 tầng chuẩn công nghiệp của môn học:"
    ).paragraph_format.space_after = Pt(6)

    # Bảng ánh xạ 3P vào 4 tầng
    tbl_3p_map = doc.add_table(rows=5, cols=4)
    tbl_3p_map.alignment = WD_TABLE_ALIGNMENT.CENTER
    col_w_3p = [Inches(1.2), Inches(1.5), Inches(2.3), Inches(1.8)]
    create_table_header(tbl_3p_map, ["Tầng IoT", "Phần thiết kế (3P)", "Thành phần kỹ thuật cụ thể", "Trách nhiệm chính"], col_w_3p, "2980B9")
    
    data_3p_map = [
        ("Tầng 1: Sensing / Physical", "PHẦN 1: THIẾT BỊ (Device / Edge)", "ESP32 DevKit V1, HC-SR04, Servo MG996R, Nút FEED/FAULT, LED lỗi", "Thu thập cảm biến siêu âm, xử lý biên, điều khiển đóng/mở servo 800ms, gửi ACK."),
        ("Tầng 2: Network / Connectivity", "PHẦN 1 (Client) + PHẦN 2 (Server)", "Wi-Fi (TCP/IP), Mạng MQTT over TLS (Cổng 8883), Chứng chỉ số X.509", "Môi trường truyền dẫn bảo mật, mã hóa TLS 1.2/1.3, xác thực user và phân quyền ACL."),
        ("Tầng 3: Middleware / Automation", "PHẦN 2: MÁY CHỦ (Server / Broker)", "Mosquitto Broker 2.1.2 + Node-RED Engine 5.0.8 (Docker)", "Điều phối bản tin, lập lịch cron 07:00/18:00, đối chiếu ACK, chống trùng lặp, log lịch sử."),
        ("Tầng 4: Application / Platform", "PHẦN 3: GIAO DIỆN (Dashboard UI)", "Node-RED Dashboard 3.6.6 (Web PC & Mobile Nginx TLS 8443)", "Trực quan hóa mức hạt (%), đồ thị biến thiên, hiển thị trạng thái tươi, gửi lệnh cho ăn.")
    ]
    populate_table_rows(tbl_3p_map, data_3p_map, col_w_3p, highlight_col=1)

    # -------------------------------------------------------------------------
    # 2.1 PHẦN 1: THIẾT BỊ BIÊN (DEVICE / EDGE)
    # -------------------------------------------------------------------------
    doc.add_heading("2.1. PHẦN 1: Thiết bị biên (Device / Perception & Edge Controller)", level=2)
    doc.add_paragraph(
        "Phần 1 chịu trách nhiệm đọc dữ liệu vật lý, thực thi logic điều khiển tại chỗ và đảm bảo an toàn cơ cấu đóng mở thức ăn."
    ).paragraph_format.space_after = Pt(4)

    # Bảng chân GPIO
    tbl_pins = doc.add_table(rows=7, cols=4)
    tbl_pins.alignment = WD_TABLE_ALIGNMENT.CENTER
    col_w_pins = [Inches(1.8), Inches(1.0), Inches(1.4), Inches(2.6)]
    create_table_header(tbl_pins, ["Linh kiện kết nối", "Chân GPIO", "Chế độ cấu hình", "Chức năng và quy cách xung"], col_w_pins, "34495E")
    
    data_pins = [
        ("HC-SR04 TRIG", "D18", "OUTPUT", "Phát xung trigger 10 µs kích hoạt cụm phát siêu âm."),
        ("HC-SR04 ECHO", "D19", "INPUT", "Đọc độ rộng xung phản hồi (pulseIn, timeout 30 ms) qua cầu chia áp."),
        ("Servo MG996R PWM", "D23", "OUTPUT (PWM)", "Xung 50 Hz (500–2400 µs): 0° (đóng phễu), 90° (mở cửa xả)."),
        ("Nút bấm FEED", "D27", "INPUT_PULLUP", "Ngắt nút nhấn cục bộ cho ăn tại chỗ, chống dội phím (debounce 35 ms)."),
        ("Nút bấm FAULT", "D26", "INPUT_PULLUP", "Giả lập sự cố cảm biến phục vụ diễn tập kịch bản lỗi trong nghiệm thu."),
        ("LED chỉ báo lỗi", "D2", "OUTPUT", "Sáng liên tục khi hệ thống rơi vào trạng thái FAULT (sự cố cảm biến/kẹt).")
    ]
    populate_table_rows(tbl_pins, data_pins, col_w_pins)

    p_firmware = doc.add_paragraph()
    p_firmware.paragraph_format.space_before = Pt(6)
    p_firmware.paragraph_format.space_after = Pt(4)
    p_firmware.add_run("Kiến trúc phần mềm nhúng mô-đun hóa (Firmware Architecture):\n").font.bold = True
    p_firmware.add_run(
        "Để mã nguồn đạt độ tin cậy công nghiệp và có thể kiểm thử tự động (Unit Test) trên máy chủ mà không cần phần cứng thật, firmware được bóc tách thành 4 lớp rõ ràng:\n"
        "• feed_controller.h: Quản lý máy trạng thái hữu hạn (IDLE, FEEDING, FAULT). Kiểm tra điều kiện chặn: từ chối lệnh nếu bồn cạn (≤ 5%), đang bận, hoặc cảm biến hỏng. Duy trì bộ nhớ đệm dedup ring buffer (20 phần tử) để loại bỏ hoàn toàn các gói tin trùng lặp requestId.\n"
        "• cmd_parser.h: Trích xuất gói tin JSON điều khiển, kiểm tra tính hợp lệ dữ liệu (bắt buộc requestId là chuỗi hợp lệ, action='feed', issuedAt là số nguyên epoch ms; kiên quyết từ chối số thực float/double để tránh sai lệch thời gian).\n"
        "• mqtt_outbox.h: Hàng đợi bản tin xuất không chặn (Non-blocking Outbox). Trong suốt thời gian cửa xả mở (800 ms), toàn bộ tác vụ mạng MQTT được hoãn lại để nhường trọn vẹn tài nguyên cho việc đóng servo đúng giờ, chống kẹt cửa.\n"
        "• main.cpp: Lớp tích hợp mỏng kết nối phần cứng, quản lý Wi-Fi, đồng bộ đồng hồ SNTP và điều phối vòng lặp loop()."
    )

    # -------------------------------------------------------------------------
    # 2.2 PHẦN 2: HẠ TẦNG MÁY CHỦ VÀ TRUNG GIAN (SERVER / BROKER / MIDDLEWARE)
    # -------------------------------------------------------------------------
    doc.add_heading("2.2. PHẦN 2: Hạ tầng Máy chủ và Trung gian (Mosquitto & Node-RED)", level=2)
    doc.add_paragraph(
        "Toàn bộ hạ tầng Phần 2 được triển khai trên nền tảng Docker container trên laptop cá nhân, đáp ứng các tiêu chuẩn bảo mật nghiêm ngặt:"
    ).paragraph_format.space_after = Pt(4)

    p_p2_details = doc.add_paragraph()
    p_p2_details.paragraph_format.space_after = Pt(4)
    p_p2_details.add_run("1. Broker MQTT Mosquitto 2.1.2 (Bảo mật TLS & ACL):\n").font.bold = True
    p_p2_details.add_run(
        "• Lắng nghe độc quyền trên cổng TLS 8883 có mã hóa chứng chỉ X.509 ký bởi CA nội bộ. Cấm hoàn toàn cổng không mã hóa 1883.\n"
        "• Quản lý 7 tài khoản chuyên biệt theo nguyên tắc đặc quyền tối thiểu (Least Privilege):\n"
        "   - feeder01 (ESP32): Quyền Publish telemetry, event, status, ack; Quyền Subscribe topic cmd.\n"
        "   - nodered: Quyền Subscribe 4 topic uplink của thiết bị; Quyền Publish topic cmd (Bị cấm publish topic debug).\n"
        "   - healthcheck: Tài khoản kiểm tra sống còn nội bộ của Docker.\n"
        "   - observer, testpub, feedertest, testcmd: Tài khoản chuyên dụng phục vụ kiểm thử cô lập.\n"
    )
    p_p2_details.add_run("2. Động cơ điều phối Node-RED v5.0.8 (Flow 43 nodes):\n").font.bold = True
    p_p2_details.add_run(
        "• Scheduler định giờ chuẩn hóa: Sử dụng định dạng Cron chuẩn theo giờ máy chủ UTC để không bị phụ thuộc vào biến môi trường hệ điều hành: Cữ sáng 0 0 * * * (07:00 VN) và Cữ chiều 0 11 * * * (18:00 VN).\n"
        "• Quy tắc an toàn (Safety Rule): Tuyệt đối không xả bù thức ăn nếu cữ ăn trước đó bị lỡ do laptop tắt nguồn, nhằm tránh nguy cơ thú cưng bị bội thực.\n"
        "• Cơ chế đối chiếu ACK & Quản lý vòng đời lệnh: Mỗi lệnh gửi xuống kèm thời hạn sống (ttlMs = 30000 ms). Node-RED áp dụng bộ đếm timeout mở rộng (ttlMs + 15000 ms grace). Nếu hết thời gian mà chưa nhận được ACK completed từ ESP32, Node-RED phân loại trạng thái là 'Chưa biết kết quả' (Unknown State) và không tự động thử lại."
    )

    # -------------------------------------------------------------------------
    # 2.3 PHẦN 3: GIAO DIỆN ỨNG DỤNG VÀ GIÁM SÁT (APPLICATION / DASHBOARD)
    # -------------------------------------------------------------------------
    doc.add_heading("2.3. PHẦN 3: Giao diện Ứng dụng và Giám sát (Dashboard UI)", level=2)
    doc.add_paragraph(
        "Giao diện giám sát được xây dựng trên nền tảng Node-RED Dashboard v3.6.6 với thiết kế trực quan, khoa học, tương thích hoàn hảo trên cả trình duyệt máy tính và màn hình điện thoại:"
    ).paragraph_format.space_after = Pt(4)

    # Bảng widget dashboard
    tbl_dash = doc.add_table(rows=6, cols=3)
    tbl_dash.alignment = WD_TABLE_ALIGNMENT.CENTER
    col_w_dash = [Inches(1.8), Inches(1.5), Inches(3.5)]
    create_table_header(tbl_dash, ["Thành phần giao diện", "Loại Widget Node-RED", "Hành vi và Quy tắc hiển thị"], col_w_dash, "27AE60")
    
    data_dash = [
        ("Thước đo Mức hạt (%)", "ui_template (tpl-level)", "Thanh phần trăm động và số lít/gam còn lại. Khi cảm biến lỗi, hiện rõ chữ 'SENSOR FAULT — Mức không xác định', kiên quyết không hiển thị 0%."),
        ("Chỉ báo Trạng thái & Độ tươi", "ui_text (freshness/status)", "Hiển thị IDLE / FEEDING / FAULT. Đèn báo 'LIVE' (dữ liệu mới <15s) hoặc 'STALE' (dữ liệu cũ). Nhịp tim máy báo ONLINE hoặc OFFLINE sau 45s."),
        ("Đồ thị mức hạt theo thời gian", "ui_chart", "Vẽ biểu đồ đường xu hướng tiêu thụ thức ăn. Bộ lọc thông minh tự động loại bỏ các điểm dữ liệu bất thường hoặc cảm biến lỗi."),
        ("Nút bấm Lệnh cho ăn", "ui_button (Feed & Test)", "Gồm nút 'CHO ĂN NGAY' (thủ công) và 'CHẠY LỊCH TEST'. Nút tự động chuyển trạng thái vô hiệu hóa (disabled) khi thiết bị đang bận hoặc offline."),
        ("Bảng Lịch sử & Cảnh báo", "ui_template (tpl-history) + Toast", "Lưu 30 sự kiện gần nhất (Thời gian | Loại | Kết quả ACK). Hiển thị cửa sổ pop-up thông báo (Toast) màu đỏ khi bồn cạn hoặc có lỗi.")
    ]
    populate_table_rows(tbl_dash, data_dash, col_w_dash)

    p_phone = doc.add_paragraph()
    p_phone.paragraph_format.space_before = Pt(6)
    p_phone.paragraph_format.space_after = Pt(4)
    p_phone.add_run("Bảo mật mở rộng trên điện thoại (Mobile Access via Nginx Reverse Proxy):\n").font.bold = True
    p_phone.add_run(
        "Dashboard gốc của Node-RED mặc định không có cơ chế xác thực người dùng cho cổng /ui. Để cho phép điện thoại của người nuôi kết nối an toàn qua cùng mạng Wi-Fi nội bộ mà không bị kẻ gian xem trộm, hệ thống triển khai một Nginx Reverse Proxy tại cổng bảo mật 8443, áp dụng chứng chỉ mã hóa TLS và xác thực HTTP Basic Auth."
    )

    # -------------------------------------------------------------------------
    # 2.4 HỢP ĐỒNG TRUYỀN THÔNG MQTT (TOPIC CONTRACT & PAYLOADS)
    # -------------------------------------------------------------------------
    doc.add_heading("2.4. Hợp đồng truyền thông MQTT (Topic Map & JSON Payloads)", level=2)
    doc.add_paragraph("Bảng đặc tả giao thức truyền thông hai chiều giữa Thiết bị (Phần 1) và Máy chủ (Phần 2):").paragraph_format.space_after = Pt(4)

    tbl_topic = doc.add_table(rows=7, cols=5)
    tbl_topic.alignment = WD_TABLE_ALIGNMENT.CENTER
    col_w_topic = [Inches(2.2), Inches(0.9), Inches(0.6), Inches(0.8), Inches(2.3)]
    create_table_header(tbl_topic, ["Topic MQTT", "Chiều truyền", "QoS", "Retain", "Mô tả nội dung bản tin"], col_w_topic, "2980B9")
    
    data_topic = [
        ("iotmypet27/feeder01/telemetry", "Device → Broker", "1", "TRUE", "Khoảng cách hạt, % dung tích, trạng thái cảm biến, số thứ tự msgSeq."),
        ("iotmypet27/feeder01/event", "Device → Broker", "1", "FALSE", "Sự kiện tức thời: cảnh báo cạn hạt (low_food_enter), phục hồi mức hạt."),
        ("iotmypet27/feeder01/status", "Device → Broker", "1", "TRUE", "Báo sống (online, uptimeS); Di chúc LWT tự động báo offline khi mất nguồn."),
        ("iotmypet27/feeder01/cmd", "Broker → Device", "1", "FALSE", "Lệnh yêu cầu xả hạt (requestId, action, source, issuedAt, ttlMs). CẤM RETAIN."),
        ("iotmypet27/feeder01/ack", "Device → Broker", "1", "FALSE", "Xác nhận kết quả thực thi: accepted, completed, rejected kèm lý do."),
        ("iotmypet27/health/ping", "Internal Docker", "1", "FALSE", "Nhịp ping nội bộ phục vụ bộ giám sát Docker Healthcheck.")
    ]
    populate_table_rows(tbl_topic, data_topic, col_w_topic)

    doc.add_paragraph().paragraph_format.space_after = Pt(2)
    add_callout_box(
        doc,
        "1. Bản tin Telemetry mẫu (đo lường định kỳ):\n"
        '   {"distanceCm": 9.0, "levelPct": 80.0, "sensorValid": true, "lowFood": false, "state": "IDLE", "msgSeq": 51, "uptimeS": 201}\n\n'
        "2. Bản tin Command mẫu (lệnh cho ăn từ Dashboard):\n"
        '   {"requestId": "req_8849201f", "action": "feed", "source": "manual", "issuedAt": 1792604871985, "ttlMs": 30000}\n\n'
        "3. Bản tin ACK mẫu (xác nhận hoàn thành xả hạt):\n"
        '   {"requestId": "req_8849201f", "status": "completed", "reason": "ok", "state": "IDLE", "levelPct": 78.5, "timeSync": true, "msgSeq": 60}',
        title="DỮ LIỆU JSON THỰC TẾ TRONG HỆ THỐNG"
    )

    # -------------------------------------------------------------------------
    # 2.5 SƠ ĐỒ TUẦN TỰ LUỒNG TRUYỀN THÔNG (SEQUENCE DIAGRAM)
    # -------------------------------------------------------------------------
    doc.add_heading("2.5. Sơ đồ tuần tự và Luồng truyền thông hai chiều (Uplink / Downlink)", level=2)
    doc.add_paragraph("Mô hình hoạt động hai chiều khép kín được thể hiện qua sơ đồ tuần tự dưới đây:").paragraph_format.space_after = Pt(4)

    seq_ascii = (
        "+-------------------+             +--------------------+             +------------------+             +-------------------+\n"
        "|  ESP32 / SENSORS  |             |  MOSQUITTO BROKER  |             |     NODE-RED     |             |   DASHBOARD UI    |\n"
        "+-------------------+             +--------------------+             +------------------+             +-------------------+\n"
        "          |                                  |                                 |                                |\n"
        "          |===== [1. LUỒNG ĐO LƯỜNG UPLINK & CẢNH BÁO CẠN HẠT] =================================================|\n"
        "          |-- Đọc HC-SR04 (d = 22 cm) ------>|                                 |                                |\n"
        "          |-- Publish: .../telemetry ------->|                                 |                                |\n"
        "          |   Payload: {levelPct: 15.0}      |-- Forward telemetry ----------->|                                |\n"
        "          |                                  |                                 |-- Cập nhật Gauge mức hạt (15%)>|\n"
        "          |-- Publish: .../event ----------->|                                 |-- Phân tích: levelPct < 20%    |\n"
        "          |   Payload: {low_food_enter}      |-- Forward event --------------->|                                |\n"
        "          |                                  |                                 |-- Bật Toast đỏ \"LOW FOOD\" ---->|\n"
        "          |                                  |                                 |-- Ghi dòng đỏ vào Lịch sử ----->|\n"
        "          |\n"
        "          |===== [2. LUỒNG ĐIỀU KHIỂN DOWNLINK & PHẢN HỒI XÁC NHẬN ACK] =========================================|\n"
        "          |                                  |                                 |<-- Người dùng bấm \"CHO ĂN\" ----|\n"
        "          |                                  |                                 |-- Tạo requestId, kiểm tra bận  |\n"
        "          |                                  |<-- Publish: .../cmd ------------|                                |\n"
        "          |<-- Nhận gói tin lệnh .../cmd ----|    Payload: {action: 'feed'}    |                                |\n"
        "          |-- Kiểm tra: Hạt > 5%, Idle       |                                 |                                |\n"
        "          |-- Publish: .../ack (accepted) -->|-- Forward ACK ----------------->|-- Hiện chữ \"Đang mở cửa...\" --->|\n"
        "          |-- Servo quay 90° mở phễu         |                                 |                                |\n"
        "          |   (Giữ 800 ms, hạt rơi)          |                                 |                                |\n"
        "          |-- Servo quay 0° đóng nắp an toàn |                                 |                                |\n"
        "          |-- Publish: .../ack (completed) ->|-- Forward ACK ----------------->|-- Đổi màu xanh \"THÀNH CÔNG\" -->|\n"
        "          |                                  |                                 |-- Cập nhật lần ăn gần nhất --->|\n"
        "          +                                  +                                 +                                +"
    )
    add_code_block(doc, seq_ascii)

    # =========================================================================
    # MỤC 3: BẢNG BOM CHI TIẾT & GIẢI TRÌNH KỸ THUẬT (BILL OF MATERIALS)
    # =========================================================================
    h3 = doc.add_heading("3. BẢNG BOM CHI TIẾT VÀ GIẢI TRÌNH KỸ THUẬT (BILL OF MATERIALS)", level=1)
    h3.paragraph_format.space_before = Pt(14)
    h3.paragraph_format.space_after = Pt(6)

    doc.add_paragraph(
        "Bảng kê danh mục vật tư (Bill of Materials - BOM) được thiết lập nhằm lượng hóa toàn bộ trang thiết bị phần cứng, linh kiện điện tử, vật tư cơ khí gá lắp cần thiết để chế tạo mô hình vật lý thực tế. Mọi thành phần đều đi kèm giải trình lý do kỹ thuật (Engineering Rationale) và phân tích rủi ro nếu thiếu sót:"
    ).paragraph_format.space_after = Pt(6)

    # 3.1 NHÓM ĐIỆN TỬ
    doc.add_heading("3.1. Nhóm 1: Linh kiện Điện tử & Điều khiển (Electronics)", level=2)
    tbl_bom_e = doc.add_table(rows=6, cols=5)
    tbl_bom_e.alignment = WD_TABLE_ALIGNMENT.CENTER
    col_w_bome = [Inches(0.8), Inches(1.8), Inches(0.5), Inches(0.9), Inches(2.8)]
    create_table_header(tbl_bom_e, ["Mã", "Tên linh kiện / Quy cách", "SL", "Đơn giá", "Tại sao cần thiết? (Giải trình kỹ thuật)"], col_w_bome, "2980B9")
    
    data_bom_e = [
        ("E-01", "ESP32 DevKit V1 30P (CH340, Type-C)", "1", "95.000₫", "Bộ não trung tâm. Bắt buộc dùng ESP32 vì: (1) Hỗ trợ ngăn xếp mbedTLS chạy mã hóa TLS 8883; (2) Bộ nhớ RAM 520KB đủ lớn để đệm hàng đợi JSON; (3) Tích hợp Wi-Fi công suất tốt, vượt trội hoàn toàn so với Arduino Uno hay ESP8266."),
        ("E-02", "Cảm biến siêu âm HC-SR04 (4 chân)", "1", "27.000₫", "Đo mức hạt trong phễu không tiếp xúc (5–25 cm). Cảm biến siêu âm không bị ảnh hưởng bởi bụi hạt như cảm biến quang, đảm bảo vệ sinh an toàn thực phẩm cho thú cưng."),
        ("E-03", "Động cơ Servo MG996R (Nhông kim loại)", "1", "96.000₫", "Cơ cấu gạt cửa xả. Bắt buộc dùng MG996R bánh răng kim loại chịu lực kéo 10 kg·cm. Tuyệt đối không dùng dòng nhỏ SG90 bánh răng nhựa vì thức ăn hạt rất cứng, dễ gây vỡ nát nhông nhựa khi kẹt."),
        ("E-04", "Nút nhấn Tactile 12mm 4 chân", "2", "5.000₫", "Dùng cho 2 tính năng: 1 nút cho ăn thủ công khẩn cấp tại chỗ; 1 nút giả lập lỗi cảm biến phục vụ diễn tập kịch bản lỗi trong nghiệm thu."),
        ("E-05", "LED 5mm đỏ + Điện trở hạn dòng 330Ω", "1", "2.000₫", "Chỉ thị trực quan tại phần cứng khi hệ thống rơi vào trạng thái FAULT để người dùng nhận biết ngay mà không cần bật máy tính. Điện trở 330Ω bảo vệ an toàn chân GPIO.")
    ]
    populate_table_rows(tbl_bom_e, data_bom_e, col_w_bome, highlight_col=0)

    # 3.2 NHÓM NGUỒN VÀ MẠCH BẢO VỆ
    doc.add_heading("3.2. Nhóm 2: Nguồn điện & Mạch bảo vệ (Power & Safety)", level=2)
    tbl_bom_p = doc.add_table(rows=5, cols=5)
    tbl_bom_p.alignment = WD_TABLE_ALIGNMENT.CENTER
    create_table_header(tbl_bom_p, ["Mã", "Tên linh kiện / Quy cách", "SL", "Đơn giá", "Tại sao cần thiết? (Giải trình kỹ thuật)"], col_w_bome, "C0392B")
    
    data_bom_p = [
        ("P-01", "Adapter AC-DC 5V / 3A (Jack 5.5×2.1mm)", "1", "50.000₫", "Cung cấp nguồn tổng. Servo MG996R khi tải hạt có dòng đỉnh khởi động lên tới 1.5A–2A. Nếu dùng củ sạc yếu (1A) sẽ gây sụt áp làm ESP32 bị khởi động lại liên tục (Brownout Reset)."),
        ("P-02", "Jack DC 5.5×2.1mm cái có dây", "1", "5.000₫", "Đấu nối nguồn chắc chắn từ Adapter vào vỏ hộp máy, chống lỏng lẻo chập chờn nguồn."),
        ("P-03", "Tụ hóa 1000µF/16V + Diode SS34", "1 bộ", "6.000₫", "Mạch bù sụt áp: Tụ 1000µF xả tức thời bù năng lượng khi servo đề pa; Diode Schottky SS34 dập xung điện áp ngược cảm ứng từ cuộn dây động cơ bảo vệ vi điều khiển."),
        ("P-04", "Cầu chia áp: 1kΩ + 2kΩ (5V → 3.3V)", "1 bộ", "1.000₫", "Mạch bảo vệ chân ESP32: Cảm biến HC-SR04 chạy 5V xuất chân Echo 5V. Chân GPIO ESP32 chỉ chịu tối đa 3.3V. Cầu phân áp hạ mức logic an toàn, tránh cháy nổ cổng vào của chip.")
    ]
    populate_table_rows(tbl_bom_p, data_bom_p, col_w_bome, highlight_col=0)

    # 3.3 NHÓM DÂY DẪN VÀ ĐẦU NỐI
    doc.add_heading("3.3. Nhóm 3: Dây dẫn, Đầu nối & Vật tư phụ (Wiring & Interconnect)", level=2)
    tbl_bom_w = doc.add_table(rows=5, cols=5)
    tbl_bom_w.alignment = WD_TABLE_ALIGNMENT.CENTER
    create_table_header(tbl_bom_w, ["Mã", "Tên linh kiện / Quy cách", "SL", "Đơn giá", "Tại sao cần thiết? (Giải trình kỹ thuật)"], col_w_bome, "7F8C8D")
    
    data_bom_w = [
        ("W-01", "Dây cắm Jumper nhiều màu (40 sợi)", "1 bộ", "20.000₫", "Phục vụ cắm thử nghiệm linh hoạt trên breadboard trước khi hàn cố định."),
        ("W-03", "Dây điện Silicone 14 AWG chịu nhiệt", "0.5m", "10.000₫", "Đường dây nguồn nuôi riêng cho Servo MG996R. Dây 14AWG có tiết diện lõi đồng lớn, nội trở siêu nhỏ giúp truyền dòng xung 2A mà không gây sụt áp. Cấm dùng dây jumper mỏng cho servo."),
        ("W-05", "Đầu nối Jack JST-XH 2.54mm (2P/3P)", "2 bộ", "10.000₫", "Mô-đun hóa kết nối cụm nguồn và servo để dễ dàng tháo rời sửa chữa, bảo trì."),
        ("W-06", "Ống gen co nhiệt cách điện", "1 bộ", "5.000₫", "Bọc cách điện các mối hàn dây, chống chập cháy khi hệ thống rung lắc.")
    ]
    populate_table_rows(tbl_bom_w, data_bom_w, col_w_bome, highlight_col=0)

    # 3.4 NHÓM CƠ KHÍ VÀ GÁ LẮP
    doc.add_heading("3.4. Nhóm 4: Cơ khí, Thùng chứa, Cửa xả & Gá lắp (Mechanical & Mounting)", level=2)
    tbl_bom_m = doc.add_table(rows=6, cols=5)
    tbl_bom_m.alignment = WD_TABLE_ALIGNMENT.CENTER
    create_table_header(tbl_bom_m, ["Mã", "Tên linh kiện / Quy cách", "SL", "Đơn giá", "Tại sao cần thiết? (Giải trình kỹ thuật)"], col_w_bome, "27AE60")
    
    data_bom_m = [
        ("M-01", "Tấm Mica Acrylic 3mm (Khổ A4)", "1 tấm", "45.000₫", "Gia công cắt laser làm vách hộp bảo vệ mạch, ngàm gá servo và cánh cửa xả trượt."),
        ("M-02", "Hộp / Thùng chứa hạt (2.0 – 2.5 kg)", "1", "0₫ (Tái dùng)", "Chứa hạt khô đủ ăn trong 1–2 tuần. Đáy thùng có độ dốc phễu ≥ 45° để hạt tự trượt xuống cửa xả."),
        ("M-04", "Cụm cửa xả hạt định lượng mica", "1", "30.000₫", "Biến đổi chuyển động quay 90° của servo thành chuyển động đóng/mở cửa xả hạt chính xác."),
        ("M-09", "Khay / Ngàm kẹp giữ bo mạch ESP32", "1", "15.000₫", "Giải pháp kỹ thuật khắc phục bài học thực tế: Lỗ khoan trên bo ESP32 không chuẩn và nhỏ hơn bu-lông M3. Khay kẹp giữ mép bo giúp cố định chắc chắn mà không làm gãy mạch."),
        ("F-05", "Bộ Bu-lông M3 Inox + Đai ốc khóa", "8 bộ", "10.000₫", "Bắt cố định tai servo MG996R vào khung. Tai servo là lỗ xuyên không có ren, bắt buộc phải có đai ốc (tán) siết khóa phía sau.")
    ]
    populate_table_rows(tbl_bom_m, data_bom_m, col_w_bome, highlight_col=0)

    # 3.5 BẢNG TỔNG HỢP CHI PHÍ
    doc.add_heading("3.5. Tổng hợp Chi phí Dự toán Dự án (Budget Summary)", level=2)
    
    tbl_cost = doc.add_table(rows=6, cols=3)
    tbl_cost.alignment = WD_TABLE_ALIGNMENT.CENTER
    col_w_cost = [Inches(1.2), Inches(3.5), Inches(2.0)]
    create_table_header(tbl_cost, ["Nhóm vật tư", "Hạng mục bao gồm", "Thành tiền dự toán"], col_w_cost, "2C3E50")
    
    data_cost = [
        ("Nhóm 1", "Linh kiện Điện tử cốt lõi (ESP32, HC-SR04, MG996R, Nút, LED)", "225.000₫"),
        ("Nhóm 2", "Hệ thống Nguồn điện & Mạch bảo vệ chống sụt áp (Adapter, Tụ, Trở)", "62.000₫"),
        ("Nhóm 3", "Dây dẫn chuyên dụng 14AWG, Jack JST, Ống gen co nhiệt", "45.000₫"),
        ("Nhóm 4", "Vật tư Cơ khí, Mica, Cửa xả, Khay giữ bo & Bu-lông M3", "100.000₫"),
        ("Gia công & Ship", "Cắt laser mica theo bản vẽ + Phí vận chuyển linh kiện", "50.000₫")
    ]
    populate_table_rows(tbl_cost, data_cost, col_w_cost, highlight_col=0)

    p_tot = doc.add_paragraph()
    p_tot.paragraph_format.space_before = Pt(6)
    p_tot.paragraph_format.space_after = Pt(8)
    r_t1 = p_tot.add_run("👉 TỔNG KINH PHÍ DỰ KIẾN HOÀN THIỆN PHẦN CỨNG THẬT: ")
    r_t1.font.bold = True
    r_t2 = p_tot.add_run("~ 482.000 VNĐ\n")
    r_t2.font.bold = True
    r_t2.font.color.rgb = RGBColor(192, 57, 43)
    p_tot.add_run("Nhận xét tài chính: Ngân sách nằm hoàn toàn trong hạn mức cho phép của đề tài sinh viên (< 500.000 VNĐ), tối ưu hóa chi phí nhờ tái sử dụng thùng hạt sẵn có nhưng tuyệt đối không cắt giảm linh kiện bảo vệ nguồn và động cơ kim loại để đảm bảo độ bền vận hành lâu dài.")

    # =========================================================================
    # MỤC 4: MA TRẬN KIỂM THỬ VÀ 4 KỊCH BẢN NGHIỆM THU
    # =========================================================================
    h4 = doc.add_heading("4. MA TRẬN KIỂM THỬ VÀ 4 KỊCH BẢN NGHIỆM THU (ACCEPTANCE TEST)", level=1)
    h4.paragraph_format.space_before = Pt(14)
    h4.paragraph_format.space_after = Pt(6)

    doc.add_paragraph(
        "Hệ thống đã trải qua quy trình kiểm thử nghiêm ngặt bao gồm 8 bộ test suite với 309 assertions logic passed 100%. Bốn kịch bản nghiệm thu chính được chuẩn bị để chứng minh tính hoàn thiện của hệ thống:"
    ).paragraph_format.space_after = Pt(4)

    tbl_test = doc.add_table(rows=5, cols=4)
    tbl_test.alignment = WD_TABLE_ALIGNMENT.CENTER
    col_w_test = [Inches(0.6), Inches(1.8), Inches(2.2), Inches(2.1)]
    create_table_header(tbl_test, ["STT", "Tên kịch bản nghiệm thu", "Các bước thực hiện thao tác", "Kết quả quan sát kỳ vọng"], col_w_test, "2980B9")
    
    data_test = [
        ("1", "Đo lường bình thường & Cảnh báo cạn thức ăn", "Điều chỉnh khoảng cách trên cảm biến HC-SR04 tăng dần qua ngưỡng 22 cm (mức hạt < 20%).", "Dashboard cập nhật thanh % tụt màu đỏ; sự kiện low_food_enter kích hoạt thông báo cảnh báo và ghi log lịch sử."),
        ("2", "Cho ăn thủ công tức thời (Manual Feed)", "Người dùng nhấn nút 'CHO ĂN NGAY' trên giao diện Dashboard máy tính hoặc điện thoại.", "Lệnh truyền qua MQTT TLS, ESP32 quay servo mở 800ms rồi đóng lại; phản hồi ACK completed và cập nhật Dashboard."),
        ("3", "Cho ăn tự động theo Lịch Cron định sẵn", "Đến các mốc giờ cấu hình (07:00 / 18:00 VN) hoặc kích hoạt nút 'Chạy lịch test'.", "Node-RED tự động phát lệnh với source='schedule', cửa xả hạt vận hành trơn tru mà không cần người tương tác."),
        ("4", "Ứng phó sự cố lỗi cảm biến hoặc kẹt cơ khí", "Nhấn nút FAULT hoặc ngắt dây cảm biến HC-SR04 trong khi hệ thống đang vận hành.", "ESP32 nhận diện lỗi biên, lập tức đưa LED lỗi sáng, từ chối các lệnh xả mới để chống kẹt, Dashboard báo FAULT.")
    ]
    populate_table_rows(tbl_test, data_test, col_w_test, highlight_col=0)

    # =========================================================================
    # MỤC 5: KẾT LUẬN VÀ HƯỚNG MỞ RỘNG
    # =========================================================================
    h5 = doc.add_heading("5. KẾT LUẬN VÀ HƯỚNG PHÁT TRIỂN TIẾP THEO", level=1)
    h5.paragraph_format.space_before = Pt(14)
    h5.paragraph_format.space_after = Pt(6)

    p_conc = doc.add_paragraph()
    p_conc.paragraph_format.space_after = Pt(6)
    p_conc.add_run("Kết luận mốc Tuần 8:\n").font.bold = True
    p_conc.add_run(
        "Hệ thống IoT MyPet đã hoàn thành xuất sắc các yêu cầu của Milestone M4 (End-to-End Architecture): kiến trúc 3 phần (3P) ánh xạ chuẩn xác vào 4 tầng IoT, thông suốt luồng truyền thông hai chiều bảo mật TLS 8883, giao diện Dashboard trực quan và bảng kê BOM chi tiết có tính khả thi kỹ thuật cao.\n\n"
    )
    p_conc.add_run("Hướng mở rộng đồ án tốt nghiệp / phiên bản thương mại:\n").font.bold = True
    p_conc.add_run(
        "1. Tích hợp cảm biến tải trọng Load Cell (HX711): Bố trí dưới đáy chén ăn để cân chính xác khối lượng gam thức ăn thực tế thú cưng đã ăn thay vì chỉ ước tính theo thời gian mở cửa xả.\n"
        "2. Tích hợp Camera AI nhận diện khuôn mặt thú cưng: Giúp tự động nhận biết từng bé mèo/chó để phân chia khẩu phần ăn chuyên biệt theo chế độ dinh dưỡng.\n"
        "3. Tích hợp thông báo qua ứng dụng nhắn tin Telegram Bot: Gửi ảnh chụp và tin nhắn báo cáo hàng ngày trực tiếp về smartphone của gia chủ."
    )

    # Lưu file
    out_file = r"c:\cntt\IoT\IoT_MyPet_HANDOFF_GON_20261023\IoT_MyPet_HANDOFF_GON_20261023\Bao_Cao_Thiet_Ke_3P_va_Bang_BOM_IoT_MyPet.docx"
    doc.save(out_file)
    print(f"File saved: {out_file}")

if __name__ == "__main__":
    build_document()
