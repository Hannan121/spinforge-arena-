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

export const G = 18;
export const W0 = 60; // rad/s of a full-power rip; s (0..~1.1) is spin as a fraction of this
const SUB = 1 / 480; // physics substep
export const MAX_BANK = 0.45; // radians of lean at a fully banked launch (about 26 degrees)
// The stadium is drawn far bigger than a real one, so real gravity would read as slow motion:
// the physics runs this much faster than the clock. At 4, gravity pulls as hard, in screen
// time, as it does in a real stadium of the same proportions, so tops move at real speed: a
// free orbit of the bowl takes about as long as a real one, and a rubber flat racing round
// the rim laps in well under a second, as in a real battle. Spin losses that run per second
// are divided by it, so rounds last as long.
export const TIME_SCALE = 4;
const SPIN_LOSS = 1 / TIME_SCALE;

// How each tip touches the floor is in its entry in content/tips.js (contact).
const RIM_MU = 0.32;
const HIT_CAP = 8.5; // most speed one hit can add to a top
const RESTITUTION = 0.3; // how bouncy the rims are when they meet
// Two spinning rims that touch don't rest against each other: their surfaces race past at
// the contact and throw the tops apart, however gently they meet. This is how hard (the
// parting speed at full spin of both, per unit of rim radius). It grows with the square of
// the spin, like the energy in the rims: fresh tops spring well apart, tired ones barely,
// and nearly spent ones lean together. It adds to nothing a real hit gives.
const REBOUND = 9;
const REBOUND_V = 2; // ...faded out as they move faster past each other, to nothing at this speed
const REBOUND_GRIND = 2.5; // how much more spin such a touch takes, for the grinding it replaces
// spin absorption between opposite spins (collide): how much a round rim grips on top of a
// wheel's own steal, and how much less spin two round rims lose meshing than grinding
const ABSORB_ROUND = 0.25, MESH_SAVE = 0.35, ABSORB = 0.02;
// The rebound, spin absorption, rim damping and upper-attack lift here belong to the stat
// collision model (collide, COLLIDE = 'stat'); the default impulse model (collideImpulse)
// gets the same effects from the outlines, its friction and its own upper hook.
// Upper attack in the stat model, by the impulse model's rule (UNDER, LIFT_SPAN below):
// LIFT_K: how much of the shove's speed becomes lift; LIFT_TIP: how much of it tips the top.
const LIFT_K = 1.2, LIFT_TIP = 0.5;
const underLift = (lo, hi) => (hi.height - lo.height > UNDER ? 0 : (lo.upper ?? 0) * Math.max(0, Math.min(1, (hi.height - lo.height) / LIFT_SPAN)));
const RIM_DAMP = 0.45; // how much a rim that is all rubber or plastic damps a blow (strike)
// Knocked off balance (see knock()): how long a lever every hit has on a top's tilt, as a
// fraction of the wheel's radius, and how much more a caught smash has.
const KNOCK = 0.5, KNOCK_SMASH = 1.0;
// the most one hit can throw the spin axis over (radians): KICK_MAX at full spin, plus
// KICK_LOW more as the gauge empties
const KICK_MAX = 0.12, KICK_LOW = 0.25;
// a kick past STAGGER_MIN staggers the top for (kick - STAGGER_MIN) * STAGGER_K seconds
// (physics time, at most STAGGER_MAX): its tip keeps STAGGER_GRIP of its grip and
// STAGGER_RISE of its rising, and the wobble costs STAGGER_DRAIN of spin a second
const STAGGER_MIN = 0.05, STAGGER_K = 8, STAGGER_MAX = 2.4, STAGGER_GRIP = 0.75, STAGGER_RISE = 0.1, STAGGER_DRAIN = 0.02;
// while staggered below SAG_S of spin, it sags lower, at up to SAG * sin(lean) radians a second
const SAG = 3.7, SAG_S = 0.5;
// lying on its rim: finished after 1.6 s below RIM_OUT_S of spin, or, while staggered,
// after RIM_T_STG s below RIM_S_STG
const RIM_OUT_S = 0.3, RIM_T_STG = 0.8, RIM_S_STG = 0.45;
// A flat face's edge is a wheel on the floor (see moveTop): it rolls the top at the edge's
// surface speed, at a real top's spin (TIP_SURF), as hard as its grip allows, times this
const FLAT_GRIP = +(globalThis.process?.env?.FLAT_GRIP ?? 2.5);
// ...up to this speed at most
const FLAT_TOP = +(globalThis.process?.env?.FLAT_TOP ?? 4.6);
// (a flat's own top speed scales this by its driveTo, its face's width and its grip: a rubber
// flat races widest and fastest, a semi-flat loops tighter and calmer. Slow enough that a flat
// turns back down the bowl's slope before the wall, it runs the real flower pattern: petals
// out toward the rim and back through the centre, the pattern turning round as it goes)
// how much of that grip holds it against sliding sideways, across its rolling line (a little:
// it carves smooth arcs rather than snapping onto each new line as the lean swings round)
const FLAT_SIDE = +(globalThis.process?.env?.FLAT_SIDE ?? 0.15);
// ...fading in as the tip comes onto its edge, fully at this share of the way (0: always full)
const FLAT_EDGE_IN = +(globalThis.process?.env?.FLAT_EDGE_IN ?? 0.35);
// how hard a spinning rim grinding along the wall drives the top round it (friction)
const WALL_FRICTION = +(globalThis.process?.env?.WALL_F ?? 0.02);
// slower than this into the wall (outward), a top riding round it is held there, not bounced
const WALL_RIDE = +(globalThis.process?.env?.WALL_RIDE ?? 3);
// a pocket's ramp: how fast a top has to be heading out to leave through it
const POCKET_V = +(globalThis.process?.env?.POCKET_V ?? 3);
// the longest a Wide Defense dash after a hit lasts (physics seconds)
const DASH_T = 3;
// how long after any touch from the other top a wide skirt that lands on the floor bites
const SKIRT_BITE_T = 0.35;
const PATCH_SCRUB = 0.1; // how much of the patch's scrub reaches the spin (the rest is the floor's give)
// A real top spins several times faster for its size than these tops do (their spin is kept
// slow enough to read on screen and to keep the gyroscope stable at this time step). Where a
// round tip or point meets the floor, friction feels its surface moving faster to match:
//  - TIP_SURF: the spinning contact rolls the top along when it sits off the axis (a lean, or
//    the bowl's slope under it). In a bowl shaped like this one that push is a fixed share of
//    the speed a circle needs, at every radius: above 1 a top climbs outward, below it a top
//    spirals slowly in. 3.5 keeps even Wide Ball, the widest ball, a little below 1 at full
//    spin, so round tips loop round the bowl in slow flowers and spiral in, never out.
//  - TIP_PATCH_SURF: the spinning patch softens friction against sliding across it (the
//    Contensou effect), so a top slightly too slow for its circle drifts in gently instead
//    of dropping into the centre. (The patch sizes in content/tips.js are rough, so this
//    factor is set on its own.)
// Flat faces keep their own tuned edge drive (drive, driveTo in content/tips.js), and meet a
// real top's spin in three more ways:
//  - their wide spinning face eases sliding at TIP_SURF too (a calm flat glides round the
//    bowl instead of grinding to the centre);
//  - the spin their edge's friction takes is divided by TIP_SURF, as the drive's is;
//  - TIP_GYRO: friction at the edge leans a real top over (or squares it up) against several
//    times this one's angular momentum, so its tipping torque is divided by TIP_GYRO (the same
//    TIP_SURF; at 5 flats tipped over on the Pro Stadium's steep wall), in full for a face as
//    wide as a Flat's and less for a narrower one, which is part point (Semi-Flat, at about
//    2, keeps its feet on that wall; at 3.5 it toppled in seconds). Without it the
//    edge squares the top up to the floor in a moment and its launch lean is gone: every
//    flat ran the same flower, however it was launched. With it, the launch decides: set down
//    upright, a flat rides its edge round the bowl (an orbit); banked, it keeps the lean and
//    runs petals through the centre (the flower), settling into orbits as the lean fades.
// (Round tips and points were calibrated without these; see docs/physics/06.)
const TIP_SURF = 3.5, TIP_PATCH_SURF = 8;
const TIP_GYRO = +(globalThis.process?.env?.TIP_GYRO ?? TIP_SURF);
// Nutation: a top knocked off its spin axis cones about its angular momentum. A real top's
// coning is tiny and fast and the tip's friction kills it in a moment; at this spin rate it
// was 13-17 degrees and never died, swinging the flat edge's drive round many times a second.
// A flat's axis is drawn back to its angular momentum at this rate (per physics second) while
// it stands on its tip with spin to spare.
const NUT_DAMP = +(globalThis.process?.env?.NUT_DAMP ?? 20);

