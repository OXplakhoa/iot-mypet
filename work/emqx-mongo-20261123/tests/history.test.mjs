import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { spawnSync } from 'node:child_process';
import { ensureIndexes, projectDays, repository } from '../history/repository.cjs';
import { computeMass, validateExternal } from '../history/policy.cjs';
import { createStore, readConfig, validUri } from '../history/store.cjs';
import { importSnapshot, readSnapshot } from '../migrate-sqlite-to-mongo.mjs';
import { fakeMongo } from './fake-mongo.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const base = JSON.parse(fs.readFileSync(new URL('../source-flow.json', import.meta.url)));
const schema = fs.readFileSync(new URL('../../portb-20261027-rebase/history/schema-after.sql', import.meta.url), 'utf8');
const midnight = Date.parse('2026-01-01T00:00:00+07:00');
const nextMonth = Date.parse('2026-02-01T00:00:00+07:00');
const day = 86400000;

function fixture(file = ':memory:') {
  const db = new DatabaseSync(file);
  db.exec(schema);
  const command = db.prepare('INSERT INTO commands VALUES (?,?,?,?,?,?,?)');
  const cycle = db.prepare('INSERT INTO cycles VALUES (?,?,?,?,?,?,?,?,?,?)');
  function add(id, status, at, source, grams, quality = 'receipt_exact', late = 0, mass = 'ok') {
    command.run(id, status, null, at, at, at, source);
    cycle.run(id, status, at, grams, mass, grams, at, quality, late, 'receipt');
  }
  add('a-last-year', 'completed', midnight - 1, 'schedule', 15.5);
  add('mvqehjm0q12dj4', 'completed', midnight, 'manual', null, 'receipt_exact', 0, 'not_reported');
  add('mwkats6v09vujl', 'completed', midnight + 3600000, 'manual', null, 'receipt_exact', 0, 'not_reported');
  add('b-exact', 'completed', midnight, null, 12);
  add('c-late', 'completed_after_timeout', midnight + 1, 'other', null, 'receipt_late_approx', 1, 'unverified_access');
  add('d-month-edge', 'rejected', nextMonth - 1, 'schedule', null);
  add('e-month-next', 'completed', nextMonth, 'manual', 0);
  command.run('f-pending', 'pending', null, null, null, midnight, null);
  command.run('g-timeout', 'timeout', null, null, midnight, midnight - 2, 'schedule');
  command.run('h-resolved', 'resolved_unknown', null, null, null, midnight + 1, 'manual');
  return db;
}

function dir(t) {
  const name = fs.mkdtempSync(path.join(root, '.test-'));
  t.after(() => fs.rmSync(name, { recursive: true, force: true }));
  return name;
}

function sql(db, query, params = {}) {
  const sqlNode = base.find((node) => node.id === 'hist-sql-' + query);
  const statement = db.prepare(sqlNode.sql);
  return (Object.keys(params).length ? statement.all(params) : statement.all()).map((row) => ({ ...row }));
}

for (const query of ['hourly', 'daily', 'range', 'unknown', 'range-rows', 'request', 'all', 'counts', 'schema']) {
  test(query + ' matches the R3 SQLite queries', async (t) => {
    const db = fixture();
    t.after(() => db.close());
    const fake = fakeMongo();
    const snap = readSnapshot(db);
    await importSnapshot(fake.client, fake.db, snap);
    const mongo = repository(fake.client, fake.db, 'device');
    const timeQuery = ['hourly', 'daily', 'range', 'unknown', 'range-rows'].includes(query);
    const cases = timeQuery ? [
      { startUtc: midnight - 1, endUtc: nextMonth + 1 },
      { startUtc: midnight, endUtc: nextMonth },
      { startUtc: midnight + 3600000, endUtc: midnight + 3600001 },
      { startUtc: midnight + day, endUtc: midnight + day + 1000 },
    ] : query === 'request' ? [{ id: 'f-pending' }, { id: 'b-exact' }, { id: 'missing' }] : [{}];
    for (const params of cases) {
      const expected = sql(db, query, timeQuery ? { $start: params.startUtc, $end: params.endUtc } :
        query === 'request' ? { $id: params.id } : {});
      if (query === 'schema') expected.push({ name: 'level_samples' });
      if (query === 'range-rows') {
        for (const row of expected) {
          if (row.request_id === 'mvqehjm0q12dj4' || row.request_id === 'mwkats6v09vujl') row.provenance = 'MOCK';
        }
      }
      assert.deepEqual((await mongo.query({ query, ...params })).rows, expected);
    }
  });
}

