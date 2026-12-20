// A flat's whole life, in windows: does it slow down as its spin goes, and does its pattern
// (orbit or flower) follow its launch? Per window, mean over 4 launches round the bowl:
//   s: spin;  v: speed over the floor (clock R per second);  r: mean distance out (share of R);
//   c: share of time within 0.25 R;  p: centre passes per 10 s;  circ: |net angle| / angle
//   swept (1: circling one way; low: back and forth or petals).
//   node scripts/physics/lifepath.mjs [tip] [stadium] [banks, e.g. 0,1] [window s] [wheel] [track]
import { STADIUMS } from '../../src/stadiums.js';
import { createTop, createWorld, launch, step, TIME_SCALE } from '../../src/physics.js';
const [tip = 'f', stId = 'classic', banksArg = '0,1', winArg = '3', wheel = 'talon', track = 't85'] = process.argv.slice(2);
const st = STADIUMS.find((s) => s.id === stId);
const WIN = +winArg, N = 4;
for (const bank of banksArg.split(',').map(Number)) {
  const wins = [];
  let ends = [];
  for (let k = 0; k < N; k++) {
    const a = createTop({ bolt: 'comet', ring: 'gale', wheel, track, tip, paint: 'stock' }, 0), b = createTop({ wheel: 'talon' }, 1);
    const ang = k * Math.PI / 2;
    launch(a, { x: 0.55 * st.R * Math.cos(ang), z: 0.55 * st.R * Math.sin(ang), aim: ang + Math.PI / 2 + 0.3, bank, power: 0.9, perfect: false });
    b.state = 'asleep'; b.x = 999; b.z = 999; b.parked = true;
    const w = createWorld(st, a, b);
    let inC = false, prev = null;
    while (a.state === 'spinning' && w.t < 90) {
      step(w, 1 / 120); w.events.length = 0;
      const i = Math.floor(w.t / WIN);
      const g = (wins[i] ??= { n: 0, s: 0, v: 0, r: 0, c: 0, p: 0, net: 0, tot: 0, runs: new Set() });
      const r = Math.hypot(a.x, a.z) / st.R;
      g.n++; g.s += a.s; g.v += Math.hypot(a.vx, a.vz) * TIME_SCALE / st.R; g.r += r; g.runs.add(k);
      if (r < 0.25) { g.c++; if (!inC) g.p++; inC = true; } else if (r > 0.35) inC = false;
      const an = Math.atan2(a.z, a.x);
      if (prev != null && r > 0.1) { let d = an - prev; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; g.net += d; g.tot += Math.abs(d); }
      prev = an;
    }
    ends.push(w.t.toFixed(0));
  }
  console.log(`${tip} (${wheel} ${track}) in ${stId}, bank ${bank}: ends at ${ends.join(', ')} s`);
  wins.forEach((g, i) => {
    if (!g || g.n < 60) return;
    const runs = g.runs.size;
    console.log(`  ${String(i * WIN).padStart(2)}-${String((i + 1) * WIN).padEnd(2)}s s${(g.s / g.n).toFixed(2)} v${(g.v / g.n).toFixed(2)} r${(g.r / g.n).toFixed(2)} c${(100 * g.c / g.n).toFixed(0).padStart(3)}% p${(g.p / runs / WIN * 10).toFixed(0).padStart(3)} circ${(g.tot ? Math.abs(g.net) / g.tot : 0).toFixed(2)}${runs < N ? ` (${runs} still spinning)` : ''}`);
  });
}
