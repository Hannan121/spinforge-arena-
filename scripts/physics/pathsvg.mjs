// Draw where a top goes for each launch, as an SVG to open in any browser: rows are aims
// (round the bowl, toward the centre), columns are banks. Colour shows time (0-2 s red, 2-4
// orange, 4-6 green, 6-8 blue, then purple, black; BAND=5 for 5 s a colour). Numbers alone can mislead (a flower's "circling" score is ill
// defined); look at the paths. docs/physics/05-testing-and-calibration.md
//   node scripts/physics/pathsvg.mjs [out.svg] [tip] [stadium] [banks, e.g. 0,0.4,1] [seconds]
// The top is Talon T85 with the given tip, launched at 0.55 R. Tuning overrides work as usual:
//   TIP_GYRO=1 node scripts/physics/pathsvg.mjs /tmp/f.svg f classic
import fs from 'fs';
import { STADIUMS } from '../../src/stadiums.js';
import { createTop, createWorld, launch, step } from '../../src/physics.js';
const [out = 'paths.svg', tip = 'f', stId = 'classic', banksArg = '0,0.4,1', secArg = '8'] = process.argv.slice(2);
const T1 = +secArg, banks = banksArg.split(',').map(Number);
const st = STADIUMS.find((s) => s.id === stId);
// rows: aims relative to the top's position. AIMS=all adds both tangential directions
const AIMS = process.env.AIMS === 'all'
  ? { 'tangential (+90°)': Math.PI / 2, 'tangential (-90°)': -Math.PI / 2, 'toward the centre': Math.PI }
  : { 'round the bowl': Math.PI / 2 + 0.3, 'toward the centre': Math.PI };
const S = 220, cols = ['#d33', '#e90', '#3a3', '#36c', '#93c', '#111'], BAND = +(process.env.BAND || 2);
let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${S * banks.length}" height="${S * Object.keys(AIMS).length + 20}" style="background:#fff" font-family="sans-serif"><text x="5" y="14" font-size="12">${tip} in ${stId}: every ${BAND} s a colour (red, orange, green, blue, purple, black, repeating); inner circle 0.25 R</text>`;
let row = 0;
for (const [aimK, aim] of Object.entries(AIMS)) {
  banks.forEach((bank, col) => {
    const ox = col * S + S / 2, oy = 20 + row * S + S / 2, k = (S / 2 - 8) / st.R;
    svg += `<circle cx="${ox}" cy="${oy}" r="${st.R * k}" fill="none" stroke="#999"/><circle cx="${ox}" cy="${oy}" r="${0.25 * st.R * k}" fill="none" stroke="#ddd"/><text x="${ox - S / 2 + 4}" y="${oy - S / 2 + 14}" font-size="11">${aimK}, bank ${bank}</text>`;
    const a = createTop({ bolt: 'comet', ring: 'gale', wheel: 'talon', track: 't85', tip, paint: 'stock' }, 0), b = createTop({ wheel: 'talon' }, 1);
    launch(a, { x: 0.55 * st.R, z: 0, aim, bank, axis: process.env.AXIS || 'side', power: 0.9, perfect: false });
    b.state = 'asleep'; b.x = 999; b.z = 999; b.parked = true;
    const w = createWorld(st, a, b);
    let seg = -1, pts = [];
    const flush = () => { if (pts.length > 1) svg += `<polyline fill="none" stroke="${cols[seg % 6]}" stroke-width="1" points="${pts.join(' ')}"/>`; };
    while (w.t < T1 && a.state === 'spinning') {
      step(w, 1 / 120); w.events.length = 0;
      const sg = Math.floor(w.t / BAND);
      if (sg !== seg) { flush(); const last = pts[pts.length - 1]; pts = last ? [last] : []; seg = sg; }
      pts.push(`${(ox + a.x * k).toFixed(1)},${(oy - a.z * k).toFixed(1)}`);
    }
    flush();
  });
  row++;
}
fs.writeFileSync(out, svg + '</svg>');
console.log('wrote', out);
