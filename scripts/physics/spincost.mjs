// node scripts/physics/spincost.mjs
// Spin each top loses in one strike (share of launch spin), and over the next 1.5 s (recovery drive).
import { STADIUMS } from '../../src/stadiums.js';
import { RIVALS } from '../../src/parts.js';
import { createTop, createWorld, launch, step, TIME_SCALE } from '../../src/physics.js';
const st = STADIUMS.find((s) => s.id === 'pro');
const R = (n) => RIVALS.find((r) => r.name === n).build;
for (const [an, bn] of [['Kestrel', 'Anvil'], ['Kestrel', 'Umbra'], ['Harrier', 'Monolith'], ['Coil', 'Anvil']]) for (const v of [3, 6]) {
  let hitA = 0, hitB = 0, recA = 0, soloA = 0; const N = 8;
  for (let k = 0; k < N; k++) {
    for (const solo of [false, true]) {
      const a = createTop(R(an), 0), b = createTop(R(bn), 1);
      launch(a, { x: -0.32 * st.R, z: 0, aim: 0, bank: 0, power: 0.8, perfect: false });
      launch(b, { x: solo ? 0.9 * st.R : 0, z: solo ? 0.9 * st.R : 0, aim: 0, bank: 0, power: 0.8, perfect: false });
      const w = createWorld(st, a, b); b.rimPhase = k; a.rimPhase = k * 1.3;
      a.vx = v * st.R / TIME_SCALE; a.vz = 0; b.vx = 0; b.vz = 0;
      let sa0 = a.s, sb0 = b.s, hit = false, t0 = 0, s1 = 0, sb1 = 0;
      while (w.t < 2.5) {
        if (!hit) { sa0 = a.s; sb0 = b.s; }
        step(w, 1 / 240);
        if (!solo && !hit && w.events.some((e) => e.type === 'clash')) { hit = true; t0 = w.t; }
        w.events.length = 0;
        if (hit && !s1 && w.t - t0 > 0.03) { s1 = a.s; sb1 = b.s; hitA += sa0 - a.s; hitB += sb0 - b.s; }
        if (solo && w.t >= 2) { soloA += (1 - a.s); break; }
        if (hit && w.t - t0 > 1.5) { recA += s1 - a.s; break; }
      }
    }
  }
  console.log(`${an} into ${bn} at ${v} R/s: spin lost in the strike ${(hitA / N * 100).toFixed(1)}% attacker / ${(hitB / N * 100).toFixed(1)}% target; attacker's next 1.5 s ${(recA / N * 100).toFixed(1)}% (no hit, 2 s: ${(soloA / N * 100).toFixed(1)}% from launch)`);
}
