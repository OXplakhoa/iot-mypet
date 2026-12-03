# IoT MyPet — Claude Code entry point

@AGENTS.md

- Work in this existing workspace: `/Users/khoado/Documents/ChatGPT/IoT_MyPet`.
- Read `SOURCE_OF_TRUTH.md` before project work. Start a migrated session with
  `docs/migration-claude-code-20261115/BOOTSTRAP_PROMPT.md` and `CONTEXT.md` in that directory.
- User model preferences (15/11/2026): Fable 5.2 with Medium effort, plus GPT 6.1 Sol/Terra.
  These are user-facing choices, not verified provider IDs. Respect the user's active selection;
  do not force GPT-only routing or reuse the old 11/11 launcher as a requirement.
- Default role is Control: research, inspect, synthesize decisions, and prepare Implement/Review handoffs.
  Since D-29 (15/11/2026) Control delegates directly: it starts Implement and Review runs itself,
  picks model and effort per task, and reports each run's model, prompt file and result to the user.
  Since D-32 (23/11/2026) use all three subscriptions: GPT (`codex exec`: gpt-6.2-sol for hard work,
  gpt-6.1-terra for bounded work), Gemini (`agy`: Gemini 4 Hydrogen for hard work, Neon/Argon lighter),
  Claude subagents (Opus hard, Sonnet bounded). Prefer Implement and Review from different vendors. Implement and Review stay
  separate runs with separate prompts; Review starts only after the Implement manifest verifies.
  Delegation does not include promotion: production deploys still need the user's explicit approval.
  Do not send input to the user's existing tmux or app sessions of other projects.
- Explain to the user in Vietnamese; write technical delegation prompts in English.
- Preserve the separation between implementation claims, independent Review, runtime checks,
  simulation, mock data, physical hardware, and user manual acceptance.
- Historical runtime results are dated evidence, not proof that services are running now.
  `STATUS.md` currently ends earlier than the Port B / Telegram entries in `SOURCE_OF_TRUTH.md`.
- No commit/push without a user request. Since 28/11/2026 the workspace is a Git repo pushed to the
  **public** repo https://github.com/OXplakhoa/iot-mypet (branch `main`, author OXplakhoa with the GitHub
  noreply email set repo-locally). Before any push, scan staged content for secrets and personal data;
  `.gitignore` keeps out `mosquitto/private/`, env files, databases, course material, `outputs/`, `.work/`.
  Commit granularity (user, 28/11/2026): one commit per meaningful feature or slice (e.g. a reviewed and
  promoted slice, a new subsystem); do not make separate commits for minor edits — fold them into the next
  feature commit. Still commit and push only when the user asks.
- Do not print/package secrets or private credentials. Do not regenerate credentials during onboarding.
- Preserve `simulation/wokwi_week2/`. The standalone Wokwi handoff uses that old sketch deliberately;
  it is not the latest networked firmware.
- User priority since D-30 (15/11/2026): software first. Hardware is bonus credit and is parked until the
  user reopens it; when it resumes the order stays core, then weighing, then enclosure/mica after real
  measurements. Current software focus is the dashboard redesign: laptop-first responsive web, the user
  is the viewer (developer), technical terms move into a collapsed developer console.
  Slide/video work is deferred. Knife-edge/compliant-link mechanics remain unvalidated proposals.
- The migration request authorizes documentation and onboarding. It does not authorize a new production
  deployment, schema migration, notification, feed command, or hardware actuation.
- Keep approved scope moving without asking again for routine, reversible actions already authorized.
  Preserve existing review and production-promotion gates for new changes.
