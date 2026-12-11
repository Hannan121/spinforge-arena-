// Spinning-top battle physics, in a plain 2.5D model: tops slide on the floor surface h(r),
// gravity pulls them down the slope, and the tip's grip drags them toward a rolling
// velocity set by their lean (tilt) and spin. That rolling direction precesses, which
// draws the flower patterns gripping tips are known for. No rendering in here, so it
// runs headless for balancing.
import { resolveBuild } from './parts.js';
import { inPocket } from './stadiums.js';

export const G = 10;
const DECAY = 0.4; // global spin-loss multiplier
const BASE_LOSS = 0.006; // bearing and air losses every top pays
const TOPPLE = 0.95;

export function createTop(build, side) {
  const stats = resolveBuild(build);
  const tip = stats.tip;
  return {
    side, build, stats,
    x: 0, z: 0, vx: 0, vz: 0, y: 0, vy: 0,
    s: 0, tilt: 0, phi: 0,
    mu: tip.mu, drag: tip.drag, stab: tip.stab, kb: tip.kb, tipDef: tip.def,
    shifted: false,
    state: 'ready', // ready | spinning | asleep | out
    endT: 0, spinAngle: 0, flash: 0, wallCd: 0,
    inertia: stats.mass * stats.rEff * stats.rEff,
  };
}

const DEG45 = Math.PI / 4;

// bank 0..1 (0 = flat launch, 1 = 45 degree banked launch), power 0..1
// A flat launch drops the top fairly straight and slow, so it settles and keeps its spin.
// A banked launch leans it over: it rips off much faster and sweeps round in a wide arc
// (which way depends on its spin), before its tip takes over.
export function launch(top, { x, z, aim, bank, power, perfect }) {
  const sig = top.stats.spin;
  top.x = x; top.z = z;
  const speed = power * (3.0 + 5.4 * bank) * (perfect ? 1.06 : 1);
  top.vx = Math.cos(aim) * speed;
  top.vz = Math.sin(aim) * speed;
  top.s = (0.62 + 0.38 * power) * (1 - 0.12 * bank) * (perfect ? 1.08 : 1);
  top.tilt = bank * DEG45 * 0.8;
  top.launchDur = top.launchT = 0.5 + 1.1 * bank + 0.3 * power;
  top.curve = -sig * (0.15 + 2.1 * bank);
  // start the flower pattern rolling the way it was aimed, so the hand-over is smooth
  const r0 = Math.hypot(x, z);
  top.ux = r0 > 0.3 ? x / r0 : Math.cos(aim); top.uz = r0 > 0.3 ? z / r0 : Math.sin(aim);
  let psi = aim - Math.atan2(top.uz, top.ux);
  psi = Math.atan2(Math.sin(psi), Math.cos(psi));
  top.phi = Math.asin(Math.max(-1, Math.min(1, (sig * psi - Math.PI / 2 - 0.75) / 0.75)));
  top.state = 'spinning';
  top.launchPower = power;
}

// Where a top would go on its own for the first few seconds: the launch preview line.
export function predictPath(build, stadium, plan, seconds = 2.4) {
  const a = createTop(build, 0), b = createTop(build, 1);
  launch(a, plan);
  b.state = 'asleep'; b.x = 999; b.z = 999;
  const w = createWorld(stadium, a, b);
  const pts = [];
  const dt = 1 / 120;
  for (let i = 0; i < seconds * 120; i++) {
    step(w, dt);
    if (i % 3 === 0) pts.push([a.x, a.z, a.state === 'out' ? a.y : null]);
    if (a.state === 'out' && a.y < stadium.h(stadium.R) - 1) break;
    if (a.state === 'asleep') break;
  }
  return { pts, out: a.state === 'out' };
}

export function createWorld(stadium, a, b) {
  return { st: stadium, tops: [a, b], t: 0, events: [], pairCd: 0 };
}

const live = (t) => t.state === 'spinning';

