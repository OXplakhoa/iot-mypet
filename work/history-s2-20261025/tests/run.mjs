import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  HistoryStore,
  SCHEMA_VERSION,
  NO_FOOD_FLOOR_G,
  computeMass,
  isBowlPresent,
  isBowlPresentLegacy,
  deriveFoodMass,
  presentTelemetry,
} from '../adapter.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const RESULTS_PATH = path.join(HERE, '..', 'results.json');
const startedAt = new Date().toISOString();
const tempDirs = new Set();
const groups = [];
let current = null;
let sqliteVersion = null;

const T0 = Date.parse('2026-10-24T00:00:00.000Z');
const DAY24_START = Date.parse('2026-10-23T17:00:00.000Z');
const DAY24_END = Date.parse('2026-10-24T17:00:00.000Z');
const DAY23_START = Date.parse('2026-10-22T17:00:00.000Z');
const DAY25_END = Date.parse('2026-10-25T17:00:00.000Z');

function tempDb() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mypet-s2-'));
  tempDirs.add(dir);
  return {
    dir,
    file: path.join(dir, 'history.sqlite'),
    removed: false,
  };
}

function cleanupTemp(t) {
  for (const ext of ['', '-wal', '-shm']) {
    try { fs.unlinkSync(t.file + ext); } catch { /* missing is fine */ }
  }
  try { fs.rmdirSync(t.dir); } catch { /* already gone */ }
  tempDirs.delete(t.dir);
  t.removed = !fs.existsSync(t.dir);
  return t.removed;
}

async function withStore(fn) {
  const t = tempDb();
  const stores = [];
  try {
    const store = HistoryStore.open(t.file);
    stores.push(store);
    store.initSchema();
    if (sqliteVersion === null) {
      sqliteVersion = store.db.prepare('SELECT sqlite_version() AS v').get().v;
    }
    return await fn(store, t, stores);
  } finally {
    for (const store of stores.reverse()) {
      try { store.close(); } catch { /* close is best effort */ }
    }
    cleanupTemp(t);
  }
}

function check(name, fn) {
  try {
    fn();
    current.checks.push({ name, ok: true });
  } catch (error) {
    current.checks.push({ name, ok: false, error: error.message });
    current.failed += 1;
  }
}

async function group(name, fn) {
  current = { name, checks: [], failed: 0 };
  try {
    await fn();
  } catch (error) {
    current.checks.push({ name: 'group', ok: false, error: error.message });
    current.failed += 1;
  }
  groups.push(current);
  current = null;
  const passed = current === null ? groups[groups.length - 1] : current;
  process.stdout.write(
    `${name} ${passed.failed === 0 ? 'PASS' : 'FAIL'} `
    + `(${passed.checks.filter((c) => c.ok).length}/${passed.checks.length})\n`,
  );
}

function seedCompleted(store, id, atUtc, netDeltaG, accessMode = 'supervised', extra = {}) {
  store.createCommand({ requestId: id, atUtc: atUtc - 1000 });
  store.acceptCommand({ requestId: id, atUtc: atUtc - 500 });
  return store.onTerminal({
    requestId: id,
    status: 'completed',
    atUtc,
    eventAtUtc: atUtc,
    mass: {
      status: 'ok',
      netDeltaG,
      beforeG: 100,
      afterG: 100 + netDeltaG,
      calVersion: 1,
      ...extra,
    },
    accessMode,
  });
}

function seedTimeout(store, id, createdUtc, sweepUtc, accept = true) {
  store.createCommand({ requestId: id, atUtc: createdUtc });
  if (accept) store.acceptCommand({ requestId: id, atUtc: createdUtc + 1000 });
  return store.sweepTimeouts(sweepUtc);
}

const watchdog = setTimeout(() => {
  process.stderr.write('WATCHDOG: suite exceeded 110 s\n');
  process.exit(2);
}, 110000);

