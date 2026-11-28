# REVIEW_A — Checkpoint A independent review (discovery only)

**Ngày review:** 24/10/2026 (Asia/Ho_Chi_Minh)
**Vai trò:** session Review độc lập (bên ngoài). Chỉ đọc + viết file này.
**Trạng thái:** `REVIEW DELIVERED — KHÔNG PASS TRIỂN KHAI, KHÔNG E2E, KHÔNG PHẦN CỨNG, KHÔNG MANUAL_PASS.`
Không sửa product/checkpoint, không cài module, không build, không chạy dịch vụ/broker/tunnel,
không provision/import/MQTT/Telegram/LAN, không mua, không commit/push.

## 0. Mục tiêu và ranh giới

- Đối tượng: 7 tài liệu checkpoint A trong `docs/purchase-20261024/` + `IMPLEMENT_A.md`,
  đối chiếu với flow/firmware hiện hành và brief UI gốc của người dùng.
- `CONTROL_RESEARCH_A.md` + `CONTROL_RESEARCH_A_SUPPLEMENT.md` là đầu vào tư vấn, không phải
  kết luận Review. Review không lặp lại broad vendor/reference research; chỉ kiểm chứng mục tiêu
  khi phát hiện phụ thuộc vào đó.
- Phân biệt: đề xuất (proposed) / quan sát source (observed) / bằng chứng runtime cũ (old evidence)
  / test đã chạy thật (executed). Không có mục nào dưới đây là bằng chứng gram/cơ cấu/MQTT E2E.

## 1. Hash mục tiêu và drift

Lệnh đã chạy (nhẹ, tuần tự, chỉ đọc):

```
shasum -a 256 docs/purchase-20261024/* .agent/tasks/upgrade-mass-history-20261024/IMPLEMENT_A.md
shasum -a 256 nodered/mypet-flow.json firmware/pet_feeder_esp32/src/main.cpp SOURCE_OF_TRUTH.md
git rev-parse HEAD   # -> fatal: not a git repository (xác nhận không có Git, dùng hash file)
python3 json.load + đếm type trên flow; grep HX711/scale; đọc diagram.json; ls src/; find settings.js
python3 csv.reader đếm dòng/cột SHOPPING_LIST.csv, QUOTE_EVIDENCE.csv; kiểm tra số học subtotal/VAT/envelope
grep MQTT_PORT_OVERRIDE/MQTT_PORT trong main.cpp; đọc fn-ack/fn-sweep/fn-build-cmd/fn-resolve từ flow JSON
ls -l evidence/demo-local-20261024/ (metadata mtime, không đọc nội dung log dài)
ls skill paths; ls prototypes/ (listing, không dùng làm bằng chứng)
```

| File | SHA-256 Review đo | So với IMPLEMENT_A §1 | Kết luận |
|---|---|---|---|
| `docs/purchase-20261024/PURCHASE_BRIEF.md` | `0d4fd7ec4d23d73ed487e1107044675e6a034d7aab121176766ded0d7553744d` | khớp | không drift |
| `docs/purchase-20261024/SHOPPING_LIST.csv` | `1c7192b501616a3c049b4edff5503c591df7ba587487f69a7755093d18839bf1` | khớp | không drift |
| `docs/purchase-20261024/QUOTE_EVIDENCE.csv` | `c9cca04321f02e19c46a9faaae5d9ae7ac7f4ddc0f322beaf82a1ae66ea8b5d7` | khớp | không drift |
| `docs/purchase-20261024/TIN_NHAN_GUI_NGUOI_QUEN.md` | `6b91417870629d0e164d1f34058376f062015679b87949d0bd49efa527eff004` | khớp | không drift |
| `docs/purchase-20261024/MEASUREMENT_AND_HISTORY_PLAN.md` | `944ad26666bc2dc3c973ce2bae3c789fcbc8c245508b7d96c587e6d807d4bce3` | khớp | không drift |
| `docs/purchase-20261024/WOKWI_PLAN.md` | `acea73d47b1a66b2e3b6bcdb2f0dd2793c8db537f41dbce00e2868a740dd676c` | khớp | không drift |
| `docs/purchase-20261024/UI_STAGE1.md` | `2e801d0634cf2cf9e48e7d98ee63053dc837a372e4df4d91ac1624a2c54c6351` | khớp | không drift |
| `.agent/tasks/upgrade-mass-history-20261024/IMPLEMENT_A.md` | `3eaea21f63595a07d8da37954f589c1fa863eb543d18b08b8a8d65145e21be72` | khớp hash dispatch | không drift |
| `nodered/mypet-flow.json` | `e99dea6991a177fc7eec6ebf3a48bf66d815a2be2fe55cbef1bb44b561c6fb23` | khớp §1.1 | không drift |
| `firmware/pet_feeder_esp32/src/main.cpp` | `36c00fff99ce5d68d7b59ee0f848acc4d59f9fc881e6fa0eb0bf0883464a8d07` | khớp §1.1 | không drift |
| `simulation/wokwi_v2/sketch.ino` | `36c00fff99ce…` (= main.cpp) | khớp | không drift |
| `simulation/wokwi_v2/diagram.json` | `f39c897159cac9617fe6d0944388ee508b1e45c9e907ecd3141b624268781ecd` (= week2) | khớp | không drift |
| `simulation/wokwi_week2/sketch.ino` | `4042376d2a2029ce7d926245dd54c184419441bd2ad46b3f50b35b518d5daf93` | khớp | W2 đóng băng, không đổi |
| `SOURCE_OF_TRUTH.md` | `f0e477d650dab73672b7e41f106b8f30b771f3504f2d74d163c1fc2991232431` (lúc Review) | khác §1.1 `80903b0a…` | **drift kỳ vọng**: Control cập nhật phân vai/research sau checkpoint A; không phải drift product/tài liệu checkpoint |
| Git | `fatal: not a git repository` | khớp báo cáo trước | dùng hash file, không bịa branch/commit |

