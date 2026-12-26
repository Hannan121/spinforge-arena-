// Spinning-top battle physics: each top is a real spinning rigid body.
//
// A top is a symmetric rigid body: mass m, spin inertia I3 about its axis, tilt inertia I1,
// centre of mass a height l above its tip. We integrate its linear momentum and its angular
// momentum L, and the axis precesses and nutates exactly as a gyroscope does. Nothing steers
// it: the floor touches it at real contact points (the edge of a flat tip, the underside of a
// ball, the end of a point, and when it leans far enough, the wheel's rim), and those contacts
// push back with normal and Coulomb friction impulses. So:
//  - a leaning flat tip rides the edge of its face, and the spinning edge drives it along
//    (a rubber flat hard, a sharp point hardly at all),
//  - gravity precesses the lean, which swings that drive round: loops and flower patterns,
//  - the bowl's slope tilts the floor under it: orbits around the stadium and spirals in,
//  - friction under a round tip lifts it upright (why ball and sharp tips are so stable),
//  - as spin dies, gyroscopic stiffness goes, the lean grows, the wheel's rim scrapes the
//    floor and the top wobbles round on its rim before it settles flat.
// Top-on-top hits are real impulses where the wheels' outlines meet (collideImpulse; the older
// shape-stat strike model, collide, stays for comparison). How all of this works, and why, is
// written up in docs/physics/. No rendering in here, so it runs headless for balancing.
import { resolveBuild, DEFAULT_BUILD } from './parts.js';
import { inPocket } from './stadiums.js';
import { TIP_H } from './content/tips.js';
import { rimR } from './shapes.js';

// Every tunable number lives in src/tuning.js (documented in docs/physics/07-tuning.md).
import { P, COLLIDE_MODEL, G, W0, MAX_BANK, TIME_SCALE, MATCH_BACKSTOP } from './tuning.js';
// (the values as the game started, for other modules; the physics reads the live ones in P)
export { G, W0, MAX_BANK, TIME_SCALE };

// How each tip touches the floor is in its entry in content/tips.js (contact). Why each
// tuning value is what it is: src/tuning.js and docs/physics/07-tuning.md.
// Stat model only (collide): upper attack by the impulse model's rule (UNDER, LIFT_SPAN).
const underLift = (lo, hi) => (hi.height - lo.height > P.UNDER ? 0 : (lo.upper ?? 0) * Math.min(P.LIP_MAX, hi.lip ?? 1) * (hi.band ? P.BAND_LIFT : 1) * (hi.freeDisc ? P.FREE_DISC_LIFT : 1) * (hi.armor ? P.ARMOR_LIFT : 1) * Math.max(0, Math.min(1, (hi.height - lo.height) / P.LIFT_SPAN)));

// How two tops' rims meet: 'impulse' (collideImpulse, the default) resolves each touch as a
// real impulse where the outlines actually meet; 'stat' is the older shape-stat strike model
// (collide), kept for comparison.
export let COLLIDE = COLLIDE_MODEL;
export function setCollide(m) { COLLIDE = m; }

// Body geometry from the build, matched to how render.js draws the top.
const trackH = (mm) => mm * P.TRACK_H_K;

// Spin inertia comes from the parts (resolveBuild's spinI: each part's mass times the
// square of how far out it sits). This scale puts it in the physics' units, set so the
// default top keeps the inertia it had when the whole top's mass was taken to sit like
// its wheel's: what changes is the difference between tops, not the overall feel.
let I3_SCALE = 0, REF_I3 = 0;
function inertiaScale() {
  if (!I3_SCALE) {
    const d = resolveBuild(DEFAULT_BUILD);
    REF_I3 = d.mass * (0.72 * d.radius) ** 2 * d.rEff;
    I3_SCALE = REF_I3 / (d.spinI / 42);
  }
  return I3_SCALE;
}

export function createTop(build, side) {
  const stats = resolveBuild(build);
  const tip = stats.tip;
  const m = stats.mass;
  const I3 = (stats.spinI / 42) * inertiaScale();
  // tip to centre of mass (a heavier tip, a metal one, pulls it down toward itself)
  const l0 = TIP_H + trackH(stats.height) + P.COM_ABOVE_TRACK;
  const l = l0 - Math.max(0, (stats.tipWeight ?? 1.5) - 1.5) * (l0 - TIP_H / 2) / stats.weight;
  const I1 = P.I1_SPIN_SHARE * I3 + m * P.I1_MASS; // a flat, disc-like body
  const geo = tip.contact;
  // below this spin a top can't hold itself up gyroscopically (the "fast top" limit,
  // I3 w > 2 sqrt(I1 m g l)): it starts to lean, wobble and fall
  const sCrit = 2 * Math.sqrt(I1 * m * P.G * l) / I3 / P.W0;
  return {
    sCrit,
    side, build, stats,
    m, I1, I3, l, geo,
    muC: tip.contact?.slide ?? P.MU_SLIDE_BASE + P.MU_SLIDE_K * tip.mu, // Coulomb friction of the tip on the floor
    x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0,
    ax: 0, ay: 1, az: 0, // axis (unit), pointing up out of the face bolt
    Lx: 0, Ly: 0, Lz: 0, // angular momentum
    s: 0, tilt: 0, spinAngle: 0,
    mu: tip.mu, drag: tip.drag, stab: tip.stab, kb: tip.kb, tipDef: tip.def,
    shifted: false,
    state: 'ready', // ready | spinning | asleep | out
    endT: 0, flash: 0, wallCd: 0, rimT: 0, onRim: false, grounded: true, stagger: 0, dash: 0, hitT: -99,
    // how hard its spin is to change, for the hits in collide(): the default top's is ~0.94
    inertia: I3 / REF_I3 * 0.94,
  };
}

// The spin gauge the player sees, 0..1: full at a full launch, empty where the top can no
// longer hold itself up (not at zero spin). 4D tips shift at a reading of this gauge.
export const gauge = (t) => Math.max(0, Math.min(1, (t.s - t.sCrit) / (1.05 - t.sCrit)));

// Spin about the axis in rad/s, positive in the top's own spin direction.
function spinRate(t) {
  return -t.stats.spin * (t.Lx * t.ax + t.Ly * t.ay + t.Lz * t.az) / t.I3;
}
// Change the spin by ds (fractions of W0), keeping the axis.
export function addSpin(t, ds) {
  const k = -t.stats.spin * t.I3 * P.W0 * ds;
  t.Lx += t.ax * k; t.Ly += t.ay * k; t.Lz += t.az * k;
  t.s = Math.max(0, spinRate(t) / P.W0);
}
function setSpin(t, s) { addSpin(t, s - spinRate(t) / P.W0); }
// Lean the top by `ang` about a level axis at heading `dir`: its axis and its angular
// momentum turn together.
function tiltBy(t, ang, dir) {
  const kx = Math.cos(dir), kz = Math.sin(dir), c = Math.cos(ang), sn = Math.sin(ang);
  const rot = (x, y, z) => {
    const d = kx * x + kz * z;
    return [x * c + (-kz * y) * sn + kx * d * (1 - c), y * c + (kz * x - kx * z) * sn, z * c + (kx * y) * sn + kz * d * (1 - c)];
  };
  [t.ax, t.ay, t.az] = rot(t.ax, t.ay, t.az);
  [t.Lx, t.Ly, t.Lz] = rot(t.Lx, t.Ly, t.Lz);
}

// floor height and its unit normal at (x, z)
function floorAt(st, x, z) {
  const r = Math.hypot(x, z);
  const rr = Math.min(r, st.R);
  const e = 1e-3;
  const d = (st.h(rr + e) - st.h(Math.max(0, rr - e))) / (rr + e - Math.max(0, rr - e));
  const ux = r > 1e-6 ? x / r : 0, uz = r > 1e-6 ? z / r : 0;
  const nx = -d * ux, nz = -d * uz, inv = 1 / Math.hypot(nx, 1, nz);
  return { h: st.h(rr), nx: nx * inv, ny: inv, nz: nz * inv };
}

// Place the top with its tip resting on the floor at (x, z), axis (ax, ay, az).
function seat(t, st, x, z) {
  const f = floorAt(st, x, z);
  t.x = x + t.ax * t.l; t.z = z + t.az * t.l;
  t.y = f.h + t.ay * t.l + 0.002;
}

// bank -1..1 (0 = flat launch, +-1 = fully banked), power 0..1. aim: the way the launcher
// moves as the ripcord is pulled out the other way: the way the top is thrown.
// A banked launcher leans the top, so it lands riding the edge of its tip, and the spinning
// edge drives it square to the lean. axis says which way it leans:
//  - 'side' (the default): tilted about the launch line, to one side of it. Positive, the
//    edge drives it on along the aim, and gravity then swings that lean round; negative, it
//    leans to the other side, the edge drives against the throw, and it checks, curls back
//    and swings off the other way.
//  - 'pitch': tilted square to the launch line, nose forward (positive) or back (negative).
//    The edge then drives it across its throw, so it curves off to one side or the other.
// A flat launch sets it down upright, where the floor's slope alone decides where it goes.
// How hard it is thrown and the spin it keeps depend on how far it is banked, not which way.
export function leanDir(spin, aim, axis = 'side') {
  const dx = Math.cos(aim), dz = Math.sin(aim);
  // 'side': to the right of the aim for a right-spinner, the left for a left-spinner, so a
  // positive bank drives it on; 'pitch': forward along the aim
  if (axis === 'pitch') return [dx, dz];
  return spin > 0 ? [-dz, dx] : [dz, -dx];
}
export function launch(top, { x, z, aim, bank, power, perfect, axis = 'side' }) {
  const sig = top.stats.spin;
  const dx = Math.cos(aim), dz = Math.sin(aim);
  const [ex, ez] = leanDir(sig, aim, axis);
  const th = bank * P.MAX_BANK;
  top.ax = Math.sin(th) * ex; top.ay = Math.cos(th); top.az = Math.sin(th) * ez;
  const tilt = Math.abs(bank);
  // pushed along the aim as the cord is ripped (PUSH_CM_*), at the launcher's speed: cm over
  // PUSH_TIME clock seconds, in world units per physics second
  const pushCm = P.PUSH_CM_MIN + (P.PUSH_CM_MAX - P.PUSH_CM_MIN) * power;
  const speed = pushCm * 10 / P.MM_PER_UNIT / P.PUSH_TIME / P.TIME_SCALE * (1 + P.PUSH_BANK * tilt) * (perfect ? P.PERFECT_V : 1);
  top.vx = dx * speed; top.vz = dz * speed; top.vy = 0;
  const s = (P.LAUNCH_S + P.LAUNCH_S_POWER * power) * (1 - P.LAUNCH_S_BANK * tilt) * (perfect ? P.PERFECT_S : 1);
  const Lmag = -sig * top.I3 * P.W0 * s;
  top.Lx = top.ax * Lmag; top.Ly = top.ay * Lmag; top.Lz = top.az * Lmag;
  top.s = s;
  top.state = 'spinning';
  top.launchPower = power;
  top.plan = { x, z };
  top.needsSeat = true;
  // Launcher memory (flat and ball tips; P.LAUNCH_MEMORY): how the throw meets the bowl, kept for a while.
  // toward: 0 thrown along the bowl, 1 straight at the centre; lean: the bank, a forward-lean
  // bank counting MEMORY_PITCH of it. A banked throw at the centre remembers a flower, a
  // banked throw along the bowl a circle, the more the harder it was banked.
  // (a millionth of "toward" from rounding an exactly tangential aim counts as none)
  const rl = Math.hypot(x, z), tw = rl > 1e-6 ? -(dx * x + dz * z) / rl : 0, toward = tw > 1e-4 ? tw : 0;
  const lean = Math.abs(bank) * (axis === 'pitch' ? P.MEMORY_PITCH : 1);
  top.memory = { flower: lean * toward, circle: lean * (1 - toward), r0: rl, t0: null };
}

