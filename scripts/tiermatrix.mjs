// The counter-matrix within a tier (docs/part-tiers.md): every wheel of the tier on a stock build
// for its type, using only parts of that tier or below, against every other. Prints each wheel's
// win rate, the type triangle, and each wheel's best answer (the opponent that beats it most):
// the aim is that every build has an answer that beats it 25-40% of the time across launch leans.
//   node scripts/tiermatrix.mjs [rookie|pro|champion] [runs per pair, default 6] [stadium id]
// A 4D wheel enters once per mode. Pairs alternate launch slots.
import { WHEELS, resolveBuild, DEFAULT_BUILD } from '../src/parts.js';
import { STADIUMS } from '../src/stadiums.js';
import { createTop, createWorld, launch, step, judge } from '../src/physics.js';
import { aiLaunch, DIFFICULTY } from '../src/ai.js';

const TIER = process.argv[2] || 'rookie';
const N = +process.argv[3] || 6;
const st = STADIUMS.find((s) => s.id === (process.argv[4] || 'classic'));
const rank = { rookie: 0, pro: 1, champion: 2 };
const up = rank[TIER] >= 1;
// stock builds per type: rookie parts only in the rookie tier, pro parts above it
const STOCK = {
  attack: { track: 't85', tip: 'rf', ring: 'gale' },
  upper: { track: 't70', tip: 'rf', ring: 'gale' },
  defense: up ? { track: 't100', tip: 'wb', ring: 'bastion' } : { track: 't100', tip: 'd', ring: 'bastion' },
  stamina: up ? { track: 'h145', tip: 's', ring: 'halo' } : { track: 't130', tip: 's', ring: 'halo' },
  balance: { track: 't100', tip: 'sf', ring: 'halo' },
};
const entries = [];
for (const w of WHEELS.filter((x) => x.tier === TIER && !x.custom)) {
  for (const m of w.modes?.length ? w.modes : [null]) {
    const probe = resolveBuild({ ...DEFAULT_BUILD, wheel: w.id, mode: m?.id ?? null, track: 't100', tip: 'sf' });
    const type = probe.type.toLowerCase();
    const style = type === 'attack' && (m?.upper ?? w.upper ?? 0) >= 0.3 ? 'upper' : type;
    const build = { ...DEFAULT_BUILD, wheel: w.id, mode: m?.id ?? null, ...STOCK[style] };
    entries.push({ id: m ? `${w.id}/${m.id}` : w.id, type, style: style === 'upper' ? 'attack' : style, build });
  }
}
const res = {};
const fight = (A, B) => {
  const a = createTop({ ...A.build }, 0), b = createTop({ ...B.build }, 1);
  launch(a, aiLaunch(a.stats, st, A.style, DIFFICULTY.pro)); launch(b, aiLaunch(b.stats, st, B.style, DIFFICULTY.pro));
  const w = createWorld(st, a, b); let r = null;
  while (!r) { step(w, 1 / 240); w.events.length = 0; r = judge(w); }
  return r.winner === a ? [1, r.finish === 'ringout'] : r.winner === b ? [-1, r.finish === 'ringout'] : [0, false];
};
for (let i = 0; i < entries.length; i++) for (let j = i + 1; j < entries.length; j++) {
  const A = entries[i], B = entries[j];
  const cAB = (res[`${A.id}>${B.id}`] = { w: 0, n: 0, ko: 0 }), cBA = (res[`${B.id}>${A.id}`] = { w: 0, n: 0, ko: 0 });
  for (let k = 0; k < N; k++) {
    const [x, ko] = k % 2 ? fight(B, A).map((v, q) => (q ? v : -v)) : fight(A, B);
    cAB.n++; cBA.n++;
    if (x > 0) { cAB.w++; if (ko) cAB.ko++; } else if (x < 0) { cBA.w++; if (ko) cBA.ko++; }
  }
}
const pct = (v) => `${Math.round(100 * v)}%`;
console.log(`${TIER} tier, ${entries.length} builds, ${N} fights a pair, ${st.name}`);
const types = ['attack', 'defense', 'stamina', 'balance'];
console.log('row beats column:'.padEnd(20) + types.map((t) => t.padStart(10)).join(''));
for (const a of types) {
  const row = types.map((b) => {
    let w = 0, n = 0;
    for (const A of entries) for (const B of entries) if (A !== B && A.type === a && B.type === b) { const c = res[`${A.id}>${B.id}`]; w += c.w; n += c.n; }
    return (n ? pct(w / n) : '-').padStart(10);
  });
  if (entries.some((e) => e.type === a)) console.log(a.padEnd(20) + row.join(''));
}
console.log('\nbuild'.padEnd(46) + 'wins   best answer (beats it)');
for (const A of entries) {
  let w = 0, n = 0, best = null;
  for (const B of entries) {
    if (A === B) continue;
    const c = res[`${A.id}>${B.id}`]; w += c.w; n += c.n;
    const d = res[`${B.id}>${A.id}`]; if (!best || d.w / d.n > best.v) best = { id: B.id, v: d.w / d.n, ko: d.ko };
  }
  const flag = best.v < 0.25 ? '  << no answer' : '';
  console.log(`${A.id} (${A.type}) ${A.build.track} ${A.build.tip}`.padEnd(45) + pct(w / n).padStart(5) + `   ${best.id} ${pct(best.v)}${best.ko ? ` (${best.ko} KO)` : ''}${flag}`);
}
