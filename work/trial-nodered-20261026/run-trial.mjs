import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { buildTrialFlow } from './build-trial-flow.mjs';

const TRIAL = path.dirname(fileURLToPath(import.meta.url));
const WORKSPACE = path.resolve(TRIAL, '..', '..');
const CANDIDATE = path.join(WORKSPACE, 'work', 'history-s3b2-20261026');
const RED_JS = path.join(CANDIDATE, 'node_modules', 'node-red', 'red.js');
const CANDIDATE_REQ = createRequire(path.join(CANDIDATE, 'package.json'));
const NODE_RED_PKG = JSON.parse(fs.readFileSync(path.join(CANDIDATE, 'node_modules', 'node-red', 'package.json'), 'utf8'));
const OUT_INDEX = process.argv.indexOf('--out');
if (OUT_INDEX < 0 || !process.argv[OUT_INDEX + 1]) {
  process.stderr.write('usage: node run-trial.mjs --out <fresh-evidence.json> [--force]\n');
  process.exit(2);
}
const OUT_PATH = path.resolve(process.argv[OUT_INDEX + 1]);
if (fs.existsSync(OUT_PATH) && !process.argv.includes('--force')) {
  process.stderr.write(`refusing to overwrite ${OUT_PATH}; pass --force or a fresh --out path\n`);
  process.exit(2);
}
const OUT_BASE = path.basename(OUT_PATH, '.json');
const OUT_DIR = path.dirname(OUT_PATH);
fs.mkdirSync(OUT_DIR, { recursive: true });
const SIDE = {
  log: path.join(OUT_DIR, `${OUT_BASE}.node-red.log`),
  results: path.join(OUT_DIR, `${OUT_BASE}.results.jsonl`),
  dump: path.join(OUT_DIR, `${OUT_BASE}.db-dump.txt`),
  install: path.join(OUT_DIR, `${OUT_BASE}.install.log`),
  flows: path.join(OUT_DIR, `${OUT_BASE}.flows.json`),
  settings: path.join(OUT_DIR, `${OUT_BASE}.settings.js`),
};

const PINS = JSON.parse(fs.readFileSync(path.join(TRIAL, 'pins.json'), 'utf8'));
const evidence = {
  suite: 'TRIAL real Node-RED 5.0.8 isolated server',
  command: process.argv.join(' '),
  started_at_utc: new Date().toISOString(),
  status: 'RUNNING',
  candidate_root: CANDIDATE,
  trial_root: TRIAL,
  checks: [],
  failures: [],
  pins: {},
  versions: {},
  temp: {},
  server: {},
  api: {},
  results: {},
  db: {},
  restart: {},
  cleanup: {},
  limitations: [
    'Isolated real-server trial only; not promotion into the user runtime.',
    'No MQTT, Telegram, LAN, tunnel, UI, firmware, Wokwi or physical grams.',
    'Test hook failAfter=after-command is trial-only and exercised for trial-fail.',
    'Node-RED editor is loopback-only and unauthenticated in this temporary trial; no external listener.',
  ],
};
let checksRun = 0;
let failedAssertions = 0;
let tempRoot = null;
let current = null;
let trialReq = null;
let trialSqlite3 = null;
let port = null;
let restartState = null;

