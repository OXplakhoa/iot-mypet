import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

/** Idempotent Port B migration. Existing rows get source NULL. */
export function migrate(db) {
  const columns = db.prepare('PRAGMA table_info(commands)').all().map((r) => r.name);
  const hasSource = columns.includes('source');
  if (!hasSource) db.exec('ALTER TABLE commands ADD COLUMN source TEXT');
  db.exec('CREATE INDEX IF NOT EXISTS idx_commands_source ON commands(source)');
  db.exec('CREATE INDEX IF NOT EXISTS idx_cycles_event_at ON cycles(event_at_utc)');
  return { changed: !hasSource, columns: db.prepare('PRAGMA table_info(commands)').all().map((r) => r.name) };
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  const file = process.argv[2];
  if (!file) { process.stderr.write('usage: node history/migrate.mjs <sqlite-file>\n'); process.exit(2); }
  const db = new DatabaseSync(file);
  try {
    const result = migrate(db);
    process.stdout.write(JSON.stringify({ file, ...result }) + '\n');
  } finally { db.close(); }
}
