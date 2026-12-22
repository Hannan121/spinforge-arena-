// Ring-out bench (Series 3.2): attack builds against the defenders attackers can't move today
// (lesson 36: low defenders; open problem: balance beats attack ~98%). Each attacker meets each
// defender N times (sides swapped every other round, rivals' pro launches), and it prints the
// attacker's win and ring-out rates per defender and overall.
//   node scripts/ringoutbench.mjs N ["wheel=talon track=t85 tip=rf; wheel=breaker track=t70 tip=hrf"]
// Defenders: DEFS="monolith,bastion" picks from the list below. STADIUM=pro for another bowl.
// STYLE=stamina launches the tested builds as another type (to bench a defender or stamina top).
import { DEFAULT_BUILD, WHEELS, TIPS, TRACKS } from '../src/parts.js';
import { STADIUMS } from '../src/stadiums.js';
import { createTop, createWorld, launch, step, judge } from '../src/physics.js';
import { aiLaunch, DIFFICULTY } from '../src/ai.js';

const N = +process.argv[2] || 8;
const st = STADIUMS.find((s) => s.id === (process.env.STADIUM || 'classic'));
const kv = (s) => Object.fromEntries(s.trim().split(/\s+/).filter(Boolean).map((x) => x.split('=')));
const ATTACKERS = (process.argv[3] || 'wheel=strix track=t85 tip=rf; wheel=seraph track=t85 tip=rf; wheel=talon track=w105 tip=f')
  .split(';').map(kv).filter((b) => b.wheel);
const ALL_DEFS = {
  monolith: { build: { ring: 'bastion', wheel: 'rampart', track: 't100', tip: 'wb' }, style: 'defense' },
  bastion: { build: { ring: 'bastion', wheel: 'bastion', track: 'd125', tip: 'b' }, style: 'defense' },
  sable: { build: { ring: 'halo', wheel: 'equinox', track: 't100', tip: 'sf' }, style: 'balance' },
  lumen: { build: { ring: 'halo', wheel: 'crest', track: 't130', tip: 'sf' }, style: 'balance' },
  citadel: { build: { ring: 'frost', wheel: 'bulwark4d', mode: 'counter', track: 'bd145', tip: 'wd' }, style: 'balance' },
  // not in the default set: stamina and attack rivals, to check a new attacker doesn't beat everything
  umbra: { build: { ring: 'frost', wheel: 'gyrodisc', track: 'h145', tip: 'd' }, style: 'stamina' },
  drift: { build: { ring: 'halo', wheel: 'orbit', track: 'h145', tip: 's' }, style: 'stamina' },
  kestrel: { build: { ring: 'gale', wheel: 'talon', track: 'w105', tip: 'f' }, style: 'attack' },
  coil: { build: { ring: 'ember', wheel: 'wyrm', track: 't100', tip: 'xf' }, style: 'attack' },
  // a tall defender on each 145 track (R145 and ED145 against an upper attack)
  ram145: { build: { ring: 'bastion', wheel: 'rampart', track: 'h145', tip: 'wd' }, style: 'defense' },
  ramR145: { build: { ring: 'bastion', wheel: 'rampart', track: 'r145', tip: 'wd' }, style: 'defense' },
  ramED145: { build: { ring: 'bastion', wheel: 'rampart', track: 'ed145', tip: 'wd' }, style: 'defense' },
  ramAR145: { build: { ring: 'bastion', wheel: 'rampart', track: 'ar145', tip: 'wd' }, style: 'defense' },
  ramVH180: { build: { ring: 'bastion', wheel: 'rampart', track: 'vh', trackSet: '180', tip: 'wd' }, style: 'defense' },
};
// MOD="wheel.strix.weight=50 tip.rf.contact.drive=0.4": try a part's value without editing content/
const LISTS = { wheel: WHEELS, tip: TIPS, track: TRACKS };
for (const m of (process.env.MOD || '').split(/\s+/).filter(Boolean)) {
  const [path, v] = m.split('='), [list, id, ...keys] = path.split('.');
  let o = LISTS[list].find((x) => x.id === id);
  for (const k of keys.slice(0, -1)) o = o[k];
  o[keys.at(-1)] = +v;
  if (list === 'wheel') o.rev = `${o.rev ?? ''}${m}`;
}
const DEFS = (process.env.DEFS || 'monolith,bastion,sable,lumen,citadel').split(',');

for (const at of ATTACKERS) {
  let W = 0, KO = 0, T = 0, selfKO = 0, outspun = 0, secs = 0;
  const per = [];
  for (const dn of DEFS) {
    const D = ALL_DEFS[dn];
    let w = 0, k = 0;
    for (let i = 0; i < N; i++) {
      const flip = i % 2 === 1;
      const a = createTop({ ...DEFAULT_BUILD, ring: 'gale', ...at }, flip ? 1 : 0);
      const d = createTop({ ...DEFAULT_BUILD, ...D.build }, flip ? 0 : 1);
      launch(a, aiLaunch(a.stats, st, process.env.STYLE || 'attack', DIFFICULTY.pro)); // STYLE=defense to launch the tested build as another type
      launch(d, aiLaunch(d.stats, st, D.style, DIFFICULTY.pro));
      const world = flip ? createWorld(st, d, a) : createWorld(st, a, d);
      let r = null;
      while (!r) { step(world, 1 / 240); world.events.length = 0; r = judge(world); }
      T++; secs += world.t;
      if (r.loser === a) { if (r.finish === 'ringout') selfKO++; else outspun++; }
      if (r.winner === a) { W++; w++; if (r.finish === 'ringout') { KO++; k++; } }
    }
    per.push(`${dn} ${w}/${N}${k ? ` (${k} KO)` : ''}`);
  }
  const label = `${at.wheel}/${at.track}/${at.tip}${process.env.TAG ? ` [${process.env.TAG}]` : ''}`;
  console.log(`${label.padEnd(34)} wins ${(100 * W / T).toFixed(0).padStart(3)}%, ring-outs ${(100 * KO / T).toFixed(0).padStart(3)}%  (lost: rung out ${selfKO}, outspun ${outspun}; ${(secs / T).toFixed(1)} s a round)   ${per.join('  ')}`);
}