function sha256(file) {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}
function now() { return new Date().toISOString(); }
function check(name, fn) {
  checksRun += 1;
  try {
    const value = fn();
    if (value === false) throw new Error('check returned false');
    evidence.checks.push({ name, ok: true });
  } catch (error) {
    failedAssertions += 1;
    evidence.checks.push({ name, ok: false, error: error.message });
    throw error;
  }
}
async function checkAsync(name, fn) {
  checksRun += 1;
  try {
    const value = await fn();
    if (value === false) throw new Error('check returned false');
    evidence.checks.push({ name, ok: true });
  } catch (error) {
    failedAssertions += 1;
    evidence.checks.push({ name, ok: false, error: error.message });
    throw error;
  }
}
function waitFor(predicate, timeoutMs, label) {
  return new Promise((resolve, reject) => {
    const started = Date.now();
    const tick = async () => {
      let value;
      try { value = await predicate(); } catch (error) { reject(error); return; }
      if (value) { resolve(value); return; }
      if (Date.now() - started > timeoutMs) { reject(new Error(`timeout: ${label}`)); return; }
      setTimeout(tick, 100);
    };
    tick();
  });
}
function freePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.once('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const p = srv.address().port;
      srv.close((error) => (error ? reject(error) : resolve(p)));
    });
  });
}
function listeningLines(p) {
  const result = spawnSync('lsof', ['-nP', `-iTCP:${p}`, '-sTCP:LISTEN'], { encoding: 'utf8' });
  if (result.error) throw result.error;
  return String(result.stdout || '').split(/\r?\n/).filter((line) => line.includes('LISTEN'));
}
function portOpen(p) {
  return new Promise((resolve) => {
    const socket = net.connect({ host: '127.0.0.1', port: p });
    const done = (value) => { socket.destroy(); resolve(value); };
    socket.once('connect', () => done(true));
    socket.once('error', () => done(false));
    setTimeout(() => done(false), 500);
  });
}
function processAlive(pid) {
  try { process.kill(pid, 0); return true; } catch { return false; }
}
function readLines(file) {
  if (!fs.existsSync(file)) return [];
  return fs.readFileSync(file, 'utf8').split(/\r?\n/).filter(Boolean);
}
function readResults(file) {
  const rows = [];
  for (const line of readLines(file)) {
    try { rows.push(JSON.parse(line)); } catch { /* incomplete or non-JSON line; next poll */ }
  }
  return rows;
}
function sqlite(file, mode, sql, params = []) {
  return new Promise((resolve, reject) => {
    const db = new trialSqlite3.Database(file, mode);
    db.all(sql, params, (error, rows) => {
      db.close(() => (error ? reject(error) : resolve(rows)));
    });
  });
}
function execSqlite(file, sql) {
  return new Promise((resolve, reject) => {
    const db = new trialSqlite3.Database(file);
    db.exec(sql, (error) => {
      db.close(() => (error ? reject(error) : resolve()));
    });
  });
}
function appendLog(file, chunk) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.appendFileSync(file, chunk);
}
function startServer(label) {
  const marker = `\n=== ${label} ${now()} ===\n`;
  appendLog(SIDE.log, marker);
  const logOffset = fs.statSync(SIDE.log).size;
  const child = spawn(process.execPath, [
    RED_JS,
    '--userDir', evidence.temp.user_dir,
    '--settings', evidence.temp.settings_path,
    '--port', String(port),
    '--no-telemetry',
  ], {
    cwd: TRIAL,
    env: Object.assign({}, process.env, { MYPET_TRIAL_CANDIDATE: CANDIDATE }),
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const state = { label, child, pid: child.pid, started_at_utc: now(), logOffset };
  child.stdout.on('data', (chunk) => appendLog(SIDE.log, chunk));
  child.stderr.on('data', (chunk) => appendLog(SIDE.log, chunk));
  return state;
}
function childExited(state) {
  return state.child.exitCode !== null || state.child.signalCode !== null;
}
async function stopServer(state, label) {
  if (!state) return;
  if (!childExited(state)) {
    state.child.kill('SIGTERM');
    try {
      await waitFor(() => childExited(state), 10000, `${label} exit`);
    } catch (error) {
      state.child.kill('SIGKILL');
      await waitFor(() => childExited(state), 2000, `${label} kill exit`).catch(() => {});
      throw new Error(`${label} did not exit within 10s: ${error.message}`);
    }
  }
  await waitFor(() => listeningLines(port).length === 0, 5000, `${label} port close`);
  await waitFor(async () => !(await portOpen(port)), 2000, `${label} port connect closed`);
  check(`${label} port closed`, () => assert.equal(listeningLines(port).length, 0));
  check(`${label} process gone`, () => assert.equal(processAlive(state.pid), false));
  state.exited_at_utc = now();
  state.exit_code = state.child.exitCode;
  state.signal = state.child.signalCode;
}
async function apiGet(pathname) {
  const response = await fetch(`http://127.0.0.1:${port}${pathname}`, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(5000),
  });
  const text = await response.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* keep text for diagnostics */ }
  return { status: response.status, text, json };
}
async function waitStarted(state) {
  try {
    await waitFor(() => {
      if (childExited(state)) throw new Error(`${state.label} exited before startup`);
      const log = fs.readFileSync(SIDE.log, 'utf8').slice(state.logOffset);
      return log.includes(`http://127.0.0.1:${port}`);
    }, 20000, `${state.label} startup URL`);
  } catch (error) {
    throw new Error(`${error.message}; log=${fs.readFileSync(SIDE.log, 'utf8').slice(-3000)}`);
  }
  await waitFor(async () => {
    try {
      const r = await apiGet('/flows');
      return r.status === 200 && Array.isArray(r.json);
    } catch { return false; }
  }, 10000, `${state.label} admin API`);
  state.url = `http://127.0.0.1:${port}/`;
  state.listeners = listeningLines(port);
  state.startup_log_excerpt = fs.readFileSync(SIDE.log, 'utf8').slice(state.logOffset).slice(-2500);
  check(`${state.label} startup URL is loopback`, () => assert.match(
    fs.readFileSync(SIDE.log, 'utf8').slice(state.logOffset),
    new RegExp(`http://127\\.0\\.0\\.1:${port}/?`)));
  check(`${state.label} only loopback listener`, () => {
    assert.ok(state.listeners.length >= 1, 'no listener');
    for (const line of state.listeners) assert.match(line, new RegExp(`127\\.0\\.0\\.1:${port}`));
    assert.equal(state.listeners.some((line) => /\*:|0\.0\.0\.0:|\[::\]:/.test(line)), false);
  });
}
async function checkFlows(label) {
  const res = await apiGet('/flows');
  check(`${label} /flows status`, () => assert.equal(res.status, 200));
  check(`${label} /flows array`, () => assert.ok(Array.isArray(res.json)));
  const byId = new Map(res.json.map((n) => [n.id, n]));
  for (const [id, type] of [['tab1', 'tab'], ['db1', 'sqlitedb'], ['writer', 'mypet-history-writer'], ['sink', 'mypet-test-sink']]) {
    check(`${label} /flows ${id}/${type}`, () => {
      assert.ok(byId.has(id), `${id} missing`);
      assert.equal(byId.get(id).type, type);
    });
  }
  for (const id of ['trial-in-accepted', 'trial-completed-fn', 'trial-fail-fn', 'trial-inject-accepted', 'trial-result-fn', 'trial-result-file']) {
    check(`${label} /flows trial driver ${id}`, () => assert.ok(byId.has(id), `${id} missing`));
  }
  evidence.api[label] = {
    status: res.status,
    flow_ids: res.json.map((n) => n.id),
    flow_types: res.json.map((n) => n.type),
    excerpt: res.text.slice(0, 1500),
  };
}
async function checkNodes(label) {
  const res = await apiGet('/nodes');
  check(`${label} /nodes status`, () => assert.equal(res.status, 200));
  const text = res.text;
  for (const type of ['mypet-history-writer', 'mypet-test-sink', 'mypet-sql-router', 'sqlite', 'sqlitedb']) {
    check(`${label} /nodes registers ${type}`, () => assert.ok(text.includes(type), `${type} missing`));
  }
  evidence.api[`${label}_nodes`] = { status: res.status, excerpt: text.slice(0, 2500) };
}
async function waitResult(requestId, action, ok) {
  return waitFor(() => readResults(evidence.temp.result_log).find((r) =>
    r && r.type === 'result' && r.requestId === requestId && r.action === action && r.ok === ok), 8000,
  `result ${requestId}/${action}/${ok}`);
}
async function drive(pathname) {
  const response = await fetch(`http://127.0.0.1:${port}${pathname}`, {
    signal: AbortSignal.timeout(5000),
  });
  const text = await response.text();
  check(`driver ${pathname} HTTP 200`, () => assert.equal(response.status, 200));
  return { status: response.status, text };
}
async function queryRows(sql, params = []) {
  return sqlite(evidence.temp.db_path, trialSqlite3.OPEN_READONLY, sql, params);
}
async function collectDb(label) {
  const commands = await queryRows('SELECT * FROM commands ORDER BY request_id');
  const cycles = await queryRows('SELECT * FROM cycles ORDER BY request_id');
  const trial1 = await queryRows(
    'SELECT c.status AS command_status, c.accepted_at_utc AS command_accepted_at_utc, '
    + 'cy.status AS cycle_status, cy.accepted_at_utc AS cycle_accepted_at_utc, '
    + 'cy.dispensed_g, cy.mass_status, cy.net_bowl_delta_g, cy.event_at_utc, '
    + 'cy.event_time_quality, cy.accepted_time_source '
    + 'FROM commands c LEFT JOIN cycles cy ON cy.request_id=c.request_id WHERE c.request_id=?',
    ['trial-1'],
  );
  const trialFail = await queryRows(
    'SELECT c.status AS command_status, c.accepted_at_utc AS command_accepted_at_utc, '
    + 'cy.status AS cycle_status, cy.accepted_at_utc AS cycle_accepted_at_utc, '
    + 'cy.dispensed_g, cy.mass_status, cy.net_bowl_delta_g, cy.event_at_utc '
    + 'FROM commands c LEFT JOIN cycles cy ON cy.request_id=c.request_id WHERE c.request_id=?',
    ['trial-fail'],
  );
  const counts = await queryRows(
    'SELECT (SELECT COUNT(*) FROM commands) AS commands, (SELECT COUNT(*) FROM cycles) AS cycles, '
    + "(SELECT COUNT(*) FROM commands WHERE request_id='trial-1') AS trial1_commands, "
    + "(SELECT COUNT(*) FROM cycles WHERE request_id='trial-1') AS trial1_cycles, "
    + "(SELECT COUNT(*) FROM commands WHERE request_id='trial-fail') AS fail_commands, "
    + "(SELECT COUNT(*) FROM cycles WHERE request_id='trial-fail') AS fail_cycles",
  );
  const dump = [
    `=== ${label} ${now()} ===`,
    'COMMANDS',
    JSON.stringify(commands, null, 2),
    'CYCLES',
    JSON.stringify(cycles, null, 2),
    'COUNTS',
    JSON.stringify(counts, null, 2),
  ].join('\n');
  fs.writeFileSync(SIDE.dump, dump + '\n');
  evidence.db[label] = { commands, cycles, trial1, trialFail, counts, dump_excerpt: dump.slice(0, 4000) };
  check(`${label} trial-1 exactly one command`, () => assert.equal(counts[0].trial1_commands, 1));
  check(`${label} trial-1 exactly one cycle`, () => assert.equal(counts[0].trial1_cycles, 1));
  check(`${label} trial-1 completed`, () => assert.equal(trial1[0].command_status, 'completed'));
  check(`${label} trial-1 cycle completed`, () => assert.equal(trial1[0].cycle_status, 'completed'));
  check(`${label} trial-1 grams 9`, () => assert.equal(trial1[0].dispensed_g, 9));
  check(`${label} trial-1 raw delta 9`, () => assert.equal(trial1[0].net_bowl_delta_g, 9));
  check(`${label} trial-1 accepted times present`, () => {
    assert.ok(Number.isSafeInteger(trial1[0].command_accepted_at_utc));
    assert.ok(Number.isSafeInteger(trial1[0].cycle_accepted_at_utc));
    assert.equal(trial1[0].command_accepted_at_utc, trial1[0].cycle_accepted_at_utc);
  });
  check(`${label} trial-1 event quality`, () => assert.equal(trial1[0].event_time_quality, 'receipt_exact'));
  check(`${label} trial-fail one command/cycle`, () => {
    assert.equal(counts[0].fail_commands, 1);
    assert.equal(counts[0].fail_cycles, 1);
  });
  check(`${label} trial-fail remains accepted`, () => assert.equal(trialFail[0].command_status, 'accepted'));
  check(`${label} trial-fail cycle accepted`, () => assert.equal(trialFail[0].cycle_status, 'accepted'));
  check(`${label} trial-fail no false grams`, () => {
    assert.equal(trialFail[0].dispensed_g, null);
    assert.equal(trialFail[0].net_bowl_delta_g, null);
    assert.equal(trialFail[0].event_at_utc, null);
  });
  check(`${label} no extra rows`, () => {
    assert.equal(counts[0].commands, 2);
    assert.equal(counts[0].cycles, 2);
  });
  return { commands, cycles, trial1, trialFail, counts };
}

