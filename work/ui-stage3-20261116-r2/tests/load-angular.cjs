const fs=require('node:fs'), vm=require('node:vm');
function loadAngular(csp=false,onException=null){
 const noop=()=>{};
 function element(name){const e={nodeName:name.toUpperCase(),nodeType:1,style:{},childNodes:[],appendChild:noop,removeChild:noop,addEventListener:noop,removeEventListener:noop,getAttribute:()=>null,setAttribute(k,v){this[k]=v;if(k==='href'){const u=new URL(v,'http://offline.invalid/');for(const p of ['href','protocol','host','search','hash','hostname','port','pathname'])this[p]=u[p];}},querySelector:()=>null,querySelectorAll:()=>[]};return e;}
 const doc={nodeType:9,readyState:'loading',createElement:element,querySelector:q=>q.includes('ng-csp')?{getAttribute:()=>csp?'no-unsafe-eval;no-inline-style':'no-inline-style'}:null,querySelectorAll:()=>[],addEventListener:noop,removeEventListener:noop,getElementsByTagName:()=>[]};doc.documentElement=element('html');doc.head=element('head');doc.body=element('body');
 const win={document:doc,location:{href:'http://offline.invalid/'},Node:function(){},addEventListener:noop,removeEventListener:noop,setTimeout:noop,clearTimeout:noop,console};win.Node.prototype.contains=noop;win.window=win;doc.defaultView=win;
 vm.runInNewContext(fs.readFileSync(__dirname+'/angular.min.js','utf8'),{window:win,document:doc,console,URL,setTimeout:noop,clearTimeout:noop},{filename:'dashboard-bundled-angular-1.8.3.js'});
 const inj=win.angular.injector(['ng',function($provide){$provide.value('$rootElement',win.angular.element(doc));if(onException)$provide.value('$exceptionHandler',onException);}]);
 return {angular:win.angular,parse:inj.get('$parse'),interpolate:inj.get('$interpolate'),rootScope:inj.get('$rootScope')};
}
module.exports=loadAngular;
if(require.main===module){for(const csp of [false,true]){const a=loadAngular(csp);console.log(a.angular.version.full,csp,a.parse('true ? 0 : 1')({}),a.interpolate('{{x}}')({x:'—'}));}}
