# IMPLEMENT_UI_STAGE3 — Control check of df67ce85…: close, three defects left

Control rendered the preview in Chromium at 1440 and 390 px (screenshots in `evidence/control-preview-*.png`).
Calendar, hero sentence, bowl and mobile layout are now right. Fix these before Review:

1. **AngularJS infinite digest (blocking).** Console at load:
   `Error: [$rootScope:infdig] 10 $digest() iterations reached` with watcher `fn: d`, values changing 14 → 16.
   Some binding calls a function that returns a new array/object or a different value on every digest
   (likely the calendar dots/days or a time-dependent value inside `ng-repeat`). In the real dashboard this can
   stall updates. Compute the view model once per incoming message (or per timer tick) into scope properties and
   bind to those; no function in a watch expression may return a fresh object or depend on `Date.now()`.
   Add a test that bootstraps the template with the bundled AngularJS, runs `$digest()` for every preview
   fixture and fails on any `infdig` or other `$exceptionHandler` call.
2. **Future slot drawn as eaten.** In fixture "Đã kết nối · có cân" at 10:00 VN, today's 18:00 slot is a filled
   kibble. A slot later than now today must be the dashed "Chưa tới" outline, never filled, whatever the sample
   says; make the sample consistent too.
3. **Mark styles.** Afternoon meals use the lighter kibble colour (`pm` in the prototype); the extra feed (T7
   12:40 in the sample) needs the ring style from the legend. Days whose total is "Chưa cân" still show the
   meals count bar.

Same constraints; rebuild manifest; reply with sha256, node count, delta counts, test totals. Timebox 30 minutes.
