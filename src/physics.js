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
export function launch(top, { x, z, aim, bank, power, perfect }) {
  const theta = bank * DEG45;
  const speed = power * (1.0 + 5.0 * Math.sin(theta) / Math.sin(DEG45));
  top.x = x; top.z = z;
  top.vx = Math.cos(aim) * speed;
  top.vz = Math.sin(aim) * speed;
  top.s = (0.62 + 0.38 * power) * (1 - 0.1 * bank) * (perfect ? 1.08 : 1);
  top.tilt = theta * 0.85;
  top.phi = -Math.PI / 2;
  const r0 = Math.hypot(x, z);
  top.ux = r0 > 0.3 ? x / r0 : Math.cos(aim); top.uz = r0 > 0.3 ? z / r0 : Math.sin(aim);
  top.state = 'spinning';
  top.launchPower = power;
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

  // Flower pattern: a gripping tip runs along the bowl, and as its lean precesses the
  // rolling direction swings inward, so it dives straight through the centre and out
  // the far side: petals. Near the centre the frame is held so dives carry through.
  t.phi += (0.95 + 2 * t.tilt) / Math.max(t.s, 0.12) * dt;
  if (r > 1.2) { t.ux = rx; t.uz = rz; }
  const ux = t.ux ?? 1, uz = t.uz ?? 0;
  const psi = sig * (Math.PI / 2 + 1.5 * (0.5 + 0.5 * Math.sin(t.phi)));
  const cp = Math.cos(psi), sp = Math.sin(psi);
  const rollX = ux * cp - uz * sp, rollZ = ux * sp + uz * cp;
  const rollSpeed = Math.pow(Math.max(t.s, 0), 0.6) * (0.4 + t.mu * 3.6 + t.tilt * 5) * 1.3;
  t.kbT = Math.max(0, (t.kbT || 0) - dt);
  const k = 1 - Math.exp(-t.mu * 4.5 * (t.kbT > 0 ? 0.2 : 1) * dt);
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

  const damp = Math.exp(-0.18 * dt);
  t.vx *= damp; t.vz *= damp;
  t.x += t.vx * dt; t.z += t.vz * dt;

  // spin loss: tip friction (worse when wobbling) + air drag, over inertia
  const air = S.air * (1 - 0.08 * S.wings) * 2.5 * t.s;
  const loss = (t.drag * (1 + 4 * t.tilt) + air) / t.inertia * (1.2 - 0.4 * S.sta) * DECAY + BASE_LOSS;
  t.s = Math.max(0, t.s - loss * dt);
  t.spinAngle += S.spin * Math.min(t.s * 40, 30) * dt;

  // wobble: settles toward a resting lean that grows as spin falls
  const hf = Math.pow(S.height / 100, 1.2) / S.trackStab;
  const target = Math.min(2, hf * 0.016 / Math.max(t.s, 0.05) ** 2);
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
  // opposite spins still collide, but more of the contact turns into equalizing spin
  const grind = 0.6 * Math.abs(slide) + 0.4 * (a.s * A.radius + sb * B.radius);

  // height mismatch: glancing hits, and the lower top hits upward
  const hd = A.height - B.height;
  const eff = 1 - Math.min(0.45, Math.max(0, Math.abs(hd) - 15) / 130);
  const upA = hd < -15 ? 1 + (-hd) / 70 : 1; // A is lower: lifts B
  const upB = hd > 15 ? 1 + hd / 70 : 1;

  const varA = 1.2 - A.contacts / 15, varB = 1.2 - B.contacts / 15;
  const roll = 1 + (Math.random() - 0.5) * (varA + varB) * 0.6;
  const mRed = ma * mb / (ma + mb);
  const jBase = 1.6 * Math.max(0, -vn) * mRed;
  const smash = 4.3 * grind * eff * roll;

  const defA = Math.min(0.95, A.def + a.tipDef), defB = Math.min(0.95, B.def + b.tipDef);
  const jB = (jBase + smash * (0.2 + A.atk * 1.6)) * (1 - defB * 0.55) * (1 - b.kb);
  const jA = (jBase + smash * (0.2 + B.atk * 1.6) + smash * A.atk * 0.3) * (1 - defA * 0.55) * (1 - a.kb);
  a.vx -= nx * jA / ma; a.vz -= nz * jA / ma;
  b.vx += nx * jB / mb; b.vz += nz * jB / mb;
  const T = 0.3 * smash * Math.sign(slide);
  a.kbT = 0.35; if (bLive) b.kbT = 0.35;
  a.vx -= px * T / ma; a.vz -= pz * T / ma;
  b.vx += px * T / mb; b.vz += pz * T / mb;

  // spin loss
  const hitPow = grind * eff * roll + Math.max(0, -vn) * 0.3;
  // attack-heavy wheels drain the other top's spin on every hit
  const lossA = hitPow * (0.006 + 0.06 * B.atk ** 2) * (1 - defA * 0.55) / a.inertia;
  const lossB = hitPow * (0.006 + 0.06 * A.atk ** 2) * (1 - defB * 0.55) / b.inertia;
  a.s = Math.max(0, a.s - lossA);
  if (bLive) b.s = Math.max(0, b.s - lossB);

  // opposite spins: spin steal and equalization
  let stole = false;
  if (bLive && A.spin !== B.spin) {
    const sa = A.steal * 0.003 * b.s * eff, sbb = B.steal * 0.003 * a.s * eff;
    a.s += sa - sbb * 1.2; b.s += sbb - sa * 1.2;
    const eq = 0.004 * (a.s - b.s);
    a.s -= eq; b.s += eq;
    a.s = Math.max(0, Math.min(1.15, a.s)); b.s = Math.max(0, Math.min(1.15, b.s));
    stole = sa > 0.001 || sbb > 0.001;
  }

  // wobble kicks
  a.tilt += 0.02 * jA * upB / (a.stab * A.trackStab + 0.2);
  if (bLive) b.tilt += 0.02 * jB * upA / (b.stab * B.trackStab + 0.2);

  const strength = jA + jB;
  world.pairCd = world.t + 0.07;
  if (strength > 0.05) {
    a.flash = 1; if (bLive) b.flash = 1;
    world.events.push({
      type: 'clash', a, b, strength, stole,
      x: a.x + nx * A.radius, z: a.z + nz * A.radius, nx, nz,
    });
  }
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
