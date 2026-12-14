// Attack bench: how well a wheel's OUTLINE attacks, all else equal. Every test wheel gets the
// same weight, inertia, grip and drag (Talon's numbers unless given); only the rim differs. Each
// one is launched as an attacker (Fang, Gale, the wheel, T85, Rubber Flat) against the campaign's
// defense, stamina and balance rivals, and its win and ring-out rates are printed with the
// outline's own ratings (shapes.js rimStats).
// Real wheels traced from photos (art/blueprints/reference/trace_*.json) can be benched too:
// they are reference outlines for study, not parts of the game.
//   node scripts/attackbench.mjs [runs per rival] [wheel ids or trace names...]
import fs from 'node:fs';
import { RIVALS, WHEELS } from '../src/parts.js';
import { STADIUMS } from '../src/stadiums.js';
import { createTop, createWorld, launch, step, judge } from '../src/physics.js';
import { aiLaunch, DIFFICULTY } from '../src/ai.js';
import { rimStats } from '../src/shapes.js';

const N = +process.argv[2] || 20;
const ask = process.argv.slice(3);
const st = STADIUMS.find((s) => s.id === (process.env.STADIUM || 'classic'));
const REF = new URL('../art/blueprints/reference/', import.meta.url);
const base = WHEELS.find((w) => w.id === 'talon');

// a traced outline as a shape: radius (share of the largest) at CCW angle u * 360, seen from above
function traced(name) {
  const t = JSON.parse(fs.readFileSync(new URL(`trace_${name}.json`, REF)));
  const r = t.r, n = r.length;
  return (u) => { const x = ((u % 1) + 1) % 1 * n, i = Math.floor(x), f = x - i; return r[i % n] * (1 - f) + r[(i + 1) % n] * f; };
}
export function testWheel(id, shape, over = {}) {
  const w = { ...base, id: 'bench_' + id, name: id, shape, contacts: 1, ...over };
  WHEELS.push(w);
  return w;
}

const DEFENDERS = ['umbra', 'drift', 'anvil', 'monolith', 'citadel'].map((id) => RIVALS.find((r) => r.id === id));
export function bench(wheelId, mode = null, runs = N, extra = {}) {
  let wins = 0, outs = 0, n = 0, t = 0, hits = 0;
  const per = {};
  for (const rb of DEFENDERS) {
    let w0 = 0;
    for (let i = 0; i < runs; i++) {
      const a = createTop({ bolt: 'fang', ring: 'gale', wheel: wheelId, mode, track: 't85', tip: 'rf', ...extra }, 0);
      const b = createTop({ ...rb.build }, 1);
      launch(a, aiLaunch(a.stats, st, 'attack', DIFFICULTY.pro)); launch(b, aiLaunch(b.stats, st, rb.style, DIFFICULTY.pro));
      const w = createWorld(st, a, b); let r = null;
      while (!r) { step(w, 1 / 240); for (const e of w.events) if (e.type === 'clash') hits++; w.events.length = 0; r = judge(w); }
      n++; t += w.t;
      if (r.winner === a) { wins++; w0++; if (r.finish === 'ringout') outs++; }
    }
    per[rb.id] = w0 / runs;
  }
  return { win: wins / n, ko: outs / n, len: t / n, hits: hits / n, per };
}

if (process.argv[1].endsWith('attackbench.mjs')) {
  const names = ask.length ? ask : ['talon', 'zephyr', 'wyrm', 'hornet', 'tempest4d', 'galaxy', 'storm', 'ray', 'cyclone', 'blitz', 'variares'];
  const rows = [];
  for (const nm of names) {
    let id = nm, mode = null, stats;
    const real = WHEELS.find((w) => w.id === nm);
    if (!real) { testWheel(nm, traced(nm)); id = 'bench_' + nm; }
    const w = WHEELS.find((x) => x.id === id);
    if (w.is4D) { mode = w.modes[0].id; }
    const top = createTop({ bolt: 'fang', ring: 'gale', wheel: id, mode, track: 't85', tip: 'rf' }, 0);
    stats = top.stats;
    const b = bench(id, mode);
    rows.push({ name: nm + (real ? '' : ' (traced)'), smash: stats.smash, barrage: stats.barrage, smooth: stats.smooth, lead: stats.lead, count: stats.count, depth: stats.depth, ...b });
    const r = rows.at(-1);
    console.log(`${r.name.padEnd(20)} win ${(100 * r.win).toFixed(0).padStart(3)}%  KO ${(100 * r.ko).toFixed(0).padStart(3)}%  len ${r.len.toFixed(0).padStart(3)}s  hits ${r.hits.toFixed(0).padStart(3)}  | smash ${r.smash.toFixed(2)} barrage ${r.barrage.toFixed(2)} smooth ${r.smooth.toFixed(2)} lead ${r.lead.toFixed(2)} count ${r.count} depth ${r.depth.toFixed(2)}  | ` +
      Object.entries(r.per).map(([k, v]) => `${k} ${(100 * v).toFixed(0)}`).join(' '));
  }
  if (process.env.OUT) fs.writeFileSync(process.env.OUT, JSON.stringify(rows, null, 1));
}
