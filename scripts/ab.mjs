import { RIVALS, WHEELS } from '../src/parts.js';
import { STADIUMS } from '../src/stadiums.js';
import { createTop, createWorld, launch, step, judge } from '../src/physics.js';
import { aiLaunch } from '../src/ai.js';
const st = STADIUMS[0];
const flip = process.argv[2]==='flip', nosteal = process.argv[3]==='nosteal';
const umbra = RIVALS[3];
let wins=0,n=0;
for (const rb of RIVALS) { if (rb===umbra) continue; let w0=0;
 for (let i=0;i<20;i++){ const a=createTop({...umbra.build},0), b=createTop({...rb.build},1);
  if(flip) a.stats.spin=1; if(nosteal) a.stats.steal=0;
  launch(a, aiLaunch(a.stats, st, umbra.style)); launch(b, aiLaunch(b.stats, st, rb.style));
  const w=createWorld(st,a,b); let res=null; while(!res){step(w,1/240); w.events.length=0; res=judge(w);} if(res.winner===a){wins++;w0++;} n++; }
 console.log(rb.id, w0);
}
console.log('umbra win', (100*wins/n).toFixed(0)+'%');
