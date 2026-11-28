# Production live row — 27/10/2026 12:21 +07

**Trạng thái:** `PRODUCTION_ROW_COMPLETED` từ **Wokwi simulated ESP32** trên production topics
`iotmypet27/feeder01/*`; không hardware, không grams.

## Bằng chứng gốc

- `evidence/PRODUCTION_DEMO_ROW_20261027.json`
- `evidence/portA-production-live-20261027.jpg` — SHA-256 `cd7cf107e03db285c1647815812cf24c89171a3cecc495e3bb4d4ca9aeb5434f`
- `work/production-demo-20261027/control-wokwi-production-56329-clock-align.out.log`

## Kết quả

| Item | Giá trị |
|---|---|
| Command completed | `mvq8kebbsuvpi6` — accepted → completed, `reason=ok` |
| Command rejected | `mvq8hfzp9nc8rt` — `rejected`, `reason=expired` (guard evidence) |
| DB | **2 commands / 2 cycles** |
| Completed cycle | `dispensed_g=NULL`, `mass_status='not_reported'`, `net_bowl_delta_g=NULL` |
| Dashboard | Hôm nay **1 cữ · — · thiếu 1**; 7 ngày **1 cữ · — · thiếu 1 · trễ 0** |
| Final production flow | `3012a90f6875d0fafb9f402335308a8d990c89e772f8a867e0fb9b43cf24de7b`, **132 nodes**, no clock-align |
| Temporary shim | `b36d0c106d808bd9114ee708ecec0ebb0388d3b2f64222601fceeff390527cdb`, 133 nodes, `prod-clock-align`, **restored** |
| Production source | `b4c007403abd667784bebc4ea6c74d189feba508541b2203fe088d09a19f3f30` unchanged |

## Diễn giải

- Đây là một cữ **thật qua production MQTT/Node-RED/DB**, nhưng thiết bị là **Wokwi simulated**.
- Wokwi RTC lệch wall clock; temporary flow shim `prod-clock-align` được dùng để tạo `issuedAt`
  phù hợp, sau đó **gỡ bỏ** và restore flow `3012a90f…` 132 node. Không sửa production source.
- Lệnh `expired` bị từ chối được giữ lại như bằng chứng guard; không xoá/không seed.
- Không có HX711 nên `dispensed_g=NULL`; UI hiển thị `—`/thiếu số đo, không phải 0 g.
- **Không rerun live**; không chỉnh production; không fake ACK/row.

## Không claim

Không hardware, không gram thật, không servo/cửa thật, không manual acceptance. Video/báo cáo cuối
vẫn là việc của packet.
