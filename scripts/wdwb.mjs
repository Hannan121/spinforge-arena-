// Wide Defense against Wide Ball, both on 145 and otherwise the same top: where each one
// sits through the battle (distance from the centre as a fraction of the bowl), how fast
// it moves, and who wins. Matches what a real battle filmed from above shows.
//   node scripts/wdwb.mjs [runs]
import { RIVALS } from '../src/parts.js';
import { STADIUMS } from '../src/stadiums.js';
import { createTop, createWorld, launch, step, judge } from '../src/physics.js';
import { aiLaunch, DIFFICULTY } from '../src/ai.js';
const st = STADIUMS[0], N = +process.argv[2] || 30, dt = 1 / 240;
const base = RIVALS.find((r) => r.id === 'monolith').build;
const phases = [[0, 0.4], [0.4, 1]];
const acc = { wd: phases.map(() => ({ r: 0, v: 0, max: 0, n: 0 })), wb: phases.map(() => ({ r: 0, v: 0, max: 0, n: 0 })) };
const res = { wd: 0, wb: 0, draw: 0 }, fin = {}; let len = 0;
for (let i = 0; i < N; i++) {
  const a = createTop({ ...base, tip: 'wd', track: 'h145', mode: 'defense' }, 0);
  const b = createTop({ ...base, tip: 'wb', track: 'h145', mode: 'defense' }, 1);
  launch(a, aiLaunch(a.stats, st, 'stamina', DIFFICULTY.pro)); launch(b, aiLaunch(b.stats, st, 'stamina', DIFFICULTY.pro));
  const w = createWorld(st, a, b); let r = null; const log = [];
  while (!r) { step(w, dt); w.events.length = 0; r = judge(w);
    if (Math.round(w.t / dt) % 24 === 0) log.push([w.t, Math.hypot(a.x, a.z) / st.R, Math.hypot(a.vx, a.vz) / st.R, Math.hypot(b.x, b.z) / st.R, Math.hypot(b.vx, b.vz) / st.R]); }
  len += w.t; res[r.winner === a ? 'wd' : r.winner === b ? 'wb' : 'draw']++; fin[r.finish] = (fin[r.finish] || 0) + 1;
  for (const [t, ra, va, rb, vb] of log) { if (t < 2) continue; const f = t / w.t;
    phases.forEach(([p0, p1], k) => { if (f >= p0 && f < p1) for (const [key, rr, vv] of [['wd', ra, va], ['wb', rb, vb]]) {
      const q = acc[key][k]; q.r += rr; q.v += vv; q.max = Math.max(q.max, rr); q.n++; } }); }
}
for (const key of ['wd', 'wb']) console.log(key.toUpperCase(), phases.map(([p0, p1], k) => { const q = acc[key][k];
  return `${p0 * 100}-${p1 * 100}%: r ${(q.r / q.n).toFixed(2)} (max ${q.max.toFixed(2)}) speed ${(q.v / q.n).toFixed(2)}`; }).join('  |  '));
console.log('wins', res, 'finishes', fin, 'avg length', (len / N).toFixed(0) + 's');
