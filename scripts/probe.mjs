import { RIVALS } from '../src/parts.js';
import { STADIUMS } from '../src/stadiums.js';
import { createTop, createWorld, launch, step, judge } from '../src/physics.js';
import { aiLaunch, DIFFICULTY } from '../src/ai.js';
const st = STADIUMS.find(s=>s.id===(process.argv[2]||'classic'));
const [ra, rb] = [RIVALS[0], RIVALS[+process.argv[3]||2]];
let clashes=0, strong=[], maxv=0, minDist=[];
for (let i=0;i<30;i++){
  const a = createTop({ ...ra.build }, 0), b = createTop({ ...rb.build }, 1);
  launch(a, aiLaunch(a.stats, st, ra.style)); launch(b, aiLaunch(b.stats, st, rb.style));
  const w = createWorld(st, a, b); let res=null; let md=99;
  while(!res){ step(w,1/240); for(const e of w.events){ if(e.type==='clash'){clashes++; strong.push(e.strength);} } w.events.length=0;
    md=Math.min(md,Math.hypot(a.x-b.x,a.z-b.z)); maxv=Math.max(maxv,Math.hypot(b.vx,b.vz)); res=judge(w); }
  minDist.push(md.toFixed(2)+'@'+w.t.toFixed(0)+res.finish);
}
strong.sort((x,y)=>x-y);
console.log('clashes/battle',(clashes/30).toFixed(1),'median str',strong[strong.length>>1]?.toFixed(2),'p95',strong[(strong.length*.95)|0]?.toFixed(2),'max v of b',maxv.toFixed(2));
console.log(minDist.join(' '));
