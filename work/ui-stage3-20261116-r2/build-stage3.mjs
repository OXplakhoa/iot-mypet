import {readFileSync,writeFileSync} from 'node:fs';import {createHash} from 'node:crypto';import {fileURLToPath} from 'node:url';import {dirname,join} from 'node:path';
const dir=dirname(fileURLToPath(import.meta.url));const read=n=>readFileSync(join(dir,n),'utf8');const source=read('source-flow.json');if(createHash('sha256').update(source).digest('hex')!=='6ba212c403125ff8e2ab1b7f2e3c85711ba9547a44476a2d1e84ba9215d01271')throw Error('base mismatch');
function slices(s){let a=[],depth=0,start=-1,quoted=false,esc=false;for(let i=0;i<s.length;i++){const c=s[i];if(quoted){if(esc)esc=false;else if(c==='\\')esc=true;else if(c==='"')quoted=false;continue}if(c==='"'){quoted=true;continue}if(c==='{'){if(depth++===0)start=i}else if(c==='}'&&--depth===0){a.push(s.slice(start,i+1))}}return a}
const raw=slices(source), base=raw.map(JSON.parse), map=new Map(base.map(n=>[n.id,n]));if(base.length!==144)throw Error('wrong count');
const groups=['mygroup','mp-header-group','mp-control-group','mp-chart-group','mp-schedule-group','mp-history-group','mp-resolve-group','mp-details-group','hist-db-group'];
const widgets=base.filter(n=>groups.includes(n.group)).map(n=>n.id);const removed=new Set([...groups,...widgets,'mp-theme']);const changed=new Set();const get=id=>{changed.add(id);return map.get(id)};
for(const n of base){if(removed.has(n.id)||!n.wires)continue;const w=n.wires.map(out=>out.filter(id=>!removed.has(id)));if(JSON.stringify(w)!==JSON.stringify(n.wires)){if(n.id.startsWith('tg-'))throw Error('unexpected tg delta');get(n.id).wires=w;}}
get('mp-ui-model').wires[0].push('s3-template');
let m=get('mp-ui-model');m.func=m.func.replace('return [{ui,levelValid:valid,level:valid?d.levelPct:undefined}',`const vn=new Date(now+7*3600000), mins=vn.getUTCHours()*60+vn.getUTCMinutes();\nui.nextMeal=mins<420?'Bữa tiếp theo lúc 07:00.':mins<1080?'Bữa tiếp theo lúc 18:00.':'Bữa tiếp theo lúc 07:00 ngày mai.';\nui.state=d.state||'—'; ui.seq=d.msgSeq===undefined?'—':d.msgSeq; ui.uptime=d.uptimeS===undefined?'—':d.uptimeS;\nui.pending=pending; const h=flow.get('history')||[];const blocked=h.slice().reverse().find(x=>x.kind==='blocked');ui.blocked=blocked?blocked.summary:'—';\nreturn [{ui,levelValid:valid,level:valid?d.levelPct:undefined}`);
get('fn-resolve-options').wires[0].push('s3-template');
// S3-R2: observe fn-build-cmd's debug output (wires only; func untouched) to learn the requestId of a dashboard click.
get('fn-build-cmd').wires[2].push('s3-correlate');
const q=get('fn-hist-query');q.func=q.func.replace("flow.set('histRangeActive', false);", "if (msg && (msg.stage3range === 7 || msg.stage3range === 30)) flow.set('s3Range', msg.stage3range);\nconst s3Range = flow.get('s3Range') === 30 ? 30 : 7;\nflow.set('histRangeActive', true);").replace('todayStart - 6 * 86400000','todayStart - (s3Range - 1) * 86400000').replace("label: '7 ngày'","label: s3Range + ' ngày'");
get('fn-hist-ui-result').wires[6].push('s3-history');
const z='7f3a1b2c9d4e5f61';const nodes=[
{id:'s3-group',type:'ui_group',name:'MyPet Stage 3',tab:'mytab',order:1,disp:false,width:'24',collapse:false},
{id:'s3-theme',type:'ui_template',z,group:'',name:'Stage 3 theme',order:0,width:0,height:0,format:read('stage3-theme.html'),storeOutMessages:true,fwdInMessages:false,resendOnRefresh:true,templateScope:'global',x:130,y:1250,wires:[[]]},
{id:'s3-template',type:'ui_template',z,group:'s3-group',name:'Stage 3 Mun',order:1,width:24,height:33,format:read('stage3-template.html'),storeOutMessages:false,fwdInMessages:false,resendOnRefresh:true,templateScope:'local',x:900,y:1300,wires:[['s3-dispatch']]},
{id:'s3-dispatch',type:'function',z,name:'Stage 3 actions',func:read('stage3-dispatch.js'),outputs:4,timeout:0,noerr:0,x:1110,y:1300,wires:[['fn-build-cmd'],['fn-resolve'],['s3-range-out'],[]]},
{id:'s3-correlate',type:'function',z,name:'Stage 3 click to requestId',func:read('stage3-correlate.js'),outputs:1,timeout:0,noerr:0,x:1110,y:1360,wires:[['s3-template']]},
{id:'s3-range-out',type:'link out',z,name:'Stage 3 range request',mode:'link',links:['s3-range-in'],x:1280,y:1380,wires:[]},
{id:'s3-range-in',type:'link in',z:'hist-tab',name:'Stage 3 range request',links:['s3-range-out'],x:90,y:640,wires:[['fn-hist-query']]},
{id:'s3-history',type:'function',z:'hist-tab',name:'Stage 3 history presentation',func:read('stage3-history.js'),outputs:1,timeout:0,noerr:0,x:860,y:650,wires:[['s3-history-out']]},
{id:'s3-history-out',type:'link out',z:'hist-tab',name:'Stage 3 history',mode:'link',links:['s3-history-in'],x:1030,y:650,wires:[]},
{id:'s3-history-in',type:'link in',z,name:'Stage 3 history',links:['s3-history-out'],x:720,y:1320,wires:[['s3-template']]}
];
const chunks=[];for(let i=0;i<base.length;i++){const n=base[i];if(removed.has(n.id))continue;chunks.push(changed.has(n.id)?JSON.stringify(n,null,2).split('\n').map((l,j)=>j?'  '+l:l).join('\n'):raw[i]);}for(const n of nodes)chunks.push(JSON.stringify(n,null,2).split('\n').map((l,j)=>j?'  '+l:l).join('\n'));writeFileSync(join(dir,'flows-stage3.json'),'[\n  '+chunks.join(',\n  ')+'\n]\n');writeFileSync(join(dir,'evidence/delta.json'),JSON.stringify({added:nodes.map(n=>n.id),changed:[...changed].sort(),removed:[...removed].sort()},null,2)+'\n');console.log('candidate nodes',chunks.length,'added',nodes.length,'changed',changed.size,'removed',removed.size);