// How two tops' rims meet: 'impulse' (collideImpulse, the default) resolves each touch as a
// real impulse where the outlines actually meet; 'stat' is the older shape-stat strike model
// (collide), kept for comparison.
export let COLLIDE = globalThis.process?.env?.COLLIDE ?? 'impulse';
export function setCollide(m) { COLLIDE = m; }
const RIM_E = 0.35; // how bouncy metal rims are, meeting head-on
// As for the tips (TIP_SURF): a real top spins this many times faster for its size, so at a
// rim contact the rims' surfaces move that much faster, and the spin a touch gives or takes
// is that much smaller a share of the top's (real) spin. Otherwise one hard hit would cost
// half a top's spin, where a real one loses a few percent.
const RIM_SURF = +(globalThis.process?.env?.RIM_SURF ?? 6);
// ...but the rims are not rigid: they flex, and a blade's face only clips the other rim, so
// only this share of that surface speed along the contact's normal becomes a shove. The rest
// goes into the rims sliding past each other (friction).
const RIM_STRIKE = +(globalThis.process?.env?.RIM_STRIKE ?? 0.03);
// how much a defender's grip on the floor (def) takes up of the shove it is given
const RIM_HOLD = +(globalThis.process?.env?.RIM_HOLD ?? 0.45);
const RIM_FRICTION = 0.25; // metal on metal, where the rim surfaces slide past each other
// A grippy tip (rubber) holds the floor through a touch, so it is thrown less: the hold drops
// by up to RIM_GRIP for a tip of friction 1, from nothing at a plastic flat's (TIP_GRIP_FROM)
const RIM_GRIP = +(globalThis.process?.env?.RIM_GRIP ?? 0.35), TIP_GRIP_FROM = 0.5;
// The floor holds the tip back while the wheel is shoved: that holding force, at the tip, tips
// the top over (a lever as long as the tip is below its centre of mass, so a tall top on a
// defender goes over furthest). It is several times too strong against these tops' small
// angular momentum (as RIM_SURF, TIP_GYRO), so only FLOOR_LEVER of it is felt. A ball tip rolls
// with a tilt and stands back up: it feels
// BALL_STEADY of any knock.
const BALL_STEADY = +(globalThis.process?.env?.BALL_STEADY ?? 0.5);
const FLOOR_LEVER = +(globalThis.process?.env?.FLOOR_LEVER ?? 0.15);
// A lower wheel that passes under the other top meets its plastic track: round, smooth and
// soft, with no blade to strike with, so the touch barely bounces (TRACK_E) or grips (TRACK_MU)
// The steepest a face can turn the contact (radians): even a sheer blade face meets the
// other rim at its edge, not square on
const FACE_MAX = 1.1;
const TRACK_E = 0.1, TRACK_MU = 0.12;
// How a wheel's outline is read at a contact: its slope over this much of a turn (radians),
// so a sheer face reads as steep without a single sample's step reading as a wall
const FACE_SPAN = 0.03;
// Track heights are tenths of a millimetre (105 is 10.5 mm). Further apart than this (about a
// wheel's thickness), the lower top's wheel passes under the other's and meets its track,
// close to its axis. Closer, they overlap: the lower wheel's top edge meets the other's
// underside, where an upward ramp gets under it (an upper attack: LIFT_SPAN below).
const UNDER = 90;
// how far below the other wheel (tenths of a mm) a ramp has to sit to get fully under it
const LIFT_SPAN = 40;

