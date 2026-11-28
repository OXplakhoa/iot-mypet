import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { buildFlow } from '../build-emqx-mongo.mjs';
import registerNodes from '../history/history-writer-mongo.cjs';

const source = fs.readFileSync(new URL('../source-flow.json', import.meta.url));
const candidate = fs.readFileSync(new URL('../flows-emqx-mongo.json', import.meta.url), 'utf8');
const base = new Map(JSON.parse(source).map((node) => [node.id, node]));
const flow = new Map(JSON.parse(candidate).map((node) => [node.id, node]));
const main = '7f3a1b2c9d4e5f61';

function functionNode(id, msg, state = context()) {
  const body = flow.get(id).func;
  const run = new Function('msg', 'flow', 'context', 'node', 'env', body);
  return run(msg, state, state, {}, { get() {} });
}

function context(data = {}) {
  return {
    get: (key) => data[key],
    set(key, value) { data[key] = value; },
  };
}

test('candidate rebuild is byte-identical to the saved output and upstream source hash', () => {
  assert.equal(createHash('sha256').update(source).digest('hex'),
    '605ad4000a3bbccb2c22f3cdff08f3025cf3b729d960867ca74c49a34de815b3');
  assert.equal(base.size, 112);
  assert.equal(flow.size, 93);
  assert.equal(JSON.stringify(buildFlow(source), null, 2) + '\n', candidate);
  for (const n of flow.values()) {
    if (n.type === 'function') assert.doesNotThrow(() => new Function(n.func), n.id);
    if (n.z) assert.ok(flow.has(n.z), n.id);
    for (const target of [...(n.wires || []).flat(), ...(n.links || [])]) assert.ok(flow.has(target), target);
  }
});

test('guard functions are byte-identical and Telegram nodes are all untouched', () => {
  for (const id of ['fn-build-cmd', 'fn-telemetry', 'fn-ack', 'fn-status', 'fn-sweep', 'fn-resolve',
    'fn-event', 'fn-freshness', 'fn-status-age', 's3-dispatch']) {
    assert.equal(flow.get(id).func, base.get(id).func, id);
  }
  for (const [id, baseline] of base) {
    if (id.startsWith('tg-') || ['fn-telegram', 'http-telegram', 'sched-morning', 'sched-evening'].includes(id)) {
      assert.deepEqual(flow.get(id), baseline, id);
    }
  }
  assert.deepEqual(flow.get('fn-build-cmd').wires[0], ['emqx-feed-gate']);
  assert.equal(flow.has('out-cmd'), false);
  for (const id of ['link-ack', 'link-timeout', 'link-resolve']) {
    assert.deepEqual(flow.get(id), { ...base.get(id), z: main });
    assert.ok(flow.get('hist-link-in').links.includes(id));
    assert.deepEqual(flow.get('hist-link-in').wires, [['hist-writer']]);
  }
});

test('broker switch moves only MyPet bindings, preserving exact topics and Mosquitto config', () => {
  const local = 'a1b2c3d4.ef567894', cloud = 'emqx-mongo-broker';
  const fallback = new Map(buildFlow(source, 'mosquitto').map((node) => [node.id, node]));
  assert.deepEqual(flow.get(local), base.get(local));
  assert.deepEqual(flow.get('a1b2c3d4.ef567891'), base.get('a1b2c3d4.ef567891'));
  assert.deepEqual(flow.get('c27iotmqtt.in1'), base.get('c27iotmqtt.in1'));
  for (const id of ['in-telemetry', 'in-ack', 'in-status', 'in-event']) {
    assert.deepEqual(flow.get(id), { ...base.get(id), broker: cloud });
    assert.equal(fallback.get(id).broker, local);
  }
  assert.equal(fallback.get('emqx-feed-gate').broker, local);
  assert.equal(fallback.get('emqx-feed-gate').cloud, false);
  assert.equal(flow.get(cloud).autoConnect, false);
  assert.equal(flow.get(cloud).port, '8883');
  assert.equal(flow.get(cloud).protocolVersion, '4');
  assert.equal(flow.get(cloud).usetls, true);
  assert.equal(flow.get('emqx-mongo-tls').verifyservercert, true);
  assert.deepEqual(registerNodes.cloudOptions({}), null);
  const env = {
    MYPET_EMQX_HOST: 'broker.example.invalid', MYPET_EMQX_USER: 'nodered',
    MYPET_EMQX_PASSWORD: '<placeholder>', MYPET_EMQX_CLIENT_ID: 'test',
  };
  assert.deepEqual(registerNodes.cloudOptions(env), {
    broker: env.MYPET_EMQX_HOST, username: env.MYPET_EMQX_USER, password: env.MYPET_EMQX_PASSWORD,
    clientid: env.MYPET_EMQX_CLIENT_ID, port: 8883,
  });
  assert.equal(registerNodes.cloudOptions({ ...env, MYPET_EMQX_HOST: 'https://example.invalid' }), null);
});