Xác minh source (quan sát trực tiếp, không phải test):

- Flow đúng 67 node: 13 function, 10 ui_text, 8 ui_group, 7 ui_template, 6 debug, 6 inject,
  4 mqtt in, 3 ui_button, 2 ui_toast, 1 ui_chart, 1 ui_dropdown, 1 mqtt out, 1 http request,
  1 tab, 1 ui_tab, 1 mqtt-broker, 1 tls-config. Không có node sqlite/mysql/postgres. Không có
  `ui_base`. `hist.slice(-30)` tồn tại. Chart `chart-level` có `removeOlder:1, removeOlderUnit:'3600'`
  (giữ 1 giờ). Broker `mypet-mqtt:8883`, TLS. `find settings.js` trả rỗng trong checkout.
- Firmware `src/` chỉ có `ca_cert.h.example` (thiếu `ca_cert.h` thật) — khớp WOKWI_PLAN §1.
  `grep hx711/loadcell/dispensed/bowlMass/scale.h` trong `src/` + `wokwi_v2/` trả rỗng
  (ngoài README) — HX711 chưa có trong code, khớp MEASUREMENT/WOKWI.
- `main.cpp:69-71` có `#ifndef MQTT_PORT / #define MQTT_PORT 8883` (xem F-04).
  `main.cpp:20-21,505-507` khẳng định verify CA, không `setInsecure` — khớp WOKWI_PLAN §5.
- Vòng đời lệnh trong flow khớp mô tả MEASUREMENT §5: `fn-build-cmd` chặn khi
  pending/accepted/timeout/stale/offline/sensor/level; `fn-ack` giữ lifecycle, loại
  `duplicate+rejected`, hợp nhất late ACK thành `*_after_timeout`; `fn-sweep` TTL+15s, không prune
  UNKNOWN, không retry; `fn-resolve` giữ `resolved_unknown` = vẫn UNKNOWN, cần confirm.
- CSV thực tế (python csv.reader): `SHOPPING_LIST.csv` = 52 dòng gồm header (51 data), 17 cột,
  mọi dòng đủ 17. `QUOTE_EVIDENCE.csv` = 14 dòng gồm header (13 data), 10 cột, mọi dòng đủ 10.
  Không có lỗi cấu trúc (xem F-08).
- Số học subtotal đúng theo giả thiết giá: 95+27+12+38+75+50=297k; bản 18k=303k;
  VAT giả định 10% cho adapter+jumper ra 304.2–312.7k — phép cộng đúng, giả thiết VAT cần xác nhận (F-11).
- `evidence/demo-local-20261024/mock.log` mtime 2026-10-24 16:27 (sau checkpoint), đang bị tiến trình
  mock ngoài phạm vi ghi tiếp — là log khả biến, loại khỏi bằng chứng (F-23). Không đọc nội dung,
  không dừng tiến trình, không đọc command line chứa secret.
- Skill paths trong UI_STAGE1 §6.3 tồn tại đúng như ghi
  (`frontend-design`, `prototype`); `emil-design-eng` ghi rõ chưa cài — trung thực.

## 2. Phát hiện (findings) theo mức độ

Quy ước: mỗi mục có file:dòng, trigger/hậu quả cụ thể, bằng chứng, tiêu chí sửa (acceptance).
Gộp trùng, không padding phong cách.

### P1 — Chặn (phải sửa trên giấy trước khi duyệt triển khai/đặt hàng)

**F-01 — Cân chén không chứng minh được gram đã cấp khi mèo có thể chạm/ăn trong cửa sổ đo.**
- File: `docs/purchase-20261024/MEASUREMENT_AND_HISTORY_PLAN.md:88-113` (§3–§3.2).
- Trigger: mèo chạm vành/ăn vài gram trong baseline 1s → settle 2.5s → window 1s; heuristic
  §3.1(5) chỉ bắt bước nhảy >40g/300ms, |dM/dt|>15g/s kéo dài, đảo chiều liên tiếp.
- Hậu quả: gặm chậm 5–10g/s, tì nhẹ, liếm hạt không vượt ngưỡng nhưng làm lệch `A−B`; số
  `dispensedG` "ok" thực chất là chênh lệch ròng, không phải lượng máy cấp. Mọi thống kê giờ/ngày
  cộng số sai mà vẫn dán nhãn "đo".
- Bằng chứng: chính §3.2 đã thừa nhận "không thuật toán nào khôi phục được lượng đã cấp từ chênh
  lệch ròng" — nhưng §3.1 vẫn cho phép công nhận `dispensedG` chỉ bằng ổn định + heuristic một
  load cell, không yêu cầu kiểm soát tiếp cận vật lý hay phạm vi giám sát.
- Sửa: (a) định nghĩa metric là "gram trong điều kiện không tiếp xúc/giám sát", không phải gram
  mọi cữ không giám sát; (b) bổ sung một trong: che chắn vật lý (hốc kín/cửa một chiều) HOẶC quy
  trình giám sát (người/xác nhận video) HOẶC bố trí cân thay thế; (c) hạ ngưỡng phát hiện phải đi
  kèm đo nhiễu thực M11, không hạ trên giấy; (d) UI giữ nguyên câu "chưa đo được (có thể mèo chạm
  chén)", không hiện số khi nghi ngờ. Acceptance: MEASUREMENT §3 ghi rõ điều kiện vật lý/giám sát
  bắt buộc để một số `ok` được coi là trung thực.

**F-02 — Query tổng hợp tham chiếu cột `ts` không tồn tại trong `cycles`.**
- File: `docs/purchase-20261024/MEASUREMENT_AND_HISTORY_PLAN.md:259-275` (schema) vs `:340-350` (SQL).
- Trigger: chạy SQL §6.6 trên schema §6.4.
- Hậu quả: `no such column: ts` — mọi thống kê giờ/ngày/khoảng ngày fail; test biên T5 không thể pass.
- Bằng chứng: schema `cycles` chỉ có `accepted_at/completed_at/recorded_at`, không có `ts`;
  SQL lại `SELECT … FROM cycles WHERE ts >= ? AND ts < ?` và `strftime(…, ts/1000+25200, …)`.
