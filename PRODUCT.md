# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
- Primary: the cat owner (today the student developer himself) on a laptop browser, checking whether Mun ate, how much food is left in the hopper, and feeding an extra meal when needed. Laptop-first; mobile browser must still work.
- Secondary: the same person in developer mode, opening a collapsed developer panel for device state, sequence numbers, guard reasons and unresolved requests.
- Demo audience (05/12/2026): the course lecturer watching a live demo of the IoT system.

## Product Purpose
MyPet is a student IoT cat feeder (course project #27). An ESP32 measures the hopper level with an HC-SR04 ultrasonic sensor and opens a servo-driven gate (through a PCA9685) to drop food. A Node-RED dashboard shows device status, food level and meal history, runs the 07:00 and 18:00 schedule, and lets the owner feed now. Success: the owner can trust what the screen says about the real feeder, and never gets a feed that the system cannot account for.

## Positioning
The screen is honest about what the machine can prove. A feed is shown in two stages (accepted, then completed), a lost reply is shown as "Chưa rõ kết quả" rather than success, and grams stay "Chưa cân" until a scale exists. Commands are blocked while the device is offline, the data is stale, the level is ≤ 5 % or a previous result is still unknown.

## Operating Context
- Device and dashboard talk over EMQX Cloud (MQTT over TLS); history is stored in MongoDB Atlas by Node-RED only.
- Mechanism (planned, not yet built): an upside-down bottle as hopper, the servo gate at the bottle mouth, a bowl below; the ultrasonic sensor looks down into the hopper.
- Demo context: laptop on a desk, ESP32 on USB, servo powered; the lecturer cares about understanding MQTT, Node-RED and how signals flow.

## Capabilities and Constraints
- Stack (confirmed 03/12/2026): keep Node-RED Dashboard 3.6.6 `ui_template` (AngularJS 1.8). No separate frontend for now.
- Real-time inputs: online/offline (LWT), level % with freshness, device state (IDLE/FEEDING/FAULT), command progress, toasts for low food / sensor fault / recovered.
- History: per-day meals (schedule vs extra), 7/30-day view, level samples for 7 days; projection "đủ cho Mun khoảng N ngày" only when enough samples.
- Known limits: ACK "completed" means the chip took the command, not that the gate physically moved or grams fell; no camera; no scale (HX711) yet.
- Deadline: redesign must run before the 05/12 demo; flow changes still go through Review before production.

## Brand Commitments
- Pet: black cat named **Mun**; photo will come later.
- Voice: the owner's, in Vietnamese. Say "cho ăn" (never "xả"), "Mới"/"Cũ" (never "Vừa đo"), "Lỡ bữa", "Mất kết nối", "Chưa cân". Avoid builder/AI-sounding phrasing; technical terms live only in the developer panel.
- User direction (17/11): professional, minimal, catchy, information-complete. The illustrated hopper with kibble is liked and should become a clearer picture of the real mechanism (bottle, gate at the mouth, bowl).

## Evidence on Hand
- Live device data via the stage dashboard (03/12): real feed completed and observed by the user; LWT offline shown.
- No real meal history beyond MOCK/test rows; no gram data; no cat photo. Do not fabricate any of these.

## Product Principles
1. Never claim more than the device proved.
2. The owner's question first ("Mun ăn chưa? Còn bao nhiêu hạt?"), engineering detail second.
3. A blocked action always says why, in plain words.
4. Calm by default; alerts only when the owner must act.
