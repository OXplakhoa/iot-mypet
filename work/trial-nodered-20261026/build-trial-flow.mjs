import fs from 'node:fs';
import path from 'node:path';

const ACCEPTED_CODE = [
  "const t = Date.now();",
  "const driver = { _msgid: msg._msgid, requestId: 'trial-1', action: 'accepted', params: { atUtc: t } };",
  "const reply = Object.assign({}, msg, { payload: { ok: true, requestId: 'trial-1', action: 'accepted' } });",
  "node.send([driver, reply]);",
].join('\n');

const COMPLETED_CODE = [
  "const t = Date.now();",
  "const params = { atUtc: t, eventAtUtc: t, mass: { status: 'ok', netDeltaG: 9, beforeG: 100, afterG: 109, calVersion: 1 }, accessMode: 'supervised' };",
  "const driver = { _msgid: msg._msgid, requestId: 'trial-1', action: 'completed', params };",
  "const reply = Object.assign({}, msg, { payload: { ok: true, requestId: 'trial-1', action: 'completed' } });",
  "node.send([driver, reply]);",
].join('\n');

const FAIL_CODE = [
  "const t = Date.now();",
  "const accepted = { _msgid: msg._msgid, requestId: 'trial-fail', action: 'accepted', params: { atUtc: t } };",
  "const params = { atUtc: t + 1000, eventAtUtc: t + 1000, mass: { status: 'ok', netDeltaG: 9, beforeG: 100, afterG: 109, calVersion: 1 }, accessMode: 'supervised', failAfter: 'after-command' };",
  "const fail = { _msgid: msg._msgid, requestId: 'trial-fail', action: 'completed', params };",
  "const reply = Object.assign({}, msg, { payload: { ok: true, requestId: 'trial-fail', action: 'accepted+forced-failure' } });",
  "node.send([accepted, fail, reply]);",
].join('\n');

const COLLECTOR_CODE = [
  "if (!msg || !msg.type) return null;",
  "return { payload: JSON.stringify(Object.assign({ observedAt: new Date().toISOString() }, msg)) };",
].join('\n');

function node(id, type, extra) {
  return Object.assign({ id, type, z: 'tab1' }, extra);
}

export function buildTrialFlow({ candidateRoot, dbPath, resultPath }) {
  const raw = fs.readFileSync(path.join(candidateRoot, 'flow', 'test-flow.json'), 'utf8');
  const flow = JSON.parse(raw);
  const tab = flow.find((n) => n.id === 'tab1');
  if (!tab || tab.type !== 'tab') throw new Error('candidate tab1 missing');
  const db = flow.find((n) => n.id === 'db1');
  const writer = flow.find((n) => n.id === 'writer');
  const sink = flow.find((n) => n.id === 'sink');
  if (!db || db.type !== 'sqlitedb') throw new Error('candidate db1 missing');
  if (!writer || writer.type !== 'mypet-history-writer') throw new Error('candidate writer missing');
  if (!sink || sink.type !== 'mypet-test-sink') throw new Error('candidate sink missing');
  tab.label = 'MyPet real Node-RED trial (S3B.2 candidate)';
  db.db = dbPath;
  if (!Array.isArray(writer.wires) || writer.wires.length < 2) throw new Error('candidate writer outputs missing');
  writer.wires[1] = Array.from(new Set([...(writer.wires[1] || []), 'trial-result-fn']));

  const additions = [
    node('trial-in-accepted', 'http in', { name: 'trial accepted trigger', url: '/trial/accepted', method: 'get', upload: false, x: 80, y: 260, wires: [['trial-accepted-fn']] }),
    node('trial-in-completed', 'http in', { name: 'trial completed trigger', url: '/trial/completed', method: 'get', upload: false, x: 80, y: 360, wires: [['trial-completed-fn']] }),
    node('trial-in-fail', 'http in', { name: 'trial forced-failure trigger', url: '/trial/fail', method: 'get', upload: false, x: 80, y: 460, wires: [['trial-fail-fn']] }),
    node('trial-inject-accepted', 'inject', { name: 'manual accepted (unused unless clicked)', props: [{ p: 'payload' }], repeat: '', crontab: '', once: false, onceDelay: 0.1, topic: '', payload: '', payloadType: 'date', x: 80, y: 180, wires: [['trial-accepted-fn']] }),
    node('trial-accepted-fn', 'function', { name: 'accepted driver', func: ACCEPTED_CODE, outputs: 2, timeout: '', noerr: 0, initialize: '', finalize: '', libs: [], x: 300, y: 260, wires: [['writer'], ['trial-resp-accepted']] }),
    node('trial-completed-fn', 'function', { name: 'completed driver', func: COMPLETED_CODE, outputs: 2, timeout: '', noerr: 0, initialize: '', finalize: '', libs: [], x: 300, y: 360, wires: [['writer'], ['trial-resp-completed']] }),
    node('trial-fail-fn', 'function', { name: 'forced failure driver', func: FAIL_CODE, outputs: 3, timeout: '', noerr: 0, initialize: '', finalize: '', libs: [], x: 300, y: 460, wires: [['writer'], ['writer'], ['trial-resp-fail']] }),
    node('trial-resp-accepted', 'http response', { name: 'accepted reply', statusCode: '200', headers: [], x: 540, y: 260, wires: [[]] }),
    node('trial-resp-completed', 'http response', { name: 'completed reply', statusCode: '200', headers: [], x: 540, y: 360, wires: [[]] }),
    node('trial-resp-fail', 'http response', { name: 'failure reply', statusCode: '200', headers: [], x: 540, y: 460, wires: [[]] }),
    node('trial-result-fn', 'function', { name: 'trial result collector', func: COLLECTOR_CODE, outputs: 1, timeout: '', noerr: 0, initialize: '', finalize: '', libs: [], x: 540, y: 120, wires: [['trial-result-file']] }),
    node('trial-result-file', 'file', { name: 'trial results JSONL', filename: resultPath, filenameType: 'str', appendNewline: true, overwriteFile: 'false', createDir: true, encoding: 'utf8', x: 780, y: 120, wires: [[]] }),
  ];
  const ids = new Set(flow.map((n) => n.id));
  for (const n of additions) {
    if (ids.has(n.id)) throw new Error(`duplicate trial node id ${n.id}`);
    flow.push(n);
    ids.add(n.id);
  }
  if (JSON.stringify(flow).includes('__MYPET_DB__')) throw new Error('candidate DB placeholder survived');
  return flow;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  const candidate = process.argv[2];
  const db = process.argv[3];
  const result = process.argv[4];
  if (!candidate || !db || !result) {
    process.stderr.write('usage: node build-trial-flow.mjs <candidate-root> <db-path> <result-path>\n');
    process.exit(2);
  }
  const flow = buildTrialFlow({ candidateRoot: path.resolve(candidate), dbPath: db, resultPath: result });
  process.stdout.write(JSON.stringify(flow, null, 2) + '\n');
}
