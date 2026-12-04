// A2 builder: base flow (emqx-mongo-20261203-r3, 93 nodes) -> flows-a2.json. Idempotent, offline.
// Unchanged nodes are copied as their raw text. Changed nodes are re-serialised; added nodes are appended.
// Writes evidence/delta.json (added / removed / changed ids and the fields touched).
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';import {createRequire} from 'node:module';import {createHash} from 'node:crypto';import {fileURLToPath} from 'node:url';import {dirname,join} from 'node:path';
const dir=dirname(fileURLToPath(import.meta.url)),read=n=>readFileSync(join(dir,n),'utf8'),sha=t=>createHash('sha256').update(t).digest('hex');
const BASE_PATH=join(dir,'tests','fixtures','base-flow.json'); // copy of work/emqx-mongo-20261203-r3/flows-emqx-mongo.json, sha-checked below
const BASE='6971f51e7cfb66da5bde9c658d1a9b6489254174ae5db50cd94d6a06812b7cf1';
const source=readFileSync(BASE_PATH,'utf8');if(sha(source)!==BASE)throw Error('base sha mismatch');
function slices(s){let a=[],depth=0,start=-1,quoted=false,esc=false;for(let i=0;i<s.length;i++){const c=s[i];if(quoted){if(esc)esc=false;else if(c==='\\')esc=true;else if(c==='"')quoted=false;continue}if(c==='"'){quoted=true;continue}if(c==='{'){if(depth++===0)start=i}else if(c==='}'&&--depth===0){a.push([start,i+1])}}return a}
const spans=slices(source),nodes=spans.map(([a,b])=>JSON.parse(source.slice(a,b)));if(nodes.length!==93)throw Error('expected 93 nodes, got '+nodes.length);
const by=Object.fromEntries(nodes.map(n=>[n.id,n]));
const MAIN='7f3a1b2c9d4e5f61',HIST='hist-tab';

// ---- tab routes: dashboard routes are the index of the tab in order-sorted list ----
const tabs=nodes.filter(n=>n.type==='ui_tab'&&!n.disabled&&!n.hidden);
const devTab={id:'a2-tab-dev',type:'ui_tab',name:'Kỹ thuật',icon:'build',order:3,disabled:false,hidden:false};
const sorted=[...tabs,devTab].sort((x,y)=>x.order-y.order);
const OWNER=String(sorted.findIndex(t=>t.id==='mytab')),DEV=String(sorted.findIndex(t=>t.id==='a2-tab-dev'));
const sub=(t)=>t.replaceAll('__DEV_TAB__',DEV).replaceAll('__OWNER_TAB__',OWNER);
const theme=read('a2-theme.html'),tpl=sub(read('a2-template.html')),dev=sub(read('a2-dev.html'));
for(const [n,t] of [['theme',theme],['template',tpl],['dev',dev]])if(t.includes('{{'))throw Error(n+' contains an Angular interpolation');
const fn=n=>read('fn/'+n+'.js');
// FIX5: the schedule logic lives in one file and is pasted into the three nodes that need it (pure part only into the developer model)
const LIB=fn('a2-sched-lib'),IO_MARK='// ---- IO (needs fs, flow, env) ----';if(LIB.split(IO_MARK).length!==2)throw Error('a2-sched-lib: IO marker');
const LIB_PURE=LIB.split(IO_MARK)[0];
const SRC={'a2-sched-tick':LIB+'\n'+fn('a2-sched-tick'),'a2-sched-svc':LIB+'\n'+fn('a2-sched-svc'),'a2-dev-model':LIB_PURE+'\n'+fn('a2-dev-model'),'tg-sched-reply':fn('tg-sched-reply')};
for(const n of ['a2-tap','a2-owner-feed','a2-gate','a2-cache','a2-toast','a2-st-fn','a2-db-tap','emqx-level-result']){try{new Function('msg','flow','global','env','context','node','os','proc','fs','Date',fn(n))}catch(e){throw Error('syntax '+n+': '+e.message)}}
for(const n of Object.keys(SRC)){try{new Function('msg','flow','global','env','context','node','os','proc','fs','Date',SRC[n])}catch(e){throw Error('syntax '+n+': '+e.message)}}

