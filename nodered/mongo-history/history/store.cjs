'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { ensureIndexes, failure, repository } = require('./repository.cjs');
const { validateExternal } = require('./policy.cjs');

const MAX_JOURNAL = 128;
const PERMANENT = new Set(['STATE_CONFLICT', 'TERMINAL_CONFLICT', 'ACTION_UNSUPPORTED']);
const KNOWN_ERRORS = new Set([
  ...PERMANENT, 'JOURNAL_INVALID', 'JOURNAL_WRITE', 'JOURNAL_FULL', 'STORE_CONFIG_INVALID',
  'HISTORY_DEFERRED', 'HISTORY_UNAVAILABLE', 'SHUTDOWN', 'QUERY_INVALID',
]);

function errorCode(error) {
  return KNOWN_ERRORS.has(error?.code) ? error.code : 'ATLAS_UNAVAILABLE';
}

function journal(dir, mode, database, target) {
  const filename = path.join(dir, 'lifecycle.json');
  let entries = [];
  try {
    const stat = fs.lstatSync(dir);
    if (!stat.isDirectory() || (stat.mode & 0o077) !== 0) throw failure('JOURNAL_INVALID');
    if (fs.existsSync(filename)) {
      const file = fs.lstatSync(filename);
      if (!file.isFile() || (file.mode & 0o077) !== 0 || file.size > 512 * 1024) throw failure('JOURNAL_INVALID');
      const snapshot = JSON.parse(fs.readFileSync(filename, 'utf8'));
      if (snapshot.version !== 1 || snapshot.mode !== mode || snapshot.database !== database || snapshot.target !== target ||
          !Array.isArray(snapshot.entries) || snapshot.entries.length > MAX_JOURNAL) throw failure('JOURNAL_INVALID');
      entries = snapshot.entries;
      for (const entry of entries) {
        if (typeof entry.key !== 'string' || validateExternal(entry.job).error ||
            ['query', 'telemetry'].includes(entry.job.action)) throw failure('JOURNAL_INVALID');
      }
    }
  } catch {
    throw failure('JOURNAL_INVALID');
  }

  function commit(next) {
    const temp = path.join(dir, '.lifecycle-' + randomUUID());
    try {
      const fd = fs.openSync(temp, 'wx', 0o600);
      try {
        fs.writeFileSync(fd, JSON.stringify({ version: 1, mode, database, target, entries: next }) + '\n');
        fs.fsyncSync(fd);
      } finally {
        fs.closeSync(fd);
      }
      fs.renameSync(temp, filename);
      const parent = fs.openSync(dir, 'r');
      try { fs.fsyncSync(parent); } finally { fs.closeSync(parent); }
      entries = next;
    } catch {
      try { fs.unlinkSync(temp); } catch { /* The temporary file may have been renamed. */ }
      throw failure('JOURNAL_WRITE');
    }
  }
  return {
    first: () => entries[0],
    count: () => entries.length,
    append(key, job) {
      if (entries.length >= MAX_JOURNAL) throw failure('JOURNAL_FULL');
      commit([...entries, { key, job }]);
    },
    shift() { commit(entries.slice(1)); },
  };
}

function validUri(uri) {
  if (typeof uri !== 'string' || !uri.startsWith('mongodb+srv://') || uri.includes('#')) return false;
  let settings;
  try { settings = new URL(uri); } catch { return false; }
  if (!settings.hostname) return false;
  const blocked = new Set(['tls', 'ssl', 'tlsinsecure', 'tlsallowinvalidcertificates',
    'tlsallowinvalidhostnames', 'sslvalidate', 'tlsdisablecertificaterevocationcheck',
    'tlsdisableocspendpointcheck']);
  return [...settings.searchParams.keys()].every((key) => !blocked.has(key.toLowerCase()));
}