function harness({ api, mqtt, state }) {
  const runtime = new Map([['store', { api }], ['broker', mqtt]]);
  const types = new Map();
  const logs = [];
  registerNodes({
    nodes: {
      createNode(node) {
        node.on = (event, callback) => { node[event] = callback; };
        node.context = () => ({ flow: state });
        node.status = () => {};
        node.warn = (message) => logs.push(message);
        node.log = node.warn;
        node.error = node.warn;
      },
      getNode: (id) => runtime.get(id),
      registerType: (name, type) => types.set(name, type),
    },
  });
  return {
    logs,
    make: (type) => new (types.get(type))({ broker: 'broker', store: 'store', cloud: false }),
  };
}

async function input(node, msg) {
  const responses = [];
  let done = 0;
  await node.input(msg, (response) => responses.push(response), () => done++);
  assert.equal(done, 1);
  return responses;
}

function gateFixture({ mode = 'device', snapshot = [], stage } = {}) {
  const now = Date.now();
  const events = [], publishes = [];
  const data = {
    lastStatus: { state: 'online', at: now },
    lastTelemetry: { live: true, at: now, data: { sensorValid: true, levelPct: 55, state: 'IDLE' } },
  };
  if (mode === 'mock') data.lastTelemetry.data.simulation = 'mock';
  const samples = [];
  const api = {
    mode,
    ready: () => true,
    snapshot: () => snapshot,
    stage: stage || (async (job) => {
      events.push(job.action, 'commit');
      return { inserted: true };
    }),
    sample: async (at, level) => { samples.push({ at, level }); },
  };
  const mqtt = {
    connected: true, publish(message, cb) {
      publishes.push(structuredClone(message));
      events.push('mqtt-stub');
      cb();
    },
  };
  const state = context(data);
  const h = harness({ api, mqtt, state });
  const node = h.make('mypet-mongo-feed-gate');
  function syntheticEnvelope() {
    return functionNode('fn-build-cmd', { payload: 'manual', _msgid: 'offline-fixture' }, state)[0];
  }
  return { node, state, api, mqtt, syntheticEnvelope, data, events, publishes, samples, logs: h.logs };
}

test('gate waits for committed intent, dispatches once to an in-process stub and passes correlation envelope', async () => {
  const f = gateFixture();
  const command = f.syntheticEnvelope();
  const [response] = await input(f.node, command);
  assert.deepEqual(f.events, ['pending', 'commit', 'mqtt-stub']);
  assert.deepEqual(f.publishes, [{ topic: 'iotmypet27/feeder01/cmd', payload: command.payload,
    qos: 1, retain: false }]);
  assert.equal(response[0], command);
  assert.equal(response[1], command);
  assert.equal(response[3].mypetHistoryReady, true);
});

test('a degraded store blocks the synthetic intent and preserves a durable cancellation', async () => {
  const staged = [];
  const f = gateFixture({ stage: (job) => {
    staged.push(job.action);
    return Promise.reject(new Error('fixture outage'));
  } });
  const command = f.syntheticEnvelope();
  const [response] = await input(f.node, command);
  assert.deepEqual(staged, ['pending', 'not-published']);
  assert.equal(f.publishes.length, 0);
  assert.equal(response[0], null);
  assert.equal(response[1].payload.blocked, 'Chưa lưu được lệnh, chưa gửi.');
  assert.equal(response[2].payload, 'Chưa lưu được lệnh, chưa gửi.');
  assert.equal(response[1]._msgid, 'offline-fixture');
  assert.equal(Object.hasOwn(f.state.get('pending'), command.payload.requestId), false);
});