async function main() {
  trialReq = createRequire(path.join(TRIAL, 'package.json'));
  tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'mypet-trial-'));
  const temp = {
    root: tempRoot,
    user_dir: path.join(tempRoot, 'user'),
    db_path: path.join(tempRoot, 'history.sqlite'),
    result_log: path.join(tempRoot, 'results.jsonl'),
    settings_path: path.join(tempRoot, 'settings.js'),
    cache: path.join(tempRoot, 'npm-cache'),
    install_log: path.join(tempRoot, 'install.log'),
  };
  evidence.temp = temp;
  check('temp root is under os.tmpdir', () => {
    assert.ok(temp.root.startsWith(path.join(os.tmpdir(), 'mypet-trial-')));
    assert.notEqual(path.resolve(temp.user_dir), path.resolve(os.homedir(), '.node-red'));
  });
  check('candidate red.js exists', () => assert.ok(fs.existsSync(RED_JS)));

  for (const [rel, expected] of Object.entries(PINS.candidate_hashes)) {
    const file = path.join(CANDIDATE, rel);
    check(`candidate pin ${rel}`, () => assert.equal(sha256(file), expected));
    evidence.pins[`candidate/${rel}`] = sha256(file);
  }
  for (const [rel, expected] of Object.entries(PINS.workspace_hashes)) {
    const file = path.join(WORKSPACE, rel);
    check(`workspace pin ${rel}`, () => assert.equal(sha256(file), expected));
    evidence.pins[`workspace/${rel}`] = sha256(file);
  }
  evidence.versions.node_red = NODE_RED_PKG.version;
  evidence.versions.red_js_sha256 = sha256(RED_JS);
  evidence.versions.node = process.version;
  evidence.versions.npm = String(spawnSync('npm', ['--version'], { encoding: 'utf8' }).stdout || '').trim();
  evidence.versions.platform = process.platform;
  evidence.versions.arch = process.arch;

  fs.mkdirSync(temp.user_dir, { recursive: true });
  fs.mkdirSync(path.join(temp.user_dir, 'nodes'), { recursive: true });
  fs.writeFileSync(path.join(temp.user_dir, 'package.json'), JSON.stringify({
    name: 'mypet-trial-runtime', private: true,
    dependencies: { 'node-red-node-sqlite': '2.0.1', sqlite3: '6.0.1' },
  }, null, 2) + '\n');
  const cacheSource = path.join(CANDIDATE, '.npm-cache');
  check('candidate npm cache exists', () => assert.ok(fs.existsSync(cacheSource)));
  fs.cpSync(cacheSource, temp.cache, { recursive: true });
  const install = spawnSync('npm', [
    'install', '--prefix', temp.user_dir, '--no-save', '--no-audit', '--no-fund',
    '--loglevel=info', '--cache', temp.cache,
    'node-red-node-sqlite@2.0.1', 'sqlite3@6.0.1',
  ], { cwd: TRIAL, encoding: 'utf8', timeout: 120000, maxBuffer: 16 * 1024 * 1024 });
  const installText = `${install.stdout || ''}${install.stderr || ''}`;
  fs.writeFileSync(SIDE.install, installText);
  fs.writeFileSync(temp.install_log, installText);
  if (install.error) throw install.error;
  check('trial npm install exit 0', () => assert.equal(install.status, 0));
  trialReq = createRequire(path.join(temp.user_dir, 'package.json'));
  trialSqlite3 = trialReq('sqlite3');
  const sqlite3Pkg = trialReq('sqlite3/package.json');
  const modulePkg = trialReq('node-red-node-sqlite/package.json');
  const modSource = path.join(temp.user_dir, 'node_modules', 'node-red-node-sqlite', 'sqlite.js');
  const native = path.join(temp.user_dir, 'node_modules', 'sqlite3', 'build', 'Release', 'node_sqlite3.node');
  check('trial module 2.0.1', () => assert.equal(modulePkg.version, '2.0.1'));
  check('trial sqlite3 6.0.1', () => assert.equal(sqlite3Pkg.version, '6.0.1'));
  check('trial module source identity', () => assert.equal(sha256(modSource), '5c2aba0e6c0595ee8bd22fc1546af3ea2726782ecf4abf36073068b202fd4b45'));
  check('trial native identity', () => assert.equal(sha256(native), 'ba14c3b1975cb0f70321b38c9fea614ef09b27e996aec58794d4e210d2ee91f2'));
  evidence.versions.node_red_node_sqlite = modulePkg.version;
  evidence.versions.sqlite3 = sqlite3Pkg.version;
  evidence.versions.sqlite_embedded = String(await new Promise((resolve, reject) => {
    const db = new trialSqlite3.Database(':memory:');
    db.get('SELECT sqlite_version() AS v', (error, row) => db.close(() => (error ? reject(error) : resolve(row.v))));
  }));
  evidence.versions.module_source_sha256 = sha256(modSource);
  evidence.versions.native_binding_sha256 = sha256(native);
  evidence.versions.trial_module_source = modSource;
  evidence.versions.trial_native_binding = native;

  const schema = fs.readFileSync(path.join(CANDIDATE, 'flow', 'schema.sql'), 'utf8');
  await execSqlite(temp.db_path, schema);
  check('temp DB schema initialized', () => assert.ok(fs.existsSync(temp.db_path)));

  const flow = buildTrialFlow({ candidateRoot: CANDIDATE, dbPath: temp.db_path, resultPath: temp.result_log });
  fs.writeFileSync(path.join(temp.user_dir, 'flows.json'), JSON.stringify(flow, null, 2) + '\n');
  let settings = fs.readFileSync(path.join(TRIAL, 'settings.template.js'), 'utf8');
  check('settings template has port placeholder', () => assert.ok(settings.includes('__PORT__')));
  port = await freePort();
  settings = settings.replace('__PORT__', String(port));
  fs.writeFileSync(temp.settings_path, settings);
  for (const name of ['mypet-history-writer.js', 'mypet-test-sink.js', 'mypet-sql-router.js',
    'mypet-history-writer.html', 'mypet-test-sink.html', 'mypet-sql-router.html']) {
    fs.copyFileSync(path.join(TRIAL, 'nodes', name), path.join(temp.user_dir, 'nodes', name));
  }
  evidence.temp.port = port;
  evidence.server.first = { port, url: null, pid: null };
  current = startServer('first');
  evidence.server.first.pid = current.pid;
  await waitStarted(current);
  evidence.server.first.url = current.url;
  evidence.server.first.listeners = current.listeners;
  evidence.server.first.startup_log_excerpt = current.startup_log_excerpt;
  evidence.server.first.kind = 'real Node-RED 5.0.8 child process via candidate red.js; not node-red-node-test-helper';
  check('startup URL uses selected port', () => assert.equal(current.url, `http://127.0.0.1:${port}/`));
  await checkFlows('first');
  await checkNodes('first');
  const startupLog = fs.readFileSync(SIDE.log, 'utf8');
  check('startup log has no load/deploy error', () => {
    assert.equal(/Failed to load|Cannot find module|Error loading|Unhandled error/i.test(startupLog), false);
  });
  check('trial settings disable projects', () => assert.match(settings, /projects:\s*\{\s*enabled:\s*false\s*\}/));
  check('trial settings disable telemetry', () => assert.match(settings, /telemetry:\s*false/));
  await checkAsync('admin /settings receives loopback request', async () => {
    const r = await apiGet('/settings');
    assert.equal(r.status, 200);
    evidence.api.first_settings = { status: r.status, excerpt: r.text.slice(0, 1500) };
  });

  await drive('/trial/accepted');
  const acceptedResult = await waitResult('trial-1', 'accepted', true);
  check('trial-1 accepted result', () => assert.equal(acceptedResult.ok, true));
  await drive('/trial/completed');
  const completedResult = await waitResult('trial-1', 'completed', true);
  check('trial-1 completed result', () => assert.equal(completedResult.ok, true));

  await drive('/trial/fail');
  const failAcceptedResult = await waitResult('trial-fail', 'accepted', true);
  const failResult = await waitResult('trial-fail', 'completed', false);
  check('trial-fail accepted result', () => assert.equal(failAcceptedResult.ok, true));
  check('trial-fail actual SQLite error', () => assert.match(String(failResult.code || ''), /SQLITE_ERROR/));
  check('trial-fail trace includes fail and rollback', () => {
    assert.ok(failResult.trace.some((t) => t.step === 'fail'));
    assert.ok(failResult.trace.some((t) => t.step === 'rollback'));
    assert.equal(failResult.trace.some((t) => t.step === 'commit'), false);
  });
  check('trial-fail settles once', () => assert.equal(
    readResults(evidence.temp.result_log).filter((r) => r && r.type === 'result' && r.requestId === 'trial-fail' && r.action === 'completed').length, 1));
  check('trial-1 accepted settles once', () => assert.equal(
    readResults(evidence.temp.result_log).filter((r) => r && r.type === 'result' && r.requestId === 'trial-1' && r.action === 'accepted').length, 1));
  check('trial-1 completed settles once', () => assert.equal(
    readResults(evidence.temp.result_log).filter((r) => r && r.type === 'result' && r.requestId === 'trial-1' && r.action === 'completed').length, 1));
  check('trial result collector file is nonempty', () => assert.ok(fs.statSync(evidence.temp.result_log).size > 0));
  evidence.results = {
    accepted: acceptedResult,
    completed: completedResult,
    fail_accepted: failAcceptedResult,
    fail: failResult,
    count: readResults(evidence.temp.result_log).length,
    result_file: evidence.temp.result_log,
  };

  await stopServer(current, 'first');
  const firstDb = await collectDb('first');
  evidence.server.first.exit_code = current.exit_code;
  evidence.server.first.signal = current.signal;
  evidence.server.first.stopped_at_utc = current.exited_at_utc;

  restartState = startServer('restart');
  evidence.server.restart = { port, pid: restartState.pid, url: null };
  current = restartState;
  await waitStarted(current);
  evidence.server.restart.url = current.url;
  evidence.server.restart.listeners = current.listeners;
  evidence.server.restart.startup_log_excerpt = current.startup_log_excerpt;
  await checkFlows('restart');
  await checkNodes('restart');
  await stopServer(current, 'restart');
  evidence.server.restart.exit_code = current.exit_code;
  evidence.server.restart.signal = current.signal;
  evidence.server.restart.stopped_at_utc = current.exited_at_utc;
  const secondDb = await collectDb('restart');
  check('restart trial-1 rows retained', () => {
    assert.deepEqual(secondDb.trial1, firstDb.trial1);
    assert.equal(secondDb.trial1[0].dispensed_g, 9);
  });
  check('restart trial-fail remains accepted', () => {
    assert.deepEqual(secondDb.trialFail, firstDb.trialFail);
    assert.equal(secondDb.trialFail[0].command_status, 'accepted');
    assert.equal(secondDb.trialFail[0].dispensed_g, null);
  });
  evidence.status = failedAssertions === 0 ? 'PASS' : 'FAIL';
}

