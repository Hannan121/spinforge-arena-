// Upper attack: a low attacker (Talon W105 RF) against a tall defender (Rampart H145 WD), with
// the attacker's `upper` at 0 and at 0.6. Reports wins, how rounds end and how much of its
// spin the defender spends off the floor. docs/physics/04-parts-and-stadiums.md
//   node scripts/physics/upper.mjs [stadium, default classic]
import { STADIUMS } from '../../src/stadiums.js';
import { createTop, createWorld, launch, step, judge } from '../../src/physics.js';
import { aiLaunch, DIFFICULTY } from '../../src/ai.js';
const st = STADIUMS.find((s) => s.id === (process.argv[2] || 'classic'));
for (const up of [0, 0.6]) {
  const fin = {}; let air = 0, tt = 0, wins = 0; const N = 16;
  for (let k = 0; k < N; k++) {
    const a = createTop({ bolt: 'fang', ring: 'gale', wheel: 'talon', track: 'w105', tip: 'rf', paint: 'stock' }, 0);
    const b = createTop({ bolt: 'crown', ring: 'bastion', wheel: 'rampart', track: 'h145', tip: 'wd', paint: 'stock' }, 1);
    a.stats.upper = up;
    launch(a, aiLaunch(a.stats, st, 'attack', DIFFICULTY.pro)); launch(b, aiLaunch(b.stats, st, 'defense', DIFFICULTY.pro));
    const w = createWorld(st, a, b); let r = null;
    while (!r) { step(w, 1 / 120); w.events.length = 0; if (b.state === 'spinning') { tt++; if (!b.grounded) air++; } r = judge(w); }
    fin[r.finish] = (fin[r.finish] || 0) + 1; if (r.winner === a) wins++;
  }
  console.log(`upper ${up}: attacker wins ${wins}/${N}, finishes ${JSON.stringify(fin)}, defender airborne ${(100 * air / tt).toFixed(1)}% of its spin time`);
}