export function step(world, dt) {
  const { st, tops } = world;
  world.t += dt;
  for (const t of tops) {
    if (t.state === 'out') { flyOut(t, st, dt); continue; }
    if (!live(t)) { // asleep: coast to a stop
      t.vx *= Math.exp(-6 * dt); t.vz *= Math.exp(-6 * dt);
      t.x += t.vx * dt; t.z += t.vz * dt;
      t.y = st.h(Math.hypot(t.x, t.z));
      continue;
    }
    moveTop(world, t, dt);
  }
  if (live(tops[0]) && live(tops[1])) collide(world, tops[0], tops[1]);
  else if (live(tops[0]) && tops[1].state === 'asleep') collide(world, tops[0], tops[1]);
  else if (live(tops[1]) && tops[0].state === 'asleep') collide(world, tops[1], tops[0]);
}

function moveTop(world, t, dt) {
  const { st } = world;
  const S = t.stats;
  const sig = S.spin;
  t.flash = Math.max(0, t.flash - dt * 4);
  t.wallCd = Math.max(0, t.wallCd - dt);

  // 4D tip mode change
  if (S.tip.shiftAt && !t.shifted && t.s < S.tip.shiftAt) {
    t.shifted = true;
    Object.assign(t, { mu: S.tip.after.mu, drag: S.tip.after.drag, stab: S.tip.after.stab, kb: S.tip.after.kb, tipDef: S.tip.after.def });
    world.events.push({ type: 'shift', top: t });
  }

  let r = Math.hypot(t.x, t.z);
  const rx = r > 1e-5 ? t.x / r : 0, rz = r > 1e-5 ? t.z / r : 0;
  const slope = st.dh(r);
  // gripping tips hold their line instead of sliding down the slope
  const ag = -G * slope / (1 + slope * slope) * (1 - 0.6 * t.mu);

  // The launch carries it first: banked launches curve, and the tip's grip only takes
  // over as the launch dies away.
  let carry = 0;
  if (t.launchT > 0) {
    t.launchT = Math.max(0, t.launchT - dt);
    carry = t.launchT / t.launchDur;
    const c = t.curve * carry * dt, cs = Math.cos(c), sn = Math.sin(c);
    const vx = t.vx * cs - t.vz * sn; t.vz = t.vx * sn + t.vz * cs; t.vx = vx;
  }

  // Flower pattern: a gripping tip runs along the bowl, and as its lean precesses the
  // rolling direction swings inward, so it dives straight through the centre and out
  // the far side: petals. Near the centre the frame is held so dives carry through.
  t.phi += (0.95 + 2 * t.tilt) / Math.max(t.s, 0.12) * dt;
  if (r > 1.2) { t.ux = rx; t.uz = rz; }
  const ux = t.ux ?? 1, uz = t.uz ?? 0;
  const psi = sig * (Math.PI / 2 + 1.5 * (0.5 + 0.5 * Math.sin(t.phi)));
  const cp = Math.cos(psi), sp = Math.sin(psi);
  const rollX = ux * cp - uz * sp, rollZ = ux * sp + uz * cp;
  // flat, grippy tips roll fast; sharp ones barely drive at all
  const rollSpeed = Math.pow(Math.max(t.s, 0), 0.6) * (0.3 + t.mu * 4.2 + t.tilt * 5) * 1.3;
  t.kbT = Math.max(0, (t.kbT || 0) - dt);
  const k = 1 - Math.exp(-t.mu * 4.5 * (t.kbT > 0 ? 0.2 : 1) * (1 - 0.92 * carry) * dt);
  t.vx += (rollX * rollSpeed - t.vx) * k;
  t.vz += (rollZ * rollSpeed - t.vz) * k;
  t.vx += ag * rx * dt;
  t.vz += ag * rz * dt;

  // the rail on Cyclone Ridge slings gripping tips along it
  if (st.ridge && Math.abs(r - st.ridge.r) < st.ridge.w && r > 1e-3) {
    const tx = -rz, tz = rx;
    const vt = t.vx * tx + t.vz * tz;
    const b = st.ridge.boost * t.mu * t.s * dt * Math.sign(vt || sig);
    t.vx += tx * b; t.vz += tz * b;
  }

  // a fine point settles: the less grip, the more it calms down into the centre
  // a top that's just been hit skids freely for a moment before the tip bites again
  const damp = Math.exp(-((0.16 + (1 - t.mu) * 0.55 * t.stab) * (1 - 0.6 * carry) * (t.kbT > 0 ? 0.25 : 1) + 0.9 * carry) * dt);
  t.vx *= damp; t.vz *= damp;
  t.x += t.vx * dt; t.z += t.vz * dt;

  // spin loss: tip friction (worse when wobbling) + air drag, over inertia
  const air = S.air * (1 - 0.08 * S.wings) * 2.5 * t.s;
  const loss = (t.drag * (1 + 4 * t.tilt) + air) / t.inertia * (1.2 - 0.4 * S.sta) * DECAY + BASE_LOSS;
  t.s = Math.max(0, t.s - loss * dt);
  t.spinAngle += S.spin * Math.min(t.s * 40, 30) * dt;

  // wobble: settles toward a resting lean that grows as spin falls
  const hf = Math.pow(S.height / 100, 1.2) / S.trackStab;
  // sharper, more stable tips stand straighter; wide grippy ones lean and wobble more
  const target = Math.min(2, hf * 0.016 * (1.35 - 0.6 * t.stab) / Math.max(t.s, 0.05) ** 2);
  const rate = t.tilt > target ? t.stab * (0.8 + 2 * t.s) : 1.2;
  t.tilt += (target - t.tilt) * (1 - Math.exp(-rate * dt));

  if (t.tilt > TOPPLE || t.s < 0.03) {
    t.state = 'asleep'; t.endT = world.t; t.s = 0;
    world.events.push({ type: 'sleep', top: t });
    return;
  }

  // walls, pockets and edges
  r = Math.hypot(t.x, t.z);
  const rad = S.radius;
  if (st.open) {
    if (r > st.R) ringOut(world, t, 'edge');
  } else if (r + rad > st.R) {
    const ang = Math.atan2(t.z, t.x);
    const nx = t.x / r, nz = t.z / r;
    const vr = t.vx * nx + t.vz * nz;
    if (inPocket(st, ang)) {
      if (r > st.R + 0.05) ringOut(world, t, 'pocket');
    } else if (vr > st.hop) {
      ringOut(world, t, 'over');
    } else {
      t.x = nx * (st.R - rad); t.z = nz * (st.R - rad);
      if (vr > 0) {
        t.vx -= 1.45 * vr * nx; t.vz -= 1.45 * vr * nz;
        t.s = Math.max(0, t.s - 0.004 * vr);
        t.tilt += 0.025 * vr / t.stab;
        if (t.wallCd <= 0 && vr > 1) {
          world.events.push({ type: 'wall', top: t, x: nx * st.R, z: nz * st.R, strength: vr });
          t.wallCd = 0.12;
        }
      }
    }
  }
  t.y = st.h(Math.min(Math.hypot(t.x, t.z), st.R));
}

