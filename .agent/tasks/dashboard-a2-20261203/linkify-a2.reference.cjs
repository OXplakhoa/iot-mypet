const fs=require('fs');const {LANES}=require('./layout-a2.cjs');
const [,,inp,outp]=process.argv;const f=JSON.parse(fs.readFileSync(inp));
const byId=Object.fromEntries(f.map(n=>[n.id,n]));
const laneOf={};
for(const [tab,lanes] of Object.entries(LANES)) f.filter(n=>n.z===tab&&n.x!==undefined).forEach(n=>{laneOf[n.id]=lanes.findIndex(([,re])=>re.test(n.id))});
const inFor={};let pairs=0;const added=[];
const short=s=>String(s||'').slice(0,28);
for(const n of [...f]){
  if(laneOf[n.id]===undefined||!n.wires)continue;
  n.wires=n.wires.map((port,pi)=>{
    const keep=[],cross=[];
    port.forEach(d=>{(laneOf[d]!==undefined&&laneOf[d]!==laneOf[n.id]&&byId[d].z===n.z?cross:keep).push(d)});
    if(!cross.length)return port;
    const lo={id:`lo-${n.id}-${pi}`,type:'link out',z:n.z,name:`${short(n.name||n.id)} →`,mode:'link',links:[],x:0,y:0,wires:[]};
    added.push(lo);laneOf[lo.id]=laneOf[n.id];
    cross.forEach(d=>{
      let li=inFor[d];
      if(!li){li=inFor[d]={id:`li-${d}`,type:'link in',z:n.z,name:`→ ${short(byId[d].name||d)}`,links:[],x:0,y:0,wires:[[d]]};added.push(li);laneOf[li.id]=laneOf[d];}
      lo.links.push(li.id);li.links.push(lo.id);pairs++;
    });
    return [...keep,lo.id];
  });
}
f.push(...added);
// layout with explicit lanes
const L=require('./layout-a2.cjs');
for(const [tab,lanes] of Object.entries(L.LANES)){} 
fs.writeFileSync(outp,JSON.stringify({flows:f,laneOf},null,0));
console.log('cross edges',pairs,'link nodes',added.length);
