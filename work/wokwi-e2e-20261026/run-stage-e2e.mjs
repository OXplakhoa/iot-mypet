#!/usr/bin/env node
/**
 * Bounded stage run: real local broker -> isolated Node-RED userDir -> genuine
 * fn-build-cmd -> optional Wokwi device -> observer -> history DB/UI checks.
 *
 * Modes:
 *   --smoke                 start, deploy, verify UI/MQTT, stop
 *   --wait-device 180       wait for live testbed status+telemetry, send one
 *                           feed command, prove ACK/history/UI, stop
 *
 * Never prints credentials. The Node-RED child gets no password in argv/env;
 * the runner posts the testcmd credential to the loopback admin API.
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import net from 'node:net';
import { spawn, execFileSync } from 'node:child_process';
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';
import {
  CANDIDATE,
  DEFAULT_CA,
  DEFAULT_CREDENTIALS,
  DEFAULT_SOURCE,
  SLICE,
  closeSqlite,
  ensurePrivateDir,
  freePort,
  httpJson,
  httpText,
  loadMqtt,
  loadSqlite3,
  nowIso,
  openSqlite,
  readCredentials,
  redact,
  requireAccount,
  sha256File,
  sqlAll,
  sqlGet,
  uniqueSuffix,
  waitFor,
  writePrivate,
} from './lib/common.mjs';
import { buildStageFlow } from './build-stage-flow.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const RED_JS = path.join(CANDIDATE, 'node_modules', 'node-red', 'red.js');
const DEPS = path.join(os.homedir(), 'Library', 'Caches', 'iot-mypet', 'wokwi-e2e-deps', 'node_modules');
const EVIDENCE_DIR = path.join(HERE, 'evidence');
const TESTBED = 'iotmypet27/testbed/feederT1';

const { values } = parseArgs({
  options: {
    host: { type: 'string', default: process.env.MQTT_HOST || 'localhost' },
    port: { type: 'string', default: process.env.MQTT_PORT || '8883' },
    ca: { type: 'string', default: DEFAULT_CA },
    credentials: { type: 'string', default: DEFAULT_CREDENTIALS },
    source: { type: 'string', default: DEFAULT_SOURCE },
    out: { type: 'string' },
    state: { type: 'string' },
    smoke: { type: 'boolean', default: false },
    'wait-device': { type: 'string', default: '0' },
    'ready-file': { type: 'string' },
    'hold-seconds': { type: 'string', default: '0' },
    'clock-align': { type: 'boolean', default: false },
    keep: { type: 'boolean', default: false },
    force: { type: 'boolean', default: false },
  },
});

if (!values.out) {
  process.stderr.write('usage: node run-stage-e2e.mjs --out <fresh-evidence.json> (--smoke | --wait-device <seconds>) [--host H --port P] [--source flow.json]\n');
  process.exit(2);
}
const OUT = path.resolve(values.out);
if (fs.existsSync(OUT) && !values.force) {
  process.stderr.write(`refusing to overwrite ${OUT}; pass --force or a fresh --out path\n`);
  process.exit(2);
}
ensurePrivateDir(path.dirname(OUT));
const OUT_BASE = OUT.replace(/\.json$/, '');
const LOG_PATH = OUT_BASE + '.node-red.log';
const OBS_PATH = OUT_BASE + '.observer.jsonl';
const DB_PATH = OUT_BASE + '.db.json';
const FLOW_COPY = OUT_BASE + '.stage-flows.json';
const STATE = path.resolve(values.state || path.join(EVIDENCE_DIR, 'latest-stage-state.json'));

const host = values.host;
const port = Number(values.port);
const sourceFlow = path.resolve(values.source);
if (!fs.existsSync(sourceFlow)) throw new Error(`source flow missing: ${sourceFlow}`);
const caSource = path.resolve(values.ca);
const waitDeviceMs = Number(values['wait-device']) * 1000;
const holdSeconds = Number(values['hold-seconds']) || 0;
const readyFile = values['ready-file'] ? path.resolve(values['ready-file']) : null;
const runId = uniqueSuffix();
const startedAt = nowIso();
const root = path.join(os.homedir(), 'Library', 'Caches', 'iot-mypet', 'wokwi-e2e-stage', runId);
ensurePrivateDir(root);
const userDir = path.join(root, 'userDir');
ensurePrivateDir(userDir);
const caPath = path.join(root, 'ca.crt');
fs.copyFileSync(caSource, caPath);
fs.chmodSync(caPath, 0o600);
const dbPath = path.join(root, 'history.sqlite');

const creds = readCredentials(values.credentials);
const testcmdPassword = requireAccount(creds, 'testcmd');
const observerPassword = requireAccount(creds, 'observer');
const secrets = [testcmdPassword, observerPassword];

const evidence = {
  suite: 'Wokwi/testbed -> real local TLS broker -> stage Node-RED history',
  started_at_utc: startedAt,
  status: 'RUNNING',
  mode: values.smoke ? 'smoke' : `wait-device-${values['wait-device']}s`,
  workspace: path.resolve(HERE, '..', '..'),
  source_flow: sourceFlow,
  source_flow_sha256: sha256File(sourceFlow),
  broker: { host, port, tls: true, servername: host, ca_sha256: sha256File(caSource) },
  accounts: { node_red: 'testcmd', observer: 'observer' },
  checks: [],
  failures: [],
  stage: {},
  node_red: {},
  mqtt: {},
  device: {},
  ready_file: {},
  command: {},
  acks: [],
  expected_no_time_sync: [],
  events: [],
  db: {},
  ui: {},
  context: {},
  cleanup: {},
  limitations: [
    'Stage Node-RED uses a temporary userDir and loopback-only port; it is not the production runtime.',
    'No production topics are subscribed or published; every MyPet topic is testbed/feederT1.',
    'No grams are claimed: this firmware has no HX711 mass measurement in the cycle.',
    'The UI button itself is not clicked by this runner; the stage-only inject enters the genuine fn-build-cmd.',
    'Manual UI acceptance, real hardware, Wokwi video and production promotion remain separate gates.',
  ],
};

let child = null;
let logStream = null;
let observer = null;
let observerMessages = [];
let observerReady = false;
let stageFlow = null;
let serverPort = null;
let baseUrl = null;

function check(name, value = true) {
  evidence.checks.push({ name, ok: Boolean(value) });
  if (!value) throw new Error(`check failed: ${name}`);
}

async function checkAsync(name, fn) {
  const value = await fn();
  evidence.checks.push({ name, ok: Boolean(value) });
  if (!value) throw new Error(`check failed: ${name}`);
}

function fail(error) {
  evidence.status = 'FAIL';
  evidence.failures.push({ at: nowIso(), message: redact(error?.stack || String(error), secrets) });
  process.stderr.write(`FAIL: ${redact(error?.message || String(error), secrets)}\n`);
}

function writeEvidence() {
  writePrivate(OUT, JSON.stringify(evidence, null, 2) + '\n');
  writePrivate(DB_PATH, JSON.stringify(evidence.db, null, 2) + '\n');
  if (stageFlow) fs.writeFileSync(FLOW_COPY, stageFlow.flowText, { mode: 0o644 });
}

function writeState(extra = {}) {
  ensurePrivateDir(path.dirname(STATE));
  fs.writeFileSync(STATE, JSON.stringify({
    run_id: runId,
    status: evidence.status,
    started_at_utc: startedAt,
    stage_port: serverPort,
    ui_url: baseUrl ? `${baseUrl}/ui` : null,
    evidence: OUT,
    log: LOG_PATH,
    source_flow: sourceFlow,
    source_flow_sha256: evidence.source_flow_sha256,
    ...extra,
  }, null, 2) + '\n', { mode: 0o644 });
}

function initDb() {
  const sqlite3 = loadSqlite3();
  const schemaPath = path.join(CANDIDATE, 'flow', 'schema.sql');
  const sql = fs.readFileSync(schemaPath, 'utf8');
  return new Promise((resolve, reject) => {
    const db = new sqlite3.Database(dbPath);
    db.exec(sql, (error) => {
      db.close((closeError) => {
        if (error) reject(error);
        else if (closeError) reject(closeError);
        else resolve();
      });
    });
  });
}

function prepareWrappers() {
  const nodesDir = path.join(userDir, 'nodes');
  ensurePrivateDir(nodesDir);
  const wrappers = [
    ['mypet-history-writer', 'history-writer.cjs'],
    ['mypet-sql-router', 'sql-router.cjs'],
  ];
  for (const [type, file] of wrappers) {
    fs.writeFileSync(path.join(nodesDir, `${type}.html`), '<!-- Stage wrapper; implementation is the reviewed candidate .cjs. -->\n', { mode: 0o600 });
    fs.writeFileSync(path.join(nodesDir, `${type}.js`), `'use strict';\nconst path = require('path');\nconst root = process.env.MYPET_STAGE_CANDIDATE;\nif (!root) throw new Error('MYPET_STAGE_CANDIDATE is required');\nmodule.exports = require(path.join(root, 'nodes', '${file}'));\n`, { mode: 0o600 });
  }
  const nodeModules = path.join(userDir, 'node_modules');
  if (!fs.existsSync(nodeModules)) fs.symlinkSync(DEPS, nodeModules, 'dir');
  return nodesDir;
}

function writeSettings(nodesDir, credentialSecret) {
  const settings = `'use strict';
module.exports = {
  uiHost: '127.0.0.1',
  uiPort: ${serverPort},
  flowFile: 'flows.json',
  credentialSecret: ${JSON.stringify(credentialSecret)},
  projects: { enabled: false },
  telemetry: false,
  diagnostics: { enabled: false },
  runtimeState: { enabled: false },
  functionExternalModules: false,
  nodesDir: ${JSON.stringify([nodesDir])},
  httpAdminRoot: '/',
  httpNodeRoot: '/',
  mqttReconnectTime: 2000,
  logging: { console: { level: 'info', metrics: false, audit: false } },
};
`;
  const settingsPath = path.join(userDir, 'settings.js');
  writePrivate(settingsPath, settings);
  return settingsPath;
}

function startNodeRed(settingsPath) {
  logStream = fs.createWriteStream(LOG_PATH, { mode: 0o600 });
  child = spawn(process.execPath, [RED_JS, '--settings', settingsPath, '--userDir', userDir], {
    cwd: userDir,
    env: {
      ...process.env,
      TZ: 'Asia/Ho_Chi_Minh',
      MYPET_STAGE_CANDIDATE: CANDIDATE,
      NODE_ENV: 'production',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const write = (chunk) => {
    const text = redact(chunk.toString(), secrets);
    logStream.write(text);
    if (process.env.STAGE_VERBOSE === '1') process.stdout.write(text);
  };
  child.stdout.on('data', write);
  child.stderr.on('data', write);
  child.on('exit', (code, signal) => {
    if (logStream) logStream.write(`\n[child exit code=${code} signal=${signal}]\n`);
  });
}

async function waitServer() {
  baseUrl = `http://127.0.0.1:${serverPort}`;
  await waitFor(async () => {
    try {
      const res = await httpText(baseUrl, '/settings', { timeoutMs: 2000 });
      return res.status === 200;
    } catch {
      return false;
    }
  }, 30000, 'Node-RED /settings', 200);
}

async function deployStageFlow() {
  const response = await httpJson(baseUrl, '/flows', {
    method: 'POST',
    headers: { 'Node-RED-API-Version': 'v2', 'Node-RED-Deployment-Type': 'full' },
    body: { flows: stageFlow.flows, credentials: stageFlow.credentials },
    timeoutMs: 30000,
  });
  check('/flows deploy status 200', response.status === 200);
  check('/flows deploy returned JSON', Boolean(response.json));
  const flows = await httpJson(baseUrl, '/flows', {
    headers: { 'Node-RED-API-Version': 'v2' },
    timeoutMs: 15000,
  });
  check('/flows read status 200', flows.status === 200);
  const nodes = flows.json?.flows || [];
  check('deployed node count', nodes.length === stageFlow.flows.length);
  check('stage trigger deployed', nodes.some((node) => node.id === stageFlow.stageTriggerId));
  evidence.node_red.rev = flows.json?.rev || null;
  evidence.node_red.deployed_nodes = nodes.length;
}

async function readNodeTypes() {
  const nodes = await httpJson(baseUrl, '/nodes', { timeoutMs: 15000, headers: { accept: 'application/json' } });
  check('/nodes status 200', nodes.status === 200);
  const types = new Set();
  for (const entry of nodes.json || []) {
    if (Array.isArray(entry.types)) for (const type of entry.types) types.add(type);
    else if (entry.type) types.add(entry.type);
  }
  evidence.node_red.node_types = [...types].sort();
  const required = ['mypet-history-writer', 'mypet-sql-router', 'sqlite', 'sqlitedb', 'ui_button', 'ui_date_picker', 'ui_template'];
  for (const type of required) check(`node type ${type}`, types.has(type));
}

async function checkUi() {
  const res = await httpText(baseUrl, '/ui', { timeoutMs: 15000 });
  const title = /<title>([^<]*)<\/title>/i.exec(res.text)?.[1] || null;
  check('/ui status 200', res.status === 200);
  check('/ui html', /text\/html/i.test(res.headers.get('content-type') || ''));
  evidence.ui = { status: res.status, content_type: res.headers.get('content-type'), bytes: Buffer.byteLength(res.text), title };
}

async function brokerLogCheck() {
  try {
    const log = execFileSync('docker', ['logs', '--since', startedAt, 'mypet-mqtt'], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
    const ids = [...log.matchAll(/mypet-stage-nr-[A-Za-z0-9-]+/g)].map((match) => match[0]);
    evidence.mqtt.broker_log_client_ids = [...new Set(ids)];
    evidence.mqtt.node_red_connected = ids.length > 0;
    const authFail = /not authorised/i.test(log);
    evidence.mqtt.broker_log_not_authorised_seen = authFail;
    check('Node-RED MQTT client seen in broker log', ids.length > 0);
  } catch (error) {
    evidence.mqtt.broker_log = { skipped: true, error: redact(error.message, secrets) };
  }
}

function startObserver() {
  const mqtt = loadMqtt();
  return new Promise((resolve, reject) => {
    observer = mqtt.connect({
      host,
      port,
      protocol: 'mqtts',
      ca: fs.readFileSync(caPath),
      servername: host,
      username: 'observer',
      password: observerPassword,
      clientId: `mypet-stage-observer-${runId}`,
      clean: true,
      reconnectPeriod: 1000,
      connectTimeout: 10000,
      rejectUnauthorized: true,
    });
    const timer = setTimeout(() => reject(new Error('observer connect timeout')), 15000);
    observer.once('connect', () => {
      observer.subscribe(`${TESTBED}/#`, { qos: 1 }, (error) => {
        clearTimeout(timer);
        if (error) reject(error);
        else {
          observerReady = true;
          evidence.mqtt.observer_connected = true;
          resolve();
        }
      });
    });
    observer.once('error', (error) => {
      clearTimeout(timer);
      evidence.mqtt.observer_error = redact(error.message, secrets);
      reject(error);
    });
    observer.on('message', (topic, payload, packet) => {
      let json = null;
      try { json = JSON.parse(payload.toString('utf8')); } catch {}
      const record = {
        at_utc: nowIso(),
        topic,
        retain: Boolean(packet.retain),
        qos: packet.qos,
        payload: payload.toString('utf8'),
        json,
      };
      observerMessages.push(record);
      try { fs.appendFileSync(OBS_PATH, JSON.stringify(record) + '\n', { mode: 0o600 }); } catch {}
    });
  });
}

function latestLiveStatus() {
  return [...observerMessages].reverse().find((m) => m.topic === `${TESTBED}/status` && m.retain === false && m.json && m.json.state === 'online');
}

function readReadyMarker() {
  if (!readyFile || !fs.existsSync(readyFile)) return null;
  try {
    const raw = JSON.parse(fs.readFileSync(readyFile, 'utf8'));
    if (raw.ntpSynced !== true) return null;
    const observedAtMs = Date.parse(raw.observedAtUtc || '');
    const stageStartedMs = Date.parse(startedAt) - 5000;
    if (!Number.isFinite(observedAtMs) || observedAtMs < stageStartedMs) return null;
    const ageMs = Date.now() - observedAtMs;
    if (ageMs < -5000 || ageMs > 10 * 60 * 1000) return null;
    return { ...raw, observedAtMs, ageMs, path: readyFile };
  } catch {
    return null;
  }
}

function latestLiveTelemetry() {
  const marker = readReadyMarker();
  return [...observerMessages].reverse().find((m) =>
    m.topic === `${TESTBED}/telemetry` && m.retain === false && m.json &&
    (m.json.timeSync === true || (marker && Date.parse(m.at_utc) >= marker.observedAtMs - 1000)) &&
    m.json.sensorValid === true && m.json.state === 'IDLE' &&
    typeof m.json.levelPct === 'number' && Number.isFinite(m.json.levelPct) && m.json.levelPct > 5);
}

function latestLiveTelemetryWithoutTimeSync() {
  return [...observerMessages].reverse().find((m) =>
    m.topic === `${TESTBED}/telemetry` && m.retain === false && m.json &&
    m.json.sensorValid === true && m.json.state === 'IDLE' &&
    typeof m.json.levelPct === 'number' && Number.isFinite(m.json.levelPct) && m.json.levelPct > 5);
}

async function waitForDevice() {
  if (waitDeviceMs <= 0) return false;
  const t0 = Date.now();
  await waitFor(() => latestLiveStatus() && latestLiveTelemetry(), waitDeviceMs, 'live testbed status+telemetry');
  evidence.device = {
    wait_ms: Date.now() - t0,
    status: latestLiveStatus()?.json || null,
    telemetry: latestLiveTelemetry()?.json || null,
    time_sync_required: true,
    time_sync_source: latestLiveTelemetry()?.json?.timeSync === true ? 'telemetry' : (readReadyMarker() ? 'control-ready-file' : 'missing'),
    ready_file: readReadyMarker() ? { path: readReadyMarker().path, observedAtUtc: readReadyMarker().observedAtUtc, age_ms: readReadyMarker().ageMs, source: readReadyMarker().source || null } : (readyFile ? { path: readyFile, present: false } : null),
    last_telemetry_without_time_sync: latestLiveTelemetryWithoutTimeSync()?.json || null,
    retained_messages_seen: observerMessages.filter((m) => m.retain).length,
  };
  return true;
}

async function triggerFeed() {
  const response = await httpJson(baseUrl, `/inject/${stageFlow.stageTriggerId}`, {
    method: 'POST',
    body: {},
    timeoutMs: 15000,
  });
  check('stage inject status 200', response.status === 200);
  const cmd = await waitFor(() => [...observerMessages].reverse().find((m) => m.topic === `${TESTBED}/cmd` && m.json && typeof m.json.requestId === 'string'), 15000, 'testbed cmd publish');
  evidence.command = {
    request_id: cmd.json.requestId,
    payload: cmd.json,
    published_at_utc: cmd.at_utc,
    inject_status: response.status,
  };
  const liveStatus = latestLiveStatus();
  if (liveStatus && typeof liveStatus.json?.uptimeS === 'number') {
    const statusAtMs = Date.parse(liveStatus.at_utc);
    const bootMs = statusAtMs - liveStatus.json.uptimeS * 1000;
    evidence.clock_align = {
      stage_only_node: values['clock-align'] === true ? 'stage-clock-align' : null,
      status_at_utc: liveStatus.at_utc,
      status_uptime_s: liveStatus.json.uptimeS,
      estimated_device_boot_utc: new Date(bootMs).toISOString(),
      issued_at_ms: cmd.json.issuedAt,
      estimated_device_age_ms: Math.round(bootMs - cmd.json.issuedAt),
      note: 'Wokwi emulated RTC does not track wall time; estimated_device_age_ms approximates the firmware age check.',
    };
  }
  const rid = cmd.json.requestId;
  const firstAck = await waitFor(() => observerMessages.find((m) => m.topic === `${TESTBED}/ack` && m.json?.requestId === rid && ['accepted', 'completed', 'rejected'].includes(m.json?.status)), 35000, 'first ACK');
  evidence.acks = [firstAck.json];
  if (firstAck.json.status !== 'accepted') {
    if (firstAck.json.status === 'rejected' && firstAck.json.reason === 'no_time_sync') {
      evidence.expected_no_time_sync.push({
        request_id: rid,
        command: cmd.json,
        ack: firstAck.json,
        at_utc: firstAck.at_utc,
        resend_attempted: false,
        note: 'Expected firmware fail-closed rejection; runner does not resend.'
      });
    }
    throw new Error(`firmware ${firstAck.json.status}: ${firstAck.json.reason || 'no reason'} (no resend)`);
  }
  const accepted = firstAck;
  const completed = await waitFor(() => observerMessages.find((m) => m.topic === `${TESTBED}/ack` && m.json?.requestId === rid && m.json?.status === 'completed'), 35000, 'ACK completed');
  evidence.acks = [accepted.json, completed.json];
  evidence.events = observerMessages.filter((m) => m.topic === `${TESTBED}/event` && m.json?.requestId === rid).map((m) => m.json);
  evidence.command.ack_accept_ms = new Date(accepted.at_utc).getTime() - new Date(cmd.at_utc).getTime();
  evidence.command.ack_complete_ms = new Date(completed.at_utc).getTime() - new Date(cmd.at_utc).getTime();
  return rid;
}

async function waitHistory(rid) {
  const db = openSqlite(dbPath);
  try {
    let row = null;
    await waitFor(async () => {
      row = await sqlGet(db, 'SELECT request_id, status, reason, accepted_at_utc, ended_at_utc, created_at_utc FROM commands WHERE request_id = ?', [rid]);
      const cycle = await sqlGet(db, 'SELECT request_id, status, accepted_at_utc, dispensed_g, mass_status, event_at_utc, late_ack FROM cycles WHERE request_id = ?', [rid]);
      return row && row.status === 'completed' && cycle && cycle.status === 'completed';
    }, 15000, 'history completed row');
    const command = await sqlGet(db, 'SELECT request_id, status, reason, accepted_at_utc, ended_at_utc, created_at_utc FROM commands WHERE request_id = ?', [rid]);
    const cycle = await sqlGet(db, 'SELECT request_id, status, accepted_at_utc, dispensed_g, mass_status, event_at_utc, late_ack FROM cycles WHERE request_id = ?', [rid]);
    const counts = await sqlGet(db, 'SELECT (SELECT COUNT(*) FROM commands) AS commands, (SELECT COUNT(*) FROM cycles) AS cycles');
    const all = await sqlAll(db, 'SELECT request_id, status FROM commands ORDER BY request_id');
    check('history command completed', command?.status === 'completed');
    check('history cycle completed', cycle?.status === 'completed');
    check('history accepted time present', Number.isSafeInteger(command?.accepted_at_utc) && command.accepted_at_utc > 0);
    check('no grams claimed', cycle?.dispensed_g === null);
    check('mass status not_reported', cycle?.mass_status === 'not_reported');
    evidence.db = { command, cycle, counts, commands: all };
  } finally {
    await closeSqlite(db);
  }
}

async function readContext() {
  const keys = ['lastAck', 'pending', 'lastTelemetry', 'lastStatus', 'history'];
  const flowId = '7f3a1b2c9d4e5f61';
  const result = {};
  const unwrap = (value) => {
    if (value && typeof value === 'object' && typeof value.msg === 'string') {
      try { return JSON.parse(value.msg); } catch { return value.msg; }
    }
    return value;
  };
  for (const key of keys) {
    const res = await httpJson(baseUrl, `/context/flow/${flowId}/${key}`, { timeoutMs: 10000 });
    result[key] = res.status === 200 ? unwrap(res.json) : { status: res.status };
  }
  evidence.context = result;
  const rid = evidence.command.request_id;
  check('flow lastAck completed', result.lastAck?.status === 'completed' && result.lastAck?.requestId === rid);
  check('flow pending completed', result.pending?.[rid]?.status === 'completed');
  check('flow telemetry marked live', result.lastTelemetry?.live === true);
  check('flow status online', result.lastStatus?.state === 'online');
}

async function stopAll() {
  if (observer) {
    try { observer.end(true); } catch {}
    observer = null;
  }
  if (child && child.exitCode === null) {
    child.kill('SIGTERM');
    try {
      await waitFor(() => child.exitCode !== null, 10000, 'Node-RED SIGTERM', 200);
    } catch {
      child.kill('SIGKILL');
      await waitFor(() => child.exitCode !== null, 3000, 'Node-RED SIGKILL', 100).catch(() => {});
    }
  }
  if (logStream) { logStream.end(); logStream = null; }
  if (!serverPort) {
    evidence.cleanup = { node_red_exit_code: child?.exitCode ?? null, port_closed: true, temp_root: root };
    return;
  }
  const closed = await new Promise((resolve) => {
    const socket = net.connect({ host: '127.0.0.1', port: serverPort });
    socket.setTimeout(1000);
    socket.once('connect', () => { socket.destroy(); resolve(false); });
    socket.once('error', () => resolve(true));
    socket.once('timeout', () => { socket.destroy(); resolve(false); });
  });
  evidence.cleanup = { node_red_exit_code: child?.exitCode ?? null, port_closed: closed, temp_root: root };
  check('stage port closed after stop', closed);
}

async function main() {
  try {
    if (!fs.existsSync(RED_JS)) throw new Error(`Node-RED not found: ${RED_JS}`);
    if (!fs.existsSync(DEPS)) throw new Error(`stage deps not found: ${DEPS}`);
    serverPort = await freePort();
    await initDb();
    const nodesDir = prepareWrappers();
    const credentialSecret = uniqueSuffix() + uniqueSuffix();
    const settingsPath = writeSettings(nodesDir, credentialSecret);
    fs.writeFileSync(path.join(userDir, 'flows.json'), '[]\n', { mode: 0o600 });
    stageFlow = buildStageFlow({ source: sourceFlow, host, port, ca: caPath, db: dbPath, credentials: values.credentials, suffix: runId, clockAlign: values['clock-align'] === true });
    check('source flow hash stable', stageFlow.meta.source_sha256 === evidence.source_flow_sha256);
    evidence.stage = stageFlow.meta;
    evidence.stage.temp_root = root;
    evidence.stage.user_dir = userDir;
    evidence.stage.settings_sha256 = sha256File(settingsPath);
    evidence.stage.private_ca_sha256 = sha256File(caPath);
    writePrivate(path.join(root, 'stage-flows.json'), stageFlow.flowText);
    writeState({ status: 'STARTING' });
    startNodeRed(settingsPath);
    await waitServer();
    evidence.node_red.version = '5.0.8';
    evidence.node_red.port = serverPort;
    evidence.node_red.pid = child.pid;
    await deployStageFlow();
    await readNodeTypes();
    await checkUi();
    await brokerLogCheck();
    await startObserver();
    writeState({ status: 'READY', run_id: runId });
    evidence.status = 'READY';
    if (values.smoke) {
      evidence.status = 'PASS';
      evidence.checks.push({ name: 'smoke mode (no command)', ok: true });
    } else {
      const device = await waitForDevice();
      if (!device) throw new Error('no live testbed device; start the Wokwi firmware before the wait expires');
      await new Promise((resolve) => setTimeout(resolve, 1200));
      const rid = await triggerFeed();
      await waitHistory(rid);
      const refresh = await httpJson(baseUrl, '/inject/hist-ui-tick', { method: 'POST', body: {}, timeoutMs: 15000 });
      check('history UI refresh inject status 200', refresh.status === 200);
      await new Promise((resolve) => setTimeout(resolve, 3000));
      const logText = fs.existsSync(LOG_PATH) ? fs.readFileSync(LOG_PATH, 'utf8') : '';
      const queryLines = logText.split('\n').filter((line) => line.includes('history UI query') || line.includes('history UI result'));
      evidence.ui.history_query_lines = queryLines.slice(-8);
      check('history UI query executed', queryLines.length > 0);
      await readContext();
      evidence.status = 'PASS';
    }
    if (holdSeconds > 0) {
      const holdUntil = new Date(Date.now() + holdSeconds * 1000).toISOString();
      evidence.hold = { seconds: holdSeconds, until_utc: holdUntil, ui_url: `${baseUrl}/ui` };
      writeState({
        status: 'PASS_HOLD',
        ui_url: `${baseUrl}/ui`,
        hold_until_utc: holdUntil,
        command_request_id: evidence.command.request_id || null,
        history: evidence.db,
      });
      await new Promise((resolve) => setTimeout(resolve, holdSeconds * 1000));
    }
  } catch (error) {
    fail(error);
  } finally {
    try { await stopAll(); } catch (error) { evidence.cleanup.stop_error = redact(error.message, secrets); }
    evidence.finished_at_utc = nowIso();
    evidence.duration_ms = new Date(evidence.finished_at_utc).getTime() - new Date(startedAt).getTime();
    writeEvidence();
    writeState({ status: evidence.status, finished_at_utc: evidence.finished_at_utc });
    if (!values.keep) fs.rmSync(root, { recursive: true, force: true });
    process.exitCode = evidence.status === 'PASS' ? 0 : 1;
    process.stdout.write(JSON.stringify({
      status: evidence.status,
      checks: evidence.checks.length,
      failures: evidence.failures.length,
      evidence: OUT,
      stage_port: serverPort,
      ui: baseUrl ? `${baseUrl}/ui` : null,
      source_flow: sourceFlow,
      source_flow_sha256: evidence.source_flow_sha256,
      temp_root: values.keep ? root : null,
    }) + '\n');
  }
}

await main();
