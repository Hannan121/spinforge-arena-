// One clean strike, measured: a striker thrown at a target sitting in the flat middle of the
// Pro Stadium. For each pairing, over N strikes (the target's wheel turned a little each time):
//   dv striker / target: speed each top picks up from the hit (clock speed, R per second);
//   tilt: how far each is thrown off upright (peak, degrees) in the half second after it;
//   stg: share of strikes that stagger it (knocked off balance);  smash: share labelled smash.
// docs/physics/05-testing-and-calibration.md.  node scripts/physics/recoil.mjs [N, default 12]
import { STADIUMS } from '../../src/stadiums.js';
import { createTop, createWorld, launch, step, TIME_SCALE } from '../../src/physics.js';
const N = +(process.argv[2] || 12);
const st = STADIUMS.find((s) => s.id === 'pro');
const base = { bolt: 'comet', ring: 'gale', paint: 'stock' };
const STRIKER = { ...base, wheel: 'talon', track: 't85', tip: 'f' };
const CASES = [
  ['heavy target (Rampart)', STRIKER, { ...base, wheel: 'rampart', track: 't85', tip: 'f' }],
  ['light target (Orbit)', STRIKER, { ...base, wheel: 'orbit', track: 't85', tip: 'f' }],
  ['light striker (Orbit) on Rampart', { ...STRIKER, wheel: 'orbit' }, { ...base, wheel: 'rampart', track: 't85', tip: 'f' }],
  ['target on rubber flat', STRIKER, { ...base, wheel: 'talon', track: 't85', tip: 'rf' }],
  ['target on flat', STRIKER, { ...base, wheel: 'talon', track: 't85', tip: 'f' }],
  ['target on ball', STRIKER, { ...base, wheel: 'talon', track: 't85', tip: 'b' }],
  ['target on sharp', STRIKER, { ...base, wheel: 'talon', track: 't85', tip: 's' }],
  ['tall target (H145, ball)', STRIKER, { ...base, wheel: 'talon', track: 'h145', tip: 'b' }],
  ['tall target (H145, flat)', STRIKER, { ...base, wheel: 'talon', track: 'h145', tip: 'f' }],
  ['tall striker on tall target (H145 both, flat)', { ...STRIKER, track: 'h145' }, { ...base, wheel: 'talon', track: 'h145', tip: 'f' }],
  ['tall striker on tall target (H145 both, ball)', { ...STRIKER, track: 'h145' }, { ...base, wheel: 'talon', track: 'h145', tip: 'b' }],
  ['low striker under a tall one (T85 at T230)', STRIKER, { ...base, wheel: 'talon', track: 't230', tip: 'f' }],
  ['low striker under H145 (plain track)', STRIKER, { ...base, wheel: 'talon', track: 'h145', tip: 'b' }],
  ['low striker under R145 (rubber band)', STRIKER, { ...base, wheel: 'talon', track: 'r145', tip: 'b' }],
  ['low striker under ED145 (free disc)', STRIKER, { ...base, wheel: 'talon', track: 'ed145', tip: 'b' }],
  ['low striker under GB145 (ball race)', STRIKER, { ...base, wheel: 'talon', track: 'gb145', tip: 'b' }],
];
const SPEED = +(process.env.SPEED || 2.2); // striker's approach, clock R per second
for (const [name, sb, tb] of CASES) {
  const acc = { dvA: 0, dvB: 0, tA: 0, tB: 0, sA: 0, sB: 0, smash: 0, hits: 0 };
  for (let k = 0; k < N; k++) {
    const a = createTop(sb, 0), b = createTop(tb, 1);
    const d = 0.32 * st.R;
    launch(a, { x: -d, z: 0, aim: 0, bank: 0, power: 0.8, perfect: false });
    launch(b, { x: 0, z: 0, aim: 0, bank: 0, power: 0.8, perfect: false });
    const w = createWorld(st, a, b);
    b.rimPhase = k * 2 * Math.PI / N; a.rimPhase = k * 1.3;
    const v = SPEED * st.R / TIME_SCALE;
    a.vx = v; a.vz = 0; b.vx = 0; b.vz = 0;
    let hit = null, t0 = 0, va0 = null, vb0 = null, tA = 0, tB = 0, sA = false, sB = false, smash = false;
    while (w.t < 1.5) {
      if (!hit) { va0 = [a.vx, a.vz]; vb0 = [b.vx, b.vz]; }
      step(w, 1 / 240);
      for (const e of w.events) if (e.type === 'clash') { if (!hit) { hit = true; t0 = w.t; } if (e.kind === 'smash') smash = true; }
      w.events.length = 0;
      if (hit) {
        tA = Math.max(tA, a.tilt); tB = Math.max(tB, b.tilt);
        if (a.stagger > 0) sA = true; if (b.stagger > 0) sB = true;
        if (w.t - t0 > 0.5) break;
      }
      if (hit && w.t - t0 > 0.02 && acc._m !== k) {
        acc._m = k;
        acc.dvA += Math.hypot(a.vx - va0[0], a.vz - va0[1]) * TIME_SCALE / st.R;
        acc.dvB += Math.hypot(b.vx - vb0[0], b.vz - vb0[1]) * TIME_SCALE / st.R;
      }
    }
    if (!hit) continue;
    acc.hits++; acc.tA += tA * 57.3; acc.tB += tB * 57.3; acc.sA += sA; acc.sB += sB; acc.smash += smash;
  }
  const n = Math.max(1, acc.hits);
  console.log(`${name.padEnd(44)} dv striker ${(acc.dvA / n).toFixed(2)} target ${(acc.dvB / n).toFixed(2)} | tilt ${(acc.tA / n).toFixed(0).padStart(2)} / ${(acc.tB / n).toFixed(0).padStart(2)} deg | stg ${(acc.sA / n * 100).toFixed(0).padStart(3)}% / ${(acc.sB / n * 100).toFixed(0).padStart(3)}% | smash ${(acc.smash / n * 100).toFixed(0)}% (${acc.hits}/${N})`);
}
