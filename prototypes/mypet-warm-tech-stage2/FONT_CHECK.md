# Kiểm tra font tiếng Việt — Stage 2 / Port A

**Kết quả:** PASS — 178/178 ký tự tiếng Việt có mặt trên các face được dùng.

## Cách kiểm

- Dùng fontTools đọc cmap của font hệ thống macOS.
- Bộ ký tự gồm chữ cơ bản, ă â đ ê ô ơ ư và đủ 6 thanh trên cả chữ hoa/thường
  (178 ký tự precomposed).
- Kiểm cả file CSS prototype và candidate Port A: không còn Iowan/Palatino
  trong stack chính, không dùng weight 720/750.

## Face đã kiểm

| Face | Ký tự thiếu | Kết quả |
|---|---|---|
| Avenir Next Regular | 0 | FULL |
| Avenir Next Medium | 0 | FULL |
| Avenir Next Demi Bold | 0 | FULL |
| Avenir Next Bold | 0 | FULL |
| Georgia | 0 | FULL |
| Georgia Bold | 0 | FULL |
| Times New Roman | 0 | FULL |
| Times New Roman Bold | 0 | FULL |
| Arial | 0 | FULL |
| Arial Bold | 0 | FULL |

## Vì sao đổi stack

- **Avenir Next Heavy / Heavy Italic** thiếu 94 ký tự tiếng Việt. Weight 750
  có thể rơi vào Heavy, nên đã hạ các weight tiếng Việt về 700.
- **Palatino Regular** thiếu “ớ”, **Palatino Bold Italic** thiếu “ớ”, “ờ”.
  Không dùng Palatino làm face chính.
- **Iowan Old Style** không cần cho tiếng Việt; đã bỏ khỏi stack.
- Georgia/Times New Roman/Bold đều full; Avenir Next Regular/Medium/Demi/Bold
  đều full. UI stack giữ Avenir Next trước, fallback SF Pro/Segoe/Helvetica/
  Arial đều có tiếng Việt.

## Stack đang dùng

- UI: Avenir Next, SF Pro Text, Segoe UI, Helvetica Neue, Arial, sans-serif.
- Display: Georgia, Times New Roman, serif.
- Weight dùng: 400/500/600/700. Không dùng 720/750/800.

## Bằng chứng render

- Prototype desktop/mobile: visual-qa/desktop-history.jpg, mobile-history.jpg
  (Georgia cho ngày “Thứ Ba”; Avenir cho “Cữ”, “Gram đo”, “Thiếu”, “Trễ”).
- Stage Port A thật: evidence/portA-stage-history-20261027.jpg
  (cùng font; dữ liệu testbed 1 cữ; gram “—” vì chưa có HX711).
- Máy đọc: visual-qa/font-check.json; script: tests/check-fonts.py.

## Giới hạn

- Đây là audit font trên macOS. Windows dùng Segoe UI trong cùng stack; chưa
  kiểm trực tiếp trên Windows.
- Chưa chạy screen reader; chưa test Safari/Firefox.