- Sửa: chọn một mốc chuẩn (khuyến nghị `completed_at`, fallback `recorded_at` khi NULL), sửa cả
  SELECT lẫn WHERE, cập nhật T1/T5 expected. Acceptance: SQL trong tài liệu chạy được trên schema
  trong cùng tài liệu (sẽ kiểm ở slice DB tạm, không chạy ở checkpoint này).

**F-03 — UPSERT dùng literal `'unknown'` không khớp trạng thái flow (`timeout`).**
- File: `docs/purchase-20261024/MEASUREMENT_AND_HISTORY_PLAN.md:310-325` (§6.5) vs
  `nodered/mypet-flow.json` ids `fn-ack`/`fn-sweep` (status `timeout`, `resolved_unknown`,
  `completed_after_timeout`).
- Trigger: ACK muộn sau timeout.
- Hậu quả: `WHERE cycles.status IN ('unknown','completed_after_timeout')` không bao giờ khớp dòng
  `timeout` → late ACK bị bỏ, dòng mãi `timeout` dù thiết bị đã báo xong; ngược lại duplicate
  `completed` cũng không được phân biệt đúng.
- Bằng chứng: flow không bao giờ ghi status `unknown`; UNKNOWN được mã hoá là `timeout`
  (fn-sweep) và `resolved_unknown` (fn-resolve). Schema comment `:261-264` cũng ghi
  `completed|rejected|unknown|…` thay vì `timeout`.
- Sửa: đổi điều kiện thành `IN ('timeout','resolved_unknown')`, đồng bộ comment schema với enum
  flow, bổ sung test T3 expected khớp literal. Acceptance: T2 (giao lặp không nhân đôi) và T3
  (ACK muộn hợp nhất 1 dòng) đều tham chiếu đúng literal flow.

**F-04 — Flag build Wokwi sai tên: `MQTT_PORT_OVERRIDE` không tồn tại, code dùng `MQTT_PORT`.**
- File: `docs/purchase-20261024/WOKWI_PLAN.md:155-166` (§5) vs
  `firmware/pet_feeder_esp32/src/main.cpp:64-71`.
- Trigger: làm theo khối bash §5 (`-D MQTT_PORT_OVERRIDE=12345`) khi tunnel cấp port ngẫu nhiên.
- Hậu quả: define lạ bị bỏ qua, firmware vẫn 8883, L4 E2E fail mà log không báo rõ; chẩn đoán sai
  thành lỗi mạng/TLS.
- Bằng chứng: code có `#ifdef MQTT_HOST_OVERRIDE / MQTT_USER_OVERRIDE / MQTT_PASS_OVERRIDE` nhưng
  port là `#ifndef MQTT_PORT / #define MQTT_PORT 8883` — override đúng là `-D MQTT_PORT=12345`.
  Câu "chưa thấy MQTT_PORT_OVERRIDE" đúng từng chữ nhưng khối lệnh mẫu vẫn dùng tên sai.
- Sửa: đổi mẫu thành `-D MQTT_PORT=12345` (giữ `-D MQTT_HOST_OVERRIDE` dạng string), hoặc thêm alias
  `MQTT_PORT_OVERRIDE` trong code ở slice sau (không làm ở checkpoint này). Acceptance: tên flag
  trong WOKWI_PLAN khớp `#ifdef/#ifndef` trong `main.cpp`.

**F-05 — Thiếu ngưỡng "không có hạt rơi": delta nhỏ do nhiễu vẫn được công nhận `ok`.**
- File: `docs/purchase-20261024/MEASUREMENT_AND_HISTORY_PLAN.md:88-99` (§3.1(4)).
- Trigger: kẹt/ hết hạt/ rơi lệch chén nhưng bàn cân ổn định, `deltaG ≈ 0–1g` (nhiễu/trôi).
- Hậu quả: cữ lỗi được ghi `dispensedG ≈ 0.x g, status ok`, cộng vào tổng gram và tỉ lệ đo được;
  đúng trường hợp SOURCE_OF_TRUTH §4 cảnh báo (ACK completed ≠ gram) lại tái xuất hiện dưới dạng số.
- Bằng chứng: điều kiện chỉ yêu cầu `deltaG ≥ 0 và ≤ 200`, không có floor ý nghĩa hay trạng thái
  `no_food_delivered`.
- Sửa: thêm ngưỡng tối thiểu có ý nghĩa (ví dụ dưới X g → `no_food_suspected`, NULL + cờ riêng,
  X chốt sau M11) và yêu cầu firmware/flow phân biệt với `interference/unstable`. Acceptance:
  T4 mở rộng có ca delta ~0 ổn định → NULL + lý do, không cộng tổng.

**F-06 — Phát hiện "tì chặn quá tải" chưa chứng minh được bằng một load cell.**
- File: `docs/purchase-20261024/PURCHASE_BRIEF.md:162-163` + `:M8` (khe 0.3–0.5mm);
  `docs/purchase-20261024/MEASUREMENT_AND_HISTORY_PLAN.md:44-46` (§2.2), `:95-99` (§3.1(6)),
  `:144` (`overload_stop`).
- Trigger: mèo 3–5kg tì vành; mặt bàn chạm vít chặn.
- Hậu quả: số đọc khi đã tì chặn là lực kẹt cơ khí, không phải khối lượng; nếu firmware không phân
  biệt được với tải nặng ổn định, nó sẽ ghi số sai thành `ok` hoặc gán `overload_stop` thiếu căn cứ.