function ringOut(world, t, how) {
  t.state = 'out'; t.endT = world.t; t.how = how;
  t.y = world.st.h(Math.min(Math.hypot(t.x, t.z), world.st.R));
  t.vy = 2.5 + Math.hypot(t.vx, t.vz) * 0.25;
  world.events.push({ type: 'out', top: t, how });
}

function flyOut(t, st, dt) {
  t.vy -= G * dt;
  t.x += t.vx * dt; t.z += t.vz * dt; t.y += t.vy * dt;
  t.tilt = Math.min(1.4, t.tilt + dt * 2);
  t.spinAngle += t.stats.spin * Math.min(t.s * 40, 30) * dt;
  t.s = Math.max(0, t.s - dt * 0.3);
}

function collide(world, a, b) {
  const A = a.stats, B = b.stats;
  let dx = b.x - a.x, dz = b.z - a.z;
  let dist = Math.hypot(dx, dz);
  const minD = A.radius + B.radius;
  if (dist >= minD) return;
  if (dist < 1e-6) { dx = 1; dz = 0; dist = 1e-6; }
  const nx = dx / dist, nz = dz / dist;
  const px = -nz, pz = nx;
  const ma = A.mass, mb = B.mass;
  const bLive = b.state === 'spinning';

  // positional separation
  const overlap = minD - dist;
  const wa = bLive ? mb / (ma + mb) : 0.15;
  a.x -= nx * overlap * wa; a.z -= nz * overlap * wa;
  b.x += nx * overlap * (1 - wa); b.z += nz * overlap * (1 - wa);

  const vn = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz;
  // one exchange per contact: grinding contact repeats every 70 ms, not every step
  if (world.pairCd > world.t) return;

  // how fast the two surfaces grind past each other: huge for same-spin tops,
  // small for opposite spins (which equalize spin instead)
  const sb = bLive ? b.s : 0;
  const slide = A.spin * a.s * A.radius + (bLive ? B.spin : 0) * sb * B.radius;
  // opposite spins meet head-on: the rims still strike as hard, and the left-spinner
  // also siphons spin (below)
  const grind = 0.3 * Math.abs(slide) + 0.7 * (a.s * A.radius + sb * B.radius);

  // height mismatch: glancing hits, and the lower top hits upward
  const hd = A.height - B.height;
  const eff = 1 - Math.min(0.45, Math.max(0, Math.abs(hd) - 15) / 130);
  const upA = hd < -15 ? 1 + (-hd) / 70 : 1; // A is lower: lifts B
  const upB = hd > 15 ? 1 + hd / 70 : 1;

  // momentum: the heavier top shoves the lighter one more
  const mRed = ma * mb / (ma + mb);
  const jBase = 1.4 * Math.max(0, -vn) * mRed;
  const g = grind * eff;
  const hA = strike(A, B, g);
  const hB = bLive ? strike(B, A, g) : NO_HIT;

  const defA = Math.min(0.95, A.def + a.tipDef), defB = Math.min(0.95, B.def + b.tipDef);
  // each top's strike lands on the other, divided by that top's weight below
  const jB = (jBase + hA.power) * (1 - defB * 0.45) * (1 - b.kb);
  const jA = (jBase + hB.power + hA.recoil) * (1 - defA * 0.45) * (1 - a.kb);
  a.vx -= nx * jA / ma; a.vz -= nz * jA / ma;
  b.vx += nx * jB / mb; b.vz += nz * jB / mb;
  const T = 0.25 * (hA.power + hB.power) * Math.sign(slide);
  a.kbT = 0.35; if (bLive) b.kbT = 0.35;
  a.launchT = 0; if (bLive) b.launchT = 0;
  a.vx -= px * T / ma; a.vz -= pz * T / ma;
  b.vx += px * T / mb; b.vz += pz * T / mb;

  // spin drained by the other's strike: stamina tops shrug off grinding, but a barrage
  // of small hits chips away at them anyway
  const vHit = Math.max(0, -vn) * 0.004;
  a.s = Math.max(0, a.s - (hB.drain + vHit) * (1 - defA * 0.55) * (1 - 0.45 * A.sta * (1 - 0.7 * hB.barrage)) / a.inertia);
  if (bLive) b.s = Math.max(0, b.s - (hA.drain + vHit) * (1 - defB * 0.55) * (1 - 0.45 * B.sta * (1 - 0.7 * hA.barrage)) / b.inertia);

  // opposite spins: spin steal and equalization
  let stole = false;
  if (bLive && A.spin !== B.spin) {
    const sa = A.steal * 0.002 * b.s * eff, sbb = B.steal * 0.002 * a.s * eff;
    a.s += sa - sbb * 1.2; b.s += sbb - sa * 1.2;
    const eq = 0.004 * (a.s - b.s);
    a.s -= eq; b.s += eq;
    a.s = Math.max(0, Math.min(1.15, a.s)); b.s = Math.max(0, Math.min(1.15, b.s));
    stole = sa > 0.001 || sbb > 0.001;
  }

  // wobble kicks: stable tips and heavy tops shrug them off; low tops hit upward
  a.tilt += 0.022 * jA * upB / ((a.stab * A.trackStab + 0.2) * ma);
  if (bLive) b.tilt += 0.022 * jB * upA / ((b.stab * B.trackStab + 0.2) * mb);

  const strength = jA + jB;
  // barrage wheels land hits in quick succession while grinding
  world.pairCd = world.t + 0.11 - 0.075 * Math.max(A.barrage, bLive ? B.barrage : 0);
  if (strength > 0.05) {
    a.flash = 1; if (bLive) b.flash = 1;
    const big = hA.power > hB.power ? hA : hB;
    world.events.push({
      type: 'clash', a, b, strength, stole,
      kind: big.caught && big.smash > 0.5 ? 'smash' : big.barrage > 0.5 ? 'barrage' : 'glance',
      x: a.x + nx * A.radius, z: a.z + nz * A.radius, nx, nz,
    });
  }
}

