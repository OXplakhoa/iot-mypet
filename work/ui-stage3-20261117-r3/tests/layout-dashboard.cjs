// R3 layout test: runs the REAL node-red-dashboard 3.6.6 client (dist/index.html, app.min.js, app.min.css from the
// local npm cache copy) offline in headless Chromium. socket.io is replaced by a fake socket that delivers the same
// 'ui-controls' payload ui.js would build from the flow (ui_base site/theme, mytab, s3-group, s3-template, global
// s3-theme) and 'update-value' messages for s3-template. The dashboard's own uiCardPanel/uiMasonry/uiTemplate code
// sizes the group and the cell. History rows go through the flow's own s3-history function.
// Every non-file: request is aborted. Usage:
//   DASH=<node-red-dashboard dir> PWCORE=<playwright-core dir> CHROME=<headless shell> SCRATCH=<empty dir> SHOT_DIR=<dir> \
//   node tests/layout-dashboard.cjs <flow.json> [<flow.json> ...]
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {chromium}=require(process.env.PWCORE);
const DASH=process.env.DASH,SCRATCH=process.env.SCRATCH,SHOT_DIR=process.env.SHOT_DIR;
const pkg=JSON.parse(fs.readFileSync(path.join(DASH,'package.json'),'utf8'));if(pkg.version!=='3.6.6')throw Error('dashboard version '+pkg.version);
const WIDTHS=[360,390,768,1440];

function historyFor(flow,range,now){
  // fixture rows over 30 VN days: two scheduled meals, some weighed, some not, refusals, one manual, one late refusal
  const vn=new Date(now+7*3600000),start=Date.UTC(vn.getUTCFullYear(),vn.getUTCMonth(),vn.getUTCDate())-7*3600000,rows=[];
  const at=(d,h,m)=>start-d*86400000+(h*60+m)*60000;
  for(let d=0;d<30;d++){
    if(d===0){rows.push({event_at_utc:Math.min(now-60000,at(0,7,0)),cycle_status:'completed',source:'schedule',dispensed_g:null});continue}
    if(d%9===4)continue; // a day with no records
    rows.push({event_at_utc:at(d,7,1),cycle_status:'completed',source:'schedule',dispensed_g:d%3===0?null:18+d%5});
    if(d%7===3)rows.push({event_at_utc:at(d,19,10),cycle_status:'rejected_after_timeout',source:'schedule',dispensed_g:null}); // late receipt, outside ±30 min
    else rows.push({event_at_utc:at(d,18,2),cycle_status:d%5===2?'rejected':'completed',source:'schedule',dispensed_g:d%5===2?null:20+d%4});
    if(d%6===1)rows.push({event_at_utc:at(d,12,40),cycle_status:'completed',source:'manual',dispensed_g:15});
  }
  const func=flow.find(n=>n.id==='s3-history').func,st={s3Range:range,histBatch:{id:1,complete:true,results:{rows:{ok:true,rows}}}};
  class D extends Date{constructor(...a){super(...(a.length?a:[now]))}static now(){return now}}
  const r=vm.runInNewContext('(function(){'+func+'\n})()',{flow:{get:k=>st[k],set:(k,v)=>st[k]=v},context:{get:()=>undefined,set:()=>{}},node:{send:()=>{}},setTimeout:()=>{},Date:D,Number,String,Object,Math,isFinite});
  if(!r||!r.s3history||r.s3history.state!=='ready'||r.s3history.days.length!==range)throw Error('history fixture failed');
  return r.s3history;
}
function historyEmptyText(flow,now){const func=flow.find(n=>n.id==='s3-history').func,st={s3Range:7,histBatch:{id:2,complete:true,results:{rows:{ok:true,rows:[]}}}};class D extends Date{constructor(...a){super(...(a.length?a:[now]))}static now(){return now}}
  return vm.runInNewContext('(function(){'+func+'\n})()',{flow:{get:k=>st[k],set:(k,v)=>st[k]=v},context:{get:()=>undefined,set:()=>{}},node:{send:()=>{}},setTimeout:()=>{},Date:D,Number,String,Object,Math,isFinite}).s3history.todayText;}
