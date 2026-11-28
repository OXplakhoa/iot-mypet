# Control research notes on checkpoint A — 24/10/2026

Status: targeted source verification, not independent Review or runtime acceptance. Original checkpoint documents/hashes preserved.

## Official sources checked by Control

1. https://nodered.org/docs/user-guide/context — memory is default, but runtime settings can configure localfilesystem or plugins. Absence of settings.js in this checkout does NOT prove the existing container/userDir uses memory. Review should phrase this as source history has a 30-row cap and no durable queryable store configured in the delivered project; actual runtime contextStorage is unverified. Filesystem context alone is not the requested queryable event database.
2. https://flows.nodered.org/node/node-red-dashboard — 3.6.6 is deprecated; original announcement 27 June 2024, no new development. Retaining it for a small near-term patch is a compatibility tradeoff, not an endorsement as a maintained long-term platform. Before a larger UI rewrite, explicitly compare reuse effort/security maintenance against FlowFuse Dashboard or a separate UI; do not silently migrate. Page documents both HTTP and WebSocket middleware, relevant to access-control review.
3. https://docs.wokwi.com/parts/wokwi-hx711 — official documentation specifies virtual 5kg raw range 0–2100 and simulator channel/gain limitations. Approximately 5000/2100 = 2.38 g per raw increment is an inference about the virtual model; verify actual simulator quantization/driver behavior before asserting an exact resolution. This is not physical HX711 accuracy or proof of a real +/-2g system. Simulated input changes do not prove food dispensing mechanics.

## Checkpoint interpretation issues for Review

- UI_STAGE1.md uses 22 Oct images to label current mobile/auth readiness while acknowledging no themed/current runtime screenshot. Those images only prove that older revision's state. Inspect current source and later evidence; current runtime remains unverified rather than proven identically broken.
- Telegram delivery evidence provided by the human must be preserved as user-provided confirmation of earlier bot delivery; do not downgrade that to never tested or imply current changed flow was delivered live.
- Tax in quotes must be copied from seller evidence. Do not assume a generic 10% VAT rate or claim final tax-inclusive invoice without applicable seller confirmation.
- Missing generated CA header blocks a straightforward configured build; it does not require a production CA or real credentials for an isolated build test. Plan explicit throwaway trust material without packaging private keys.
- Implement's reported mock process is not independently checked by Control in this turn. No process stopped. Review can hash/freeze copies or omit the live log; unrelated running demo processes must not be terminated on assumption.

## Ownership from now on
Control: research/quotes/official docs/reference synthesis. Implement: scoped code, flow, configs, reproducible tests. Review: independent checks against pinned files and requirements. No new implementation assignment until the concrete next scope is selected; UI direction approval remains required.
