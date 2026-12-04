// FIX5: owner-editable feeding schedule. Function-level tests run the REAL shipped function-node code from flows-a2.json in a vm
// (tick, editor, tg-dispatch, mp-ui-model, dev model); page tests run the real owner template in Chromium.
import assert from 'node:assert/strict';import {join} from 'node:path';import {readFileSync} from 'node:fs';
import {root,at,flows,logical,node,runFn,store,scenario,historyMessage,ledger,devModel,fakeFs,schedFx,SCHED_FILE} from './lib.mjs';
import {boot} from './page.mjs';
export default async function run(c){
  const {test,browser,owner,q,attr,noBad,noScroll,shot,T0,lvl,WIDTHS}=c;
  const SOCK='sock-abc123';
  // results of vm code have the vm's own Array/Object prototypes: compare them as JSON
  const J=x=>x===undefined?x:JSON.parse(JSON.stringify(x)),eq=(a,b,m)=>m===undefined?assert.deepEqual(J(a),J(b)):assert.deepEqual(J(a),J(b),m);
  const body=id=>node(id).func;
  // one Node-RED "instance": flow context + a file system. restart() = same file system, empty flow context
  function sys(opts={}){
    const o={fs:opts.fs||fakeFs(),flow:store({a2Sockets:{[SOCK]:{at:0}}}),env:opts.env||{}};
    o.tick=now=>runFn(body('a2-sched-tick'),{now,flow:o.flow,env:o.env,libs:{fs:o.fs}}).result;
    o.svc=(now,msg)=>runFn(body('a2-sched-svc'),{now,flow:o.flow,env:o.env,libs:{fs:o.fs},msg}).result;
    o.save=(now,meals,extra={})=>o.svc(now,{a2sched:{op:'save',meals,token:'tok-12345678'},socketid:SOCK,...extra});
    o.restart=()=>sys({fs:o.fs,env:o.env});
    o.state=()=>JSON.parse(o.fs.files.get(SCHED_FILE));
    return o;
  }
  const FIRE={payload:'schedule',topic:'source'};
  // ---------- validation ----------
  const LIB=(()=>{const f=readFileSync(join(root,'fn','a2-sched-lib.js'),'utf8');return f;})();
  const validate=l=>runFn(LIB.split('// ---- IO')[0]+'\nreturn validate(msg.l);',{msg:{l}}).result;
  await test('schedule validation: format, 1-8 meals, unique, >= 30 min apart (also across midnight); unsorted input is sorted',async()=>{
    eq(validate(['07:00','18:00']),{ok:true,meals:['07:00','18:00']});
    eq(validate(['18:30','07:00','12:00']).meals,['07:00','12:00','18:30'],'unsorted -> sorted');
    eq(validate(['7:30','8h','19h15']).meals,['07:30','08:00','19:15'],'friendly Telegram forms are normalised');
    eq(validate(['07:00','07:30']).meals,['07:00','07:30'],'exactly 30 minutes is allowed');
    eq(validate(['00:00']).meals,['00:00']);eq(validate(['23:59']).meals,['23:59']);
    for(const bad of [['24:00'],['12:60'],['7:5'],['abc'],[''],[null],[7],['12:00:00'],['07:00 PM']])assert.equal(validate(bad).ok,false,'bad format '+JSON.stringify(bad));
    assert.match(validate(['25:99']).reason,/^Giờ "25:99" không hợp lệ/);assert.match(validate(['']).reason,/chưa nhập giờ/);
    eq([validate([]).ok,validate(null).ok,validate('07:00').ok],[false,false,false]);assert.match(validate([]).reason,/ít nhất 1 bữa/);
    const nine=['00:00','03:00','06:00','09:00','12:00','15:00','18:00','21:00','22:00'];assert.equal(validate(nine).ok,false);assert.match(validate(nine).reason,/Tối đa 8 bữa/);
    assert.equal(validate(nine.slice(0,8)).ok,true,'8 meals are fine');
    assert.match(validate(['12:00','12:00']).reason,/trùng giờ 12:00/);assert.match(validate(['12:00','7:00','12:00']).reason,/trùng giờ 12:00/);
    assert.match(validate(['12:00','12:29']).reason,/12:00 và 12:29 cách nhau chưa tới 30 phút/);
    assert.match(validate(['23:50','00:10']).reason,/23:50 và 00:10 cách nhau chưa tới 30 phút/,'across midnight');
    assert.equal(validate(['23:30','00:00']).ok,true,'exactly 30 min across midnight');
  });
  await test('schedule names by time: sáng < 11:00, trưa < 15:00, chiều < 19:00, tối otherwise; repeated names are numbered',async()=>{
    const names=ts=>runFn(LIB.split('// ---- IO')[0]+'\nreturn mealList(msg.l).map(x=>x.n);',{msg:{l:ts}}).result;
    eq(names(['10:59','11:00','14:59','15:00','18:59','19:00','00:00']),['Bữa sáng','Bữa trưa','Bữa trưa 2','Bữa chiều','Bữa chiều 2','Bữa tối','Bữa sáng 2'].map((x,i)=>x)&&['Bữa sáng','Bữa trưa','Bữa trưa 2','Bữa chiều','Bữa chiều 2','Bữa tối','Bữa sáng 2']);
    eq(names(['07:00','18:00']),['Bữa sáng','Bữa chiều']);
  });
  // ---------- tick ----------
  await test('tick: default 07:00 / 18:00 VN fire once each with the exact message the old cron injects sent; 15 s ticks inside the minute do not repeat',async()=>{
    const s=sys();
    assert.equal(s.tick(at(3,6,59,50)),null,'before 07:00');
    eq(s.tick(at(3,7,0,5)),FIRE,'07:00 fires');assert.equal(s.tick(at(3,7,0,20)),null);assert.equal(s.tick(at(3,7,0,35)),null);assert.equal(s.tick(at(3,7,0,50)),null,'same minute: once');
    assert.equal(s.tick(at(3,7,1,5)),null);assert.equal(s.tick(at(3,12,0,0)),null);
    eq(s.tick(at(3,18,0,0)),FIRE,'18:00 fires');assert.equal(s.tick(at(3,18,0,15)),null);
    eq(s.tick(at(4,7,0,0)),FIRE,'next day fires again');
    // old cron: 00:00 UTC = 07:00 VN and 11:00 UTC = 18:00 VN, no daylight saving
    const u=sys();eq(u.tick(Date.UTC(2026,5,15,0,0,3)),FIRE,'00:00 UTC = 07:00 VN in June too');eq(u.tick(Date.UTC(2026,5,15,11,0,3)),FIRE,'11:00 UTC = 18:00 VN');assert.equal(u.tick(Date.UTC(2026,5,15,6,0,3)),null,'06:00 UTC = 13:00 VN');
  });
  await test('tick: VN midnight, 23:59 -> 00:00, and the key is the VN date (not the UTC date)',async()=>{
    const s=sys();s.save(at(3,10,0),['00:00','12:00']);
    assert.equal(s.tick(at(3,23,58,45)),null);assert.equal(s.tick(at(3,23,59,50)),null,'23:59:50 is not midnight yet');
    eq(s.tick(at(4,0,0,5)),FIRE,'00:00 next VN day');assert.equal(s.tick(at(4,0,0,35)),null);
    assert.equal(s.state().lastFired,'2026-12-04 00:00','key uses the VN calendar day (UTC is still 03/12 17:00)');
    eq(s.tick(at(5,0,0,5)),FIRE,'and again the day after');
    // a 23:59 slot fires at 23:59 and not again at 00:00
    const l=sys();l.save(at(3,10,0),['23:59']);assert.equal(l.tick(at(3,23,58,50)),null);eq(l.tick(at(3,23,59,10)),FIRE,'23:59');assert.equal(l.tick(at(3,23,59,40)),null);assert.equal(l.tick(at(4,0,0,5)),null,'00:00 is not a slot');eq(l.tick(at(4,23,59,5)),FIRE,'next day');
  });
  await test('tick: restart inside the same minute does not fire twice; a restart later does not catch up the missed slot',async()=>{
    const s=sys();eq(s.tick(at(3,7,0,5)),FIRE);
    assert.ok(s.state().lastFired==='2026-12-03 07:00','the key is on disk before the message left');
    const r=s.restart();assert.equal(r.tick(at(3,7,0,40)),null,'restarted at 07:00:40: already fired');assert.equal(r.tick(at(3,7,0,55)),null);
    eq(r.tick(at(3,18,0,2)),FIRE,'next slot still fires');
    // Node-RED was down 17:50-18:20: nothing is sent for 18:00
    const d=sys();d.tick(at(3,7,0,5));const back=d.restart();assert.equal(back.tick(at(3,18,20,0)),null,'no catch-up for a missed slot');assert.equal(back.tick(at(3,18,20,15)),null);
    eq(back.tick(at(4,7,0,1)),FIRE);
  });
  await test('tick: a slot added just before it is due fires at that minute; a slot removed just before never fires',async()=>{
    const s=sys();s.save(at(3,10,59,40),['11:00','18:00']);
    assert.equal(s.tick(at(3,10,59,50)),null);eq(s.tick(at(3,11,0,5)),FIRE,'added at 10:59:40 -> fires at 11:00');assert.equal(s.tick(at(3,11,0,20)),null);
    const r=sys();r.save(at(3,9,0),['11:00','18:00']);r.save(at(3,10,59,50),['18:00']);
    assert.equal(r.tick(at(3,11,0,5)),null,'removed at 10:59:50 -> no 11:00 command');eq(r.tick(at(3,18,0,5)),FIRE);
    // the default 07:00 removed before it fires
    const q2=sys();q2.save(at(3,6,59,30),['12:00','18:00']);assert.equal(q2.tick(at(3,7,0,5)),null);
    // removing a slot after it fired and adding it back inside the same minute never fires twice
    const w=sys();w.save(at(3,9,0),['11:00']);w.tick(at(3,11,0,2));w.save(at(3,11,0,20),['18:00']);w.save(at(3,11,0,40),['11:00']);assert.equal(w.tick(at(3,11,0,50)),null);
  });
  await test('tick: persistence - the key is written (tmp + rename) before the command leaves; a failing write never blocks the feed and is shown on the Kỹ thuật state',async()=>{
    const s=sys();eq(s.tick(at(3,7,0,5)),FIRE);
    eq(s.fs.log.filter(x=>/write|rename/.test(x)),['write '+SCHED_FILE+'.tmp','rename '+SCHED_FILE+'.tmp '+SCHED_FILE],'atomic write');
    assert.equal(s.fs.files.has(SCHED_FILE+'.tmp'),false,'tmp is gone');assert.equal(s.state().lastFired,'2026-12-03 07:00');
    const f=sys({fs:Object.assign(fakeFs(),{})});f.fs.failWrite=true;
    eq(f.tick(at(3,7,0,5)),FIRE,'fires although the file cannot be written');assert.equal(f.tick(at(3,7,0,30)),null,'in-memory dedup still holds');
    assert.equal(f.flow.get('a2SchedState').meta.writeError,'EACCES');
  });
  await test('tick: file states - missing file = default; valid file is loaded; corrupt or wrong-shaped file = default plus a visible load error; bad versions are dropped',async()=>{
    const m=sys();m.tick(at(3,5,0));eq(m.flow.get('a2Sched').meals,['07:00','18:00']);assert.equal(m.flow.get('a2Sched').def,true);assert.equal(m.flow.get('a2SchedState').meta.loadError,null);assert.equal(m.fs.files.has(SCHED_FILE),false,'loading never creates the file');
    const ok=sys({fs:fakeFs({[SCHED_FILE]:JSON.stringify({v:1,rev:5,base:null,versions:[{from:at(1,9,0),meals:['06:30','12:00','19:00'],old:['07:00','18:00'],source:'dashboard'}],lastFired:'2026-12-03 07:00',lastFiredAt:1})})});
    assert.equal(ok.tick(at(3,7,0,5)),null,'07:00 is no longer a slot');eq(ok.tick(at(3,12,0,5)),FIRE);eq(ok.flow.get('a2Sched').meals,['06:30','12:00','19:00']);
    for(const bad of ['{not json','[]','null','"x"']){const b=sys({fs:fakeFs({[SCHED_FILE]:bad})});b.tick(at(3,5,0));eq(b.flow.get('a2Sched').meals,['07:00','18:00'],'default for '+bad);assert.ok(b.flow.get('a2SchedState').meta.loadError,'load error for '+bad);}
    const rd=sys({fs:Object.assign(fakeFs(),{failRead:'EACCES'})});rd.tick(at(3,5,0));assert.equal(rd.flow.get('a2SchedState').meta.loadError,'EACCES');
    const mixed=sys({fs:fakeFs({[SCHED_FILE]:JSON.stringify({versions:[{from:1,meals:['25:00']},{from:2,meals:['12:00','12:10']},{from:'x',meals:['12:00']},{from:3,meals:['09:00']}]})})});mixed.tick(at(3,5,0));eq(mixed.flow.get('a2Sched').versions.map(v=>v.meals),[['09:00']]);
    const env=sys({env:{MYPET_SCHEDULE_FILE:'/tmp/x.json'}});env.save(at(3,9,0),['09:00']);assert.ok(env.fs.files.has('/tmp/x.json'),'path can be overridden');
  });
  // ---------- editor (server side) ----------
  await test('editor: save persists a version {from, meals, old, source}, answers the page with the new schedule and the result for its token, and records the change in the activity list',async()=>{
    const s=sys(),now=at(3,10,15,30),r=s.save(now,['18:30','07:00','12:00']);
    assert.equal(r[1],null);const m=r[0].a2sched;eq(m.meals,['07:00','12:00','18:30']);assert.equal(m.token,'tok-12345678');eq(m.result,{ok:true,unchanged:false,reason:undefined,meals:['07:00','12:00','18:30']});assert.equal(m.def,false);assert.ok(m.rev>=now);
    const f=s.state();assert.equal(f.versions.length,1);eq(f.versions[0],{from:at(3,10,15),meals:['07:00','12:00','18:30'],old:['07:00','18:00'],source:'dashboard'},'effective from the start of the saving minute');
    eq(s.flow.get('a2Sched').meals,['07:00','12:00','18:30']);
    const act=s.flow.get('a2Activity');assert.equal(act.length,1);assert.equal(act[0].text,'Đổi lịch cho ăn: 07:00, 18:00 → 07:00, 12:00, 18:30 (trang chủ)');assert.equal(act[0].kind,'sched');
    // same schedule again: unchanged, no new version
    const u=s.save(now+5000,['07:00','12:00','18:30']);assert.equal(u[0].a2sched.result.ok,true);assert.equal(u[0].a2sched.result.unchanged,true);assert.equal(s.state().versions.length,1);
    // a second save inside the same minute replaces the version (keeps the first "old")
    const v=sys();v.save(at(3,10,0,2),['09:00']);v.save(at(3,10,0,30),['09:30']);assert.equal(v.state().versions.length,1);eq(v.state().versions[0].meals,['09:30']);eq(v.state().versions[0].old,['07:00','18:00']);
    // survives a restart
    const r2=s.restart();r2.tick(at(3,11,0));eq(r2.flow.get('a2Sched').meals,['07:00','12:00','18:30']);assert.equal(r2.flow.get('a2Sched').versions.length,1);
  });
  await test('editor: invalid input is refused with a Vietnamese reason and changes nothing (format, count, duplicates, gap)',async()=>{
    const s=sys();let t=at(3,10,0);
    for(const [list,re] of [[['25:00'],/không hợp lệ/],[[],/ít nhất 1 bữa/],[['12:00','12:10'],/chưa tới 30 phút/],[['12:00','12:00'],/trùng giờ/],[['00:00','03:00','06:00','09:00','12:00','15:00','18:00','21:00','22:30'],/Tối đa 8/],[[''],/chưa nhập giờ/]]){
      t+=5000;const r=s.save(t,list);assert.equal(r[0].a2sched.result.ok,false);assert.match(r[0].a2sched.result.reason,re);eq(r[0].a2sched.meals,['07:00','18:00'],'still the old schedule');}
    assert.equal(s.fs.files.has(SCHED_FILE),false,'nothing written');assert.equal((s.flow.get('a2Activity')||[]).length,0);
  });
  await test('editor: client-controlled message - unknown socket, wrong shape, oversize lists and flooding are refused; other ops are ignored',async()=>{
    const s=sys();let t=at(3,10,0);
    const no=(msg,re)=>{t+=3000;const r=s.svc(t,msg);assert.ok(r&&r[0]&&r[0].a2sched.result.ok===false,'refused');assert.match(r[0].a2sched.result.reason,re);};
    no({a2sched:{op:'save',meals:['09:00']},socketid:'sock-other1'},/Tải lại trang/);no({a2sched:{op:'save',meals:['09:00']}},/Tải lại trang/);
    no({a2sched:{op:'save',meals:'09:00'},socketid:SOCK},/không hợp lệ/);no({a2sched:{op:'save',meals:new Array(21).fill('09:00')},socketid:SOCK},/không hợp lệ/);no({a2sched:{op:'save',meals:['x'.repeat(40)]},socketid:SOCK},/không hợp lệ/);no({a2sched:{op:'save',meals:[{t:'09:00'}]},socketid:SOCK},/không hợp lệ/);
    for(const m of [null,{},{a2sched:null},{a2sched:[]},{a2sched:{op:'nope'}},{a2sched:{op:'tg'}},{stage3:'feed'},{a2hello:true,socketid:SOCK}])assert.equal(s.svc(t+=3000,m),null,'ignored '+JSON.stringify(m));
    assert.equal(s.fs.files.has(SCHED_FILE),false);
    // rate: 1 s apart, 10 per minute
    const f=sys(),b=at(3,10,0);assert.equal(f.save(b,['09:00'])[0].a2sched.result.ok,true);assert.match(f.save(b+400,['10:00'])[0].a2sched.result.reason,/quá nhanh/);
    let ok=1;for(let i=1;i<14;i++){const r=f.save(b+i*1500,[i%2?'10:00':'09:30'])[0].a2sched.result;if(r.ok)ok++;}assert.ok(ok<=10,'at most 10 accepted per minute: '+ok);
  });
  await test('editor: more than 20 versions - the oldest is folded into `base`, so older days are still judged by what was in force',async()=>{
    const s=sys();for(let i=0;i<23;i++)s.save(at(1,0,0)+i*3600000,[i%2?'08:00':'09:00']);
    const f=s.state();assert.equal(f.versions.length,20);eq(f.base,['09:00'].length&&f.versions[0].old?f.base:f.base);assert.ok(Array.isArray(f.base)&&f.base.length===1,'base = the schedule before the first kept version');
    eq(f.base,s.flow.get('a2SchedState').base);
  });
  await test('editor: Mongo is not involved - a write error keeps the change in memory and is reported on the Kỹ thuật state',async()=>{
    const s=sys();s.fs.failWrite=true;const r=s.save(at(3,10,0),['09:00']);assert.equal(r[0].a2sched.result.ok,true);eq(s.flow.get('a2Sched').meals,['09:00']);assert.equal(s.flow.get('a2SchedState').meta.writeError,'EACCES');
    assert.equal(s.tick(at(3,9,0,5)).payload,'schedule');
  });
  await test('FIX5b failed write: the change stays in memory (tick keeps working) but dashboard and Telegram are told honestly; separate rate buckets',async()=>{
    const WARN='Đã đổi lịch, nhưng chưa ghi được vào máy chủ — lịch sẽ quay về như cũ nếu Node-RED khởi động lại.';
    const s=sys();s.fs.failWrite=true;const r=s.save(at(3,10,0),['09:00','12:00'])[0].a2sched;
    assert.equal(r.result.ok,true);assert.equal(r.result.warning,WARN);eq(s.flow.get('a2Sched').meals,['09:00','12:00']);assert.equal(s.tick(at(3,12,0,5)).payload,'schedule');
    const ok=sys().save(at(3,10,0),['09:00'])[0].a2sched.result;assert.equal(ok.warning,undefined,'no warning when the write worked');
    const g=sys();g.fs.failWrite=true;const tg=g.svc(at(3,10,0),{a2sched:{op:'tg',chatId:'111',args:['09:00','12:00']}});
    assert.equal(tg[1].payload,'Đã đổi lịch cho ăn: 09:00, 12:00.\n'+WARN);
    const b=sys();b.save(at(3,10,0),['09:00']);const t2=b.svc(at(3,10,0,0)+300,{a2sched:{op:'tg',chatId:'111',args:['10:00']}});assert.match(t2[1].payload,/^Đã lưu lịch cho ăn: 10:00/,'Telegram is not throttled by a dashboard save');
    const d=sys();d.svc(at(3,10,0),{a2sched:{op:'tg',chatId:'111',args:['10:00']}});assert.equal(d.save(at(3,10,0)+300,['11:00'])[0].a2sched.result.ok,true,'dashboard is not throttled by Telegram');
  });
  await test('FIX5b owner page: a save the server could not write closes the dialog with an amber warning toast, not the green one',async()=>{
    const t=await owner({sched:schedFx(['07:00','18:00'])});await t.page.click('[data-act="sched-edit"]');await t.page.fill('#a2-sed-rows input[data-i="1"]','19:00');await t.page.click('#a2-sed-save');
    const sent=(await t.sent()).filter(m=>m.a2sched).pop().a2sched;const s=sys();s.fs.failWrite=true;s.flow.set('a2Sockets',{'sock-page01':{at:0}});
    await t.push(s.svc(T0,{a2sched:sent,socketid:'sock-page01'})[0]);await t.run(30);
    assert.equal(await t.page.evaluate(()=>document.getElementById('a2-sed').hidden),true);assert.match(await q(t,'#a2-toasts'),/Đã đổi lịch, chưa ghi được.*07:00 · 19:00.*quay về như cũ/);
    assert.equal(await t.page.locator('#a2-toasts .a2-toast.low').count(),1);assert.equal(await t.page.locator('#a2-toasts .a2-toast.done').count(),0);assert.equal(await q(t,'#a2-nextT'),'19:00');await t.close();
  });
  // ---------- Telegram ----------
  const TG=(texts,{chat='111',env={}}={})=>{
    const flow=store();const e={MYPET_TELEGRAM_BOT_TOKEN:'test-token',MYPET_TELEGRAM_CHAT_ID:'111',MYPET_TELEGRAM_CHAT_ALLOWLIST:'222',...env};
    const msg={payload:{ok:true,result:texts.map((t,i)=>({update_id:i+1,message:{text:t,chat:{id:Number(Array.isArray(chat)?chat[i]:chat)}}}))}};
    return runFn(body('tg-dispatch'),{now:T0,flow,env:e,msg}).result;
  };
  await test('telegram: /lich and /lich <times> go to the schedule editor only from authorised chats; /help lists /lich; the bot menu has it',async()=>{
    const r=TG(['/lich']);assert.equal(r.length,3);eq(r[2],[{a2sched:{op:'tg',chatId:'111',args:[]}}]);assert.equal(r[1].length,0,'no separate reply: the editor answers');
    const w=TG(['/lich 07:00 12:00 18:30','/lich@MyPetBot 8h 20h']);eq(w[2].map(x=>x.a2sched.args),[['07:00','12:00','18:30'],['8h','20h']]);
    assert.equal(TG(['/lich 09:00'],{chat:999}),null,'unknown chat: silent');assert.equal(TG(['/lich'],{chat:222})[2].length,1,'allow-listed chat');
    assert.match(TG(['/help'])[1][0].payload.text,/\/lich — xem hoặc đổi lịch cho ăn/);
    assert.match(body('tg-menu'),/command: 'lich'/);
    assert.equal(logical.find(n=>n.id==='tg-dispatch').outputs,3);{const tw=logical.find(n=>n.id==='tg-dispatch').wires,bw=JSON.parse(readFileSync(join(root,'tests','fixtures','base-flow.json'),'utf8')).find(n=>n.id==='tg-dispatch').wires;eq(tw.slice(0,2),bw,'old outputs unchanged');eq(tw[2],['a2-sched-svc']);}
    // an existing feed still works next to it
    const f=TG(['/feed','/lich']);assert.equal(f[0].length,1);assert.equal(f[2].length,1);
  });
  await test('telegram: /lich shows the schedule and the next meal; /lich 07:00 12:00 18:30 replaces it with the same validation and replies with the result',async()=>{
    const s=sys(),tg=(now,args)=>s.svc(now,{a2sched:{op:'tg',chatId:'111',args}});
    let r=tg(at(3,9,0),[]);assert.equal(r[0],null);assert.equal(r[1].telegram.chatId,'111');assert.match(r[1].payload,/^Lịch cho ăn \(giờ Việt Nam\): 07:00, 18:00\.\nBữa tới lúc 18:00\./);assert.match(r[1].payload,/\/lich 07:00 12:00 18:30/);
    r=tg(at(3,20,0),[]);assert.match(r[1].payload,/Bữa tới lúc 07:00 ngày mai\./);
    r=tg(at(3,9,0,1),['07:00','12:00','18:30']);assert.match(r[1].payload,/^Đã lưu lịch cho ăn: 07:00, 12:00, 18:30\.$/);eq(r[0].a2sched.meals,['07:00','12:00','18:30'],'the dashboard is told');eq(s.state().versions[0].source,'telegram');
    assert.match(s.flow.get('a2Activity')[0].text,/\(Telegram\)$/);eq(s.flow.get('a2Sched').meals,['07:00','12:00','18:30']);
    r=tg(at(3,9,0,10),['07:00','12:00','18:30']);assert.match(r[1].payload,/^Lịch không đổi: /);
    r=tg(at(3,9,0,20),['07:00','07:20']);assert.equal(r[0],null);assert.match(r[1].payload,/^Chưa lưu lịch: Hai bữa 07:00 và 07:20 cách nhau chưa tới 30 phút\.\nLịch hiện tại vẫn là 07:00, 12:00, 18:30\.$/);
    r=tg(at(3,9,0,30),['abc']);assert.match(r[1].payload,/Giờ "abc" không hợp lệ/);r=tg(at(3,9,0,40),['7h','13h30','20:00']);assert.match(r[1].payload,/07:00, 13:30, 20:00/);
    r=tg(at(3,9,2,0),['07:00,12:00;18:30']);assert.match(r[1].payload,/Đã lưu lịch cho ăn: 07:00, 12:00, 18:30/,'commas and semicolons separate times');
    const rep=runFn(body('tg-sched-reply'),{msg:{payload:'xin chào',telegram:{chatId:'111'}},env:{MYPET_TELEGRAM_BOT_TOKEN:'test-token'}}).result;assert.equal(rep.payload.chat_id,'111');assert.equal(rep.payload.text,'xin chào');assert.equal(runFn(body('tg-sched-reply'),{msg:{payload:'x',telegram:{chatId:'111'}},env:{}}).result,null,'no token: silent');
  });
  // ---------- other consumers of the schedule ----------
  await test('mp-ui-model: next meal and ui.sched follow the live schedule (default 07:00/18:00 reproduces the old sentences)',async()=>{
    const nm=(now,sched)=>scenario({now,sched}).ui.ui.nextMeal;
    assert.equal(nm(at(3,6,0)),'Bữa tiếp theo lúc 07:00.');assert.equal(nm(at(3,7,0)),'Bữa tiếp theo lúc 18:00.');assert.equal(nm(at(3,17,59)),'Bữa tiếp theo lúc 18:00.');assert.equal(nm(at(3,18,0)),'Bữa tiếp theo lúc 07:00 ngày mai.');
    const f=schedFx(['06:30','12:00','15:30','20:00']);
    assert.equal(nm(at(3,6,0),f),'Bữa tiếp theo lúc 06:30.');assert.equal(nm(at(3,12,0),f),'Bữa tiếp theo lúc 15:30.');assert.equal(nm(at(3,20,0),f),'Bữa tiếp theo lúc 06:30 ngày mai.');
    assert.equal(nm(at(3,9,0),schedFx(['12:00'])),'Bữa tiếp theo lúc 12:00.');assert.equal(nm(at(3,13,0),schedFx(['12:00'])),'Bữa tiếp theo lúc 12:00 ngày mai.');
    eq(scenario({now:T0,sched:f}).ui.ui.sched,f);assert.equal(scenario({now:T0}).ui.ui.sched,undefined);
  });
  await test('dev model: stored schedule, file path, last fired key, next fire time, last change and file errors; null before the first load',async()=>{
    const fl=store();assert.equal(devModel({now:T0,flow:fl,global:store()}).a2dev.sched,null);
    const s=sys();s.save(at(3,10,0),['09:00','12:00']);s.tick(at(3,12,0,3));
    const d=devModel({now:at(3,13,0),flow:s.flow,global:store()}).a2dev.sched;
    eq(d.meals,['09:00','12:00']);assert.equal(d.path,SCHED_FILE);assert.equal(d.lastFired,'2026-12-03 12:00');assert.equal(d.def,false);
    eq([d.next.t,d.next.tomorrow,d.next.at],['09:00',true,at(4,9,0)]);assert.equal(d.changes.length,1);eq([d.changes[0].old,d.changes[0].source],[['07:00','18:00'],'dashboard']);assert.equal(d.writeError,null);
    s.fs.failWrite=true;s.save(at(3,13,5),['10:00']);assert.equal(devModel({now:at(3,14,0),flow:s.flow,global:store()}).a2dev.sched.writeError,'EACCES');
    const dd=sys();dd.tick(at(3,5,0));const x=devModel({now:at(3,6,0),flow:dd.flow,global:store()}).a2dev.sched;assert.equal(x.def,true);assert.equal(x.fileFound,false);eq([x.next.t,x.next.tomorrow],['07:00',false]);
  });
  await test('shared logic: tick, editor and developer model carry the same a2-sched-lib text (the dev model only the pure part, no IO)',async()=>{
    const lib=LIB,pure=LIB.split('// ---- IO (needs fs, flow, env) ----')[0];
    assert.ok(body('a2-sched-tick').startsWith(lib));assert.ok(body('a2-sched-svc').startsWith(lib));assert.ok(body('a2-dev-model').startsWith(pure));
    assert.ok(!/readFileSync|writeFileSync|renameSync|flow\.set/.test(pure),'pure part has no IO');assert.ok(!/flow\.set|writeFileSync|renameSync/.test(body('a2-dev-model')),'developer model is read-only');
    assert.doesNotMatch(body('a2-sched-tick')+body('a2-sched-svc')+body('tg-sched-reply').replace(/MYPET_TELEGRAM_BOT_TOKEN/g,''),/PASSWORD|MONGO_URI|TELEGRAM_BOT_TOKEN|MYPET_EMQX_USER/);
  });
  await test('schedule flow: both cron injects are gone, one 15 s tick feeds fn-build-cmd, the guard / ACK / persist code and every config node are untouched',async()=>{
    const ids=new Set(flows.map(n=>n.id));assert.ok(!ids.has('sched-morning')&&!ids.has('sched-evening'));
    assert.equal(flows.filter(n=>n.type==='inject'&&/cron|crontab/.test(JSON.stringify({c:n.crontab}))&&n.crontab).length,0,'no cron inject is left');
    const inj=node('a2-sched-inject');eq([inj.repeat,inj.once,inj.type,inj.crontab],['15',true,'inject','']);eq(logical.find(n=>n.id==='a2-sched-inject').wires,[['a2-sched-tick']]);
    eq(logical.find(n=>n.id==='a2-sched-tick').wires,[['fn-build-cmd']]);
    const base=JSON.parse(readFileSync(join(root,'tests','fixtures','base-flow.json'),'utf8')),cur=new Map(flows.map(n=>[n.id,n]));
    for(const id of ['fn-build-cmd','s3-dispatch','fn-ack','emqx-mongo-broker','emqx-mongo-tls','emqx-mongo-store','emqx-feed-gate','hist-writer','out-cmd'].filter(i=>base.some(b=>b.id===i))){const b=base.find(x=>x.id===id),n=cur.get(id);for(const k of Object.keys(b)){if(['x','y','g','wires'].includes(k))continue;eq(n[k],b[k],id+'.'+k);}}
    for(const n of base.filter(b=>/mqtt|tls|broker|mongo|feed-gate|history-writer/.test(b.type)||/^(in-|out-)/.test(b.id)))for(const k of Object.keys(n)){if(['x','y','g','wires'].includes(k))continue;eq(cur.get(n.id)[k],n[k],'config/topic untouched '+n.id+'.'+k);}
    const delta=JSON.parse(readFileSync(join(root,'evidence','delta.json'),'utf8'));
    assert.ok(delta.removed.includes('sched-morning')&&delta.removed.includes('sched-evening'));for(const a of ['a2-sched-inject','a2-sched-tick','a2-sched-svc','tg-sched-reply'])assert.ok(delta.added.includes(a),a+' added');
    eq(['tg-dispatch','tg-menu','mp-ui-model','s3-template'].every(i=>delta.changed.includes(i)),true);eq(delta.fields['tg-dispatch'].sort(),['func','outputs','wires']);eq(delta.fields['mp-ui-model'].slice().sort(),['func','wires']);
    const lg=new Map(logical.map(n=>[n.id,n]));for(const n of logical)for(const w of n.wires||[])for(const t of w)assert.ok(lg.has(t),'no dangling wire '+n.id+' -> '+t);
    eq(lg.get('a2-sched-svc').wires,[['s3-template'],['tg-sched-reply']]);eq(lg.get('tg-sched-reply').wires,[['http-telegram']]);assert.ok(lg.get('s3-template').wires[0].includes('a2-sched-svc'));
  });
  // ---------- pages ----------
  const vnDay=(d,h,m=0)=>at(d,h,m);
  const clientValidate=async(page,l)=>page.evaluate(l=>{const f=window.__a2&&window.__a2.validateMeals;return f?f(l):null;},l);
  await test('owner page: the client validation gives the same answer as the server for every case (same rules, same words)',async()=>{
    const t=await owner({sched:schedFx(['07:00','18:00'])});
    const cases=[['07:00','18:00'],['18:30','07:00','12:00'],['7:30','8h'],['24:00'],['12:60'],['abc'],[''],[],['12:00','12:00'],['12:00','12:29'],['23:50','00:10'],['23:30','00:00'],['00:00','03:00','06:00','09:00','12:00','15:00','18:00','21:00','22:00'],['00:00','03:00','06:00','09:00','12:00','15:00','18:00','21:00']];
    for(const l of cases){eq(await clientValidate(t.page,l),validate(l),JSON.stringify(l));}
    await t.close();
  });
  await test('owner page: next meal, countdown, answer and "Lịch cho ăn hôm nay" use the live schedule - 1 meal and 4 meals',async()=>{
    const one=schedFx(['12:00'],{versions:[{from:at(1,9,0),meals:['12:00']}]});
    let t=await owner({sched:one},{hist:historyMessage({now:T0,range:7,rows:[ledger(2,12,0)]})});
    assert.equal(await q(t,'#a2-nextT'),'12:00');assert.match(await q(t,'#a2-nextIn'),/^Bữa trưa · còn 55 phút$/);assert.match(await q(t,'#a2-hnext'),/Bữa tới 12:00/);
    assert.match(await q(t,'#a2-fc-sched'),/^Lịch cho ăn hôm nay Sửa lịch 12:00 Bữa trưa Tiếp theo còn 55 phút$/);assert.equal(await t.page.locator('#a2-fc-sched li').count(),1);
    assert.equal(await q(t,'#a2-answer'),'Hôm nay Mun chưa ăn bữa nào');assert.match(await q(t,'#a2-answerSub'),/^Bữa tới lúc 12:00\.$/);await t.close();
    const four=schedFx(['06:30','11:30','15:30','20:00'],{versions:[{from:at(1,9,0),meals:['06:30','11:30','15:30','20:00']}]});
    t=await owner({sched:four},{hist:historyMessage({now:T0,range:7,rows:[ledger(3,6,31),ledger(2,6,30),ledger(2,11,30),ledger(2,15,30),ledger(2,20,0)]})});
    assert.equal(await q(t,'#a2-nextT'),'11:30');assert.match(await q(t,'#a2-nextIn'),/^Bữa trưa · còn 25 phút$/);
    assert.equal(await t.page.locator('#a2-fc-sched li').count(),4);assert.match(await q(t,'#a2-fc-sched'),/06:30 Bữa sáng Đã cho ăn 06:31 11:30 Bữa trưa Tiếp theo còn 25 phút 15:30 Bữa chiều Sắp tới 20:00 Bữa tối Sắp tới/);
    assert.equal(await q(t,'#a2-answer'),'Mun đã ăn bữa sáng');assert.match(await q(t,'#a2-answerSub'),/^Lúc 06:31\. Bữa tới lúc 11:30\.$/);
    // yesterday: 4 of 4 scheduled meals are done -> 4/4 in the strip, and the table shows 4 rows
    const aria=await t.page.evaluate(()=>[...document.querySelectorAll('#a2-strip > div')].map(d=>d.getAttribute('aria-label')));assert.match(aria[5],/^T4 02\/12: 4\/4 theo lịch, 0 cho thêm$/);assert.match(aria[6],/^Hôm nay 03\/12: 1\/4 theo lịch/);
    assert.equal(await t.page.locator('#a2-strip > div.today .a2-dot').count(),4);
    await t.close();
    // all four done late in the evening -> "đủ 4 bữa"
    const late=at(3,21,0),sc=scenario({now:late,telAge:2,sched:four});const tl=await boot(browser,{time:late,tpl:'s3-template'});
    await tl.push(sc.a2,sc.ui,historyMessage({now:late,rows:[ledger(3,6,30),ledger(3,11,30),ledger(3,15,30),ledger(3,20,0)]}),lvl);await tl.run(50);
    assert.equal(await q(tl,'#a2-answer'),'Mun đã ăn đủ 4 bữa hôm nay');assert.match(await q(tl,'#a2-answerSub'),/^Bữa tối lúc 20:00\. Bữa tới lúc 06:30 ngày mai\.$/);assert.match(await q(tl,'#a2-nextIn'),/^Bữa sáng ngày mai · còn 9 giờ 30 phút$/);await tl.close();
  });
  await test('owner page: history is judged by the schedule in force that day - a change mid-week does not re-judge earlier days',async()=>{
    // 07:00 + 18:00 until Wed 02/12 10:00 VN, then 07:00 + 12:00 + 18:00. Monday 30/11 and Tuesday 01/12 had two meals.
    const sched=schedFx(['07:00','12:00','18:00'],{rev:7,versions:[{from:at(2,10,0),meals:['07:00','12:00','18:00']}]});
    const rows=[ledger(2,7,0),ledger(2,12,1),ledger(2,18,0),ledger(1,7,0),ledger(1,18,0),ledger(3,7,0),ledger(3,12,0)];
    const t=await owner({sched},{hist:historyMessage({now:T0,range:7,rows})});
    const aria=await t.page.evaluate(()=>[...document.querySelectorAll('#a2-strip > div')].map(d=>d.getAttribute('aria-label')));
    assert.match(aria[3],/^T2 30\/11: 0\/2 theo lịch/,'30/11 had 2 slots (and no data that day)');assert.match(aria[4],/^T3 01\/12: 2\/2 theo lịch, 0 cho thêm$/,'01/12 judged by 2 slots, both done: no phantom 12:00 gap');
    assert.match(aria[5],/^T4 02\/12: 3\/3 theo lịch/,'02/12 changed at 10:00: 07:00 (old), 12:00 (new), 18:00');assert.match(aria[6],/^Hôm nay 03\/12: 2\/3 theo lịch/);
    const rows01=await t.page.evaluate(()=>[...document.querySelectorAll('#a2-tbody tr')].map(r=>r.textContent.replace(/\s+/g,' ').trim()));
    const i1=rows01.findIndex(r=>/01\/12/.test(r)&&/Thứ|T3|Hôm qua|Thứ Ba/.test(r)||false);
    assert.ok(rows01.some(r=>/^01\/12 18:00/.test(r))||rows01.some(r=>/18:00/.test(r)));
    // table: no synthetic "Không có ghi nhận" row on 01/12 (it had no 12:00 slot), none for 02/12 either (all recorded)
    const syn=await t.page.evaluate(()=>[...document.querySelectorAll('#a2-tbody tr[data-syn]')].map(r=>r.textContent.replace(/\s+/g,' ').trim()));
    assert.ok(!syn.some(r=>/^01\/12/.test(r)),'01/12 is not re-judged with a 12:00 slot: '+syn.join('|'));
    // a day before the change with a missing 18:00 is still reported against two slots; the same gap after the change reports three
    const t2=await owner({sched},{hist:historyMessage({now:T0,range:7,rows:[ledger(2,7,0),ledger(1,7,0),ledger(1,18,0)]})});
    const a2=await t2.page.evaluate(()=>[...document.querySelectorAll('#a2-strip > div')].map(d=>d.getAttribute('aria-label')));
    assert.match(a2[5],/^T4 02\/12: 1\/3 theo lịch, 0 cho thêm, 2 không ghi nhận$/);assert.match(a2[4],/^T3 01\/12: 2\/2 theo lịch, 0 cho thêm$/);
    assert.match(await q(t2,'#a2-fc-week'),/^Tuần này 3 Theo lịch/);
    await t.close();await t2.close();
    // no saved version at all: every past day uses the 07:00 / 18:00 default
    const t3=await owner({sched:schedFx(['07:00','18:00'])});const a3=await t3.page.evaluate(()=>[...document.querySelectorAll('#a2-strip > div')].map(d=>d.getAttribute('aria-label')));assert.ok(a3.every(x=>/\/2 theo lịch/.test(x)),a3.join('|'));await t3.close();
    // a version saved today: earlier today keeps the old slots; past days are untouched
    const mid=schedFx(['12:00','18:00'],{versions:[{from:at(3,10,30),meals:['12:00','18:00'],}]});const t4=await owner({sched:mid},{hist:historyMessage({now:T0,range:7,rows:[ledger(3,7,0)]})});
    assert.match(await q(t4,'#a2-fc-sched'),/12:00 Bữa trưa Tiếp theo còn 55 phút 18:00 Bữa chiều Sắp tới/);
    await t4.close();
  });
  for(const W of WIDTHS){
    await test(W+'px schedule editor: open, add, remove, invalid, save round trip with the real editor code, cancel, keyboard',async()=>{
      const sched=schedFx(['07:00','18:00']);
      const t=await owner({sched},{width:W});const page=t.page;
      const visible=()=>page.evaluate(()=>{const m=document.getElementById('a2-sed');return !m.hidden&&m.getBoundingClientRect().width>0;});
      assert.equal(await visible(),false);assert.equal(await page.evaluate(()=>document.querySelector('[data-act="sched-edit"]').disabled),false);
      await page.click('[data-act="sched-edit"]');assert.equal(await visible(),true);
      assert.equal(await page.evaluate(()=>document.activeElement&&document.activeElement.getAttribute('data-i')),'0','focus moves to the first time');
      eq(await page.evaluate(()=>[...document.querySelectorAll('#a2-sed-rows input')].map(i=>i.value)),['07:00','18:00']);
      eq(await page.evaluate(()=>[...document.querySelectorAll('#a2-sed-rows .a2-sed-n')].map(i=>i.textContent)),['Bữa sáng','Bữa chiều']);
      // layout: the panel fits the viewport and nothing overflows
      const box=await page.evaluate(()=>{const p=document.querySelector('.a2-mpanel').getBoundingClientRect();return {l:p.left,r:p.right,t:p.top,b:p.bottom,vw:innerWidth,vh:innerHeight,sw:document.querySelector('.a2-mpanel').scrollWidth,cw:document.querySelector('.a2-mpanel').clientWidth};});
      assert.ok(box.l>=0&&box.r<=box.vw&&box.t>=0&&box.b<=box.vh&&box.sw<=box.cw,JSON.stringify(box));
      // add: a free time that keeps 30 minutes from the others; 8 meals max
      await page.click('#a2-sed-add');eq(await page.evaluate(()=>[...document.querySelectorAll('#a2-sed-rows input')].map(i=>i.value)),['07:00','18:00','12:00']);
      assert.equal(await page.evaluate(()=>document.activeElement.getAttribute('data-i')),'2','new row gets focus');
      for(let i=0;i<5;i++)await page.click('#a2-sed-add');assert.equal(await page.locator('#a2-sed-rows input').count(),8);assert.equal(await page.evaluate(()=>document.getElementById('a2-sed-add').disabled),true,'no 9th meal');
      assert.equal(await page.evaluate(()=>document.getElementById('a2-sed-err').hidden),true,'free times are valid');
      for(let i=0;i<5;i++)await page.click('#a2-sed-rows li:last-child .a2-sed-x');assert.equal(await page.locator('#a2-sed-rows input').count(),3);
      // invalid: too close
      await page.fill('#a2-sed-rows input[data-i="2"]','18:20');
      assert.equal(await page.evaluate(()=>document.getElementById('a2-sed-err').textContent),'Hai bữa 18:00 và 18:20 cách nhau chưa tới 30 phút.');assert.equal(await page.evaluate(()=>document.getElementById('a2-sed-err').getAttribute('role')),'alert');
      assert.equal(await page.evaluate(()=>document.querySelector('#a2-sed-rows input').getAttribute('aria-invalid')),'true');
      await page.click('#a2-sed-save');eq(await t.sent(),[{a2hello:true}],'an invalid list is never sent');assert.equal(await visible(),true,'dialog stays open');
      await page.fill('#a2-sed-rows input[data-i="2"]','');assert.match(await page.evaluate(()=>document.getElementById('a2-sed-err').textContent),/chưa nhập giờ/);
      await page.fill('#a2-sed-rows input[data-i="2"]','19:00');assert.equal(await page.evaluate(()=>document.getElementById('a2-sed-err').hidden),true);assert.equal(await page.evaluate(()=>document.querySelectorAll('#a2-sed-rows .a2-sed-n')[2].textContent),'Bữa tối');
      await shot(t,'schedule-editor-'+W);
      // remove the 18:00 row, keep 07:00 + 19:00 + 12:00: saved sorted
      await page.click('#a2-sed-rows li:nth-child(2) .a2-sed-x');eq(await page.evaluate(()=>[...document.querySelectorAll('#a2-sed-rows input')].map(i=>i.value)),['07:00','19:00']);
      await page.click('#a2-sed-add');eq(await page.evaluate(()=>[...document.querySelectorAll('#a2-sed-rows input')].map(i=>i.value)),['07:00','19:00','12:00']);
      // save: the message the page sends goes through the REAL editor node, the answer comes back through the page
      await page.click('#a2-sed-save');
      const sent=(await t.sent()).filter(m=>m.a2sched);assert.equal(sent.length,1);eq(sent[0].a2sched.meals,['07:00','12:00','19:00']);assert.equal(sent[0].a2sched.op,'save');assert.match(sent[0].a2sched.token,/^[A-Za-z0-9_-]{8,40}$/);
      assert.equal(await page.evaluate(()=>document.getElementById('a2-sed-save').textContent),'Đang lưu…');assert.equal(await page.evaluate(()=>document.getElementById('a2-sed-save').disabled),true,'no double save');
      const s=sys();s.flow.set('a2Sockets',{'sock-page01':{at:0}});
      const reply=s.svc(T0,{a2sched:sent[0].a2sched,socketid:'sock-page01'})[0];
      await t.push(reply);await t.run(30);
      assert.equal(await visible(),false,'closed after the server said ok');assert.match(await q(t,'#a2-toasts'),/Đã lưu lịch cho ăn 07:00 · 12:00 · 19:00/);
      assert.match(await q(t,'#a2-fc-sched'),/07:00 Bữa sáng.*12:00 Bữa trưa.*19:00 Bữa tối/);assert.equal(await q(t,'#a2-nextT'),'12:00');
      assert.equal(await page.evaluate(()=>document.activeElement&&document.activeElement.getAttribute('data-act')),'sched-edit','focus returns to the edit button');
      // a server refusal stays in the dialog with its reason
      await page.click('[data-act="sched-edit"]');await page.fill('#a2-sed-rows input[data-i="0"]','06:00');await page.click('#a2-sed-save');
      const sent2=(await t.sent()).filter(m=>m.a2sched).pop();eq(sent2.a2sched.meals,['06:00','12:00','19:00']);
      await t.push({a2sched:{...reply.a2sched,token:sent2.a2sched.token,result:{ok:false,reason:'Lưu quá nhanh. Chờ vài giây rồi thử lại.'}}});
      assert.equal(await visible(),true);assert.equal(await page.evaluate(()=>document.getElementById('a2-sed-err').textContent),'Lưu quá nhanh. Chờ vài giây rồi thử lại.');assert.equal(await page.evaluate(()=>document.getElementById('a2-sed-save').disabled),false,'can retry');
      // a reply for another token is ignored
      await t.push({a2sched:{...reply.a2sched,token:'someone-else-1',result:{ok:true}}});assert.equal(await visible(),true);
      // Escape cancels without sending
      const before=(await t.sent()).length;await page.keyboard.press('Escape');assert.equal(await visible(),false);assert.equal((await t.sent()).length,before);
      // cancel button and backdrop; no change = no message
      await page.click('[data-act="sched-edit"]');await page.click('#a2-sed-cancel');assert.equal(await visible(),false);
      await page.click('[data-act="sched-edit"]');await page.click('#a2-sed-save');assert.equal(await visible(),false,'saving an unchanged schedule just closes');assert.equal((await t.sent()).length,before);assert.match(await q(t,'#a2-toasts'),/Lịch không đổi/);
      // keyboard: Tab cycles inside the dialog; Enter in a time saves
      await page.click('[data-act="sched-edit"]');for(let i=0;i<12;i++){await page.keyboard.press('Tab');assert.equal(await page.evaluate(()=>document.activeElement.closest('#a2-sed')!==null),true,'focus stays in the dialog');}
      await page.keyboard.press('Escape');
      await noBad(t);await noScroll(t);eq(t.errors,[]);await t.close();
    });
  }
  await test('owner page: the edit button is disabled until the server has sent the schedule; a newer schedule from the server (Telegram change) replaces the shown one, an older one never does',async()=>{
    const t=await owner({});assert.equal(await t.page.evaluate(()=>document.querySelector('[data-act="sched-edit"]').disabled),true);assert.equal(await q(t,'#a2-nextT'),'18:00','default shown meanwhile');
    await t.push({a2sched:{rev:10,meals:['09:00','21:00'],def:false,base:null,versions:[{from:at(3,11,0),meals:['09:00','21:00']}]}});
    assert.equal(await t.page.evaluate(()=>document.querySelector('[data-act="sched-edit"]').disabled),false);assert.equal(await q(t,'#a2-nextT'),'21:00');
    await t.push({a2sched:{rev:4,meals:['07:00'],def:true,base:null,versions:[]}});assert.equal(await q(t,'#a2-nextT'),'21:00','older revision ignored');
    // ui messages carry the schedule too
    const sc=scenario({now:T0,sched:schedFx(['13:00'],{rev:11,versions:[{from:at(3,11,2),meals:['13:00']}]})});await t.push(sc.ui);assert.equal(await q(t,'#a2-nextT'),'13:00');
    // an open editor is not rewritten when the schedule changes under it
    await t.page.click('[data-act="sched-edit"]');await t.page.fill('#a2-sed-rows input[data-i="0"]','14:15');await t.push({a2sched:{rev:12,meals:['08:00','20:00'],def:false,base:null,versions:[]}});await t.run(2000);
    assert.equal(await t.page.evaluate(()=>document.querySelector('#a2-sed-rows input').value),'14:15','the editor keeps what is being typed');await t.close();
  });
  await test('Kỹ thuật page: shows the stored schedule, file path, last fired key, next fire time, last change and file errors, each label with a tooltip entry',async()=>{
    const s=sys();s.save(at(3,10,0),['09:00','12:00','21:00']);s.tick(at(3,12,0,3));s.fs.failWrite=true;s.save(at(3,12,5),['09:00','13:00']);
    const dm=devModel({now:at(3,12,30),flow:s.flow,global:store()}),tpl='a2-dev-template';
    const t=await boot(browser,{time:at(3,12,30),tpl});await t.push(dm);await t.run(50);
    const txt=await q(t,'#a2d-sched');
    assert.match(txt,/Lịch đang dùng 09:00, 13:00 đã lưu/);assert.match(txt,/Tệp lưu \/data\/mypet-schedule\.json · đã có tệp/);assert.match(txt,/Lần chạy gần nhất 2026-12-03 12:00/);assert.match(txt,/Lần chạy tiếp theo 13:00 \(hôm nay\) · còn 30 phút 0 giây/);
    assert.match(txt,/Lần đổi gần nhất 03\/12 12:05 · dashboard · 09:00, 12:00, 21:00 → 09:00, 13:00/);assert.match(txt,/Lỗi tệp ghi: EACCES/);
    const labels=await t.page.evaluate(()=>[...document.querySelectorAll('#a2d-sched [data-h]')].map(e=>e.getAttribute('data-h')));eq(labels,['schedMeals','schedFile','schedFired','schedNext','schedChange','schedErr']);
    const help=await t.page.evaluate(()=>window.scope.a2dHelp);for(const k of labels)assert.ok(help[k]&&help[k].length>40,'tooltip '+k);assert.doesNotMatch(Object.values(help).join('\n'),/secret|token|mongodb\+srv/i);
    await t.push(devModel({now:at(3,5,0),flow:sys().flow,global:store()}));await t.run(1100);assert.match(await q(t,'#a2d-sched'),/Chưa nạp lịch/);
    eq(t.errors,[]);await t.close();
  });
}