test('migration is replayable, retains known MOCK labels and NULL grams, and protects changed rows', async (t) => {
  const db = fixture();
  t.after(() => db.close());
  const fake = fakeMongo();
  const snap = readSnapshot(db);
  assert.deepEqual(snap.counts, { commands: 10, cycles: 7, mock: 2, nullGrams: 4 });
  await importSnapshot(fake.client, fake.db, snap);
  await importSnapshot(fake.client, fake.db, snap);
  assert.equal(fake.rows('commands').length, 10);
  assert.equal(fake.rows('commands').find((row) => row._id === 'mvqehjm0q12dj4').provenance, 'MOCK');
  assert.equal(fake.rows('cycles').find((row) => row._id === 'mvqehjm0q12dj4').dispensed_g, null);
  db.prepare("UPDATE commands SET source='manual' WHERE request_id='a-last-year'").run();
  await assert.rejects(importSnapshot(fake.client, fake.db, readSnapshot(db)), { code: 'IMPORT_CONFLICT' });
  assert.equal(fake.rows('commands').find((row) => row._id === 'a-last-year').source, 'schedule');
});

test('default CLI dry-run uses only the locally copied SQLite fixture and loads no Mongo driver', (t) => {
  const file = path.join(dir(t), 'fixture.sqlite');
  fixture(file).close();
  const before = fs.readFileSync(file);
  const args = [path.join(root, 'migrate-sqlite-to-mongo.mjs'), file];
  const result = spawnSync(process.execPath, args, { encoding: 'utf8', env: {} });
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout), {
    mode: 'dry-run', commands: 10, cycles: 7, mock: 2, nullGrams: 4, expected: 6, countMatches: false,
  });
  assert.deepEqual(fs.readFileSync(file), before);
  const refused = spawnSync(process.execPath, [...args, '--apply'], { encoding: 'utf8', env: {} });
  assert.equal(refused.status, 1);
  assert.match(refused.stderr, /COMMAND_COUNT_MISMATCH/);
});

test('pre-Port B missing source becomes Mongo null', (t) => {
  const db = fixture();
  t.after(() => db.close());
  db.exec('DROP INDEX idx_commands_source; ALTER TABLE commands DROP COLUMN source');
  assert.ok(readSnapshot(db).pairs.every(([row]) => row.source === null));
});

const job = (requestId, action, atUtc, extra = {}) => ({ requestId, action, params: { atUtc, ...extra } });

test('pending and accepted are idempotent, timeout and late terminal retain receipt and null mass', async () => {
  const fake = fakeMongo();
  const repo = repository(fake.client, fake.db, 'mock');
  const at = midnight;
  assert.deepEqual(await repo.write(job('cmd1', 'pending', at, { source: 'manual' })), { inserted: true });
  assert.deepEqual(await repo.write(job('cmd1', 'pending', at + 1)), { inserted: false });
  await repo.write(job('cmd1', 'accepted', at + 100));
  await repo.write(job('cmd1', 'accepted', at + 200));
  await repo.write(job('cmd1', 'timeout', at + 50000));
  await repo.write(job('cmd1', 'resolve', at + 60000));
  await repo.write(job('cmd1', 'completed', at + 65000));
  await repo.write(job('cmd1', 'completed', at + 66000, { mass: { status: 'ok', netDeltaG: 20 },
    accessMode: 'supervised' }));
  await assert.rejects(repo.write(job('cmd1', 'rejected', at + 67000)), { code: 'TERMINAL_CONFLICT' });
  const [cycle] = fake.rows('cycles'), [command] = fake.rows('commands');
  assert.equal(cycle.accepted_at_utc, at + 100);
  assert.equal(cycle.dispensed_g, null);
  assert.equal(cycle.event_at_utc, at + 65000);
  assert.equal(cycle.event_time_quality, 'receipt_late_approx');
  assert.equal(command.provenance, 'MOCK');
  assert.equal(command.source, 'manual');
  assert.equal(command.status, 'completed_after_timeout');
});

