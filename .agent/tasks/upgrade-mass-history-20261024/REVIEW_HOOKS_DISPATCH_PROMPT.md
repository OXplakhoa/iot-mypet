You are independent Review for IoT MyPet. Control has wired four lifecycle hooks into the real history writer and tested them on an isolated stage with a fake MQTT device. Verify independently; do not trigger any production feed or modify real runtime.

READ
Workspace /Users/khoado/Documents/ChatGPT/IoT_MyPet. Read AGENTS.md, SOURCE_OF_TRUTH.md, CONTROL_PROMOTION_READINESS.md, CONTROL_HOOKS_IMPLEMENTATION.md, CONTROL_HOOKS_EVIDENCE.json, work/hooks-stage-20261026/{stage-flows.json,real-flows-hooks.json,stage-db-after-resolve.json,stage-db-after-late-ack.json,stage-nodered.log}, the real flows before/after hashes, and the four function nodes in stage and real.

PINS
stage-flow 834cdb1acd66828f0598a14969c8311ca98ca9d9ef9d56f8075dd6eedf3408a4
stage-db-after-resolve 59a8fec68bf25dd51d6cab0623f5d606c48b4d3f3abc454591758df41d991cbf
stage-db-after-late-ack e61f665907beb83b075171eb071d7e263ff99622e80736df43406fe3adebdb08
stage-log e6eb31dff733a0dcd848dd5cef0994084692f6656e2a2661dcb4ee91975bbc5d
real-before db866716284347c65b0a1fa3eb0b801307d5880ea2f1db7282a22de877e56ad4
real-after a0dc4678c018f00753078aea879d20f6c0b4e956ca235bafd171502430ad7e68
backup /Users/khoado/IoT_MyPet_backups/iot-nodered-20261026-164408-before-hooks (manifest 4a51c3ee...)

CHECK
1. Source delta: only four function nodes changed plus five link/link-in nodes; existing output indices/behaviour preserved; function output counts are 5/4/3/4. `link-pending`, `link-ack`, `link-timeout`, `link-resolve` -> `hist-link-in` -> `hist-writer`. Real flow has 116 nodes, 3 tabs, no `stage-*` nodes, no stage broker.
2. Stage evidence: pending/accepted/completed 9 g; timeout with NULL grams; resolve -> resolved_unknown; rejected; late completed ACK -> completed_after_timeout. Confirm the late ACK grams NULL is explained by missing accessMode, not a false claim. Confirm stage DB/log are consistent and no real broker was used.
3. Real runtime: logs show `Started flows`, `sqlitedb:history-db opened`, real MQTT TLS connected, no missing types, `/settings` 401, DB production 0/0, no command/inject was triggered. Stop was graceful (exit 143, 2.7 s).
4. Safety: no production feed command, no real MQTT publish, no real flow tab MyPet/flow_01 overwrite. Check the real flows hash and backup. Check whether a late ACK with accessMode would set grams; inspect writer code and report as limitation if not.

OUTPUT
Write ONLY task REVIEW_HOOKS.md and REVIEW_HOOKS_EVIDENCE_20261026.json. Include full hashes, per-hook closure, findings with file:line/consequence/correction, verdicts separately for stage test, real hook source/startup, and untested production feed/UI/firmware/grams. Do not modify real/stage candidate flows, do not start/stop production, do not send MQTT, do not contact sessions. End with a concise Vietnamese handoff and STOP.
