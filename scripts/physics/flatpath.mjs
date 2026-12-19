// How a flat moves for each launch angle: flower petals through the centre, or orbits round
// it (docs/physics/02-video-measurements.md, 06). Per bank, over 6 runs (1-12 s clock):
//   centre: share of time within 0.25 R of the centre;  passes: centre passes per 10 s;
//   ring: share of time 0.45-0.85 R out;  circ: |net angle| / total angle swept (1 = always
//   circling one way, 0 = back and forth);  spin: spin at 2, 6, 10 s (gradual or erratic);
//   jumps: biggest spin drop in any 0.25 s.
//   node scripts/physics/flatpath.mjs [stadium] [tip] [wheel] [track] [aim: tan|in|mid|all]
// aim: thrown round the bowl (tan), toward the centre (in) or halfway between (mid)
import { STADIUMS } from '../../src/stadiums.js';
import { createTop, createWorld, launch, step } from '../../src/physics.js';
const [stId = 'classic', tip = 'f', wheel = 'talon', track = 't85', aimArg = 'all'] = process.argv.slice(2);
const AIMS = { tan: Math.PI / 2 + 0.3, mid: Math.PI * 0.75, in: Math.PI };
const st = STADIUMS.find((s) => s.id === stId);
for (const aimK of aimArg === 'all' ? ['tan', 'mid', 'in'] : [aimArg]) for (const bank of [0, 0.5, 1]) {
  const agg = { centre: 0, ring: 0, passes: 0, circ: 0, s2: 0, s6: 0, s10: 0, jump: 0, out: 0 }; const N = 6;
  for (let k = 0; k < N; k++) {
    const a = createTop({ bolt: 'comet', ring: 'gale', wheel, track, tip, paint: 'stock' }, 0), b = createTop({ wheel: 'talon' }, 1);
    const ang = k * 1.05;
    launch(a, { x: 0.55 * st.R * Math.cos(ang), z: 0.55 * st.R * Math.sin(ang), aim: ang + AIMS[aimK], bank, power: 0.9, perfect: false });
    b.state = 'asleep'; b.x = 999; b.z = 999; b.parked = true;
    const w = createWorld(st, a, b);
    let n = 0, c = 0, rg = 0, passes = 0, inC = false, net = 0, tot = 0, prev = null, sHist = [], lastS = a.s, lastT = 0;
    while (w.t < 12 && a.state === 'spinning') {
      step(w, 1 / 120); w.events.length = 0;
      if (w.t - lastT >= 0.25) { agg.jump = Math.max(agg.jump, lastS - a.s); lastS = a.s; lastT = w.t; }
      for (const [tt, key] of [[2, 's2'], [6, 's6'], [10, 's10']]) if (Math.abs(w.t - tt) < 0.005) sHist.push([key, a.s]);
      if (w.t < 1) continue;
      const r = Math.hypot(a.x, a.z) / st.R; n++;
      if (r < 0.25) { c++; if (!inC) passes++; inC = true; } else if (r > 0.35) inC = false;
      if (r > 0.45 && r < 0.85) rg++;
      const an = Math.atan2(a.z, a.x);
      if (prev != null && r > 0.1) { let d = an - prev; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; net += d; tot += Math.abs(d); }
      prev = an;
    }
    if (a.state === 'out') agg.out++;
    agg.centre += c / Math.max(1, n) / N; agg.ring += rg / Math.max(1, n) / N; agg.passes += passes / Math.max(0.1, (Math.min(w.t, 12) - 1) / 10) / N;
    agg.circ += (tot ? Math.abs(net) / tot : 0) / N;
    for (const [key, v] of sHist) agg[key] += v / N;
  }
  console.log(`aim ${aimK.padEnd(3)} bank ${String(bank).padStart(4)}: centre ${(agg.centre * 100).toFixed(0).padStart(3)}%  passes ${agg.passes.toFixed(1).padStart(4)}/10s  ring ${(agg.ring * 100).toFixed(0).padStart(3)}%  circ ${agg.circ.toFixed(2)}  spin ${agg.s2.toFixed(2)}/${agg.s6.toFixed(2)}/${agg.s10.toFixed(2)}  worst 0.25s drop ${agg.jump.toFixed(2)}  out ${agg.out}/${N}`);
}
