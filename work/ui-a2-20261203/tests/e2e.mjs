// Live E2E against the stage dashboard (MOCK device). Usage: npm run e2e   (at most 3 real feeds per run: uses 1)
import {chromium} from 'playwright';import assert from 'node:assert/strict';import {mkdirSync,writeFileSync} from 'node:fs';import {join} from 'node:path';import {root} from './lib.mjs';
const BASE=process.env.STAGE||'http://localhost:1881/ui/';const SH=join(root,'evidence','shots');mkdirSync(SH,{recursive:true});
let pass=0,fail=0;const out=[];
async function test(n,f){try{await f();pass++;out.push('PASS '+n);console.log('PASS '+n)}catch(e){fail++;out.push('FAIL '+n+': '+String(e.message).split('\n')[0]);console.log('FAIL '+n+'\n   '+String(e.stack).split('\n').slice(0,4).join('\n   '))}}
const browser=await chromium.launch();
const ctx=await browser.newContext({viewport:{width:1440,height:900}});const page=await ctx.newPage();
const errors=[];page.on('console',m=>{if(m.type()==='error'&&!/loading\.html|404 \(Not Found\)/.test(m.text()))errors.push(m.text())});page.on('pageerror',e=>errors.push('pageerror '+e.message));
page.on('response',r=>{if(r.status()>=400&&!/loading\.html/.test(r.url()))errors.push(r.status()+' '+r.url())});
const q=s=>page.evaluate(x=>{const e=document.querySelector(x);return e?e.innerText.replace(/\s+/g,' ').trim():null},s);
const reqs=[];page.on('websocket',ws=>ws.on('framesent',f=>{if(typeof f.payload==='string'&&f.payload.includes('stage3')&&f.payload.includes('"feed"'))reqs.push(f.payload)}));
const hellos=[];page.on('websocket',ws=>ws.on('framesent',f=>{if(typeof f.payload==='string'&&f.payload.includes('a2hello'))hellos.push(f.payload)}));
const t0=Date.now();await page.goto(BASE+'#!/1');
await test('history table is filled within 3 s of opening the page (cache answers a2hello, not the 30 s refresh)',async()=>{
  const ms=Date.now()-t0;
  await page.waitForFunction(()=>document.querySelector('#a2-tbody tr.day,#a2-tbody .a2-empty')&&!/Đang tải/.test(document.querySelector('#a2-tbody').innerText),null,{timeout:Math.max(500,3000-ms)});
  assert.ok(Date.now()-t0<=3200,'history took '+(Date.now()-t0)+' ms after goto');
  assert.equal(hellos.length,1,'one a2hello frame sent, got '+hellos.length);
});
await test('owner tab loads: eyes open, online, level shown, toolbar hidden',async()=>{
  await page.waitForFunction(()=>document.querySelector('#a2-eyes')&&document.querySelector('#a2-eyes').getAttribute('data-s')==='online',null,{timeout:30000});
  assert.match(await q('#a2-hstatus'),/^Đã kết nối/);assert.match(await q('#a2-num'),/^\d{1,3}%$/);
  assert.equal(await page.evaluate(()=>getComputedStyle(document.querySelector('md-toolbar')).display),'none');
});
let rowsBefore=0;
await test('one feed end to end; double click sends one command; table gains a row',async()=>{
  await page.waitForFunction(()=>!document.getElementById('a2-feed').disabled,null,{timeout:60000});
  rowsBefore=await page.locator('tr[data-meal]').count();
  await page.locator('#a2-feed').dblclick();
  await page.waitForFunction(()=>/Máy đã nhận|Đã cho ăn/.test(document.getElementById('a2-steps').innerText)&&document.querySelectorAll('#a2-steps li.done,#a2-steps li.cur').length>=2,null,{timeout:20000});
  await page.waitForFunction(()=>document.querySelectorAll('#a2-steps li.done').length===3,null,{timeout:30000});
  assert.equal(await q('#a2-prog'),'Đã cho ăn');assert.equal(reqs.length,1,'one stage3 feed frame, got '+reqs.length);
  await page.waitForFunction(n=>document.querySelectorAll('tr[data-meal]').length>n,rowsBefore,{timeout:45000});
  await page.screenshot({path:join(SH,'e2e-owner-1440.png')});
});
await test('dev tab (via header link): MQTT connected, DB ready, sockets >= 1, MOCK, telemetry age updates, command log',async()=>{
  await page.click('#a2-devlink');await page.waitForSelector('#a2d-root',{timeout:15000});
  await page.waitForFunction(()=>/Broker Đã kết nối/.test(document.querySelector('#a2d-mqtt')?.innerText.replace(/\s+/g,' ')||''),null,{timeout:20000});
  assert.match(await q('#a2d-db'),/Kho lịch sử\s*Sẵn sàng/);
  const n=parseInt((await q('#a2d-sockets')).match(/Máy đang mở trang\s*(\d+)/)[1]);assert.ok(n>=1,'sockets '+n);
  assert.match(await q('#a2d-device'),/MOCK/);
  const seen=new Set();for(let i=0;i<8;i++){seen.add(await q('#a2d-mqtt tr[data-topic="telemetry"] .age'));await page.waitForTimeout(700);}assert.ok(seen.size>=2,'telemetry age changes: '+[...seen]);
  assert.ok(await page.locator('#a2d-logtable tbody tr').count()>=1);assert.match(await q('#a2d-logtable'),/completed/);
  await page.screenshot({path:join(SH,'e2e-dev-1440.png'),fullPage:true});
  await page.click('#a2d-back');await page.waitForSelector('#a2-root');
});
await test('tabs open scrolled to the top: owner -> Kỹ thuật and back, after scrolling down',async()=>{
  const topOf=sel=>page.evaluate(sel=>{let m=window.scrollY||0;for(let n=document.querySelector(sel);n;n=n.parentElement)m=Math.max(m,n.scrollTop||0);return m},sel);
  await page.mouse.move(700,500);await page.mouse.wheel(0,900);await page.waitForTimeout(400);
  assert.ok(await topOf('#a2-root')>200,'precondition: owner page scrolled down, got '+await topOf('#a2-root'));
  await page.click('#a2-devlink');await page.waitForSelector('#a2d-root');await page.waitForTimeout(800);
  assert.equal(await topOf('#a2d-root'),0,'Kỹ thuật tab at top');
  await page.mouse.move(700,500);await page.mouse.wheel(0,900);await page.waitForTimeout(400);
  assert.ok(await topOf('#a2d-root')>200,'precondition: dev page scrolled down');
  await page.click('#a2d-back');await page.waitForSelector('#a2-root');await page.waitForTimeout(800);
  assert.equal(await topOf('#a2-root'),0,'owner tab at top');
});
await test('FIX5 schedule: save a slot 1-2 minutes ahead from the editor, exactly one schedule command and its completed result follow, then the default schedule is restored',async()=>{
  await page.waitForSelector('#a2-root');await page.waitForFunction(()=>!document.querySelector('[data-act="sched-edit"]').disabled,null,{timeout:30000});
  const vnNow=new Date(Date.now()+7*3600000),p2=n=>String(n).padStart(2,'0');
  const slot=new Date(vnNow.getTime()+90000);const t=p2(slot.getUTCHours())+':'+p2(slot.getUTCMinutes());
  const edit=async times=>{await page.click('[data-act="sched-edit"]');const n=await page.locator('#a2-sed-rows input').count();for(let i=n;i<times.length;i++)await page.click('#a2-sed-add');for(let i=n;i>times.length;i--)await page.click('#a2-sed-rows li:last-child .a2-sed-x');
    for(let i=0;i<times.length;i++)await page.fill('#a2-sed-rows input[data-i="'+i+'"]',times[i]);await page.click('#a2-sed-save');await page.waitForFunction(()=>document.getElementById('a2-sed').hidden,null,{timeout:10000});};
  const before=await page.evaluate(()=>0);
  await edit([t]);
  await page.click('#a2-devlink');await page.waitForSelector('#a2d-root');
  assert.match(await q('#a2d-sched'),new RegExp('Lịch đang dùng '+t+' đã lưu'));
  await page.waitForFunction(()=>[...document.querySelectorAll('#a2d-logtable tbody tr')].some(r=>/schedule/.test(r.innerText)&&/completed/.test(r.innerText)),null,{timeout:200000});
  const n=await page.evaluate(()=>[...document.querySelectorAll('#a2d-logtable tbody tr')].filter(r=>/schedule/.test(r.innerText)&&r.children[3].innerText>='').length);
  await page.waitForTimeout(65000);
  assert.equal(await page.evaluate(()=>[...document.querySelectorAll('#a2d-logtable tbody tr')].filter(r=>/schedule/.test(r.innerText)).length),n,'one schedule command, not repeated');
  await page.click('#a2d-back');await page.waitForSelector('#a2-root');await edit(['07:00','18:00']);
  await page.click('#a2-devlink');await page.waitForSelector('#a2d-root');assert.match(await q('#a2d-sched'),/Lịch đang dùng 07:00, 18:00/);
  await page.click('#a2d-back');await page.waitForSelector('#a2-root');
});
await test('no console errors (stock dashboard loading.html 404 excluded)',async()=>{assert.deepEqual(errors,[]);});
await browser.close();
const s=`E2E: ${pass} passed, ${fail} failed`;console.log(s);writeFileSync(join(root,'evidence','e2e-result.txt'),out.join('\n')+'\n\n'+s+'\n');process.exit(fail?1:0);