test('transaction failure leaves command and cycle consistent, then retry commits', async () => {
  const fake = fakeMongo();
  const repo = repository(fake.client, fake.db, 'device');
  await repo.write(job('cmd2', 'pending', midnight));
  fake.failReplace = 'cycles';
  await assert.rejects(repo.write(job('cmd2', 'accepted', midnight + 1)), /fixture failure/);
  assert.equal(fake.rows('commands')[0].status, 'pending');
  assert.equal(fake.rows('cycles').length, 0);
  fake.failReplace = null;
  await repo.write(job('cmd2', 'completed', midnight + 2, { eventAtUtc: midnight + 1,
    mass: { status: 'ok', netDeltaG: 12 }, accessMode: 'supervised' }));
  assert.equal(fake.rows('commands')[0].accepted_at_utc, midnight + 1);
  assert.equal(fake.rows('cycles')[0].dispensed_g, 12);
});

test('level sample taken once per bucket, with separate modes, TTL and exact 7-day filter', async () => {
  const fake = fakeMongo();
  await ensureIndexes(fake.db);
  const sampleIndex = fake.indexes.find(({ options }) => options?.expireAfterSeconds === 0);
  assert.deepEqual(sampleIndex?.fields, { expires_at: 1 });
  const repo = repository(fake.client, fake.db, 'device');
  const mock = repository(fake.client, fake.db, 'mock');
  const now = midnight + 10 * day;
  await repo.sample(now - 8 * day, 99);
  assert.equal(await repo.sample(now - 7 * day, 70), true);
  assert.equal(await repo.sample(now - 7 * day + 1, 5), false);
  assert.equal(await mock.sample(now - 7 * day + 1, 5), true);
  assert.equal(await repo.sample(now - day, 0), true);
  await repo.sample(now + 300000, 50);
  const { rows, days } = await repo.query({ query: 'level-7d' }, now);
  assert.deepEqual(rows, [{ atUtc: now - 7 * day, levelPct: 70 }, { atUtc: now - day, levelPct: 0 }]);
  assert.equal(days, null);
  for (const row of fake.rows('level_samples')) assert.equal(row.expires_at - row.sampled_at, 30 * day);
});

test('projection requires recency, multiple declining VN days and enough evidence after a refill', async () => {
  const now = midnight + 4 * day;
  const series = [80, 70, 60, 50, 40].map((levelPct, i) => ({ atUtc: midnight + i * day, levelPct }));
  assert.equal(projectDays(series, now), 3);
  assert.equal(projectDays(series.slice(-3), now), null);
  assert.equal(projectDays(series, now + 6 * 3600000 + 1), null);
  assert.equal(projectDays(series.filter((_, i) => i !== 2), now), null);
  assert.equal(projectDays([...series, { atUtc: now + 1, levelPct: 68 }], now + 1), null);
  assert.equal(projectDays(series.map((p) => ({ ...p, levelPct: 90 })), now), null);
  assert.equal(projectDays(series.map((p, i) => ({ ...p, levelPct: 98 - 3 * i })), now), null);
  const fake = fakeMongo();
  const mock = repository(fake.client, fake.db, 'mock');
  for (const p of series) await mock.sample(p.atUtc, p.levelPct);
  assert.equal((await mock.query({ query: 'level-7d' }, now)).days, null);
});

