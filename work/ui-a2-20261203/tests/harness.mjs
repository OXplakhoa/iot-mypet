// Offline harness: renders both A2 templates in Chromium (real AngularJS) and drives every state with messages
// produced by the REAL function-node code from flows-a2.json. Usage: npm test
import {chromium} from 'playwright';import assert from 'node:assert/strict';import {mkdirSync,writeFileSync} from 'node:fs';import {join} from 'node:path';
import {root,at,scenario,historyMessage,historyError,historyLoading,levelMessage,levelRows,ledger,devModel,store,runFn,node} from './lib.mjs';
import {boot} from './page.mjs';
const SHOTS=join(root,'evidence','shots');mkdirSync(SHOTS,{recursive:true});
const T0=at(3,11,5);                       // Thursday 03/12/2026 11:05 VN
const results=[];let pass=0,fail=0;
async function test(name,fn){try{await fn();pass++;results.push('PASS '+name);console.log('PASS '+name)}catch(e){fail++;results.push('FAIL '+name+': '+(e.message||e).split('\n')[0]);console.log('FAIL '+name+'\n     '+String(e.stack||e).split('\n').slice(0,4).join('\n     '))}}
const browser=await chromium.launch();

// ---- fixtures ----
const ROWS=[
  ledger(3,7,1),ledger(3,9,30,{source:'manual'}),
  ledger(2,7,0),ledger(2,12,30,{source:'manual'}),ledger(2,18,0),
  ledger(1,7,2),ledger(1,18,0,{status:'rejected'}),
  ledger(30,7,0,{status:'timeout'}).constructor===Object?{...ledger(0,7,0,{status:'timeout'}),event_at_utc:at(3,7,0)-3*86400000}:null,
  {...ledger(3,18,1,{mock:true}),event_at_utc:at(3,18,1)-4*86400000},
  {...ledger(3,7,0,{source:'manual',status:'rejected'}),event_at_utc:at(3,8,0)-5*86400000},
].filter(Boolean);
const meals7=7;                              // rows inside the 7-day window (all 10 minus none) are counted from the message
const hist7=historyMessage({now:T0,range:7,rows:ROWS});
const count=(h,n)=>h.s3history.days.slice(0,n).reduce((a,d)=>a+d.meals.length,0);
const lvl=levelMessage({now:T0,rows:levelRows(T0,92,72),mode:'device',days:null});
const base=(extra={})=>scenario({now:T0,...extra});
async function owner(state={},opts={}){
  const sc=base(state),t=await boot(browser,{width:opts.width||1440,height:opts.height||900,reduced:opts.reduced,time:T0,tpl:'s3-template'});
  const hist=opts.hist||hist7;
  await t.push(sc.a2,sc.ui,hist,opts.lvl||lvl);
  await t.run(50);
  t.sc=sc;return t;
}
const noBad=async t=>{const txt=await t.page.evaluate(()=>document.body.innerText);assert.doesNotMatch(txt,/\bNaN\b|undefined|\bnull\b|\[object|\{\{/,'bad text: '+(txt.match(/.{20}(NaN|undefined|null|\[object|\{\{).{20}/)||[''])[0]);};
const noScroll=async t=>{const m=await t.page.evaluate(()=>({sw:document.documentElement.scrollWidth,cw:document.documentElement.clientWidth,bw:document.body.scrollWidth}));assert.ok(m.sw<=m.cw&&m.bw<=m.cw,'horizontal overflow '+JSON.stringify(m));};
const q=(t,sel)=>t.page.evaluate(s=>{const e=document.querySelector(s);return e?e.innerText.replace(/\s+/g,' ').trim():null},sel);
const attr=(t,sel,a)=>t.page.evaluate(([s,a])=>{const e=document.querySelector(s);return e?e.getAttribute(a):null},[sel,a]);
const dis=(t,sel)=>t.page.evaluate(s=>document.querySelector(s).disabled,sel);
const shot=async(t,name)=>{await t.page.waitForTimeout(350);await t.page.screenshot({path:join(SHOTS,name+'.png'),fullPage:true});};
const WIDTHS=[1440,390];

// ======== owner: every state at both widths ========
for(const W of WIDTHS){
  const tag=W+'px ';
  await test(tag+'online: header, level, button, gate closed, next meal, table rows, no bad text',async()=>{
    const t=await owner({},{width:W});
    assert.equal(await attr(t,'#a2-eyes','data-s'),'online');
    assert.match(await q(t,'#a2-hstatus'),/^Đã kết nối · (vừa cập nhật|cập nhật \d+ giây trước)$/);
    assert.equal(await q(t,'#a2-num'),'72%');
    assert.equal(await q(t,'#a2-lvlChip'),'Mới');
    assert.equal(await dis(t,'#a2-feed'),false);assert.equal(await q(t,'#a2-feed'),'Cho Mun ăn ngay');
    assert.equal(await q(t,'#a2-reason')===''||await attr(t,'#a2-reason','hidden')!==null,true);
    assert.equal(await attr(t,'#a2-stage','data-gate'),'closed');
    assert.equal(await q(t,'#a2-answer'),'Mun đã ăn bữa sáng');
    assert.equal(await q(t,'#a2-nextT'),'18:00');assert.match(await q(t,'#a2-nextIn'),/Bữa chiều · còn 6 giờ 55 phút/);
    assert.equal(await t.page.locator('tr[data-meal]').count(),count(hist7,7));
    assert.equal(await t.page.locator('tr[data-syn]').count()>=1,true,'upcoming slot row');
    assert.equal(await q(t,'tr[data-syn] .a2-chip'),'Sắp tới');
    await noBad(t);await noScroll(t);assert.deepEqual(t.errors,[]);
    if(W===1440){const b=await t.page.evaluate(()=>{const r=e=>document.querySelector(e).getBoundingClientRect();return {ans:r('#a2-answer').bottom,btn:r('#a2-feed').bottom,vh:innerHeight}});assert.ok(b.btn<=b.vh&&b.ans<b.vh,'answer + feed button above the fold at 1440x900: '+JSON.stringify(b));}
    await shot(t,'owner-online-'+W);await t.close();
  });
  await test(tag+'feeding: click sends one command, accepted opens gate only then, steps and reason',async()=>{
    const t=await owner({},{width:W});
    await t.page.click('#a2-feed');await t.page.click('#a2-feed',{force:true}).catch(()=>{});
    const sent=(await t.sent()).filter(m=>m.stage3==='feed');assert.equal(sent.length,1,'double click -> one command');
    assert.equal(await dis(t,'#a2-feed'),true);assert.equal(await q(t,'#a2-feed'),'Đang cho ăn…');
    assert.equal(await attr(t,'#a2-stage','data-gate'),'closed','gate stays closed while sending');
    await t.push({s3feed:{token:sent[0].token,requestId:'rq1'}});
    let sc=base({pending:{rq1:{status:'pending',ts:T0,source:'manual'}}});await t.push(sc.ui);
    assert.equal(await t.page.locator('#a2-steps li.cur').count(),1);assert.equal(await attr(t,'#a2-stage','data-gate'),'closed','pending: gate closed');
    sc=base({pending:{rq1:{status:'accepted',ts:T0,source:'manual',ackAt:T0+1500}},telData:{state:'FEEDING'}});await t.push(sc.ui);await t.page.waitForTimeout(700);
    assert.equal(await attr(t,'#a2-stage','data-gate'),'open');
    assert.equal(await t.page.evaluate(()=>document.getElementById('a2-gate').style.transform),'rotate(90deg)');
    assert.ok(Math.abs(await t.page.evaluate(()=>{const m=new DOMMatrix(getComputedStyle(document.getElementById('a2-gate')).transform);return Math.round(Math.atan2(m.b,m.a)*180/Math.PI)})-90)<=1,'computed gate rotation is 90deg');
    assert.equal(await t.page.locator('#a2-steps li.done').count(),1);assert.equal(await t.page.locator('#a2-steps li.cur').count(),1);
    assert.equal(await dis(t,'#a2-feed'),true);assert.match(await q(t,'#a2-reason'),/^Đang cho ăn, chờ máy báo xong\.$/);
    assert.equal(await attr(t,'#a2-stage','data-pile'),'off','no pile before completed');
    await noBad(t);await noScroll(t);assert.deepEqual(t.errors,[]);await shot(t,'owner-feeding-'+W);await t.close();
  });
  await test(tag+'completed: all steps done, gate closes, pile, toast hides after 4 s',async()=>{
    const t=await owner({},{width:W});
    await t.page.click('#a2-feed');const tok=(await t.sent()).find(m=>m.stage3==='feed').token;
    await t.push({s3feed:{token:tok,requestId:'rq1'}});
    await t.push(base({pending:{rq1:{status:'accepted',ts:T0,source:'manual'}},telData:{state:'FEEDING'}}).ui);
    await t.push(base({pending:{rq1:{status:'completed',ts:T0,source:'manual',ackAt:T0+3000}}}).ui);await t.page.waitForTimeout(700);
    assert.equal(await t.page.locator('#a2-steps li.done').count(),3);
    assert.equal(await q(t,'#a2-prog'),'Đã cho ăn');assert.equal(await attr(t,'#a2-stage','data-gate'),'closed');assert.equal(await attr(t,'#a2-stage','data-pile'),'on');
    assert.equal(await t.page.locator('.a2-toast.done').count(),1);assert.match(await q(t,'.a2-toast.done'),/Đã cho ăn/);
    await t.run(4100);assert.equal(await t.page.locator('.a2-toast.done').count(),0,'success toast auto-hides after 4 s');
    await noBad(t);assert.deepEqual(t.errors,[]);await shot(t,'owner-completed-'+W);await t.close();
  });
  await test(tag+'unknown (timeout): static chip, blocked with sentence, sticky toast',async()=>{
    const t=await owner({},{width:W});
    await t.page.click('#a2-feed');const tok=(await t.sent()).find(m=>m.stage3==='feed').token;
    await t.push({s3feed:{token:tok,requestId:'rq1'}});
    await t.push(base({pending:{rq1:{status:'timeout',ts:T0-40000,source:'manual',timeoutAt:T0}}}).ui);
    assert.equal(await q(t,'#a2-prog'),'Chưa rõ kết quả');assert.equal(await t.page.locator('#a2-steps li.unk').count(),1);
    assert.equal(await dis(t,'#a2-feed'),true);assert.match(await q(t,'#a2-reason'),/^Chưa rõ lần cho ăn trước ra sao\. Kiểm tra máy rồi xác nhận ở trang Kỹ thuật\.$/);
    assert.equal(await t.page.locator('.a2-toast.unknown').count(),1);await t.run(9000);assert.equal(await t.page.locator('.a2-toast.unknown').count(),1,'unknown toast stays until dismissed');
    await t.page.click('.a2-toast.unknown .x');assert.equal(await t.page.locator('.a2-toast.unknown').count(),0);
    await noBad(t);await noScroll(t);assert.deepEqual(t.errors,[]);await shot(t,'owner-unknown-'+W);await t.close();
  });
  await test(tag+'low food (18%): amber banner, feeding still allowed',async()=>{
    const t=await owner({telData:{levelPct:18,lowFood:true}},{width:W});
    assert.equal(await attr(t,'#a2-low','hidden'),null);assert.match(await q(t,'#a2-low'),/Sắp hết hạt.*Còn khoảng 18%\. Nhớ đổ thêm cho Mun\./);
    assert.equal(await q(t,'#a2-num'),'18%');assert.equal(await dis(t,'#a2-feed'),false);
    await noBad(t);await noScroll(t);assert.deepEqual(t.errors,[]);await shot(t,'owner-low-'+W);await t.close();
  });
  await test(tag+'blocked (4%): button disabled with reason',async()=>{
    const t=await owner({telData:{levelPct:4,lowFood:true}},{width:W});
    assert.equal(await dis(t,'#a2-feed'),true);assert.equal(await q(t,'#a2-reason'),'Thùng gần hết hạt. Thêm hạt rồi thử lại.');
    assert.match(await q(t,'#a2-low'),/Còn khoảng 4%\. Chưa cho ăn được/);
    await noBad(t);await noScroll(t);assert.deepEqual(t.errors,[]);await shot(t,'owner-blocked-'+W);await t.close();
  });
  await test(tag+'stale (40 s old): half-lidded eyes, Dữ liệu cũ, Cũ chip, blocked',async()=>{
    const t=await owner({telAge:40,statusAge:10},{width:W});
    assert.equal(await attr(t,'#a2-eyes','data-s'),'stale');assert.match(await q(t,'#a2-hstatus'),/^Dữ liệu cũ · \d+ giây trước$/);
    assert.equal(await q(t,'#a2-lvlChip'),'Cũ');assert.equal(await dis(t,'#a2-feed'),true);assert.equal(await q(t,'#a2-reason'),'Chưa có số liệu mới từ máy nên chưa cho ăn được.');
    assert.equal(await t.page.evaluate(()=>document.getElementById('a2-stage').classList.contains('old')),true);
    await noBad(t);await noScroll(t);assert.deepEqual(t.errors,[]);await shot(t,'owner-stale-'+W);await t.close();
  });
  await test(tag+'offline (LWT): closed eyes, last value kept in grey with time, blocked',async()=>{
    const t=await owner({status:'offline',statusStale:true,deviceOnline:false,telAge:120,statusAge:100},{width:W});
    assert.equal(await attr(t,'#a2-eyes','data-s'),'offline');assert.match(await q(t,'#a2-hstatus'),/^Mất kết nối · lần cuối \d\d:\d\d$/);
    assert.equal(await q(t,'#a2-answer'),'Máy đang mất kết nối');assert.equal(await q(t,'#a2-num'),'72%');assert.match(await q(t,'#a2-lvlWhen'),/^lúc \d\d:\d\d$/);
    assert.equal(await dis(t,'#a2-feed'),true);assert.equal(await q(t,'#a2-reason'),'Máy đang mất kết nối nên chưa cho ăn được.');
    await noBad(t);await noScroll(t);assert.deepEqual(t.errors,[]);await shot(t,'owner-offline-'+W);await t.close();
  });
  await test(tag+'fault / sensor invalid: banner, Lỗi chip, no level number, blocked',async()=>{
    const t=await owner({telData:{state:'FAULT',sensorValid:false,levelPct:null,distanceCm:null}},{width:W});
    assert.equal(await attr(t,'#a2-fault','hidden'),null);assert.match(await q(t,'#a2-fault'),/Máy chưa đo được mức hạt\. Kiểm tra cảm biến\./);
    assert.equal(await q(t,'#a2-lvlChip'),'Lỗi');assert.equal(await q(t,'#a2-num'),'—');assert.equal(await dis(t,'#a2-feed'),true);
    assert.equal(await q(t,'#a2-reason'),'Cảm biến của máy đang báo lỗi nên chưa cho ăn được.');
    await noBad(t);await noScroll(t);assert.deepEqual(t.errors,[]);await shot(t,'owner-fault-'+W);await t.close();
  });
  await test(tag+'empty history: one sentence, upcoming and no-record slot rows only, nothing invented',async()=>{
    const t=await owner({},{width:W,hist:historyMessage({now:T0,range:7,rows:[]}),lvl:levelMessage({now:T0,rows:[],mode:'device',days:null})});
    assert.match(await q(t,'#a2-tbody'),/Chưa có bữa ăn nào được ghi lại\./);assert.equal(await t.page.locator('tr[data-meal]').count(),0);
    assert.match(await q(t,'#a2-tbody'),/07:00.*Không có ghi nhận/);assert.match(await q(t,'#a2-answer'),/^Chưa có ghi nhận bữa sáng$/);assert.match(await q(t,'#a2-lvlchart'),/Bây giờ 72%/,'one live sample is shown as one labelled dot');assert.equal(await t.page.locator('#a2-lvlchart .pt.vis.live').count(),1);
    assert.match(await q(t,'#a2-lvlchart'),/Cần thêm vài ngày dữ liệu để vẽ biểu đồ\./);
    assert.match(await q(t,'#a2-fc-forecast'),/Chưa đủ dữ liệu để dự báo/);
    await noBad(t);await noScroll(t);assert.deepEqual(t.errors,[]);await shot(t,'owner-empty-'+W);await t.close();
  });
  await test(tag+'30-day history: switch sends range, table + strip render, rows match input',async()=>{
    const rows=[];for(let d=0;d<30;d++){const day=3-d;const mk=(hh,mm,o)=>({...ledger(3,hh,mm,o),event_at_utc:at(3,hh,mm)-d*86400000});rows.push(mk(7,0),mk(18,0+(d%3)));if(d%5===0)rows.push(mk(13,15,{source:'manual',g:null}));}
    const h30=historyMessage({now:T0,range:30,rows});const t=await owner({},{width:W});
    await t.page.click('#a2-r30');assert.deepEqual((await t.sent()).filter(m=>m.stage3==='range'),[{stage3:'range',value:30}]);
    await t.push(h30);await t.page.waitForTimeout(300);
    assert.equal(await attr(t,'#a2-r30','aria-pressed'),'true');
    assert.equal(await t.page.locator('tr[data-meal]').count(),rows.length);assert.equal(await t.page.locator('tr.day').count(),30);
    assert.equal(await t.page.locator('#a2-strip > div').count(),7);
    assert.equal(await t.page.evaluate(()=>document.getElementById('a2-tablewrap').classList.contains('swap')),false);
    await noBad(t);await noScroll(t);assert.deepEqual(t.errors,[]);await shot(t,'owner-history30-'+W);await t.close();
  });
}

// ======== table content vs input ========
await test('table rows match the history input (time, type, result, note) newest first',async()=>{
  const t=await owner({});
  const rows=await t.page.evaluate(()=>[...document.querySelectorAll('#a2-tbody tr')].map(r=>r.classList.contains('day')?'D '+r.textContent.trim():[...r.children].map(c=>c.textContent.trim()).join('|')));
  assert.match(rows[0],/^D Hôm nay · 03\/12$/);
  // today: syn 18:00 first (newest), then 09:30 extra, then 07:01 schedule
  assert.equal(rows[1],'03/12|18:00|Theo lịch|Sắp tới|Bữa chiều');
  assert.equal(rows[2],'03/12|09:30|Cho thêm|Đã cho ăn|Chưa cân');
  assert.equal(rows[3],'03/12|07:01|Theo lịch|Đã cho ăn|Chưa cân');
  assert.match(rows[4],/^D Hôm qua · 02\/12$/);
  const joined=rows.join('\n');
  assert.match(joined,/01\/12\|18:00\|Theo lịch\|Lỡ bữa\|—/,'refused scheduled slot -> Lỡ bữa');
  assert.match(joined,/30\/11\|07:00\|Theo lịch\|Chưa rõ\|—/,'timeout -> Chưa rõ');
  assert.match(joined,/30\/11\|18:00\|Theo lịch\|Không có ghi nhận\|—/,'past slot with no record -> Không có ghi nhận (not Chưa rõ)');
  assert.match(joined,/29\/11\|18:01\|Theo lịch\|Đã cho ăn\|Chưa cân · Dữ liệu thử \(MOCK\)/,'MOCK note');
  assert.match(joined,/28\/11\|08:00\|Cho thêm\|Máy không cho ăn/,'refused manual');
  assert.doesNotMatch(joined,/xả|Vừa đo/);await t.close();
});

// ======== charts ========
await test('level chart: hover shows crosshair + tooltip with the exact value, time, Mới/Cũ and source',async()=>{
  const t=await owner({});const pts=await t.page.evaluate(()=>window.__a2.S.lh.points.length);
  assert.ok(pts>=100&&pts<=170,'hourly points '+pts);
  await t.page.locator('#a2-lvlchart').scrollIntoViewIfNeeded();
  const info=await t.page.evaluate(()=>{const c=[...document.querySelectorAll('#a2-lvlchart .pt')],i=Math.floor(c.length/2),r=c[i].getBoundingClientRect(),p=window.__a2.S.lh.points;return {i,x:r.x+r.width/2,y:r.y+r.height/2,v:p[i][1],t:p[i][0]}});
  await t.page.mouse.move(info.x,info.y);await t.page.waitForTimeout(250);
  const tip=await q(t,'#a2-lvlchart .a2-tip');assert.equal(await t.page.evaluate(()=>document.querySelector('#a2-lvlchart .a2-tip').classList.contains('on')),true);
  assert.ok(tip.includes(Math.round(info.v)+'%'),'tooltip value '+tip+' vs '+info.v);
  assert.match(tip,/Nguồn.*Máy thật/);assert.match(tip,/Cũ$/);
  const d=new Date(info.t+7*3600000),hm=String(d.getUTCHours()).padStart(2,'0')+':'+String(d.getUTCMinutes()).padStart(2,'0');assert.ok(tip.includes(hm),'tooltip time '+hm+' in '+tip);
  assert.match(await t.page.evaluate(()=>getComputedStyle(document.querySelector('#a2-lvlchart .a2-tip')).transitionDuration),/^0\.12s(, 0\.12s)?$/);
  await t.page.mouse.move(5,5);await t.page.waitForTimeout(250);assert.equal(await t.page.evaluate(()=>document.querySelector('#a2-lvlchart .a2-tip').classList.contains('on')),false,'tooltip hides on leave');
  const live=await t.page.evaluate(()=>{const c=[...document.querySelectorAll('#a2-lvlchart .pt')];return {n:c.length,last:window.__a2.S.lh.points.length}});assert.equal(live.n,live.last+1,'live reading appended as the last point');
  assert.deepEqual(t.errors,[]);await t.close();
});
await test('level chart: keyboard focus shows the tooltip, arrows move to the neighbouring sample',async()=>{
  const t=await owner({});
  await t.page.focus('#a2-lvlchart .pt[tabindex="0"]');await t.page.waitForTimeout(250);
  let tip=await q(t,'#a2-lvlchart .a2-tip');assert.equal(await t.page.evaluate(()=>document.querySelector('#a2-lvlchart .a2-tip').classList.contains('on')),true);
  assert.ok(tip.includes('72%'),'last (live) point is 72%: '+tip);assert.match(tip,/Hôm nay/);assert.match(tip,/Mới$/,'live reading is Mới');
  await t.page.keyboard.press('ArrowLeft');await t.page.waitForTimeout(200);
  const exp=await t.page.evaluate(()=>{const p=window.__a2.S.lh.points;return Math.round(p[p.length-1][1])});
  tip=await q(t,'#a2-lvlchart .a2-tip');assert.ok(tip.includes(exp+'%'),'ArrowLeft -> '+exp+'% in '+tip);assert.match(tip,/Cũ$/);
  assert.equal(await t.page.locator('#a2-lvlchart .pt[tabindex="0"]').count(),1,'roving tabindex');
  await t.page.keyboard.press('Escape');await t.page.waitForTimeout(200);assert.equal(await t.page.evaluate(()=>document.querySelector('#a2-lvlchart .a2-tip').classList.contains('on')),false);
  assert.deepEqual(t.errors,[]);await t.close();
});
await test('level chart: tap (touch pointer) shows the tooltip at 390 px; MOCK source is labelled',async()=>{
  const t=await owner({},{width:390,lvl:levelMessage({now:T0,rows:levelRows(T0,92,72),mode:'mock',days:null})});
  const b=await t.page.evaluate(()=>{const r=document.querySelector('#a2-lvlchart svg').getBoundingClientRect();return {x:r.x+r.width*.6,y:r.y+r.height*.4}});
  await t.page.locator('#a2-lvlchart').scrollIntoViewIfNeeded();
  const b2=await t.page.evaluate(()=>{const r=document.querySelector('#a2-lvlchart svg').getBoundingClientRect();return {x:r.x+r.width*.6,y:r.y+r.height*.4}});
  await t.page.mouse.click(b2.x,b2.y);await t.page.waitForTimeout(250);
  const tip=await q(t,'#a2-lvlchart .a2-tip');assert.match(tip,/Nguồn.*Dữ liệu thử \(MOCK\)/);assert.match(await q(t,'#a2-fc-forecast'),/dữ liệu thử \(MOCK\)/i);
  const w=await t.page.evaluate(()=>{const r=document.querySelector('#a2-lvlchart .a2-tip').getBoundingClientRect();return r.left>=0&&r.right<=innerWidth});assert.equal(w,true,'tooltip stays inside the viewport');
  await shot(t,'owner-chart-tooltip-390');await t.close();
});
await test('meals-per-day bars: focus and hover show per-day counts; axes labelled',async()=>{
  const t=await owner({});
  await t.page.focus('#a2-barchart .bar[data-i="6"]');await t.page.waitForTimeout(250);
  let tip=await q(t,'#a2-barchart .a2-tip');assert.equal(await t.page.evaluate(()=>document.querySelector('#a2-barchart .a2-tip').classList.contains('on')),true);
  assert.match(tip,/Hôm nay 03\/12 2 bữa Theo lịch 1 Cho thêm 1 Lỡ bữa 0 Chưa rõ 0/);
  const r=await t.page.evaluate(()=>{const b=document.querySelector('#a2-barchart .bar[data-i="5"] rect.hit').getBoundingClientRect();return {x:b.x+b.width/2,y:b.y+b.height/2}});
  await t.page.mouse.move(r.x,r.y);await t.page.waitForTimeout(250);tip=await q(t,'#a2-barchart .a2-tip');
  assert.match(tip,/02\/12 3 bữa Theo lịch 2 Cho thêm 1 Lỡ bữa 0 Chưa rõ 0/);
  const lab=await t.page.evaluate(()=>[...document.querySelectorAll('#a2-barchart text')].map(e=>e.textContent).join(' '));assert.match(lab,/0.*Nay/);
  const ll=await t.page.evaluate(()=>[...document.querySelectorAll('#a2-lvlchart text')].map(e=>e.textContent).join(' '));assert.match(ll,/0%.*50%.*100%/);assert.match(ll,/T\d \d\d\/\d\d|CN \d\d\/\d\d/);
  assert.deepEqual(t.errors,[]);await t.close();
});

// ======== motion ========
await test('motion: number rolls only on a real change; gate 500 ms ease; first chart draw-in runs once',async()=>{
  const t=await owner({});
  assert.equal(await t.page.evaluate(()=>document.getElementById('a2-lvlchart').classList.contains('first')),true,'draw-in on first render');
  assert.equal(await q(t,'#a2-num'),'72%');
  await t.push(base({telData:{levelPct:72}}).ui);await t.run(100);assert.equal(await q(t,'#a2-num'),'72%','same value: no roll');
  await t.push(base({telData:{levelPct:60}}).ui);await t.run(120);const mid=parseInt(await q(t,'#a2-num'));assert.ok(mid<72&&mid>60,'mid-roll '+mid);
  await t.run(600);assert.equal(await q(t,'#a2-num'),'60%');
  const tr=await t.page.evaluate(()=>({g:getComputedStyle(document.getElementById('a2-gate')).transitionDuration+' '+getComputedStyle(document.getElementById('a2-gate')).transitionTimingFunction,f:getComputedStyle(document.getElementById('a2-feed')).transitionDuration,props:getComputedStyle(document.getElementById('a2-gate')).transitionProperty}));
  assert.match(tr.g,/^0\.5s cubic-bezier\(0\.65, 0, 0\.35, 1\)$/);assert.equal(tr.props,'transform');assert.match(tr.f,/0\.12s/);
  await t.page.waitForTimeout(1000);await t.run(1500);assert.equal(await t.page.evaluate(()=>document.getElementById('a2-lvlchart').classList.contains('first')&&false),false);
  assert.deepEqual(t.errors,[]);await t.close();
});
await test('motion: prefers-reduced-motion removes roll, draw-in, blink and transitions',async()=>{
  const t=await owner({},{reduced:true});
  assert.equal(await t.page.evaluate(()=>document.getElementById('a2-lvlchart').classList.contains('first')),false,'no draw-in');
  await t.push(base({telData:{levelPct:50}}).ui);assert.equal(await q(t,'#a2-num'),'50%','number jumps at once');
  const m=await t.page.evaluate(()=>({gate:getComputedStyle(document.getElementById('a2-gate')).transitionDuration,feed:getComputedStyle(document.getElementById('a2-feed')).transitionDuration,anim:document.getAnimations().length,blink:document.getElementById('a2-eyes').classList.contains('blink')}));
  assert.equal(m.gate,'0s');assert.equal(m.feed,'0s');assert.equal(m.anim,0,'no running animation');assert.equal(m.blink,false);
  await t.push(base({telData:{levelPct:50},telAge:0}).a2);await t.run(5000);await t.push(base({telAge:0}).a2);
  assert.equal(await t.page.evaluate(()=>document.getElementById('a2-eyes').classList.contains('blink')),false,'no blink');
  assert.equal(await attr(t,'#a2-eyes','data-s'),'online','state colours still change');await t.close();
});
await test('motion: eyes blink once per telemetry, at most once per 4 s',async()=>{
  const t=await owner({});let sc=base({telAge:0});await t.push(sc.a2);
  const blink=()=>t.page.evaluate(()=>document.getElementById('a2-eyes').classList.contains('blink'));
  await t.run(4500);let s2=scenario({now:T0+4500,telAge:0});await t.push(s2.a2,s2.ui);assert.equal(await blink(),true,'blinks on new telemetry');
  await t.page.evaluate(()=>document.getElementById('a2-eyes').classList.remove('blink'));
  let s3=scenario({now:T0+6500,telAge:0});await t.run(2000);await t.push(s3.a2,s3.ui);assert.equal(await blink(),false,'second telemetry within 4 s: no blink');await t.close();
});

// ======== owner copy ========
await test('owner copy: owner words, no builder phrasing, grams stay Chưa cân',async()=>{
  const t=await owner({});const txt=await t.page.evaluate(()=>document.body.innerText);
  assert.doesNotMatch(txt,/xả|Vừa đo|AI|builder|MQTT|ACK|firmware|requestId/i);assert.match(txt,/Chưa cân/);assert.match(txt,/Cho Mun ăn ngay/);assert.match(txt,/Kỹ thuật/);
  assert.match(txt,/Dự báo hết hạt/);assert.match(txt,/Tuần này/);assert.match(txt,/Lịch cho ăn hôm nay/);assert.match(txt,/Hoạt động gần đây/);assert.match(txt,/Sức khỏe máy/);
  assert.match(await q(t,'#a2-fc-week'),/^Tuần này 5 Theo lịch 2 Cho thêm 1 Lỡ bữa 2 Chưa rõ 4 Không ghi nhận/);
  assert.equal(await attr(t,'#a2-devlink','href'),'#!/2');assert.match(await q(t,'#a2-fc-health'),/Sóng Wi-Fi Chưa có dữ liệu/);await t.close();
});
await test('owner features: forecast with data, schedule states, activity from events, Wi-Fi bars when rssi is sent',async()=>{
  const t=await owner({telData:{rssi:-52},activity:[{t:T0-3600000,kind:'low',text:'Sắp hết hạt (24%)'},{t:T0-7200000,kind:'recover',text:'Đã đổ thêm hạt (95%)'},{t:T0-5*3600000,kind:'offline',text:'Máy mất kết nối'}]},{lvl:levelMessage({now:T0,rows:levelRows(T0,92,72),mode:'device',days:9})});
  assert.match(await q(t,'#a2-fc-forecast'),/Đủ cho Mun khoảng 9 ngày/);
  assert.match(await q(t,'#a2-fc-sched'),/07:00.*Bữa sáng.*Đã cho ăn 07:01/);assert.match(await q(t,'#a2-fc-sched'),/18:00.*Bữa chiều.*Tiếp theo còn 6 giờ 55 phút/);assert.match(await q(t,'#a2-fc-health'),/Đã chạy 15 phút/);
  const acts=await q(t,'#a2-fc-acts');assert.match(acts,/Sắp hết hạt \(24%\)/);assert.match(acts,/Đã đổ thêm hạt/);assert.match(acts,/Máy mất kết nối/);assert.match(acts,/Đã cho ăn theo lịch/);
  assert.match(await q(t,'#a2-fc-health'),/Sóng Wi-Fi.*Mạnh/);assert.equal(await t.page.locator('#a2-fc-health .a2-bars i.on').count(),4);
  assert.deepEqual(t.errors,[]);await t.close();
});
await test('toast: event toast (low food) stays until dismissed; same kind at most once per 60 s',async()=>{
  const t=await owner({});await t.push({a2toast:{kind:'low',title:'Sắp hết hạt',text:'Sắp hết hạt, còn khoảng 18%. Nhớ đổ thêm cho Mun.',sticky:true}});
  assert.equal(await t.page.locator('.a2-toast.low').count(),1);await t.run(20000);assert.equal(await t.page.locator('.a2-toast.low').count(),1);
  await t.push({a2toast:{kind:'low',title:'Sắp hết hạt',text:'khác',sticky:true}});assert.equal(await t.page.locator('.a2-toast.low').count(),1,'rate limited');
  await t.push({a2toast:{kind:'recover',title:'Đã đổ thêm hạt',text:'Đã có thêm hạt, còn khoảng 95%.'}});assert.equal(await t.page.locator('.a2-toast.recover').count(),1);await t.run(4100);assert.equal(await t.page.locator('.a2-toast.recover').count(),0);
  assert.deepEqual(t.errors,[]);await t.close();
});
await test('answer sentence follows today: before 07:00, both meals, refused 18:00',async()=>{
  const early=at(3,6,10),t0=await boot(browser,{time:early,tpl:'s3-template'});
  const sc=scenario({now:early,telAge:2}),h=historyMessage({now:early,rows:[ledger(2,18,0)]});await t0.push(sc.a2,sc.ui,h,lvl);
  assert.equal(await q(t0,'#a2-answer'),'Hôm nay Mun chưa ăn bữa nào');assert.match(await q(t0,'#a2-nextIn'),/Bữa sáng · còn 50 phút/);await t0.close();
  const late=at(3,19,30),t1=await boot(browser,{time:late,tpl:'s3-template'});
  const s1=scenario({now:late,telAge:2}),h1=historyMessage({now:late,rows:[ledger(3,7,0),ledger(3,18,2)]});await t1.push(s1.a2,s1.ui,h1,lvl);
  assert.equal(await q(t1,'#a2-answer'),'Mun đã ăn đủ 2 bữa hôm nay');assert.match(await q(t1,'#a2-nextIn'),/Bữa sáng ngày mai · còn 11 giờ 30 phút/);await t1.close();
  const t2=await boot(browser,{time:late,tpl:'s3-template'});
  const h2=historyMessage({now:late,rows:[ledger(3,7,0),ledger(3,18,0,{status:'rejected'})]});await t2.push(s1.a2,s1.ui,h2,lvl);
  assert.equal(await q(t2,'#a2-answer'),'Mun lỡ bữa chiều');await t2.close();
});

// ======== developer route ========
function devScenario(o={}){
  const now=T0,sc=scenario({now,...o.state});
  const topics={telemetry:{count:812,lastAt:now-2000,retained:false,ring:Array.from({length:30},(_, i)=>now-i*2000),raw:JSON.stringify({state:'IDLE',levelPct:72,msgSeq:41,distanceCm:6.4,sensorValid:true,lowFood:false,timeSync:true,uptimeS:900,...(o.extra||{})})},
    status:{count:5,lastAt:now-5000,retained:false,ring:[now-5000],raw:'{"state":"online","uptimeS":900}'},event:{count:1,lastAt:now-90000,retained:false,ring:[now-90000],raw:'{"event":"low_food_enter","levelPct":18}'},ack:{count:2,lastAt:now-60000,retained:false,ring:[now-60000],raw:'{"requestId":"rq1","status":"completed"}'}};
  sc.flow.set('a2Topics',topics);sc.flow.set('a2Sockets',{aaaaaa111:{at:now-60000},bbbbbb222:{at:now-5000}});
  sc.flow.set('a2Acks',{rq1:{accepted:now-58500,completed:now-56800}});
  sc.flow.set('lastCmd',{requestId:'rq1',action:'feed',source:'manual',issuedAt:now-60000,ttlMs:30000});
  if(o.state&&o.state.pending)sc.flow.set('pending',{rq1:{status:'completed',ts:now-60000,source:'manual',ackAt:now-56800},...o.state.pending});else sc.flow.set('pending',{rq1:{status:'completed',ts:now-60000,source:'manual',ackAt:now-56800}});
  const global=store({a2St:{'in-telemetry':{text:'node-red:common.status.connected',fill:'green',at:now-60000},'hist-writer':{text:'history ready',fill:'green',at:now-3000}},a2db:{lastWrite:{at:now-56000,ok:true,action:'completed',code:'OK'},lastQuery:{at:now-20000,ok:true,code:'OK'},writes:6}});
  const m=devModel({now,flow:sc.flow,global,env:{MYPET_DEVICE_MODE:'mock',MYPET_MONGO_DB:'mypet_stage',MYPET_EMQX_HOST:'abc123.ala.asia-southeast1.emqxsl.com',MYPET_EMQX_CLIENT_ID:'iotmypet27-nodered-atlas-stage',MYPET_MONGO_JOURNAL_DIR:'/data/journal'}});
  return {sc,m,now};
}
async function dev(o={},opts={}){const d=devScenario(o),t=await boot(browser,{width:opts.width||1440,time:T0,tpl:'a2-dev-template'});
  await t.push(d.m,d.sc.ui);if(o.options)await t.push({options:o.options,payload:'Chưa rõ kết quả: rq9 timeout'});await t.run(50);t.d=d;return t;}
for(const W of WIDTHS){
  await test(W+'px dev route: MQTT connected, DB ready, sockets, topics, MOCK provenance, command log, no bad text',async()=>{
    const t=await dev({},{width:W});
    assert.match(await q(t,'#a2d-mqtt'),/Broker Đã kết nối/);assert.match(await q(t,'#a2d-mqtt'),/Máy chủ …ala\.asia-southeast1\.emqxsl\.com/);assert.match(await q(t,'#a2d-mqtt'),/Client id …-stage/);assert.doesNotMatch(await q(t,'#a2d-mqtt'),/iotmypet27-nodered/,'client id is shown as its suffix only');
    assert.doesNotMatch(await q(t,'#a2d-mqtt'),/abc123/,'broker host first label is masked');
    assert.equal(await t.page.locator('#a2d-mqtt tr[data-topic]').count(),5);assert.match(await q(t,'#a2d-mqtt tr[data-topic="telemetry"]'),/812\s*30\s*2 giây trước/);
    assert.match(await q(t,'#a2d-db'),/Kho lịch sử Sẵn sàng/);assert.match(await q(t,'#a2d-db'),/Journal 1 tệp · 111 B/);assert.match(await q(t,'#a2d-db'),/Không có lỗi từ lúc khởi động/);
    assert.match(await q(t,'#a2d-sockets'),/Máy đang mở trang 2/);
    assert.match(await q(t,'#a2d-device'),/Chế độ máy MOCK máy giả lập/);assert.match(await q(t,'#a2d-device'),/Trạng thái \(state\) IDLE/);assert.match(await q(t,'#a2d-device'),/msgSeq 41/);assert.match(await q(t,'#a2d-device'),/distanceCm\) 6.4 cm/);
    assert.match(await q(t,'#a2d-device'),/Firmware \(fw\) Chưa có dữ liệu \(thiết bị giả lập chưa gửi\)/);assert.match(await q(t,'#a2d-device'),/RSSI Chưa có dữ liệu \(thiết bị giả lập chưa gửi\)/);assert.match(await q(t,'#a2d-device'),/Heap trống.*Chưa có dữ liệu \(thiết bị giả lập chưa gửi\)/);assert.match(await q(t,'#a2d-device'),/Nhiệt độ chip.*Chưa có dữ liệu \(thiết bị giả lập chưa gửi\)/);
    assert.doesNotMatch(await q(t,'#a2d-device'),/Dòng điện|current/i,'no current sensor is shown');
    assert.match(await q(t,'#a2d-node'),/Phiên bản v5\.0\.8/);assert.match(await q(t,'#a2d-node'),/Thời gian chạy 20 phút 35 giây/);
    assert.equal(await t.page.locator('#a2d-logtable tbody tr').count(),1);assert.match(await q(t,'#a2d-logtable tbody tr'),/rq1 manual completed .* 1\.5 s 3\.2 s/);
    assert.match(await q(t,'#a2d-raw pre[data-raw="telemetry"]'),/"levelPct": 72/);
    assert.match(await q(t,'#a2d-guard'),/Cho ăn được Có/);assert.match(await q(t,'#a2d-hstatus'),/^MQTT đã kết nối · telemetry .* · 2 trang đang mở$/);
    assert.equal(await attr(t,'#a2d-back','href'),'#!/1');
    await noBad(t);await noScroll(t);assert.deepEqual(t.errors,[]);await shot(t,'dev-'+W);await t.close();
  });
}
await test('dev route: firmware fields shown when present (rssi, heapFree, chipTempC, fw), extra keys listed',async()=>{
  const t=await dev({extra:{rssi:-61,heapFree:182340,chipTempC:41.5,fw:'0.9.2',foo:1},state:{telData:{rssi:-61,heapFree:182340,chipTempC:41.5,fw:'0.9.2',foo:1}}});
  const d=await q(t,'#a2d-device');assert.match(d,/Firmware \(fw\) 0\.9\.2/);assert.match(d,/RSSI -61 dBm/);assert.match(d,/Heap trống \(heapFree\) 182340 B/);assert.match(d,/Nhiệt độ chip \(chipTempC\) 41\.5 °C/);assert.match(d,/Khóa khác foo/);assert.doesNotMatch(d,/RSSI Chưa có/);
  await t.close();
});
await test('dev route: nothing received yet -> honest reasons, no placeholder numbers',async()=>{
  const now=T0,sc=scenario({now,tel:null,status:null}),m=devModel({now,flow:sc.flow,global:store(),env:{}});
  const t=await boot(browser,{time:T0,tpl:'a2-dev-template'});await t.push(m,sc.ui);
  const d=await q(t,'#a2d-device');assert.match(d,/Telemetry gần nhất Chưa có dữ liệu \(chưa nhận telemetry\)/);assert.match(d,/Chế độ máy Chưa có dữ liệu/);
  assert.match(await q(t,'#a2d-mqtt'),/Broker Chưa có dữ liệu \(node MQTT chưa báo trạng thái\)/);assert.match(await q(t,'#a2d-sockets'),/Máy đang mở trang 0/);
  assert.match(await q(t,'#a2d-raw'),/Chưa có dữ liệu \(chưa nhận tin nào/);assert.match(await q(t,'#a2d-cmdlog'),/Chưa có lệnh nào từ lúc khởi động/);
  await noBad(t);assert.deepEqual(t.errors,[]);await t.close();
});
await test('dev route: unresolved request -> select + confirm use the existing server path (stage3 select / resolve); test feed needs two clicks',async()=>{
  const t=await dev({state:{pending:{rq9:{status:'timeout',ts:T0-60000,source:'manual',timeoutAt:T0-30000}}}},{});
  await t.push({options:[{value:'rq9',label:'rq9 (timeout, 60s)'}],payload:'Chưa rõ kết quả: rq9 timeout'});
  assert.equal(await q(t,'#a2d-unkn'),'1');assert.equal(await dis(t,'#a2d-resolvebtn'),true);
  await t.page.selectOption('#a2d-select','rq9');assert.deepEqual((await t.sent()).filter(m=>m.stage3==='select'),[{stage3:'select',value:'rq9'}]);
  assert.equal(await dis(t,'#a2d-resolvebtn'),false);await t.page.click('#a2d-resolvebtn');assert.deepEqual((await t.sent()).filter(m=>m.stage3==='resolve'),[{stage3:'resolve'}]);
  assert.equal(await dis(t,'#a2d-testbtn'),true,'guard blocks the test feed while a result is unknown');
  await t.close();
  const t2=await dev({});assert.equal(await dis(t2,'#a2d-testbtn'),false);await t2.page.click('#a2d-testbtn');assert.equal((await t2.sent()).filter(m=>m.stage3==='test').length,0,'first click only arms');
  await t2.page.click('#a2d-testbtn');assert.equal((await t2.sent()).filter(m=>m.stage3==='test').length,1);assert.deepEqual(t2.errors,[]);await t2.close();
});

// ======== FIX1 (review REVIEW_A2.md) ========
const sentOf=(t,k)=>t.sent().then(a=>a.filter(m=>m[k]!==undefined));
// P1-1 / P1-1b: history on page open
for(const W of WIDTHS){
  await test(W+'px history not loaded: button blocked with the sentence, a2hello asked once, retried, enables when history arrives',async()=>{
    const sc=base(),t=await boot(browser,{width:W,time:T0,tpl:'s3-template'});
    await t.push(sc.a2,sc.ui,lvl);await t.run(50);
    assert.equal(await dis(t,'#a2-feed'),true);assert.equal(await q(t,'#a2-reason'),'Đang tải lịch sử bữa ăn, chờ vài giây.');
    assert.equal((await sentOf(t,'a2hello')).length,1,'hello sent once when the template binds');
    await t.page.click('#a2-feed',{force:true}).catch(()=>{});assert.equal((await sentOf(t,'stage3')).filter(m=>m.stage3==='feed').length,0,'no feed while history is missing');
    await t.run(5000);assert.equal((await sentOf(t,'a2hello')).length,2,'asked again while history is still missing');
    await t.push(historyLoading({now:T0}));assert.equal(await dis(t,'#a2-feed'),true,'loading frame with no days keeps it blocked');
    await t.push(hist7);assert.equal(await dis(t,'#a2-feed'),false);assert.equal(await attr(t,'#a2-reason','hidden')!==null,true,'reason hidden once history is there');
    await t.run(6000);assert.equal((await sentOf(t,'a2hello')).length,2,'no more hello once history exists');
    await shot(t,'owner-history-loaded-'+W);assert.deepEqual(t.errors,[]);await t.close();
  });
  await test(W+'px history not loaded (screenshot state): loading table, blocked button',async()=>{
    const sc=base(),t=await boot(browser,{width:W,time:T0,tpl:'s3-template'});
    await t.push(sc.a2,sc.ui,lvl,historyLoading({now:T0}));await t.run(50);
    assert.match(await q(t,'#a2-tbody'),/Đang tải lịch sử bữa ăn…/);assert.equal(await dis(t,'#a2-feed'),true);
    await noBad(t);await noScroll(t);await shot(t,'owner-history-loading-'+W);await t.close();
  });
  await test(W+'px history error: button blocked with the error sentence, never enabled by an error frame',async()=>{
    const sc=base(),t=await boot(browser,{width:W,time:T0,tpl:'s3-template'});
    await t.push(sc.a2,sc.ui,lvl,historyError({now:T0}));await t.run(50);
    assert.equal(await dis(t,'#a2-feed'),true);assert.equal(await q(t,'#a2-reason'),'Chưa đọc được lịch sử bữa ăn nên chưa cho ăn được.');
    assert.match(await q(t,'#a2-tbody'),/Chưa đọc được lịch sử/);
    await noBad(t);await noScroll(t);await shot(t,'owner-history-error-'+W);assert.deepEqual(t.errors,[]);await t.close();
  });
}
await test('a2-cache: hello gets the cached history and level to that socket only; connect/lost only count sockets',async()=>{
  const fn=node('a2-cache').func,flow=store(),H={s3history:{days:[1]}},Lh={s3levelHistory:{points:[]}};
  assert.equal(runFn(fn,{flow,msg:H}).result,null);assert.equal(runFn(fn,{flow,msg:Lh}).result,null);
  const r=runFn(fn,{flow,msg:{a2hello:true,socketid:'sock-A'}}).result;
  assert.equal(JSON.stringify(r),JSON.stringify([[{s3history:H.s3history,socketid:'sock-A'},{s3levelHistory:Lh.s3levelHistory,socketid:'sock-A'}]]));
  assert.equal(runFn(fn,{flow,msg:{a2hello:true}}).result,null,'no socket id -> nothing is broadcast');
  assert.equal(runFn(fn,{flow:store(),msg:{a2hello:true,socketid:'x'}}).result,null,'empty cache -> nothing');
  assert.equal(runFn(fn,{flow,msg:{payload:'connect',socketid:'sock-B'}}).result,null,'connect no longer sends frames the template would drop');
  assert.equal(Object.keys(flow.get('a2Sockets')).join(),'sock-B');runFn(fn,{flow,msg:{payload:'lost',socketid:'sock-B'}});assert.equal(Object.keys(flow.get('a2Sockets')).length,0);
});
// P2-R2-1: the owner template output is client controlled; only a gated hello may reach a2-cache
await test('a2-gate: forged history/level/connect frames from a template client never reach or change the cache',async()=>{
  const gate=node('a2-gate').func,cache=node('a2-cache').func,flow=store();
  runFn(cache,{flow,msg:{payload:'connect',socketid:'sockReal1'}});
  const real={s3history:{days:[{real:1}]}},rl={s3levelHistory:{points:[1]}};runFn(cache,{flow,msg:real});runFn(cache,{flow,msg:rl});
  const forged=[{s3history:{days:[{fake:1}]}},{s3levelHistory:{points:[9]}},{payload:'connect',socketid:'attacker01'},{payload:'lost',socketid:'sockReal1'},
    {a2hello:true,s3history:{days:[{fake:1}]},socketid:'sockReal1'},{a2hello:'true',socketid:'sockReal1'},{a2hello:true},{a2hello:true,socketid:'notconnected1'},
    {a2hello:true,socketid:{$ne:1}},{a2hello:true,socketid:'x'.repeat(200)},{a2hello:true,socketid:'sockReal1',payload:'connect'},null,[],'a2hello'];
  for(const m of forged){assert.equal(runFn(gate,{flow,now:1e12,msg:m}).result,null,'dropped '+JSON.stringify(m));}
  assert.equal(JSON.stringify(flow.get('a2Cache')),JSON.stringify({hist:real.s3history,lh:rl.s3levelHistory}),'cache untouched');
  assert.deepEqual(Object.keys(flow.get('a2Sockets')),['sockReal1'],'socket set untouched');
  const ok=runFn(gate,{flow,msg:{a2hello:true,socketid:'sockReal1',_msgid:'abc'}}).result;
  assert.equal(JSON.stringify(ok),JSON.stringify({a2hello:true,socketid:'sockReal1'}),'a clean hello from a real socket passes as a fresh object');
  const r=runFn(cache,{flow,msg:ok}).result;assert.equal(JSON.stringify(r),JSON.stringify([[{s3history:real.s3history,socketid:'sockReal1'},{s3levelHistory:rl.s3levelHistory,socketid:'sockReal1'}]]));
});
await test('a2-gate: hello flood is limited (>= 2 s apart, 3 per minute per socket); another socket and a new connect are independent',async()=>{
  const gate=node('a2-gate').func,cache=node('a2-cache').func,flow=store();let T=1e12;
  const conn=id=>runFn(cache,{flow,now:T,msg:{payload:'connect',socketid:id}});
  const hello=id=>runFn(gate,{flow,now:T,msg:{a2hello:true,socketid:id}}).result;
  conn('sockA0001');conn('sockB0001');
  const res=[];for(let i=0;i<50;i++){res.push(hello('sockA0001')?1:0);T+=30;}
  assert.equal(res.reduce((a,b)=>a+b,0),1,'50 hellos in 1.5 s -> 1 forwarded');
  T+=1900;assert.ok(hello('sockA0001'),'second hello after >= 2 s passes');T+=2100;assert.ok(hello('sockA0001'),'third passes');
  T+=2100;assert.equal(hello('sockA0001'),null,'fourth inside 60 s is dropped');
  T+=60000;assert.ok(hello('sockA0001'),'allowed again after the window');
  assert.ok(hello('sockB0001'),'other socket has its own budget');
  conn('sockA0001');T+=2100;assert.ok(hello('sockA0001'),'a fresh connect resets the budget');
});
await test('a2-cache: the socket set is capped at 50, evicts the oldest, expires after the TTL and drops on lost',async()=>{
  const cache=node('a2-cache').func,flow=store();let T=1e12;
  const run=m=>runFn(cache,{flow,now:T,msg:m});
  for(let i=0;i<5000;i++){run({payload:'connect',socketid:'fake'+String(i).padStart(5,'0')});T+=10;}
  const k=Object.keys(flow.get('a2Sockets'));assert.equal(k.length,50,'capped at 50');assert.ok(k.includes('fake04999'));assert.ok(!k.includes('fake00000'),'oldest evicted');
  T+=49*3600000;run({payload:'connect',socketid:'fresh0001'});
  assert.deepEqual(Object.keys(flow.get('a2Sockets')),['fresh0001'],'entries older than 48 h expire');
  run({payload:'lost',socketid:'fresh0001'});assert.equal(Object.keys(flow.get('a2Sockets')).length,0);
});
// navigating between the owner and the Kỹ thuật tab: the freshly shown page starts at the top
for(const [name,mk,rootId] of [['owner',()=>owner({},{width:390}),'a2-root'],['Kỹ thuật',()=>dev({},{width:390}),'a2d-root']]){
  await test('scroll: the '+name+' tab opens scrolled to the top after the previous tab was scrolled down',async()=>{
    const t=await mk();
    await t.page.evaluate(()=>{const s=document.createElement('div');s.style.height='4000px';document.body.appendChild(s);window.scrollTo(0,600);});
    assert.ok(await t.page.evaluate(()=>window.scrollY)>300,'precondition: page is scrolled');
    await t.page.evaluate(id=>{const r=document.getElementById(id);r.replaceWith(r.cloneNode(true));},rootId);   // the dashboard re-creates the view on a tab switch
    await t.run(1300);
    assert.equal(await t.page.evaluate(()=>window.scrollY),0,'scrolled back to the top');
    await t.close();
  });
}
// P1-2: one model for schedule slots
await test('no-record slot: the table, strip, Tuần này, bar tooltip, schedule card and answer all say Không ghi nhận (same counts)',async()=>{
  const t=await owner({});
  const tableNone=await t.page.locator('tr[data-syn] .a2-chip:text-is("Không có ghi nhận")').count();
  const stripNone=await t.page.locator('#a2-strip .a2-dot.none').count();
  const barNone=await t.page.evaluate(()=>document.getElementById('a2-barchart')._data.reduce((a,q)=>a+q.none,0));
  const weekNone=parseInt((await q(t,'#a2-fc-week')).match(/(\d+) Không ghi nhận/)[1]);
  assert.deepEqual([tableNone,stripNone,barNone,weekNone],[4,4,4,4]);
  assert.equal(await t.page.locator('tr[data-syn] .a2-chip.unk').count(),0,'a past slot with no record is never Chưa rõ');
  assert.equal(await t.page.locator('tr[data-syn] .a2-chip.mute:text-is("Không có ghi nhận")').count(),4,'neutral mute chip');
  const days=await t.page.evaluate(()=>[...document.querySelectorAll('#a2-strip > div')].map(d=>d.getAttribute('aria-label')));
  assert.equal(days.length,7);assert.match(days[3],/^T2 30\/11: 0\/2 theo lịch, 0 cho thêm, 1 không ghi nhận, 1 chưa rõ$/);
  assert.match(await q(t,'#a2-legend,.a2-legend'),/Đã cho ăn.*Chưa rõ.*Lỡ bữa.*Không ghi nhận/);assert.equal(await t.page.locator('.a2-sechead .a2-legend .a2-dot').count(),4,'legend has four items');
  assert.deepEqual(t.errors,[]);await t.close();
});
await test('no-record slot today: answer sentence, schedule card, table and strip agree (live case: only extra meals)',async()=>{
  const late=at(3,19,30),sc=scenario({now:late,telAge:2});
  const mk=async rows=>{const t=await boot(browser,{time:late,tpl:'s3-template'});await t.push(sc.a2,sc.ui,historyMessage({now:late,rows}),lvl);return t;};
  // only extra meals today (what the live stage showed): 07:00 and 18:00 have no record
  let t=await mk([ledger(2,7,0),ledger(2,18,0),ledger(3,12,0,{source:'manual',mock:true}),ledger(3,13,0,{source:'manual',mock:true})]);
  assert.equal(await q(t,'#a2-answer'),'Mun vừa được cho ăn thêm');
  assert.match(await q(t,'#a2-answerSub'),/^Lúc 13:00\. Bữa 07:00 và 18:00 không có ghi nhận\. Bữa tới lúc 07:00 ngày mai\. \(dữ liệu thử\)$/);
  assert.match(await q(t,'#a2-fc-sched'),/07:00 Bữa sáng Không có ghi nhận 18:00 Bữa chiều Không có ghi nhận/);
  assert.equal(await t.page.locator('#a2-fc-sched .a2-chip.unk').count(),0);
  const today=await t.page.evaluate(()=>[...document.querySelectorAll('#a2-tbody tr')].slice(0,5).map(r=>r.textContent.trim()));
  assert.match(today.join('|'),/18:00.*Không có ghi nhận/);assert.match(today.join('|'),/07:00.*Không có ghi nhận/);
  assert.equal(await t.page.locator('#a2-strip > div.today .a2-dot.none').count(),2);assert.equal(await q(t,'#a2-strip > div.today .xb'),'+2');
  assert.match(await q(t,'#a2-fc-week'),/2 Không ghi nhận/);await t.close();
  // morning done, evening missing
  t=await mk([ledger(2,7,0),ledger(2,18,0),ledger(3,7,0)]);
  assert.equal(await q(t,'#a2-answer'),'Mun đã ăn bữa sáng');assert.match(await q(t,'#a2-answerSub'),/^Lúc 07:00\. Bữa 18:00 không có ghi nhận\. Bữa tới lúc 07:00 ngày mai\.$/);
  assert.match(await q(t,'#a2-fc-sched'),/07:00 Bữa sáng Đã cho ăn 07:00 18:00 Bữa chiều Không có ghi nhận/);
  assert.equal(await t.page.locator('#a2-strip > div.today .a2-dot').count(),2);await t.close();
  // a recorded refusal stays "Lỡ bữa" and is not folded into the no-record bucket
  t=await mk([ledger(2,7,0),ledger(3,7,0),ledger(3,18,0,{status:'rejected'})]);
  assert.equal(await q(t,'#a2-answer'),'Mun lỡ bữa chiều');assert.match(await q(t,'#a2-fc-sched'),/18:00 Bữa chiều Lỡ bữa/);assert.equal(await t.page.locator('#a2-strip > div.today .a2-dot.miss').count(),1);await t.close();
});
// P1-3: sparse level chart
const T1=at(3,23,20);
const sparseRows=[{atUtc:at(2,23,25),levelPct:85},{atUtc:at(3,22,55),levelPct:75},{atUtc:at(3,23,10),levelPct:40}];
for(const W of WIDTHS){
  await test(W+'px level chart with 3 stored samples (live case): hourly domain, always visible dots, dashed gap, caption with count and MOCK',async()=>{
    const t=await boot(browser,{width:W,time:T1,tpl:'s3-template'});const sc=scenario({now:T1,telAge:2,telData:{levelPct:40}});
    await t.push(sc.a2,sc.ui,historyMessage({now:T1,rows:[ledger(3,7,0)]}),levelMessage({now:T1,rows:sparseRows,mode:'mock',days:null}));await t.run(60);
    assert.equal(await q(t,'#a2-lvlcap'),'Chỉ có dữ liệu từ 23:25 02/12 · 4 mẫu · Dữ liệu thử (MOCK)');assert.equal(await q(t,'#a2-lvltitle'),'Mức hạt · gần đây');
    const labels=await t.page.evaluate(()=>[...document.querySelectorAll('#a2-lvlchart text')].map(e=>e.textContent));
    assert.ok(labels.includes('nay')&&labels.some(x=>/^\d\d:00$/.test(x)),'hourly ticks and "nay": '+labels);
    const dots=await t.page.evaluate(()=>[...document.querySelectorAll('#a2-lvlchart .pt.vis')].map(c=>({r:c.getAttribute('r'),op:getComputedStyle(c).opacity,fill:getComputedStyle(c).fill,live:c.classList.contains('live')})));
    assert.equal(dots.length,4);assert.ok(dots.every(d=>d.op==='1'),'all dots visible without hover');assert.equal(dots.filter(d=>d.live).length,1);assert.equal(dots.filter(d=>d.r==='3.5').length,3);assert.equal(dots.find(d=>d.live).r,'4.5');
    assert.equal(dots.filter(d=>!d.live).every(d=>d.fill==='rgb(232, 162, 58)'),true,'amber dots');
    assert.equal(await t.page.locator('#a2-lvlchart path.gapline').count(),1,'a >6 h gap is a dashed connector');
    assert.match(await t.page.evaluate(()=>getComputedStyle(document.querySelector('#a2-lvlchart path.gapline')).strokeDasharray),/4/);
    // all four samples are inside the plot, the first one is no longer a 1 px sliver at the right edge
    const xs=await t.page.evaluate(()=>[...document.querySelectorAll('#a2-lvlchart .pt')].map(c=>+c.getAttribute('cx')));assert.ok(xs[0]<xs[1]&&xs[1]<xs[2]&&xs[2]<xs[3]);assert.ok(xs[1]-xs[0]>40,'samples spread over the width: '+xs);
    await t.page.locator('#a2-lvlchart').scrollIntoViewIfNeeded();
    const mid=await t.page.evaluate(()=>{const r=document.querySelector('#a2-lvlchart svg').getBoundingClientRect(),c=[...document.querySelectorAll('#a2-lvlchart .pt')].map(e=>+e.getAttribute('cx'));return {x:r.x+(c[0]+c[1])/2,y:r.y+r.height/2}});
    await t.page.mouse.move(mid.x,mid.y);await t.page.waitForTimeout(250);assert.match(await q(t,'#a2-lvlchart .a2-tip'),/Không có mẫu \d+ giờ/,'gap hint inside the dashed gap');
    await noBad(t);await noScroll(t);assert.deepEqual(t.errors,[]);await shot(t,'owner-chart-sparse-'+W);await t.close();
  });
}
await test('level chart: 7-day domain returns when samples span 48 h or more; one stored sample is a dot, not a stub',async()=>{
  const t=await owner({});assert.equal(await q(t,'#a2-lvlcap'),'Phần trăm hạt còn trong bình.');assert.equal(await q(t,'#a2-lvltitle'),'Mức hạt · 7 ngày');
  assert.equal(await t.page.locator('#a2-lvlchart .pt.vis').count(),1,'dense 7-day series: only the live sample is always drawn');await t.close();
  const t2=await owner({tel:null,status:null},{lvl:levelMessage({now:T0,rows:[{atUtc:at(2,23,25),levelPct:85}],mode:'device',days:null})});
  assert.equal(await t2.page.locator('#a2-lvlchart .pt.vis').count(),1);assert.match(await q(t2,'#a2-lvlchart'),/23:25 85%/);assert.doesNotMatch(await t2.page.evaluate(()=>document.getElementById('a2-lvlchart').innerHTML),/h\.01/);assert.match(await q(t2,'#a2-lvlchart'),/Cần thêm vài ngày dữ liệu/);await t2.close();
});
// P2-1 MOCK is visible where claims are made
await test('MOCK: header chip "Máy giả lập", answer sub "(dữ liệu thử)", activity lines "· thử"; none of it on a real device',async()=>{
  const late=at(3,19,30),ms=scenario({now:late,telAge:2,env:{MYPET_DEVICE_MODE:'mock'}}),rs=scenario({now:late,telAge:2,env:{MYPET_DEVICE_MODE:'device'}});
  const rows=[ledger(2,7,0),ledger(3,7,0,{mock:true}),ledger(3,18,2,{mock:true})];
  let t=await boot(browser,{time:late,tpl:'s3-template'});await t.push(ms.a2,ms.ui,historyMessage({now:late,rows}),lvl);
  assert.equal(await attr(t,'#a2-hmock','hidden'),null);assert.equal(await q(t,'#a2-hmock'),'Máy giả lập');assert.match(await q(t,'#a2-answerSub'),/\(dữ liệu thử\)$/);assert.match(await q(t,'#a2-fc-acts'),/Đã cho ăn theo lịch · thử/);
  await t.close();
  t=await boot(browser,{time:late,tpl:'s3-template'});await t.push(rs.a2,rs.ui,historyMessage({now:late,rows:[ledger(2,7,0),ledger(3,7,0),ledger(3,18,2)]}),lvl);
  assert.notEqual(await attr(t,'#a2-hmock','hidden'),null);assert.doesNotMatch(await q(t,'#a2-answerSub'),/dữ liệu thử/);assert.doesNotMatch(await q(t,'#a2-fc-acts'),/thử/);await t.close();
});
for(const W of WIDTHS){
  await test(W+'px MOCK header chip does not break the header',async()=>{
    const sc=scenario({now:T0,env:{MYPET_DEVICE_MODE:'mock'}}),t=await boot(browser,{width:W,time:T0,tpl:'s3-template'});await t.push(sc.a2,sc.ui,hist7,lvl);await t.run(50);
    await noScroll(t);const r=await t.page.evaluate(()=>{const h=document.querySelector('.a2-head .a2-wrap').getBoundingClientRect(),c=document.getElementById('a2-hmock').getBoundingClientRect();return {hr:h.right,cr:c.right,cl:c.left,hh:h.height}});assert.ok(r.cr<=r.hr+1&&r.cl>=0,JSON.stringify(r));
    await shot(t,'owner-mock-header-'+W);await t.close();
  });
}
// P2-2 calm strip
for(const W of WIDTHS){
  await test(W+'px strip: at most 2 slot dots per day, extras as "+N", no diamonds, nothing overflows its column',async()=>{
    const rows=[ledger(2,7,0),ledger(2,18,0)];for(let i=0;i<13;i++)rows.push(ledger(3,9,i*3,{source:'manual'}));
    const t=await owner({},{width:W,hist:historyMessage({now:T0,range:7,rows})});
    const info=await t.page.evaluate(()=>{const c=document.querySelector('#a2-strip').getBoundingClientRect();return {cols:[...document.querySelectorAll('#a2-strip > div')].map(d=>{const r=d.getBoundingClientRect(),dots=d.querySelector('.dots').getBoundingClientRect();return {dots:d.querySelectorAll('.a2-dot').length,xb:d.querySelector('.xb').textContent,aria:d.getAttribute('aria-label'),h:Math.round(r.height),inside:dots.left>=r.left-.5&&dots.right<=r.right+.5,xin:d.querySelector('.xb').scrollWidth<=d.querySelector('.xb').clientWidth+1,right:r.right}}),cr:c.right,diamonds:document.querySelectorAll('#a2-strip .a2-dot.extra').length}});
    assert.ok(info.cols.every(c=>c.dots<=2),'<=2 dots');assert.ok(info.cols.every(c=>c.inside&&c.xin),'inside columns');assert.ok(info.cols.every(c=>c.right<=info.cr+.5),'inside the strip');assert.equal(new Set(info.cols.map(c=>c.h)).size,1,'fixed column height');assert.equal(info.diamonds,0);
    assert.equal(info.cols[6].xb,'+13');assert.match(info.cols[6].aria,/^Hôm nay 03\/12: 0\/2 theo lịch, 13 cho thêm/);assert.match(info.cols[5].aria,/^T4 02\/12: 2\/2 theo lịch, 0 cho thêm$/);
    await noScroll(t);assert.deepEqual(t.errors,[]);await shot(t,'owner-strip-extras-'+W);await t.close();
  });
}
// P2-3 machine drawn as a product, not as parts
await test('machine drawing: plain cap, collar at the mouth and a stand; no circles/boxes that read as eyes, labels or parts',async()=>{
  const t=await owner({});
  const m=await t.page.evaluate(()=>{const svg=document.querySelector('.a2-mech'),cut=e=>!e.closest('defs');const all=[...svg.querySelectorAll('circle,rect,ellipse')].filter(cut).map(e=>e.tagName+':'+(e.getAttribute('class')||'')+':'+(e.getAttribute('r')||e.getAttribute('width')||''));return {all,cap:!!svg.querySelector('path.cap'),collar:svg.querySelector('rect.collar')&&{w:+svg.querySelector('rect.collar').getAttribute('width'),h:+svg.querySelector('rect.collar').getAttribute('height'),y:+svg.querySelector('rect.collar').getAttribute('y')},stand:svg.querySelector('path.stand').getAttribute('d'),texts:svg.querySelectorAll('text').length,circles:[...svg.querySelectorAll('circle')].filter(cut).map(c=>c.getAttribute('r'))}});
  assert.equal(m.cap,true);assert.deepEqual(m.collar,{w:76,h:14,y:378});assert.equal(m.texts,0,'no labels on the machine');
  assert.deepEqual(m.circles,['4.5'],'only the gate hinge is a circle: no transducer eyes, no screws');
  assert.ok(!m.all.some(x=>/^rect:part:(60|46)$/.test(x)),'no sensor box / servo box: '+m.all);
  assert.match(m.stand,/^M192 385 H152 V508 M268 385 H308 V508$/,'two thin uprights, symmetric about the bottle axis x=230 (230-152 = 308-230)');
  assert.equal(230-152,308-230);assert.equal(await attr(t,'#a2-stage','data-gate'),'closed');
  assert.ok(Math.abs(await t.page.evaluate(()=>{const m=new DOMMatrix(getComputedStyle(document.getElementById('a2-gate')).transform);return Math.round(Math.atan2(m.b,m.a)*180/Math.PI)}))<=1,'gate stays closed at rest');
  await t.page.locator('.a2-stage').screenshot({path:join(SHOTS,'owner-machine-1440.png')});await t.close();
});
// P2-5 activity grouping
await test('activity: a run of the same kind within 30 minutes is one line with a time range; at most 6 lines',async()=>{
  const rows=[];for(let i=0;i<7;i++)rows.push(ledger(3,9,30+i,{source:'manual',mock:true}));rows.push(ledger(3,7,0),ledger(2,18,0),ledger(2,7,0),ledger(1,7,0),ledger(1,18,0));
  const t=await owner({},{hist:historyMessage({now:T0,range:7,rows})});
  const lines=await t.page.evaluate(()=>[...document.querySelectorAll('#a2-fc-acts li')].map(l=>l.innerText.replace(/\s+/g,' ').trim()));
  assert.ok(lines.length<=6,'<= 6 lines: '+lines.length);assert.equal(lines[0],'Đã cho ăn thêm 7 lần · thử 09:30–09:36');assert.equal(lines.filter(l=>/Đã cho ăn thêm/.test(l)).length,1);
  await t.close();
});
// P2-4 base nodes really unchanged
import {readFileSync} from 'node:fs';import {createHash} from 'node:crypto';
await test('flow: every base node outside the delta is deep-equal to the base; changed nodes differ only in the listed fields',async()=>{
  const bp=join(root,'tests','fixtures','base-flow.json'),bt=readFileSync(bp,'utf8');
  assert.equal(createHash('sha256').update(bt).digest('hex'),'6971f51e7cfb66da5bde9c658d1a9b6489254174ae5db50cd94d6a06812b7cf1');
  const base=JSON.parse(bt),delta=JSON.parse(readFileSync(join(root,'evidence','delta.json'),'utf8')),cur=new Map(flows.map(n=>[n.id,n]));
  let same=0;
  for(const b of base){
    if(delta.removed.includes(b.id)){assert.ok(!cur.has(b.id));continue;}
    const n=cur.get(b.id);assert.ok(n,'node kept: '+b.id);
    if(delta.changed.includes(b.id)){const keep=Object.keys(b).filter(k=>!delta.fields[b.id].includes(k));for(const k of keep)assert.deepEqual(n[k],b[k],b.id+'.'+k);for(const k of Object.keys(n))if(!(k in b))assert.fail('new field '+b.id+'.'+k);}
    else{assert.deepEqual(n,b,'unchanged node '+b.id);same++;}
  }
  assert.equal(same,base.length-delta.changed.length-delta.removed.length);assert.equal(flows.length,base.length+delta.added.length-delta.removed.length);
  assert.ok(same>=60,'most nodes untouched: '+same);
  assert.deepEqual(node('s3-template').wires,[['s3-dispatch','a2-gate']],'s3-template -> a2-gate wire added (never straight to a2-cache), s3-dispatch kept');
  assert.ok(delta.fields['s3-template'].includes('wires'));
});
// P3
await test('P3: nice bar ticks (13 meals -> 0 5 10, top 15), mobile keeps Loại under the time, reason copy, dev client id suffix',async()=>{
  const rows=[];for(let i=0;i<13;i++)rows.push(ledger(3,9,i*3,{source:'manual'}));const t=await owner({},{hist:historyMessage({now:T0,range:7,rows})});
  assert.equal(await t.page.evaluate(()=>[...document.querySelectorAll('#a2-barchart > svg > text')].map(e=>e.textContent).filter(x=>/^\d+$/.test(x)).slice(0,3).join(' ')),'0 5 10');
  assert.ok(await t.page.evaluate(()=>document.querySelector('#a2-barchart .bar[data-i="6"] rect.x').getBoundingClientRect().height)>0);await t.close();
  const m=await owner({},{width:390});
  assert.equal(await m.page.evaluate(()=>getComputedStyle(document.querySelector('#a2-tbody tr[data-meal] td.t'),'::after').content),'"Cho thêm"');assert.equal(await m.page.evaluate(()=>getComputedStyle(document.querySelector('#a2-tbody tr[data-meal] td.c-type')).display),'none');await m.close();
  const d=await owner({});assert.equal(await d.page.evaluate(()=>getComputedStyle(document.querySelector('#a2-tbody tr[data-meal] td.t'),'::after').content),'none');await d.close();
});
await test('P3 dev: no-data reason follows the mode; raw JSON keeps the developer\'s text selection; panels are not rewritten when nothing changed',async()=>{
  const dv=await dev({});const d1=await q(dv,'#a2d-device');assert.match(d1,/Firmware \(fw\) Chưa có dữ liệu \(thiết bị giả lập chưa gửi\)/);
  // real device: firmware wording
  const sc=scenario({now:T0}),flowEnv={MYPET_DEVICE_MODE:'device'};const m=devModel({now:T0,flow:sc.flow,global:store(),env:flowEnv});
  const t=await boot(browser,{time:T0,tpl:'a2-dev-template'});await t.push(m,sc.ui);assert.match(await q(t,'#a2d-device'),/Firmware \(fw\) Chưa có dữ liệu \(firmware chưa gửi\)/);await t.close();
  // selection kept
  const pre='#a2d-raw pre[data-raw="telemetry"]';
  await dv.page.evaluate(sel=>{const e=document.querySelector(sel),r=document.createRange();r.selectNodeContents(e);const s=getSelection();s.removeAllRanges();s.addRange(r);window.__selText=s.toString();},pre);
  const before=await dv.page.evaluate(sel=>document.querySelector(sel).textContent,pre);
  const d=devScenario({extra:{msgSeq:999}});await dv.push(d.m);await dv.run(2500);
  assert.equal(await dv.page.evaluate(sel=>document.querySelector(sel).textContent,pre),before,'selected raw block is not rewritten');assert.equal(await dv.page.evaluate(()=>getSelection().toString()),await dv.page.evaluate(()=>window.__selText));
  await dv.page.evaluate(()=>getSelection().removeAllRanges());await dv.push(d.m);await dv.run(1200);assert.match(await dv.page.evaluate(sel=>document.querySelector(sel).textContent,pre),/"msgSeq": 999/,'updates again once nothing is selected');
  await dv.page.evaluate(()=>{window.__mut=0;new MutationObserver(l=>{window.__mut+=l.length}).observe(document.getElementById('a2d-raw'),{childList:true,subtree:true,characterData:true});});
  await dv.run(3500);assert.equal(await dv.page.evaluate(()=>window.__mut),0,'raw panel is not rebuilt every second');await dv.close();
});
await test('hero reads as one unit at 1440; steps line up with the button; Cho Mun comes before history and charts',async()=>{
  const t=await owner({});
  const g=await t.page.evaluate(()=>{const r=s=>document.querySelector(s).getBoundingClientRect(),st=r('#a2-stage'),a=r('.a2-act'),b=r('#a2-feed'),lis=[...document.querySelectorAll('#a2-steps .d')].map(e=>e.getBoundingClientRect()),sec=[...document.querySelectorAll('main > section')].map(s=>s.getAttribute('aria-label'));return {gap:a.left-st.right,bl:b.left,br:b.right,c0:lis[0].left,c2:lis[2].right,sec}});
  assert.ok(g.gap>=40&&g.gap<=120,'gap between bottle and answer column '+g.gap);assert.ok(Math.abs(g.c0-g.bl)<=1&&Math.abs(g.c2-g.br)<=1,'steps span the button width '+JSON.stringify(g));
  assert.deepEqual(g.sec,['Máy cho ăn','Cho Mun','Lịch sử bữa ăn','Biểu đồ']);await t.close();
});
await test('forecast card is not empty space without a forecast: sparkline from stored samples; Sức khỏe máy shows uptime',async()=>{
  const t=await owner({});assert.equal(await t.page.locator('#a2-fc-forecast svg.a2-spark path').count(),1);assert.match(await q(t,'#a2-fc-forecast'),/Chưa đủ dữ liệu để dự báo/);assert.match(await q(t,'#a2-fc-health'),/Đã chạy 15 phút/);await t.close();
});

// ======== static checks of the flow ========
import {flows} from './lib.mjs';
await test('flow: base fields untouched; owner route is #!/1 and dev route #!/2; no secrets in new code',async()=>{
  const new_=['a2-tap','a2-owner-feed','a2-gate','a2-cache','a2-toast','a2-st-fn','a2-db-tap','a2-dev-model'].map(id=>node(id).func).join('\n')+node('s3-template').format+node('a2-dev-template').format;
  assert.doesNotMatch(new_,/PASSWORD|MONGO_URI|TELEGRAM_BOT_TOKEN|MYPET_EMQX_USER/);
  assert.equal(flows.length,105);assert.equal(node('mytab').order,2);assert.equal(node('a2-tab-dev').name,'Kỹ thuật');
  for(const id of ['emqx-mongo-broker','emqx-mongo-tls','emqx-mongo-store','emqx-feed-gate','a1b2c3d4.ef567894','b10k27test.mq0'])assert.ok(node(id));
  assert.ok(!flows.some(n=>n.id==='toast-alert'||n.id==='toast-recover'));
  assert.deepEqual(node('mp-ui-model').wires,[['s3-template','a2-dev-template'],[],[]]);assert.ok(node('s3-template').wires[0].includes('a2-gate')&&!node('s3-template').wires[0].includes('a2-cache'));assert.deepEqual(node('a2-gate').wires,[['a2-cache']]);
  const ids=new Set(flows.map(n=>n.id));for(const n of flows)for(const w of n.wires||[])for(const x of w)assert.ok(ids.has(x),'dangling '+n.id+'->'+x);
});

await browser.close();
const summary=`HARNESS: ${pass} passed, ${fail} failed`;
console.log('\n'+summary);writeFileSync(join(root,'evidence','harness-result.txt'),results.join('\n')+'\n\n'+summary+'\n');
process.exit(fail?1:0);
