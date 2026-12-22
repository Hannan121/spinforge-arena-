// How long each kind of top spins alone, against real solo times (docs/physics/02): stamina
// tops 2-3 min, balls in between, a metal flat 1.5-2 min, a rubber flat 1-1.15 min.
// Each build is launched alone, 4 times round the bowl, as a player would (aim along the
// bowl, power 0.9) and as the computer launches its style; medians in seconds.
//   node scripts/physics/solo.mjs [stadium, default classic] [only builds whose name has this]
import { STADIUMS } from '../../src/stadiums.js';
import { createTop, createWorld, launch, step } from '../../src/physics.js';
import { aiLaunch, DIFFICULTY } from '../../src/ai.js';
const st = STADIUMS.find((s) => s.id === (process.argv[2] || 'classic'));
const base = { bolt: 'comet', ring: 'gale', paint: 'stock' };
const BUILDS = [
  ['stamina: Orbit H145 Sharp', { ...base, ring: 'halo', wheel: 'orbit', track: 'h145', tip: 's' }, 'stamina', '2-3 min'],
  ['stamina: Orbit H145 Wide Defense', { ...base, ring: 'halo', wheel: 'orbit', track: 'h145', tip: 'wd' }, 'stamina', '2-3 min'],
  ['defense: Rampart H145 Defense', { ...base, ring: 'halo', wheel: 'rampart', track: 'h145', tip: 'd' }, 'defense', ''],
  ['ball: Rampart H145 Ball', { ...base, ring: 'halo', wheel: 'rampart', track: 'h145', tip: 'b' }, 'balance', 'between'],
  ['ball: Rampart H145 Wide Ball', { ...base, ring: 'halo', wheel: 'rampart', track: 'h145', tip: 'wb' }, 'balance', 'between'],
  ['flat: Talon T85 Flat', { ...base, wheel: 'talon', track: 't85', tip: 'f' }, 'attack', '1.5-2 min (metal)'],
  ['flat: Talon T85 Semi-Flat', { ...base, wheel: 'talon', track: 't85', tip: 'sf' }, 'attack', ''],
  ['rubber flat: Talon W105 Rubber Flat', { ...base, wheel: 'talon', track: 'w105', tip: 'rf' }, 'attack', '1-1.15 min'],
  // Series 3.2
  ['metal flat: Talon T85 Metal Flat', { ...base, wheel: 'talon', track: 't85', tip: 'mf' }, 'attack', '1.5-2 min'],
  ['free ring: Orbit FR100 Sharp', { ...base, ring: 'halo', wheel: 'orbit', track: 'fr100', tip: 's' }, 'stamina', ''],
  ['plain: Orbit T100 Sharp', { ...base, ring: 'halo', wheel: 'orbit', track: 't100', tip: 's' }, 'stamina', ''],
  ['skid disc: Talon DS85 Rubber Flat', { ...base, wheel: 'talon', track: 'ds85', tip: 'rf' }, 'attack', ''],
  ['plain: Talon T85 Rubber Flat', { ...base, wheel: 'talon', track: 't85', tip: 'rf' }, 'attack', ''],
  // Series 3.3
  ['metal ball: Rampart H145 Metal Ball', { ...base, ring: 'halo', wheel: 'rampart', track: 'h145', tip: 'mb' }, 'balance', 'longer than Ball'],
  ['metal sharp: Orbit H145 Metal Sharp', { ...base, ring: 'halo', wheel: 'orbit', track: 'h145', tip: 'ms' }, 'stamina', 'longer than Sharp'],
  ['hollow flat: Talon T85 Hollow Flat', { ...base, wheel: 'talon', track: 't85', tip: 'hf' }, 'attack', 'longer than Flat'],
  ['stamina wheel: Kindle H145 Sharp', { ...base, ring: 'circuit', wheel: 'kindle', track: 'h145', tip: 's' }, 'stamina', '2-3 min'],
  ['stamina wheel: Isotherm H145 Sharp', { ...base, ring: 'circuit', wheel: 'isotherm', track: 'h145', tip: 's' }, 'stamina', '2-3 min'],
  ['stamina wheel: Gyrodisc H145 Sharp', { ...base, ring: 'circuit', wheel: 'gyrodisc', track: 'h145', tip: 's' }, 'stamina', '2-3 min'],
  ['vh: Orbit VH180 Sharp', { ...base, ring: 'halo', wheel: 'orbit', track: 'vh', trackSet: '180', tip: 's' }, 'stamina', 'topples sooner'],
  ['vh: Orbit VH100 Sharp', { ...base, ring: 'halo', wheel: 'orbit', track: 'vh', trackSet: '100', tip: 's' }, 'stamina', ''],
  ['armour: Rampart AR145 Wide Defense', { ...base, ring: 'bastion', wheel: 'rampart', track: 'ar145', tip: 'wd' }, 'defense', ''],
  ['plain: Rampart H145 Wide Defense', { ...base, ring: 'bastion', wheel: 'rampart', track: 'h145', tip: 'wd' }, 'defense', ''],
];
const med = (a) => { const s = [...a].sort((x, y) => x - y); return s[s.length >> 1]; };
const life = (build, how, k) => {
  const a = createTop(build, 0), b = createTop(build, 1);
  const ang = k * Math.PI / 2;
  if (how === 'player') launch(a, { x: 0.55 * st.R * Math.cos(ang), z: 0.55 * st.R * Math.sin(ang), aim: ang - Math.PI / 2, bank: 0, power: 0.9, perfect: false });
  else launch(a, aiLaunch(a.stats, st, how, DIFFICULTY.pro));
  b.state = 'asleep'; b.x = 999; b.z = 999; b.parked = true;
  const w = createWorld(st, a, b);
  while (a.state === 'spinning' && w.t < 400) { step(w, 1 / 60); w.events.length = 0; }
  return w.t;
};
for (const [name, build, style, target] of BUILDS.filter((b) => !process.argv[3] || b[0].includes(process.argv[3]))) {
  const p = [], c = [];
  for (let k = 0; k < 4; k++) { p.push(life(build, 'player', k)); c.push(life(build, style, k)); }
  console.log(`${name.padEnd(38)} player launch ${med(p).toFixed(0).padStart(3)} s   ${style} launch ${med(c).toFixed(0).padStart(3)} s   real: ${target}`);
}
