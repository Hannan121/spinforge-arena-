// Round tips and points, alone, launched with some sideways speed: do they keep looping round
// the bowl (as in reference video 1) or sink into the centre? Per 10 s window: mean radius
// (share of R) and net orbit rate (rev/s; the sign is the direction). Reads near r 0 with
// huge rev/s are a top sitting in the centre.
//   node scripts/physics/settle.mjs [stadium, default classic] [tips, default b,wb,d,wd,s,fs,f]
import { STADIUMS } from '../../src/stadiums.js';
import { createTop, createWorld, launch, step } from '../../src/physics.js';
const st = STADIUMS.find((s) => s.id === (process.argv[2] || 'classic'));
for (const tip of (process.argv[3] || 'b,wb,d,wd,s,fs,f').split(',')) {
  const a = createTop({ bolt: 'comet', ring: 'halo', wheel: 'rampart', track: 'h145', tip, paint: 'stock' }, 0), b = createTop({ wheel: 'talon' }, 1);
  launch(a, { x: 0.5 * st.R, z: 0, aim: Math.PI / 2, bank: 0.3, power: 0.85, perfect: false });
  b.state = 'asleep'; b.x = 999; b.z = 999; b.parked = true;
  const w = createWorld(st, a, b); const win = []; let cur = null;
  while (a.state === 'spinning' && w.t < 120) {
    step(w, 1 / 240); w.events.length = 0;
    const k = Math.floor(w.t / 10);
    if (!cur || cur.k !== k) { cur = { k, r: 0, n: 0, dth: 0, last: Math.atan2(a.z, a.x) }; win.push(cur); }
    const th = Math.atan2(a.z, a.x); let d = th - cur.last; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI;
    cur.dth += d; cur.last = th; cur.r += Math.hypot(a.x, a.z) / st.R; cur.n++;
  }
  console.log(tip.padEnd(3), `spins ${w.t.toFixed(0)}s |`, win.map((c) => `${c.k * 10}s r${(c.r / c.n).toFixed(2)} ${(c.dth / 2 / Math.PI / 10).toFixed(2)}`).join(' | '));
}