// ---- edits to existing nodes ----
const change={};const touch=(id,k,v)=>{if(!by[id])throw Error('no node '+id);(change[id]??={})[k]=v};
const wires=id=>(change[id]?.wires??JSON.parse(JSON.stringify(by[id].wires)));
const addWire=(id,out,to)=>{const w=wires(id);if(!w[out].includes(to))w[out].push(to);touch(id,'wires',w)};
const swapWire=(id,out,from,to)=>{const w=wires(id),i=w[out].indexOf(from);if(i<0)throw Error('wire '+from+' not on '+id);w[out][i]=to;touch(id,'wires',w)};
touch('s3-theme','format',theme);
touch('s3-template','format',tpl);
touch('emqx-level-result','func',fn('emqx-level-result'));
swapWire('fn-event',1,'toast-alert','a2-toast');swapWire('fn-event',2,'toast-recover','a2-toast');
swapWire('fn-resolve-options',0,'s3-template','a2-dev-template');
addWire('mp-ui-model',0,'a2-dev-template');
addWire('mp-ui-tick',0,'a2-owner-feed');
for(const id of ['in-telemetry','in-status','in-event','in-ack'])addWire(id,0,'a2-tap');
addWire('s3-history-in',0,'a2-cache');
addWire('s3-template',0,'a2-sched-svc');   // FIX5: owner page saves the schedule (client data is validated inside the node)
addWire('s3-template',0,'a2-gate');
addWire('hist-writer',1,'a2-db-tap');
// FIX5: owner-editable schedule. The two fixed cron injects are replaced by one 15 s tick; /lich in Telegram; the owner page edits the list.
const sub1=(id,from,to)=>{const f=by[id].func;if(f.split(from).length!==2)throw Error('expected exactly one match in '+id+': '+from.slice(0,50));return f.replace(from,()=>to);};
{
  let f=by['tg-dispatch'].func;const rep=(a,b)=>{if(f.split(a).length!==2)throw Error('tg-dispatch: expected one match: '+a.slice(0,40));f=f.replace(a,()=>b);};
  rep("const replies = [];","const replies = [];\nconst sched = [];");
  rep("  } else if (first === '/help') {\n    text = '/status — trạng thái · /feed — cho ăn · /help — trợ giúp · /id — chat id';",
      "  } else if (first === '/lich') {\n    sched.push({ a2sched: { op: 'tg', chatId: chatId, args: raw.split(/\\s+/).slice(1) } });\n  } else if (first === '/help') {\n    text = '/status — trạng thái · /feed — cho ăn · /lich — xem hoặc đổi lịch cho ăn · /help — trợ giúp · /id — chat id';");
  rep("if (!feeds.length && !replies.length) return null;\nreturn [feeds, replies];","if (!feeds.length && !replies.length && !sched.length) return null;\nreturn [feeds, replies, sched];");
  touch('tg-dispatch','func',f);touch('tg-dispatch','outputs',3);
  const w=wires('tg-dispatch');w[2]=['a2-sched-svc'];touch('tg-dispatch','wires',w);
}
touch('tg-menu','func',sub1('tg-menu',"{ command: 'feed', description: 'Cho ăn' }","{ command: 'feed', description: 'Cho ăn' }, { command: 'lich', description: 'Xem hoặc đổi lịch cho ăn' }"));
touch('mp-ui-model','func',sub1('mp-ui-model',"ui.nextMeal=mins<420?'Bữa tiếp theo lúc 07:00.':mins<1080?'Bữa tiếp theo lúc 18:00.':'Bữa tiếp theo lúc 07:00 ngày mai.';",
  "const sch=flow.get('a2Sched'),meals=(sch&&Array.isArray(sch.meals)&&sch.meals.length)?sch.meals:['07:00','18:00'];\nconst nxt=meals.find(t=>(+t.slice(0,2))*60+(+t.slice(3,5))>mins);\nui.nextMeal=nxt?'Bữa tiếp theo lúc '+nxt+'.':'Bữa tiếp theo lúc '+meals[0]+' ngày mai.';ui.sched=sch||undefined;"));
