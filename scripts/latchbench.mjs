// Latch bench: how much a defender's outline lets attackers bite. Four attack builds are
// launched against one defender build, N times each (sides swapped half the time), and the
// attackers' win and ring-out rates are printed. A variant can swap the defender wheel's
// outline for small catch heads, and its weight and lip, without touching content/:
//   node scripts/latchbench.mjs N "wheel=rampart track=t100 tip=wb style=defense" [heads=4 h=0.03 face=lead weight=44 lip=1.3]
// heads: how many; h: how far they stand proud (share of the radius); face: which of their
// faces is sheer, 'lead' (the u -> 1 side, as the game's outlines write a hooked tip) or 'trail'.
import { WHEELS, TIPS, DEFAULT_BUILD } from '../src/parts.js';
import { STADIUMS } from '../src/stadiums.js';
import { createTop, createWorld, launch, step, judge } from '../src/physics.js';
import { aiLaunch, DIFFICULTY } from '../src/ai.js';

const N = +process.argv[2] || 6;
const st = STADIUMS.find((s) => s.id === (process.env.STADIUM || 'classic'));
const kv = (s) => Object.fromEntries(s.trim().split(/\s+/).filter(Boolean).map((x) => x.split('=')));
const def = kv(process.argv[3] || 'wheel=rampart track=t100 tip=wb style=defense');
const vr = kv(process.argv.slice(4).join(' '));
const ATTACKERS = [
  { wheel: 'strix', ring: 'gale', track: 't85', tip: 'rf' },
  { wheel: 'seraph', ring: 'gale', track: 't85', tip: 'rf' },
  { wheel: 'talon', ring: 'gale', track: 'w105', tip: 'f' },
  { wheel: 'aerostrike', ring: 'gale', track: 't85', tip: 'rf' },
];

const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// a near-round rim with small catch heads: base radius 1 - h, each head a ramp up to 1 then a sheer face
export function catchHeads(h, face = 'lead', base = null) {
  return (u) => {
    const v = face === 'lead' ? u : 1 - u;
    const head = sm(0.55, 0.86, v) * (1 - sm(0.9, 0.935, v));
    const b = base ? base(u) : 1 - h;
    return Math.max(b, 1 - h + h * head);
  };
}

const w = WHEELS.find((x) => x.id === def.wheel);
if (vr.heads) {
  const n = +vr.heads, h = +(vr.h ?? 0.03);
  w.shape = catchHeads(h, vr.face ?? 'lead'); w.contacts = n; w.model = undefined; w.rev = `latch${n}${h}${vr.face}`;
}
if (vr.weight) w.weight = +vr.weight;
if (vr.lip) w.lip = +vr.lip;
if (vr.def) w.def = +vr.def;
// the defender's tip: its knockback resistance and defense
const tp = TIPS.find((x) => x.id === def.tip);
if (vr.tipkb) tp.kb = +vr.tipkb;
if (vr.tipdef) tp.def = +vr.tipdef;

let W = 0, KO = 0, T = 0;
const per = [];
for (const at of ATTACKERS) {
  let aw = 0, ak = 0;
  for (let i = 0; i < N; i++) {
    const flip = i % 2 === 1;
    const a = createTop({ ...DEFAULT_BUILD, ...at }, flip ? 1 : 0), d = createTop({ ...DEFAULT_BUILD, ring: 'bastion', ...def }, flip ? 0 : 1);
    const plan = aiLaunch(a.stats, st, 'attack', DIFFICULTY.pro);
    if (process.env.ATK_BANK) plan.bank = +process.env.ATK_BANK; // try another launch bank for the attackers
    launch(a, plan); launch(d, aiLaunch(d.stats, st, def.style ?? 'defense', DIFFICULTY.pro));
    const world = flip ? createWorld(st, d, a) : createWorld(st, a, d);
    let r = null;
    while (!r) { step(world, 1 / 240); world.events.length = 0; r = judge(world); }
    T++; if (r.winner === a) { W++; aw++; if (r.finish === 'ringout') { KO++; ak++; } }
  }
  per.push(`${at.wheel} ${aw}/${N}${ak ? ` (${ak} KO)` : ''}`);
}
const label = `${def.wheel}/${def.track ?? ''}/${def.tip} ${process.argv.slice(4).join(' ') || 'as it is'}${process.env.TAG ? ` [${process.env.TAG}]` : ''}`;
console.log(`${label.padEnd(56)} attackers win ${(100 * W / T).toFixed(0).padStart(3)}%, ring-outs ${(100 * KO / T).toFixed(0).padStart(3)}%   ${per.join('  ')}`);
