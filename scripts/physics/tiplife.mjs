// Tip stamina on one top: how long each tip keeps a top spinning alone, the same launch for all
// (the owner's order, docs/physics/05: free tips, sharps, Wide Defense, Metal Ball, Ball, Wide Ball,
// the flats, Rubber Flat last; lesson 84 gives the numbers on Rampart H145).
//   node scripts/physics/tiplife.mjs [tip | tip=spinDrag[:rise]] ...
//   TRACK=t100 WHEEL=talon node scripts/physics/tiplife.mjs s b sf f rf
// With no tips it runs the reference list.
import { STADIUMS } from '../../src/stadiums.js';
import { createTop, createWorld, launch, step } from '../../src/physics.js';

const st = STADIUMS.find((s) => s.id === (process.env.STADIUM || 'classic'));
const track = process.env.TRACK || 'h145', wheel = process.env.WHEEL || 'rampart';
const tips = process.argv.slice(2);
for (const arg of tips.length ? tips : ['fs', 'ms', 's', 'wd', 'mb', 'b', 'wb', 'mf', 'sf', 'hf', 'f', 'rf']) {
  const [tip, ov] = arg.split('=');
  const [dv, rv] = (ov || '').split(':');
  const a = createTop({ bolt: 'comet', ring: 'halo', wheel, track, tip, paint: 'stock' }, 0);
  const b = createTop({ wheel: 'talon' }, 1);
  if (dv) a.geo = { ...a.geo, spinDrag: +dv };
  if (rv) a.geo = { ...a.geo, rise: +rv };
  launch(a, { x: 0.3 * st.R, z: 0, aim: Math.PI / 2, bank: 0, axis: 'side', power: 0.9, perfect: false });
  b.state = 'asleep'; b.x = 999; b.z = 999; b.parked = true;
  const w = createWorld(st, a, b);
  while (a.state === 'spinning' && w.t < 400) { step(w, 1 / 60); w.events.length = 0; }
  console.log(arg.padEnd(14), `${w.t.toFixed(0).padStart(3)} s`, a.state === 'asleep' ? '' : a.state);
}
