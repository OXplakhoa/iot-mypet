Read-only task in this folder. Do not edit, create or delete any file, do not run docker, do not use the network.

Background: the Node-RED flow promoted to production is `work/telegram-cmd-20261027/flows-telegram.json`
(sha256 `9602245e05e8ad1a7753975fc2d038647968a49386959b1ca90b03d8c6ff29a2`, 142 nodes), but the independent
review `.agent/tasks/upgrade-mass-history-20261024/REVIEW_TELEGRAM.md` pinned an earlier revision whose
sha256 starts with `ccc28b37`.

Task:
1. Find any file in this workspace whose sha256 starts with `ccc28b37`. Look under `work/`, `evidence/`
   and `.agent/`; read `REVIEW_TELEGRAM.md`, `work/telegram-cmd-20261027/TELEGRAM_COMMANDS_REPORT.md` and
   `evidence/CONTROL_TELEGRAM_PROMOTION.json` for hints.
2. If found, diff it node by node (by node id) against `flows-telegram.json`; list every node added,
   removed or changed, with the changed fields.
3. State whether the delta is limited to the `tg-poll` backoff gate described as fix TG-F1, or touches
   anything else such as `fn-build-cmd`, allowlist checks or MQTT nodes.

If the `ccc28b37` file does not exist in the workspace, say so plainly and report what the documents
claim about the delta instead, marked as unverified. Never print tokens, chat ids or credential values.
Answer in English, under 400 words.