// Where a top would go on its own for the first few seconds: the launch preview line.
export function predictPath(build, stadium, plan, seconds = 2.4) {
  const a = createTop(build, 0), b = createTop(build, 1);
  launch(a, plan);
  b.state = 'asleep'; b.x = 999; b.z = 999; b.parked = true;
  const w = createWorld(stadium, a, b);
  const pts = [];
  const dt = 1 / 120;
  for (let i = 0; i < seconds * 120; i++) {
    step(w, dt);
    if (i % 3 === 0) pts.push([a.x, a.z, a.state === 'out' ? a.y - a.l : null]);
    if (a.state === 'out' && a.y < stadium.h(stadium.R) - 1) break;
    if (a.state === 'asleep') break;
  }
  return { pts, out: a.state === 'out' };
}

export function createWorld(stadium, a, b) {
  for (const t of [a, b]) {
    if (t.needsSeat) { seat(t, stadium, t.plan.x, t.plan.z); t.needsSeat = false; }
  }
  return { st: stadium, tops: [a, b], t: 0, events: [], pairCd: 0 };
}

const live = (t) => t.state === 'spinning';

export function step(world, dt) {
  const { st, tops } = world;
  const n = Math.max(1, Math.round(dt * P.TIME_SCALE / P.SUB));
  const h = dt * P.TIME_SCALE / n; // physics time
  for (let i = 0; i < n; i++) {
    world.t += h / P.TIME_SCALE; // the clock
    for (const t of tops) {
      if (t.parked || Math.abs(t.x) > 50) continue; // a stand-in parked far away
      if (t.state === 'out') { flyOut(t, st, h); continue; }
      moveTop(world, t, h);
    }
    const hit = COLLIDE === 'impulse' ? collideImpulse : collide;
    if (live(tops[0]) && live(tops[1])) hit(world, tops[0], tops[1]);
    else if (live(tops[0]) && tops[1].state === 'asleep' && !tops[1].parked && Math.abs(tops[1].x) < 50) hit(world, tops[0], tops[1]);
    else if (live(tops[1]) && tops[0].state === 'asleep' && !tops[0].parked && Math.abs(tops[0].x) < 50) hit(world, tops[1], tops[0]);
  }
}

// ---------- the rigid body ----------

// world-space inverse inertia applied to (x, y, z), for a symmetric top with axis a
function invI(t, x, y, z, out) {
  const d = x * t.ax + y * t.ay + z * t.az;
  const k = d / t.I3 - d / t.I1;
  out[0] = x / t.I1 + k * t.ax; out[1] = y / t.I1 + k * t.ay; out[2] = z / t.I1 + k * t.az;
  return out;
}
const _w = [0, 0, 0], _q = [0, 0, 0];
let lastSlip = 0; // how fast the last contact was sliding across the floor

// Apply an impulse (jx, jy, jz) at offset r from the centre of mass.
function impulse(t, rx, ry, rz, jx, jy, jz) {
  t.vx += jx / t.m; t.vy += jy / t.m; t.vz += jz / t.m;
  t.Lx += ry * jz - rz * jy; t.Ly += rz * jx - rx * jz; t.Lz += rx * jy - ry * jx;
}
// angular velocity
function omega(t, out) { return invI(t, t.Lx, t.Ly, t.Lz, out); }

// One contact point: r from the centre of mass, floor normal n, depth (>0 = into the floor).
// Returns the normal impulse it took.
// u: how fast the contact patch itself is spinning against the floor (spin about the normal
// times the patch radius). Every bit of a spinning patch is already sliding, so friction
// points mostly round the spin and cancels out; only the share v / sqrt(v^2 + u^2) of the
// full Coulomb force opposes sliding across it (the Contensou effect). That is why a wide,
// fast-spinning flat glides and orbits the bowl, and a sharp point (tiny patch) grips.
function contact(t, rx, ry, rz, nx, ny, nz, depth, mu, dt, couple = 1, u = 0, surf = 1, gyro = 1, spinSurf = 1, gyroN = 1) {
  omega(t, _w);
  // velocity of the contact point
  let px = t.vx + _w[1] * rz - _w[2] * ry;
  let py = t.vy + _w[2] * rx - _w[0] * rz;
  let pz = t.vz + _w[0] * ry - _w[1] * rx;
  const vn = px * nx + py * ny + pz * nz;
  // push out of the floor: a velocity bias for penetration (soft, so it doesn't bounce)
  const bias = Math.min(1.5, Math.max(0, depth - 0.002) * 0.25 / dt);
  const target = bias;
  if (vn >= target) return 0;
  // effective mass along n
  const cx = ry * nz - rz * ny, cy = rz * nx - rx * nz, cz = rx * ny - ry * nx;
  invI(t, cx, cy, cz, _q);
  const kn = 1 / t.m + nx * (_q[1] * rz - _q[2] * ry) + ny * (_q[2] * rx - _q[0] * rz) + nz * (_q[0] * ry - _q[1] * rx);
  const jn = (target - vn) / kn;
  {
    // the floor's push: its torque across the axis (precession) against gyroN times this
    // top's angular momentum. None of it goes into the spin: a floor pushing on a round tip or
    // a flat face doesn't turn it (the contact point is found from the floor under the tip's
    // base, so on a sharply curving wall the push misses the axis slightly, and that twist
    // spun a racing top up for ever)
    t.vx += nx * jn / t.m; t.vy += ny * jn / t.m; t.vz += nz * jn / t.m;
    const ax = (ry * nz - rz * ny) * jn, ay = (rz * nx - rx * nz) * jn, az = (rx * ny - ry * nx) * jn;
    const al = ax * t.ax + ay * t.ay + az * t.az, k = 1 / gyroN;
    t.Lx += (ax - al * t.ax) * k; t.Ly += (ay - al * t.ay) * k; t.Lz += (az - al * t.az) * k;
  }
  // friction: stop the contact sliding, as far as mu * jn allows
  omega(t, _w);
  px = t.vx + _w[1] * rz - _w[2] * ry;
  py = t.vy + _w[2] * rx - _w[0] * rz;
  pz = t.vz + _w[0] * ry - _w[1] * rx;
  if (surf !== 1) {
    // the tip's surface moves as fast as a real top's spin would move it (TIP_SURF)
    const ws = (_w[0] * t.ax + _w[1] * t.ay + _w[2] * t.az) * (surf - 1);
    const sx = t.ax * ws, sy = t.ay * ws, sz = t.az * ws;
    px += sy * rz - sz * ry; py += sz * rx - sx * rz; pz += sx * ry - sy * rx;
  }
  const vn2 = px * nx + py * ny + pz * nz;
  let tx = px - vn2 * nx, ty = py - vn2 * ny, tz = pz - vn2 * nz;
  const vt = Math.hypot(tx, ty, tz);
  lastSlip = vt;
  if (vt > 1e-7) {
    tx /= vt; ty /= vt; tz /= vt;
    const ex = ry * tz - rz * ty, ey = rz * tx - rx * tz, ez = rx * ty - ry * tx;
    invI(t, ex, ey, ez, _q);
    const kt = 1 / t.m + tx * (_q[1] * rz - _q[2] * ry) + ty * (_q[2] * rx - _q[0] * rz) + tz * (_q[0] * ry - _q[1] * rx);
    const jt = Math.min(vt / kt, mu * jn * vt / Math.sqrt(vt * vt + u * u));
    const jx = -tx * jt, jy = -ty * jt, jz = -tz * jt;
    t.vx += jx / t.m; t.vy += jy / t.m; t.vz += jz / t.m;
    // r x J. Its part along the axis reaches the spin as `couple` of it (divided by spinSurf
    // where it is measured against a real top's spin, as a flat edge's rolling is); its part
    // across the axis, tipping the top, against `gyro` times this top's angular momentum
    const ax = ry * jz - rz * jy, ay = rz * jx - rx * jz, az = rx * jy - ry * jx;
    // (friction with the floor can only slow the spin, never feed it: a top alone has no other
    // energy than its spin, and the game's cheap edge drive would otherwise let floor or rim
    // friction spin a racing top back up for ever)
    let ka = couple / spinSurf;
    const al = ax * t.ax + ay * t.ay + az * t.az, k = 1 / gyro;
    if (al * (t.Lx * t.ax + t.Ly * t.ay + t.Lz * t.az) > 0) ka = 0;
    t.Lx += al * ka * t.ax + (ax - al * t.ax) * k;
    t.Ly += al * ka * t.ay + (ay - al * t.ay) * k;
    t.Lz += al * ka * t.az + (az - al * t.az) * k;
  }
  return jn;
}

// Turn the spin axis toward u (a unit vector) by a friction torque of the given strength
// (a contact's rise factor times its normal impulse). Stable tips do it best, and it fades
// as the spin dies.
function rise(t, ux, uy, uz, strength) {
  const Ll = Math.hypot(t.Lx, t.Ly, t.Lz);
  if (Ll < 1e-6) return;
  const sg = (t.Lx * ux + t.Ly * uy + t.Lz * uz) < 0 ? -1 : 1;
  const lx = t.Lx / Ll, ly = t.Ly / Ll, lz = t.Lz / Ll;
  const d = sg * (ux * lx + uy * ly + uz * lz);
  const ex = sg * ux - d * lx, ey = sg * uy - d * ly, ez = sg * uz - d * lz;
  const el = Math.hypot(ex, ey, ez);
  if (el < 1e-6) return;
  const k = Math.min(el * Ll * 0.5, P.RISE_K * t.stab ** 3 * strength * t.l * Math.min(1, t.s / P.RISE_FADE_S)) / el;
  t.Lx += ex * k; t.Ly += ey * k; t.Lz += ez * k;
  // (it turns the angular momentum, it doesn't add to it: a sideways push also lengthens the
  // vector, which with the flats' strong righting fed a top enough spin to hover at
  // RISE_FADE_S for ever)
  const L2 = Math.hypot(t.Lx, t.Ly, t.Lz);
  t.Lx *= Ll / L2; t.Ly *= Ll / L2; t.Lz *= Ll / L2;
}

