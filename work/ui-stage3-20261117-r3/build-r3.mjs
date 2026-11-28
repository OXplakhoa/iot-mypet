// R3 builder: production flow b9fad7c8… (source-flow.json) -> flows-stage3.json. Idempotent, offline.
// Changes only s3-template.format, s3-theme.format, s3-history.func. Every other node is copied as its raw text slice.
import {readFileSync,writeFileSync} from 'node:fs';import {createHash} from 'node:crypto';import {fileURLToPath} from 'node:url';import {dirname,join} from 'node:path';
const dir=dirname(fileURLToPath(import.meta.url)),read=n=>readFileSync(join(dir,n),'utf8'),sha=t=>createHash('sha256').update(t).digest('hex');
const BASE='b9fad7c8346d164bb619c1589a2785d939e1fd1adfacaf6de6ce9f184fd99ddc';
const source=read('source-flow.json');if(sha(source)!==BASE)throw Error('base mismatch');
function slices(s){let a=[],depth=0,start=-1,quoted=false,esc=false;for(let i=0;i<s.length;i++){const c=s[i];if(quoted){if(esc)esc=false;else if(c==='\\')esc=true;else if(c==='"')quoted=false;continue}if(c==='"'){quoted=true;continue}if(c==='{'){if(depth++===0)start=i}else if(c==='}'&&--depth===0){a.push([start,i+1])}}return a}
const spans=slices(source),nodes=spans.map(([a,b])=>JSON.parse(source.slice(a,b)));if(nodes.length!==112)throw Error('wrong count');
const by=Object.fromEntries(nodes.map(n=>[n.id,n]));
// Layout constants in the theme must match the dashboard sizing of this flow (ui_base sizes, group and cell size).
const sz=nodes.find(n=>n.type==='ui_base').site.sizes,g=by['s3-group'],t=by['s3-template'];
const groupW=Number(g.width)*sz.sx+(Number(g.width)-1)*sz.cx+2*sz.px,cellH=t.height*sz.sy+(t.height-1)*sz.cy;
const theme=read('stage3-theme.html');
for(const s of [`max-width:${groupW}px`,`min-height:${cellH}px`,`calc(100% - ${2*sz.gx}px)`])if(!theme.includes(s))throw Error('theme layout constant drift: '+s);
const change={'s3-template':{format:read('stage3-template.html')},'s3-theme':{format:theme},'s3-history':{func:read('stage3-history.js')}};
let out='',last=0;const changed=[];
for(let i=0;i<spans.length;i++){const [a,b]=spans[i],n=nodes[i],c=change[n.id];out+=source.slice(last,a);last=b;
  if(!c){out+=source.slice(a,b);continue}
  const before=JSON.stringify(n);for(const [k,v] of Object.entries(c)){if(!(k in n))throw Error('missing field '+k);n[k]=v}
  if(JSON.stringify(n)!==before)changed.push(n.id);
  out+=JSON.stringify(n,null,2).split('\n').map((l,j)=>j?'  '+l:l).join('\n');}
out+=source.slice(last);
writeFileSync(join(dir,'flows-stage3.json'),out);
const delta={base:BASE,added:[],removed:[],changed:changed.sort(),fields:Object.fromEntries(Object.entries(change).map(([id,c])=>[id,Object.keys(c)]))};
writeFileSync(join(dir,'evidence/delta.json'),JSON.stringify(delta,null,2)+'\n');
console.log('flows-stage3.json',sha(out),'nodes',nodes.length,'changed',changed.join(','));