const REMOVED=['toast-alert','toast-recover','sched-morning','sched-evening'];

// ---- added nodes ----
const F=(id,name,z,func,x,y,w,extra={})=>({id,type:'function',z,name,func,outputs:1,timeout:0,noerr:0,initialize:'',finalize:'',libs:[],x,y,wires:[w],...extra});
const added=[
  devTab,
  {id:'a2-group-dev',type:'ui_group',name:'Kỹ thuật',tab:'a2-tab-dev',order:1,disp:false,width:'24',collapse:false},
  {id:'a2-dev-template',type:'ui_template',z:MAIN,group:'a2-group-dev',name:'A2 Kỹ thuật',order:1,width:24,height:12,format:dev,storeOutMessages:false,fwdInMessages:false,resendOnRefresh:true,templateScope:'local',x:1500,y:1500,wires:[['s3-dispatch']]},
  F('a2-tap','A2 tap: topic stats + activity',MAIN,fn('a2-tap'),380,1700,[]),
  F('a2-owner-feed','A2 owner extras (2s)',MAIN,fn('a2-owner-feed'),380,1760,['s3-template']),
  F('a2-gate','A2 hello gate',MAIN,fn('a2-gate'),500,1820,['a2-cache']),
  F('a2-cache','A2 cache + sockets',MAIN,fn('a2-cache'),640,1820,['s3-template']),
  {id:'a2-uictl',type:'ui_ui_control',z:MAIN,name:'A2 dashboard sockets',events:'all',x:380,y:1820,wires:[['a2-cache']]},
  F('a2-toast','A2 toast for owner page',MAIN,fn('a2-toast'),640,1880,['s3-template']),
  {id:'a2-st-node',type:'status',z:MAIN,name:'A2 node status',scope:['in-telemetry','in-status','hist-writer'],x:380,y:1940,wires:[['a2-st-fn']]},
  F('a2-st-fn','A2 status collector',MAIN,fn('a2-st-fn'),640,1940,[]),
  {id:'a2-dev-tick',type:'inject',z:MAIN,name:'A2 dev refresh 2s',props:[{p:'payload'}],repeat:'2',crontab:'',once:true,onceDelay:'1',topic:'',payload:'',payloadType:'date',x:130,y:2000,wires:[['a2-dev-model']]},
  F('a2-dev-model','A2 developer model',MAIN,SRC['a2-dev-model'],380,2000,['a2-dev-template'],{libs:[{var:'os',module:'os'},{var:'proc',module:'process'},{var:'fs',module:'fs'}]}),
  F('a2-db-tap','A2 database tap',HIST,fn('a2-db-tap'),380,700,[]),
  {id:'a2-sched-inject',type:'inject',z:MAIN,name:'Lịch cho ăn: kiểm tra mỗi 15 giây',props:[{p:'payload'}],repeat:'15',crontab:'',once:true,onceDelay:'2',topic:'',payload:'',payloadType:'date',x:130,y:2060,wires:[['a2-sched-tick']]},
  F('a2-sched-tick','schedule tick',MAIN,SRC['a2-sched-tick'],380,2060,['fn-build-cmd'],{libs:[{var:'fs',module:'fs'}]}),
  F('a2-sched-svc','schedule editor',MAIN,SRC['a2-sched-svc'],380,2120,['s3-template'],{libs:[{var:'fs',module:'fs'}],outputs:2,wires:[['s3-template'],['tg-sched-reply']]}),
  F('tg-sched-reply','reply /lich',MAIN,SRC['tg-sched-reply'],640,2120,['http-telegram']),
];
for(const a of added)if(by[a.id])throw Error('id clash '+a.id);
const ids=new Set([...nodes.map(n=>n.id),...added.map(n=>n.id)]);
for(const n of [...nodes,...added])for(const w of (change[n.id]?.wires??n.wires??[]))for(const t of w)if(!ids.has(t)||REMOVED.includes(t))throw Error('dangling wire '+n.id+' -> '+t);