- Bằng chứng: khe 0.3–0.5mm là đề xuất chung, chưa theo độ võng cell 5kg cụ thể + hình học lắp;
  không có tiêu chí phát hiện (ngưỡng bão hoà ADC? plateau bất thường? thời gian?) trong tài liệu.
- Sửa: (a) ghi khe là tạm, chốt sau khi có datasheet cell + đo võng lắp ráp; (b) định nghĩa tiêu chí
  `overload_stop` có thể kiểm (ví dụ raw ≥ Y kéo dài + không hồi khi nhấc tải kiểm tra) hoặc hạ thành
  `suspect_overload → NULL` không khẳng định nguyên nhân. Acceptance: M5/M8 đo võng + tiêu chí phát
  hiện viết được thành test V3-04 (hiện V3-04 mới chỉ đặt `load=3.0` trên mô phỏng).

**F-07 — Cửa sổ lắng sau khi đóng servo chưa được khoá với lệnh mới/nút tay.**
- File: `docs/purchase-20261024/MEASUREMENT_AND_HISTORY_PLAN.md:64-80` (§3) + `:130-150` (§5);
  `firmware/pet_feeder_esp32/src/main.cpp:375-389,538-541`; `feed_controller.h:191-214`.
- Trigger: firmware đóng servo → về IDLE ngay → trong 2.5s+1s chờ `afterG`, nút FEED tay (hoặc lệnh
  MQTT nếu flow đã nhận `completed` sớm) khởi động chu kỳ mới, phá baseline/after.
- Hậu quả: `afterG` lẫn hai lần xả; delta sai mà vẫn đủ tiêu chí ổn định.
- Bằng chứng: flow chặn lệnh mới khi còn `pending/accepted` (fn-build-cmd) nên MQTT an toàn NẾU
  `completed` chỉ phát sau khi có `afterG`; nhưng tài liệu chưa bắt buộc firmware giữ BUSY/FEEDING
  suốt cửa sổ đo và chưa cấm nút tay trong cửa sổ. Controller hiện phát `completed` ngay khi đóng
  servo (không có khái niệm settling).
- Sửa: ghi rõ bất biến — `completed` (+`mass`) chỉ phát sau khi `afterG` xong; firmware giữ trạng thái
  bận/khoá nút trong cửa sổ; nút tay trong cửa sổ bị từ chối với reason riêng. Acceptance: WOKWI V3
  có kịch bản "bấm FEED trong lúc lắng → bị từ chối, afterG không đổi".

### P2 — Lớn (sửa trước khi đặt hàng / trước khi code slice)

**F-08 — IMPLEMENT_A báo sai số lượng/cột CSV (không phải lỗi file).**
- File: `.agent/tasks/upgrade-mass-history-20261024/IMPLEMENT_A.md:85` (§2.2).
- Thực tế Review đo: SHOPPING_LIST 51 data + header = 52 dòng, 17 cột (không phải "52 dòng × 16 cột");
  QUOTE_EVIDENCE 13 data + header = 14 dòng, 10 cột (không phải "14 × 10" mập mờ).
- Hậu quả: đối chiếu số học/đánh giá thiếu cột (cột thứ 17 là `notes`, chứa cảnh báo không cộng dồn).
- Sửa: đính chính một dòng trong REVIEW này là đủ; không cần sửa CSV (file toàn vẹn 17/10 mọi dòng).
  Acceptance: mọi trích dẫn sau dùng "51 data/17 cols; 13 data/10 cols".

**F-09 — `buy_qty=1` cho cả hai phương án loại trừ lẫn nhau, dễ cộng trùng khi tổng.**
- File: `docs/purchase-20261024/SHOPPING_LIST.csv:6-7` (E-04/E-04B), `:43-47` (F-01/F-02/F-05),
  `:E-14/CAL-01`; `docs/purchase-20261024/PURCHASE_BRIEF.md:99-103` (§3).
- Trigger: cộng cột `unit_price_vnd` hoặc `buy_qty` một cách ngây thơ.
- Hậu quả: HX711 12k+18k, vít F-01+F-02+F-05, chuẩn E-14+CAL-01 bị tính trùng, phá subtotal/envelope.
- Bằng chứng: E-03B đúng `buy_qty 0`, nhưng E-04B lại `buy_qty 1` song song E-04 `buy_qty 1`;
  F-05 `alternative_not_additive` vẫn `buy_qty 1`.
- Sửa: đặt `buy_qty 0` cho nhánh chưa chọn (E-04B/F-05/CAL-01) + thêm cột/ghi chú "chọn một";
  Brief §3 đã cảnh báo đúng — giữ cảnh báo, sửa số. Acceptance: tổng có trọng số theo
  `scope_status + buy_qty` không bao giờ cộng hai nhánh loại trừ.

**F-10 — Phong bì 488k thiếu 20k mica + toàn bộ cắt laser.**
- File: `docs/purchase-20261024/PURCHASE_BRIEF.md:229-245` (§4.2) vs `:156` (M-01 45k/tấm).
- Trigger: dùng 488k để chốt "vừa 500k".
- Hậu quả: 2 tấm mica = 90k nhưng dòng "Mica (2 tấm) + cắt laser" chỉ phân bổ 70k, ghi chú thừa nhận
  "mica 90k nếu 2 tấm; cắt chưa có giá" — envelope âm thầm thiếu ≥20k + toàn bộ tiền cắt.
  Cộng lại đúng phải ≥508k chưa cắt laser/công/ship đủ.
- Bằng chứng: 303+45+30+70+40=488; thay 70→90 ra 508. Danh sách KHÔNG trả trong §4.2 đã誠實 liệt kê
  công/in 3D/chén/phễu/cửa/bàn cân/vỏ/gioăng/bản lề — đúng, nhưng con số headline vẫn thấp.
- Sửa: tách "Mica 2 tấm 90k (giá 22/10, chờ báo lại)" và "Cắt laser: chưa giá" thành hai dòng,
  tổng phong bì ghi "≥508k chưa cắt/công/chén/cơ cấu". Acceptance: không có headline nào ≤500k
  khi còn dòng chưa giá.