test('gate rechecks broker and data freshness after commit before dispatch', async () => {
  const staged = [];
  const f = gateFixture({ stage: async (job) => {
    staged.push(job.action);
    f.data.lastTelemetry.live = false;
    f.mqtt.connected = false;
    return { inserted: true };
  } });
  const [response] = await input(f.node, f.syntheticEnvelope());
  assert.deepEqual(staged, ['pending', 'not-published']);
  assert.equal(f.publishes.length, 0);
  assert.equal(response[0], null);
  assert.equal(response[1].payload.blocked, 'Mất kết nối với máy.');
  assert.equal(response[2].payload, 'Mất kết nối với máy.');
});

test('gate blocks recovered UNKNOWN and mismatched simulated transport mode', async () => {
  const f = gateFixture({ snapshot: [{ request_id: 'old', status: 'timeout', created_at_utc: 10 }] });
  const command = f.syntheticEnvelope();
  await input(f.node, command);
  assert.equal(f.publishes.length, 0);
  assert.equal(f.state.get('pending').old.status, 'timeout');
  const mixed = gateFixture();
  mixed.data.lastTelemetry.data.simulation = 'mock';
  await input(mixed.node, mixed.syntheticEnvelope());
  assert.equal(mixed.publishes.length, 0);
});

test('pending request collision blocks dispatch without writing a cancellation', async () => {
  const staged = [];
  const f = gateFixture({ stage: async (job) => { staged.push(job.action); return { inserted: false }; } });
  await input(f.node, f.syntheticEnvelope());
  assert.deepEqual(staged, ['pending']);
  assert.equal(f.publishes.length, 0);
});

test('sampling adapter excludes retained, stale, faulty, out-of-range and mismatched inputs', async () => {
  const f = gateFixture();
  const t = { state: 'IDLE', sensorValid: true, levelPct: 70 };
  const packet = (payload, retain = false) => {
    const validated = functionNode('fn-telemetry', { payload, retain }, f.state)[1];
    return validated ? functionNode('emqx-level-input', validated) : null;
  };
  await input(f.node, packet(t, true));
  await input(f.node, packet({ ...t, state: 'FAULT' }));
  await input(f.node, packet({ ...t, state: 'FEEDING' }));
  await input(f.node, packet({ ...t, simulation: 'mock' }));
  const stale = packet(t);
  stale.mypetReceivedAt -= 15001;
  await input(f.node, stale);
  assert.equal(packet({ ...t, sensorValid: false }), null);
  assert.equal(packet({ ...t, levelPct: 101 }), null);
  assert.equal(f.samples.length, 0);
  await input(f.node, packet(t));
  await input(f.node, packet({ ...t, levelPct: 50 }));
  assert.equal(f.samples.length, 1);
  assert.equal(f.samples[0].level, 70);
});

test('writer retains the result envelope at output two and sanitizes failures', async () => {
  const state = context();
  const api = {
    query: async ({ query }) => {
      if (query === 'range') throw new Error('unprintable connection details go here');
      return { rows: [{ commands: 2, cycles: 1 }] };
    },
    async stage() {},
  };
  const { make } = harness({ api, state });
  const writer = make('mypet-history-writer-mongo');
  const query = (name, range = {}) => ({ requestId: 'fixture', action: 'query', params: { query: name, ...range } });
  const [[head, result]] = await input(writer, query('counts'));
  assert.equal(head, null);
  assert.deepEqual(result.__mypet, { kind: 'result' });
  assert.equal(result.type, 'result');
  assert.equal(result.requestId, 'fixture');
  assert.equal(result.ok, true);
  assert.deepEqual(result.result.rows, [{ commands: 2, cycles: 1 }]);
  const [[, failed]] = await input(writer, query('range', { startUtc: 1, endUtc: 2 }));
  assert.equal(failed.ok, false);
  assert.deepEqual(failed.error, { code: 'ATLAS_UNAVAILABLE', message: 'ATLAS_UNAVAILABLE' });
  const [[, retained]] = await input(writer, { requestId: 'telemetry', action: 'telemetry', params: { retain: true } });
  assert.deepEqual(retained.result, { fresh: false, source: 'retained', lastKnown: true, deviceEvidence: false });
});

