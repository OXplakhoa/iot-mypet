# Promotion trial plan (planning only — not executed)

This is a proposal for a later, separately approved trial. It does not access/import/modify the real
user runtime, settings, credentials or context, and does not choose production versions, UI,
framework, M1/M2/M3, parts or thresholds.

## Preconditions
- Delta Review accepts S3B.1 and the user explicitly approves a trial.
- A dedicated temporary userDir/flow file, unique DB, loopback-only dashboard front, and a documented
  backup of the real Node-RED userDir before any trial import.
- A pinned test image/container or a copied runtime directory, not the live userDir.

## Checks in the trial
1. Confirm Node-RED/runtime/module/sqlite3 versions in the trial environment match the pins.
2. Load only the candidate test flow plus the installed sqlite module; verify actual Catch routing,
   prepared binding, read-back and startup/open events.
3. Exercise one committed request, one rollback/heavy failure, one overlap/queue case, and one
   shutdown/unload/reload cycle with real DB reads.
4. Verify dashboard/auth front endpoints separately; no editor exposure, no LAN exposure until auth
   is verified.
5. Record DB/userDir/port/process cleanup and rollback by restoring the backup.

## Rollback boundaries
- Stop trial Node-RED, close owned DBs, restore the backed-up userDir/flow, remove only the trial
  userDir/DB, and verify the real runtime was not touched.
- If any check fails, do not promote; return the trial evidence and exact blocker.

## Open user/Control decisions
- Whether to run a trial at all; production pin/auth/tunnel scope; UI/M-measurement choices remain
  human decisions.