**F-11 — Giả định VAT 10% chung và "hshop đã gồm thuế từ hậu tố SKU".**
- File: `docs/purchase-20261024/PURCHASE_BRIEF.md:208-209,214,223`; `QUOTE_EVIDENCE.csv:3-4,9-11`;
  `SHOPPING_LIST.csv` cột `vat`.
- Trigger: caka ghi "Chưa bao gồm VAT" nhưng không ghi thuế suất; hshop không công bố chính sách thuế
  trên trang sản phẩm được mở.
- Hậu quả: +5.000/2.200/2.500 và nhãn `da gom thue` thành cam kết hoá đơn, sai khi xuất VAT 8%/10%
  tuỳ thời điểm/mặt hàng hoặc shop tính khác.
- Bằng chứng: Control supplement đã cảnh báo; QUOTE_EVIDENCE trung thực ghi `khong ghi` cho HX711
  nhưng lại suy "SKU cuối V = giá đã gồm thuế" cho HC-SR04/load cell.
- Sửa: đổi nhãn thành `chua xac nhan` trừ khi seller xác nhận bằng văn bản; VAT chỉ cộng khi có hoá đơn
  mẫu/báo giá. Acceptance: mọi dòng `listed` có `vat` là nguyên văn seller, không suy diễn.

**F-12 — "Không có settings.js trong checkout → dùng memory" suy quá xa về runtime.**
- File: `docs/purchase-20261024/MEASUREMENT_AND_HISTORY_PLAN.md:211-220` (§6.1).
- Thực tế: `find settings.js` rỗng chỉ chứng minh project giao chưa cấu hình store bền; runtime
  container/userDir có thể đã có settings riêng (Control đã kiểm docs Node-RED chính thức).
- Hậu quả: kết luận sai nơi sửa (đổ cho code thay vì kiểm tra runtime), hoặc bỏ qua kiểm tra
  `contextStorage` thật trước khi chọn SQLite.
- Sửa: diễn đạt lại — "project giao không cấu hình store bền/query được; history 30 dòng RAM;
  runtime contextStorage chưa xác minh". Giữ khuyến nghị SQLite (UNIQUE+SQL đúng yêu cầu truy vấn),
  không hạ thành filesystem-context. Acceptance: câu chữ phân biệt source giao vs runtime.

**F-13 — V3-02 dùng bước 12.5g, vi phạm quy tắc ≥20g của chính tài liệu.**
- File: `docs/purchase-20261024/WOKWI_PLAN.md:83-86` (§2.2) vs `:120` (V3-02).
- Tính: raw 0–2100 cho 5kg → ≈2.38g/count; bước 12.5g ≈ 5 count, dung sai ±2.4g chiếm ~20% bước —
  pass/fail mong manh, dễ flaky trên mô phỏng.
- Sửa: nâng V3-02 lên ≥20g (ví dụ 0.35→0.375kg) hoặc nới dung sai có lý do + ghi rõ không suy ra
  ±2g phần cứng. Acceptance: mọi kịch bản đo tuân thủ floor bước của §2.2.

**F-14 — UI thiếu hai trạng thái bắt buộc: lỗi ngày và lỗi DB.**
- File: `docs/purchase-20261024/UI_STAGE1.md:315-345` (§8) vs `:395-399` (Q3).
- Có: offline/stale/pending/accepted/completed±/rejected/UNKNOWN/cân-lỗi/no-bowl/empty.
  Thiếu: (a) khoảng ngày không hợp lệ (Từ > Đến, định dạng, quá khứ/tương lai) — Q3 mới hỏi
  preset vs picker mà chưa định nghĩa lỗi; (b) `db_write_failed` ("Lịch sử chưa ghi được",
  không cộng số chưa lưu) đã có trong MEASUREMENT §6.8 nhưng chưa vào ma trận UI.
- Sửa: bổ sung hai hàng vào §8 ở Stage 2 (không cần làm lại Stage 1). Acceptance: direction được
  chọn vẫn dùng được khi DB lỗi/ngày sai mà không hiện 0/số bịa.

**F-15 — E-07: spec "1 LED + 1 trở" nhưng SL lắp 2 / dự phòng 2.**
- File: `docs/purchase-20261024/PURCHASE_BRIEF.md:116`; `SHOPPING_LIST.csv:10`.
- Sơ đồ §2 chỉ có 1 LED (GPIO2+330Ω). SL 2 không giải thích (2 màu? 2 vị trí?).
- Sửa: chốt 1 hay 2 LED, đồng bộ spec↔số lượng. Nhỏ nhưng ảnh hưởng gói mua.

**F-16 — F-03 giá 1.620đ là đơn giá chiếc, gói 10 = 16.200đ, dễ đọc nhầm.**
- File: `docs/purchase-20261024/SHOPPING_LIST.csv:43`; `QUOTE_EVIDENCE.csv:14`;
  `PURCHASE_BRIEF.md:178` (bảng F-03 không ghi giá).
- Sửa: ghi cả hai (1.620đ/chiếc; ~16.200đ/gói 10) + ngày 22/10 chờ báo lại. Acceptance: không dòng
  `carried` nào chỉ có đơn giá chiếc mà cột mua là gói.

### P3 — Nhỏ / ghi nhận (không chặn gate, sửa cùng lượt giấy)

- **F-17 — Mật độ xốp 0.35–0.45 kg/L là khoảng tham khảo không nguồn.** File
  `PURCHASE_BRIEF.md:§7.1`. Đã ghi "phải đo bằng hạt thật (M1)" — đạt yêu cầu tối thiểu; chỉ cần
  không dùng ví dụ 6.3L để chốt kích thước thùng. Acceptance: M1 đo 3 lần trước khi cắt thùng.
