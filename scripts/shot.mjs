import { RIVALS } from '../src/parts.js';
import { STADIUMS } from '../src/stadiums.js';
import { createTop, createWorld, launch, step } from '../src/physics.js';
const st = STADIUMS[0];
const b = createTop({ ...RIVALS[2].build }, 1), a = createTop({ ...RIVALS[2].build }, 0);
launch(b, { x: 1, z: 0.0, aim: 0.3, bank: 0, power: 1 }); b.vx = 7; b.vz = 0.5;
a.state='asleep'; a.x=-99;
const w = createWorld(st, a, b);
for (let i=0;i<240*1.5;i++){ step(w,1/240); for(const e of w.events) console.log(w.t.toFixed(2),e.type,e.how||'',e.strength?.toFixed(2)||''); w.events.length=0; if(i%12===0) console.log(w.t.toFixed(2),'r',Math.hypot(b.x,b.z).toFixed(2),'v',b.vx.toFixed(2),b.vz.toFixed(2),b.state); }
