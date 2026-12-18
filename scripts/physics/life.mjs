// A flat-tip attacker alone, over its whole life: how long it spins, how it ends, and how
// fast it laps the bowl (from 1 s to 11 s). docs/physics/05-testing-and-calibration.md
//   node scripts/physics/life.mjs [stadium id, default classic] [tips, default rf,f]
import { STADIUMS } from '../../src/stadiums.js';
import { createTop, createWorld, launch, step } from '../../src/physics.js';
import { aiLaunch, DIFFICULTY } from '../../src/ai.js';
const st = STADIUMS.find((s) => s.id === (process.argv[2] || 'classic'));
for (const tip of (process.argv[3] || 'rf,f').split(',')) {
  const res = [];
  for (let k = 0; k < 6; k++) {
    const a = createTop({ bolt: 'comet', ring: 'gale', paint: 'stock', wheel: 'talon', track: 'w105', tip }, 0), b = createTop({ wheel: 'talon' }, 1);
    launch(a, aiLaunch(a.stats, st, 'attack', DIFFICULTY.pro)); b.state = 'asleep'; b.x = 999; b.z = 999; b.parked = true;
    const w = createWorld(st, a, b); let ang = 0, prev = null, tr = 0;
    while (a.state === 'spinning' && w.t < 90) { step(w, 1 / 120); w.events.length = 0;
      if (w.t > 1 && w.t < 11) { const an = Math.atan2(a.z, a.x); if (prev != null) { let d = an - prev; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; ang += d; } prev = an; tr = w.t; } }
    res.push(`${a.state === 'out' ? 'OUT:' + a.how : 'spun'} ${w.t.toFixed(0)}s ${(Math.abs(ang) / 2 / Math.PI / Math.max(0.1, tr - 1)).toFixed(2)}lap/s`);
  }
  console.log(st.id, tip.padEnd(3), res.join(' | '));
}
