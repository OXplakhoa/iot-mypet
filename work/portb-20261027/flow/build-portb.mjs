import fs from 'node:fs';
import path from 'node:path';

const HERE = path.dirname(new URL(import.meta.url).pathname);
const source = JSON.parse(fs.readFileSync(path.join(HERE, 'source-flow.json'), 'utf8'));
const query = fs.readFileSync(path.join(HERE, '..', 'history', 'queries.sql'), 'utf8')
  .split('-- name: range-rows')[1]
  .replace(/^\s*--.*$/gm, '')
  .trim();
const flow = JSON.parse(JSON.stringify(source));
const router = flow.find((n) => n.id === 'hist-router');
const builder = flow.find((n) => n.id === 'fn-build-cmd');
if (!router || !builder) throw new Error('history router/builder missing');
if (!Array.isArray(router.order) || !Array.isArray(router.wires)) throw new Error('router shape');
if (!router.order.includes('range-rows')) {
  router.order.push('range-rows');
  router.wires.push(['hist-sql-range-rows']);
}
router.outputs = router.order.length;
const existing = flow.find((n) => n.id === 'hist-sql-range-rows');
const sqlNode = {
  id: 'hist-sql-range-rows', type: 'sqlite', z: 'hist-tab', name: 'history range rows',
  mydb: 'hist-db', sqlquery: 'prepared', sql: query, x: 520, y: 2400, wires: [['hist-writer']],
};
if (existing) Object.assign(existing, sqlNode); else flow.push(sqlNode);
const pendingOld = "msg.payload = cmd;\nreturn [msg, { payload: rows }, msg, { payload: '' }, { requestId: rid, action: 'pending', params: { atUtc: Date.now() } }];";
const insertSqlOld = "INSERT OR IGNORE INTO commands\n      (request_id, status, reason, accepted_at_utc, ended_at_utc, created_at_utc)\n    VALUES ($id, $status, $reason, $accepted, $ended, $created)";
const insertSqlNew = "INSERT OR IGNORE INTO commands\n      (request_id, status, reason, accepted_at_utc, ended_at_utc, created_at_utc, source)\n    VALUES ($id, $status, $reason, $accepted, $ended, $created, $source)";
const pendingNew = "msg.payload = cmd;\nreturn [msg, { payload: rows }, msg, { payload: '' }, { requestId: rid, action: 'pending', params: { atUtc: Date.now(), source: src } }];";
if (!builder.func.includes(pendingOld)) throw new Error('pending source anchor missing');
builder.func = builder.func.replace(pendingOld, pendingNew);
if (!builder.func.includes('source: src')) throw new Error('source capture not applied');
const insertNode = flow.find((n) => n.id === 'hist-sql-insert-command');
if (!insertNode || !insertNode.sql.includes(insertSqlOld)) throw new Error('insert-command SQL anchor missing');
insertNode.sql = insertNode.sql.replace(insertSqlOld, insertSqlNew);
fs.writeFileSync(path.join(HERE, 'portb-flow.json'), JSON.stringify(flow, null, 2) + '\n');
console.log(JSON.stringify({ source_nodes: source.length, candidate_nodes: flow.length, range_rows: router.order.includes('range-rows') }));