function uiMsg(online){return {ui:{online,fresh:online,canFeed:online,nextMeal:'Bữa tiếp theo lúc 18:00.',state:online?'IDLE':'—',seq:online?84:'—',uptime:online?7352:'—',ageText:online?'4 giây trước':'12 phút trước',gateText:online?'Sẵn sàng':'Mất kết nối',blocked:'Máy đang làm một lần cho ăn khác. Chờ xong rồi thử lại.',unknown:1,pending:{}},levelValid:true,level:80};}
const OPTIONS={options:[{label:'cmd-20261116-180000-7f3a1b2c9d4e5f61 · 16/11 18:00 · Theo lịch',value:'cmd-20261116-180000-7f3a1b2c9d4e5f61'}],payload:''};

function harness(flow,dir){
  fs.cpSync(path.join(DASH,'dist'),dir,{recursive:true});
  const by=Object.fromEntries(flow.map(n=>[n.id,n])),base=flow.find(n=>n.type==='ui_base'),tab=by['mytab'],grp=by['s3-group'],tpl=by['s3-template'],thm=by['s3-theme'];
  const ctl={type:'template',order:tpl.order,width:tpl.width||grp.width,height:Number(tpl.height||0),format:tpl.format,templateScope:'local',theme:{},className:tpl.className||'',id:tpl.id};
  const payload={site:base.site,theme:base.theme,menu:[{id:tab.id,header:tab.name,order:tab.order,icon:tab.icon,disabled:tab.disabled,hidden:tab.hidden,theme:base.theme,items:[{header:{id:grp.id,name:grp.name,config:grp},items:[ctl],order:grp.order}]}],
    globals:[{type:'template',order:thm.order,width:thm.width||6,height:Number(thm.height||0),format:thm.format,templateScope:'global',theme:{},className:'',id:thm.id}]};
  const fake=`<script>(function(){var h={},sent=[];window.__sent=sent;var sock={id:'fake-socket',on:function(e,f){(h[e]=h[e]||[]).push(f)},removeListener:function(e,f){h[e]=(h[e]||[]).filter(function(x){return x!==f})},
emit:function(e,d){sent.push([e,d]);if(e==='ui-replay-state')setTimeout(function(){fire('ui-replay-done',{})},0)}};function fire(e,d){(h[e]||[]).slice().forEach(function(f){f(d)})}
window.io=function(){setTimeout(function(){fire('connect');fire('ui-controls',${JSON.stringify(payload).replace(/<\//g,'<\\/')})},50);return sock};
window.__push=function(msg){fire('update-value',{id:'s3-template',msg:msg})};})();</script>`;
  let html=fs.readFileSync(path.join(dir,'index.html'),'utf8');
  if(!html.includes('<script src="socket.io/socket.io.js"></script>'))throw Error('index.html shape');
  html=html.replace('<script src="socket.io/socket.io.js"></script>',fake).replace('<link rel="stylesheet/less" href="css/app.min.less">','').replace(` ng-include="'loading.html'"`,'');
  fs.writeFileSync(path.join(dir,'harness.html'),html);
  return 'file://'+path.join(dir,'harness.html')+'#!/0';
}