try {
  await main();
} catch (error) {
  evidence.status = 'FAIL';
  evidence.error = { message: error.message, stack: (error.stack || '').split('\n').slice(0, 8) };
  failedAssertions = Math.max(failedAssertions, 1);
} finally {
  try {
    if (current && !childExited(current)) {
      current.child.kill('SIGTERM');
      await waitFor(() => childExited(current), 10000, 'cleanup exit').catch(() => current.child.kill('SIGKILL'));
    }
  } catch { /* cleanup is recorded below */ }
  const beforeRoot = tempRoot;
  if (beforeRoot && fs.existsSync(path.join(beforeRoot, 'results.jsonl'))) {
    try { fs.copyFileSync(path.join(beforeRoot, 'results.jsonl'), SIDE.results); } catch { /* recorded */ }
  }
  if (tempRoot) {
    try { if (fs.existsSync(path.join(tempRoot, 'user', 'flows.json'))) fs.copyFileSync(path.join(tempRoot, 'user', 'flows.json'), SIDE.flows); } catch { /* recorded below */ }
    try { if (fs.existsSync(path.join(tempRoot, 'settings.js'))) fs.copyFileSync(path.join(tempRoot, 'settings.js'), SIDE.settings); } catch { /* recorded below */ }
    const own = tempRoot.startsWith(path.join(os.tmpdir(), 'mypet-trial-'));
    try {
      if (own) fs.rmSync(tempRoot, { recursive: true, force: true });
      evidence.cleanup.temp_root_removed = own && !fs.existsSync(tempRoot);
    } catch (error) {
      evidence.cleanup.temp_root_removed = false;
      evidence.cleanup.temp_remove_error = error.message;
    }
  }
  evidence.cleanup.user_dir_removed = evidence.temp.user_dir ? !fs.existsSync(evidence.temp.user_dir) : null;
  evidence.cleanup.db_file_removed = evidence.temp.db_path ? !fs.existsSync(evidence.temp.db_path) : null;
  evidence.cleanup.listeners_after = port ? listeningLines(port) : [];
  evidence.cleanup.port_closed = port ? evidence.cleanup.listeners_after.length === 0 : null;
  evidence.cleanup.real_userdir_referenced = false;
  evidence.cleanup.port = port;
  evidence.checks_run = checksRun;
  evidence.failed_assertions = failedAssertions;
  if (failedAssertions > 0) evidence.status = 'FAIL';
  evidence.finished_at_utc = now();
  fs.writeFileSync(OUT_PATH, JSON.stringify(evidence, null, 2) + '\n');
  if (evidence.status !== 'PASS') process.exitCode = 1;
}
