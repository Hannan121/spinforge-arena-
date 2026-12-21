// Part bench: how a build does against the campaign's rivals, by rival type. Each build is
// launched by the AI in its own style against every rival, N times each, on one stadium.
//   node scripts/partbench.mjs [runs per rival] "label: wheel=paradox ring=mane track=t130 tip=sf style=balance" ...
// Leave a part out and the default build's is used; mode= picks a 4D wheel's mode.
import { RIVALS, DEFAULT_BUILD } from '../src/parts.js';
import { STADIUMS } from '../src/stadiums.js';
import { createTop, createWorld, launch, step, judge } from '../src/physics.js';
import { aiLaunch, DIFFICULTY } from '../src/ai.js';

const N = +process.argv[2] || 6;
const st = STADIUMS.find((s) => s.id === (process.env.STADIUM || 'classic'));
const TYPES = ['attack', 'defense', 'stamina', 'balance'];

function parse(spec) {
  const [label, rest] = spec.includes(':') ? spec.split(':') : [spec, spec];
  const b = { ...DEFAULT_BUILD }; let style = 'balance';
  for (const kv of rest.trim().split(/\s+/)) {
    const [k, v] = kv.split('=');
    if (k === 'style') style = v; else if (v) b[k] = v;
  }
  return { label: label.trim(), build: b, style };
}

for (const spec of process.argv.slice(3)) {
  const { label, build, style } = parse(spec);
  const by = {}; let W = 0, T = 0, ko = 0;
  for (const r of RIVALS) {
    for (let i = 0; i < N; i++) {
      // half the time each side is launched first (side 0), so neither has the edge
      const flip = i % 2 === 1;
      const me = createTop({ ...build }, flip ? 1 : 0), op = createTop({ ...r.build }, flip ? 0 : 1);
      launch(me, aiLaunch(me.stats, st, style, DIFFICULTY.pro)); launch(op, aiLaunch(op.stats, st, r.style, DIFFICULTY.pro));
      const w = flip ? createWorld(st, op, me) : createWorld(st, me, op);
      let res = null;
      while (!res) { step(w, 1 / 240); w.events.length = 0; res = judge(w); }
      const c = (by[r.style] ??= { w: 0, n: 0 }); c.n++; T++;
      if (res.winner === me) { c.w++; W++; if (res.finish === 'ringout') ko++; }
    }
  }
  const cells = TYPES.map((t) => by[t] ? `${t} ${(100 * by[t].w / by[t].n).toFixed(0).padStart(3)}%` : '').join('  ');
  console.log(`${label.padEnd(28)} all ${(100 * W / T).toFixed(0).padStart(3)}%  (${ko} KO)   ${cells}`);
}