// Body geometry from the build, matched to how render.js draws the top.
const trackH = (mm) => mm * 0.0028;

// Spin inertia comes from the parts (resolveBuild's spinI: each part's mass times the
// square of how far out it sits). This scale puts it in the physics' units, set so the
// default top keeps the inertia it had when the whole top's mass was taken to sit like
// its wheel's: what changes is the difference between tops, not the overall feel.
let I3_SCALE = 0, REF_I3 = 0;
// air drag is a torque: a top with this spin inertia (a typical ~50 g battle top) loses
// what every top used to; lighter or more inward-weighted ones lose more, heavier less
const AIR_I3 = 0.21;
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
  const l = TIP_H + trackH(stats.height) + 0.04; // tip to centre of mass
  const I1 = 0.5 * I3 + m * 0.012; // a flat, disc-like body
  const geo = tip.contact;
  // below this spin a top can't hold itself up gyroscopically (the "fast top" limit,
  // I3 w > 2 sqrt(I1 m g l)): it starts to lean, wobble and fall
  const sCrit = 2 * Math.sqrt(I1 * m * G * l) / I3 / W0;
  return {
    sCrit,
    side, build, stats,
    m, I1, I3, l, geo,
    muC: tip.contact?.slide ?? 0.15 + 0.8 * tip.mu, // Coulomb friction of the tip on the floor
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
  const k = -t.stats.spin * t.I3 * W0 * ds;
  t.Lx += t.ax * k; t.Ly += t.ay * k; t.Lz += t.az * k;
  t.s = Math.max(0, spinRate(t) / W0);
}
function setSpin(t, s) { addSpin(t, s - spinRate(t) / W0); }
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
  const th = bank * MAX_BANK;
  top.ax = Math.sin(th) * ex; top.ay = Math.cos(th); top.az = Math.sin(th) * ez;
  const tilt = Math.abs(bank);
  const speed = power * (0.6 + 1.5 * tilt) * (perfect ? 1.06 : 1);
  top.vx = dx * speed; top.vz = dz * speed; top.vy = 0;
  const s = (0.62 + 0.38 * power) * (1 - 0.1 * tilt) * (perfect ? 1.08 : 1);
  const Lmag = -sig * top.I3 * W0 * s;
  top.Lx = top.ax * Lmag; top.Ly = top.ay * Lmag; top.Lz = top.az * Lmag;
  top.s = s;
  top.state = 'spinning';
  top.launchPower = power;
  top.plan = { x, z };
  top.needsSeat = true;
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
  const n = Math.max(1, Math.round(dt * TIME_SCALE / SUB));
  const h = dt * TIME_SCALE / n; // physics time
  for (let i = 0; i < n; i++) {
    world.t += h / TIME_SCALE; // the clock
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
function contact(t, rx, ry, rz, nx, ny, nz, depth, mu, dt, couple = 1, u = 0, surf = 1, gyro = 1, spinSurf = 1) {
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
  impulse(t, rx, ry, rz, nx * jn, ny * jn, nz * jn);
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
    const al = ax * t.ax + ay * t.ay + az * t.az, k = 1 / gyro, ka = couple / spinSurf;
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
  const k = Math.min(el * Ll * 0.5, 0.13 * t.stab ** 3 * strength * t.l * Math.min(1, t.s / 0.35)) / el;
  t.Lx += ex * k; t.Ly += ey * k; t.Lz += ez * k;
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
      addSpin(t, -Math.min(t.s, STAGGER_DRAIN * dt * SPIN_LOSS));
      // and with its tip skipping, friction drags against the wobble instead of the spin,
      // which pulls the top lower (the rising effect in reverse): too little spin left and
      // it sags onto its rim
      const h = Math.hypot(t.ax, t.az);
      const sag = SAG * h * Math.max(0, SAG_S - t.s) / SAG_S;
      if (h > 0.02 && sag > 0) tiltBy(t, sag * dt / TIME_SCALE, Math.atan2(-t.ax / h, t.az / h));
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
    t.muC = S.tip.after.contact?.slide ?? 0.15 + 0.8 * t.mu;
    world.events.push({ type: 'shift', top: t });
  }

  // a wheel's spring-out pieces: held in while it spins fast, out once the spin drops
  if (spinning && S.pop && !t.popped && gauge(t) < S.pop.at) {
    t.popped = true;
    Object.assign(S, S.pop.stats);
    world.events.push({ type: 'pop', top: t });
  }

  // gravity
  t.vy -= G * dt;

  // --- the tip on the floor ---
  const g = t.geo;
  const bx = t.x - t.ax * t.l, by = t.y - t.ay * t.l, bz = t.z - t.az * t.l; // base of the axis
  let f = floorAt(st, bx, bz);
  let cx, cy, cz; // contact point
  let patch = g.a; // radius of the spinning contact patch
  let edgeQ = 0; // a flat face: how far onto its edge it rides
  if (g.kind === 'ball') {
    // ball centre sits r up the axis; it touches the floor straight down its normal
    const ox = bx + t.ax * g.r, oy = by + t.ay * g.r, oz = bz + t.az * g.r;
    f = floorAt(st, ox, oz);
    cx = ox - f.nx * g.r; cy = oy - f.ny * g.r; cz = oz - f.nz * g.r;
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
    const grip = t.stagger > 0 ? STAGGER_GRIP : 1, holdUp = t.stagger > 0 ? STAGGER_RISE : 1;
    const round = g.kind === 'ball' && !g.free;
    const surf = round || (g.kind === 'flat' && globalThis.process?.env?.FLAT_ROLLC !== '0') ? TIP_SURF : 1, patchSurf = round ? TIP_PATCH_SURF : g.kind === 'flat' ? TIP_SURF : 1;
    jTip = contact(t, cx - t.x, cy - t.y, cz - t.z, fc.nx, fc.ny, fc.nz, depth, t.muC * grip * (g.skate ?? 1), dt, g.couple, Math.abs(wn) * patch * patchSurf, surf, g.kind === 'flat' ? 1 + (TIP_GYRO - 1) * Math.min(1, (g.r / 0.07) ** 2) : 1, g.kind === 'flat' ? surf : 1);
    // the contact's own friction on the spin (a bearing for the gyro ball)
    if (jTip > 0) {
      // Rising: a spinning tip slipping on the floor gets a friction torque that stands the
      // top up. Round, fine tips do it best; it fades as the spin dies, which is when a top
      // starts to lean and wobble. A flat face squares up to the floor under it; a round tip
      // rights itself toward plumb, so on a slope it still leans against the floor a little
      // and rolls slowly round the bowl, spiralling in.
      if (g.kind === 'ball') rise(t, 0, 1, 0, (g.rise ?? 1) * holdUp * jTip);
      else rise(t, fc.nx, fc.ny, fc.nz, (g.rise ?? 1) * holdUp * jTip * (g.kind === 'flat' ? +(globalThis.process?.env?.FRISE ?? 1) : 1));
      // The spinning patch scrubs the floor: a torque of mu N (2/3) a on the spin (a disc of
      // radius a). A wide rubber face burns spin, a fine point hardly any. While the patch is
      // also sliding across the floor, friction lines up with that slide instead, so a top
      // racing round the bowl scrubs less (the other half of the Contensou effect). (A flat
      // face's scrub stays measured at this top's own patch speed, as its stamina was tuned.)
      const w = spinRate(t);
      const u = Math.abs(wn) * patch * (round ? patchSurf : 1);
      const scrub = t.muC * 0.667 * patch * PATCH_SCRUB * (u > 1e-6 ? u / Math.hypot(u, lastSlip) : 1);
      const dL = Math.min(Math.abs(w) * t.I3, jTip * (g.spinDrag + scrub) * SPIN_LOSS * (1 + 2 * t.tilt));
      addSpin(t, -Math.sign(w) * dL / (t.I3 * W0));
      // A flat face riding its edge is a wheel on the floor. Its edge touches off the axis
      // (to the side the top leans, or uphill on a slope, which an upright top leans against)
      // and spins past the floor there, so it rolls the top square to that offset, in the
      // spin's sense: on a slope, round the bowl, faster and faster until it rides up the
      // outer wall, as a rubber flat does. It rolls toward the edge's own surface speed (at a
      // real top's spin, TIP_SURF), pushing or holding back as hard as its grip allows, and
      // the push is paid for in spin (as much of the edge's friction as reaches it: couple).
      if (g.kind === 'flat' && g.drive) {
        const sig = S.spin;
        const ox = cx - bx, oz = cz - bz, ol = Math.hypot(ox, oz);
        if (ol > 1e-4) {
          const dx = sig * oz / ol, dz = -sig * ox / ol;
          const vd = t.vx * dx + t.vz * dz;
          const top = FLAT_TOP * (g.driveTo ?? 0.7) / 0.7 * Math.sqrt(g.r / 0.07) * (0.8 + 0.25 * t.mu);
          const vRoll = Math.min(top, Math.abs(spinRate(t)) * ol * TIP_SURF);
          const want = Math.max(-1, Math.min(1, (vRoll - vd) / 0.5));
          // (barely on its edge, the edge's direction is all but undefined: it drives in gently,
          // so the path curves smoothly instead of kinking when the lean swings through upright)
          const onEdge = FLAT_EDGE_IN > 0 ? Math.min(1, edgeQ / FLAT_EDGE_IN) ** 2 : 1;
          const traction = g.drive * FLAT_GRIP * t.muC * grip * (jTip / t.m) * onEdge;
          const dv = traction * want;
          t.vx += dx * dv; t.vz += dz * dv;
          // (measured against a real top's spin, as the rolling is: TIP_SURF)
          if (dv > 0) addSpin(t, -Math.min(t.s, dv * t.m * ol * g.couple * SPIN_LOSS / (t.I3 * W0 * TIP_SURF)));
          // ...and like a tyre it grips sideways: sliding across its rolling line is held back,
          // so it carves round as the slope turns that line, instead of skidding off straight
          const vl = (t.vx * ox + t.vz * oz) / ol;
          const dl = Math.sign(vl) * Math.min(Math.abs(vl), traction * FLAT_SIDE);
          t.vx -= ox / ol * dl; t.vz -= oz / ol * dl;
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
        const bite = t.dash > 0 || (world.t - t.hitT < SKIRT_BITE_T && t.s > 0.3);
        const j = contact(t, rx, ry, rz, fq.nx, fq.ny, fq.nz, dq, bite ? g.skirtMu ?? 0.2 : 0.2, dt, g.skirtCouple ?? 0.4);
        if (j > 0) {
          t.onSkirt = true;
          const w = spinRate(t);
          addSpin(t, -Math.sign(w) * Math.min(Math.abs(w) * t.I3, j * (g.skirtDrag ?? 0.022) * SPIN_LOSS) / (t.I3 * W0));
          const h = Math.hypot(t.ax, t.az);
          if (h > 0.02) {
            // the spinning edge drives it sideways, the way a leaning flat tip's edge does
            const ex = t.ax / h, ez = t.az / h, sig = S.spin;
            const dv = bite ? (g.skirtDrive ?? 0) * Math.min(j / t.m, G * dt) : 0;
            t.vx += (sig > 0 ? ez : -ez) * dv; t.vz += (sig > 0 ? -ex : ex) * dv;
            if (g.skirtRise) tiltBy(t, -Math.min(Math.asin(Math.min(1, h)), g.skirtRise * Math.min(1, (t.s / 0.4) ** 2) * dt), Math.atan2(-ex, ez));
          }
        }
      }
    }
    // the dash lasts until the top stands up off its skirt again (or DASH_T at most)
    if (t.dash > 0) {
      t.dash = Math.max(0, t.dash - dt);
      if (t.onSkirt) { t.dashOn = true; t.dashOff = 0; }
      else if ((t.dashOff += dt) > (t.dashOn ? 0.4 : 0.8)) t.dash = 0;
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
        const j = contact(t, rx, ry, rz, fq.nx, fq.ny, fq.nz, dq, RIM_MU, dt, 0.5);
        // scraping metal on the floor eats spin fast
        if (j > 0) { const w = spinRate(t); addSpin(t, -Math.sign(w) * Math.min(Math.abs(w) * t.I3, j * 0.03 * SPIN_LOSS / +(globalThis.process?.env?.RIMSCRAPE_K ?? 1)) / (t.I3 * W0)); }
      }
    }
  }

  // --- the face bolt: only touches if the top is lying right over ---
  {
    const cr = 0.17, up = 0.2;
    const ox = t.x + t.ax * up, oy = t.y + t.ay * up, oz = t.z + t.az * up;
    const fo = floorAt(st, ox, oz);
    const dq = (fo.h - (oy - cr)) * fo.ny;
    if (dq > -0.002) contact(t, ox - fo.nx * cr - t.x, oy - fo.ny * cr - t.y, oz - fo.nz * cr - t.z, fo.nx, fo.ny, fo.nz, dq, RIM_MU, dt, 0.5);
  }

  // --- air drag on the spin ---
  // A torque, so it slows a top by torque / I3: the same air costs a heavy, rim-weighted
  // top less spin than a light one. Track wings add weight out from the shaft (inertia),
  // not any real smoothing of the air.
  {
    const w = spinRate(t);
    const air = S.air * 4;
    const dw = (air * w + 0.012) * dt * SPIN_LOSS * (AIR_I3 / t.I3);
    addSpin(t, -Math.min(Math.abs(w), dw) * Math.sign(w) / W0);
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
    if (spinning && t.grounded && NUT_DAMP > 0 && g.kind === 'flat') {
      const sg = kd < 0 ? -1 : 1, kk = Math.min(1, NUT_DAMP * dt * Math.min(1, t.s / 0.35));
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
  t.s = Math.max(0, spinRate(t) / W0);
  t.tilt = Math.acos(Math.max(-1, Math.min(1, t.ay)));

  // --- the end of the spin: it falls onto its rim and stops ---
  if (spinning) {
    // lying on the skirt of a wide tip counts too, more slowly, unless the skirt is one it
    // can rest on and keep spinning (skirtLow): that only ends when the spin is all but gone
    t.rimT = t.onRim ? t.rimT + dt : t.onSkirt && !g.skirtLow ? t.rimT + dt * 0.5 : Math.max(0, t.rimT - dt * 2);
    // a fast top scraping its rim recovers; a slow one lying on its rim is finished
    if (t.s < (g.skirtLow ?? 0.035) || (t.rimT > 1.6 && t.s < RIM_OUT_S) || (t.stagger > 0 && t.onRim && t.rimT > RIM_T_STG && t.s < RIM_S_STG) || t.tilt > 1.3) {
      t.state = 'asleep'; t.endT = world.t; t.endS = t.s;
      world.events.push({ type: 'sleep', top: t });
    }
  }

  // off the floor: nothing touches it, not the tip, a skirt or the rim (a lifted top has no
  // grip, and so no defense, until it lands)
  t.airborne = !t.grounded && !t.onSkirt && !t.onRim;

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
    if (pocket && (vr > POCKET_V || !spinning) && r > st.R - rad * 0.5) {
      if (r > st.R + 0.05) ringOut(world, t, 'pocket');
    } else if (vr > st.hop && spinning) {
      ringOut(world, t, 'over');
    } else {
      t.x = nx * (st.R - rad); t.z = nz * (st.R - rad);
      if (vr > 0) {
        // the wall pushes back at wheel height, a little above the centre of mass: a top
        // that meets it head-on bounces off, one riding round pressed against it stays there
        const j = (vr > WALL_RIDE ? 1.45 : 1) * vr * t.m;
        impulse(t, nx * rad, 0.04, nz * rad, -nx * j, 0, -nz * j);
        if (spinning && vr > WALL_RIDE) addSpin(t, -0.004 * vr / RIM_SURF);
        // the spinning rim grinds along the wall: like a gear on a rack, it drives the top
        // round the wall (the rim's surface moving at a real top's speed, RIM_SURF)
        if (spinning) {
          const tx = -nz, tz = nx; // round the wall, the way the angle grows
          const slip = t.vx * tx + t.vz * tz + S.spin * spinRate(t) * rad * RIM_SURF;
          const jt = Math.min(Math.abs(slip) * t.m, WALL_FRICTION * j) * Math.sign(slip);
          t.vx -= tx * jt / t.m; t.vz -= tz * jt / t.m;
          addSpin(t, -Math.abs(jt) * rad / (t.I3 * W0 * RIM_SURF));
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
  t.vy -= G * dt;
  t.x += t.vx * dt; t.z += t.vz * dt; t.y += t.vy * dt;
  // tumble as it flies
  const k = 1 - Math.exp(-dt * 2.5);
  const hl = Math.hypot(t.ax, t.az) || 1;
  t.ax += (t.ax / hl * 0.9 - t.ax) * k; t.ay += (0.45 - t.ay) * k; t.az += (t.az / hl * 0.9 - t.az) * k;
  const al = Math.hypot(t.ax, t.ay, t.az); t.ax /= al; t.ay /= al; t.az /= al;
  t.tilt = Math.acos(t.ay);
  t.spinAngle += t.stats.spin * -Math.min(t.s * W0, 32) * dt;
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
const TRACK_R = 0.17;
function trackReach(S) {
  let r = TRACK_R;
  for (const e of S.parts.track.extras ?? []) {
    if (e.kind === 'disc' || e.kind === 'boost') r = Math.max(r, e.r);
    else if (e.kind === 'claws') r = Math.max(r, 0.3);
    else if (e.kind === 'wings') r = Math.max(r, 0.32);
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
  const dR = (sig * W * (rimR(S.rim, th + FACE_SPAN) - rimR(S.rim, th - FACE_SPAN))) / (2 * FACE_SPAN);
  const psi = Math.max(-FACE_MAX, Math.min(FACE_MAX, Math.atan2(-dR, R)));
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
  // a much lower top's wheel meets the other top's track
  const hd = A.height - B.height;
  const ea = edgeAt(a, alpha, hd > UNDER), eb = edgeAt(b, alpha + Math.PI, hd < -UNDER);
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
  const cy = hd > UNDER ? b.y + 0.02 : hd < -UNDER ? a.y + 0.02 : (a.y + b.y) / 2;
  const rax = cx - a.x, ray = cy - a.y, raz = cz - a.z;
  const rbx = cx - b.x, rby = cy - b.y, rbz = cz - b.z;
  // a defender's grip on the floor takes up part of a shove
  const defA = Math.min(0.95, A.def + a.tipDef), defB = Math.min(0.95, B.def + b.tipDef);
  // (only so much: in a touch this short the floor can't hold a top back hard; and a top
  // lifted off the floor has nothing to hold on with)
  // (a grippy tip holds on harder: RIM_GRIP)
  const tipGrip = (t) => 1 - RIM_GRIP * Math.max(0, Math.min(1, (t.mu - TIP_GRIP_FROM) / (1 - TIP_GRIP_FROM)));
  const baseA = a.grounded ? Math.max(0.3, (1 - defA * RIM_HOLD) * (1 - a.kb)) : 1;
  const baseB = b.grounded ? Math.max(0.3, (1 - defB * RIM_HOLD) * (1 - b.kb)) : 1;
  const holdA = a.grounded ? Math.max(0.3, baseA * tipGrip(a)) : 1;
  const holdB = b.grounded ? Math.max(0.3, baseB * tipGrip(b)) : 1;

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
  const onTrack = hd > UNDER || hd < -UNDER;
  const vn = bodyX * nx + bodyZ * nz + (onTrack ? 0 : RIM_STRIKE * RIM_SURF * (surfX * nx + surfZ * nz));
  if (vn >= 0) return;
  // rubber (steal: gripping pads) grips and soaks the hit up; a plastic track soaks it all
  const rub = Math.max(A.steal ?? 0, bLive ? B.steal ?? 0 : 0);
  const e = onTrack ? TRACK_E : RIM_E * (1 - 0.7 * rub), mu = onTrack ? TRACK_MU : RIM_FRICTION + 0.6 * rub;
  const kn = kAlong(a, rax, ray, raz, nx, 0, nz, holdA) + kAlong(b, rbx, rby, rbz, nx, 0, nz, holdB);
  let jn = -(1 + e) * vn / kn;
  // no single touch throws a top faster than HIT_CAP: rims can only push so hard
  jn = Math.min(jn, HIT_CAP * Math.min(A.mass / holdA, B.mass / holdB));
  // friction between the rims sliding past each other at full speed, as far as mu jn allows
  const vt = (bodyX + RIM_SURF * surfX) * tx + (bodyZ + RIM_SURF * surfZ) * tz;
  const kt = kAlong(a, rax, ray, raz, tx, 0, tz, holdA) + kAlong(b, rbx, rby, rbz, tx, 0, tz, holdB);
  const jt = Math.max(-mu * jn, Math.min(mu * jn, -vt / kt));
  const Jx = nx * jn + tx * jt, Jz = nz * jn + tz * jt;
  // upper attack: a lower wheel whose striking faces ramp upward turns part of the shove
  // into a lift under the other top (and presses itself down into the floor)
  const under = (lo, hi, L) => (hi.height - lo.height > UNDER ? 0 : L.upper * Math.max(0, Math.min(1, (hi.height - lo.height) / LIFT_SPAN)));
  const Jy = (under(A, B, A) - under(B, A, B)) * jn; // + lifts b
  // b takes +J at its contact, a takes -J
  shove(a, rax, ray, raz, -Jx, -Jy, -Jz, holdA, baseA);
  shove(b, rbx, rby, rbz, Jx, Jy, Jz, holdB, baseB);

  // what the touch did: for the flat tips' recovery drive, the sparks and the sound
  a.hitT = world.t; if (bLive) b.hitT = world.t;
  const strength = Math.hypot(jn, jt);
  if (strength > 0.05 && world.pairCd <= world.t) {
    world.pairCd = world.t + 0.05 / TIME_SCALE;
    a.flash = 1; if (bLive) b.flash = 1;
    const face = Math.max(Math.abs(ea.psi), Math.abs(eb.psi));
    const big = Math.abs(ea.psi) > Math.abs(eb.psi) ? A : B;
    world.events.push({
      type: 'clash', a, b, strength, stole: A.spin !== B.spin && bLive,
      kind: onTrack ? 'glance' : face > 0.5 && jn > 0.4 ? 'smash' : big.barrage > 0.5 ? 'barrage' : 'glance',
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
  const fl = t.l * (1 - lever) * FLOOR_LEVER;
  const Lx = ry * jz - rz * jy + fl * (t.ay * jz), Ly = rz * jx - rx * jz + fl * (t.az * jx - t.ax * jz), Lz = rx * jy - ry * jx - fl * (t.ay * jx);
  // along the spin axis: the spin it gives or takes, as a share of a real top's spin
  const d = Lx * t.ax + Ly * t.ay + Lz * t.az;
  t.Lx += (d / RIM_SURF) * t.ax; t.Ly += (d / RIM_SURF) * t.ay; t.Lz += (d / RIM_SURF) * t.az;
  // across it: tipping the axis over (its level part through knock, which caps and staggers)
  const px = Lx - d * t.ax, py = Ly - d * t.ay, pz = Lz - d * t.az;
  t.Ly += py;
  knock(t, px, pz);
  t.s = Math.max(0, spinRate(t) / W0);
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
  const defA = Math.min(0.95, A.def + a.tipDef), defB = Math.min(0.95, B.def + b.tipDef);
  // a top lifted off the floor has no grip, and so no defense, until it lands
  // An upward ramp from below unweights the top it gets under in the same blow: that
  // share of its grip is gone too (upper attack, below)
  const liftB = underLift(A, B), liftA = bLive ? underLift(B, A) : 0;
  const grip = (t, D, lift) => t.airborne ? 1 : 1 - (1 - (1 - D * 0.45) * (1 - t.kb)) * (1 - lift);
  const holdA = grip(a, defA, liftA), holdB = grip(b, defB, liftB);
  const mA = ma / Math.max(0.3, holdA), mB = mb / Math.max(0.3, holdB);
  // parting speed: a bounce off the approach, or, for tops that meet gently, the spinning
  // rims throwing them apart. A fast strike is a hit and lands as one, and an attacker
  // racing past is grinding, not resting against it: neither is thrown off this way
  const soft = Math.max(0, 1 - Math.hypot(b.vx - a.vx, b.vz - a.vz) / REBOUND_V);
  const part = Math.max((1 + RESTITUTION) * Math.max(0, -vn), bLive ? soft * REBOUND * (a.s * A.radius + b.s * B.radius) * (a.s + b.s) / 2 - Math.max(0, vn) : 0);
  const jBase = Math.max(0, part) * (mA * mB / (mA + mB));
  const hA = strike(A, B, grind * effA);
  const hB = bLive ? strike(B, A, grind * effB) : NO_HIT;
  // a top that arrives fast lands its strike harder than one rubbing past
  const arrive = 0.55 + 0.45 * Math.min(2.4, Math.max(0, -vn) / 2);
  hA.power *= arrive; hA.recoil *= arrive; hB.power *= arrive; hB.recoil *= arrive;

  // each top's strike lands on the other, soaked up by that top's defense and weight; no
  // single hit throws a top faster than HIT_CAP: rims can only push so hard in one touch
  const dvA = Math.min(HIT_CAP, jBase / mA + (hB.power + hA.recoil) * holdA / ma);
  const dvB = Math.min(HIT_CAP, jBase / mB + hA.power * holdB / mb);
  const jA = dvA * ma, jB = dvB * mb;
  a.vx -= nx * dvA; a.vz -= nz * dvA;
  b.vx += nx * dvB; b.vz += nz * dvB;
  // upper attack: a lower wheel whose striking faces ramp upward (`upper`) turns that share
  // of its shove into a lift under the other top, and presses itself into the floor
  // the lift lands at the near edge of the other's rim, so it also tips that top away
  if (liftB > 0) {
    const jy = liftB * dvB * LIFT_K;
    b.vy += jy; a.vy -= jy * 0.3;
    knock(b, nz * B.radius * jy * mb * LIFT_TIP, -nx * B.radius * jy * mb * LIFT_TIP);
  }
  if (liftA > 0) {
    const jy = liftA * dvA * LIFT_K;
    a.vy += jy; b.vy -= jy * 0.3;
    knock(a, -nz * A.radius * jy * ma * LIFT_TIP, nx * A.radius * jy * ma * LIFT_TIP);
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
  const rub = 1 + REBOUND_GRIND * soft;
  // opposite spins: two round rims mesh like gears rather than grind, so both lose less
  const mesh = bLive && A.spin !== B.spin ? 1 - MESH_SAVE * Math.min(A.smooth, B.smooth) : 1;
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
    const gA = A.steal + ABSORB_ROUND * A.smooth, gB = B.steal + ABSORB_ROUND * B.smooth;
    const grip = 0.5 * (gA + gB) + 0.1;
    const slip = a.s * A.radius - b.s * B.radius; // how much faster a's edge runs than b's
    const dL = ABSORB * grip * slip * eff * rub;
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
    const k = (KNOCK + KNOCK_SMASH * (h.caught ? h.smash : 0.2 * h.smash)) * (1 - 0.5 * smooth);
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
  world.pairCd = world.t + (0.11 - 0.075 * Math.max(A.barrage, bLive ? B.barrage : 0)) / TIME_SCALE;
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
export function knock(t, dLx, dLz) {
  if (t.geo.kind === 'ball') { dLx *= BALL_STEADY; dLz *= BALL_STEADY; }
  let kick = Math.hypot(dLx, dLz) / (t.I3 * W0 * Math.max(t.s, 0.05));
  // no one hit flips a top that still has plenty of spin
  const most = KICK_MAX + KICK_LOW * (1 - gauge(t));
  if (kick > most) { dLx *= most / kick; dLz *= most / kick; kick = most; }
  t.Lx += dLx; t.Lz += dLz;
  if (kick > STAGGER_MIN) {
    t.stagger = Math.max(t.stagger || 0, Math.min(STAGGER_MAX, (kick - STAGGER_MIN) * STAGGER_K));
    // a wide skirt (Wide Defense) bites the floor as it goes over: a dash
    if (t.geo.skirt) { t.dash = DASH_T; t.dashOn = false; t.dashOff = 0; }
  }
}

const NO_HIT = { power: 0, recoil: 0, drain: 0, caught: false, smash: 0, barrage: 0 };
const STRIKE = 2.9;
// One top's rim striking the other's. Deep, sheer protrusions catch the other rim and land
// a smash; many small protrusions chip away in a barrage; a smooth rim makes protrusions
// slide off it. The striker's weight is behind every hit.
function strike(A, B, g) {
  const catchP = 0.1 + 0.85 * A.smash * (1 - 0.95 * B.smooth);
  const caught = Math.random() < catchP;
  const base = g * A.mass * (0.35 + A.atk);
  let power = caught ? base * (1 + 4.5 * A.smash * (1 - 0.7 * B.smooth)) : base * 0.45 * (1 - 0.5 * B.smooth);
  power *= (1 - 0.5 * A.barrage) * STRIKE;
  // rubber or plastic at either rim gives and damps the blow, whichever side it's on
  power *= (1 - RIM_DAMP * (A.soft ?? 0)) * (1 - RIM_DAMP * (B.soft ?? 0));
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
    if (Math.abs(a.s - b.s) < 0.02) return { winner: null, finish: 'draw', points: 0 };
    const winner = a.s > b.s ? a : b;
    return { winner, loser: winner === a ? b : a, finish: 'decision', points: 1 };
  }
  return null;
}
