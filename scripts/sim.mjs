// Headless balance check: every rival vs every rival on every stadium, AI launches.
import { RIVALS } from '../src/parts.js';
import { STADIUMS } from '../src/stadiums.js';
import { createTop, createWorld, launch, step, judge } from '../src/physics.js';
import { aiLaunch, DIFFICULTY } from '../src/ai.js';

const N = Number(process.argv[2] || 60);
const dt = 1 / 240;
const tally = {}; const finishes = {}; let durations = [];
const lifeSolo = {}; const mx = {};
for (const st of STADIUMS) {
  for (const ra of RIVALS) for (const rb of RIVALS) {
    if (ra === rb) continue;
    for (let i = 0; i < N; i++) {
      const a = createTop({ ...ra.build }, 0), b = createTop({ ...rb.build }, 1);
      launch(a, aiLaunch(a.stats, st, ra.style, DIFFICULTY.pro));
      launch(b, aiLaunch(b.stats, st, rb.style, DIFFICULTY.pro));
      const w = createWorld(st, a, b);
      let res = null;
      while (!res) { step(w, dt); w.events.length = 0; res = judge(w); }
      durations.push(w.t);
      const k = st.id; tally[k] ??= {}; finishes[k] ??= {};
      finishes[k][res.finish] = (finishes[k][res.finish] || 0) + 1;
      for (const r of [ra, rb]) { tally[k][r.id] ??= { w: 0, n: 0 }; tally[k][r.id].n++; }
      if (res.winner) tally[k][res.winner === a ? ra.id : rb.id].w++;
      if (k === (process.argv[3] || 'classic')) { const key = ra.id + '>' + rb.id; mx[key] ??= 0; if (res.winner === a) mx[key]++; }
    }
  }
  // solo spin life (no opponent: launch other far away asleep)
  for (const ra of RIVALS) {
    const a = createTop({ ...ra.build }, 0), b = createTop({ ...ra.build }, 1);
    launch(a, aiLaunch(a.stats, st, ra.style, DIFFICULTY.champion));
    b.state = 'asleep'; b.x = 99; b.z = 99;
    const w = createWorld({ ...st, open: false, pockets: [], hop: Infinity }, a, b);
    while (a.state === 'spinning' && w.t < 400) step(w, dt);
    (lifeSolo[st.id] ??= {})[ra.id] = w.t.toFixed(0);
  }
}
for (const st of STADIUMS) {
  const row = Object.entries(tally[st.id]).map(([k, v]) => `${k} ${(100 * v.w / v.n).toFixed(0)}%`).join('  ');
  console.log(st.id.padEnd(8), row);
  console.log('        finishes', JSON.stringify(finishes[st.id]), 'solo life s', JSON.stringify(lifeSolo[st.id]));
}
durations.sort((a, b) => a - b);
console.log('duration median', durations[durations.length >> 1].toFixed(1), 'p10', durations[(durations.length * 0.1) | 0].toFixed(1), 'p90', durations[(durations.length * 0.9) | 0].toFixed(1));

console.log((process.argv[3] || 'classic') + ' matrix (row beats column, % of '+N+'):');
console.log('         '+RIVALS.map(r=>r.id.slice(0,7).padStart(8)).join(''));
for (const ra of RIVALS) console.log(ra.id.padEnd(9)+RIVALS.map(rb=>ra===rb?'       -':String(Math.round(100*(mx[ra.id+'>'+rb.id]||0)/N)).padStart(8)).join(''));
