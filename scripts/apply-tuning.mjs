// Write tuning values into src/tuning.js: the JSON the in-game developer panel's "Copy
// changes" gives ({"NAME": value, ...}), from a file or as an argument. Each value's default
// is replaced where it is defined (tune('NAME', value)); comments are left for you to update.
//   node scripts/apply-tuning.mjs changes.json      or      node scripts/apply-tuning.mjs '{"FLAT_RISE": 6}'
import { readFileSync, writeFileSync, existsSync } from 'fs';
const arg = process.argv[2];
if (!arg) { console.error('usage: node scripts/apply-tuning.mjs <changes.json | JSON>'); process.exit(1); }
const changes = JSON.parse(existsSync(arg) ? readFileSync(arg, 'utf8') : arg);
const file = new URL('../src/tuning.js', import.meta.url);
let src = readFileSync(file, 'utf8');
for (const [name, value] of Object.entries(changes)) {
  if (!Number.isFinite(+value)) { console.warn(`skipped ${name}: not a number`); continue; }
  const re = new RegExp(`tune\\('${name}', ([^)]*)\\)`);
  const m = src.match(re);
  if (!m) { console.warn(`skipped ${name}: not in src/tuning.js`); continue; }
  src = src.replace(re, `tune('${name}', ${+value})`);
  console.log(`${name}: ${m[1]} -> ${+value}`);
}
writeFileSync(file, src);
console.log('Now update the comments next to them, and check with the scripts in docs/physics/07-tuning.md.');
