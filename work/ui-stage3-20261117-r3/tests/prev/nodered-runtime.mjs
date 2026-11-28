// S3-R2 in the real Node-RED 5.0.8 function-node runtime (offline, no HTTP listener, no MQTT).
// Loads s3-dispatch, fn-build-cmd (func byte-identical to base) and s3-correlate from flows-stage3.json
// into node-red-node-test-helper, with helper nodes standing in for out-cmd, Telegram replies and the template.
// Node-RED and the helper are the copies already installed in work/history-s3b2-20261026/node_modules.
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';import {createRequire} from 'node:module';import {dirname,resolve,join} from 'node:path';import {fileURLToPath} from 'node:url';import assert from 'node:assert/strict';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const NR_DIR=resolve(root,'../history-s3b2-20261026');
const req=createRequire(join(NR_DIR,'package.json'));
const cwd=process.cwd();process.chdir(NR_DIR);const helper=req('node-red-node-test-helper');process.chdir(cwd);const functionNode=req('@node-red/nodes/core/function/10-function.js');
const nrVersion=JSON.parse(readFileSync(req.resolve('node-red/package.json'),'utf8')).version;
const candidate=JSON.parse(readFileSync(resolve(root,'flows-stage3.json'),'utf8')),base=JSON.parse(readFileSync(resolve(root,'source-flow.json'),'utf8'));
const by=Object.fromEntries(candidate.map(n=>[n.id,n])),old=Object.fromEntries(base.map(n=>[n.id,n]));
const userDir=mkdtempSync(join(process.env.TMPDIR||'/tmp','s3r2-nr-'));
helper.init(req.resolve('node-red'),{userDir,httpAdminRoot:false,httpNodeRoot:false,logging:{console:{level:'off'}}});
let pass=0,fail=0;async function check(name,fn){try{await fn();console.log('PASS '+name);pass++}catch(e){console.log('FAIL '+name+': '+(e.stack||e));fail++}}
const Z='7f3a1b2c9d4e5f61';
function flow(){
  const pick=id=>Object.assign({},JSON.parse(JSON.stringify(by[id])),{z:Z});
  const d=pick('s3-dispatch');d.wires=[['fn-build-cmd','cap-tobuild'],['cap-resolve'],['cap-range'],[]];
  const b=pick('fn-build-cmd');assert.deepEqual(b.wires[2],['dbg-cmd','s3-correlate']);b.wires=[['cap-out'],[],['s3-correlate'],['cap-blocked'],['cap-pending']];
  const c=pick('s3-correlate');c.wires=[['cap-ui']];
  return [{id:Z,type:'tab',label:'MyPet'},d,b,c,...['cap-tobuild','cap-resolve','cap-range','cap-out','cap-blocked','cap-pending','cap-ui'].map(id=>({id,type:'helper',z:Z}))];
}
function collect(n){const a=[];n.on('input',m=>a.push(m));return a;}
const settle=()=>new Promise(r=>setTimeout(r,60));
async function session(fn){
  await helper.load(functionNode,flow());
  const g=id=>helper.getNode(id);const ctx=g('fn-build-cmd').context().flow;
  const now=Date.now();ctx.set('lastStatus',{at:now,state:'online'});ctx.set('lastTelemetry',{at:now,live:true,data:{sensorValid:true,levelPct:50,state:'IDLE'}});
  const cap={};for(const id of ['cap-tobuild','cap-out','cap-blocked','cap-pending','cap-ui'])cap[id]=collect(g(id));
  try{await fn(g,ctx,cap);}finally{await helper.unload();}
}
const strip=m=>{const o=Object.assign({},m);delete o._msgid;return o;};
await check('runtime is Node-RED '+nrVersion+' (production reports 5.0.8)',()=>assert.equal(nrVersion,'5.0.8'));
await check('click: message into fn-build-cmd equals base btn-feed fields; requestId returned to the same token and socket',()=>session(async(g,ctx,cap)=>{
  g('s3-dispatch').receive({stage3:'feed',token:'cAAAA1111bbbb',socketid:'sock-1'});await settle();
  assert.equal(cap['cap-tobuild'].length,1);assert.deepEqual(strip(cap['cap-tobuild'][0]),{topic:old['btn-feed'].topic,payload:old['btn-feed'].payload});
  assert.equal(cap['cap-out'].length,1);const cmd=cap['cap-out'][0].payload;assert.equal(cmd.action,'feed');assert.equal(cmd.source,'manual');
  assert.equal(cap['cap-ui'].length,1);assert.deepEqual(JSON.parse(JSON.stringify(cap['cap-ui'][0].s3feed)),{token:'cAAAA1111bbbb',requestId:cmd.requestId});assert.equal(cap['cap-ui'][0].socketid,'sock-1');
  assert.equal(JSON.stringify(ctx.get('s3FeedTokens')),'{}','token entry consumed');
}));
await check('concurrent Telegram feed first: Telegram is ignored, the click gets its own block reason',()=>session(async(g,ctx,cap)=>{
  g('fn-build-cmd').receive({payload:'manual',telegram:{chatId:'redacted'}});
  g('s3-dispatch').receive({stage3:'feed',token:'cBBBB2222cccc',socketid:'sock-2'});await settle();
  assert.equal(cap['cap-out'].length,1,'only the Telegram command was issued');
  assert.equal(cap['cap-ui'].length,1);const f=cap['cap-ui'][0].s3feed;assert.equal(f.token,'cBBBB2222cccc');assert.equal(f.blocked,true);assert.equal(f.requestId,undefined);
  assert.match(f.reason,/^Co 1 lenh chua co phan hoi/);assert.equal(f.message,'Máy đang làm một lần cho ăn khác. Chờ xong rồi thử lại.');
}));
await check('click first, Telegram second: click keeps its requestId, Telegram block never reaches the page',()=>session(async(g,ctx,cap)=>{
  g('s3-dispatch').receive({stage3:'feed',token:'cCCCC3333dddd'});await settle();g('fn-build-cmd').receive({payload:'manual',telegram:{chatId:'redacted'}});await settle();
  assert.equal(cap['cap-out'].length,1);assert.equal(cap['cap-blocked'].filter(m=>m.payload).length,1,'Telegram was blocked');assert.equal(cap['cap-blocked'].filter(m=>m.payload)[0].telegram.chatId,'redacted');assert.equal(cap['cap-ui'].length,1);
  assert.deepEqual(JSON.parse(JSON.stringify(cap['cap-ui'][0].s3feed)),{token:'cCCCC3333dddd',requestId:cap['cap-out'][0].payload.requestId});
}));
await check('two dashboard clients in the same tick: each token gets its own outcome',()=>session(async(g,ctx,cap)=>{
  g('s3-dispatch').receive({stage3:'feed',token:'cDDDD4444eeee',socketid:'a'});g('s3-dispatch').receive({stage3:'feed',token:'cEEEE5555ffff',socketid:'b'});await settle();
  assert.equal(cap['cap-out'].length,1);const ui=Object.fromEntries(cap['cap-ui'].map(m=>[m.s3feed.token,m]));
  assert.equal(ui.cDDDD4444eeee.s3feed.requestId,cap['cap-out'][0].payload.requestId);assert.equal(ui.cDDDD4444eeee.socketid,'a');
  assert.equal(ui.cEEEE5555ffff.s3feed.blocked,true);assert.equal(ui.cEEEE5555ffff.socketid,'b');
}));
await check('schedule and test-schedule messages produce nothing for the page',()=>session(async(g,ctx,cap)=>{
  g('fn-build-cmd').receive({payload:'schedule'});g('s3-dispatch').receive({stage3:'test'});await settle();
  assert.equal(cap['cap-ui'].length,0);assert.deepEqual(strip(cap['cap-tobuild'][0]),{topic:old['btn-testsched'].topic,payload:old['btn-testsched'].payload});
}));
await check('offline click is blocked in fn-build-cmd and the page is told why',()=>session(async(g,ctx,cap)=>{
  ctx.set('lastStatus',{at:Date.now(),state:'offline'});g('s3-dispatch').receive({stage3:'feed',token:'cFFFF6666gggg'});await settle();
  assert.equal(cap['cap-out'].length,0);assert.equal(cap['cap-ui'][0].s3feed.message,'Máy đang mất kết nối nên chưa cho ăn được.');
}));
await check('invalid token: command path unchanged, nothing stored, nothing returned',()=>session(async(g,ctx,cap)=>{
  g('s3-dispatch').receive({stage3:'feed',token:'bad token!'});await settle();
  assert.deepEqual(strip(cap['cap-tobuild'][0]),{topic:'source',payload:'manual'});assert.equal(cap['cap-out'].length,1);assert.equal(cap['cap-ui'].length,0);
}));
rmSync(userDir,{recursive:true,force:true});
console.log(`NODE-RED RUNTIME: ${pass} PASS / ${fail} FAIL`);if(fail)process.exitCode=1;
process.exit(process.exitCode||0);