// ---- emit ----
const ser=n=>JSON.stringify(n,null,4).split('\n').map((l,j)=>j?'    '+l:l).join('\n');
const parts=[];const changed=[];
nodes.forEach((n,i)=>{
  if(REMOVED.includes(n.id))return;
  const c=change[n.id];
  if(!c){parts.push(source.slice(...spans[i]));return}
  const before=JSON.stringify(n);for(const [k,v] of Object.entries(c)){if(!(k in n))throw Error('missing field '+k+' on '+n.id);n[k]=v}
  if(JSON.stringify(n)!==before){changed.push(n.id);parts.push(ser(n))}else parts.push(source.slice(...spans[i]));
});
for(const a of added)parts.push(ser(a));
const out='[\n    '+parts.join(',\n    ')+'\n]\n';
JSON.parse(out);
mkdirSync(join(dir,'evidence'),{recursive:true});
const delta={base:BASE,baseNodes:93,resultNodes:JSON.parse(out).length,added:added.map(a=>a.id),removed:REMOVED,changed:changed.sort(),
  fields:Object.fromEntries(Object.entries(change).filter(([id])=>changed.includes(id)).map(([id,c])=>[id,Object.keys(c)])),dashboardRoutes:{owner:'#!/'+OWNER,dev:'#!/'+DEV}};
writeFileSync(join(dir,'evidence/delta.json'),JSON.stringify(delta,null,2)+'\n');

// ---- editor layout (FIX4): groups + link nodes, cosmetic only. Unchanged nodes keep their raw text.
const {layoutFlow}=createRequire(import.meta.url)('./layout-a2.cjs');
writeFileSync(join(dir,'evidence/flows-a2-pre-layout.json'),out);
const pre=JSON.parse(out),laid=layoutFlow(pre);
const rawById=new Map(slices(out).map(([a,b])=>{const t=out.slice(a,b);return [JSON.parse(t).id,t]}));
const preById=new Map(pre.map(n=>[n.id,n]));
const final='[\n    '+laid.map(n=>{const p=preById.get(n.id);return p&&JSON.stringify(p)===JSON.stringify(n)?rawById.get(n.id):ser(n)}).join(',\n    ')+'\n]\n';
JSON.parse(final);
writeFileSync(join(dir,'flows-a2.json'),final);
const L=JSON.parse(final);
const KEYS=['x','y','g','wires'];
const ldelta={pre:sha(out),nodesBefore:pre.length,nodesAfter:L.length,
  addedGroups:L.filter(n=>n.type==='group').map(n=>n.id),addedLinkOut:L.filter(n=>n.id.startsWith('lo-')).map(n=>n.id),addedLinkIn:L.filter(n=>n.id.startsWith('li-')).map(n=>n.id),
  changedFields:{},changedNodes:0};
for(const n of L){const p=preById.get(n.id);if(!p)continue;const ks=[...new Set([...Object.keys(p),...Object.keys(n)])].filter(k=>JSON.stringify(p[k])!==JSON.stringify(n[k]));if(ks.length){ldelta.changedNodes++;for(const k of ks)ldelta.changedFields[k]=(ldelta.changedFields[k]||0)+1;if(ks.some(k=>!KEYS.includes(k)))throw Error('layout touched '+n.id+': '+ks)}}
ldelta.linkPairs=ldelta.addedLinkOut.length;ldelta.crossGroupEdgesReplaced=L.filter(n=>n.id.startsWith('lo-')).reduce((a,n)=>a+n.links.length,0);
writeFileSync(join(dir,'evidence/delta-layout.json'),JSON.stringify(ldelta,null,2)+'\n');
console.log('flows-a2.json',sha(final),'nodes',L.length,'(pre-layout',pre.length+', sha '+sha(out).slice(0,8)+')','changed',changed.length,'added',added.length,'removed',REMOVED.length,'link out',ldelta.addedLinkOut.length,'link in',ldelta.addedLinkIn.length,'groups',ldelta.addedGroups.length,'routes',OWNER,DEV);
