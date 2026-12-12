// npm run check: validates everything in src/content/ and prints what each part adds up to.
// Run it after adding a part, a 4D wheel, a stadium, a paint or a rival.
import { CONTENT_PROBLEMS, BOLTS, RINGS, WHEELS, TRACKS, TIPS, STADIUMS, PAINTS, RIVALS } from '../src/content/index.js';
import { resolveBuild, DEFAULT_BUILD } from '../src/parts.js';

const pct = (v) => String(Math.round(v * 100)).padStart(4);
console.log(`Content: ${BOLTS.length} bolts, ${RINGS.length} rings, ${WHEELS.length} wheels, ${TRACKS.length} tracks, ${TIPS.length} tips, ${STADIUMS.length} stadiums, ${PAINTS.length} paints, ${RIVALS.length} rivals\n`);

// every wheel (and every 4D mode) on the default track and tip: how its rim fights
console.log('wheel / mode               type      atk  def  sta  smash barrage deflect  weight');
for (const w of WHEELS) {
  for (const m of w.is4D ? w.modes : [null]) {
    const s = resolveBuild({ ...DEFAULT_BUILD, wheel: w.id, mode: m?.id ?? null });
    const name = (w.name + (m ? ' ' + m.name : '')).padEnd(26);
    console.log(`${name} ${s.type.padEnd(8)} ${pct(s.atk)} ${pct(s.def)} ${pct(s.sta)}  ${pct(s.smash)}  ${pct(s.barrage)}   ${pct(s.smooth)}   ${s.weight.toFixed(1)}g`);
  }
}
console.log('\nrival                      type      stadium        skill');
for (const r of RIVALS) {
  const s = resolveBuild(r.build);
  console.log(`${(r.name + ' ' + r.title).padEnd(26)} ${s.type.padEnd(8)}  ${(STADIUMS.find((x) => x.id === r.home)?.name ?? '?').padEnd(14)} ${r.skill}`);
}

if (CONTENT_PROBLEMS.length) {
  console.error(`\n${CONTENT_PROBLEMS.length} problem(s):\n` + CONTENT_PROBLEMS.map((p) => '  - ' + p).join('\n'));
  process.exit(1);
}
console.log('\nAll content checks passed.');
