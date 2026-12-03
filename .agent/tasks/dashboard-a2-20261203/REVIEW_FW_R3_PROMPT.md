# REVIEW: firmware r3 diagnostic telemetry (independent)

You are the Review run. Do only this prompt; do not edit the reviewed files, do not flash, open no serial port, do not
read real secrets. Review copies (real files, not symlinks): `/private/tmp/claude-501/-Users-khoado-Documents-ChatGPT-IoT-MyPet/c90d7a1c-ba3e-4067-99f2-ebde38235f7e/scratchpad/fwreview-r3/r2` (baseline, flashed and reviewed PASS WITH INFO)
and `/private/tmp/claude-501/-Users-khoado-Documents-ChatGPT-IoT-MyPet/c90d7a1c-ba3e-4067-99f2-ebde38235f7e/scratchpad/fwreview-r3/r3` (candidate). Implement prompt: `.agent/tasks/dashboard-a2-20261203/IMPLEMENT_FW_TELEMETRY_PROMPT.md`.

Check: (1) diff r2→r3 limited to the telemetry additions (rssi, heapFree, chipTempC, fw), README and tests; no change to
feed/gate/guard/ACK/outbox behaviour; (2) new reads never run while the gate is open (F1 rule) and cannot block the
loop; (3) JSON stays within buffers and MQTT packet size at worst case (negative rssi, 6-digit heap, temp formatting
like -0.0 or NaN from temperatureRead); (4) rssi omitted when Wi-Fi down; (5) tests are meaningful, not tautological;
re-run `python3 tests/run-fw-port-tests.py` in the r3 copy and report counts verbatim; (6) verify the r3 manifest in
the copy. Write findings P0–P3 with file:line to
`.agent/tasks/dashboard-a2-20261203/REVIEW_FW_R3.md` with a verdict PASS / PASS WITH INFO / FAIL and whether a
supervised bench flash is allowed.
