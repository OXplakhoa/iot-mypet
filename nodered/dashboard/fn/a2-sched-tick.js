// ---- schedule tick (every 15 s) ----
// Fires fn-build-cmd with the same message the two old cron injects sent ({payload:'schedule',topic:'source'}) once per slot per day.
// Dedup key "YYYY-MM-DD HH:MM" is saved in the schedule file BEFORE the message leaves, so a restart inside the same minute cannot fire twice.
// Slots missed while Node-RED was down are not caught up. The feed guard, persist-before-MQTT and ACK correlation stay in fn-build-cmd.
const S=load(),now=Date.now(),r=due(S,now);
if(!r.fire)return null;
S.lastFired=r.key;S.lastFiredAt=now;
const saved=persist(S);flow.set('a2SchedState',S);
node.status({fill:saved?'green':'yellow',shape:'dot',text:'đã chạy '+r.key+(saved?'':' (chưa ghi được tệp)')});
return {payload:'schedule',topic:'source'};
