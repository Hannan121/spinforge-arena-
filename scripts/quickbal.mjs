// Quick balance check: every rival against every other in one stadium, a few launches each.
// Prints each rival's win rate, how rounds end, and how many times tops touch per round.
//   node scripts/quickbal.mjs [runs per pair] [stadium id]
import { RIVALS } from '../src/parts.js';
import { STADIUMS } from '../src/stadiums.js';
import { createTop, createWorld, launch, step, judge } from '../src/physics.js';
import { aiLaunch, DIFFICULTY } from '../src/ai.js';
const N = +process.argv[2] || 3, st = STADIUMS.find((s) => s.id === (process.argv[3] || 'classic'));
const dt = 1 / 240, wins = {}, fin = {}; let clashes = 0, rounds = 0, len = 0;
for (const ra of RIVALS) for (const rb of RIVALS) { if (ra === rb) continue;
  for (let i = 0; i < N; i++) {
    const a = createTop({ ...ra.build }, 0), b = createTop({ ...rb.build }, 1);
    launch(a, aiLaunch(a.stats, st, ra.style, DIFFICULTY.pro)); launch(b, aiLaunch(b.stats, st, rb.style, DIFFICULTY.pro));
    const w = createWorld(st, a, b); let r = null;
    while (!r) { step(w, dt); for (const e of w.events) if (e.type === 'clash') clashes++; w.events.length = 0; r = judge(w); }
    rounds++; len += w.t; fin[r.finish] = (fin[r.finish] || 0) + 1;
    for (const x of [ra, rb]) (wins[x.id] ??= { w: 0, n: 0 }).n++;
    if (r.winner) wins[r.winner === a ? ra.id : rb.id].w++;
  } }
console.log(Object.entries(wins).map(([k, v]) => `${k} ${(100 * v.w / v.n).toFixed(0)}%`).join('  '));
console.log('finishes', JSON.stringify(fin), ' touches/round', (clashes / rounds).toFixed(0), ' avg length', (len / rounds).toFixed(0) + 's');
