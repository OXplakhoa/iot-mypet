# Control — MQTT debug command hang, 19/10/2026

User reported a diagnostic shell command running for over an hour. No production scripts/services or existing processes were modified/stopped by Control. Do not rerun the pasted credential-bearing command. No real secrets included here.

## Verified live observation

Read-only ps metadata: parent 74781, child bash 74785, head 74786, process group 74781; elapsed approximately 71 minutes, child bash approximately 91% CPU. A separate signature-only check confirmed PID 74785 command contains `source /dev/stdin`, `mqtt-test.sh`, `ask_pw`, `opts_for`; raw command/arguments were not printed. PIDs are point-in-time; revalidate before any signal.

## Root cause

The extraction expression `/^ask_pw/,/^}/p;/^opts_for/,/^}/p` matches both the function definition `ask_pw() {` and later top-level calls `ask_pw observer; ...`. The later range continues through the rest of the script (no subsequent top-level closing brace), so the supposedly definition-only diagnostic sources executable test steps as well.

`ask_pw` then loops forever when stdin is exhausted: it ignores failure of `IFS= read -r p1 ...`, sees an empty value, and repeats without a bound or an EOF exit. This explains high CPU rather than a pending broker response. The trailing `head -5` limits output lines, not process runtime.

## Executed reproduction and comparison

Control ran an isolated Python subprocess harness using Bash and the actual source extraction, a dummy input string, stdout/stderr suppressed, and a one-second deadline with process-group cleanup for the harness only. No real credentials or MQTT commands were needed to reproduce the hang.

- Original extraction: TIMEOUT after 1s.
- Definitions-only extraction `/^ask_pw()[[:space:]]*{/,/^}/p;/^opts_for()[[:space:]]*{/,/^}/p`: exit 0 in approximately 0.009s.
- Extracted function with a proposed EOF guard (`if ! IFS= read -r p1 <"$PW_IN"; then return 2; fi`) and empty stdin: returned 2 promptly.

Intermediate tests sourcing the same overbroad extraction via a regular file or fd3 also timed out; sourcing an empty stdin fixture exited. Thus changing stdin file descriptors alone does not fix this issue. All harness-owned timed-out process groups were killed and temporary harness directories removed. The existing user/Implement process group was left running.

## Next action for Implement

Cancel the stuck diagnostic through its owning terminal/tool; do not stop Docker or the broker to fix a shell loop. Revalidate PID/ownership before using any signal. Fix function extraction (or, preferably, source a definitions-only helper module), handle EOF nonzero and propagate that failure through opts_for/callers before invoking MQTT clients. Add time bounds/cleanup to network tests separately. Check the combined `local u=... var=...` assignments and command-substitution password cache behavior while fixing password handling, without printing real inputs.

Do not run `bash -x` on credential-bearing functions. Do not copy real credentials/password hashes into this report, logs or snapshots. Control has not edited mqtt-test.sh; Implement owns that change, then Review verifies the changed snapshot.