const NO_HIT = { power: 0, recoil: 0, drain: 0, caught: false, smash: 0, barrage: 0 };
const STRIKE = 2.1;
// One top's rim striking the other's. Deep, sheer protrusions catch the other rim and land
// a smash; many small protrusions chip away in a barrage; a smooth rim makes protrusions
// slide off it. The striker's weight is behind every hit.
function strike(A, B, g) {
  const catchP = 0.1 + 0.85 * A.smash * (1 - 0.95 * B.smooth);
  const caught = Math.random() < catchP;
  const base = g * A.mass * (0.35 + A.atk);
  let power = caught ? base * (1 + 4.5 * A.smash * (1 - 0.7 * B.smooth)) : base * 0.45 * (1 - 0.5 * B.smooth);
  power *= (1 - 0.5 * A.barrage) * STRIKE;
  const drain = g * (0.012 + 0.24 * A.atk ** 2) * (1 + 0.2 * A.barrage) * (caught ? 1.9 : 0.45) * (1 - 0.55 * B.smooth);
  // a smash bounces the striker back too
  const recoil = caught ? power * 0.3 * A.smash : 0;
  return { power, recoil, drain, caught, smash: A.smash, barrage: A.barrage };
}

// Decide a finished round. Returns null while it's still going.
export function judge(world, timeLimit = 90) {
  const [a, b] = world.tops;
  const done = (t) => t.state === 'asleep' || t.state === 'out';
  const pts = (t) => (t.state === 'out' ? 2 : 1);
  if (done(a) && done(b)) {
    if (Math.abs(a.endT - b.endT) < 0.25) return { winner: null, finish: 'draw', points: 0 };
    const first = a.endT < b.endT ? a : b;
    const winner = first === a ? b : a;
    return { winner, loser: first, finish: first.state === 'out' ? 'ringout' : 'outspin', points: pts(first) };
  }
  if (done(a) || done(b)) {
    const loser = done(a) ? a : b;
    const winner = loser === a ? b : a;
    // let a ring-out top finish flying before calling it
    if (loser.state === 'out' && world.t - loser.endT < 0.9) return null;
    if (loser.state === 'asleep' && world.t - loser.endT < 0.6) return null;
    return { winner, loser, finish: loser.state === 'out' ? 'ringout' : 'outspin', points: pts(loser) };
  }
  if (world.t > timeLimit) {
    if (Math.abs(a.s - b.s) < 0.02) return { winner: null, finish: 'draw', points: 0 };
    const winner = a.s > b.s ? a : b;
    return { winner, loser: winner === a ? b : a, finish: 'decision', points: 1 };
  }
  return null;
}