- **F-18 — E-09/W-04/W-06 để trống SL lắp.** `PURCHASE_BRIEF.md:118,148-150`. Chấp nhận được cho
  tiêu hao, nhưng Stage đặt hàng cần chốt số (1 bộ/1 hộp/1 gói là đủ, ghi rõ).
- **F-19 — M-08 `pack_note` ghi "gói" nhưng `buy_qty` là 4 chiếc.** `SHOPPING_LIST.csv:M-08`.
  Đồng bộ đơn vị.
- **F-20 — Tin nhắn dặn vít "báo giá theo gói 50" nhưng F-03 gói 10, F-04 gói 20.**
  `TIN_NHAN_GUI_NGUOI_QUEN.md:§1(20)` vs `SHOPPING_LIST.csv`. Sửa câu thành "theo gói bán sẵn".
- **F-21 — `strftime('%Y-%m-%d %H', ts/1000+25200, 'unixepoch')` dùng số giây float.**
  `MEASUREMENT_AND_HISTORY_PLAN.md:340-343`. SQLite chấp nhận nhưng nên `CAST(... AS INTEGER)`
  để biên giờ deterministic. Sửa cùng F-02.
- **F-22 — Hệ số hiệu chuẩn lưu NVS tồn tại qua reboot nhưng có thể mất khi flash lại.**
  `MEASUREMENT_AND_HISTORY_PLAN.md:§2.3(5)`. Bổ sung: backup hệ số + `calVersion` vào backup DB/giấy,
  hiệu chuẩn lại sau flash.
- **F-23 — `mock.log` khả biến (mtime 16:27 hôm nay), Wokwi serial/run từ 11:00–11:05.**
  Không phải Wokwi evidence, không freeze/hash, không đóng gói ở checkpoint này.
- **F-24 — Tương phản chưa định lượng, dark mode hoãn.** `UI_STAGE1.md:§7,§11(Q2)`. Chấp nhận ở
  Stage 1 (đã có token + reduced-motion + color+icon+text); Stage 2 cần contrast pass + target ≥44px.
- **F-25 — Servo/tồn kho chưa xác thực biến thể.** `QUOTE_EVIDENCE.csv:6-7`. Brief đã làm đúng:
  ghi 75k + "trang không ghi tồn kho", phân biệt MG995R 70k liên quan (Control supplement), yêu cầu
  ảnh nhãn + đo tai (M4). Giữ nguyên yêu cầu, không chốt mua online.

### Điểm đúng cần giữ (không phải finding, ghi để không sửa lùi)

- Subtotal 297k/303k + VAT-range chỉ là phép cộng trên giá niêm yết, đã ghi rõ "không phải tổng dự
  án", liệt kê đầy đủ món thiếu (`PURCHASE_BRIEF.md:225-227`) — đúng chuẩn RFQ.
- `scope_status` ba loại + cảnh báo không cộng nhánh loại trừ (§3) — đúng; chỉ sai `buy_qty` (F-09).
- Phân biệt ESP32 header 2.54mm vs lỗ gá, vít horn vs vít bắt servo, ren load cell phải đo (A1/A3,
  F-01…F-05, M3–M5) — đúng, sửa được lỗi BOM cũ.
- Echo 1k/2k → 3.33V + yêu cầu đo tại GPIO19 (§6.3); HX711 3.3V theo DVDD=MCU + đánh đổi 34% +
  đo DOUT/M11 (§6.2) — đúng hướng, không hứa chạy.
- Nguồn servo nhánh riêng + tụ sát servo + cầu chì + cấm lấy từ VIN bo (§2, §6.1); dây 20AWG/24AWG
  thay 14AWG quá cỡ (P-05) — nhận xét đúng mực (quá cỡ/khó hàn, không gán "sai an toàn").
- Thùng là khối lượng + công thức từ mật độ xốp đo được (§7.1); chống kẹt bằng hình học, không hứa
  mô-men (§7.2, D-07 giữ nguyên giả thuyết) — đúng.
- NULL-not-zero, ba chỉ số completed/measured/missing, `SUM` bỏ NULL, AVG chỉ trên measured,
  half-open `[start,end)`, ví dụ biên 16:59:59Z/17:00:00Z, cấm `BETWEEN 23:59:59` (§6.6–§7, §8 T5) —
  đúng; chỉ sai tên cột (F-02).
- Giữ lifecycle pending/accepted/completed/rejected/timeout/resolve, không retry/không xả bù (§5,
  khớp fn-ack/fn-sweep/fn-resolve) — đúng.
- Wokwi: V3 thư mục riêng, W2/V2 đóng băng; servo không làm tăng cân, `load` là input tay; raw
  0–2100 ≈2.4g/count, không hứa ±2g từ mô phỏng; token chỉ ghi tồn tại/chưa xác minh hiệu lực,
  không in; host+port thật, SAN khớp, không setInsecure, Docker DNS ≠ Internet; 5 tầng L1–L5 tách
  riêng (§1–§8) — đúng; chỉ sai tên flag (F-04) và bước V3-02 (F-13). Nhận định "log 24/10 dừng ở
  Wi-Fi → chưa tới MQTT" đúng phạm vi một run, không khái quát hoá.
- UI: ba hướng khác cấu trúc (timeline 1 cột / console rail+bảng / 2 dải+2 cột), có tradeoffs,
  đề xuất C nhưng chờ duyệt (§7, §10–§11); Before|After|Why (§5); trạng thái UNKNOWN an toàn trong
  Công cụ (§8, Q5); giữ 3.6.6 có lý do, không migrate ngầm (§12); Telegram chỉ nhận logic + evidence
  người dùng, không nhận live-flow mới (§2); ảnh 22/10 chỉ dùng cho IA, thừa nhận thiếu ảnh themed
  (§1); skill đường dẫn trung thực, Emil chưa cài ghi rõ (§6.3); prototype Control ghi rõ chưa duyệt
  (§13) — đúng Stage 1. Chỉ thiếu hai trạng thái (F-14).

