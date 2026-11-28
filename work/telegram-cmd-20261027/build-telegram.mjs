import fs from 'node:fs';
import path from 'node:path';
const HERE = path.dirname(new URL(import.meta.url).pathname);
const base = JSON.parse(fs.readFileSync(path.join(HERE, 'source-flow.json'), 'utf8'));
const flow = JSON.parse(JSON.stringify(base));
const byId = new Map(flow.map((n) => [n.id, n]));
const TAB = '7f3a1b2c9d4e5f61';

function replaceFunc(id, old, neu) {
  const n = byId.get(id); if (!n || !n.func.includes(old)) throw new Error('anchor missing ' + id); n.func = n.func.replace(old, neu);
}
replaceFunc('fn-build-cmd', "return [null, { payload: rows }, { payload: { blocked: blocked } }, { payload: blocked }, null];", "return [null, { payload: rows }, { payload: { blocked: blocked } }, { payload: blocked, telegram: msg.telegram }, null];");

const DISPATCH = String.raw`
const token = (typeof env !== 'undefined' && env && env.get) ? String(env.get('MYPET_TELEGRAM_BOT_TOKEN') || '').trim() : '';
const configured = (typeof env !== 'undefined' && env && env.get) ? String(env.get('MYPET_TELEGRAM_CHAT_ID') || '').trim() : '';
const allow = (typeof env !== 'undefined' && env && env.get) ? String(env.get('MYPET_TELEGRAM_CHAT_ALLOWLIST') || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean) : [];
const allowed = new Set([configured].concat(allow).filter(Boolean));
function reply(chatId, text) {
  if (!token) return null;
  return { url: 'https://api.telegram.org/bot' + token + '/sendMessage', method: 'POST', headers: { 'content-type': 'application/json' }, payload: { chat_id: String(chatId), text: String(text) } };
}
const payload = msg && msg.payload;
const statusCode = Number(msg && msg.statusCode);
if (statusCode && statusCode !== 200 || (payload && payload.ok === false)) {
  const now = Date.now();
  if (Number(flow.get('tgBackoffUntil') || 0) > now) return null;
  const code = Number(payload && payload.error_code) || statusCode || 0;
  const wait = (code === 409 || code === 429) ? 60000 : 15000;
  flow.set('tgBackoffUntil', now + wait);
  if (flow.get('tgLastError') !== String(code)) {
    flow.set('tgLastError', String(code));
    if (typeof node !== 'undefined' && node.warn) node.warn('Telegram polling error ' + code + '; backoff ' + wait + 'ms');
  }
  return null;
}
if (!payload || !Array.isArray(payload.result)) return null;
flow.set('tgLastError', '');
const last0 = Number(flow.get('tgLastUpdateId') || 0);
let last = last0;
const feeds = [];
const replies = [];
for (const update of payload.result) {
  const id = Number(update && update.update_id);
  if (!Number.isFinite(id) || id <= last) continue;
  last = id;
  const message = update.message;
  if (!message || typeof message.text !== 'string' || !message.chat) continue;
  const chatId = String(message.chat.id || '');
  if (!allowed.has(chatId)) continue; // silent allowlist miss
  const raw = message.text.trim();
  const first = raw.split(/\s+/)[0].toLowerCase().replace(/@[^@]+$/, '');
  const now = Date.now();
  let text = '';
  if (first === '/status') {
    const st = flow.get('lastStatus');
    const telem = flow.get('lastTelemetry');
    const pending = flow.get('pending') || {};
    const pendingCount = Object.keys(pending).filter(function (k) { return pending[k] && (pending[k].status === 'pending' || pending[k].status === 'accepted'); }).length;
    if (!st && !telem) text = 'Chưa có dữ liệu trạng thái hoặc mức hạt.';
    else {
      const statusAgeRaw = st && typeof st.at === 'number' ? now - st.at : Infinity;
      const statusAge = Number.isFinite(statusAgeRaw) ? Math.max(0, statusAgeRaw) : Infinity;
      const telemAge = telem && typeof telem.at === 'number' ? now - telem.at : Infinity;
      const online = st && st.state === 'online' && statusAge <= 45000;
      const level = telem && telem.data && typeof telem.data.levelPct === 'number' ? telem.data.levelPct : null;
      const valid = telem && telem.data && telem.data.sensorValid === true;
      if (!st) text = 'Chưa có dữ liệu trạng thái.';
      else if (!online) text = 'Thiết bị offline hoặc status cũ (' + (Number.isFinite(statusAge) ? Math.round(statusAge / 1000) : '?') + 's).';
      else if (!telem || !valid || level === null) text = 'Cảm biến mức hạt không hợp lệ hoặc chưa có dữ liệu.';
      else text = 'Online · mức hạt ' + level + '% · cập nhật ' + Math.round(telemAge / 1000) + 's trước · ' + pendingCount + ' lệnh chờ.';
    }
  } else if (first === '/feed') {
    const rl = flow.get('tgFeedLast') || {};
    const prev = Number(rl[chatId] || 0);
    if (now - prev < 15000) {
      text = 'Vui lòng chờ ' + Math.ceil((15000 - (now - prev)) / 1000) + 's trước khi gửi /feed tiếp.';
    } else {
      rl[chatId] = now; flow.set('tgFeedLast', rl);
      feeds.push({ payload: 'manual', telegram: { chatId: chatId } });
    }
  } else if (first === '/help') {
    text = '/status — trạng thái · /feed — cho ăn · /help — trợ giúp · /id — chat id';
  } else if (first === '/id') {
    text = 'Chat id: ' + chatId;
  } else {
    text = 'Lệnh chưa hỗ trợ. Gõ /help.';
  }
  if (text) { const r = reply(chatId, text); if (r) replies.push(r); }
}
flow.set('tgLastUpdateId', last);
if (!feeds.length && !replies.length) return null;
return [feeds, replies];
`;
const POLL = String.raw`
const token = (typeof env !== 'undefined' && env && env.get) ? String(env.get('MYPET_TELEGRAM_BOT_TOKEN') || '').trim() : '';
if (!token) return null;
const now = Date.now();
const until = Number(flow.get('tgBackoffUntil') || 0);
if (until > now) return null;
if (until) {
  flow.set('tgBackoffUntil', 0);
  flow.set('tgLastError', '');
}
const last = Number(flow.get('tgLastUpdateId') || 0);
msg.url = 'https://api.telegram.org/bot' + token + '/getUpdates?offset=' + (last ? last + 1 : 0) + '&timeout=0&allowed_updates=' + encodeURIComponent('["message"]');
msg.method = 'GET';
msg.headers = { 'cache-control': 'no-cache' };
return msg;
`;
const MENU = String.raw`
const token = (typeof env !== 'undefined' && env && env.get) ? String(env.get('MYPET_TELEGRAM_BOT_TOKEN') || '').trim() : '';
if (!token) return null;
msg.url = 'https://api.telegram.org/bot' + token + '/setMyCommands';
msg.method = 'POST';
msg.headers = { 'content-type': 'application/json' };
msg.payload = { commands: [{ command: 'status', description: 'Trạng thái thiết bị' }, { command: 'feed', description: 'Cho ăn' }, { command: 'help', description: 'Trợ giúp' }] };
return msg;
`;
const FEED_REPLY = String.raw`
const t = msg && msg.telegram;
if (!t || !t.chatId) return null;
const token = (typeof env !== 'undefined' && env && env.get) ? String(env.get('MYPET_TELEGRAM_BOT_TOKEN') || '').trim() : '';
if (!token) return null;
const rid = msg.payload && msg.payload.requestId;
return { url: 'https://api.telegram.org/bot' + token + '/sendMessage', method: 'POST', headers: { 'content-type': 'application/json' }, payload: { chat_id: String(t.chatId), text: 'Đã gửi lệnh cho ăn: ' + (rid || '?') } };
`;
const BLOCK_REPLY = String.raw`
const t = msg && msg.telegram;
if (!t || !t.chatId) return null;
const token = (typeof env !== 'undefined' && env && env.get) ? String(env.get('MYPET_TELEGRAM_BOT_TOKEN') || '').trim() : '';
if (!token) return null;
return { url: 'https://api.telegram.org/bot' + token + '/sendMessage', method: 'POST', headers: { 'content-type': 'application/json' }, payload: { chat_id: String(t.chatId), text: 'Không gửi lệnh: ' + String(msg.payload || 'bị chặn') } };
`;

