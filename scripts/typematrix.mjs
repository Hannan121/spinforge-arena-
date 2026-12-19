// Type matchups: every rival against every other, grouped by launch style (attack, defense,
// stamina, balance). Prints each type's win rate against each other type, and how its wins come
// (ring-out or outspin). The intended triangle: attack beats stamina, stamina beats defense,
// defense beats attack; balance does well in two or three of those.
//   node scripts/typematrix.mjs [runs per pair] [stadium id]
import { RIVALS } from '../src/parts.js';
import { STADIUMS } from '../src/stadiums.js';
import { createTop, createWorld, launch, step, judge } from '../src/physics.js';
import { aiLaunch, DIFFICULTY } from '../src/ai.js';

const N = +process.argv[2] || 4;
const st = STADIUMS.find((s) => s.id === (process.argv[3] || 'classic'));
const TYPES = ['attack', 'defense', 'stamina', 'balance'];
const cell = {}, perRival = {};
const key = (a, b) => a + '>' + b;
for (const ra of RIVALS) for (const rb of RIVALS) {
  if (ra === rb) continue;
  for (let i = 0; i < N; i++) {
    const a = createTop({ ...ra.build }, 0), b = createTop({ ...rb.build }, 1);
    launch(a, aiLaunch(a.stats, st, ra.style, DIFFICULTY.pro)); launch(b, aiLaunch(b.stats, st, rb.style, DIFFICULTY.pro));
    const w = createWorld(st, a, b); let r = null;
    while (!r) { step(w, 1 / 240); w.events.length = 0; r = judge(w); }
    const c = (cell[key(ra.style, rb.style)] ??= { w: 0, n: 0, ko: 0 });
    c.n++;
    if (r.winner === a) { c.w++; if (r.finish === 'ringout') c.ko++; }
    const p = (perRival[ra.id] ??= { w: 0, n: 0, style: ra.style }); p.n++; if (r.winner === a) p.w++;
  }
}
const pct = (x) => (100 * x).toFixed(0).padStart(4) + '%';
console.log('row beats column (win %, ring-outs in brackets)   ' + TYPES.map((t) => t.padStart(12)).join(''));
for (const a of TYPES) {
  if (!RIVALS.some((r) => r.style === a)) continue;
  const cells = TYPES.map((b) => { const c = cell[key(a, b)]; return c ? `${pct(c.w / c.n)} (${c.ko})`.padStart(12) : '           -'; });
  console.log(a.padEnd(48) + cells.join(''));
}
console.log(Object.entries(perRival).map(([k, v]) => `${k}(${v.style[0]}) ${(100 * v.w / v.n).toFixed(0)}%`).join('  '));