## 3. Bốn verdict riêng biệt

1. **Purchasing — READY TO DISCUSS/QUOTE, NOT READY TO ORDER.**
   `TIN_NHAN_GUI_NGUOI_QUEN.md` + Brief + CSV đủ để gửi người quen xin báo giá/tư vấn (khung RFQ
   đúng, giá tham khảo có URL/ngày, phân biệt lắp/dự phòng/gói, liệt kê món chưa giá, điều kiện
   nghiệm thu M1–M12). Chưa được đặt hàng: còn F-09→F-11 (số lượng nhánh loại trừ, envelope thiếu,
   VAT), F-15/F-16 (LED, giá gói), và toàn bộ M1–M8/U1–U4 (ren, tai servo, lỗ ESP32, mật độ hạt,
   tồn kho/biến thể servo, công/ship) không thể chốt trên giấy.

2. **Measurement/history design — BLOCKED (cần sửa trên giấy, chưa code).**
   Hướng đúng (bowl-cell 5kg + chặn quá tải, NULL-not-zero, half-open VN, UNIQUE+transaction) nhưng
   F-01 (trung thực metric khi mèo tiếp cận), F-02 (cột SQL), F-03 (literal timeout), F-05 (ngưỡng
   no-food), F-06 (overload-stop detector), F-07 (khoá cửa sổ lắng) là lỗi chặn. Sửa xong trên giấy
   mới sang slice DB tạm/firmware. Không có gram/E2E/hardware nào được công nhận ở đây.

3. **Wokwi plan — READY FOR BOUNDED L1–L3 SAU KHI SỬA GIẤY; L4 BLOCKED.**
   Khung V3 (slice riêng, 6 kịch bản, tier L1–L5, token/CA/port/TLS) đúng và đủ chi tiết để chạy
   compile/lint/simulator cục bộ sau khi sửa F-04 (tên flag) + F-13 (bước V3-02) + F-07 (kịch bản
   nút-trong-lúc-lắng). L4 (tunnel→broker→Node-RED) blocked cho tới khi có host+port thật, cert SAN
   khớp, tài khoản broker — đúng như kế hoạch đã ghi NOT RUN.

4. **UI Stage 1 — READY FOR HUMAN DIRECTION CHOICE (thiếu 2 trạng thái bổ sung ở Stage 2).**
   Ba hướng khác cấu trúc thật, audit Before|After|Why đầy đủ, tradeoffs rõ, 5 câu hỏi consequential
   (Q1–Q5), không tự duyệt/migrate/prototype. F-14 (date-validation, DB-failure) bổ sung ở Stage 2,
   không cần làm lại Stage 1. Không chọn thay người dùng; đề xuất C chỉ là tư vấn.

## 4. Việc tiếp theo

### 4a. Cho Implement (sửa giấy, không code/chạy ở lượt này)

1. MEASUREMENT: sửa F-02 (cột thời gian chuẩn `completed_at`/`recorded_at`), F-03 (literal
   `timeout`/`resolved_unknown` + comment enum), F-05 (floor no-food + status riêng), F-06 (khe chặn
   là tạm + tiêu chí detect hoặc hạ thành suspect), F-07 (bất biến completed-sau-afterG + khoá nút),
   F-01 (điều kiện vật lý/giám sát cho số `ok`), F-12 (diễn đạt memory/runtime), F-21 (CAST int).
   Đồng bộ T2/T3/T4/T5 expected theo literal/cột mới.
2. WOKWI: sửa F-04 (flag `-D MQTT_PORT=`), F-13 (V3-02 ≥20g), thêm kịch bản nút-trong-lúc-lắng (F-07).
3. PURCHASE/CSV: sửa F-09 (`buy_qty 0` cho E-04B/F-05/CAL-01 + "chọn một"), F-10 (tách mica 90k và
   cắt-chưa-giá, headline ≥508k), F-11 (VAT/seller-verbatim), F-15 (LED 1 vs 2), F-16 (giá gói F-03),
   F-19/F-20 (đơn vị/gói, câu nhắn vít). Không đổi giá `listed` đã kiểm.
4. UI: bổ sung F-14 vào ma trận trạng thái ở Stage 2 (date-invalid, db_write_failed); giữ Q1–Q5
   chờ người dùng. Không dựng prototype, không sửa flow.
5. Mỗi sửa là edit tài liệu + băm lại + báo drift; giữ W2/V2/flow/firmware nguyên. Không PASS/E2E.

### 4b. Yêu cầu nghiên cứu cho Control (mục tiêu, không làm thay Review)

1. Xác nhận nguyên văn chính sách thuế/ship của 4 seller (chotroihn/hshop/dientutuyetnga/caka):
   VAT suất nào, đã/không gồm thuế theo hoá đơn (không suy từ hậu tố SKU), ship từng đơn — phục vụ F-11.
2. Xác nhận biến thể MG996R 180° + tồn kho + ảnh nhãn/horn (phân biệt MG995R 70k liên quan), và
   HX711 thay thế 18k còn hàng thực (không chỉ add-to-cart) — phục vụ F-25/U4.
3. Đối chiếu `node-red-node-sqlite` 2.0.1 với Node/container/platform mục tiêu (native rebuild,
   restart persistence, multi-statement transaction trong một node) + xác nhận mount `/data/mypet`
   cùng volume flows.json — phục vụ slice DB sau, không cài ở checkpoint này.
4. Đối chiếu FlowFuse Dashboard migration guide với 33 node `ui_*` hiện có (khối lượng viết lại,
   widget/template thủ công) để giữ khuyến nghị "giữ 3.6.6" có căn cứ — không migrate.
5. Kiểm chứng datasheet/load-cell 5kg (ren M4/M5, độ võng định mức) để chốt khe chặn quá tải —
   phục vụ F-06. Mọi tra cứu ghi file riêng, không sửa tài liệu đã băm của Implement.

