import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import vm from 'node:vm';
const dir=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const base=JSON.parse(readFileSync(resolve(dir,'source-flow.json')));
const candidate=JSON.parse(readFileSync(resolve(dir,'flows-datefix-r2.json')));
const r1=JSON.parse(readFileSync(resolve(dir,'../ui-datefix-20261115/flows-datefix.json')));
const get=(f,id)=>{const n=f.find(x=>x.id===id); assert.ok(n,`missing ${id}`); return n;};
let passed=0;
function test(name,fn){try{fn(); passed++; console.log(`PASS ${name}`)}catch(e){console.error(`FAIL ${name}: ${e.stack}`); process.exitCode=1;}}
function run(id,now,state={},msg={}) {
 const values=state; const flow={get:k=>values[k],set:(k,v)=>{values[k]=v}};
 class FakeDate extends Date {constructor(...args){super(...(args.length?args:[now]));} static now(){return now;}}
 const sent=[]; const context={Date:FakeDate,flow,msg,node:{send:x=>sent.push(x)},setTimeout:fn=>fn()};
 const result=vm.runInNewContext(`(function(){${get(candidate,id).func}\n})()`,context);
 return {result,values,sent};
}
const cases=[['VN 00:00:01','2026-11-14T17:00:01Z','2026-11-15'],['VN 06:59:59','2026-11-14T23:59:59Z','2026-11-15'],['VN 07:00:00','2026-11-15T00:00:00Z','2026-11-15'],['VN 23:59:59','2026-11-15T16:59:59Z','2026-11-15'],['month end','2026-11-30T16:59:59Z','2026-11-30'],['month start','2026-11-30T17:00:01Z','2026-12-01'],['year end','2026-12-31T16:59:59Z','2026-12-31'],['year start','2026-12-31T17:00:01Z','2027-01-01']];
for(const [label,instant,day] of cases) test(label,()=>{
 const now=Date.parse(instant), state={}; const x=run('fn-hist-vn-today',now,state); assert.equal(x.result.length,2);
 const expected=Date.parse(day+'T05:00:00Z');
 for(const [i,topic] of ['hist-from','hist-to'].entries()) {const msg=x.result[i]; assert.equal(msg.payload,expected); assert.equal(msg.topic,topic); assert.equal(new Date(msg.payload+7*3600000).toISOString().slice(0,10),day); run('fn-hist-setrange',now,state,{topic,payload:msg.payload});}
 assert.equal(state.histFrom,expected); assert.equal(state.histTo,expected);
 const query=run('fn-hist-range-query',now,state); assert.equal(query.values.histBatch.startUtc,Date.parse(day+'T00:00:00+07:00')); assert.equal(query.values.histBatch.endUtc,Date.parse(day+'T00:00:00+07:00')+86400000); assert.equal(query.sent.length,5);
});
test('midnight preserves active applied range and sends nothing',()=>{const state={histRangeActive:true,histFrom:11,histTo:22}; const x=run('fn-hist-vn-today',Date.parse('2026-12-31T17:00:01Z'),state); assert.equal(x.result,null); assert.deepEqual(state,{histRangeActive:true,histFrom:11,histTo:22});});
test('inactive range refreshes across midnight',()=>{const state={histRangeActive:false}; run('fn-hist-vn-today',Date.parse('2026-12-31T16:59:59Z'),state); assert.equal(state.histFrom,Date.parse('2026-12-31T05:00:00Z')); run('fn-hist-vn-today',Date.parse('2026-12-31T17:00:01Z'),state); assert.equal(state.histFrom,Date.parse('2027-01-01T05:00:00Z')); assert.equal(state.histTo,state.histFrom);});
test('schedule and both picker wires',()=>{const n=get(candidate,'inject-hist-vn-today'), fn=get(candidate,'fn-hist-vn-today'); assert.equal(n.crontab,'0 17 * * *'); assert.equal(n.once,true); assert.equal(n.z,'hist-tab'); assert.deepEqual(n.wires,[[fn.id]]); assert.deepEqual(fn.wires,[['ui-hist-from'],['ui-hist-to']]); assert.equal(fn.z,'hist-tab');});
function render(id,payload){const expression=get(candidate,id).format.slice(2,-2);return vm.runInNewContext(expression,{msg:{payload}})}
test('absent payload and primary fields use whole-line placeholder',()=>{for(const id of ['text-event','text-status']) { assert.equal(render(id,undefined),'Chưa có dữ liệu'); assert.equal(render(id,{}),'Chưa có dữ liệu'); }});
test('sensor fault remains visible with null level',()=>{assert.equal(render('text-event',{event:'sensor_fault',levelPct:null}),'sensor_fault (lvl —)');});
test('event zero level remains visible',()=>{assert.equal(render('text-event',{event:'feed',levelPct:0}),'feed (lvl 0)');});
test('offline state alone remains visible',()=>{assert.equal(render('text-status',{state:'offline'}),'offline (uptime —s, seq —)');});
test('status zero fields remain visible',()=>{assert.equal(render('text-status',{state:'online',uptimeS:0,msgSeq:0}),'online (uptime 0s, seq 0)');});
test('status with one secondary field preserves that field',()=>{assert.equal(render('text-status',{state:'online',uptimeS:0}),'online (uptime 0s, seq —)');assert.equal(render('text-status',{state:'online',msgSeq:4}),'online (uptime —s, seq 4)');});
test('only text-event and text-status differ from r1',()=>{assert.equal(candidate.length,r1.length);const changed=candidate.filter(n=>JSON.stringify(n)!==JSON.stringify(get(r1,n.id))).map(n=>n.id).sort();assert.deepEqual(changed,['text-event','text-status']);});
test('resolve text and dropdown request id format',()=>{let x=run('fn-resolve-options',100000,{},{}); assert.equal(x.result.payload,'Chưa rõ kết quả: không có lệnh nào chưa biết kết quả'); x=run('fn-resolve-options',100000,{pending:{abc:{status:'timeout',ts:90000}}},{});assert.equal(x.result.payload,'Chưa rõ kết quả: abc timeout');assert.equal(x.result.options[0].value,'abc');assert.equal(x.result.options[0].label,'abc (timeout, 10s)');});
test('all nodes outside declared delta are byte-identical serialized objects',()=>{const changes=new Set(['text-event','text-status','fn-resolve-options']); const additions=new Set(['inject-hist-vn-today','fn-hist-vn-today']);assert.equal(candidate.length,base.length+additions.size);assert.equal(new Set(candidate.map(n=>n.id)).size,candidate.length); for(const n of base){const c=get(candidate,n.id);if(!changes.has(n.id)) assert.equal(JSON.stringify(c),JSON.stringify(n),n.id); else assert.notEqual(JSON.stringify(c),JSON.stringify(n),n.id);}for(const n of candidate)assert.ok(base.some(b=>b.id===n.id)||additions.has(n.id),n.id);});
console.log(`TOTAL: ${passed}/${cases.length+12} PASS`);
