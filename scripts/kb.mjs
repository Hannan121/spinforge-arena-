import { RIVALS } from '../src/parts.js';
import { STADIUMS } from '../src/stadiums.js';
import { createTop, createWorld, launch, step, judge } from '../src/physics.js';
import { aiLaunch } from '../src/ai.js';
const st = STADIUMS[0];
const ra=RIVALS[+process.argv[2]||0], rb=RIVALS[+process.argv[3]||2];
let sp=[], reach=[];
for(let n=0;n<40;n++){
const a = createTop({ ...ra.build }, 0), b = createTop({ ...rb.build }, 1);
launch(a, aiLaunch(a.stats, st, ra.style)); launch(b, aiLaunch(b.stats, st, rb.style));
const w = createWorld(st, a, b); let res=null; let watch=-1, maxr=0;
while(!res){ const vb0=[b.vx,b.vz]; step(w,1/240);
 for(const e of w.events) if(e.type==='clash'){ sp.push(Math.hypot(b.vx,b.vz)); if(watch>0) reach.push(maxr); watch=60; maxr=0; }
 if(watch>0){ watch--; maxr=Math.max(maxr,Math.hypot(b.x,b.z)); if(watch===0) reach.push(maxr);} w.events.length=0; res=judge(w);} }
sp.sort((x,y)=>x-y); reach.sort((x,y)=>x-y);
const q=(arr,p)=>arr[Math.floor(arr.length*p)]?.toFixed(2);
console.log('B speed after hit p50',q(sp,.5),'p90',q(sp,.9),'max',q(sp,.999),' | max r within .25s p50',q(reach,.5),'p90',q(reach,.9));
