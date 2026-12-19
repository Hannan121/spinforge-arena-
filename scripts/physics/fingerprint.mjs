// A fingerprint of the whole physics: random numbers seeded, eight pairings in every stadium
// for 8 s, the final states hashed. The same number before and after a change means the
// change didn't alter behaviour at all (how moving every value into src/tuning.js was
// checked). Run it with COLLIDE=stat too, for the older collision model.
//   node scripts/physics/fingerprint.mjs
let seed = 12345;
Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const { STADIUMS } = await import('../../src/stadiums.js');
const { createTop, createWorld, launch, step } = await import('../../src/physics.js');
const { aiLaunch, DIFFICULTY } = await import('../../src/ai.js');
let h = 0;
const mix = (x) => { h = (h * 31 + Math.round(x * 1e6)) | 0; };
const builds = [['talon', 't85', 'f'], ['talon', 'w105', 'rf'], ['rampart', 'h145', 'b'], ['orbit', 'h145', 's'], ['equinox', 't100', 'sf'], ['rampart', 'h145', 'wd'], ['strix', 't85', 'xf'], ['talon', 't230', 'd']];
const styles = ['attack', 'balance', 'stamina', 'defense'];
for (const st of STADIUMS) for (let i = 0; i < builds.length; i++) {
  const [w1, t1, p1] = builds[i], [w2, t2, p2] = builds[(i + 3) % builds.length];
  const a = createTop({ bolt: 'comet', ring: 'gale', paint: 'stock', wheel: w1, track: t1, tip: p1 }, 0);
  const b = createTop({ bolt: 'comet', ring: 'halo', paint: 'stock', wheel: w2, track: t2, tip: p2 }, 1);
  launch(a, aiLaunch(a.stats, st, styles[i % 4], DIFFICULTY.pro));
  launch(b, aiLaunch(b.stats, st, styles[(i + 2) % 4], DIFFICULTY.pro));
  const w = createWorld(st, a, b);
  let n = 0;
  while (w.t < 8 && (a.state === 'spinning' || b.state === 'spinning')) { step(w, 1 / 120); n += w.events.length; w.events.length = 0; }
  for (const t of [a, b]) { mix(t.x); mix(t.z); mix(t.s); mix(t.ax); mix(t.Lx); mix(t.state.length); }
  mix(n);
}
console.log('fingerprint', h);