function moveTop(world, t, dt) {
  const { st } = world;
  const S = t.stats;
  const spinning = live(t);
  t.flash = Math.max(0, t.flash - dt * 4);
  if (t.stagger > 0) {
    t.stagger = Math.max(0, t.stagger - dt);
    if (spinning) {
      // wobbling off balance costs spin
      addSpin(t, -Math.min(t.s, P.STAGGER_DRAIN * dt * P.SPIN_LOSS));
      // and with its tip skipping, friction drags against the wobble instead of the spin,
      // which pulls the top lower (the rising effect in reverse): too little spin left and
      // it sags onto its rim
      const h = Math.hypot(t.ax, t.az);
      const sag = P.SAG * h * Math.max(0, P.SAG_S - t.s) / P.SAG_S;
      if (h > 0.02 && sag > 0) tiltBy(t, sag * dt / P.TIME_SCALE, Math.atan2(-t.ax / h, t.az / h));
    }
  }
  t.wallCd = Math.max(0, t.wallCd - dt);

  // 4D tip mode change
  if (spinning && S.tip.shiftAt && !t.shifted && gauge(t) < S.tip.shiftAt) {
    t.shifted = true;
    t.geo = S.tip.after.contact;
    const A = S.tip.after;
    if (A.burst) {
      // a flat face slamming down onto the floor at speed: its edge bites and throws the
      // top off along the way it's moving (or any way, from a standstill), leaning it so
      // the spinning edge keeps driving it that way
      const v = Math.hypot(t.vx, t.vz);
      let dx, dz;
      if (v > 0.3) { dx = t.vx / v; dz = t.vz / v; } else { const r = Math.random() * Math.PI * 2; dx = Math.cos(r); dz = Math.sin(r); }
      const sig = S.spin, ex = sig > 0 ? -dz : dz, ez = sig > 0 ? dx : -dx;
      tiltBy(t, A.kick || 0, Math.atan2(-ex, ez));
      t.vx += dx * A.burst; t.vz += dz * A.burst;
    } else if (A.kick) {
      // a part that drops lands a little off-centre and jolts the top into a lean
      tiltBy(t, A.kick, Math.random() * Math.PI * 2);
    }
    Object.assign(t, { mu: S.tip.after.mu, drag: S.tip.after.drag, stab: S.tip.after.stab, kb: S.tip.after.kb, tipDef: S.tip.after.def });
    t.muC = S.tip.after.contact?.slide ?? P.MU_SLIDE_BASE + P.MU_SLIDE_K * t.mu;
    world.events.push({ type: 'shift', top: t });
  }

  // a wheel's spring-out pieces: held in while it spins fast, out once the spin drops
  if (spinning && S.pop && !t.popped && gauge(t) < S.pop.at) {
    t.popped = true;
    Object.assign(S, S.pop.stats);
    world.events.push({ type: 'pop', top: t });
  }

  // gravity
  t.vy -= P.G * dt;

  // --- the tip on the floor ---
  const g = t.geo;
  const bx = t.x - t.ax * t.l, by = t.y - t.ay * t.l, bz = t.z - t.az * t.l; // base of the axis
  let f = floorAt(st, bx, bz);
  let cx, cy, cz; // contact point
  let patch = g.a; // radius of the spinning contact patch
  let edgeQ = 0; // a flat face: how far onto its edge it rides
  let ballWin = 1; // a ball: 0 while it leans too far to drive
  if (g.kind === 'ball') {
    // ball centre sits r up the axis; it touches the floor straight down its normal
    const ox = bx + t.ax * g.r, oy = by + t.ay * g.r, oz = bz + t.az * g.r;
    f = floorAt(st, ox, oz);
    cx = ox - f.nx * g.r; cy = oy - f.ny * g.r; cz = oz - f.nz * g.r;
    // (leaning against the floor under it, the ball touches off the axis: how far, as a share
    // of a lean of BALL_LEAN_FULL, for its rolling drive below. Leaning past BALL_LEAN_MAX times
    // that, the drive is gone again until it rights itself: driven while it leaned hard, the ball's
    // slipping side tipped it further and it raced round the wall and fell in 3 s)
    const lq = Math.hypot(cx - bx, cz - bz) / g.r / Math.max(1e-3, P.BALL_LEAN_FULL);
    ballWin = Math.max(0, Math.min(1, P.BALL_LEAN_MAX - lq));
    edgeQ = Math.min(1, lq) * ballWin;
  } else {
    // a flat face touches at its edge on the side leaning into the floor
    const d = f.nx * t.ax + f.ny * t.ay + f.nz * t.az;
    let px = f.nx - d * t.ax, py = f.ny - d * t.ay, pz = f.nz - d * t.az;
    const pl = Math.hypot(px, py, pz);
    // the face's rim is rounded, so the contact rolls out from the centre to the edge as the
    // top leans (fully on the edge at a lean of g.th): leaning harder drives it faster
    const q = Math.min(1, pl / g.th);
    const k = g.r * q / Math.max(pl, 1e-4);
    patch = g.a * (1 - q) + g.edge * q; // flat on its face: a wide patch; on its edge: a sliver
    cx = bx - px * k; cy = by - py * k; cz = bz - pz * k;
    edgeQ = q;
  }
  let fc = floorAt(st, cx, cz);
  let depth = (fc.h - cy) * fc.ny;
  let jTip = 0;
  t.grounded = depth > -0.01;
  if (depth > -0.002) {
    const wn = spinRate(t) * Math.abs(t.ax * fc.nx + t.ay * fc.ny + t.az * fc.nz);
    // knocked off balance, the tip skips and chatters instead of gripping
    // (the stadium's floor: a gritty one grips every tip harder, a glass one less: st.grip)
    const grip = (t.stagger > 0 ? P.STAGGER_GRIP : 1) * (world.st.grip ?? 1), holdUp = t.stagger > 0 ? P.STAGGER_RISE : 1;
    const round = g.kind === 'ball' && !g.free;
    const surf = round || (g.kind === 'flat' && P.FLAT_ROLL) ? P.TIP_SURF : 1, patchSurf = round ? P.TIP_PATCH_SURF : g.kind === 'flat' ? P.TIP_SURF : 1;
    // (the share of the tip's friction torque that reaches the spin is a wear like the others:
    // SPIN_DRAIN scales it too)
    jTip = contact(t, cx - t.x, cy - t.y, cz - t.z, fc.nx, fc.ny, fc.nz, depth, t.muC * grip * (g.skate ?? 1), dt, g.couple * P.SPIN_DRAIN, Math.abs(wn) * patch * patchSurf, surf, g.kind === 'flat' ? 1 + (P.TIP_GYRO - 1) * Math.min(1, (g.r / P.FLAT_REF_R) ** 2) * (t.muC / P.FLAT_REF_MU) ** P.TIP_GYRO_MU : 1, g.kind === 'flat' ? surf : 1, g.kind === 'flat' ? P.TIP_GYRO_N : 1);
    // the contact's own friction on the spin (a bearing for the gyro ball)
    if (jTip > 0) {
      // Rising: a spinning tip slipping on the floor gets a friction torque that stands the
      // top up. Round, fine tips do it best; it fades as the spin dies, which is when a top
      // starts to lean and wobble. A round tip rights itself toward plumb, so on a slope it
      // still leans against the floor a little and rolls slowly round the bowl, spiralling in.
      // A flat face does too (FLAT_RISE_PLUMB): upright on the slope, its edge then drives it
      // round the bowl for its whole life (an orbit), while a banked launch keeps its lean a
      // while and runs petals. Other contacts square up to the floor under them.
      if (g.kind === 'ball') rise(t, 0, 1, 0, (g.rise ?? 1) * holdUp * jTip * P.BALL_RISE);
      else if (g.kind === 'flat') {
        // toward a blend of plumb and the floor's normal (FLAT_RISE_PLUMB)
        const p = P.FLAT_RISE_PLUMB, ux = fc.nx * (1 - p), uy = fc.ny * (1 - p) + p, uz = fc.nz * (1 - p), ul = Math.hypot(ux, uy, uz);
        rise(t, ux / ul, uy / ul, uz / ul, (g.rise ?? 1) * holdUp * jTip * P.FLAT_RISE);
      } else rise(t, fc.nx, fc.ny, fc.nz, (g.rise ?? 1) * holdUp * jTip);
      // The spinning patch scrubs the floor: a torque of mu N (2/3) a on the spin (a disc of
      // radius a). A wide rubber face burns spin, a fine point hardly any. While the patch is
      // also sliding across the floor, friction lines up with that slide instead, so a top
      // racing round the bowl scrubs less (the other half of the Contensou effect). (A flat
      // face's scrub stays measured at this top's own patch speed, as its stamina was tuned.)
      const w = spinRate(t);
      const u = Math.abs(wn) * patch * (round ? patchSurf : 1);
      const scrub = t.muC * 0.667 * patch * P.PATCH_SCRUB * (u > 1e-6 ? u / Math.hypot(u, lastSlip) : 1);
      const dL = Math.min(Math.abs(w) * t.I3, jTip * (g.spinDrag + scrub) * (g.kind === 'flat' ? P.FLAT_SCRUB : P.ROUND_SCRUB) * P.SPIN_LOSS * (1 + P.SCRUB_TILT * t.tilt));
      addSpin(t, -Math.sign(w) * dL / (t.I3 * P.W0));
      // A flat face riding its edge is a wheel on the floor. Its edge touches off the axis
      // (to the side the top leans, or uphill on a slope, which an upright top leans against)
      // and spins past the floor there, so it rolls the top square to that offset, in the
      // spin's sense: on a slope, round the bowl, faster and faster until it rides up the
      // outer wall, as a rubber flat does. It rolls toward the edge's own surface speed (at a
      // real top's spin, TIP_SURF), pushing or holding back as hard as its grip allows, and
      // the push is paid for in spin (as much of the edge's friction as reaches it: couple).
      // (a leaning ball does the same, more gently: it touches off the axis too, and rolls the
      // top along square to that offset, BALL_DRIVE as hard and BALL_TOP as fast as a Flat)
      // (not while its rim scrapes: driven against the Pro Stadium's rail, a ball ground its spin away there)
      const ballDrive = g.kind === 'ball' && !g.free && P.BALL_DRIVE > 0 && !t.onRim;
      if ((g.kind === 'flat' && g.drive) || ballDrive) {
        const sig = S.spin;
        const ox = cx - bx, oz = cz - bz;
        let ol = Math.hypot(ox, oz);
        // (barely on its edge, the edge's direction is all but undefined: it drives in gently,
        // so the path curves smoothly instead of kinking when the lean swings through upright)
        let onEdge = ballDrive ? edgeQ ** 2 : P.FLAT_EDGE_IN > 0 ? Math.min(1, edgeQ / P.FLAT_EDGE_IN) ** 2 : 1;
        let dx = ol > 1e-4 ? sig * oz / ol : 0, dz = ol > 1e-4 ? -sig * ox / ol : 0;
        {
          // Launcher memory: for a while after a banked launch the drive keeps the path the
          // throw set up. Flower: it drives at the centre, through and back again (petals).
          // Circle: it keeps driving round the bowl
          // the way it is going round, on the circle it was launched on. Fades over MEMORY_TIME and
          // as the spin goes.
          const mem = t.memory;
          let memF = 0, wMem = 0;
          if (mem && P.LAUNCH_MEMORY > 0 && (mem.flower > 0 || mem.circle > 0)) {
            if (mem.t0 == null) mem.t0 = world.t;
            const fade = Math.exp(-(world.t - mem.t0) / P.MEMORY_TIME) * Math.min(1, t.s / P.RISE_FADE_S) * P.LAUNCH_MEMORY;
            const sp = Math.hypot(t.vx, t.vz), rr = Math.hypot(t.x, t.z);
            // (a ball keeps no circle, BALL_CIRCLE: held round the bowl at speed, it ran up the wall
            // of the Pro, Well and Cyclone stadiums and fell over within 3-5 s)
            const wF = Math.min(1, mem.flower * P.FLOWER_STEER * fade), wC = Math.min(1, mem.circle * P.CIRCLE_STEER * fade * (ballDrive ? P.BALL_CIRCLE : 1));
            memF = Math.min(1, mem.flower * fade);
            if (wF > 0 && rr > 1e-3) {
              // flower (a "rush"): it drives in and out along the line through the middle, climbs
              // each side until the slope turns it back, and comes through the middle again; the edge's own drive turns each pass a
              // little, so the passes fan out into petals. (Right at the middle, where "at the
              // centre" has no direction, it keeps the way it is going.)
              const near = Math.min(1, rr / (0.1 * world.st.R));
              const gx = sp > 0.05 ? t.vx / sp : 0, gz = sp > 0.05 ? t.vz / sp : 0;
              // (along the line through the middle, the way it is moving on it: out until the
              // slope turns it back, then in through the middle and across)
              const out = t.vx * t.x + t.vz * t.z >= 0 ? 1 : -1;
              const cx = out * t.x / rr * near + gx * (1 - near), cz = out * t.z / rr * near + gz * (1 - near);
              dx = dx * (1 - wF) + cx * wF; dz = dz * (1 - wF) + cz * wF;
              // ...and its motion round the bowl settles (FLOWER_DAMP per physics second) to the line
              // turning slowly round, FLOWER_SWIRL rad per physics second the way its spin orbits:
              // it runs in and out through the middle instead of being slung into an orbit, and
              // each pass leaves at a new angle, so the petals turn round the bowl (at 0 they ran
              // the same line over and over: a flower in one place)
              const ux = t.x / rr, uz = t.z / rr, vt = t.vz * ux - t.vx * uz;
              const vtT = -sig * P.FLOWER_SWIRL * rr;
              const kd = Math.min(1, wF * P.FLOWER_DAMP * dt);
              t.vx -= uz * (vtT - vt) * kd; t.vz += ux * (vtT - vt) * kd;
            }
            if (wC > 0 && rr > 1e-3) {
              // round the bowl, the way it is going round, held to the widest circle it has run
              // (a perpendicular launch circles the perimeter), up to CIRCLE_MAX_R: it steers back
              // out if it drifts in, and in only gently beyond that (CIRCLE_IN: a strong drive aimed
              // down the slope sends it across the bowl and over the far wall).
              // (Holding the launch radius steered a fast flat that had swung wide straight back
              // through the middle and over the far wall)
              mem.r0 = Math.min(Math.max(mem.r0, rr), P.CIRCLE_MAX_R * world.st.R);
              let tx = -t.z / rr, tz = t.x / rr;
              if (t.vx * tx + t.vz * tz < 0) { tx = -tx; tz = -tz; }
              const back = Math.max(-1, Math.min(P.CIRCLE_IN, (rr - mem.r0) / (P.CIRCLE_HOLD * world.st.R)));
              tx -= t.x / rr * back; tz -= t.z / rr * back;
              dx = dx * (1 - wC) + tx * wC; dz = dz * (1 - wC) + tz * wC;
            }
            const dl = Math.hypot(dx, dz) || 1; dx /= dl; dz /= dl;
            // (while it remembers, it keeps riding its edge: upright in the flat middle a flat
            // has no edge to drive with, and would stop there)
            const w = Math.max(wF, wC);
            // (settling waits while it remembers: any bank past SETTLE_BANK counts in full, fading as the memory does)
            wMem = Math.min(1, Math.max(w, (mem.flower + mem.circle) / Math.max(1e-3, P.SETTLE_BANK) * fade * fade));
            onEdge = Math.max(onEdge, w * ballWin); ol = Math.max(ol, g.r * w);
          }
          // Settling (SETTLE_STEER, SETTLE_DAMP): as the launch is forgotten, a real flat rounds its
          // path off. Its edge rolls it round the bowl and the tip's sideways scrub kills its motion
          // in and out, so ellipses and petals become circles; the circle shrinks as the spin (and
          // so the rolling speed) falls, and it spirals in to the centre. Left to the lean alone,
          // the lean swung with the motion in and out, the rolling line swung with it, and a flat
          // ran a rosette from 0.1 to 0.9 R every second for 30 s (lesson 81). Not for SETTLE_HIT_T
          // after a hit or while staggered, so a knock still flies out as far as it did.
          const rrS = Math.hypot(t.x, t.z);
          if ((P.SETTLE_STEER > 0 || P.SETTLE_DAMP > 0) && rrS > 1e-3 && t.stagger <= 0 && world.t - t.hitT > P.SETTLE_HIT_T && Math.hypot(dx, dz) > 0.5) {
            const near = Math.min(1, rrS / (0.1 * world.st.R)), free = 1 - wMem;
            const ux = t.x / rrS, uz = t.z / rrS;
            let tx = -uz, tz = ux;
            if (t.vx * tx + t.vz * tz < 0) { tx = -tx; tz = -tz; }
            const wS = Math.min(1, P.SETTLE_STEER * free * near);
            dx = dx * (1 - wS) + tx * wS; dz = dz * (1 - wS) + tz * wS;
            const dl = Math.hypot(dx, dz) || 1; dx /= dl; dz /= dl;
            const vr = t.vx * ux + t.vz * uz, k = Math.min(1, P.SETTLE_DAMP * free * near * Math.min(1, onEdge + 0.25) * dt);
            t.vx -= ux * vr * k; t.vz -= uz * vr * k;
          }
          if (Math.hypot(dx, dz) < 0.5) { /* no edge and no memory: nothing drives it */ } else {
          const vd = t.vx * dx + t.vz * dz;
          const top = (ballDrive ? P.BALL_TOP : 1) * P.FLAT_TOP * (g.driveTo ?? P.FLAT_DRIVE_TO) / P.FLAT_DRIVE_TO * Math.sqrt(g.r / P.FLAT_REF_R) * (P.FLAT_TOP_MU + P.FLAT_TOP_MU_K * t.mu) * (P.FLAT_TOP_S > 0 ? Math.min(1, t.s / P.FLAT_TOP_S) ** P.FLAT_TOP_POW : 1);
          // (a rush runs a little slower than an all-out race round the wall, FLOWER_TOP: faster, it
          // reaches the wall before the slope turns it back, and loops round the edge instead of
          // running petals)
          const vRoll = Math.min(top * (1 - memF * (1 - P.FLOWER_TOP)), Math.abs(spinRate(t)) * ol * P.TIP_SURF);
          const want = Math.max(-1, Math.min(1, (vRoll - vd) / P.FLAT_WANT_V));
          const traction = (ballDrive ? P.BALL_DRIVE : g.drive) * P.FLAT_GRIP * t.muC * grip * (jTip / t.m) * onEdge;
          let dv = traction * want;
          // (a rush builds its speed toward the middle and coasts out: on the way out a flower
          // memory drives only FLOWER_OUT as hard, or it slams the wall each petal and tips over)
          if (memF > 0 && t.vx * t.x + t.vz * t.z > 0 && dv > 0) dv *= 1 - memF * (1 - P.FLOWER_OUT);
          t.vx += dx * dv; t.vz += dz * dv;
          // (measured against a real top's spin, as the rolling is: TIP_SURF)
          // (work, not wear: not scaled by SPIN_DRAIN, or the drive and the tip's friction trade spin
          // and speed at a profit and a top can spin for ever)
          if (dv > 0) addSpin(t, -Math.min(t.s, P.DRIVE_COST * dv * t.m * ol * g.couple / P.TIME_SCALE / (t.I3 * P.W0 * P.TIP_SURF)));
          // ...and like a tyre it grips sideways: sliding across its rolling line is held back,
          // so it carves round as the slope turns that line, instead of skidding off straight
          // (across the rolling line it drives along: the edge's, or the remembered one)
          const lx = -sig * dz, lz = sig * dx;
          const vl = t.vx * lx + t.vz * lz;
          const dl = Math.sign(vl) * Math.min(Math.abs(vl), traction * P.FLAT_SIDE);
          t.vx -= lx * dl; t.vz -= lz * dl;
          }
        }
      }
    }
  }

  // --- a wide skirt above the tip (Wide Defense): once the top leans far enough, the
  // skirt's low edge touches down and props it back up. Knocked over by a hit, the wide
  // underside bites the floor instead and dashes the top off until it stands up again ---
  t.onSkirt = false;
  if (g.skirt) {
    const f2 = floorAt(st, t.x, t.z);
    const d = f2.nx * t.ax + f2.ny * t.ay + f2.nz * t.az;
    const px = f2.nx - d * t.ax, py = f2.ny - d * t.ay, pz = f2.nz - d * t.az;
    const pl = Math.hypot(px, py, pz);
    if (pl > 0.02) {
      const up = g.skirtH - t.l; // from the centre of mass down to the skirt
      const rx = t.ax * up - px / pl * g.skirt, ry = t.ay * up - py / pl * g.skirt, rz = t.az * up - pz / pl * g.skirt;
      const fq = floorAt(st, t.x + rx, t.z + rz);
      const dq = (fq.h - (t.y + ry)) * fq.ny;
      if (dq > -0.002) {
        // spinning fast at that radius, a biting skirt throws the top off at speed: after a
        // knock that staggers it, or when a bump from the other top tips it onto the skirt
        const hard = t.dash > 0 || (world.t - t.hitT < P.SKIRT_BITE_T && t.s > 0.3);
        // The tyre (TYRE_FROM, TYRE_FULL, TYRE_MU; owner, lesson 83): how hard the saucer bites
        // goes with how much of the top's weight comes down on it, at any spin and after any
        // knock. Brushing the floor (an upright top on the bowl's slope) it barely grips; pressed
        // down (a top that leans: knocked, dying, or tall and so easily tipped) its edge rolls
        // on the floor like a tyre and throws the top off in a straight dash, until it stands
        // up off the saucer at the new spot. A free saucer (EWD) turns with the floor instead.
        const grippy = (g.skirtMu ?? 0) >= P.TYRE_MU;
        const press = grippy ? Math.max(0, Math.min(1, ((t.skirtPress ?? 0) - P.TYRE_FROM) / Math.max(1e-3, P.TYRE_FULL - P.TYRE_FROM))) : 0;
        const bt = hard ? 1 : Math.min(P.TYRE_MAX, press), bite = bt > 0.05;
        // (resting on it without a bite, as an upright top does on a steep wall, the saucer only
        // brushes the floor: SKIRT_SURF of its rim's speed rolls it along. At full speed a banked
        // Wide Defense rolled round the wall on its saucer at 10 m/s for 40 s; a real one dashes
        // once and comes back in)
        // (only a hard hit grips with the whole saucer at full speed: grading the grip by the
        // weight fed itself, the grip tipping it further onto the saucer, and threw a dying top
        // onto its rim at 2.5 units/s. A leaning bite is the straight shove below, capped at TYRE_V)
        const j = contact(t, rx, ry, rz, fq.nx, fq.ny, fq.nz, dq, hard ? g.skirtMu ?? 0.2 : 0.2, dt, (g.skirtCouple ?? 0.4) * P.SPIN_DRAIN, 0, hard ? 1 : P.SKIRT_SURF);
        // the share of its weight the saucer carried this step (smoothed over a few steps)
        t.skirtPress = (t.skirtPress ?? 0) + (Math.max(0, j) / (t.m * P.G * dt) - (t.skirtPress ?? 0)) * Math.min(1, dt / 0.03);
        if (j > 0) {
          t.onSkirt = true;
          const w = spinRate(t);
          addSpin(t, -Math.sign(w) * Math.min(Math.abs(w) * t.I3, j * (g.skirtDrag ?? 0.022) * P.SPIN_LOSS) / (t.I3 * P.W0));
          // which way it leans against the floor under it (not against plumb: on the bowl's
          // slope an upright top leans into the rising floor)
          const qx = -px / pl, qz = -pz / pl, qh = Math.hypot(qx, qz);
          if (qh > 0.02) {
            const ex = qx / qh, ez = qz / qh, sig = S.spin;
            // the spinning edge drives it sideways, the way a leaning flat tip's edge does. A bite
            // rolls it along one line: the way the edge first touched down (lesson 83; left to
            // follow the lean, a dash curled round the wall)
            if (bite && t.biteX == null) { t.biteX = sig > 0 ? ez : -ez; t.biteZ = sig > 0 ? -ex : ex; }
            const dv = bite ? (g.skirtDrive ?? 0) * Math.min(j / t.m, P.G * dt) * (hard ? 1 : P.TYRE_DRIVE * bt) : 0;
            if (bite && (hard || t.vx * t.biteX + t.vz * t.biteZ < P.TYRE_V)) {
              t.vx += t.biteX * dv; t.vz += t.biteZ * dv;
              // a leaning bite pushes where the saucer meets the floor, not at the middle: the
              // push at the base turns the top back up against the drag of its point, where a
              // push at its middle had toppled a dying top onto its rim (lesson 83)
              if (!hard) {
                const jx = t.biteX * dv * t.m, jz = t.biteZ * dv * t.m;
                const ax = ry * jz, ay = rz * jx - rx * jz, az = -ry * jx;
                const al = ax * t.ax + ay * t.ay + az * t.az;
                t.Lx += ax - al * t.ax; t.Ly += ay - al * t.ay; t.Lz += az - al * t.az;
              }
            }
            // and the saucer props it back up square to the floor it is on, so a dash ends as it
            // stands up off the saucer
            const lean = Math.acos(Math.max(-1, Math.min(1, d)));
            if (g.skirtRise) tiltBy(t, -Math.min(lean, g.skirtRise * (1 + (P.TYRE_RISE - 1) * bt) * Math.min(1, (t.s / 0.4) ** 2) * dt), Math.atan2(-ex, ez));
          }
        }
      }
    }
    if (!t.onSkirt) { t.biteX = null; t.biteZ = null; t.skirtPress = (t.skirtPress ?? 0) * Math.max(0, 1 - dt / 0.03); }
    // the dash lasts until the top stands up off its skirt again (or DASH_T at most)
    if (t.dash > 0) {
      t.dash = Math.max(0, t.dash - dt);
      if (t.onSkirt) { t.dashOn = true; t.dashOff = 0; }
      else if ((t.dashOff += dt) > (t.dashOn ? 0.4 : 0.8)) t.dash = 0;
    }
  }

  // --- a skid ring or disc low on the track (Series 3.2): leaning far enough, its edge
  // touches down before the wheel's rim does. A fixed disc scrapes the floor (spin) and its
  // spinning edge bites and lurches the top along; a free-spinning ring turns with the floor,
  // so it props the top back up for almost no spin ---
  t.onSkid = false;
  const sk = S.skid;
  if (sk) {
    const f2 = floorAt(st, t.x, t.z);
    const d = f2.nx * t.ax + f2.ny * t.ay + f2.nz * t.az;
    const px = f2.nx - d * t.ax, py = f2.ny - d * t.ay, pz = f2.nz - d * t.az;
    const pl = Math.hypot(px, py, pz);
    if (pl > 0.02) {
      const up = TIP_H + sk.at * trackH(S.height) - t.l; // from the centre of mass down to it
      const rx = t.ax * up - px / pl * sk.r, ry = t.ay * up - py / pl * sk.r, rz = t.az * up - pz / pl * sk.r;
      const fq = floorAt(st, t.x + rx, t.z + rz);
      const dq = (fq.h - (t.y + ry)) * fq.ny;
      if (dq > -0.002) {
        // (a skid can carry its own grip and drive: TW105's rubber pads grip harder and lurch further)
        const j = contact(t, rx, ry, rz, fq.nx, fq.ny, fq.nz, dq, sk.free ? P.SKID_FREE_MU : sk.mu ?? P.SKID_MU, dt, (sk.free ? 0.01 : 0.4) * P.SPIN_DRAIN);
        if (j > 0) {
          t.onSkid = true;
          const w = spinRate(t);
          addSpin(t, -Math.sign(w) * Math.min(Math.abs(w) * t.I3, j * (sk.free ? P.SKID_FREE_DRAG : P.SKID_DRAG) * P.SPIN_LOSS) / (t.I3 * P.W0));
          const h = Math.hypot(t.ax, t.az);
          if (h > 0.02) {
            const ex = t.ax / h, ez = t.az / h, sig = S.spin;
            if (!sk.free) {
              const dv = (sk.drive ?? 1) * P.SKID_DRIVE * Math.min(j / t.m, P.G * dt);
              t.vx += (sig > 0 ? ez : -ez) * dv; t.vz += (sig > 0 ? -ex : ex) * dv;
            }
            tiltBy(t, -Math.min(Math.asin(Math.min(1, h)), P.SKID_RISE * Math.min(1, (t.s / 0.4) ** 2) * dt), Math.atan2(-ex, ez));
          }
        }
      }
    }
  }

  // --- the wheel's rim, once it leans far enough to touch ---
  t.onRim = false;
  {
    const R = S.radius;
    const f2 = floorAt(st, t.x, t.z);
    const d = f2.nx * t.ax + f2.ny * t.ay + f2.nz * t.az;
    let px = f2.nx - d * t.ax, py = f2.ny - d * t.ay, pz = f2.nz - d * t.az;
    const pl = Math.hypot(px, py, pz);
    if (pl > 0.05) {
      const rx = -px / pl * R, ry = -py / pl * R, rz = -pz / pl * R;
      const qx = t.x + rx, qy = t.y + ry, qz = t.z + rz;
      const fq = floorAt(st, qx, qz);
      const dq = (fq.h - qy) * fq.ny;
      if (dq > -0.002) {
        t.onRim = true;
        const j = contact(t, rx, ry, rz, fq.nx, fq.ny, fq.nz, dq, P.RIM_MU, dt, 0.5 * P.SPIN_DRAIN);
        // scraping metal on the floor eats spin fast
        if (j > 0) { const w = spinRate(t); addSpin(t, -Math.sign(w) * Math.min(Math.abs(w) * t.I3, j * P.RIM_SCRAPE * P.SPIN_LOSS) / (t.I3 * P.W0)); }
      }
    }
  }

  // --- the face bolt: only touches if the top is lying right over ---
  {
    const cr = 0.17, up = 0.2;
    const ox = t.x + t.ax * up, oy = t.y + t.ay * up, oz = t.z + t.az * up;
    const fo = floorAt(st, ox, oz);
    const dq = (fo.h - (oy - cr)) * fo.ny;
    if (dq > -0.002) contact(t, ox - fo.nx * cr - t.x, oy - fo.ny * cr - t.y, oz - fo.nz * cr - t.z, fo.nx, fo.ny, fo.nz, dq, P.RIM_MU, dt, 0.5 * P.SPIN_DRAIN);
  }

  // --- air drag on the spin ---
  // A torque, so it slows a top by torque / I3: the same air costs a heavy, rim-weighted
  // top less spin than a light one. Track wings add weight out from the shaft (inertia),
  // not any real smoothing of the air.
  {
    const w = spinRate(t);
    const air = S.air * P.AIR_K;
    const dw = (air * w + P.AIR_BASE) * dt * P.SPIN_LOSS * (P.AIR_I3 / t.I3);
    addSpin(t, -Math.min(Math.abs(w), dw) * Math.sign(w) / P.W0);
  }
  if (!spinning) {
    // stopped tops settle: lots of damping so they come to rest
    const k = Math.exp(-1.6 * dt);
    t.vx *= k; t.vz *= k; t.Lx *= k; t.Ly *= k; t.Lz *= k;
  }

  // --- integrate ---
  t.x += t.vx * dt; t.y += t.vy * dt; t.z += t.vz * dt;
  // the axis of a symmetric top turns about its angular momentum at |L| / I1: exact for a
  // free body, so it stays stable however fast it nutates
  const wa = (t.Lx * t.ax + t.Ly * t.ay + t.Lz * t.az) / t.I3; // spin rate about the axis
  const Ll = Math.hypot(t.Lx, t.Ly, t.Lz);
  if (Ll > 1e-9) {
    const ang = Ll / t.I1 * dt, c = Math.cos(ang), sn = Math.sin(ang);
    const kx = t.Lx / Ll, ky = t.Ly / Ll, kz = t.Lz / Ll;
    const kd = kx * t.ax + ky * t.ay + kz * t.az;
    const crx = ky * t.az - kz * t.ay, cry = kz * t.ax - kx * t.az, crz = kx * t.ay - ky * t.ax;
    t.ax = t.ax * c + crx * sn + kx * kd * (1 - c);
    t.ay = t.ay * c + cry * sn + ky * kd * (1 - c);
    t.az = t.az * c + crz * sn + kz * kd * (1 - c);
    const al = Math.hypot(t.ax, t.ay, t.az);
    t.ax /= al; t.ay /= al; t.az /= al;
    // nutation dies away (NUT_DAMP) while it stands on its tip with spin to spare: the axis
    // closes on the angular momentum, and the coning's share of it is lost (shrinking it so
    // the spin about the axis stays as it was: damping a wobble never adds spin)
    const nd = g.kind === 'flat' ? 1 : P.NUT_DAMP_ROUND;
    if (spinning && t.grounded && P.NUT_DAMP > 0 && nd > 0) {
      const sg = kd < 0 ? -1 : 1, kk = Math.min(1, P.NUT_DAMP * nd * dt * Math.min(1, t.s / P.RISE_FADE_S));
      const w0 = t.Lx * t.ax + t.Ly * t.ay + t.Lz * t.az;
      t.ax += (sg * kx - t.ax) * kk; t.ay += (sg * ky - t.ay) * kk; t.az += (sg * kz - t.az) * kk;
      const a2 = Math.hypot(t.ax, t.ay, t.az);
      t.ax /= a2; t.ay /= a2; t.az /= a2;
      const w1 = t.Lx * t.ax + t.Ly * t.ay + t.Lz * t.az;
      if (Math.abs(w1) > 1e-9) { const f = Math.min(1, Math.abs(w0 / w1)); t.Lx *= f; t.Ly *= f; t.Lz *= f; }
    }
  }
  t.spinAngle += Math.max(-32, Math.min(32, wa)) * dt;
  // where the wheel's outline has turned to (world angle of its theta = 0), at its true spin
  t.rimPhase = (t.rimPhase ?? 0) + S.spin * spinRate(t) * dt;
  t.s = Math.max(0, spinRate(t) / P.W0);
  t.tilt = Math.acos(Math.max(-1, Math.min(1, t.ay)));

  // --- the last of its spin: a wobble on the spot (WOBBLE_S, WOBBLE_MAX, WOBBLE_TURN) ---
  // A real top's balance is never perfect: as the spin runs out it starts to precess, its axis
  // coning round plumb wider and wider, and its tip runs in a small circle under it. Standing
  // exactly upright in the middle the engine had nothing to tip it, so every top sat dead still
  // to the end. Below WOBBLE_S of spin the axis is led toward a cone round plumb up to
  // WOBBLE_MAX wide (rad) at the end, turning WOBBLE_TURN rad/s the way it spins; small enough
  // that its rim never touches before it stops, so it doesn't end a top any sooner (lesson 81).
  if (spinning && t.grounded && P.WOBBLE_S > 0 && t.s < P.WOBBLE_S && !t.onRim && !(t.stagger > 0)) {
    const want = Math.sin(P.WOBBLE_MAX * (1 - t.s / P.WOBBLE_S));
    if (t.wobPh == null) t.wobPh = Math.atan2(t.az, t.ax);
    t.wobPh += S.spin * P.WOBBLE_TURN * dt;
    const ex = want * Math.cos(t.wobPh) - t.ax, ez = want * Math.sin(t.wobPh) - t.az, el = Math.hypot(ex, ez);
    if (el > 1e-5) tiltBy(t, Math.min(el, P.WOBBLE_TURN * want * 1.5 * dt + 1e-4), Math.atan2(-ex / el, ez / el));
  }

  // --- the end of the spin: it falls onto its rim and stops ---
  if (spinning) {
    // lying on the skirt of a wide tip counts too, more slowly, unless the skirt is one it
    // can rest on and keep spinning (skirtLow): that only ends when the spin is all but gone
    // ...but even a skirt it can rest on gives out in the end: lying on it below skirtOut
    // (rather than RIM_OUT_S) finishes it, so a wide tip outlasts a fall but not forever
    // (a skid ring or disc on the track counts as a skirt does)
    t.rimT = t.onRim ? t.rimT + dt : t.onSkirt || t.onSkid ? t.rimT + dt * 0.5 : Math.max(0, t.rimT - dt * 2);
    // (a free skid ring on the track is one it can rest on too, as a free saucer is)
    const onFree = t.onSkid && S.skid.free && !t.onRim;
    const outS = t.onSkirt && !t.onRim && g.skirtLow ? (g.skirtOut ?? P.RIM_OUT_S) : onFree ? P.SKID_FREE_OUT : P.RIM_OUT_S;
    // a fast top scraping its rim recovers; a slow one lying on its rim is finished
    if (t.s < (onFree ? P.SKID_FREE_LOW : g.skirtLow ?? 0.035) || (t.rimT > P.RIM_OUT_T && t.s < outS) || (t.stagger > 0 && t.onRim && t.rimT > P.RIM_T_STG && t.s < P.RIM_S_STG) || t.tilt > P.FALL_TILT) {
      t.state = 'asleep'; t.endT = world.t; t.endS = t.s;
      world.events.push({ type: 'sleep', top: t });
    }
  }

  // off the floor: nothing touches it, not the tip, a skirt or the rim (a lifted top has no
  // grip, and so no defense, until it lands)
  t.airborne = !t.grounded && !t.onSkirt && !t.onSkid && !t.onRim;

  // walls, pockets and edges
  const r = Math.hypot(t.x, t.z);
  const rad = S.radius;
  if (st.open) {
    if (r > st.R && spinning) ringOut(world, t, 'edge');
    else if (r > st.R) ringOut(world, t, 'edge');
  } else if (r + rad > st.R) {
    const ang = Math.atan2(t.z, t.x);
    const nx = t.x / r, nz = t.z / r;
    const vr = t.vx * nx + t.vz * nz;
    // a pocket's floor ramps up and out: a top has to be heading out fast enough to leave
    // through it, and one riding round the wall past it is held in like the wall
    const pocket = inPocket(st, ang);
    if (pocket && (vr > P.POCKET_V || !spinning) && r > st.R - rad * 0.5) {
      if (r > st.R + 0.05) ringOut(world, t, 'pocket');
    } else if (vr > st.hop && spinning) {
      ringOut(world, t, 'over');
    } else {
      t.x = nx * (st.R - rad); t.z = nz * (st.R - rad);
      if (vr > 0) {
        // the wall pushes back at wheel height, a little above the centre of mass: a top
        // that meets it head-on bounces off, one riding round pressed against it stays there
        // (a springy wall, st.wallBounce, throws a top back harder: Rebound Rail)
        const j = (vr > P.WALL_RIDE ? st.wallBounce ?? P.WALL_BOUNCE : 1) * vr * t.m;
        impulse(t, nx * rad, 0.04, nz * rad, -nx * j, 0, -nz * j);
        if (spinning && vr > P.WALL_RIDE) addSpin(t, -P.WALL_BUMP_SPIN * vr / P.RIM_SURF);
        // the spinning rim grinds along the wall: like a gear on a rack, it drives the top
        // round the wall (the rim's surface moving at a real top's speed, RIM_SURF)
        if (spinning) {
          const tx = -nz, tz = nx; // round the wall, the way the angle grows
          const slip = t.vx * tx + t.vz * tz + S.spin * spinRate(t) * rad * P.RIM_SURF;
          // (a toothed rail at the wall's foot, st.gearRail: a gear tip meshes with it like a
          // pinion on a rack, and is driven round GEAR_RAIL times harder)
          const rack = st.gearRail && S.tip.gear ? P.GEAR_RAIL : 1;
          const jt = Math.min(Math.abs(slip) * t.m, P.WALL_FRICTION * rack * j) * Math.sign(slip);
          t.vx -= tx * jt / t.m; t.vz -= tz * jt / t.m;
          addSpin(t, -Math.abs(jt) * rad / (t.I3 * P.W0 * P.RIM_SURF));
        }
        if (t.wallCd <= 0 && vr > 1) {
          world.events.push({ type: 'wall', top: t, x: nx * st.R, z: nz * st.R, strength: vr });
          t.wallCd = 0.12;
        }
      }
    }
  }
}

