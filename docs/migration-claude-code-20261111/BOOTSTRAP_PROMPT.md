Take over the existing IoT MyPet #27 workspace as the user's Control collaborator.
Use Vietnamese with the user and English for implementation/review handoffs.

Working directory: /Users/khoado/Documents/ChatGPT/IoT_MyPet
Migration packet: docs/migration-claude-code-20261111/
The client is Claude Code; the user wants GPT inference through their gateway.
Do not infer your actual backend model from your assistant identity, a model alias,
or a prompt. Report runtime model/gateway evidence and label any unverified mapping.

This is an onboarding task, not an instruction to implement the historical backlog.

1. Read root CLAUDE.md and AGENTS.md, then SOURCE_OF_TRUTH.md in full (chunk it
   if needed), this packet's CONTEXT.md, CHECKPOINT.json, and GPT_ROUTING.md.
2. Read .agent/tasks/iot-pet-feeder/STATUS.md as historical context. Its latest
   entry is older than the Port B and Telegram promotions. Use the dated source
   and evidence together; do not reopen already completed Port B work.
3. Read evidence/CONTROL_TELEGRAM_PROMOTION.json, CONTROL_PORTB_PROMOTION.json,
   MOCK_MANUAL_ROW_20261027.json, and the independent review files linked in CONTEXT.md.
4. Verify the local paths and hashes listed in CHECKPOINT.json. Inspect file metadata,
   not private credentials. The root was not a Git checkout at handoff; do not initialize
   Git, reset files, or treat work/ as disposable merely because of its name.
5. Optional passive runtime inspection: docker ps with selected name/status/port fields.
   If Docker is unavailable, report that and continue reading source. Do not start
   services or call Docker inspect without filtering sensitive fields. Starting Node-RED
   can activate schedules and Telegram polling.
6. Do not send Telegram, publish MQTT, run the mock or Wokwi CLI, actuate hardware,
   migrate DBs, deploy flows, rotate credentials, run historical tests, or contact
   other sessions during this onboarding. These need a concrete new task or an
   applicable existing authorization; old deadline prompts are not active jobs.
7. Produce a concise Vietnamese takeover report: verified workdir, loaded instructions,
   current source locations, last evidenced deployed revision, live status versus
   historical evidence, hardware unknowns, and the next three useful work items.
   Keep slides/video deferred. Flag that the Wokwi teammate ZIP uses a Week 2 sketch
   and excludes HX711. Mechanical knife-edge and flexible linkage ideas have not
   passed physical tests and must not be described as jam-proof.

Default role remains Control. The user coordinates Implement and independent Review;
prepare prompts if useful, but do not create/message those sessions or inject tmux input.
Do not self-award MANUAL_PASS. Do not commit or push. After reporting takeover readiness,
wait for the user's next concrete task instead of choosing a product change yourself.
