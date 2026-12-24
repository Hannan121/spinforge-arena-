// node scripts/physics/smash.mjs   (env ATK attacker rival, TGT targets comma list, SPD speeds in clock R/s; all three targets at four speeds takes several minutes)
// One head-on strike: attacker at speed v into a target at rest in the Pro bowl's flat middle.
// Prints the target's speed after (R/s, clock) for attacker weight x speed, plus the attacker's.
import { STADIUMS } from '../../src/stadiums.js';
import { RIVALS } from '../../src/parts.js';
import { createTop, createWorld, launch, step, TIME_SCALE } from '../../src/physics.js';
const st = STADIUMS.find((s) => s.id === 'pro');
const R = (n) => RIVALS.find((r) => r.name === n).build;
const N = 16, atk = process.env.ATK || 'Kestrel';
const targets = (process.env.TGT || 'Anvil,Umbra,Kestrel').split(',');
const speeds = (process.env.SPD || '2,4,6,8').split(',').map(Number), masses = [0.8, 1, 1.25];
function strike(tb, v, mk, tk = 1) {
  let dA = 0, dB = 0, n = 0, wall = 0;
  for (let k = 0; k < N; k++) {
    const a = createTop(R(atk), 0), b = createTop(tb, 1);
    launch(a, { x: -0.32 * st.R, z: 0, aim: 0, bank: 0, power: 0.8, perfect: false });
    launch(b, { x: 0, z: 0, aim: 0, bank: 0, power: 0.8, perfect: false });
    a.m *= mk; b.m *= tk;
    const w = createWorld(st, a, b);
    b.rimPhase = k * 2 * Math.PI / N; a.rimPhase = k * 1.3;
    a.vx = v * st.R / TIME_SCALE; a.vz = 0; b.vx = 0; b.vz = 0;
    let hit = false, t0 = 0, va0, vb0, done = false, maxR = 0;
    while (w.t < 3) {
      if (!hit) { va0 = [a.vx, a.vz]; vb0 = [b.vx, b.vz]; }
      step(w, 1 / 240);
      if (!hit && w.events.some((e) => e.type === 'clash')) { hit = true; t0 = w.t; }
      w.events.length = 0;
      if (hit && !done && w.t - t0 > 0.02) {
        done = true; n++;
        dA += Math.hypot(a.vx - va0[0], a.vz - va0[1]) * TIME_SCALE / st.R;
        dB += Math.hypot(b.vx - vb0[0], b.vz - vb0[1]) * TIME_SCALE / st.R;
      }
      if (hit) maxR = Math.max(maxR, Math.hypot(b.x, b.z) / st.R);
      if (hit && w.t - t0 > 1.5) break;
    }
    wall += maxR;
  }
  return [dB / n, dA / n, wall / N];
}
for (const tn of targets) {
  console.log(`\n${atk} into ${tn}: target's speed after the hit (attacker's recoil) [furthest out, share of R]`);
  console.log('weight \\ speed  ' + speeds.map((v) => `${v} R/s`.padEnd(22)).join(''));
  for (const mk of masses) {
    let line = `x${mk}`.padEnd(16);
    for (const v of speeds) { const [b, a, r] = strike(R(tn), v, mk); line += `${b.toFixed(2)} (${a.toFixed(2)}) [${r.toFixed(2)}]`.padEnd(22); }
    console.log(line);
  }
}
