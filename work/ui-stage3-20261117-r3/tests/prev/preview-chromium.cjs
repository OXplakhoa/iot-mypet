// Headless Chromium check of preview/stage3-preview.html (already-installed Playwright + chrome-headless-shell,
// every non-file: request aborted). Usage: PWCORE=<playwright-core dir> CHROME=<headless shell> SHOT_DIR=<dir> node tests/preview-chromium.cjs <preview path>
const {chromium}=require(process.env.PWCORE);
const url='file://'+process.argv[2];
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME,headless:true});
 const out={errors:[],results:{}};
 for(const width of [1440,390]){
  const ctx=await browser.newContext({viewport:{width,height:900}});
  await ctx.route('**/*',r=>r.request().url().startsWith('file:')?r.continue():r.abort());
  const page=await ctx.newPage();
  page.on('console',m=>{if(m.type()==='error'||m.type()==='warning')out.errors.push(width+' console '+m.type()+': '+m.text())});
  page.on('pageerror',e=>out.errors.push(width+' pageerror: '+e.message));
  await page.goto(url);await page.waitForTimeout(300);
  for(const s of ['scale','no-scale','offline','progress','timeout','refresh','feed','blocked']){
   await page.selectOption('#scenario',s);await page.waitForTimeout(250);
   for(const r of [7,30]){
    await page.click(`.seg button:nth-child(${r===7?1:2})`);await page.waitForTimeout(150);
    const m=await page.evaluate(()=>{const cal=document.querySelector('.s3 .main .card');const pg=document.querySelector('.s3 .page');return {rows:document.querySelectorAll('.s3 .cal details').length,calCard:Math.round(cal.getBoundingClientRect().height),page:Math.round(pg.getBoundingClientRect().height),raw:document.body.innerText.includes('{{'),hscroll:document.documentElement.scrollWidth>window.innerWidth}});
    out.results[width+' '+s+' '+r]=m;
   }
  }
  // S3-R1: open a day, run refresh fixture, check during loading
  await page.selectOption('#scenario','refresh');await page.click('.seg button:nth-child(1)');await page.waitForTimeout(300);
  await page.click('.s3 .cal details:nth-of-type(2) summary');
  const r1=[];for(const t of [600,1500,2200,3600]){await page.waitForTimeout(t-(r1.length?[600,1500,2200,3600][r1.length-1]:0));r1.push(await page.evaluate(()=>({rows:document.querySelectorAll('.s3 .cal details').length,open:document.querySelectorAll('.s3 .cal details[open]').length,hero:document.querySelector('.s3 h1').textContent,bowl:document.querySelector('.s3 .lab.bowl b').textContent})));}
  out.results[width+' S3-R1 refresh timeline']=r1;
  // S3-R2 feed
  await page.selectOption('#scenario','feed');await page.waitForTimeout(300);
  const msgs=[];await page.click('.s3 .feed .btn');for(let i=0;i<8;i++){await page.waitForTimeout(450);msgs.push(await page.evaluate(()=>document.querySelector('.s3 .feed p[role=status]').textContent));}
  out.results[width+' S3-R2 feed messages']=[...new Set(msgs)];
  await page.selectOption('#scenario','blocked');await page.waitForTimeout(300);await page.click('.s3 .feed .btn');await page.waitForTimeout(900);
  out.results[width+' S3-R2 blocked message']=await page.evaluate(()=>({msg:document.querySelector('.s3 .feed p[role=status]').textContent,steps:!!document.querySelector('.s3 .steps')}));
  if(width===1440){await page.selectOption('#scenario','scale');await page.click('.seg button:nth-child(2)');await page.waitForTimeout(300);await page.screenshot({path:process.env.SHOT_DIR+'/preview-1440-30d.png',fullPage:true});
   await page.click('.seg button:nth-child(1)');await page.waitForTimeout(200);
   const fut=await page.evaluate(()=>{const k=document.querySelector('.s3 .k.future');const c=getComputedStyle(k);return c.borderTopStyle+' '+c.borderTopWidth+' '+c.borderTopColor});out.results['future outline']=fut;}
  else await page.screenshot({path:process.env.SHOT_DIR+'/preview-390-7d.png',fullPage:true});
  await ctx.close();
 }
 await browser.close();console.log(JSON.stringify(out,null,1));
})().catch(e=>{console.error(e);process.exit(1)});
