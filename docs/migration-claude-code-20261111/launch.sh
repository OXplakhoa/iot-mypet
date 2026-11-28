#!/usr/bin/env bash
set -euo pipefail

# Process-scoped launcher. No global settings writes or service starts.
packet_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
workspace_dir="$(cd -- "$packet_dir/../.." && pwd)"
if ! command -v claude >/dev/null 2>&1; then
  printf '%s\n' 'Claude Code CLI is not on PATH.' >&2
  exit 1
fi
model_id="${MYPET_CLAUDE_MODEL:-${ANTHROPIC_MODEL:-}}"
if [[ -z "$model_id" || -z "${ANTHROPIC_BASE_URL:-}" ]]; then
  printf '%s\n' 'Set MYPET_CLAUDE_MODEL (exact gateway GPT ID) and ANTHROPIC_BASE_URL. See GPT_ROUTING.md.' >&2
  exit 2
fi
case "$model_id" in
  opus|sonnet|haiku|default|opusplan)
    printf '%s\n' 'Select an explicit gateway ID mapped to GPT; a default Claude alias is insufficient.' >&2
    exit 2
    ;;
esac
if [[ -z "${ANTHROPIC_AUTH_TOKEN:-}" && -z "${ANTHROPIC_API_KEY:-}" ]]; then
  printf '%s\n' 'Export a gateway credential privately; for wrapper/apiKeyHelper auth follow GPT_ROUTING.md instead.' >&2
  exit 2
fi
if [[ -n "${ANTHROPIC_AUTH_TOKEN:-}" && -n "${ANTHROPIC_API_KEY:-}" ]]; then
  printf '%s\n' 'Both gateway auth variables are set. Keep only the one your gateway requires.' >&2
  exit 2
fi
cd -- "$workspace_dir"
export ANTHROPIC_MODEL="$model_id"
# Keep a default subagent route on the same explicit model within this process.
# Explicit model choices in agent definitions can override this; inspect before delegation.
export CLAUDE_CODE_SUBAGENT_MODEL="$model_id"
printf '%s\n' 'Opening IoT MyPet in Claude Code. Verify the GPT mapping with your gateway.'
exec claude --model "$model_id" "$(cat "$packet_dir/BOOTSTRAP_PROMPT.md")"
