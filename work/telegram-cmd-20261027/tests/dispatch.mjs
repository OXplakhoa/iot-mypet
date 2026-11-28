import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

const HERE = path.dirname(new URL(import.meta.url).pathname);
const flow = JSON.parse(fs.readFileSync(path.join(HERE, '..', 'flows-telegram.json'), 'utf8'));
const byId = new Map(flow.map((n) => [n.id, n]));
let checks = 0;
function check(name, fn) { checks += 1; fn(); console.log(`PASS ${name}`); }
async function checkAsync(name, fn) { checks += 1; await fn(); console.log(`PASS ${name}`); }
function fn(id) { return new Function('msg', 'flow', 'node', 'env', byId.get(id).func); }
function env(extra = {}) { return { get: (k) => Object.prototype.hasOwnProperty.call(extra, k) ? extra[k] : { MYPET_TELEGRAM_BOT_TOKEN: 'TEST_TOKEN', MYPET_TELEGRAM_CHAT_ID: '123', MYPET_TELEGRAM_CHAT_ALLOWLIST: '' }[k] }; }
function store() {
  const m = new Map();
  return { m, flow: { get: (k) => m.get(k), set: (k, v) => m.set(k, v) } };
}
function run(id, msg, s, e = env(), node = { warn: () => {}, status: () => {}, log: () => {} }) {
  return fn(id)(msg, s.flow, node, e);
}
function update(id, chatId, text) {
  return { update_id: id, message: { chat: { id: chatId }, text } };
}
const server = http.createServer((req, res) => {
  let body = '';
  req.on('data', (c) => { body += c; });
  req.on('end', () => {
    const rec = { method: req.method, path: req.url, body };
    try { rec.json = JSON.parse(body); } catch {}
    server.records.push(rec);
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end('{"ok":true}');
  });
});
server.records = [];
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const port = server.address().port;
function sendStub(reply) {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify(reply.payload);
    const req = http.request({ host: '127.0.0.1', port, path: '/stub/send', method: 'POST', headers: { 'content-type': 'application/json' } }, (res) => {
      res.resume(); res.on('end', () => resolve(server.records[server.records.length - 1]));
    });
    req.on('error', reject); req.end(body);
  });
}
try {
  check('candidate has inbound nodes and menu', () => {
    for (const id of ['tg-poll-tick','tg-poll','tg-getupdates','tg-dispatch','tg-menu-tick','tg-menu','tg-feed-reply','tg-blocked-reply']) assert.ok(byId.has(id), id);
    assert.equal(byId.get('fn-build-cmd').wires[0].includes('tg-feed-reply'), true);
    assert.equal(byId.get('fn-build-cmd').wires[3].includes('tg-blocked-reply'), true);
  });
  const s = store();
  check('poll URL uses env token and offset, no token in flow', () => {
    s.m.set('tgLastUpdateId', 9);
    const msg = run('tg-poll', {}, s);
    assert.ok(msg.url.includes('/botTEST_TOKEN/getUpdates'));
    assert.ok(msg.url.includes('offset=10'));
    assert.equal(flow.some((n) => JSON.stringify(n).includes('TEST_TOKEN')), false);
  });
  check('missing token stops poll/menu silently', () => {
    const e = env({ MYPET_TELEGRAM_BOT_TOKEN: '' });
    assert.equal(run('tg-poll', {}, s, e), null);
    assert.equal(run('tg-menu', {}, s, e), null);
  });
  check('poll is gated during 409/429 backoff (no HTTP attempt)', () => {
    const ss = store();
    ss.m.set('tgBackoffUntil', Date.now() + 60000);
    const msg = run('tg-poll', {}, ss);
    assert.equal(msg, null);
    assert.equal(ss.m.get('tgBackoffUntil') > Date.now(), true);
  });
  check('expired backoff clears stale error and resumes poll', () => {
    const ss = store();
    ss.m.set('tgBackoffUntil', Date.now() - 1);
    ss.m.set('tgLastError', '429');
    const msg = run('tg-poll', {}, ss);
    assert.ok(msg && msg.url.includes('/getUpdates'));
    assert.equal(ss.m.get('tgBackoffUntil'), 0);
    assert.equal(ss.m.get('tgLastError'), '');
  });
  check('http getUpdates has explicit reqTimeout', () => assert.equal(byId.get('tg-getupdates').reqTimeout, 5000));
  check('allowlist miss is silent', () => {
    const ss = store();
    const out = run('tg-dispatch', { payload: { ok: true, result: [update(1, 999, '/help')] } }, ss);
    assert.equal(out, null);
    assert.equal(ss.m.get('tgLastUpdateId'), 1);
  });
  check('dedupe by update_id', () => {
    const ss = store();
    const u = update(2, 123, '/help');
    const first = run('tg-dispatch', { payload: { ok: true, result: [u] } }, ss);
    const second = run('tg-dispatch', { payload: { ok: true, result: [u] } }, ss);
    assert.equal(first[1].length, 1);
    assert.equal(second, null);
  });
  check('/status online', () => {
    var ss = store(); const now = Date.now();
    ss.m.set('lastStatus', { state: 'online', at: now - 1000 });
    ss.m.set('lastTelemetry', { at: now - 1000, live: true, data: { levelPct: 50, sensorValid: true, state: 'IDLE' } });
    ss.m.set('pending', { p1: { status: 'accepted' } });
    const out = run('tg-dispatch', { payload: { ok: true, result: [update(3, 123, '/status@mypet_bot')] } }, ss);
    assert.ok(out[1][0].payload.text.includes('Online'));
    assert.ok(out[1][0].payload.text.includes('50'));
    assert.ok(out[1][0].payload.text.includes('1 lệnh chờ'));
  });
  check('/status offline', () => {
    var ss = store(); ss.m.set('lastStatus', { state: 'offline', at: Date.now() });
    const out = run('tg-dispatch', { payload: { ok: true, result: [update(4, 123, '/status')] } }, ss);
    assert.ok(out[1][0].payload.text.includes('offline'));
  });
  check('/status missing data', () => {
    const out = run('tg-dispatch', { payload: { ok: true, result: [update(5, 123, '/status')] } }, store());
    assert.ok(out[1][0].payload.text.includes('Chưa có dữ liệu'));
  });
  check('/status clamps future status age to 0 in text', () => {
    const ss = store();
    ss.m.set('lastStatus', { state: 'offline', at: Date.now() + 5000 });
    ss.m.set('lastTelemetry', { at: Date.now(), live: true, data: { levelPct: 50, sensorValid: true } });
    const out = run('tg-dispatch', { payload: { ok: true, result: [update(12, 123, '/status')] } }, ss);
    assert.ok(out[1][0].payload.text.includes('(0s)'), out[1][0].payload.text);
    assert.equal(out[1][0].payload.text.includes('(-'), false);
  });
  check('/feed creates marker; reply includes request id', () => {
    const fsx = store(); const now = Date.now();
    fsx.m.set('lastStatus', { state: 'online', at: now - 1000 });
    fsx.m.set('lastTelemetry', { at: now - 1000, live: true, data: { levelPct: 50, sensorValid: true, state: 'IDLE' } });
    const out = run('tg-dispatch', { payload: { ok: true, result: [update(6, 123, '/feed')] } }, fsx);
    assert.equal(out[0].length, 1);
    assert.equal(out[0][0].telegram.chatId, '123');
    const built = run('fn-build-cmd', out[0][0], fsx);
    assert.ok(built[0].payload.requestId);
    assert.equal(built[0].telegram.chatId, '123');
    const reply = run('tg-feed-reply', built[0], fsx);
    assert.ok(reply.payload.text.includes(built[0].payload.requestId));
  });
  check('blocked reason keeps telegram and reply node emits it', () => {
    const fsx = store();
    const msg = { payload: 'manual', telegram: { chatId: '123' } };
    const built = run('fn-build-cmd', msg, fsx);
    assert.equal(built[3].telegram.chatId, '123');
    const reply = run('tg-blocked-reply', built[3], fsx);
    assert.ok(reply.payload.text.includes('Không gửi lệnh'));
    assert.ok(reply.payload.text.length > 10);
  });
  check('rate limit 15s per chat', () => {
    const fsx = store(); fsx.m.set('tgFeedLast', { 123: Date.now() });
    const out = run('tg-dispatch', { payload: { ok: true, result: [update(7, 123, '/feed')] } }, fsx);
    assert.ok(out[1][0].payload.text.includes('Vui lòng chờ'));
  });
  check('/help, /id, unknown command', () => {
    const out1 = run('tg-dispatch', { payload: { ok: true, result: [update(8, 123, '/help')] } }, store());
    assert.ok(out1[1][0].payload.text.includes('/feed'));
    const out2 = run('tg-dispatch', { payload: { ok: true, result: [update(9, 123, '/id')] } }, store());
    assert.ok(out2[1][0].payload.text.includes('123'));
    const out3 = run('tg-dispatch', { payload: { ok: true, result: [update(10, 123, 'hello')] } }, store());
    assert.ok(out3[1][0].payload.text.includes('/help'));
  });
  check('malformed update ignored', () => {
    assert.equal(run('tg-dispatch', { payload: { ok: true, result: [{ update_id: 11, message: { chat: { id: 123 } } }] } }, store()), null);
  });
  check('409/429 backoff no reply', () => {
    const fsx = store();
    const out = run('tg-dispatch', { payload: { ok: false, error_code: 429 } }, fsx);
    assert.equal(out, null);
    assert.ok(fsx.m.get('tgBackoffUntil') > Date.now());
  });
  check('setMyCommands payload', () => {
    const msg = run('tg-menu', {}, store());
    assert.ok(msg.url.includes('/setMyCommands'));
    assert.equal(msg.payload.commands.length, 3);
  });
  await checkAsync('stub HTTP send path records body', async () => {
    const reply = { url: 'https://api.telegram.org/botTEST_TOKEN/sendMessage', payload: { chat_id: '123', text: 'hello' } };
    const rec = await sendStub(reply);
    assert.equal(rec.json.chat_id, '123');
    assert.equal(rec.json.text, 'hello');
  });
  console.log(JSON.stringify({ status: 'PASS', checks, stub_requests: server.records.length }));
} finally {
  await new Promise((resolve) => server.close(resolve));
  assert.equal(server.listening, false);
}
