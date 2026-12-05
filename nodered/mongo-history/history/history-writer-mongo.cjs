'use strict';

const { randomUUID } = require('node:crypto');
const { BUCKET } = require('./repository.cjs');
const { validateExternal } = require('./policy.cjs');
const { createStore, errorCode, readConfig } = require('./store.cjs');

const COMMAND_TOPIC = 'iotmypet27/feeder01/cmd';

function cloudOptions(env) {
  const broker = env.MYPET_EMQX_HOST;
  const username = env.MYPET_EMQX_USER;
  const password = env.MYPET_EMQX_PASSWORD;
  const clientid = env.MYPET_EMQX_CLIENT_ID;
  if (typeof broker !== 'string' || broker.length > 253 || !broker.includes('.') ||
      !broker.split('.').every((label) => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label)) ||
      !username?.trim() || !password?.trim() || !/^[A-Za-z0-9_-]{1,64}$/.test(clientid || '')) return null;
  return { broker, username, password, clientid, port: 8883 };
}

function fresh(at, now, limit) {
  return typeof at === 'number' && now - at >= 0 && now - at <= limit;
}

function deviceOnline(flow, now) {
  const status = flow.get('lastStatus');
  return flow.get('statusStale') !== true && flow.get('deviceOnline') !== false &&
    status?.state === 'online' && fresh(status.at, now, 45000);
}

function matchesDeviceMode(mode, telemetry) {
  return mode === 'mock' ? telemetry?.simulation === 'mock' :
    mode === 'device' && telemetry?.simulation === undefined;
}

function maySend(flow, requestId, now, mode) {
  const pending = flow.get('pending') || {};
  const telem = flow.get('lastTelemetry');
  const t = telem?.data;
  return pending[requestId]?.status === 'pending' &&
    !Object.entries(pending).some(([id, p]) => id !== requestId && ['pending', 'accepted', 'timeout'].includes(p.status)) &&
    deviceOnline(flow, now) && telem?.live === true && fresh(telem.at, now, 15000) &&
    matchesDeviceMode(mode, t) && t?.sensorValid === true && typeof t.levelPct === 'number' && t.levelPct > 5 && t.levelPct <= 100 &&
    !['FAULT', 'FEEDING'].includes(t.state);
}

function restorePending(flow, rows, preserveId) {
  const prior = flow.get('pending') || {};
  const pending = {};
  for (const row of rows) {
    Object.defineProperty(pending, row.request_id, { enumerable: true, writable: true, configurable: true,
      value: { status: row.status, ts: row.created_at_utc ?? 0, ackAt: row.accepted_at_utc,
        timeoutAt: row.status === 'timeout' ? row.ended_at_utc : undefined,
        resolvedAt: row.status === 'resolved_unknown' ? row.ended_at_utc : undefined,
        reason: row.reason, ttlMs: 30000, source: row.source } });
  }
  if (preserveId && Object.hasOwn(prior, preserveId) && !Object.hasOwn(pending, preserveId)) {
    pending[preserveId] = prior[preserveId];
  }
  flow.set('pending', pending);
}

