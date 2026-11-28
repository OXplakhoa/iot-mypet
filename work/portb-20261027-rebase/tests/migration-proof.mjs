import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { migrate } from '../history/migrate.mjs';

const SNAP = '/Users/khoado/IoT_MyPet_backups/portA-p3-20261027-141146/history-before-p3.sqlite';
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'mypet-portb-rebase-migrate-'));
const copy = path.join(root, 'history-copy.sqlite');
const out = { snapshot: SNAP, copy, temp_root: root, before: {}, after: {}, migration: {}, rows: [] };
try {
  assert.ok(fs.existsSync(SNAP));
  fs.copyFileSync(SNAP, copy);
  const db = new DatabaseSync(copy);
  try {
    out.before = {
      commands: db.prepare('SELECT COUNT(*) c FROM commands').get().c,
      cycles: db.prepare('SELECT COUNT(*) c FROM cycles').get().c,
      hasSource: db.prepare('PRAGMA table_info(commands)').all().some((r) => r.name === 'source'),
    };
    out.migration.first = migrate(db).changed;
    out.migration.second = migrate(db).changed;
    out.after = {
      commands: db.prepare('SELECT COUNT(*) c FROM commands').get().c,
      cycles: db.prepare('SELECT COUNT(*) c FROM cycles').get().c,
      hasSource: db.prepare('PRAGMA table_info(commands)').all().some((r) => r.name === 'source'),
      nullSources: db.prepare('SELECT COUNT(*) c FROM commands WHERE source IS NULL').get().c,
    };
    const range = fs.readFileSync('history/queries.sql', 'utf8').split('-- name: range-rows')[1].replace(/^\s*--.*$/gm, '').trim();
    const bounds = db.prepare('SELECT MIN(event_at_utc) a, MAX(event_at_utc) b FROM cycles').get();
    out.rows = db.prepare(range).all({ $start: bounds.a, $end: bounds.b + 1 }).map((r) => ({ ...r }));
    out.range = { start: bounds.a, end: bounds.b + 1, count: out.rows.length };
  } finally { db.close(); }
  assert.equal(out.before.commands, 2);
  assert.equal(out.before.cycles, 2);
  assert.equal(out.before.hasSource, false);
  assert.equal(out.migration.first, true);
  assert.equal(out.migration.second, false);
  assert.equal(out.after.commands, 2);
  assert.equal(out.after.cycles, 2);
  assert.equal(out.after.hasSource, true);
  assert.equal(out.after.nullSources, 2);
  assert.equal(out.rows.length, 2);
  assert.ok(out.rows.every((r) => r.source === 'unknown'));
  assert.ok(out.rows.every((r) => r.dispensed_g === null));
  out.status = 'PASS';
  out.snapshot_sha256 = crypto.createHash('sha256').update(fs.readFileSync(SNAP)).digest('hex');
  out.copy_sha256 = crypto.createHash('sha256').update(fs.readFileSync(copy)).digest('hex');
  fs.writeFileSync('evidence/MIGRATION_COPY_PROOF.json', JSON.stringify(out, null, 2) + '\n');
  console.log(JSON.stringify({ status: out.status, before: out.before, after: out.after, migration: out.migration, rows: out.rows.length, snapshot_sha256: out.snapshot_sha256 }));
} finally {
  fs.rmSync(root, { recursive: true, force: true });
  assert.equal(fs.existsSync(root), false);
}
