// Telegram reply for /lich: sends msg.payload as the text to the chat that asked (same shape as tg-blocked-reply).
const t = msg && msg.telegram;
if (!t || !t.chatId) return null;
const token = (typeof env !== 'undefined' && env && env.get) ? String(env.get('MYPET_TELEGRAM_BOT_TOKEN') || '').trim() : '';
if (!token) return null;
return { url: 'https://api.telegram.org/bot' + token + '/sendMessage', method: 'POST', headers: { 'content-type': 'application/json' }, payload: { chat_id: String(t.chatId), text: String(msg.payload || '').slice(0, 1000) } };