const MEASURE=()=>{const vw=innerWidth,panel=document.querySelector('ui-card-panel[node-id="s3-group"]'),cell=document.querySelector('md-card[node-id="s3-template"]');
  if(!panel||!cell||!document.querySelector('.s3 .page'))return {missing:true};
  const R=e=>{const r=e.getBoundingClientRect();return {l:Math.round(r.left*10)/10,r:Math.round(r.right*10)/10,t:Math.round(r.top*10)/10,w:Math.round(r.width*10)/10,h:Math.round(r.height*10)/10}};
  const scroller=(()=>{let e=panel.parentElement;while(e&&e!==document.body){const s=getComputedStyle(e);if(/(auto|scroll)/.test(s.overflowX+s.overflowY))return e;e=e.parentElement}return document.documentElement})();
  const pr=panel.getBoundingClientRect(),cr=cell.getBoundingClientRect(),clipped=[];
  for(const el of cell.querySelectorAll('*')){const r=el.getBoundingClientRect();if(!r.width&&!r.height)continue;if(getComputedStyle(el).visibility==='hidden')continue;
    const box=(el.matches('.card,details.dev,.top')?cell:(el.closest('.card,details.dev,.top')||cell)).getBoundingClientRect();
    if(r.right>box.right+0.5||r.left<box.left-0.5||r.right>vw+0.5||r.left<-0.5)clipped.push((el.className&&el.className.baseVal===undefined?el.tagName.toLowerCase()+'.'+String(el.className).split(' ').join('.'):el.tagName.toLowerCase())+' '+Math.round(r.left)+'..'+Math.round(r.right)+' box '+Math.round(box.left)+'..'+Math.round(box.right))}
  const btn=document.querySelector('.s3 .feed .btn'),cv=document.querySelector('#s3-cv'),bowl=document.querySelector('.s3 .lab.bowl b'),bs=getComputedStyle(bowl),cvr=cv.getBoundingClientRect();
  return {vw,docScrollW:document.documentElement.scrollWidth,scrollerOverflowX:scroller.scrollWidth-scroller.clientWidth,panel:R(panel),cell:R(cell),
    cellInnerScrollY:cell.scrollHeight-cell.clientHeight,cellInnerScrollX:cell.scrollWidth-cell.clientWidth,clipped,
    buttonClipped:btn.scrollWidth>btn.clientWidth+1,buttonText:btn.textContent.trim(),canvasOnScreen:cvr.width>100&&cvr.left>=0&&cvr.right<=vw,canvas:R(cv),
    bowlText:bowl.textContent,bowlLines:Math.round(bowl.getBoundingClientRect().height/parseFloat(bs.lineHeight)),rows:document.querySelectorAll('.s3 .cal details').length,
    totals:[...document.querySelectorAll('.s3 .cal .crow .tot')].map(e=>e.childNodes[0].textContent.trim()),raw:document.body.innerText.includes('{{')}};

