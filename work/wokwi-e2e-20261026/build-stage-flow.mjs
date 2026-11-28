#!/usr/bin/env node
/**
 * Build an isolated Node-RED stage flow from the reviewed real flow.
 *
 * The transform is deliberately explicit and auditable:
 *  - keep the MyPet and history tabs and their UI/config nodes;
 *  - delete the unrelated env tab, its external MQTT broker and every HTTP
 *    request/in/response node (no Telegram or arbitrary HTTP side effects);
 *  - rewrite every MyPet topic to iotmypet27/testbed/feederT1/*;
 *  - point the one remaining broker at the testbed endpoint with TLS;
 *  - add one stage-only inject node that feeds the genuine fn-build-cmd.
 *
 * Credentials are NOT written into the flow. The runner posts them separately
 * to the Node-RED admin API so they are stored only in flows_cred.json.
 */

import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import {
  DEFAULT_CA,
  DEFAULT_CREDENTIALS,
  DEFAULT_SOURCE,
  ensurePrivateDir,
  readCredentials,
  requireAccount,
  sha256File,
  sha256Text,
  uniqueSuffix,
  writePrivate,
} from './lib/common.mjs';

const TESTBED_PREFIX = 'iotmypet27/testbed/feederT1';
const PROD_PREFIX = 'iotmypet27/feeder01';
const MY_TAB = '7f3a1b2c9d4e5f61';
const HIST_TAB = 'hist-tab';
const REMOVED_TABS = new Set(['f6f2187d.f17ca8', 'a7tabenv.01']);
const REMOVED_IDS = new Set([
  'f6f2187d.f17ca8',
  'a7tabenv.01',
  'b7groupth.02',
  'c7chartht.03',
  'b10k27test.mq0',
  'c27iotmqtt.in1',
  'http-telegram',
  'a1b2c3d4.ef567894',
  'a1b2c3d4.ef567891',
]);
const REMOVED_TYPES = new Set(['http request', 'http in', 'http response']);

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function rewriteStrings(value) {
  if (typeof value === 'string') {
    return value.split(PROD_PREFIX + '/').join(TESTBED_PREFIX + '/');
  }
  if (Array.isArray(value)) return value.map(rewriteStrings);
  if (value && typeof value === 'object') {
    const out = {};
    for (const [key, child] of Object.entries(value)) out[key] = rewriteStrings(child);
    return out;
  }
  return value;
}

function collectStrings(value, out = []) {
  if (typeof value === 'string') out.push(value);
  else if (Array.isArray(value)) for (const child of value) collectStrings(child, out);
  else if (value && typeof value === 'object') for (const child of Object.values(value)) collectStrings(child, out);
  return out;
}

function removeWireRefs(nodes, removedIds) {
  for (const node of nodes) {
    if (!Array.isArray(node.wires)) continue;
    node.wires = node.wires.map((output) =>
      Array.isArray(output) ? output.filter((id) => !removedIds.has(id)) : output,
    );
  }
}

