#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { CANDIDATE, ensurePrivateDir, loadSqlite3 } from './lib/common.mjs';

const schema = path.join(CANDIDATE, 'flow', 'schema.sql');
const { values } = parseArgs({
  options: {
    db: { type: 'string' },
    schema: { type: 'string', default: schema },
  },
});
if (!values.db) throw new Error('--db is required');
ensurePrivateDir(path.dirname(values.db));

const sqlite3 = loadSqlite3();
const db = new sqlite3.Database(values.db);
const sql = fs.readFileSync(values.schema, 'utf8');
await new Promise((resolve, reject) => db.exec(sql, (error) => (error ? reject(error) : resolve())));
const tables = await new Promise((resolve, reject) => {
  db.all("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name", (error, rows) => (error ? reject(error) : resolve(rows)));
});
await new Promise((resolve) => db.close(() => resolve()));
if (fs.existsSync(values.db)) fs.chmodSync(values.db, 0o600);
process.stdout.write(JSON.stringify({ db: values.db, schema: values.schema, tables: tables.map((row) => row.name) }) + '\n');
