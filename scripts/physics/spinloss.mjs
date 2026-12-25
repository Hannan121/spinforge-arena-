// Where a top's spin goes: every place src/physics.js takes spin (each addSpin call in a
// top's own step) is tagged and summed, for one top alone, and set against the total. The
// difference ("untagged") is spin that friction torques reach through `couple`, nutation
// damping and the like. This is how v1.3 flats' stamina was found to lean on their wobble
// (docs/physics/06, lesson 15). It works on a temporary copy of src/, so nothing is edited.
//   node scripts/physics/spinloss.mjs [tip] [stadium] [bank] [seconds] [wheel] [track]
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
const [tip = 'f', stId = 'classic', bankArg = '0', secArg = '6', wheel = 'talon', track = 't85'] = process.argv.slice(2);
const here = path.dirname(fileURLToPath(import.meta.url));
const src = path.resolve(here, '../../src');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'spinloss-'));
fs.cpSync(src, path.join(tmp, 'src'), { recursive: true });
const pf = path.join(tmp, 'src', 'physics.js');
const lines = fs.readFileSync(pf, 'utf8').split('\n');
const labels = {};
const out = lines.map((l, i) => {
  if (!l.includes('addSpin(t, ') || l.includes('function addSpin')) return l;
  labels[i + 1] = l.trim().slice(0, 90);
  return l.replaceAll('addSpin(t, ', `addSpinTagged(${i + 1}, t, `);
});
let code = out.join('\n');
code = code.replace('function moveTop(world, t, dt) {', 'function moveTop(world, t, dt) { const s0 = spinRate(t) / W0; moveTopInner(world, t, dt); if (t.probe) globalThis.spinLoss.total += s0 - spinRate(t) / W0; }\nfunction moveTopInner(world, t, dt) {');
// (read the spin fresh before each call: t.s can be stale between calls)
code += `\nglobalThis.spinLoss = { total: 0, at: {} };\nfunction addSpinTagged(line, t, x) { const b = Math.max(0, spinRate(t) / W0); addSpin(t, x); if (t.probe) globalThis.spinLoss.at[line] = (globalThis.spinLoss.at[line] || 0) + b - t.s; }\n`;
fs.writeFileSync(pf, code);
const { STADIUMS } = await import(pathToFileURL(path.join(tmp, 'src', 'stadiums.js')).href);
const { createTop, createWorld, launch, step } = await import(pathToFileURL(path.join(tmp, 'src', 'physics.js')).href);
const st = STADIUMS.find((s) => s.id === stId);
const N = 3;
for (let k = 0; k < N; k++) {
  const a = createTop({ bolt: 'comet', ring: 'gale', wheel, track, tip, paint: 'stock' }, 0), b = createTop({ wheel: 'talon' }, 1);
  a.probe = true;
  launch(a, { x: 0.55 * st.R * Math.cos(k), z: 0.55 * st.R * Math.sin(k), aim: k + Math.PI / 2 + 0.3, bank: +bankArg, power: 0.9, perfect: false });
  b.state = 'asleep'; b.x = 999; b.z = 999; b.parked = true;
  const w = createWorld(st, a, b);
  while (w.t < +secArg && a.state === 'spinning') { step(w, 1 / 120); w.events.length = 0; }
}
fs.rmSync(tmp, { recursive: true, force: true });
const L = globalThis.spinLoss;
console.log(`${tip} (${wheel} ${track}) in ${stId}, bank ${bankArg}: spin lost over ${secArg} s, mean of ${N} runs (share of W0)`);
let tagged = 0;
for (const [line, v] of Object.entries(L.at).sort((x, y) => y[1] - x[1])) { tagged += v; console.log(`  ${(v / N).toFixed(3)}  physics.js:${line}  ${labels[line]}`); }
console.log(`  ${((L.total - tagged) / N).toFixed(3)}  untagged (friction through couple, nutation damping, hits)`);
console.log(`  ${(L.total / N).toFixed(3)}  total`);
