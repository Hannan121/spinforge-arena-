// Set the developer password for the in-game tuning panel (src/devtools.js). Only its SHA-256
// goes in the code.   node scripts/dev-password.mjs "<new password>"
import { createHash } from 'crypto';
import { readFileSync, writeFileSync } from 'fs';
const pw = process.argv[2];
if (!pw) { console.error('usage: node scripts/dev-password.mjs "<new password>"'); process.exit(1); }
const file = new URL('../src/devtools.js', import.meta.url);
const src = readFileSync(file, 'utf8');
const hash = createHash('sha256').update(pw, 'utf8').digest('hex');
const out = src.replace(/const DEV_HASH = '[0-9a-f]{64}';/, `const DEV_HASH = '${hash}';`);
if (out === src) { console.error('DEV_HASH not found in src/devtools.js'); process.exit(1); }
writeFileSync(file, out);
console.log('developer password changed (src/devtools.js). Rebuild, and devices that were unlocked stay unlocked until they press Lock.');