(async()=>{
  const flows=process.argv.slice(2),browser=await chromium.launch({executablePath:process.env.CHROME,headless:true}),out={dashboard:pkg.version,errors:[],results:{}};
  const now=Date.now();
  for(const file of flows){
    const flow=JSON.parse(fs.readFileSync(file,'utf8')),tag=path.basename(path.dirname(file))+'/'+path.basename(file),h7=historyFor(flow,7,now),h30=historyFor(flow,30,now);
    for(const width of WIDTHS){
      const dir=fs.mkdtempSync(path.join(SCRATCH,'dash-')),url=harness(flow,dir);
      const ctx=await browser.newContext({viewport:{width,height:900},deviceScaleFactor:1});
      await ctx.route('**/*',r=>r.request().url().startsWith('file:')?r.continue():r.abort());
      const page=await ctx.newPage();
      page.on('pageerror',e=>out.errors.push(tag+' '+width+' pageerror: '+e.message));
      page.on('console',m=>{if(m.type()==='error')out.errors.push(tag+' '+width+' console: '+m.text())});
      await page.goto(url);await page.waitForSelector('.s3 .page',{timeout:15000});await page.waitForTimeout(600);
      const push=async m=>{await page.evaluate(m=>window.__push(m),m);await page.waitForTimeout(400)};
      await push(uiMsg(false));await push({s3history:h7});await push(OPTIONS);
      const r={};r.offline7=await page.evaluate(MEASURE);
      if(width===390||width===1440)await page.screenshot({path:path.join(SHOT_DIR,`${path.basename(file,".json")}-${width}-offline.png`),fullPage:false});
      await push(uiMsg(true));r.online7=await page.evaluate(MEASURE);
      const empty=JSON.parse(JSON.stringify(h7));empty.days.forEach(d=>d.meals=[]);empty.count=0;empty.todayText=flow===null?'':historyEmptyText(flow,now);empty.todayNote='';
      await push({s3history:empty});r.today0=await page.evaluate(MEASURE);
      if(width===1440)await page.screenshot({path:path.join(SHOT_DIR,`${path.basename(file,".json")}-${width}-today0.png`),clip:{x:0,y:0,width:1440,height:620}});
      await push({s3history:h7});
      await push({s3history:h30});
      await page.evaluate(()=>{document.querySelector('.s3 details.dev').open=true;const d=document.querySelectorAll('.s3 .cal details')[1];if(d)d.open=true});await page.waitForTimeout(300);
      await page.evaluate(()=>window.dispatchEvent(new Event('resize')));await page.waitForTimeout(400);
      r.online30open=await page.evaluate(MEASURE);
      out.results[tag+' '+width]=r;
      await ctx.close();fs.rmSync(dir,{recursive:true,force:true});
    }
  }
  await browser.close();
  // assertions: the last flow argument is the candidate, the first is the production base
  const cand=flows.at(-1),base=flows[0],key=(f,w)=>path.basename(path.dirname(f))+'/'+path.basename(f)+' '+w;let pass=0,fail=0;const lines=[];
  const check=(name,ok,info)=>{ok?pass++:fail++;lines.push((ok?'PASS ':'FAIL ')+name+(ok||info===undefined?'':' '+JSON.stringify(info)))};
  check('no page errors or console errors',out.errors.length===0,out.errors.slice(0,5));
  for(const w of WIDTHS){const r=out.results[key(cand,w)];for(const [st,m] of Object.entries(r)){const n=`candidate ${w}px ${st}`;
    check(n+': rendered, no raw {{',!m.missing&&!m.raw);if(m.missing)continue;
    check(n+': group and cell inside the screen',m.panel.l>=0&&m.panel.r<=w&&m.cell.l>=m.panel.l&&m.cell.r<=m.panel.r,[m.panel,m.cell]);
    check(n+': no horizontal scroll (document and dashboard scroller)',m.docScrollW<=w&&m.scrollerOverflowX<=0,[m.docScrollW,m.scrollerOverflowX]);
    check(n+': every element inside its card and the screen',m.clipped.length===0,m.clipped.slice(0,5));
    check(n+': no inner scroll in the template cell',m.cellInnerScrollY<=0&&m.cellInnerScrollX<=0,[m.cellInnerScrollY,m.cellInnerScrollX]);
    check(n+': feeder drawing on screen, feed button label not cut',m.canvasOnScreen&&!m.buttonClipped,[m.canvas,m.buttonClipped]);
    check(n+': "Hôm nay" value on one line',m.bowlLines===1,[m.bowlText,m.bowlLines]);
  }
    check(`candidate ${w}px: empty day shows "0 bữa" under the bowl and "—" totals`,r.today0.bowlText==='0 bữa'&&r.today0.totals.every(t=>t==='—'),[r.today0.bowlText,r.today0.totals]);
    check(`candidate ${w}px: fixture day without records shows "—", unweighed completed meal shows "Chưa cân"`,r.online7.totals.includes('—')&&r.online7.totals.includes('Chưa cân'),r.online7.totals);
  }
  for(const st of ['offline7','online7','today0']){const a=out.results[key(base,1440)][st],b=out.results[key(cand,1440)][st];
    check(`desktop 1440px ${st}: group and cell box identical to production`,JSON.stringify([a.panel,a.cell])===JSON.stringify([b.panel,b.cell]),[a.panel,b.panel,a.cell,b.cell]);}
  for(const w of [360,390,768]){const m=out.results[key(base,w)].offline7;check(`production reproduces the clip at ${w}px (control)`,m.panel.r>w&&m.clipped.length>0&&!m.canvasOnScreen,[m.panel,m.clipped.length])}
  {const m=out.results[key(base,390)].online30open;check('production reproduces S3R2-F2 inner scroll at 390px 30 days (control)',m.cellInnerScrollY>0,m.cellInnerScrollY)}
  {const m=out.results[key(base,1440)].today0;check('production reproduces "Hôm nay" on two lines at 1440px (control)',m.bowlLines>1,[m.bowlText,m.bowlLines])}
  out.checks=lines;console.log(JSON.stringify(out,null,1));console.error(lines.join('\n')+`\nLAYOUT: ${pass} PASS / ${fail} FAIL`);if(fail)process.exitCode=1;
})().catch(e=>{console.error(e);process.exit(1)});