const add = (n) => { if (byId.has(n.id)) throw new Error('id collision ' + n.id); flow.push(n); byId.set(n.id, n); };
add({ id: 'tg-poll-tick', type: 'inject', z: TAB, name: 'Telegram poll 4s', props: [{ p: 'payload' }], repeat: '4', crontab: '', once: true, onceDelay: 3, topic: '', payload: '', payloadType: 'date', x: 80, y: 2700, wires: [['tg-poll']] });
add({ id: 'tg-poll', type: 'function', z: TAB, name: 'build getUpdates', func: POLL.trim(), outputs: 1, timeout: 0, noerr: 0, initialize: '', finalize: '', libs: [], x: 280, y: 2700, wires: [['tg-getupdates']] });
add({ id: 'tg-getupdates', type: 'http request', z: TAB, name: 'Telegram getUpdates', method: 'use', ret: 'obj', paytoqs: 'ignore', url: '', tls: '', persist: false, proxy: '', authType: '', senderr: true, reqTimeout: 5000, headers: [], x: 480, y: 2700, wires: [['tg-dispatch']] });
add({ id: 'tg-dispatch', type: 'function', z: TAB, name: 'Telegram dispatch', func: DISPATCH.trim(), outputs: 2, timeout: 0, noerr: 0, initialize: '', finalize: '', libs: [], x: 700, y: 2700, wires: [['fn-build-cmd'], ['http-telegram']] });
add({ id: 'tg-menu-tick', type: 'inject', z: TAB, name: 'Telegram menu once', props: [{ p: 'payload' }], repeat: '', crontab: '', once: true, onceDelay: 3, topic: '', payload: '', payloadType: 'date', x: 80, y: 2780, wires: [['tg-menu']] });
add({ id: 'tg-menu', type: 'function', z: TAB, name: 'register commands', func: MENU.trim(), outputs: 1, timeout: 0, noerr: 0, initialize: '', finalize: '', libs: [], x: 280, y: 2780, wires: [['http-telegram']] });
add({ id: 'tg-feed-reply', type: 'function', z: TAB, name: 'reply feed request id', func: FEED_REPLY.trim(), outputs: 1, timeout: 0, noerr: 0, initialize: '', finalize: '', libs: [], x: 1160, y: 100, wires: [['http-telegram']] });
add({ id: 'tg-blocked-reply', type: 'function', z: TAB, name: 'reply blocked reason', func: BLOCK_REPLY.trim(), outputs: 1, timeout: 0, noerr: 0, initialize: '', finalize: '', libs: [], x: 1160, y: 180, wires: [['http-telegram']] });

const b = byId.get('fn-build-cmd');
b.wires[0].push('tg-feed-reply');
b.wires[3].push('tg-blocked-reply');
fs.writeFileSync(path.join(HERE, 'flows-telegram.json'), JSON.stringify(flow, null, 2) + '\n');
console.log(JSON.stringify({ base: base.length, candidate: flow.length, added: ['tg-poll-tick','tg-poll','tg-getupdates','tg-dispatch','tg-menu-tick','tg-menu','tg-feed-reply','tg-blocked-reply'] }));
