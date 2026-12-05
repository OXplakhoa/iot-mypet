// Browser side of the harness: a Node-RED-Dashboard-like host page + real AngularJS 1.8, compiling the
// ui_template HTML and running its <script> with `scope` exactly like the dashboard does.
import {readFileSync} from 'node:fs';import {join} from 'node:path';import {flows,node,root} from './lib.mjs';
const ANGULAR=join(root,'tests','angular.min.js');
// The rules Node-RED Dashboard 3.6.6 injects for every template (copied from the live stage page, theme-light)
const DASH_CSS=`body.nr-dashboard-theme{margin:0;background:#fafafa;font-family:-apple-system,BlinkMacSystemFont,sans-serif}
body.nr-dashboard-theme md-content{background:transparent;color:rgb(27,191,255);display:block}
.nr-dashboard-template{display:block;overflow-y:auto}
.nr-dashboard-template p{margin:.2em 0}.nr-dashboard-template h4{margin:.2em 0}.nr-dashboard-template h3{margin:.2em 0}.nr-dashboard-template h2{margin:.3em 0}.nr-dashboard-template h1{margin:.4em 0}
.nr-dashboard-theme .nr-dashboard-template path{fill:rgb(0,148,206)}
.nr-dashboard-template p,.nr-dashboard-template h1,.nr-dashboard-template h2,.nr-dashboard-template h3,.nr-dashboard-template h4{color:rgb(17,17,17)!important;background-color:rgb(255,255,255)!important}`;
export const themeCss=()=>node('s3-theme').format.replace(/<link[^>]*>/g,'');
export function hostHtml(){return `<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${DASH_CSS}</style>${themeCss()}</head><body class="nr-dashboard-theme"><md-content><div id="host" class="nr-dashboard-template"></div></md-content></body></html>`;}
// mount(templateId): compile html (without script), then run the script with scope
export async function boot(browser,{width=1440,height=900,reduced=false,time,tpl='s3-template'}){
  const ctx=await browser.newContext({viewport:{width,height},reducedMotion:reduced?'reduce':'no-preference',deviceScaleFactor:1});
  await ctx.route('**/*',r=>r.request().url().startsWith('http')?r.abort():r.continue());
  const page=await ctx.newPage(),errors=[];
  page.on('console',m=>{if(m.type()==='error'||m.type()==='warning')errors.push(m.type()+': '+m.text())});
  page.on('pageerror',e=>errors.push('pageerror: '+e.message));
  await page.clock.install({time:new Date(time)});
  await page.setContent(hostHtml());
  await page.addScriptTag({path:ANGULAR});
  const fmt=node(tpl).format,script=fmt.match(/<script>([\s\S]*?)<\/script>/)[1],html=fmt.replace(/<script>[\s\S]*?<\/script>/,'');
  await page.evaluate(({html,script})=>{
    window.__sent=[];
    const app=angular.module('h',[]);
    angular.bootstrap(document.documentElement,['h']);
    const inj=angular.element(document.documentElement).injector();
    inj.invoke(['$rootScope','$compile',($rootScope,$compile)=>{
      const scope=$rootScope.$new();window.scope=scope;scope.send=m=>window.__sent.push(JSON.parse(JSON.stringify(m)));
      const el=document.getElementById('host');el.innerHTML=html;$compile(el)(scope);scope.$digest();
      new Function('scope',script)(scope);
    }]);
    window.push=m=>{window.scope.msg=m;window.scope.$digest();};
  },{html,script});
  const api={ctx,page,errors,
    async push(...msgs){for(const m of msgs)await page.evaluate(m=>window.push(m),m);},
    async run(ms){await page.clock.runFor(ms);},
    sent:()=>page.evaluate(()=>window.__sent),
    async text(sel){return page.evaluate(s=>{const e=document.querySelector(s);return e?e.innerText:null},sel)},
    async close(){await ctx.close();}};
  return api;
}