function ringOut(world, t, how) {
  t.state = 'out'; t.endT = world.t; t.how = how;
  t.vy = Math.max(t.vy, 0) + 2.5 + Math.hypot(t.vx, t.vz) * 0.25;
  world.events.push({ type: 'out', top: t, how });
}

function flyOut(t, st, dt) {
  t.vy -= P.G * dt;
  t.x += t.vx * dt; t.z += t.vz * dt; t.y += t.vy * dt;
  // tumble as it flies
  const k = 1 - Math.exp(-dt * 2.5);
  const hl = Math.hypot(t.ax, t.az) || 1;
  t.ax += (t.ax / hl * 0.9 - t.ax) * k; t.ay += (0.45 - t.ay) * k; t.az += (t.az / hl * 0.9 - t.az) * k;
  const al = Math.hypot(t.ax, t.ay, t.az); t.ax /= al; t.ay /= al; t.az /= al;
  t.tilt = Math.acos(t.ay);
  t.spinAngle += t.stats.spin * -Math.min(t.s * P.W0, 32) * dt;
  t.s = Math.max(0, t.s - dt * 0.3);
}

// ---------- top on top, as impulses where the rims meet ----------
//
// Each top's wheel is its real outline (shapes.js rimR), turned to where its spin has taken
// it (rimPhase). Two tops touch where the outlines along the line between them overlap. The
// contact's normal is tilted by the slopes of the faces that meet there: round rims push
// straight apart, while a protrusion's sheer leading face turns the rims racing past each
// other into a shove (a smash), paid for out of the spin that drives it. The two tops get one
// equal and opposite impulse (Newton's third law), with Coulomb friction between the sliding
// rim surfaces: same-spin rims race past each other and both lose spin; opposite-spin rims
// run the same way, so spin flows from the faster to the slower. The impulse lands at the
// height the rims meet, so a hit above or below a top's centre of mass also tips it over.
// A defender's grip on the floor (def, kb) takes up part of the shove it is given.
function trackReach(S) {
  let r = P.TRACK_R;
  for (const e of S.parts.track.extras ?? []) {
    if (e.kind === 'disc' || e.kind === 'boost') r = Math.max(r, e.r);
    else if (e.kind === 'claws') r = Math.max(r, 0.3);
    else if (e.kind === 'wings') r = Math.max(r, 0.32);
    else if (e.kind === 'band' || e.kind === 'race' || e.kind === 'freedisc' || e.kind === 'armor') r = Math.max(r, e.r);
  }
  return r;
}
// The top's edge toward world angle alpha: its radius there and how far its surface's normal
// turns from straight out (positive toward increasing alpha). Under: met at its track.
function edgeAt(t, alpha, under) {
  const S = t.stats;
  if (under) return { R: trackReach(S), psi: 0 };
  const W = S.parts.wheel.radius, sig = S.spin;
  const th = sig * (alpha - (t.rimPhase ?? 0));
  const R = W * rimR(S.rim, th);
  const dR = (sig * W * (rimR(S.rim, th + P.FACE_SPAN) - rimR(S.rim, th - P.FACE_SPAN))) / (2 * P.FACE_SPAN);
  const psi = Math.max(-P.FACE_MAX, Math.min(P.FACE_MAX, Math.atan2(-dR, R)));
  return { R, psi };
}
// inverse effective mass at offset r along direction n, with lin the top's linear share
function kAlong(t, rx, ry, rz, nx, ny, nz, lin) {
  const cx = ry * nz - rz * ny, cy = rz * nx - rx * nz, cz = rx * ny - ry * nx;
  invI(t, cx, cy, cz, _q);
  return lin / t.m + nx * (_q[1] * rz - _q[2] * ry) + ny * (_q[2] * rx - _q[0] * rz) + nz * (_q[0] * ry - _q[1] * rx);
}
const _wa = [0, 0, 0], _wb = [0, 0, 0];
function collideImpulse(world, a, b) {
  const A = a.stats, B = b.stats;
  let dx = b.x - a.x, dz = b.z - a.z;
  let dist = Math.hypot(dx, dz);
  // broad phase: as far as either wheel reaches
  if (dist >= A.parts.wheel.radius + B.parts.wheel.radius) return;
  if (dist < 1e-6) { dx = 1; dz = 0; dist = 1e-6; }
  const alpha = Math.atan2(dz, dx);
  // How the wheels meet in height: each wheel's rim, at the side facing the other, rides
  // higher or lower than its track height as the top leans (a top leaning away from the other
  // lifts its near rim; leaning toward it, lowers it), plus a small wobble of the rims, drawn
  // once per touch. A much lower wheel then passes under and meets the other's track; a
  // slightly lower one gets its upward ramps under the other (upper attack). So a low top
  // can hit a tall one's track when that top leans away (as after a hard banked launch), and
  // an upper attacker sometimes catches a top it isn't quite low enough to get under.
  const ux0 = dx / dist, uz0 = dz / dist, K = P.MM_PER_UNIT * 10; // world units to tenths of a mm
  const rimA = -A.parts.wheel.radius * (a.ax * ux0 + a.az * uz0) * K;
  const rimB = B.parts.wheel.radius * (b.ax * ux0 + b.az * uz0) * K;
  if (world.touchT == null || world.t - world.touchT > 0.05 / P.TIME_SCALE) world.wobble = (Math.random() * 2 - 1) * P.RIM_WOBBLE;
  world.touchT = world.t;
  const hd = A.height + rimA - (B.height + rimB) + (world.wobble ?? 0);
  const ea = edgeAt(a, alpha, hd > P.UNDER), eb = edgeAt(b, alpha + Math.PI, hd < -P.UNDER);
  const overlap = ea.R + eb.R - dist;
  if (overlap <= 0) return;
  const bLive = b.state === 'spinning';
  // the contact normal (from a to b), turned by the faces that meet
  const an = alpha + (ea.psi + eb.psi) / 2;
  const nx = Math.cos(an), nz = Math.sin(an);
  const tx = -nz, tz = nx;
  // where they meet: on the line between them, at the lower wheel's height when one passes
  // under the other, else between the two
  const ux = dx / dist, uz = dz / dist;
  const cx = a.x + ux * ea.R * dist / (ea.R + eb.R), cz = a.z + uz * ea.R * dist / (ea.R + eb.R);
  const cy = hd > P.UNDER ? b.y + 0.02 : hd < -P.UNDER ? a.y + 0.02 : (a.y + b.y) / 2;
  const rax = cx - a.x, ray = cy - a.y, raz = cz - a.z;
  const rbx = cx - b.x, rby = cy - b.y, rbz = cz - b.z;
  // a defender's grip on the floor takes up part of a shove
  // (the parts' defense ratings count HOLD_DEF of theirs: a wheel's rating is about its shape,
  // which the outline already carries, not about gripping the floor)
  const defA = Math.min(P.DEF_MAX, A.def * P.HOLD_DEF + a.tipDef), defB = Math.min(P.DEF_MAX, B.def * P.HOLD_DEF + b.tipDef);
  // (only so much: in a touch this short the floor can't hold a top back hard; and a top
  // lifted off the floor has nothing to hold on with)
  // (a grippy tip holds on harder: RIM_GRIP)
  // an upper attack's ramp under the other top lifts it: its grip on the floor goes with it
  // (LIFT_UNWEIGHT), so the same blow pushes it further sideways too
  // (the taller wheel's lip: how much of an underside it gives the ramp to catch, LIP_MAX)
  const lipOf = (S) => Math.min(P.LIP_MAX, S.lip ?? 1)
    // (Series 3.2: under the taller wheel's rim, R145's rubber skirt soaks the ramp's lift and
    // ED145's wide free disc turns with it, so the ramp slides off: BAND_LIFT, FREE_DISC_LIFT)
    * (S.band ? P.BAND_LIFT : 1) * (S.freeDisc ? P.FREE_DISC_LIFT : 1)
    // (Series 3.3: AR145's plates slope down and out, the wrong way for a ramp: ARMOR_LIFT)
    * (S.armor ? P.ARMOR_LIFT : 1);
  const under = (lo, hi, L, d) => (d > P.UNDER ? 0 : L.upper * lipOf(hi) * Math.max(0, Math.min(1, d / P.LIFT_SPAN)));
  const upA = under(A, B, A, -hd), upB = under(B, A, B, hd); // upA: a's ramp lifts b
  const tipGrip = (t) => 1 - P.RIM_GRIP * Math.max(0, Math.min(1, (t.mu - P.TIP_GRIP_FROM) / (1 - P.TIP_GRIP_FROM)));
  const baseA = a.grounded ? Math.max(P.HOLD_MIN, (1 - defA * P.RIM_HOLD) * (1 - a.kb)) : 1;
  const baseB = b.grounded ? Math.max(P.HOLD_MIN, (1 - defB * P.RIM_HOLD) * (1 - b.kb)) : 1;
  const freed = (h, up) => h + (1 - h) * Math.min(1, up * P.LIFT_UNWEIGHT);
  const holdA = freed(a.grounded ? Math.max(P.HOLD_MIN, baseA * tipGrip(a)) : 1, upB);
  const holdB = freed(b.grounded ? Math.max(P.HOLD_MIN, baseB * tipGrip(b)) : 1, upA);

  // push them apart so they don't sink into each other
  const wa = bLive ? B.mass / (A.mass + B.mass) : 0.15;
  const sep = Math.max(0, overlap - 0.004);
  a.x -= ux * sep * wa; a.z -= uz * sep * wa;
  b.x += ux * sep * (1 - wa); b.z += uz * sep * (1 - wa);

  // the contact points' velocities: the bodies' motion (and wobble), and apart from that the
  // rims' surfaces spinning past
  omega(a, _wa); omega(b, _wb);
  const spinPart = (t, w, rx, ry, rz) => {
    const ws = w[0] * t.ax + w[1] * t.ay + w[2] * t.az;
    return [ws * (t.ay * rz - t.az * ry), ws * (t.ax * ry - t.ay * rx)];
  };
  const [sax, saz] = spinPart(a, _wa, rax, ray, raz), [sbx, sbz] = spinPart(b, _wb, rbx, rby, rbz);
  const vax = a.vx + _wa[1] * raz - _wa[2] * ray - sax, vaz = a.vz + _wa[0] * ray - _wa[1] * rax - saz;
  const vbx = b.vx + _wb[1] * rbz - _wb[2] * rby - sbx, vbz = b.vz + _wb[0] * rby - _wb[1] * rbx - sbz;
  const bodyX = vbx - vax, bodyZ = vbz - vaz, surfX = sbx - sax, surfZ = sbz - saz;
  // closing speed (< 0): the bodies, and the share of the spinning rims that strikes
  // (a wheel meeting the other's plastic track has no blade there to strike with)
  const onTrack = hd > P.UNDER || hd < -P.UNDER;
  // a bite: two sheer faces that lean the same way lock together (an attacker's blade meeting
  // a hook), so far more of the rims' speed goes into the shove than where a blade meets a
  // round rim or a ramp (HOOK_BITE). A hooked wheel can be smashed out; a smooth one glances.
  const lean = Math.sign(ea.psi + eb.psi);
  const bite = onTrack ? 0 : (Math.max(0, Math.min(ea.psi * lean, eb.psi * lean)) / P.FACE_MAX) ** P.HOOK_BITE_POW;
  // recoil: a square, sheer face throws more of a fast rim's speed into the hit than a round rim
  // does, whatever it meets (01: sheer protrusions give strong attack and strong recoil), so a
  // slow touch between fast tops can still smash (STRIKE_FACE, read from the sheerest face at
  // the contact; STRIKE_ATK, the same from the attack ratings alone, kept to compare: off). Lesson 76
  // (each face counts by its own wheel's attack rating as far as STRIKE_FACE_ATK says: a stamina
  // wheel's hooks are there to be bitten, not to strike)
  const faceOf = (e, S) => (Math.abs(e.psi) / P.FACE_MAX) ** P.STRIKE_FACE_POW * (1 - P.STRIKE_FACE_ATK + P.STRIKE_FACE_ATK * (S.atk ?? 0));
  const sheer = Math.max(faceOf(ea, A), bLive ? faceOf(eb, B) : 0);
  const recoil = 1 + P.STRIKE_FACE * sheer + P.STRIKE_ATK * Math.max(A.atk ?? 0, bLive ? B.atk ?? 0 : 0);
  const vn = bodyX * nx + bodyZ * nz + (onTrack ? 0 : P.RIM_STRIKE * (1 + P.HOOK_BITE * bite) * recoil * P.RIM_SURF * (surfX * nx + surfZ * nz));
  if (vn >= 0) return;
  // rubber (steal: gripping pads) grips and soaks the hit up; a plastic track soaks it all
  const rub = Math.max(A.steal ?? 0, bLive ? B.steal ?? 0 : 0);
  // (whose track: a rubber band on it soaks the blow, a free disc on it barely grips)
  const trackOf = hd > P.UNDER ? A : B;
  // (armour plates are hard and stiff: the attacker bounces off them, ARMOR_E)
  // (free steel balls in either wheel slide along their slots as the blow lands and soak up part of its bounce: BALLS_SOAK)
  const balls = Math.max(A.balls ?? 0, bLive ? B.balls ?? 0 : 0);
  const e = onTrack ? (trackOf.band ? P.BAND_E : trackOf.armor ? P.ARMOR_E : P.TRACK_E) : P.RIM_E * (1 - 0.7 * rub) * (1 - P.BALLS_SOAK * balls);
  // (opposite spins: the rims run the same way where they touch and don't grind (01), so bare
  // metal passes only OPP_RIM_MU of its friction across; rubber still grips and steals)
  const opp = bLive && A.spin !== B.spin;
  const mu = onTrack ? (trackOf.freeDisc ? P.FREE_DISC_MU : P.TRACK_MU) : P.RIM_FRICTION * (opp ? P.OPP_RIM_MU : 1) + 0.6 * rub;
  const kn = kAlong(a, rax, ray, raz, nx, 0, nz, holdA) + kAlong(b, rbx, rby, rbz, nx, 0, nz, holdB);
  let jn = -(1 + e) * vn / kn;
  // no single touch throws a top faster than HIT_CAP: rims can only push so hard
  jn = Math.min(jn, P.HIT_CAP * Math.min(A.mass / holdA, B.mass / holdB));
  // friction between the rims sliding past each other at full speed, as far as mu jn allows
  const vt = (bodyX + P.RIM_SURF * surfX) * tx + (bodyZ + P.RIM_SURF * surfZ) * tz;
  const kt = kAlong(a, rax, ray, raz, tx, 0, tz, holdA) + kAlong(b, rbx, rby, rbz, tx, 0, tz, holdB);
  const jt = Math.max(-mu * jn, Math.min(mu * jn, -vt / kt));
  const Jx = nx * jn + tx * jt, Jz = nz * jn + tz * jt;
  // upper attack: a lower wheel whose striking faces ramp upward turns part of the shove
  // into a lift under the other top (and presses itself down into the floor)
  const Jy = (upA - upB) * jn; // + lifts b
  // b takes +J at its contact, a takes -J
  shove(a, rax, ray, raz, -Jx, -Jy, -Jz, holdA, baseA);
  shove(b, rbx, rby, rbz, Jx, Jy, Jz, holdB, baseB);
  // rubber evens out spin with an opposite spinner (RUBBER_EVEN, lesson 86): the rims run the same
  // way where they touch, and rubber grips even on a light touch, so each touch closes part of
  // the gap between the rims' surface speeds, the faster rim dragging the slower along (angular
  // momentum kept). A weak launch is pulled up to the other within a few touches and then the
  // two run even (the owner's hand-launched rubber top against a launcher's); neither gains past
  // that. (The rim friction above is capped by how hard they push, so gentle touches barely did it)
  const rubE = Math.max(A.steal ?? 0, bLive ? B.steal ?? 0 : 0);
  if (opp && bLive && !onTrack && rubE > 0 && P.RUBBER_EVEN > 0) {
    const sa = spinRate(a) / P.W0, sb = spinRate(b) / P.W0, rA = A.radius, rB = B.radius;
    if (sa > 0 && sb > 0) {
      const slip = sa * rA - sb * rB;
      const x = slip / (rA * rA / a.I3 + rB * rB / b.I3);
      const f = Math.min(1, P.RUBBER_EVEN * rubE * Math.min(1, jn / Math.min(a.m, b.m) / P.RUBBER_EVEN_V));
      addSpin(a, -f * x * rA / a.I3); addSpin(b, f * x * rB / b.I3);
    }
  }

  // what the touch did: for the flat tips' recovery drive, the sparks and the sound
  a.hitT = world.t; if (bLive) b.hitT = world.t;
  const strength = Math.hypot(jn, jt);
  if (strength > 0.05 && world.pairCd <= world.t) {
    world.pairCd = world.t + 0.05 / P.TIME_SCALE;
    a.flash = 1; if (bLive) b.flash = 1;
    const face = Math.max(Math.abs(ea.psi), Math.abs(eb.psi));
    const big = Math.abs(ea.psi) > Math.abs(eb.psi) ? A : B;
    world.events.push({
      type: 'clash', a, b, strength, stole: A.spin !== B.spin && bLive,
      kind: onTrack ? 'glance' : face > 0.5 && jn > 0.4 ? 'smash' : big.barrage > 0.5 ? 'barrage' : 'glance', track: onTrack, upper: upA + upB,
      x: cx, z: cz, nx, nz,
    });
  }
}
// One top's share of a rim impulse (jx, jz) at offset r: its body moves (all of the spin it
// costs or gives, and its speed less what its grip on the floor holds back), and the part
// that tips its axis over goes through knock(), which staggers it if it is thrown far. The
// share the floor holds back is a force at its tip, which tips it over too (lever: the hold
// before a rubber tip's grip, whose soft rubber gives instead of levering it over).
function shove(t, rx, ry, rz, jx, jy, jz, hold, lever = hold) {
  t.vx += jx * hold / t.m; t.vz += jz * hold / t.m;
  t.vy += jy / t.m; // lifted (the floor takes a push down)
  // its angular impulse, r x J, and the floor's hold, -(1 - hold) J at the tip (l down the
  // axis): l (1 - hold) (axis x J), felt by a real top's angular momentum (FLOOR_LEVER)
  const fl = t.l * (1 - lever) * P.FLOOR_LEVER;
  const Lx = ry * jz - rz * jy + fl * (t.ay * jz), Ly = rz * jx - rx * jz + fl * (t.az * jx - t.ax * jz), Lz = rx * jy - ry * jx - fl * (t.ay * jx);
  // along the spin axis: the spin it gives or takes, as a share of a real top's spin
  const d = Lx * t.ax + Ly * t.ay + Lz * t.az;
  t.Lx += (d / P.RIM_SURF) * t.ax; t.Ly += (d / P.RIM_SURF) * t.ay; t.Lz += (d / P.RIM_SURF) * t.az;
  // across it: tipping the axis over (its level part through knock, which caps and staggers)
  const px = Lx - d * t.ax, py = Ly - d * t.ay, pz = Lz - d * t.az;
  t.Ly += py;
  knock(t, px, pz);
  t.s = Math.max(0, spinRate(t) / P.W0);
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
  const grind = 0.1 * Math.abs(slide) + 0.9 * (a.s * A.radius + sb * B.radius);

  // height mismatch: glancing hits, and the lower top hits upward
  const hd = A.height - B.height;
  const eff = 1 - Math.min(0.45, Math.max(0, Math.abs(hd) - 15) / 130);
  // claws on a taller top's track reach down: the low attacker can't get under to lift it,
  // and the claws strike at full strength
  const upA = hd < -15 && !B.claws ? 1 + (-hd) / 70 : 1; // A is lower: lifts B
  const upB = hd > 15 && !A.claws ? 1 + hd / 70 : 1;
  const effA = A.claws && hd > 15 ? 1 : eff, effB = B.claws && hd < -15 ? 1 : eff;

  // momentum: a real exchange between two weights, so the heavier top shoves the lighter
  // one more. Defense (wheel, ring, tip) anchors a top as if it were heavier: it barely
  // moves and whatever hits it bounces off, instead of the exchange being lost.
  const defA = Math.min(P.DEF_MAX, A.def + a.tipDef), defB = Math.min(P.DEF_MAX, B.def + b.tipDef);
  // a top lifted off the floor has no grip, and so no defense, until it lands
  // An upward ramp from below unweights the top it gets under in the same blow: that
  // share of its grip is gone too (upper attack, below)
  let liftB = underLift(A, B), liftA = bLive ? underLift(B, A) : 0;
  const grip = (t, D, lift) => t.airborne ? 1 : 1 - (1 - (1 - D * 0.45) * (1 - t.kb)) * (1 - lift);
  const holdA = grip(a, defA, liftA), holdB = grip(b, defB, liftB);
  const mA = ma / Math.max(0.3, holdA), mB = mb / Math.max(0.3, holdB);
  // parting speed: a bounce off the approach, or, for tops that meet gently, the spinning
  // rims throwing them apart. A fast strike is a hit and lands as one, and an attacker
  // racing past is grinding, not resting against it: neither is thrown off this way
  const soft = Math.max(0, 1 - Math.hypot(b.vx - a.vx, b.vz - a.vz) / P.REBOUND_V);
  const part = Math.max((1 + P.RESTITUTION) * Math.max(0, -vn), bLive ? soft * P.REBOUND * (a.s * A.radius + b.s * B.radius) * (a.s + b.s) / 2 - Math.max(0, vn) : 0);
  const jBase = Math.max(0, part) * (mA * mB / (mA + mB));
  const hA = strike(A, B, grind * effA);
  const hB = bLive ? strike(B, A, grind * effB) : NO_HIT;
  // a low attacker that dives under the taller top's wheel meets its track: a rubber band
  // (R145) soaks the blow and half the lift; a free disc (ED145) doesn't turn with the top,
  // so the blow glances off it and takes almost no spin
  const under = (hi, h) => {
    if (hi.band) { h.power *= P.BAND_SOAK; h.recoil *= P.BAND_SOAK; h.drain *= 0.6; }
    if (hi.freeDisc) { h.power *= 0.85; h.drain *= P.FREE_DISC_DRAIN; }
    if (hi.armor) { h.power *= 0.8; h.recoil *= P.ARMOR_RECOIL; }
  };
  if (hd > 15 && bLive) { under(A, hB); if (A.band) liftA *= 0.5; }
  if (hd < -15) { under(B, hA); if (B.band) liftB *= 0.5; }
  // a top that arrives fast lands its strike harder than one rubbing past
  const arrive = 0.55 + 0.45 * Math.min(2.4, Math.max(0, -vn) / 2);
  hA.power *= arrive; hA.recoil *= arrive; hB.power *= arrive; hB.recoil *= arrive;

  // each top's strike lands on the other, soaked up by that top's defense and weight; no
  // single hit throws a top faster than HIT_CAP: rims can only push so hard in one touch
  const dvA = Math.min(P.HIT_CAP, jBase / mA + (hB.power + hA.recoil) * holdA / ma);
  const dvB = Math.min(P.HIT_CAP, jBase / mB + hA.power * holdB / mb);
  const jA = dvA * ma, jB = dvB * mb;
  a.vx -= nx * dvA; a.vz -= nz * dvA;
  b.vx += nx * dvB; b.vz += nz * dvB;
  // upper attack: a lower wheel whose striking faces ramp upward (`upper`) turns that share
  // of its shove into a lift under the other top, and presses itself into the floor
  // the lift lands at the near edge of the other's rim, so it also tips that top away
  if (liftB > 0) {
    const jy = liftB * dvB * P.LIFT_K;
    b.vy += jy; a.vy -= jy * 0.3;
    knock(b, nz * B.radius * jy * mb * P.LIFT_TIP, -nx * B.radius * jy * mb * P.LIFT_TIP);
  }
  if (liftA > 0) {
    const jy = liftA * dvA * P.LIFT_K;
    a.vy += jy; b.vy -= jy * 0.3;
    knock(a, -nz * A.radius * jy * ma * P.LIFT_TIP, nx * A.radius * jy * ma * P.LIFT_TIP);
  }
  const T = 0.25 * (hA.power + hB.power) * Math.sign(slide);
  a.vx -= px * T / ma; a.vz -= pz * T / ma;
  b.vx += px * T / mb; b.vz += pz * T / mb;

  // spin drained by the other's strike: stamina tops shrug off grinding, but a barrage
  // of small hits chips away at them anyway
  const vHit = Math.max(0, -vn) * 0.004;
  // a slow rub between two settled tops is not a hit: drain scales with how hard they meet
  const impact = Math.min(1, 0.2 + Math.max(0, -vn) / 2.5);
  // ...but tops that spring apart rub for one touch where they used to grind through many:
  // that touch takes the spin the grinding did
  const rub = 1 + P.REBOUND_GRIND * soft;
  // opposite spins: two round rims mesh like gears rather than grind, so both lose less
  const mesh = bLive && A.spin !== B.spin ? 1 - P.MESH_SAVE * Math.min(A.smooth, B.smooth) : 1;
  hA.drain *= impact * rub * mesh; hB.drain *= impact * rub * mesh;
  a.s = Math.max(0, a.s - (hB.drain + vHit) * (1 - defA * 0.55) * (1 - 0.45 * A.sta * (1 - 0.7 * hB.barrage)) / a.inertia);
  if (bLive) b.s = Math.max(0, b.s - (hA.drain + vHit) * (1 - defB * 0.55) * (1 - 0.45 * B.sta * (1 - 0.7 * hA.barrage)) / b.inertia);

  // opposite spins: spin absorption. The rims meet moving the same way, so where they touch
  // they work like a pair of gears: friction drags the slower rim along and holds the faster
  // one back, so spin flows from the faster rim's edge to the slower one's until they match.
  // How hard they couple is the grip between them: rubber most (a wheel's `steal`), then a
  // round rim, which meshes more than a jagged one. Any pair in opposite spins does it, and
  // neither side wins by it alone: it evens them out, and the one that spins on longer at
  // the end takes the round. A heavier top's spin changes less.
  let stole = false;
  if (bLive && A.spin !== B.spin) {
    const gA = A.steal + P.ABSORB_ROUND * A.smooth, gB = B.steal + P.ABSORB_ROUND * B.smooth;
    const grip = 0.5 * (gA + gB) + 0.1;
    const slip = a.s * A.radius - b.s * B.radius; // how much faster a's edge runs than b's
    const dL = P.ABSORB * grip * slip * eff * rub;
    const sa = Math.max(0, -dL) / a.inertia, sbb = Math.max(0, dL) / b.inertia;
    a.s -= dL / a.inertia; b.s += dL / b.inertia;
    a.s = Math.max(0, Math.min(1.15, a.s)); b.s = Math.max(0, Math.min(1.15, b.s));
    stole = sa > 0.001 || sbb > 0.001;
  }

  // the hits land at the wheels' rims: where that is above or below each top's centre of
  // mass, the hit tips it over (a spinning top resists that, gyroscopically). Low tops hit
  // upward into taller ones; a caught smash wrenches the rim.
  //
  // Knocking it off balance: the protrusions' slopes turn part of every hit into a shove up
  // or down at the rim, a lever as long as the wheel is wide. A fast top wobbles and rights
  // itself; one with less spin left is thrown into a lean that can put its rim on the floor
  // and finish it. A caught smash wrenches hardest; a smooth rim lets it slide off.
  const hitY = 0.5 * (a.y + b.y);
  const wrench = (h, R, smooth) => {
    const k = (P.KNOCK + P.KNOCK_SMASH * (h.caught ? h.smash : 0.2 * h.smash)) * (1 - 0.5 * smooth);
    return R * k * (Math.random() < 0.5 ? -1 : 1) * (0.4 + 0.6 * Math.random());
  };
  const ra = hitY - a.y + (upB - 1) * 0.05 + (Math.random() - 0.5) * 0.1 + wrench(hB, A.radius, A.smooth);
  const rb = hitY - b.y - (upA - 1) * 0.05 + (Math.random() - 0.5) * 0.1 + wrench(hA, B.radius, B.smooth);
  // angular impulse of a push (-n) on a, applied ra above its centre: r x J
  knock(a, -ra * nz * jA, ra * nx * jA);
  if (bLive) knock(b, rb * nz * jB, -rb * nx * jB);
  setSpin(a, a.s); if (bLive) setSpin(b, b.s);

  // a hit: for a moment after it, a flat's edge drives it back up to speed (moveTop)
  a.hitT = world.t; if (bLive) b.hitT = world.t;
  const strength = jA + jB;
  // barrage wheels land hits in quick succession while grinding
  world.pairCd = world.t + (0.11 - 0.075 * Math.max(A.barrage, bLive ? B.barrage : 0)) / P.TIME_SCALE;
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

// A hit's angular impulse (dLx, dLz), about level axes. How far it throws the spin axis over
// (the kick, in radians) staggers the top: for a moment its tip skips and chatters on the
// floor instead of gripping, so it can't right itself, and it bleeds spin while it wobbles.
// A fast top barely notices; one with less spin is knocked well off balance, and if that
// puts its rim on the floor it may never get up.
// A ball race on the track (GB145) is an automatic balancer: its balls roll round to the side
// that cancels a wobble, so a knock tips the top over less (BALANCER). So do free balls in the
// wheel (Gimbal 4D Free).
export function knock(t, dLx, dLz) {
  if (t.geo.kind === 'ball') { dLx *= P.BALL_STEADY; dLz *= P.BALL_STEADY; }
  if (t.stats.balancer) { dLx *= 1 - P.BALANCER; dLz *= 1 - P.BALANCER; }
  let kick = Math.hypot(dLx, dLz) / (t.I3 * P.W0 * Math.max(t.s, 0.05));
  // no one hit flips a top that still has plenty of spin
  const most = P.KICK_MAX + P.KICK_LOW * (1 - gauge(t));
  if (kick > most) { dLx *= most / kick; dLz *= most / kick; kick = most; }
  t.Lx += dLx; t.Lz += dLz;
  if (kick > P.STAGGER_MIN) {
    t.stagger = Math.max(t.stagger || 0, Math.min(P.STAGGER_MAX, (kick - P.STAGGER_MIN) * P.STAGGER_K));
    // a wide skirt (Wide Defense) bites the floor as it goes over: a dash
    if (t.geo.skirt) { t.dash = P.DASH_T; t.dashOn = false; t.dashOff = 0; }
  }
}

const NO_HIT = { power: 0, recoil: 0, drain: 0, caught: false, smash: 0, barrage: 0 };
// One top's rim striking the other's. Deep, sheer protrusions catch the other rim and land
// a smash; many small protrusions chip away in a barrage; a smooth rim makes protrusions
// slide off it. The striker's weight is behind every hit.
function strike(A, B, g) {
  const catchP = 0.1 + 0.85 * A.smash * (1 - 0.95 * B.smooth);
  const caught = Math.random() < catchP;
  const base = g * A.mass * (0.35 + A.atk);
  let power = caught ? base * (1 + 4.5 * A.smash * (1 - 0.7 * B.smooth)) : base * 0.45 * (1 - 0.5 * B.smooth);
  power *= (1 - 0.5 * A.barrage) * P.STRIKE;
  // rubber or plastic at either rim gives and damps the blow, whichever side it's on
  power *= (1 - P.RIM_DAMP * (A.soft ?? 0)) * (1 - P.RIM_DAMP * (B.soft ?? 0));
  const drain = g * (0.012 + 0.24 * A.atk ** 2) * (1 + 0.2 * A.barrage) * (caught ? 1.9 : 0.45) * (1 - 0.55 * B.smooth);
  // a smash bounces the striker back too
  const recoil = caught ? power * 0.3 * A.smash : 0;
  return { power, recoil, drain, caught, smash: A.smash, barrage: A.barrage };
}

// Decide a finished round. Returns null while it's still going.
export function judge(world, timeLimit = P.MATCH_LIMIT > 0 ? P.MATCH_LIMIT : MATCH_BACKSTOP) {
  const [a, b] = world.tops;
  const done = (t) => t.state === 'asleep' || t.state === 'out';
  const pts = (t) => (t.state === 'out' ? 2 : 1);
  if (done(a) && done(b)) {
    let first = a.endT < b.endT ? a : b;
    if (Math.abs(a.endT - b.endT) < 0.1) {
      // they went down together: a top that left the stadium loses to one that stayed in;
      // two that fell together are split by the spin each had left
      if (a.state !== b.state) first = a.state === 'out' ? a : b;
      else if (a.state === 'out' ? Math.abs(a.endT - b.endT) < 0.05 : Math.abs(a.endS - b.endS) < 0.01) return { winner: null, finish: 'draw', points: 0 };
      else if (a.state === 'asleep') first = a.endS < b.endS ? a : b;
    }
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
    // (no time limit by default, MATCH_LIMIT: only a stuck simulation reaches the backstop)
    // at the bell, the top with more spin left wins: by spin rate, or with JUDGE_L by the spin
    // it has stored (rate × spin inertia, its angular momentum): two opposite spinners grinding
    // together even out their rates, and then the heavier, rim-weighted top has more left
    const m = (t) => (P.JUDGE_L ? t.s * t.I3 / 0.2 : t.s);
    if (Math.abs(m(a) - m(b)) < 0.02 * (P.JUDGE_L ? Math.max(m(a), m(b)) / 0.2 : 1)) return { winner: null, finish: 'draw', points: 0 };
    const winner = m(a) > m(b) ? a : b;
    return { winner, loser: winner === a ? b : a, finish: 'decision', points: 1 };
  }
  return null;
}