export function buildStageFlow({ source = DEFAULT_SOURCE, host, port, ca = DEFAULT_CA, db, credentials = DEFAULT_CREDENTIALS, suffix = uniqueSuffix(), stageTriggerId = 'stage-trigger', clockAlign = false } = {}) {
  if (!host) throw new Error('host is required');
  if (!port) throw new Error('port is required');
  if (!db) throw new Error('db is required');
  const sourceSha = sha256File(source);
  const raw = JSON.parse(fs.readFileSync(source, 'utf8'));
  if (!Array.isArray(raw)) throw new Error('source flow is not a node array');
  if (raw.length !== 132) throw new Error(`unexpected source node count: ${raw.length} (expected 132)`);

  const removed = [];
  const kept = [];
  for (const original of raw) {
    if (!original || typeof original !== 'object') throw new Error('source contains a non-object node');
    const node = rewriteStrings(clone(original));
    let reason = null;
    if (REMOVED_IDS.has(node.id)) reason = 'explicit remove list';
    else if (node.z && REMOVED_TABS.has(node.z)) reason = 'unrelated env tab';
    else if (REMOVED_TYPES.has(node.type)) reason = 'network side effect outside stage MQTT';
    else if (node.type === 'mqtt in' && !String(node.topic || '').startsWith(TESTBED_PREFIX + '/')) reason = 'non-testbed MQTT subscription';
    else if (node.type === 'mqtt-broker') reason = 'replaced by stage broker';
    else if (node.type === 'tls-config') reason = 'replaced by stage TLS config';
    if (reason) {
      removed.push({ id: node.id, type: node.type, name: node.name || '', reason });
    } else {
      kept.push(node);
    }
  }
  const removedIds = new Set(removed.map((item) => item.id));
  removeWireRefs(kept, removedIds);

  const mqttNodes = kept.filter((node) => node.type === 'mqtt in' || node.type === 'mqtt out');
  if (mqttNodes.length !== 5) throw new Error(`expected 5 MQTT nodes, got ${mqttNodes.length}`);
  for (const node of mqttNodes) {
    if (!String(node.topic || '').startsWith(TESTBED_PREFIX + '/')) {
      throw new Error(`MQTT node ${node.id} still has non-testbed topic: ${node.topic}`);
    }
  }
  const outCmd = mqttNodes.find((node) => node.type === 'mqtt out');
  if (!outCmd || outCmd.topic !== TESTBED_PREFIX + '/cmd') throw new Error('missing testbed cmd publisher');
  if (outCmd.retain === true || outCmd.retain === 'true') throw new Error('cmd publisher must not retain');

  const dbNodes = kept.filter((node) => node.type === 'sqlitedb');
  if (dbNodes.length !== 1) throw new Error(`expected 1 sqlitedb node, got ${dbNodes.length}`);
  dbNodes[0].db = db;

  const brokerId = 'stage-broker';
  const tlsId = 'stage-tls';
  kept.push({
    id: brokerId,
    type: 'mqtt-broker',
    name: 'stage testbed broker',
    broker: host,
    port: String(port),
    clientid: `mypet-stage-nr-${suffix}`,
    usetls: true,
    tls: tlsId,
    protocolVersion: '4',
    keepalive: '30',
    cleansession: true,
    verifyservercert: true,
  });
  kept.push({
    id: tlsId,
    type: 'tls-config',
    name: 'stage testbed CA',
    ca: ca,
    cert: '',
    key: '',
    servername: host,
    verifyservercert: true,
  });
  for (const node of mqttNodes) node.broker = brokerId;

  const trigger = {
    id: stageTriggerId,
    type: 'inject',
    z: MY_TAB,
    name: 'STAGE ONLY: trigger genuine build feed cmd',
    props: [{ p: 'payload' }],
    repeat: '',
    crontab: '',
    once: false,
    onceDelay: 0.1,
    topic: '',
    payload: 'manual',
    payloadType: 'str',
    wires: [['fn-build-cmd']],
  };
  if (kept.some((node) => node.id === stageTriggerId)) throw new Error('stage trigger id collision');
  kept.push(trigger);

  // Wokwi's emulated ESP32 RTC starts at the simulation start time and advances
  // at simulation speed (slower than wall time; observed offsets -9 s and
  // -36 s), so a wall-clock issuedAt drifts outside the firmware's 5 s skew
  // window. This stage-only node re-bases issuedAt onto the device boot epoch
  // derived from the live status heartbeat (at - uptimeS). The firmware guard,
  // the TTL and the production flow are untouched.
  if (clockAlign) {
    const alignId = 'stage-clock-align';
    const build = kept.find((node) => node.id === 'fn-build-cmd');
    if (!build) throw new Error('missing fn-build-cmd for clock alignment');
    const port0 = build.wires && build.wires[0];
    if (!Array.isArray(port0)) throw new Error('fn-build-cmd has no first output');
    const target = port0.indexOf(outCmd.id);
    if (target === -1) throw new Error('stage clock alignment cannot find the cmd publisher wire');
    if (kept.some((node) => node.id === alignId)) throw new Error('stage clock alignment id collision');
    port0[target] = alignId;
    kept.push({
      id: alignId,
      type: 'function',
      z: MY_TAB,
      name: 'STAGE ONLY: align issuedAt to emulated device clock',
      func: [
        '// STAGE ONLY (Wokwi E2E). The emulated ESP32 RTC starts at simulation',
        '// start and runs slower than wall time, so a wall-clock issuedAt drifts',
        '// outside the firmware 5 s skew window. Re-base',
        '// issuedAt onto the device boot epoch from the live status heartbeat.',
        'const p = msg.payload || {};',
        'const st = flow.get(\'lastStatus\') || null;',
        'if (!st || typeof st.at !== \'number\' || typeof st.uptimeS !== \'number\') return null;',
        'if (typeof p.issuedAt !== \'number\') return null;',
        'const boot = st.at - st.uptimeS * 1000;',
        'msg.testbedClockAlign = { applied: true, bootEpochMs: Math.round(boot), issuedAtWall: p.issuedAt };',
        'p.issuedAt = Math.round(boot) + 500;',
        'return msg;',
      ].join('\n'),
      outputs: 1,
      timeout: 0,
      noerr: 0,
      initialize: '',
      finalize: '',
      libs: [],
      x: 0,
      y: 0,
      wires: [[outCmd.id]],
    });
  }

  const ids = new Set();
  for (const node of kept) {
    if (!node.id) throw new Error(`node without id: ${node.type}`);
    if (ids.has(node.id)) throw new Error(`duplicate node id: ${node.id}`);
    ids.add(node.id);
  }
  const allStrings = collectStrings(kept);
  const badStrings = allStrings.filter((value) => value.includes(PROD_PREFIX) || value.includes('testtopic/weathervue') || value.includes('test.mosquitto.org'));
  if (badStrings.length) throw new Error(`forbidden production/external endpoint remains: ${badStrings.length} string(s)`);
  const httpNodes = kept.filter((node) => /http/i.test(String(node.type)) && !String(node.type).startsWith('ui_'));
  if (httpNodes.length) throw new Error(`HTTP node remains: ${httpNodes.map((node) => node.type).join(',')}`);

  const creds = readCredentials(credentials);
  const testcmd = requireAccount(creds, 'testcmd');
  const flowText = JSON.stringify(kept, null, 2) + '\n';
  const meta = {
    source_flow: source,
    source_sha256: sourceSha,
    stage_flow_sha256: sha256Text(flowText),
    source_nodes: raw.length,
    stage_nodes: kept.length,
    removed,
    broker: { host, port: Number(port), tls: true, servername: host },
    database: db,
    testbed_prefix: TESTBED_PREFIX,
    stage_trigger_id: stageTriggerId,
    clock_align: clockAlign ? { node: 'stage-clock-align', source: 'device boot epoch from lastStatus (at - uptimeS)', firmware_guard_changed: false } : null,
    mqtt_nodes: mqttNodes.map((node) => ({ id: node.id, type: node.type, name: node.name || '', topic: node.topic })),
    node_red_account: 'testcmd',
    credentials_nodes: [brokerId],
    testcmd_present: Boolean(testcmd),
  };
  return { flows: kept, meta, flowText, brokerId, tlsId, stageTriggerId, credentials: { [brokerId]: { user: 'testcmd', password: testcmd } } };
}

