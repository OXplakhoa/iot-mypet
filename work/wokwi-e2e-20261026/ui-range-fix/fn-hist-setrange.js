if (!msg || typeof msg.topic !== 'string') return null;
const value = (msg.payload === undefined || msg.payload === null || msg.payload === '') ? null : msg.payload;
if (msg.topic === 'hist-from') flow.set('histFrom', value);
else if (msg.topic === 'hist-to') flow.set('histTo', value);
return null;
