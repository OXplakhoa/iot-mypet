import { DatabaseSync } from 'node:sqlite';
import { realpathSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual, parseArgs } from 'node:util';
import { REQUEST_ID } from './history/policy.cjs';
import { ensureIndexes, failure, transaction } from './history/repository.cjs';

import { validUri } from './history/store.cjs';

const knownMock = new Set([
  'mvqehjm0q12dj4', // evidence/MOCK_MANUAL_ROW_20261027.json
  'mwkats6v09vujl', // evidence/MOCK_FEED_STAGE3_20261117.json
]);

function object(row) {
  return Object.assign({}, row);
}

export function readSnapshot(db) {
  const columns = new Set(db.prepare('PRAGMA table_info(commands)').all().map((row) => row.name));
  const source = columns.has('source') ? 'source' : 'NULL AS source';
  const provenance = columns.has('provenance') ? 'provenance' : 'NULL AS provenance';
  const commands = db.prepare(`SELECT request_id, status, reason, accepted_at_utc, ended_at_utc,
      created_at_utc, ${source}, ${provenance} FROM commands ORDER BY request_id`).all().map(object);
  const cycles = db.prepare(`SELECT request_id, status, accepted_at_utc, dispensed_g, mass_status,
      net_bowl_delta_g, event_at_utc, event_time_quality, late_ack, accepted_time_source
      FROM cycles ORDER BY request_id`).all().map(object);
  const ids = new Set();
  const cycleById = new Map();
  for (const row of [...commands, ...cycles]) {
    if (typeof row.request_id !== 'string' || !REQUEST_ID.test(row.request_id) ||
        typeof row.status !== 'string') throw failure('SNAPSHOT_INVALID');
    for (const field of ['accepted_at_utc', 'ended_at_utc', 'created_at_utc', 'event_at_utc', 'late_ack']) {
      if (Object.hasOwn(row, field) && row[field] !== null && !Number.isSafeInteger(row[field])) {
        throw failure('SNAPSHOT_INVALID');
      }
    }
    for (const field of ['dispensed_g', 'net_bowl_delta_g']) {
      if (Object.hasOwn(row, field) && row[field] !== null && !Number.isFinite(row[field])) {
        throw failure('SNAPSHOT_INVALID');
      }
    }
    row._id = row.request_id;
  }
  for (const command of commands) {
    if (ids.has(command._id) || ![null, 'MOCK'].includes(command.provenance)) throw failure('SNAPSHOT_INVALID');
    ids.add(command._id);
    command.outcome_at_utc = command.ended_at_utc ?? command.created_at_utc;
    if (knownMock.has(command._id)) command.provenance = 'MOCK';
  }
  for (const cycle of cycles) {
    if (!ids.has(cycle._id) || cycleById.has(cycle._id) || cycle.accepted_at_utc === null) {
      throw failure('SNAPSHOT_INVALID');
    }
    cycleById.set(cycle._id, cycle);
  }
  return {
    pairs: commands.map((command) => [command, cycleById.get(command._id)]),
    counts: { commands: commands.length, cycles: cycles.length,
      mock: commands.filter((row) => row.provenance === 'MOCK').length,
      nullGrams: cycles.filter((row) => row.dispensed_g === null).length },
  };
}

export async function importSnapshot(client, db, snapshot) {
  const collections = [db.collection('commands'), db.collection('cycles')];
  await ensureIndexes(db);
  for (const pair of snapshot.pairs) {
    await transaction(client, async (session) => {
      for (const [i, collection] of collections.entries()) {
        const row = pair[i];
        const key = { _id: pair[0]._id };
        if (row) await collection.updateOne(key, { $setOnInsert: row }, { upsert: true, session });
        const stored = await collection.findOne(key, { session });
        if (!isDeepStrictEqual(stored, row ?? null)) throw failure('IMPORT_CONFLICT');
      }
    });
  }
  return snapshot.counts;
}

async function main() {
  const { values, positionals } = parseArgs({
    options: { apply: { type: 'boolean' }, 'expected-commands': { type: 'string', default: '6' } },
    allowPositionals: true,
  });
  const expected = Number(values['expected-commands']);
  if (positionals.length !== 1 || !/^(0|[1-9]\d*)$/.test(values['expected-commands']) ||
      !Number.isSafeInteger(expected)) throw failure('USAGE');
  const file = realpathSync(positionals[0]);
  const db = new DatabaseSync(file, { readOnly: true });
  let snapshot;
  try {
    db.exec('BEGIN');
    snapshot = readSnapshot(db);
    db.exec('COMMIT');
  } finally { db.close(); }
  const countMatches = snapshot.counts.commands === expected;
  if (!values.apply) {
    console.log(JSON.stringify({ mode: 'dry-run', ...snapshot.counts, expected, countMatches }));
    return;
  }
  if (!countMatches) throw failure('COMMAND_COUNT_MISMATCH');
  const uri = process.env.MYPET_MONGO_MIGRATION_URI;
  const name = process.env.MYPET_MONGO_DB;
  if (!validUri(uri) || !/^[a-zA-Z][a-zA-Z0-9_-]{0,62}$/.test(name || '')) {
    throw failure('MIGRATION_CONFIG_INVALID');
  }
  const { MongoClient } = await import('mongodb');
  const client = new MongoClient(uri, { tls: true, tlsAllowInvalidCertificates: false,
    tlsAllowInvalidHostnames: false, writeConcern: { w: 'majority' }, timeoutMS: 4000, serverSelectionTimeoutMS: 3000 });
  try {
    await importSnapshot(client, client.db(name), snapshot);
    console.log(JSON.stringify({ mode: 'applied', ...snapshot.counts }));
  } finally { await client.close(); }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const codes = new Set(['USAGE', 'SNAPSHOT_INVALID', 'IMPORT_CONFLICT', 'COMMAND_COUNT_MISMATCH',
    'MIGRATION_CONFIG_INVALID']);
  try { await main(); } catch (error) {
    console.error(codes.has(error.code) ? error.code : 'MIGRATION_FAILED');
    if (error.code === 'USAGE') {
      console.error('Usage: node migrate-sqlite-to-mongo.mjs <snapshot> [--apply] [--expected-commands=6]');
    }
    process.exitCode = 1;
  }
}
