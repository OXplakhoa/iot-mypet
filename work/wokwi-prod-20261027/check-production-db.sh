#!/bin/sh
# Read-only production history check. No INSERT/UPDATE, no credentials.
set -eu
docker exec -i iot-nodered node - <<'NODE'
const { DatabaseSync } = require('node:sqlite');
const db = new DatabaseSync('/data/mypet/history.sqlite', { readOnly: true });
const commands = db.prepare('SELECT request_id, status, accepted_at_utc, ended_at_utc FROM commands ORDER BY request_id').all();
const cycles = db.prepare('SELECT request_id, status, dispensed_g, mass_status, accepted_at_utc, event_at_utc FROM cycles ORDER BY request_id').all();
const counts = db.prepare('SELECT (SELECT COUNT(*) FROM commands) AS commands, (SELECT COUNT(*) FROM cycles) AS cycles').get();
db.close();
let verdict = 'EMPTY';
if (counts.commands > 0) {
  const completed = commands.length === 1 && cycles.length === 1
    && commands[0].status === 'completed' && cycles[0].status === 'completed'
    && cycles[0].dispensed_g === null && cycles[0].mass_status === 'not_reported'
    && Number.isSafeInteger(commands[0].accepted_at_utc)
    && commands[0].accepted_at_utc === cycles[0].accepted_at_utc;
  verdict = completed ? 'PASS_SINGLE_COMPLETED_NULL_GRAMS' : 'CHECK_FAILED';
}
console.log(JSON.stringify({ checked_at_utc: new Date().toISOString(), counts, commands, cycles, verdict }, null, 2));
if (verdict === 'CHECK_FAILED') process.exitCode = 1;
NODE