function readConfig(env) {
  const uri = env.MYPET_MONGO_URI;
  const database = env.MYPET_MONGO_DB;
  const mode = env.MYPET_DEVICE_MODE;
  const dir = env.MYPET_MONGO_JOURNAL_DIR;
  if (!validUri(uri) ||
      !/^[a-zA-Z][a-zA-Z0-9_-]{0,62}$/.test(database || '') ||
      !['mock', 'device'].includes(mode) || !dir || !path.isAbsolute(dir)) throw failure('STORE_CONFIG_INVALID');
  return { uri, database, mode, dir, target: new URL(uri).hostname };
}

function journalJob(job) {
  const params = { ...job.params };
  if (params.mass) params.mass = { status: params.mass.status, netDeltaG: params.mass.netDeltaG ?? null };
  if (Object.hasOwn(params, 'accessMode') && !['supervised', 'access_controlled'].includes(params.accessMode)) {
    params.accessMode = null;
  }
  return { ...job, params };
}

function createStore(config, report, open = async () => {
  const { MongoClient } = require('mongodb');
  const client = new MongoClient(config.uri, {
    tls: true, tlsAllowInvalidCertificates: false, tlsAllowInvalidHostnames: false,
    writeConcern: { w: 'majority' }, maxPoolSize: 4, serverSelectionTimeoutMS: 3000, timeoutMS: 4000,
  });
  return { client, db: client.db(config.database) };
}) {
  const disk = journal(config.dir, config.mode, config.database, config.target);
  const waiters = new Map();
  let mongo, repo, running, snapshot, closed = false, fatal = false, state;
  function notify(code) {
    const count = disk.count();
    if (state?.code === code && state.count === count) return;
    state = { code, count };
    report(state);
  }
  notify('STARTING');

  function settle(key, error, value) {
    const waiter = waiters.get(key);
    if (!waiter) return;
    waiters.delete(key);
    if (error) waiter.reject(error);
    else waiter.resolve(value);
  }
  function step() {
    if (closed || fatal) return Promise.resolve();
    if (running) return running;
    running = (async () => {
      try {
        mongo ??= await open();
        if (!repo) {
          await ensureIndexes(mongo.db);
          repo = repository(mongo.client, mongo.db, config.mode);
        }
        if (snapshot && !disk.first() && !closed) await mongo.db.command({ ping: 1 });
        while (disk.first() && !closed) {
          const { key, job } = disk.first();
          const result = await repo.write(job);
          disk.shift();
          settle(key, null, result);
        }
        if (!closed) {
          snapshot ??= await repo.recover(Date.now());
          if (disk.count() === 0) notify('READY');
        }
      } catch (error) {
        const code = errorCode(error);
        fatal = PERMANENT.has(code) || code === 'JOURNAL_WRITE' || code === 'JOURNAL_FULL';
        notify(code);
        for (const key of waiters.keys()) settle(key, failure(fatal ? code : 'HISTORY_DEFERRED'));
      }
    })().finally(() => {
      running = null;
      // A message may arrive during the initial recovery query, after the loop above.
      if (!closed && !fatal && state.code !== 'ATLAS_UNAVAILABLE' && disk.count()) void step();
    });
    return running;
  }

  return {
    mode: config.mode,
    generation: randomUUID(),
    ready: () => !closed && state.code === 'READY' && snapshot !== undefined && disk.count() === 0,
    snapshot: () => snapshot,
    step,
    stage(job) {
      if (closed || fatal) throw failure(closed ? 'SHUTDOWN' : state.code);
      const key = randomUUID();
      try {
        disk.append(key, journalJob(job));
      } catch (error) {
        fatal = true;
        notify(errorCode(error));
        throw error;
      }
      const promise = new Promise((resolve, reject) => waiters.set(key, { resolve, reject }));
      void step();
      return promise;
    },
    query(params) {
      if (closed || !repo || fatal) throw failure('HISTORY_UNAVAILABLE');
      return repo.query(params);
    },
    sample(at, level) {
      if (closed || !repo || state.code !== 'READY' || fatal) throw failure('HISTORY_UNAVAILABLE');
      return repo.sample(at, level);
    },
    async close() {
      closed = true;
      for (const key of waiters.keys()) settle(key, failure('SHUTDOWN'));
      await running;
      await mongo?.client.close();
    },
  };
}

module.exports = { createStore, errorCode, readConfig, validUri };