test('chart function leaves gaps, passes only computed projections and clears them on error', () => {
  const now = Date.now();
  const make = (ok, result) => ({ requestId: 'hopper-level-7d', action: 'query', ok, result });
  const first = functionNode('emqx-level-result', make(true, {
    rows: [{ atUtc: now - 86400000, levelPct: 75 }, { atUtc: now, levelPct: 55 }],
    mode: 'device', days: 3,
  })).s3levelHistory;
  assert.equal(first.path.match(/M/g).length, 2);
  assert.equal(first.days, 3);
  assert.match(first.summary, /Gần nhất: 55%/);
  assert.deepEqual(functionNode('emqx-level-result', make(false)).s3levelHistory, { error: true });
  assert.match(flow.get('s3-template').format, /Chưa đủ dữ liệu để dự tính số ngày còn hạt/);
  assert.match(flow.get('s3-template').format, /Đủ cho Mun khoảng/);
  assert.match(flow.get('s3-template').format, /meal.mock/);
});

test('partial redeploy of the gate keeps unresolved state from the running store generation', async () => {
  const f = gateFixture();
  f.api.generation = 'fixture-generation';
  await input(f.node, { mypetRefreshGate: true });
  f.state.set('pending', { surviving: { status: 'timeout', ts: 10 } });
  const second = harness({ api: f.api, mqtt: f.mqtt, state: f.state }).make('mypet-mongo-feed-gate');
  await input(second, { mypetRefreshGate: true });
  assert.equal(f.state.get('pending').surviving.status, 'timeout');
});

test('R2 changes only s3-correlate and s3-template relative to the reviewed flow', () => {
  const prior = JSON.parse(fs.readFileSync(new URL('../../emqx-mongo-20261123/flows-emqx-mongo.json', import.meta.url)));
  const r1 = new Map(prior.map((node) => [node.id, node]));
  assert.equal(r1.size, flow.size);
  assert.deepEqual([...flow].filter(([id, node]) => JSON.stringify(node) !== JSON.stringify(r1.get(id)))
    .map(([id]) => id).sort(), ['s3-correlate', 's3-template']);
  assert.equal(flow.get('s3-correlate').func.replace('p.gateBlocked===true?p.blocked:friendly(p.blocked)', 'friendly(p.blocked)'),
    r1.get('s3-correlate').func);
});

test('correlator keeps existing guard copy and displays owner copy for a matched gate refusal', () => {
  const token = 'token-for-click';
  const inputFor = (payload) => functionNode('s3-correlate', { _msgid: 'match', payload },
    context({ s3FeedTokens: { match: { token, socketid: 'dashboard-socket' } } }));
  for (const blocked of ['Chưa lưu được lệnh, chưa gửi.', 'Mất kết nối với máy.']) {
    assert.deepEqual(inputFor({ blocked, gateBlocked: true }),
      { s3feed: { token, blocked: true, message: blocked, reason: blocked }, socketid: 'dashboard-socket' });
  }
  assert.equal(inputFor({ blocked: 'Muc hat qua thap' }).s3feed.message,
    'Thùng gần hết hạt. Thêm hạt rồi thử lại.');
});

test('hopper status lines are mutually exclusive', () => {
  const format = flow.get('s3-template').format;
  const condition = (label) => {
    const opening = format.slice(0, format.indexOf(label)).split('<p class="sub" ng-if="').at(-1);
    return new Function('s3', 'return Boolean(' + opening.split('">')[0] + ')');
  };
  const visible = [condition('Chưa đọc được mức hạt 7 ngày.'), condition('Đủ cho Mun khoảng'),
    condition('Chưa đủ dữ liệu để dự tính số ngày còn hạt.')];
  for (const [levelHistory, expected] of [
    [{ error: true }, [true, false, false]],
    [{ error: true, days: 3 }, [true, false, false]],
    [{ days: 3 }, [false, true, false]],
    [{}, [false, false, true]],
  ]) assert.deepEqual(visible.map((isVisible) => isVisible({ levelHistory })), expected);
});
