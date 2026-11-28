# IoT MyPet session guidance

Read [SOURCE_OF_TRUTH.md](SOURCE_OF_TRUTH.md) before work in this workspace. It records current user decisions, evidence boundaries, open questions, and the roles of the control, grill, implement, and review sessions.

Use the lecturer workbook for assignment requirements and `.agent/tasks/iot-pet-feeder/STATUS.md` plus `evidence/` for observed results. Older handoffs and slides can contain stale status. Preserve `simulation/wokwi_week2/` as the Week 2 snapshot; implement new behavior in a separate W3/V2 slice after auditing the current code.

Since D-29 (15/11/2026) the control session starts Implement and Review runs itself and relays their prompts; before that the user relayed them. An Implement or Review run does only its own prompt: it does not start, message or steer other sessions, and it never promotes to production. Report proposals and outcomes to Control, which reports to the user and maintains shared decisions. Do not mark hardware, grams dispensed, actuator motion, or MQTT complete without corresponding evidence. Do not commit or push unless asked.
