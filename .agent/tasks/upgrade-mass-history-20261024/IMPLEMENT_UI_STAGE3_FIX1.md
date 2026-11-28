# IMPLEMENT_UI_STAGE3 — Control check of candidate cb71856f…: not ready for Review

Control verified the manifest (18/18) and hashes. Control then rendered `preview/stage3-preview.html` in Chromium
at 1440 px (screenshot `evidence/control-preview-desktop.png`). Two blocking problems:

1. **The preview does not run.** Console: `ReferenceError: scope is not defined` at load. Every binding shows as
   raw text (`{{s3.ui.online ? ...}}`, `{{s3.ui.levelText}}`, `{{s3.history.note}}`). Make the preview bootstrap
   the real template with the bundled AngularJS (`tests/angular.min.js`) and a shim that provides `scope`,
   `msg`, `send` exactly as node-red-dashboard 3.6.6 does for `ui_template`, then feeds sample messages for:
   connected with scale, connected without scale, disconnected, command in progress, command timeout.
   Add a way to switch between these samples on the page. Control will screenshot it; it must render with
   zero console errors (favicon 404 aside).
2. **Design fidelity is far below the approved prototype.** `stage3-template.html` is 7 KB against the 33 KB
   prototype. Missing or changed: the feeder cross-section canvas (hopper glass, solid lid/neck, bowl, kibble,
   level ticks, kibble drop), the black-cat avatar, the meal calendar rows with kibble dots sized by grams,
   axis 05:00–22:00, per-day totals with the 40 g bar, row expansion, legend; the steps under the feed button;
   type scale and spacing. Port the prototype's markup, CSS and drawing code nearly verbatim from
   `prototypes/mypet-stage3/index.html`, replacing only the sample-data functions with data from the flow
   per `DATA_MAP.md` and the Control decisions (no projection, "Không có ghi nhận", symbolic bowl, light only).
   Keep the copy exactly as the prototype unless the data map forces a change; list every change.

Keep everything else: the dispatch/history functions, the 36 tests (extend them for the new bindings), the
delta rules, the hard constraints. Rebuild the manifest. Reply with the new sha256, node count, delta counts and
test totals. Timebox 60 minutes.
