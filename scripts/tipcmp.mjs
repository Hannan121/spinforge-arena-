// Compare tips on the same top, alone in the bowl: how long they spin, the spin they
// can still stand up at, and how fast they right themselves after being tipped over.
//   node scripts/tipcmp.mjs d wd b
import { RIVALS } from '../src/parts.js';
import { STADIUMS } from '../src/stadiums.js';
import { createTop, createWorld, launch, step } from '../src/physics.js';
const st = STADIUMS[0];
const tips = process.argv.slice(2).length ? process.argv.slice(2) : ['d', 'wd'];
const base = RIVALS.find((r) => r.id === 'monolith').build;
const tracks = ['t100', 'h145', 't230'];
function solo(tip, track, kickAt, lean) {
  const a = createTop({ ...base, tip, track, mode: 'defense' }, 0), b = createTop({ ...base }, 1);
  launch(a, { x: 0.3, z: 0, aim: Math.PI / 2, bank: 0.1, power: 0.85, perfect: false });
  b.state = 'asleep'; b.x = 999; b.z = 999; b.parked = true;
  const w = createWorld(st, a, b);
  const dt = 1 / 240; let kicked = false, back = null, maxTilt = 0, tl = 0, tn = 0, lateT = 0;
  while (a.state === 'spinning' && w.t < 300) {
    step(w, dt); w.events.length = 0;
    if (kickAt != null && !kicked && w.t >= kickAt) {
      // tip the spin axis over by `lean` radians, as a hit would
      const L = Math.hypot(a.Lx, a.Ly, a.Lz), sg = Math.sign(a.Lx * a.ax + a.Ly * a.ay + a.Lz * a.az);
      a.Lx = sg * L * Math.sin(lean); a.Ly = sg * L * Math.cos(lean); a.Lz = 0;
      a.ax = Math.sin(lean); a.ay = Math.cos(lean); a.az = 0; kicked = w.t;
    }
    if (a.s < 0.3) { tl += a.tilt; tn++; }
    if (kicked) { maxTilt = Math.max(maxTilt, a.tilt); if (back == null && w.t - kicked > 0.05 && a.tilt < 0.06) back = w.t - kicked; }
  }
  return { t: w.t, s: a.endS ?? a.s, back, out: a.state, late: tn ? tl / tn : 0, lateT: tn * dt };
}
for (const track of tracks) for (const tip of tips) {
  const r = solo(tip, track);
  const k = [0.25, 0.45].map((lean) => solo(tip, track, 20, lean));
  console.log(track.padEnd(6), tip.padEnd(4), 'spins', r.t.toFixed(1) + 's', 'sleeps at', (r.s * 100).toFixed(1) + '%', 'below 30%:', r.lateT.toFixed(0) + 's lean', (r.late * 57.3).toFixed(1) + '°',
    '| tipped .25:', k[0].back == null ? 'never' : k[0].back.toFixed(2) + 's', '(lasts ' + k[0].t.toFixed(0) + 's)',
    ' .45:', k[1].back == null ? 'never' : k[1].back.toFixed(2) + 's', '(lasts ' + k[1].t.toFixed(0) + 's)');
}