try {
  await group('T1 durable accepted/completed', async () => {
    await withStore(async (store, t, stores) => {
      store.createCommand({ requestId: 't1', atUtc: T0 });
      store.acceptCommand({ requestId: 't1', atUtc: T0 + 1000 });
      const result = store.onTerminal({
        requestId: 't1', status: 'completed', atUtc: T0 + 5000,
        mass: { status: 'ok', netDeltaG: 24.7, beforeG: 120.4, afterG: 145.1, calVersion: 1 },
        accessMode: 'supervised',
      });
      check('terminal applied', () => assert.equal(result.applied, true));
      check('dispensed 24.7', () => assert.equal(result.dispensedG, 24.7));

      store.close();
      const reopened = HistoryStore.open(t.file);
      stores.push(reopened);
      const counts = reopened.getCounts();
      check('one command', () => assert.equal(counts.commands, 1));
      check('one cycle', () => assert.equal(counts.cycles, 1));
      check('one schema version', () => assert.equal(counts.schema_versions, 1));

      const cmd = reopened.getCommand('t1');
      check('command completed', () => assert.equal(cmd.status, 'completed'));
      check('accepted receipt source', () => assert.equal(cmd.accepted_at_utc, T0 + 1000));
      check('command ended', () => assert.equal(cmd.ended_at_utc, T0 + 5000));

      const cycle = reopened.getCycle('t1');
      check('cycle completed', () => assert.equal(cycle.status, 'completed'));
      check('accepted_time_source receipt', () => assert.equal(cycle.accepted_time_source, 'receipt'));
      check('accepted time durable', () => assert.equal(cycle.accepted_at_utc, T0 + 1000));
      check('terminal time durable', () => assert.equal(cycle.terminal_at_utc, T0 + 5000));
      check('event time durable', () => assert.equal(cycle.event_at_utc, T0 + 5000));
      check('event quality exact', () => assert.equal(cycle.event_time_quality, 'receipt_exact'));
      check('dispensed durable', () => assert.equal(cycle.dispensed_g, 24.7));
      check('mass status ok', () => assert.equal(cycle.mass_status, 'ok'));
      check('before gross', () => assert.equal(cycle.before_g, 120.4));
      check('after gross', () => assert.equal(cycle.after_g, 145.1));
      check('late flag zero', () => assert.equal(cycle.late_ack, 0));

      const stats = reopened.rangeStats(T0 - 10000, T0 + 10000);
      check('range completed 1', () => assert.equal(stats.completed, 1));
      check('range measured 1', () => assert.equal(stats.measured, 1));
      check('range missing 0', () => assert.equal(stats.missing, 0));
      check('range grams 24.7', () => assert.equal(stats.grams_sum, 24.7));
    });
  });

  await group('T2 lifecycle and duplicates', async () => {
    await withStore(async (store) => {
      seedCompleted(store, 't2a', T0, 24.7);
      store.onTerminal({ requestId: 't2a', status: 'completed', atUtc: T0 + 1000, mass: { status: 'ok', netDeltaG: 99 }, accessMode: 'supervised' });
      store.onTerminal({ requestId: 't2a', status: 'completed', atUtc: T0 + 2000, mass: { status: 'ok', netDeltaG: 99 }, accessMode: 'supervised' });
      check('normal+duplicates one cycle', () => assert.equal(store.getCounts().cycles, 1));
      check('normal+duplicates grams unchanged', () => assert.equal(store.getCycle('t2a').dispensed_g, 24.7));
      check('normal+duplicates one command', () => assert.equal(store.getCounts().commands, 1));
    });

    await withStore(async (store) => {
      store.createCommand({ requestId: 't2b', atUtc: T0 });
      store.acceptCommand({ requestId: 't2b', atUtc: T0 + 1000 });
      const first = store.getCommand('t2b').accepted_at_utc;
      const again = store.acceptCommand({ requestId: 't2b', atUtc: T0 + 2000 });
      check('duplicate accepted ignored', () => assert.equal(again.applied, false));
      check('duplicate accepted keeps time', () => assert.equal(store.getCommand('t2b').accepted_at_utc, first));
      check('duplicate accepted one cycle', () => assert.equal(store.getCounts().cycles, 1));
      check('duplicate accepted status', () => assert.equal(store.getCommand('t2b').status, 'accepted'));
    });

    await withStore(async (store) => {
      seedCompleted(store, 't2c', T0, 24.7);
      const conflict = store.onTerminal({ requestId: 't2c', status: 'rejected', atUtc: T0 + 1000 });
      check('conflicting rejected ignored', () => assert.equal(conflict.applied, false));
      check('conflicting rejected keeps completed', () => assert.equal(store.getCycle('t2c').status, 'completed'));
      check('conflicting rejected keeps grams', () => assert.equal(store.getCycle('t2c').dispensed_g, 24.7));
    });

    await withStore(async (store) => {
      store.createCommand({ requestId: 't2d', atUtc: T0 });
      store.acceptCommand({ requestId: 't2d', atUtc: T0 + 1000 });
      const dup = store.onTerminal({ requestId: 't2d', status: 'rejected', duplicate: true, atUtc: T0 + 2000 });
      check('firmware duplicate rejected ignored', () => assert.equal(dup.applied, false));
      check('active command still accepted', () => assert.equal(store.getCommand('t2d').status, 'accepted'));
      check('active cycle still accepted', () => assert.equal(store.getCycle('t2d').status, 'accepted'));
      store.onTerminal({ requestId: 't2d', status: 'completed', atUtc: T0 + 3000, mass: { status: 'ok', netDeltaG: 5 }, accessMode: 'supervised' });
      check('later completed applies', () => assert.equal(store.getCycle('t2d').status, 'completed'));
    });

    await withStore(async (store) => {
      store.createCommand({ requestId: 't2e', atUtc: T0 });
      store.acceptCommand({ requestId: 't2e', atUtc: T0 + 1000 });
      store.sweepTimeouts(T0 + 60000);
      store.resolveUnknown({ requestId: 't2e', atUtc: T0 + 70000 });
      const late = store.onTerminal({ requestId: 't2e', status: 'completed', atUtc: T0 + 80000, mass: { status: 'ok', netDeltaG: 7 }, accessMode: 'supervised' });
      check('resolved then late completed late', () => assert.equal(late.late, true));
      check('resolved then late completed status', () => assert.equal(store.getCycle('t2e').status, 'completed_after_timeout'));
      check('resolved then late completed grams', () => assert.equal(store.getCycle('t2e').dispensed_g, 7));
      check('resolved then late completed one row', () => assert.equal(store.getCounts().cycles, 1));
    });

    await withStore(async (store) => {
      store.createCommand({ requestId: 't2f', atUtc: T0 });
      store.acceptCommand({ requestId: 't2f', atUtc: T0 + 1000 });
      store.sweepTimeouts(T0 + 60000);
      store.resolveUnknown({ requestId: 't2f', atUtc: T0 + 70000 });
      const late = store.onTerminal({ requestId: 't2f', status: 'rejected', reason: 'device_not_idle', atUtc: T0 + 80000 });
      check('resolved then late rejected status', () => assert.equal(store.getCycle('t2f').status, 'rejected_after_timeout'));
      check('resolved then late rejected no grams', () => assert.equal(store.getCycle('t2f').dispensed_g, null));
      check('resolved then late rejected late flag', () => assert.equal(store.getCycle('t2f').late_ack, 1));
      check('resolved then late rejected applied', () => assert.equal(late.applied, true));
    });

    await withStore(async (store) => {
      store.createCommand({ requestId: 't2g', atUtc: T0 });
      const res = store.onTerminal({ requestId: 't2g', status: 'completed', atUtc: T0 + 5000, eventAtUtc: T0 + 5000, mass: { status: 'ok', netDeltaG: 3 }, accessMode: 'supervised' });
      const cycle = store.getCycle('t2g');
      check('pending->terminal applied', () => assert.equal(res.applied, true));
      check('pending->terminal command', () => assert.equal(store.getCommand('t2g').status, 'completed'));
      check('pending->terminal fallback source', () => assert.equal(cycle.accepted_time_source, 'fallback_terminal'));
      check('pending->terminal accepted equals event', () => assert.equal(cycle.accepted_at_utc, T0 + 5000));
      check('pending->terminal grams', () => assert.equal(cycle.dispensed_g, 3));
    });
  });

  await group('T3 timeout, UNKNOWN, late ACK', async () => {
    await withStore(async (store) => {
      store.createCommand({ requestId: 't3a', atUtc: T0 });
      store.acceptCommand({ requestId: 't3a', atUtc: T0 + 1000 });
      const swept = store.sweepTimeouts(T0 + 60000);
      check('timeout swept', () => assert.deepEqual(swept, ['t3a']));
      const cycle = store.getCycle('t3a');
      check('timeout status', () => assert.equal(cycle.status, 'timeout'));
      check('timeout event NULL', () => assert.equal(cycle.event_at_utc, null));
      check('timeout quality unknown', () => assert.equal(cycle.event_time_quality, 'unknown_outcome'));
      check('timeout source sweep', () => assert.equal(cycle.event_time_source, 'server_sweep'));
      check('timeout no grams', () => assert.equal(cycle.dispensed_g, null));
      check('timeout command', () => assert.equal(store.getCommand('t3a').status, 'timeout'));

      const late = store.onTerminal({ requestId: 't3a', status: 'completed', atUtc: T0 + 90000, eventAtUtc: T0 + 90000, mass: { status: 'ok', netDeltaG: 9 }, accessMode: 'supervised' });
      const updated = store.getCycle('t3a');
      check('late completed applied', () => assert.equal(late.late, true));
      check('late completed one row', () => assert.equal(store.getCounts().cycles, 1));
      check('late completed status', () => assert.equal(updated.status, 'completed_after_timeout'));
      check('late completed event set', () => assert.equal(updated.event_at_utc, T0 + 90000));
      check('late completed quality', () => assert.equal(updated.event_time_quality, 'receipt_late_approx'));
      check('late completed late flag', () => assert.equal(updated.late_ack, 1));
      check('late completed grams', () => assert.equal(updated.dispensed_g, 9));
    });

    await withStore(async (store) => {
      store.createCommand({ requestId: 't3b', atUtc: T0 });
      store.sweepTimeouts(T0 + 60000);
      check('pending timeout command only', () => assert.equal(store.getCounts().commands, 1));
      check('pending timeout no cycle', () => assert.equal(store.getCounts().cycles, 0));
      check('pending timeout status', () => assert.equal(store.getCommand('t3b').status, 'timeout'));
      const resolved = store.resolveUnknown({ requestId: 't3b', atUtc: T0 + 70000 });
      check('pending resolve applied', () => assert.equal(resolved.applied, true));
      check('pending resolve status', () => assert.equal(store.getCommand('t3b').status, 'resolved_unknown'));
      check('pending resolve no cycle', () => assert.equal(store.getCounts().cycles, 0));
      check('pending resolve no grams', () => assert.equal(store.getCounts().cycles, 0));
      const unknown = store.unknownStatusCounts(T0 - 1000, T0 + 100000);
      check('pending resolve unknown counted', () => assert.equal(unknown.find((r) => r.status === 'resolved_unknown').n, 1));
      check('no command resend', () => assert.equal(store.getCounts().commands, 1));
    });
  });

  await group('T4 mass policy and NULL', async () => {
    await withStore(async (store) => {
      const seed = (id, mass, accessMode) => {
        store.createCommand({ requestId: id, atUtc: T0 });
        store.acceptCommand({ requestId: id, atUtc: T0 + 1000 });
        return store.onTerminal({ requestId: id, status: 'completed', atUtc: T0 + 2000, mass, accessMode });
      };
      seed('t4i', { status: 'interference_suspected', netDeltaG: 8 }, 'supervised');
      seed('t4m3', { status: 'ok', netDeltaG: 10 }, 'unattended');
      seed('t4low', { status: 'ok', netDeltaG: 1.2 }, 'supervised');
      seed('t4legacy', null, 'supervised');
      seed('t4bad', { status: 'ok', netDeltaG: Number.POSITIVE_INFINITY }, 'supervised');
      seed('t4unknown', { status: 'ok', netDeltaG: 12 }, 'mystery');
      seed('t4over', { status: 'ok', netDeltaG: 250 }, 'supervised');

      check('interference NULL', () => assert.equal(store.getCycle('t4i').dispensed_g, null));
      check('interference status', () => assert.equal(store.getCycle('t4i').mass_status, 'interference_suspected'));
      check('interference raw retained', () => assert.equal(store.getCycle('t4i').net_bowl_delta_g, 8));
      check('M3 NULL', () => assert.equal(store.getCycle('t4m3').dispensed_g, null));
      check('M3 unverified', () => assert.equal(store.getCycle('t4m3').mass_status, 'unverified_access'));
      check('M3 raw retained', () => assert.equal(store.getCycle('t4m3').net_bowl_delta_g, 10));
      check('below floor NULL', () => assert.equal(store.getCycle('t4low').dispensed_g, null));
      check('below floor status', () => assert.equal(store.getCycle('t4low').mass_status, 'no_food_suspected'));
      check('legacy NULL', () => assert.equal(store.getCycle('t4legacy').dispensed_g, null));
      check('legacy not_reported', () => assert.equal(store.getCycle('t4legacy').mass_status, 'not_reported'));
      check('nonfinite invalid status', () => assert.equal(store.getCycle('t4bad').mass_status, 'invalid_mass_input'));
      check('nonfinite NULL', () => assert.equal(store.getCycle('t4bad').dispensed_g, null));
      check('unknown access unverified', () => assert.equal(store.getCycle('t4unknown').mass_status, 'unverified_access'));
      check('over range NULL', () => assert.equal(store.getCycle('t4over').dispensed_g, null));
      check('over range invalid', () => assert.equal(store.getCycle('t4over').mass_status, 'invalid_mass_input'));

      const stats = store.rangeStats(T0 - 10000, T0 + 10000);
      check('all NULL sum is NULL', () => assert.equal(stats.grams_sum, null));
      check('completed 7', () => assert.equal(stats.completed, 7));
      check('measured 0', () => assert.equal(stats.measured, 0));
      check('missing 7', () => assert.equal(stats.missing, 7));
      check('unverified 2', () => assert.equal(stats.unverified, 2));
      check('floor is experimental 2.0', () => assert.equal(NO_FOOD_FLOOR_G, 2.0));

      const p = computeMass({ status: 'ok', netDeltaG: Number.NaN }, 'supervised');
      check('NaN policy NULL', () => assert.equal(p.dispensedG, null));
      check('NaN policy invalid', () => assert.equal(p.massStatus, 'invalid_mass_input'));
      check('string net invalid', () => assert.equal(computeMass({ status: 'ok', netDeltaG: '12' }, 'supervised').massStatus, 'invalid_mass_input'));
      check('missing access unverified', () => assert.equal(computeMass({ status: 'ok', netDeltaG: 12 }, undefined).massStatus, 'unverified_access'));
    });
  });

  await group('T5 Vietnam half-open boundaries', async () => {
    await withStore(async (store) => {
      seedCompleted(store, 't5a', DAY24_START - 1, 10);
      seedCompleted(store, 't5b', DAY24_START, 20);
      seedCompleted(store, 't5c', DAY24_END - 1, 30);
      seedCompleted(store, 't5d', DAY24_END, 40);

      const day24 = store.daily(DAY24_START, DAY24_END);
      check('day24 one bucket', () => assert.equal(day24.length, 1));
      check('day24 label', () => assert.equal(day24[0].day_local, '2026-10-24'));
      check('day24 completed 2', () => assert.equal(day24[0].completed, 2));
      check('day24 grams 50', () => assert.equal(day24[0].grams_sum, 50));

      const day23 = store.daily(DAY23_START, DAY24_START);
      check('day23 includes .999 only', () => assert.equal(day23[0].completed, 1));
      check('day23 grams 10', () => assert.equal(day23[0].grams_sum, 10));
      check('day23 end-exclusive', () => assert.equal(day23[0].day_local, '2026-10-23'));

      const day25 = store.daily(DAY24_END, DAY25_END);
      check('day25 gets 17:00Z exactly', () => assert.equal(day25[0].completed, 1));
      check('day25 grams 40', () => assert.equal(day25[0].grams_sum, 40));

      const hour0 = store.hourly(DAY24_START, DAY24_START + 3600000);
      check('hour0 one row', () => assert.equal(hour0.length, 1));
      check('hour0 label', () => assert.equal(hour0[0].hour_local, '2026-10-24 00'));
      check('hour0 terminal rows 1', () => assert.equal(hour0[0].terminal_rows, 1));

      store.createCommand({ requestId: 't5timeout', atUtc: DAY24_START + 3600000 });
      store.acceptCommand({ requestId: 't5timeout', atUtc: DAY24_START + 3601000 });
      store.sweepTimeouts(DAY24_START + 3700000);
      const hour1 = store.hourly(DAY24_START + 3600000, DAY24_START + 7200000);
      check('timeout excluded from hour', () => assert.equal(hour1.length, 0));

      store.createCommand({ requestId: 't5late', atUtc: DAY24_START + 7200000 });
      store.acceptCommand({ requestId: 't5late', atUtc: DAY24_START + 7200500 });
      store.sweepTimeouts(DAY24_START + 7300000);
      store.onTerminal({ requestId: 't5late', status: 'completed', atUtc: DAY24_START + 7400000, eventAtUtc: DAY24_START + 7400000, mass: { status: 'ok', netDeltaG: 5 }, accessMode: 'supervised' });
      const hour2 = store.hourly(DAY24_START + 7200000, DAY24_START + 10800000);
      check('late ACK excluded from hour', () => assert.equal(hour2.length, 0));

      const day24b = store.daily(DAY24_START, DAY24_END);
      check('day24 includes late completed', () => assert.equal(day24b[0].completed, 3));
      check('day24 approx time 1', () => assert.equal(day24b[0].approx_time, 1));
      check('day24 grams 55', () => assert.equal(day24b[0].grams_sum, 55));

      store.createCommand({ requestId: 't5n3', atUtc: DAY24_START - 3600000 });
      store.acceptCommand({ requestId: 't5n3', atUtc: DAY24_START - 3600000 + 1000 });
      store.sweepTimeouts(DAY24_START + 600000);
      const unknownDay23 = store.unknownStatusCounts(DAY23_START, DAY24_START);
      check('N3 unknown not on created day', () => assert.equal(unknownDay23.length, 0));
      const unknownDay24 = store.unknownStatusCounts(DAY24_START, DAY24_END);
      check('N3 timeout on ended day', () => assert.equal(unknownDay24.find((r) => r.status === 'timeout').n, 2));
      store.resolveUnknown({ requestId: 't5n3', atUtc: DAY24_START + 700000 });
      const unknownAfter = store.unknownStatusCounts(DAY24_START, DAY24_END);
      check('N3 resolved still day24', () => assert.equal(unknownAfter.find((r) => r.status === 'resolved_unknown').n, 1));
      check('N3 timeout still visible', () => assert.equal(unknownAfter.find((r) => r.status === 'timeout').n, 1));

      const hour23 = store.hourly(DAY24_END - 3600000, DAY24_END);
      check('hour23 has c', () => assert.equal(hour23[0].terminal_rows, 1));
      check('hour23 completed 1', () => assert.equal(hour23[0].completed, 1));
    });
  });

  await group('T6 DB failure, rollback, no resend', async () => {
    const t = tempDb();
    let writable = HistoryStore.open(t.file);
    writable.initSchema();
    writable.createCommand({ requestId: 't6ro', atUtc: T0 });
    writable.acceptCommand({ requestId: 't6ro', atUtc: T0 + 1000 });
    writable.close();

    let readonly = HistoryStore.open(t.file, { readOnly: true });
    let observed = 0;
    const attempts = [];
    let rejected = false;
    try {
      await readonly.handleAck(
        { requestId: 't6ro', status: 'completed', atUtc: T0 + 5000, mass: { status: 'ok', netDeltaG: 9 }, accessMode: 'supervised' },
        {
          onObserved: () => { observed += 1; },
          retry: { maxAttempts: 3, sleep: async () => {}, onAttempt: (n) => attempts.push(n) },
        },
      );
    } catch {
      rejected = true;
    }
    check('readonly ack rejected', () => assert.equal(rejected, true));
    check('ack observed once', () => assert.equal(observed, 1));
    check('three bounded attempts', () => assert.deepEqual(attempts, [1, 2, 3]));
    readonly.close();
    cleanupTemp(t);

    const t2 = tempDb();
    let store = HistoryStore.open(t2.file);
    store.initSchema();
    store.createCommand({ requestId: 't6ro2', atUtc: T0 });
    store.acceptCommand({ requestId: 't6ro2', atUtc: T0 + 1000 });
    store.close();
    store = HistoryStore.open(t2.file, { readOnly: true });
    let failed = false;
    try {
      await store.handleAck(
        { requestId: 't6ro2', status: 'completed', atUtc: T0 + 5000, mass: { status: 'ok', netDeltaG: 9 }, accessMode: 'supervised' },
        { retry: { maxAttempts: 3, sleep: async () => {} } },
      );
    } catch {
      failed = true;
    }
    store.close();
    check('readonly failure', () => assert.equal(failed, true));

    const checkDb = HistoryStore.open(t2.file);
    check('readonly command not advanced', () => assert.equal(checkDb.getCommand('t6ro2').status, 'accepted'));
    check('readonly cycle not advanced', () => assert.equal(checkDb.getCycle('t6ro2').status, 'accepted'));
    check('readonly no grams', () => assert.equal(checkDb.getCycle('t6ro2').dispensed_g, null));
    check('readonly no resend', () => assert.equal(checkDb.getCounts().commands, 1));
    checkDb.close();
    cleanupTemp(t2);

    await withStore(async (rollback) => {
      let typeAttempts = 0;
      let typeRejected = false;
      try {
        await rollback.handleAck(
          { requestId: 't6type', status: 'bogus', atUtc: T0 },
          { retry: { maxAttempts: 3, sleep: async () => {}, onAttempt: () => { typeAttempts += 1; } } },
        );
      } catch {
        typeRejected = true;
      }
      check('non-DB error rejected', () => assert.equal(typeRejected, true));
      check('non-DB error not retried', () => assert.equal(typeAttempts, 1));

      rollback.createCommand({ requestId: 't6fault', atUtc: T0 });
      let threw = false;
      try {
        rollback.acceptCommand({ requestId: 't6fault', atUtc: T0 + 1000, faultAfter: 'commands' });
      } catch {
        threw = true;
      }
      check('accept fault threw', () => assert.equal(threw, true));
      check('accept fault keeps command pending', () => assert.equal(rollback.getCommand('t6fault').status, 'pending'));
      check('accept fault rolled back cycles', () => assert.equal(rollback.getCounts().cycles, 0));
      check('accept fault keeps one command', () => assert.equal(rollback.getCounts().commands, 1));

      let missingThrew = false;
      try {
        rollback.acceptCommand({ requestId: 't6missing', atUtc: T0 + 1500, faultAfter: 'commands' });
      } catch {
        missingThrew = true;
      }
      check('missing accepted fault threw', () => assert.equal(missingThrew, true));
      check('missing accepted fault rolls back command', () => assert.equal(rollback.getCommand('t6missing'), undefined));
      check('missing accepted fault rolls back cycle', () => assert.equal(rollback.getCycle('t6missing'), undefined));
      rollback.acceptCommand({ requestId: 't6fault', atUtc: T0 + 2000 });
      check('accept retry succeeds', () => assert.equal(rollback.getCommand('t6fault').status, 'accepted'));

      let terminalThrew = false;
      try {
        rollback.onTerminal({ requestId: 't6fault', status: 'completed', atUtc: T0 + 5000, mass: { status: 'ok', netDeltaG: 4 }, accessMode: 'supervised', faultAfter: 'commands' });
      } catch {
        terminalThrew = true;
      }
      check('terminal fault threw', () => assert.equal(terminalThrew, true));
      check('terminal fault keeps command accepted', () => assert.equal(rollback.getCommand('t6fault').status, 'accepted'));
      check('terminal fault keeps cycle accepted', () => assert.equal(rollback.getCycle('t6fault').status, 'accepted'));
      check('terminal fault no grams', () => assert.equal(rollback.getCycle('t6fault').dispensed_g, null));
    });
  });

  await group('T7 retained telemetry presentation only', async () => {
    await withStore(async (store) => {
      const before = store.getCounts();
      const retained = presentTelemetry({ retain: true, payload: { levelPct: 62.5 } });
      check('retained not fresh', () => assert.equal(retained.fresh, false));
      check('retained last known', () => assert.equal(retained.lastKnown, true));
      check('retained no device evidence', () => assert.equal(retained.deviceEvidence, false));
      check('retained source', () => assert.equal(retained.source, 'retained'));
      const live = presentTelemetry({ retain: false, payload: { levelPct: 62.5 } });
      check('live fresh', () => assert.equal(live.fresh, true));
      check('live source', () => assert.equal(live.source, 'live'));
      const after = store.getCounts();
      check('no commands written', () => assert.equal(after.commands, before.commands));
      check('no cycles written', () => assert.equal(after.cycles, before.cycles));
      check('no events written', () => assert.equal(after.events, before.events));
    });
  });

  await group('T8 schema initialization idempotent', async () => {
    await withStore(async (store) => {
      store.createCommand({ requestId: 't8', atUtc: T0 });
      store.initSchema();
      const counts = store.getCounts();
      check('one schema version row', () => assert.equal(counts.schema_versions, 1));
      const version = store.db.prepare('SELECT version FROM schema_version').get();
      check('schema version is 1', () => assert.equal(version.version, SCHEMA_VERSION));
      check('data retained after re-init', () => assert.equal(counts.commands, 1));
    });
    await withStore(async (store, t, stores) => {
      store.createCommand({ requestId: 't8b', atUtc: T0 });
      store.close();
      const reopened = HistoryStore.open(t.file);
      stores.push(reopened);
      reopened.initSchema();
      check('reopen re-init one version', () => assert.equal(reopened.getCounts().schema_versions, 1));
      check('reopen re-init retains data', () => assert.equal(reopened.getCounts().commands, 1));
    });
  });

  await group('T9 event dedup and boot identity', async () => {
    await withStore(async (store) => {
      const a1 = store.recordEvent({ bootId: 'bootA', msgSeq: 1, event: 'low_food_enter', atUtc: T0 });
      const a2 = store.recordEvent({ bootId: 'bootA', msgSeq: 1, event: 'low_food_enter', atUtc: T0 + 1 });
      check('same boot seq inserted once', () => assert.equal(a1.inserted, true));
      check('same boot seq duplicate ignored', () => assert.equal(a2.inserted, false));
      const b1 = store.recordEvent({ bootId: 'bootB', msgSeq: 1, event: 'low_food_enter', atUtc: T0 + 2 });
      check('different boot same seq inserted', () => assert.equal(b1.inserted, true));
      check('two boot rows', () => assert.equal(store.getCounts().events, 2));

      const n1 = store.recordEvent({ bootId: null, msgSeq: 1, event: 'display_only', atUtc: T0 + 3 });
      const n2 = store.recordEvent({ bootId: null, msgSeq: 1, event: 'display_only', atUtc: T0 + 4 });
      check('missing boot display only', () => assert.equal(n1.displayOnly, true));
      check('missing boot may repeat for display', () => assert.equal(n2.inserted, true));
      check('missing boot no cycles', () => assert.equal(store.getCounts().cycles, 0));
      check('missing boot no commands', () => assert.equal(store.getCounts().commands, 0));
      const stats = store.rangeStats(T0 - 1000, T0 + 1000);
      check('missing boot no completed stats', () => assert.equal(stats.completed, null));
    });
  });

  await group('T10 bowl presence and NULL food mass', async () => {
    check('light bowl present at 50', () => assert.equal(isBowlPresent(50, 50), true));
    check('absent 0 with 50 g bowl false', () => assert.equal(isBowlPresent(0, 50), false));
    check('legacy predicate wrongly true at 0', () => assert.equal(isBowlPresentLegacy(0, 50), true));
    check('present with food true', () => assert.equal(isBowlPresent(75, 50), true));
    check('over max false', () => assert.equal(isBowlPresent(400, 50), false));
    check('invalid empty false', () => assert.equal(isBowlPresent(50, 0), false));
    check('empty bowl display 0', () => assert.equal(deriveFoodMass(50, 50, true), 0));
    check('absent display null', () => assert.equal(deriveFoodMass(0, 50, false), null));
    check('food display 25', () => assert.equal(deriveFoodMass(75, 50, true), 25));

    await withStore(async (store) => {
      store.createCommand({ requestId: 't10', atUtc: T0 });
      store.acceptCommand({ requestId: 't10', atUtc: T0 + 1000 });
      store.onTerminal({
        requestId: 't10', status: 'completed', atUtc: T0 + 5000,
        mass: { status: 'no_bowl', netDeltaG: 0, beforeG: 0, afterG: 0 },
        accessMode: 'supervised',
      });
      const cycle = store.getCycle('t10');
      check('no_bowl mass NULL', () => assert.equal(cycle.dispensed_g, null));
      check('no_bowl status', () => assert.equal(cycle.mass_status, 'no_bowl'));
      const presentation = {
        bowlPresent: isBowlPresent(0, 50),
        foodMassG: deriveFoodMass(0, 50, false),
        label: cycle.mass_status,
      };
      check('no_bowl presentation null', () => assert.equal(presentation.foodMassG, null));
      check('no_bowl not zero', () => assert.notEqual(presentation.foodMassG, 0));
      check('no_bowl label', () => assert.equal(presentation.label, 'no_bowl'));
      const stats = store.rangeStats(T0 - 1000, T0 + 10000);
      check('no_bowl measured 0', () => assert.equal(stats.measured, 0));
      check('no_bowl missing 1', () => assert.equal(stats.missing, 1));
    });
  });
} finally {
  clearTimeout(watchdog);
  for (const dir of [...tempDirs]) {
    const file = path.join(dir, 'history.sqlite');
    for (const ext of ['', '-wal', '-shm']) {
      try { fs.unlinkSync(file + ext); } catch { /* own files only */ }
    }
    try { fs.rmdirSync(dir); } catch { /* own empty dir only */ }
    tempDirs.delete(dir);
  }
}