### 4c. Quyết định/đo cho người dùng + người quen (không thể làm thay)

1. Gửi `TIN_NHAN_GUI_NGUOI_QUEN.md`, thu: báo giá từng món, món nào người quen có sẵn, công
   hàn/cắt/in bao nhiêu, gom mấy đơn + ship, mượn cân chuẩn ở đâu (U1–U4, FAB-01…03, SHIP-01, CAL-01).
2. Đo M1–M8 trước khi chốt mua/cắt: hạt lớn nhất + mật độ xốp (M1), thùng/miệng/nắp (M2), ESP32
   lỗ/USB (M3), servo nhãn/khoảng lỗ (M4), load cell ren/khoảng lỗ/cáp (M5), chén rỗng (M6),
   miệng xả/hành trình (M7), hộp điện tử (M8). Không có số này thì vít/mica/miệng xả vẫn là đoán.
3. Chốt: ESP32 hiện có có dùng được không (bỏ E-01 = tiết kiệm 95k)? Chấp nhận thực tế >500k nếu
   tính công (D-09/D-19)? Chọn UI A/B/C + trả lời Q1–Q5 (§11 UI_STAGE1)? Chấp nhận metric "giám sát/
   không tiếp xúc" (F-01) hay yêu cầu che chắn vật lý?
4. Dừng tiến trình mock Python đang ghi `mock.log` trước khi đóng gói bằng chứng bất kỳ (U12/F-23);
   Review không dừng thay.
5. Không đặt hàng, không chuyển tiền, không chốt cắt laser/in 3D cho tới khi có báo giá + số đo.

## 5. Slice triển khai an toàn nhỏ nhất (đề xuất, không thực hiện ở đây)

**S0 (giấy, làm trước, không cần phần cứng):** sửa F-01→F-04 + F-08→F-13 trên tài liệu, băm lại,
kiểm SQL bằng đọc (không chạy DB). Tiêu chí vào S1: REVIEW delta xác nhận 4 verdict chuyển thành
Purchasing-RFQ giữ nguyên, Measurement/Wokwi-READY-BOUNDED, UI-direction đã chọn.

**S1 (mua, không code):** người dùng gửi tin nhắn → thu báo giá → điền `unit_price_vnd` thật +
`price_status=quoted` → chốt danh sách cuối theo M1–M8. Không mua trong lượt Implement. Test: mọi
dòng `listed` có URL/ngày hoá đơn; không headline ≤500k khi còn dòng chưa giá.

**S2 (DB tạm, không broker/firmware/flow):** trên `/tmp/mypet-test-<pid>.sqlite` (xoá sau chạy),
viết trước 10 test T1–T10 đã sửa (F-02/F-03/F-05): restart-giữ-liệu, giao lặp 3×, ACK muộn 40s,
NULL-interference, biên 16:59:59Z/17:00:00Z half-open, DB-readonly vẫn ACK + banner, retained
không tạo cycle, migration 2×, thiếu bootId không trùng thống kê, no_bowl → NULL. Dừng khi 10/10
trên DB tạm; không cài module vào container, không sửa flow.

**S3 (Wokwi L1–L3, không tunnel):** copy V2→V3 + `scale.h` header-only + diagram HX711 5kg +
`HX711@0.7.5` + CA throwaway chỉ trong môi trường build; build local → lint → V3-01…V3-06
(đã sửa bước + thêm ca nút-trong-lúc-lắng), timeout mô phỏng tường minh (không dùng 6s mặc định).
L4/L5 ghi NOT RUN. Không mở tunnel/provision thật.

**S4 (UI Stage 2, sau khi chọn hướng):** foundation + static prototype + visual QA + hai trạng thái
F-14; không nối broker, không import flow.

Thứ tự bắt buộc: S0 → (quyết định UI + báo giá/M-đo) → S2/S3 song song được (thư mục/cwd riêng),
S4 sau khi có direction. Mỗi slice có allowlist + hash + test bounded + báo NOT RUN phần chưa làm.

## 6. Handoff tiếng Việt cho Control

> Control thân mến — Review A đã xong, file này là kết luận độc lập.
> 7 tài liệu khớp hash IMPLEMENT_A, flow/firmware khớp, W2 đóng băng; chỉ SOURCE_OF_TRUTH drift
> đúng kỳ vọng (phân vai/research). CSV đủ 51 data/17 cột và 13 data/10 cột, IMPLEMENT_A ghi thiếu
> 1 cột — không phải lỗi file.
> Mua hàng: chỉ đủ gửi xin báo giá, chưa đặt được (trùng nhánh E-04B/F-05, phong bì thiếu ≥20k mica
> + tiền cắt, VAT suy diễn, LED/gói F-03, toàn bộ số đo M1–M8 và công/ship còn mở).
> Đo/lưu: blocked trên giấy — cân chén không trung thực khi mèo tự do chạm/ăn (cần điều kiện vật lý
> hoặc giám sát), query sai cột `ts`, UPSERT sai literal `unknown`, thiếu ngưỡng no-food, detector
> chặn quá tải và khoá cửa sổ lắng chưa định nghĩa.
> Wokwi: L1–L3 sẵn sàng sau khi sửa tên flag port và bước 12.5g; L4 chờ host/port/cert thật.
> UI: đủ 3 hướng để người dùng chọn (đề xuất C là tư vấn), bổ sung lỗi ngày + lỗi DB ở Stage 2.
> Nhờ Control xác minh VAT/ship 4 seller, biến thể/tồn kho servo-HX711, tương thích sqlite native +
> mount /data, migration dashboard và datasheet cell (khe chặn) trong file riêng; người dùng cần gửi
> tin nhắn, thu báo giá, đo M1–M8, chọn A/B/C + Q1–Q5 và dừng mock trước khi đóng gói. Không có gì ở
> đây là PASS/E2E/hardware/MANUAL_PASS.
