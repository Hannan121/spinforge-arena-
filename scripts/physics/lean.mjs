// A top's lean over time: is it keeping its launch lean, and is it wobbling? Every 0.25 s:
// r (share of R out), L (tilt of its angular momentum from plumb, degrees: the slow, real
// lean) and n (nutation: how far its axis cones round that, degrees; a real top's is near 0).
// Lean that converges to the same value whatever the bank, or n that never dies, wipes out
// the launch (docs/physics/06, lesson 14).
//   node scripts/physics/lean.mjs [tip] [stadium] [seconds]
import { STADIUMS } from '../../src/stadiums.js';
import { createTop, createWorld, launch, step } from '../../src/physics.js';
const [tip = 'f', stId = 'classic', secArg = '3'] = process.argv.slice(2);
const st = STADIUMS.find((s) => s.id === stId);
for (const bank of [0, 1]) for (const [aimK, aim] of [['tan', Math.PI / 2 + 0.3], ['in', Math.PI]]) {
  const a = createTop({ bolt: 'comet', ring: 'gale', wheel: 'talon', track: 't85', tip, paint: 'stock' }, 0), b = createTop({ wheel: 'talon' }, 1);
  launch(a, { x: 0.55 * st.R, z: 0, aim, bank, power: 0.9, perfect: false });
  b.state = 'asleep'; b.x = 999; b.z = 999; b.parked = true;
  const w = createWorld(st, a, b); const out = [];
  for (let T = 0.25; T <= +secArg + 1e-9 && a.state === 'spinning'; T += 0.25) {
    while (w.t < T && a.state === 'spinning') { step(w, 1 / 240); w.events.length = 0; }
    const Ll = Math.hypot(a.Lx, a.Ly, a.Lz);
    const Lt = Math.acos(Math.min(1, Math.abs(a.Ly) / Ll)) * 57.3;
    const nut = Math.acos(Math.min(1, Math.abs(a.Lx * a.ax + a.Ly * a.ay + a.Lz * a.az) / Ll)) * 57.3;
    out.push(`r${(Math.hypot(a.x, a.z) / st.R).toFixed(2)} L${Lt.toFixed(0)} n${nut.toFixed(0)}`);
  }
  console.log(`${tip} bank ${bank} aim ${aimK}: ${out.join(' | ')}`);
}