module.exports = function registerNodes(RED) {
  function MongoStore(config) {
    RED.nodes.createNode(this, config);
    const node = this;
    let timer;
    try {
      node.api = createStore(readConfig(process.env), ({ code, count }) => {
        if (code === 'READY') node.log('MyPet history ready, journal=' + count);
        else if (code !== 'STARTING') node.warn('MyPet history ' + code + ', journal=' + count);
      });
      void node.api.step();
      timer = setInterval(() => { void node.api.step(); }, 5000);
    } catch (error) {
      node.error('MyPet history ' + errorCode(error));
    }
    node.on('close', (_removed, done) => {
      clearInterval(timer);
      Promise.resolve(node.api?.close()).then(() => done(), () => {
        node.warn('MyPet history close failed');
        done();
      });
    });
  }

  function HistoryWriter(config) {
    RED.nodes.createNode(this, config);
    const node = this;
    const api = RED.nodes.getNode(config.store)?.api;
    let reads = 0;
    node.on('input', async (msg, send, done) => {
      const checked = validateExternal(msg);
      const { requestId, action, params } = checked.value || { requestId: msg?.requestId, action: msg?.action };
      let reply;
      try {
        if (checked.error || action === 'not-published') {
          reply = { ok: false, code: 'VALIDATION', error: { message: checked.error?.split(':')[0] || 'ACTION_INVALID' } };
        } else if (action === 'telemetry') {
          const retain = params.retain;
          reply = { ok: true, code: 'OK', result: { fresh: !retain, source: retain ? 'retained' : 'live',
            lastKnown: retain, deviceEvidence: !retain } };
        } else {
          if (!api) throw Object.assign(new Error(), { code: 'HISTORY_UNAVAILABLE' });
          let result = null;
          if (action === 'query') {
            if (reads >= 6) {
              reply = { ok: false, code: 'QUEUE_FULL', error: { message: 'QUEUE_FULL' } };
            } else {
              reads++;
              try { result = await api.query(params); } finally { reads--; }
            }
          } else {
            await api.stage(checked.value);
          }
          reply ??= { ok: true, code: 'OK', result };
        }
      } catch (error) {
        const code = errorCode(error);
        reply = { ok: false, code, error: { code, message: code } };
      }
      if (!reply.ok && action !== 'query') node.warn('MyPet lifecycle ' + reply.code);
      node.status(reply.ok ? { fill: 'green', shape: 'dot', text: 'history ready' } :
        { fill: 'red', shape: 'ring', text: reply.code });
      send([null, { __mypet: { kind: 'result' }, type: 'result', action, requestId,
        jobId: randomUUID(), attempts: 1, trace: [], ...reply }]);
      done();
    });
  }

  function FeedGate(config) {
    RED.nodes.createNode(this, config);
    const node = this;
    const api = RED.nodes.getNode(config.store)?.api;
    const mqtt = RED.nodes.getNode(config.broker);
    const flow = node.context().flow;
    let recovered = false;
    let closing = false;
    let timer;
    const restore = (preserveId) => {
      if (!recovered && api?.snapshot()) {
        if (api.generation === undefined || flow.get('mypetHistoryGeneration') !== api.generation) {
          restorePending(flow, api.snapshot(), preserveId);
          flow.set('mypetHistoryGeneration', api.generation);
        }
        recovered = true;
      }
    };
    if (config.cloud) {
      const options = cloudOptions(process.env);
      if (!options || !mqtt) node.error('MyPet EMQX configuration unavailable');
      else {
        // Node-RED 5.0.8 mqtt-broker API. Keep secrets away from messages and Catch nodes.
        timer = setTimeout(() => {
          if (closing) return;
          try {
            if (mqtt.canConnect()) {
              mqtt.setOptions(options);
              mqtt.options.servername = options.broker;
              mqtt.connect();
            }
          } catch { node.error('MyPet EMQX startup failed'); }
        }, 0);
      }
    }

    const historyBlocked = 'Chưa lưu được lệnh, chưa gửi.';
    function refusal(cmd, job, id, now) {
      if (closing || mqtt?.connected !== true || !deviceOnline(flow, now)) return 'Mất kết nối với máy.';
      if (!recovered || !api.ready()) return historyBlocked;
      if (!job || cmd.action !== 'feed' || cmd.ttlMs !== 30000 || !fresh(cmd.issuedAt, now, 6000)) {
        return 'Lệnh đã hết hạn hoặc không hợp lệ.';
      }
      if (!maySend(flow, id, now, api.mode)) return 'Máy chưa sẵn sàng cho ăn.';
      return null;
    }

    let sampleBucket;
    let sampleBusy = false;
    node.on('input', async (msg, send, done) => {
      restore(msg.payload?.action === 'feed' ? msg.payload.requestId : undefined);
      if (msg.mypetLevelSample === true) {
        const t = msg.payload;
        const at = msg.mypetReceivedAt;
        const bucket = Math.floor(at / BUCKET);
        const now = Date.now();
        const modeMatches = matchesDeviceMode(api?.mode, t);
        if (api && modeMatches && !sampleBusy && bucket !== sampleBucket && msg.retain !== true &&
            msg.levelValid === true && t?.state === 'IDLE' && typeof t.levelPct === 'number' &&
            Number.isFinite(t.levelPct) && t.levelPct >= 0 && t.levelPct <= 100 &&
            fresh(at, now, 15000) && deviceOnline(flow, now)) {
          sampleBusy = true;
          try {
            await api.sample(at, t.levelPct);
            sampleBucket = bucket;
          } catch (error) {
            node.status({ fill: 'red', shape: 'ring', text: errorCode(error) });
          } finally {
            sampleBusy = false;
          }
        }
        done();
        return;
      }
      if (msg.mypetRefreshGate === true) {
        const ready = recovered && api.ready() && mqtt?.connected === true;
        send([null, null, null, { mypetHistoryReady: ready }]);
        done();
        return;
      }
      const cmd = msg.payload;
      const id = cmd?.requestId;
      const now = Date.now();
      const job = validateExternal({ requestId: id, action: 'pending',
        params: { atUtc: cmd?.issuedAt, source: cmd?.source } }).value;
      let journaled = false;
      let cancelSafe = true;
      let dispatchStarted = false;
      let blocked = refusal(cmd, job, id, now);
      try {
        if (blocked) throw new Error('blocked');
        blocked = historyBlocked;
        const admitted = api.stage(job);
        journaled = true;
        const result = await admitted;
        if (!result.inserted) {
          cancelSafe = false;
          blocked = 'Lệnh này đã được ghi nhận.';
          throw new Error('request already exists');
        }
        blocked = refusal(cmd, job, id, Date.now());
        if (blocked) throw new Error('blocked');
        // The config broker's synchronous publish entry eliminates the separate mqtt-out
        // scheduling gap. ACK/timeout still establish the device outcome.
        cancelSafe = false;
        dispatchStarted = true;
        mqtt.publish({ topic: COMMAND_TOPIC, payload: cmd, qos: 1, retain: false }, (error) => {
          if (error) node.warn('MyPet command dispatch uncertain');
        });
        send([msg, msg, null, { mypetHistoryReady: true }]);
      } catch {
        if (journaled && cancelSafe && !closing) {
          try {
            const canceled = api.stage({ requestId: id, action: 'not-published', params: { atUtc: Date.now() } });
            // The cancel is durable now. Atlas can catch up in journal order.
            void canceled.catch(() => {});
          } catch { cancelSafe = false; }
        }
        if (cancelSafe && typeof id === 'string') {
          const pending = flow.get('pending') || {};
          if (pending[id]?.status === 'pending' && pending[id]?.ts <= now) {
            delete pending[id];
            flow.set('pending', pending);
          }
        }
        node.status({ fill: 'red', shape: 'ring', text: 'feed blocked' });
        if (dispatchStarted) {
          node.warn('MyPet command dispatch uncertain');
          send([null, msg, null, { mypetHistoryReady: false }]);
        } else {
          send([null, { _msgid: msg._msgid, payload: { blocked, gateBlocked: true } },
            { payload: blocked, telegram: msg.telegram }, { mypetHistoryReady: false }]);
        }
      } finally {
        done();
      }
    });
    node.on('close', () => { closing = true; clearTimeout(timer); });
  }

  RED.nodes.registerType('mypet-mongo-store', MongoStore);
  RED.nodes.registerType('mypet-history-writer-mongo', HistoryWriter);
  RED.nodes.registerType('mypet-mongo-feed-gate', FeedGate);
};

module.exports.cloudOptions = cloudOptions;
module.exports.maySend = maySend;
module.exports.restorePending = restorePending;