test('store keeps an intent and its cancellation through outage and restart in FIFO order', async (t) => {
  const fake = fakeMongo();
  const journalDir = dir(t);
  const config = { dir: journalDir, mode: 'device', database: 'fixture' };
  const open = async () => fake;
  const states = [];
  const first = createStore(config, (state) => states.push(state), open);
  await first.step();
  assert.equal(first.ready(), true);
  fake.offline = true;
  const pending = first.stage(job('cancel-me', 'pending', midnight));
  assert.equal(first.ready(), false);
  await assert.rejects(pending, { code: 'HISTORY_DEFERRED' });
  const cancel = first.stage(job('cancel-me', 'not-published', midnight + 1));
  await assert.rejects(cancel, { code: 'HISTORY_DEFERRED' });
  assert.equal(states.at(-1).count, 2);
  await first.close();
  fake.offline = false;
  const second = createStore(config, () => {}, open);
  t.after(() => second.close());
  await second.step();
  assert.equal(second.ready(), true);
  assert.deepEqual(second.snapshot(), []);
  assert.equal(fake.rows('commands')[0].status, 'not_published');
  assert.equal(fake.rows('cycles').length, 0);
  assert.equal(JSON.parse(fs.readFileSync(path.join(journalDir, 'lifecycle.json'))).entries.length, 0);
});

test('store recovers outstanding intent, timeout and late ACK after restart', async (t) => {
  const fake = fakeMongo();
  const config = { dir: dir(t), mode: 'device', database: 'fixture' };
  const store = createStore(config, () => {}, async () => fake);
  await store.step();
  await store.stage(job('recover-me', 'pending', midnight));
  await store.stage(job('recover-me', 'accepted', midnight + 100));
  fake.offline = true;
  await assert.rejects(store.stage(job('recover-me', 'timeout', midnight + 50000)), { code: 'HISTORY_DEFERRED' });
  await assert.rejects(store.stage(job('recover-me', 'completed', midnight + 60000)), { code: 'HISTORY_DEFERRED' });
  await store.close();
  fake.offline = false;
  const newStore = createStore(config, () => {}, async () => fake);
  t.after(() => newStore.close());
  await newStore.step();
  assert.equal(fake.rows('commands')[0].status, 'completed_after_timeout');
  assert.equal(fake.rows('cycles')[0].dispensed_g, null);
});

test('store flags a conflict without dropping the durable event', async (t) => {
  const fake = fakeMongo();
  const journalDir = dir(t);
  const states = [];
  const store = createStore({ dir: journalDir, mode: 'device', database: 'fixture' },
    (state) => states.push(state), async () => fake);
  t.after(() => store.close());
  await store.step();
  await assert.rejects(store.stage(job('unknown', 'timeout', midnight)), { code: 'STATE_CONFLICT' });
  assert.equal(store.ready(), false);
  assert.deepEqual(states.at(-1), { code: 'STATE_CONFLICT', count: 1 });
  assert.equal(JSON.parse(fs.readFileSync(path.join(journalDir, 'lifecycle.json'))).entries.length, 1);
});

test('input and transport settings use an explicit whitelist and reject insecure overrides', () => {
  assert.equal(validateExternal({ requestId: 'q', action: 'query', params: { query: '$where' } }).error, 'QUERY_INVALID');
  assert.equal(validateExternal({ requestId: 'q', action: 'query', params: {
    query: 'daily', startUtc: midnight, endUtc: midnight,
  } }).error, 'QUERY_RANGE_INVALID');
  assert.equal(validateExternal(job('a', 'pending', 1, { source: 'not-allowed' })).error, 'SOURCE_INVALID');
  assert.equal(computeMass({ status: 'ok', netDeltaG: 15 }, null).dispensedG, null);
  assert.equal(computeMass({ status: 'ok', netDeltaG: 15 }, 'supervised').dispensedG, 15);
  assert.equal(validUri('mongodb+srv://example.invalid/?appName=stage'), true);
  assert.equal(validUri('mongodb+srv://example.invalid/?TLSInsecure=true'), false);
  assert.equal(validUri('mongodb://example.invalid'), false);
  assert.throws(() => readConfig({}), { code: 'STORE_CONFIG_INVALID' });
});
