// Can attackers ring out stamina tops? Every attack rival against every stamina rival (N
// fights each, Classic Bowl unless named). Per pairing: wins, ring-outs, hits per fight, the
// hardest hit's speed given to the stamina top (clock R/s), and the fastest it reached the
// wall heading out (physics units/s, against the stadium's hop speed, which throws it over).
//   node scripts/physics/ringout.mjs [N] [stadium] [defender style, default stamina]
import { RIVALS } from '../../src/parts.js';
import { STADIUMS } from '../../src/stadiums.js';
import { createTop, createWorld, launch, step, judge, TIME_SCALE } from '../../src/physics.js';
import { aiLaunch, DIFFICULTY } from '../../src/ai.js';
const N = +process.argv[2] || 4;
const st = STADIUMS.find((s) => s.id === (process.argv[3] || 'classic'));
const defStyle = process.argv[4] || 'stamina';
const tot = { fights: 0, wins: 0, outs: 0, hits: 0, kick: 0, wall: 0 };
for (const ra of RIVALS.filter((r) => r.style === 'attack')) for (const rb of RIVALS.filter((r) => r.style === defStyle)) {
  const acc = { wins: 0, outs: 0, hits: 0, kick: 0, wall: 0 };
  for (let i = 0; i < N; i++) {
    const a = createTop({ ...ra.build }, 0), b = createTop({ ...rb.build }, 1);
    launch(a, aiLaunch(a.stats, st, ra.style, DIFFICULTY.pro)); launch(b, aiLaunch(b.stats, st, rb.style, DIFFICULTY.pro));
    const w = createWorld(st, a, b);
    let res = null, kick = 0, wall = 0, hits = 0, vb = [b.vx, b.vz];
    while (!res && w.t < 240) {
      step(w, 1 / 120);
      for (const e of w.events) if (e.type === 'clash') { hits++; }
      w.events.length = 0;
      const dv = Math.hypot(b.vx - vb[0], b.vz - vb[1]) * TIME_SCALE / st.R; kick = Math.max(kick, dv); vb = [b.vx, b.vz];
      const r = Math.hypot(b.x, b.z);
      if (r > st.R - 0.8) wall = Math.max(wall, (b.vx * b.x + b.vz * b.z) / r);
      res = judge(w);
    }
    if (res?.winner === a) { acc.wins++; if (res.finish === 'ringout') acc.outs++; }
    acc.hits += hits; acc.kick = Math.max(acc.kick, kick); acc.wall = Math.max(acc.wall, wall);
  }
  console.log(`${ra.id.padEnd(8)} v ${rb.id.padEnd(8)} wins ${acc.wins}/${N}  ring-outs ${acc.outs}  hits/fight ${(acc.hits / N).toFixed(0).padStart(3)}  hardest kick ${acc.kick.toFixed(1)} R/s  fastest at wall ${acc.wall.toFixed(1)} (hop ${st.hop})`);
  for (const k of Object.keys(acc)) tot[k] = k === 'kick' || k === 'wall' ? Math.max(tot[k], acc[k]) : tot[k] + acc[k];
  tot.fights += N;
}
console.log(`all: attacker wins ${tot.wins}/${tot.fights}, ring-outs ${tot.outs}, hardest kick ${tot.kick.toFixed(1)} R/s, fastest at wall ${tot.wall.toFixed(1)} (hop ${st.hop})`);
