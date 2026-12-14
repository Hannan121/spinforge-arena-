// Upper attack: a low attacker against a tall defender, with and without an upward ramp on
// its wheel (the test from the beta_physics handoff). Prints wins, how rounds end, and the
// share of the defender's time spent off the floor.
//   node scripts/upper.mjs [runs] [attacker wheel] [upper values, comma separated]
import { STADIUMS } from '../src/stadiums.js';
import { createTop, createWorld, launch, step, judge } from '../src/physics.js';
import { aiLaunch, DIFFICULTY } from '../src/ai.js';
const N = +process.argv[2] || 16, wheel = process.argv[3] || 'talon';
const uppers = (process.argv[4] || '0,0.6').split(',').map(Number);
const st = STADIUMS[0], dt = 1 / 240;
for (const up of uppers) {
  let wins = 0, air = 0, time = 0; const fin = {};
  for (let i = 0; i < N; i++) {
    const a = createTop({ bolt: 'fang', ring: 'gale', wheel, track: 'w105', tip: 'rf', paint: 'stock' }, 0);
    const b = createTop({ bolt: 'crown', ring: 'bastion', wheel: 'rampart', track: 'h145', tip: 'wd', paint: 'stock' }, 1);
    if (up >= 0) a.stats.upper = up;
    launch(a, aiLaunch(a.stats, st, 'attack', DIFFICULTY.pro)); launch(b, aiLaunch(b.stats, st, 'defense', DIFFICULTY.pro));
    const w = createWorld(st, a, b); let r = null;
    while (!r) { step(w, dt); w.events.length = 0; if (b.state === 'spinning') { time += dt; if (b.airborne) air += dt; } r = judge(w); }
    if (r.winner === a) wins++; fin[r.finish] = (fin[r.finish] || 0) + 1;
  }
  console.log(`upper ${up < 0 ? '(wheel\'s own)' : up}: attacker won ${wins}/${N}`, JSON.stringify(fin), `defender off the floor ${(100 * air / time).toFixed(0)}% of its time`);
}