const flatChecks = groups.flatMap((g) => g.checks);
const failedChecks = flatChecks.filter((c) => !c.ok);
const summary = {
  suite: 'S2 isolated SQLite history tests',
  node: process.version,
  sqlite: sqliteVersion,
  command: `node ${path.relative(process.cwd(), fileURLToPath(import.meta.url))}`,
  started_at_utc: startedAt,
  completed_at_utc: new Date().toISOString(),
  groups: groups.map((g) => ({
    name: g.name,
    passed: g.failed === 0,
    assertions: g.checks.length,
    failed: g.failed,
    checks: g.checks,
  })),
  totals: {
    groups: groups.length,
    groups_passed: groups.filter((g) => g.failed === 0).length,
    assertions: flatChecks.length,
    assertions_passed: flatChecks.length - failedChecks.length,
    assertions_failed: failedChecks.length,
  },
  cleanup: { temp_dirs_left: tempDirs.size },
  scope: {
    node_red_integration: 'not_tested',
    firmware: 'not_tested',
    mqtt_wokwi: 'not_tested',
    physical_grams: 'not_tested',
  },
};
fs.writeFileSync(RESULTS_PATH, `${JSON.stringify(summary, null, 2)}\n`);

process.stdout.write(
  `TOTAL ${summary.totals.groups_passed}/${summary.totals.groups} groups, `
  + `${summary.totals.assertions_passed}/${summary.totals.assertions} assertions\n`,
);
if (summary.totals.assertions_failed > 0 || summary.totals.groups_passed !== summary.totals.groups) {
  process.stderr.write(`FAILED checks: ${failedChecks.map((c) => c.name).join('; ')}\n`);
  process.exitCode = 1;
}
