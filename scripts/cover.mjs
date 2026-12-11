import { RIVALS } from '../src/parts.js';
import { STADIUMS } from '../src/stadiums.js';
import { createTop, createWorld, launch, step } from '../src/physics.js';
import { aiLaunch } from '../src/ai.js';
const st = STADIUMS[0];
for (const ra of RIVALS) {
  const hist=[0,0,0,0,0,0]; let n=0;
  for (let k=0;k<10;k++){
  const a = createTop({ ...ra.build }, 0), b = createTop({ ...ra.build }, 1);
  launch(a, aiLaunch(a.stats, st, ra.style)); b.state='asleep'; b.x=99;
  const w = createWorld({...st,pockets:[],hop:Infinity}, a, b);
  for (let i=0;i<240*12 && a.state==='spinning';i++){ step(w,1/240); if(i%24===0){hist[Math.min(5,Math.floor(Math.hypot(a.x,a.z)))]++; n++;} }
  }
  console.log(ra.id.padEnd(9), hist.map(h=>(100*h/n).toFixed(0).padStart(3)+'%').join(' '));
}
