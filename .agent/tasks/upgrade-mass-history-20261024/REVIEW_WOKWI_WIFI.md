# REVIEW_WOKWI_WIFI - pre-fix source assessment + regression expectations (read-only)
Date: 2026-10-26. Reviewer: independent Review (Muse 1.3 Contributor).
Scope: read-only assessment of current pre-fix ensureWifi lines 423-432 in
firmware/pet_feeder_esp32/src/main.cpp and mirrored simulation/wokwi_v2/
sketch.ino, plus regression expectations Implement fix must satisfy.
No firmware mutation, no runtime, no secrets, no W2 changes. E2E scripts and
evidence are reserved for the later separate review; claims are not merged.
## 0. Source pins (self-measured)
- firmware/pet_feeder_esp32/src/main.cpp lines 424-432
- simulation/wokwi_v2/sketch.ino lines 424-432 (byte-identical guard,
  verified line-for-line)
- constexpr WIFI_RETRY_MS = 5000 (both files, line 92)
- unsigned long lastNetRetryMs = 0 (both files, line 128)
- loop() calls ensureWifi() unconditionally every iteration (line 535 area)
## 1. Pre-fix logic assessment (lines 424-432, both files)
Quoted guard (identical in both files):
  if (WiFi.status() == WL_CONNECTED) return;
  unsigned long now = millis();
  if (now - lastNetRetryMs < WIFI_RETRY_MS && WiFi.status() != WL_IDLE_STATUS) return;
  lastNetRetryMs = now;
  Serial.print NET wifi connecting ssid= + println WIFI_SSID;
  WiFi.begin(WIFI_SSID, WIFI_PASS);
Defect (source-level, confirmed by reading): the cooldown on line 427 is
bypassed whenever status()==WL_IDLE_STATUS. ensureWifi() runs every loop()
iteration with no delay, so a stuck IDLE interface triggers WiFi.begin() at
loop rate (thousands/sec), each call re-arming association state and
printing one NET line per call. Cooldown then never applies exactly when an
attempt is thought to be in flight. This matches Control-reported Wokwi
starvation (per-loop begin, serial flood, never associates). Control runtime
observation is Control evidence, NOT independently verified here (no runtime
run in this review).
Adjacent facts (read-only, for the fix review): lastNetRetryMs is shared
between ensureWifi (line 428) and ensureMqtt (line 449); ensureMqtt is
already gated on WL_CONNECTED and on controller FEEDING exclusion
(C-B05/F-05/F-17, loop lines ~541-544). millis() subtraction is unsigned
and overflow-safe. Control states separate clocks/throttle are pending in
Implement scope; this review takes that as given and does not duplicate it.
W2 snapshot (simulation/wokwi_week2) untouched by this assessment.
## 2. Regression expectations (observable, for the post-fix review)
R-WIFI1: bounded attempts. Boot with valid AP shows at most one NET wifi
connecting line per cooldown window, not a per-loop flood; association
completes to WL_CONNECTED in bounded sim time; loop stays quiet on wifi
while connected.
R-WIFI2: no re-begin during in-flight attempt. Within a cooldown window
after a begin, no further WiFi.begin regardless of IDLE vs DISCONNECTED
reading; serial stays quiet between spaced attempts.
R-WIFI3: failure bounded. Unknown SSID / bad auth yields spaced retries
(lines >= cooldown apart), finite burst behavior documented; device work
(sensor cadence, FEED servo, fault LED) keeps running during outage.
R-WIFI4: post-connect drop recovers. First re-begin promptly after drop,
then throttled; MQTT path still gated on WL_CONNECTED; separate throttle
clocks must not starve each other (mqttReady eventually true).
R-WIFI5: no behavior regressions. Existing T2 semantics green (sensor,
FEED single-cycle, FAULT block, single-press); C-B05/F-05/F-17 holds (no
connect/poll/publish while FEEDING).
R-WIFI6: evidence bar for fix sign-off. Pinned fixed files + line range,
full boot-to-associate serial log with timestamps, Wokwi diagram/config
pins, build log; token/secret-free. Review compares against these lines,
not against paraphrase.
## 3. Verdict and boundaries
Pre-fix assessment: GUARD DEFECT CONFIRMED ON SOURCE (line 427 bypass on
WL_IDLE_STATUS -> per-loop WiFi.begin + serial flood, cooldown defeated).
Starvation causality at runtime remains Implement/Control runtime evidence
until Wokwi logs arrive; this file records the defect location and the bar
the fix must clear, only.
NOT TESTED: real Wokwi run, association timing, E2E scripts/evidence
(separate review pending), hardware, grams. No MANUAL_PASS. No firmware
mutation, no runtime, no secrets touched, W2 untouched.
## 4. Handoff (Vietnamese)
Control than men - da doc xong guard pre-fix dong 423-432 ca hai file
(giong het nhau) va ghi san ky vong hoi quy. Loi nam o dong 427: trang
thai IDLE cho phep goi lai WiFi.begin moi vong loop, lam tran serial va
khong bao gio lien ket. Fix can gioi han so lan thu, cach khoang, giu may
chay binh thuong khi mat mang va bao ve FEEDING. Chua cham firmware, chua
chay runtime, chua doc secret, W2 nguyen. Cho pins Implement va evidence
E2E de review tiep. Dung tai day.
