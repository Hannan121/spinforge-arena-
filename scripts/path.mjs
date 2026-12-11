import { RIVALS } from '../src/parts.js';
import { STADIUMS } from '../src/stadiums.js';
import { createTop, createWorld, launch, step } from '../src/physics.js';
const st = STADIUMS[0];
const ra = RIVALS[+(process.argv[2]||0)];
const a = createTop({ ...ra.build }, 0), b = createTop({ ...ra.build }, 1);
launch(a, { x: 3.5, z: 0, aim: Math.PI/2+0.4, bank: 0.8, power: 0.9 });
b.state='asleep'; b.x=99;
const w = createWorld(st, a, b);
let out=[];
for (let i=0;i<240*20 && a.state==='spinning';i++){ step(w,1/240); if(i%60===0) out.push(`${(i/240).toFixed(2)} r=${Math.hypot(a.x,a.z).toFixed(1)} v=${Math.hypot(a.vx,a.vz).toFixed(1)} s=${a.s.toFixed(2)} tilt=${a.tilt.toFixed(2)}`); }
console.log(out.join('\n')); console.log('end', a.state, w.t.toFixed(1));
