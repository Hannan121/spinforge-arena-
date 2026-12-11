import { RIVALS } from '../src/parts.js';
import { STADIUMS } from '../src/stadiums.js';
import { createTop, createWorld, launch, step, judge } from '../src/physics.js';
import { aiLaunch } from '../src/ai.js';
const st = STADIUMS[0];
const ra=RIVALS[+process.argv[2]||0], rb=RIVALS[+process.argv[3]||2];
const a = createTop({ ...ra.build }, 0), b = createTop({ ...rb.build }, 1);
const la=aiLaunch(a.stats, st, ra.style), lb=aiLaunch(b.stats, st, rb.style);
launch(a, la); launch(b, lb);
console.log('launch a', JSON.stringify(la,(k,v)=>typeof v==='number'?+v.toFixed(2):v));
const w = createWorld(st, a, b); let res=null, i=0;
while(!res){ step(w,1/240); for(const e of w.events) console.log(w.t.toFixed(2), e.type, e.strength?.toFixed(2)??'', e.top?.side??'');
 w.events.length=0; if(i++%120===0) console.log(w.t.toFixed(1),'A r',Math.hypot(a.x,a.z).toFixed(2),'v',Math.hypot(a.vx,a.vz).toFixed(2),'s',a.s.toFixed(2),'t',a.tilt.toFixed(2),'| B r',Math.hypot(b.x,b.z).toFixed(2),'s',b.s.toFixed(2),'t',b.tilt.toFixed(2),'d',Math.hypot(a.x-b.x,a.z-b.z).toFixed(2)); res=judge(w);} 
console.log(res.finish, res.winner?.side);
