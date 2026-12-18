// Calibration against the two reference battle videos (docs/physics/02-video-measurements.md).
// Targets: a rubber flat laps the outer bowl ~1.3-1.6 times a second and hits ~every 0.6 s;
// ball and wide-defense tops wander slowly, 0.1-0.26 rev/s, 0.2-0.5 of the radius out.
//   node scripts/physics/calib.mjs [stadium id, default pro]
import { STADIUMS } from '../../src/stadiums.js';
import { createTop, createWorld, launch, step, judge } from '../../src/physics.js';
import { aiLaunch, DIFFICULTY } from '../../src/ai.js';
const st = STADIUMS.find((s) => s.id === (process.argv[2] || 'pro'));
const mid = (a) => { const s = [...a].sort((x, y) => x - y); return s[s.length >> 1]; };
const B = (o) => ({ bolt: 'comet', ring: 'gale', paint: 'stock', ...o });
// one top alone: median laps per second (after the first second), median radius, ring-outs
function solo(build, style, N = 5, T = 12) {
  const res = [];
  for (let k = 0; k < N; k++) {
    const a = createTop(build, 0), b = createTop(build, 1);
    launch(a, aiLaunch(a.stats, st, style, DIFFICULTY.pro)); b.state = 'asleep'; b.x = 999; b.z = 999; b.parked = true;
    const w = createWorld(st, a, b); let ang = 0, prev = null, rs = 0, n = 0;
    while (a.state === 'spinning' && w.t < T) { step(w, 1 / 120); w.events.length = 0;
      if (w.t > 1) { const an = Math.atan2(a.z, a.x); if (prev != null) { let d = an - prev; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; ang += d; } prev = an; rs += Math.hypot(a.x, a.z) / st.R; n++; } }
    res.push({ out: a.state === 'out', laps: Math.abs(ang) / 2 / Math.PI / Math.max(0.1, Math.min(w.t, T) - 1), r: rs / Math.max(1, n) });
  }
  return `laps/s ${mid(res.map((x) => x.laps)).toFixed(2)}  r ${mid(res.map((x) => x.r)).toFixed(2)} R  out ${res.filter((x) => x.out).length}/${N}`;
}
console.log(`stadium: ${st.name}`);
console.log('rubber flat (Talon W105 RF):  ', solo(B({ wheel: 'talon', track: 'w105', tip: 'rf' }), 'attack'));
console.log('flat        (Talon T85 F):    ', solo(B({ wheel: 'talon', track: 't85', tip: 'f' }), 'attack'));
console.log('ball        (Rampart H145 B): ', solo(B({ wheel: 'rampart', track: 'h145', tip: 'b' }), 'defense', 4, 20));
console.log('wide def    (Rampart H145 WD):', solo(B({ wheel: 'rampart', track: 'h145', tip: 'wd' }), 'stamina', 4, 20));
// hit rhythm: the rubber flat against a tall wide-defense defender
const gaps = [], fin = {}; let wins = 0;
for (let k = 0; k < 8; k++) {
  const a = createTop(B({ wheel: 'talon', track: 'w105', tip: 'rf' }), 0), b = createTop(B({ wheel: 'rampart', ring: 'bastion', track: 'h145', tip: 'wd' }), 1);
  launch(a, aiLaunch(a.stats, st, 'attack', DIFFICULTY.pro)); launch(b, aiLaunch(b.stats, st, 'defense', DIFFICULTY.pro));
  const w = createWorld(st, a, b); let r = null, last = -9;
  while (!r) { step(w, 1 / 120); for (const e of w.events) if (e.type === 'clash' && e.strength > 0.3 && w.t - last > 0.15) { if (last > 0) gaps.push(w.t - last); last = w.t; } w.events.length = 0; r = judge(w); }
  fin[r.finish] = (fin[r.finish] || 0) + 1; if (r.winner === a) wins++;
}
console.log(`duel RF vs WD: hit gap median ${gaps.length ? mid(gaps).toFixed(2) + ' s' : '-'}, attacker wins ${wins}/8 ${JSON.stringify(fin)}`);