function parseCli() {
  const { values } = parseArgs({
    options: {
      source: { type: 'string', default: DEFAULT_SOURCE },
      out: { type: 'string' },
      meta: { type: 'string' },
      host: { type: 'string', default: process.env.MQTT_HOST || 'localhost' },
      port: { type: 'string', default: process.env.MQTT_PORT || '8883' },
      ca: { type: 'string', default: DEFAULT_CA },
      db: { type: 'string' },
      credentials: { type: 'string', default: DEFAULT_CREDENTIALS },
      suffix: { type: 'string' },
    },
  });
  if (!values.out) throw new Error('--out is required');
  if (!values.db) throw new Error('--db is required');
  return values;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  const values = parseCli();
  const result = buildStageFlow({
    source: values.source,
    host: values.host,
    port: values.port,
    ca: values.ca,
    db: values.db,
    credentials: values.credentials,
    suffix: values.suffix,
  });
  ensurePrivateDir(path.dirname(values.out));
  writePrivate(values.out, result.flowText);
  if (values.meta) {
    ensurePrivateDir(path.dirname(values.meta));
    writePrivate(values.meta, JSON.stringify(result.meta, null, 2) + '\n');
  }
  process.stdout.write(`stage flow: ${values.out}\n`);
  process.stdout.write(`source sha256: ${result.meta.source_sha256}\n`);
  process.stdout.write(`stage sha256: ${result.meta.stage_flow_sha256}\n`);
  process.stdout.write(`nodes: ${result.meta.source_nodes} -> ${result.meta.stage_nodes}, removed=${result.meta.removed.length}\n`);
}
