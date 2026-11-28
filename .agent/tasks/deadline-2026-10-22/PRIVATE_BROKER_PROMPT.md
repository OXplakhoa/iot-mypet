# Implement — private broker decision update

Work in `/Users/khoado/Documents/ChatGPT/IoT_MyPet`. Read AGENTS.md, SOURCE_OF_TRUTH.md, PLAN.md, IMPLEMENT_B.md, CONTROL_B_ASSESSMENT.md and IMPLEMENT_B_FIX_PROMPT.md. This prompt supersedes all proposed public-broker dispatches.

## Confirmed user decision

The user wants the complete project version with their own private broker, account management and authentication. They rejected test.mosquitto.org as the final demo configuration. They currently have no VPS/server, domain or private MQTT service. Do not silently downgrade to a public test broker to meet the deadline. The existing public T0 log is historical CLI connectivity evidence only.

Keep using the installed Node-RED Docker runtime, dashboard package and MQTT CLI. Do not reinstall them or alter unrelated coursework flows. Preserve W2 and B-post snapshots. The user coordinates sessions; do not message them directly. No commit/push or paid resource purchase.

## First deliverable: concrete private-broker plan

Write PRIVATE_BROKER_PLAN.md in this task packet. Control's recommended starting point is Eclipse Mosquitto in a separate Docker service with persistent config/data, distinct per-role users, topic authorization and TLS. The exact product/version, location and networking design remain proposals until Control and the user choose them.

1. Audit local feasibility read-only: available Docker resources/network, existing ports and Node-RED connection path. Check the relevant Wokwi networking option/entitlement without exposing account information. Do not initialize accounts or change runtime during this planning checkpoint.
2. Provide a concrete topology for both local development and final Wokwi E2E. Wokwi's default Public Gateway cannot access localhost/LAN. The browser Private Gateway can access the local machine but requires a paid plan according to current official documentation; verify the user's available execution mode rather than assuming it. Explain certificate hostname validation on each connection path. Do not assume host.wokwi.internal is reachable from the default gateway.
3. If an Internet endpoint is required, propose a privately controlled VPS broker or a dedicated managed broker instance, including actual service terms/costs/trial limits and certificate/domain prerequisites from official sources. A managed instance counts as a proposal, not an approved substitute for user-managed infrastructure. Do not buy or provision paid resources or create service accounts. A temporary tunnel is not automatically the final operating design.
4. Recommend one path with explicit tradeoffs: machine uptime, Wokwi access, admin responsibilities, certificate renewal, backup/recovery, cost and delivery dependencies. Local Node-RED will still depend on the laptop unless the user later changes its hosting. Do not promise always-on scheduling merely because the broker is remote.

## Required security and operations design

- Disable anonymous access on the project listener.
- Device account: publish its own telemetry/event/ack/status, subscribe its own command topic. Device cannot impersonate other devices or publish commands.
- Node-RED account: subscribe project telemetry/events/ACK/status; publish permitted commands. Explicitly document whether it may publish diagnostic messages.
- Read-only observer/debug account for ordinary MQTT CLI inspection; a separate restricted test publisher for deliberate command tests, enabled only as needed. No routine use of an unrestricted admin account.
- Distinguish broker administration credentials, MQTT client credentials, Node-RED editor login and any dashboard login requirement. An editor login does not prove dashboard access is protected. Confirm whether the final dashboard will be exposed remotely before selecting its access configuration.
- TLS with real CA/server verification and correct hostnames for credential-bearing connections; no setInsecure or permanent plaintext fallback. Select a pinned Mosquitto version and use its version-appropriate auth/ACL mechanism, not options copied blindly from latest docs.
- Keep real passwords, hashes, private keys and Node-RED credential material out of repository/source, snapshots, screenshots and chat. Provide placeholders and local interactive provisioning steps; do not place secrets in CLI arguments/history or public Wokwi projects. Plan a separate revocable simulation credential with minimal permissions and a private/local injection path.
- Explain service restart policy, persistence, logs, certificate renewal, backup/restore and account rotation/revocation. Never imply that installing a broker alone establishes production readiness.

## Acceptance matrix

Require evidence for authorized CLI/Node-RED/Wokwi connections, wrong/missing password denied, topic authorization positive/negative tests, read-only user cannot publish a feed, device cannot publish a feed or another device's telemetry, invalid server certificate/hostname rejected, reconnect and no unintended feed, broker restart recovery, and secrets excluded from exported artifacts. QoS1 PUBACK alone does not establish successful delivery or authorization; observe expected permitted delivery and absence of forbidden delivery with broker/client evidence.

The B fixes C-B01–C-B05 remain required. Local source/function fixes can proceed separately while hosting is decided. Do not import the existing MyPet flow pointing at the public broker. Freeze a new reviewed snapshot after applying broker/auth/TLS changes; rebuild and rerun the actual network tests against the private endpoint. M-tests/E2E remain Not run until executed. Keep 3P/BOM draft work moving in parallel.

Return the plan, a precise list of decisions/credentials the user must provide locally, unresolved dependencies, and the next bounded implementation assignment. No additional broad audit: reuse the completed A/B findings and focus on the private broker migration and existing blockers.

Official starting references checked by Control on 19 October:
- https://mosquitto.org/documentation/authentication-methods/
- https://mosquitto.org/man/mosquitto-conf-5.html
- https://docs.wokwi.com/guides/esp32-wifi
- https://docs.hivemq.com/hivemq-cloud/quick-start-guide.html
