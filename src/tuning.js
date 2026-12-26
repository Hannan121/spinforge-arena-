// Every number that tunes the physics, in one place, for people and agents.
//
// How to use it:
//  - Change a value here and the game (src/physics.js) uses it. Nothing else needs editing.
//  - In the Node scripts every value can also be overridden for one run from the environment,
//    by its own name: `TIP_GYRO=2 node scripts/physics/flatpath.mjs classic f`. The browser
//    game ignores the environment and uses the values written here.
//  - Before and after a change, run the scripts named next to it (docs/physics/05 lists them
//    all, and docs/physics/07-tuning.md is the reference for every value below, with what it
//    was measured against and what moving it does).
//  - In the game, the hidden developer panel (src/devtools.js: tap the title logo or the
//    "Paused" heading five times, then the developer password) edits every value live, on
//    that device only. Its "Copy changes" JSON goes back in here with
//    `node scripts/apply-tuning.mjs changes.json`.
//  - Adding a value: define it here with tune('NAME', value, 'its name in plain words') under its group, and read it in
//    src/physics.js as P.NAME (not a plain import), so the panel can change it live. Its
//    comment lines above become the panel's help text.
//  - Units: "physics seconds" run TIME_SCALE times faster than the clock the player sees.
//    Spin `s` is a share of W0. Lengths are world units (a stadium's radius R is 6).
//
// What is NOT here: each part's own numbers (tips, wheels, tracks... in src/content/), which
// belong to part design, and each stadium's shape (src/content/stadiums.js).

const env = globalThis.process?.env ?? {};
// The live values. src/physics.js reads every value through P (P.G, P.TIP_GYRO...), so the
// in-game developer panel (src/devtools.js) can change them while the game runs. The named
// exports below are the values as the game started, for scripts and docs.
export const P = {};
export const DEFAULTS = {}; // each value as written in this file
export const SECTIONS = []; // [{ title, names }], in this file's order, for the developer panel
export const LABELS = {}; // each value's name in plain words (the developer panel shows it)
let section = null;
const group = (title) => { section = { title, names: [] }; SECTIONS.push(section); };
// a value, unless the environment (Node only) names a number for it
const tune = (name, value, label) => {
  DEFAULTS[name] = value;
  if (label) LABELS[name] = label;
  section?.names.push(name);
  const v = env[name];
  let n = value;
  if (v !== undefined && v !== '') {
    n = Number(v);
    if (!Number.isFinite(n)) throw new Error(`tuning: ${name}=${v} is not a number`);
  }
  P[name] = n;
  return n;
};
// Change one live value (the developer panel). Values that the physics reads each step take
// effect at once; those read when a top is made or launched (its body, the launch) next round.
export function setParam(name, value) {
  if (!(name in DEFAULTS)) return false;
  P[name] = value;
  if (name === 'TIME_SCALE' || name === 'SPIN_DRAIN') P.SPIN_LOSS = P.SPIN_DRAIN / P.TIME_SCALE;
  return true;
}

// ---------- clocks, gravity, spin ----------
group('Clocks, gravity, spin');
export const G = tune('G', 18, 'Gravity strength'); // gravity, world units / physics s^2
export const W0 = tune('W0', 60, 'Full-power spin rate (rad/s)'); // rad/s (physics time) of a full-power rip; s is spin / W0
export const SUB = tune('SUB', 1 / 480, 'Physics step length (s)'); // physics substep (physics s)
// The stadium is drawn far bigger than a real one, so real gravity would read as slow motion:
// physics runs this much faster than the clock. At 4 a free orbit of the bowl takes about as
// long as a real one and a rubber flat laps the rim in under a second (docs/physics/02).
// Changing it invalidates most calibration (docs/physics/06, lesson 11).
export const TIME_SCALE = tune('TIME_SCALE', 4, 'Game speed vs real time');
// Spin drain: every spin loss that runs per second (scrub, air, drive, rim, stagger) is
// multiplied by this. Alone in a real stadium, stamina tops spin 2-3 minutes, a rubber flat
// about a minute, balls in between (scripts/physics/solo.mjs). Hits are not scaled by it.
export const SPIN_DRAIN = tune('SPIN_DRAIN', 0.55, 'Spin drain: all per-second spin losses ×');
export const SPIN_LOSS = SPIN_DRAIN / TIME_SCALE; // per-second spin losses, per physics second (follows both)
P.SPIN_LOSS = SPIN_LOSS;

// ---------- the top's body (from the parts) ----------
group("The top's body");
export const TRACK_H_K = tune('TRACK_H_K', 0.0028, 'Track height to world size'); // world units per tenth of a mm of track
export const COM_ABOVE_TRACK = tune('COM_ABOVE_TRACK', 0.04, 'Centre of gravity height above the track'); // centre of mass above the track top
// tilt inertia I1 = I1_SPIN_SHARE * I3 + m * I1_MASS (a flat, disc-like body); sets sCrit
export const I1_SPIN_SHARE = tune('I1_SPIN_SHARE', 0.5, 'Tilt inertia: share of spin inertia'), I1_MASS = tune('I1_MASS', 0.012, 'Tilt inertia: share from mass');
// the tip's sliding friction, when its contact gives no `slide`: MU_SLIDE_BASE + MU_SLIDE_K * mu
export const MU_SLIDE_BASE = tune('MU_SLIDE_BASE', 0.15, 'Tip sliding friction: base'), MU_SLIDE_K = tune('MU_SLIDE_K', 0.8, 'Tip sliding friction: per grip');
// air drag is a torque: a top with this spin inertia (a typical ~50 g top) loses the
// reference amount; lighter or more inward-weighted tops lose more, heavier less
export const AIR_I3 = tune('AIR_I3', 0.21, 'Air drag: reference top weight');
export const AIR_K = tune('AIR_K', 4, 'Air drag: growth with spin'); // a part's `air` rating times this: drag growing with spin
export const AIR_BASE = tune('AIR_BASE', 0.012, 'Air drag: steady part'); // drag that doesn't depend on spin

// ---------- launch ----------
group('Launch');
export const MAX_BANK = tune('MAX_BANK', 0.45, 'Lean of a fully banked launch (radians)'); // radians of lean at a fully banked launch (26°)
// The push: in a real launch the launcher is pushed along the launch direction as the cord is
// ripped, PUSH_CM_MIN (at no power) to PUSH_CM_MAX (full power) centimetres over PUSH_TIME
// seconds, and the top leaves it at that speed (15 cm in 0.4 s: 0.375 m/s; at 0.2 s, 0.75
// m/s, banked balls slammed into the wall leaning and fell within seconds). A bank adds
// PUSH_BANK of that per unit of bank (0: a tilt doesn't throw harder). PERFECT_V for a perfect rip.
export const PUSH_CM_MIN = tune('PUSH_CM_MIN', 7, 'Launch push at no power (cm)'), PUSH_CM_MAX = tune('PUSH_CM_MAX', 15, 'Launch push at full power (cm)');
export const PUSH_TIME = tune('PUSH_TIME', 0.4, 'Launch push: time the launcher takes (s)'), PUSH_BANK = tune('PUSH_BANK', 0, 'Launch push: extra per unit of bank');
export const PERFECT_V = tune('PERFECT_V', 1.06, 'Perfect rip: throw speed bonus');
// spin = (LAUNCH_S + LAUNCH_S_POWER * power) * (1 - LAUNCH_S_BANK * |bank|), times PERFECT_S
export const LAUNCH_S = tune('LAUNCH_S', 0.62, 'Launch spin at zero power'), LAUNCH_S_POWER = tune('LAUNCH_S_POWER', 0.38, 'Launch spin added by power');
export const LAUNCH_S_BANK = tune('LAUNCH_S_BANK', 0.1, 'Spin lost by banking'), PERFECT_S = tune('PERFECT_S', 1.08, 'Perfect rip: spin bonus');

// ---------- real surface speed (the game's tops spin 3.5-6x too slowly for their size) ----------
group('Real surface speed');
// Where a spinning surface rubs something, friction feels a real top's surface speed, and any
// spin given or taken there is that much smaller a share of a real top's spin.
// TIP_SURF: tips rolling and driving. In a bowl a round tip's rolling push is a fixed share of
// the speed a circle needs; above 1 tops climb out. 3.5 keeps Wide Ball just under 1.
export const TIP_SURF = tune('TIP_SURF', 3.5, 'Real-spin factor at the tip');
// the spinning patch softening sliding friction (Contensou) for round tips; set on its own
// because the patch sizes in content/tips.js are rough
export const TIP_PATCH_SURF = tune('TIP_PATCH_SURF', 8, 'Real-spin factor: tip patch glide');
// rims rubbing each other or the wall: one hit costs a few percent of spin, not half
export const RIM_SURF = tune('RIM_SURF', 6, 'Real-spin factor at the rims');

// ---------- the tip on the floor ----------
group('The tip on the floor');
export const PATCH_SCRUB = tune('PATCH_SCRUB', 0.1, 'Tip scrub: spin lost to the floor'); // share of the patch's scrub reaching the spin
export const SCRUB_TILT = tune('SCRUB_TILT', 2, 'Tip scrub: extra when leaning'); // scrub grows by (1 + SCRUB_TILT * tilt in rad)
// a flat face's scrub and spin drag, times this: its stamina dial. Flats that slow down as their
// spin goes (FLAT_TOP_S) save the spin racing cost them, and lived 1.5-2x longer; at 2 their
// solo lives match v1.3's again (scripts/physics/life.mjs, Classic and Pro). At FLAT_TOP 7.5,
// 0.65 put Flat at about 100 s and Rubber Flat at 64-70 s, the real solo times (solo.mjs). Settled
// flats (SETTLE_*) circle calmly instead of tearing round in rosettes and spent less: 0.85 brings
// them back (Flat about 100 s, Rubber Flat about 75 s)
export const FLAT_SCRUB = tune('FLAT_SCRUB', 0.85, 'Flat tips: spin loss (stamina)');
// ...and round tips' and points' (a wide ball scrubs much more than a fine point, by its patch)
export const ROUND_SCRUB = tune('ROUND_SCRUB', 1.4, 'Round tips: spin loss (stamina)'); // 1.4: stamina tops about 3 min alone (owner, lesson 82)
// rising (rise()): the friction torque that stands a top back up, RISE_K * stab^3 * rise * N * l,
// fading out below RISE_FADE_S of spin (when a real top starts to wobble)
export const RISE_K = tune('RISE_K', 0.13, 'Righting strength (all tips)'), RISE_FADE_S = tune('RISE_FADE_S', 0.35, 'Righting fades below this spin');
// a flat face's righting, at FLAT_RISE times its tip's own `rise`. At 8 an upright-launched
// flat stays near plumb and keeps its orbit all its life; at 12+ a banked one loses its lean
// (and its flower) at once; at 4 the upright orbit still broke at half spin
// round tips (ball, wide ball) right themselves toward plumb at BALL_RISE times their tip's `rise`
export const BALL_RISE = tune('BALL_RISE', 2, 'Ball tips: righting strength');
// a leaning ball rolls the top along as a flat's edge does, BALL_DRIVE as hard (a flat's `drive`
// is 0.3-1) and up to BALL_TOP of a Flat's speed, fully from a lean of BALL_LEAN_FULL (rad)
// At 0 a banked ball only spiralled into the middle; at 0.6 a hard bank along the bowl tipped
// it over in 3 s; at 0.45 a banked ball runs slower, rounder flowers than a flat, or orbits,
// and an upright one still settles in the middle
export const BALL_DRIVE = tune('BALL_DRIVE', 0.45, 'Ball tips: rolling drive (0: none)'), BALL_TOP = tune('BALL_TOP', 0.6, 'Ball tips: top speed (share of a Flat)'), BALL_LEAN_FULL = tune('BALL_LEAN_FULL', 0.2, 'Ball tips: lean for full drive (rad)');
export const BALL_LEAN_MAX = tune('BALL_LEAN_MAX', 2, 'Ball tips: no drive past this many BALL_LEAN_FULL of lean'), BALL_CIRCLE = tune('BALL_CIRCLE', 0.5, 'Ball tips: share of a circle memory kept');
export const FLAT_RISE = tune('FLAT_RISE', 8, 'Flat tips: righting strength');
// ...toward this blend of plumb (1) and the floor's normal under it (0). Toward the normal, a
// flat orbiting on the slope leans into the bowl, and that lean flips its drive once it drifts
// into the flat middle: the orbit broke into petals at half spin (docs/physics/06, lesson 25)
export const FLAT_RISE_PLUMB = tune('FLAT_RISE_PLUMB', 1, 'Flat tips: right toward upright (1) or the floor (0)');
// 1: a flat edge's contact slips at a real top's surface speed (TIP_SURF); 0: at the game's.
// At 0 flats trip over their own edge (docs/physics/06, lesson 1)
export const FLAT_ROLL = tune('FLAT_ROLL', 1, 'Flat edge rolls at real speed (1 on, 0 off)');

// ---------- flat tips: the edge is a wheel ----------
group('Flat tips: the edge is a wheel');
// traction = drive * FLAT_GRIP * mu * normal impulse / m (content/tips.js has each drive)
export const FLAT_GRIP = tune('FLAT_GRIP', 2.5, 'Flat tips: drive grip');
// rolling speed cap (units / physics s) for a Flat; each flat scales it by driveTo / FLAT_DRIVE_TO,
// sqrt(face radius / FLAT_REF_R) and (FLAT_TOP_MU + FLAT_TOP_MU_K * mu). At 4.6 attackers hit a
// stamina top in the centre at 0.8-1.1 m/s and never rang it out; real rubber flats lap the wall
// at 1.3-1.6 laps a second (02, V2), 7.5 reaches that
// share of the spin the drive's push costs it (traction x lever): a calibration dial, left at 1
export const DRIVE_COST = tune('DRIVE_COST', 1, 'Flat tips: spin the drive costs (share)');
export const FLAT_TOP = tune('FLAT_TOP', 7.5, 'Flat tips: top speed');
export const FLAT_DRIVE_TO = tune('FLAT_DRIVE_TO', 0.7, 'Flat tips: reference drive speed'), FLAT_REF_R = tune('FLAT_REF_R', 0.07, 'Flat tips: reference face size');
export const FLAT_TOP_MU = tune('FLAT_TOP_MU', 0.8, 'Flat tips: top speed base'), FLAT_TOP_MU_K = tune('FLAT_TOP_MU_K', 0.25, 'Flat tips: top speed from grip');
// a real edge's rolling speed follows its spin: below FLAT_TOP_S of spin the cap falls in
// proportion (0: a fixed cap, as in v1.3). So a flat slows down as its spin goes, its orbit
// shrinking inward. At 0.6 (full speed longer) attack hit harder but the upright orbit broke
// into petals again at half spin
export const FLAT_TOP_S = tune('FLAT_TOP_S', 0.9, 'Flat tips: slow down below this spin');
// ...as (spin / FLAT_TOP_S) ^ FLAT_TOP_POW: above 1, a tired flat slows sooner while a fresh one
// keeps its speed. At 1 the faster flats crashed into the Pro wall at half spin and fell (12 of
// 36 Rubber Flat launches); 1.5 stopped all but 1, but tired attackers stopped beating stamina tops
export const FLAT_TOP_POW = tune('FLAT_TOP_POW', 1.25, 'Flat tips: how fast they slow as spin falls');
// the drive pushes in full once it is this far short of (or over) its rolling speed
export const FLAT_WANT_V = tune('FLAT_WANT_V', 0.5, 'Flat tips: drive response');
// sideways grip across the rolling line, as a share of traction (low: it carves smooth arcs)
export const FLAT_SIDE = tune('FLAT_SIDE', 0.15, 'Flat tips: sideways grip');
// the drive fades in as the tip comes onto its edge, fully at this share of the way (0: always)
export const FLAT_EDGE_IN = tune('FLAT_EDGE_IN', 0.35, 'Flat tips: edge needed for full drive');
// TIP_GYRO: a flat edge's friction tips a real top's angular momentum, several times these
// tops', so its tipping torque is divided by 1 + (TIP_GYRO - 1) * min(1, (r / FLAT_REF_R)^2):
// in full for a Flat-wide face, about 2 for Semi-Flat. Without it every launch ran the same
// flower; at 5-6 for every flat they toppled on the Pro wall (and one Extreme Flat stalled at
// constant spin: docs/physics/06); at 3.5 for every width Semi-Flat toppled there.
// Checked by scripts/physics/lifepath.mjs, flatpath.mjs, life.mjs, settle.mjs (Classic and Pro).
export const TIP_GYRO = tune('TIP_GYRO', 3.5, 'Flat tips: gyroscope stiffness');
// ...and more for a grippier face, whose edge friction tips it harder: times
// (tip's sliding friction / Flat's, FLAT_REF_MU) ^ TIP_GYRO_MU: Rubber Flat gets about 6.
// At 0 Rubber Flat curled in small loops and reversed its orbit; at 3 it died in Pro
export const TIP_GYRO_MU = tune('TIP_GYRO_MU', 2, 'Flat tips: extra stiffness for grippy faces'), FLAT_REF_MU = tune('FLAT_REF_MU', 0.646, 'Flat tips: reference grip');
// TIP_GYRO_N: the same for the floor's push on a flat's tip, whose torque is what precesses
// its lean (1: as in the game's own gyroscope). Real precession is several times slower, but
// at 2-3 nothing improved and at 6 the flower turned into loops round an off-centre point
export const TIP_GYRO_N = tune('TIP_GYRO_N', 1, 'Flat tips: precession slowness');
// NUT_DAMP: a flat's nutation dies at this rate (per physics s, fading below RISE_FADE_S of
// spin) without adding spin. Without it, a 13-17° wobble swung the edge's drive round
// many times a second. Round tips don't get it: their stamina was tuned with the wobble.
export const NUT_DAMP = tune('NUT_DAMP', 20, 'Flat tips: wobble damping');
// ...and this share of it for round tips and points: a ball's wobble lets its tip's friction
// drain its spin (Wide Ball lost 0.33 of its spin that way in 30 s, more than scrub and air)
export const NUT_DAMP_ROUND = tune('NUT_DAMP_ROUND', 0.03, 'Round tips: wobble damping (share of flats\')');

// ---------- launcher memory (flat tips) ----------
group('Launcher memory (flat tips)');
// A declared rule on top of the physics, because the physics alone didn't make the launch
// decide the pattern (docs/physics/06, lesson 38): for a while after launch, a flat's edge
// drive keeps the path its throw set up. A banked throw at the centre runs flower petals (the
// harder the bank, the stronger); a banked throw along the bowl circles. 0 turns it off.
export const LAUNCH_MEMORY = tune('LAUNCH_MEMORY', 1, 'Launcher memory: strength (0 = pure physics)');
export const MEMORY_TIME = tune('MEMORY_TIME', 15, 'Launcher memory: how long it lasts (s, fades)');
export const FLOWER_STEER = tune('FLOWER_STEER', 0.5, 'Launcher memory: flower, keep running through the centre');
export const FLOWER_DAMP = tune('FLOWER_DAMP', 5, 'Launcher memory: flower, how fast circling motion dies (per s)');
// FLOWER_SWIRL: at 0 every pass ran the same line through the middle (a flower in one place,
// curling into loops); at 0.4 it still bunched; at 0.8 the petals sweep round the bowl
// (scripts/physics/pathsvg.mjs, AIMS=all BAND=4)
export const FLOWER_SWIRL = tune('FLOWER_SWIRL', 0.8, 'Launcher memory: flower, how fast its petals turn round the bowl (rad/s)');
export const FLOWER_TOP = tune('FLOWER_TOP', 1, 'Launcher memory: flower, top speed (share)');
export const FLOWER_OUT = tune('FLOWER_OUT', 0, 'Launcher memory: flower, drive on the way out (share)');
export const CIRCLE_STEER = tune('CIRCLE_STEER', 1, 'Launcher memory: circle, keep driving round the bowl');
export const CIRCLE_MAX_R = tune('CIRCLE_MAX_R', 0.8, 'Launcher memory: circle, widest radius it holds (share of R)');
export const CIRCLE_IN = tune('CIRCLE_IN', 0, 'Launcher memory: circle, most it steers inward');
export const CIRCLE_HOLD = tune('CIRCLE_HOLD', 0.15, 'Launcher memory: circle, steer back within this share of R');
// Settling: once the memory fades (and with no memory at all, an upright launch) the edge drive
// rounds the path off: SETTLE_STEER of its direction turns to round the bowl the way it goes,
// and SETTLE_DAMP per physics second of its motion in and out dies, so it circles and spirals
// in as its spin falls instead of running rosettes (lesson 81). Off for SETTLE_HIT_T after a hit.
export const SETTLE_STEER = tune('SETTLE_STEER', 0.6, 'Settling: share of the drive turned round the bowl');
export const SETTLE_DAMP = tune('SETTLE_DAMP', 2, 'Settling: motion in and out dies at this rate (per s)');
export const SETTLE_BANK = tune('SETTLE_BANK', 0.6, 'Settling: waits in full for a launch banked this far (share)');
export const SETTLE_HIT_T = tune('SETTLE_HIT_T', 1, 'Settling: off for this long after a hit (s)');
export const MEMORY_PITCH = tune('MEMORY_PITCH', 1, 'Launcher memory: share for a forward-lean bank');

// ---------- knocks and staggers ----------
group('Knocks and staggers');
// the most one hit can throw the spin axis over (rad): KICK_MAX at full spin, plus KICK_LOW
// more as the gauge empties
export const KICK_MAX = tune('KICK_MAX', 0.12, 'Most tilt one hit gives (full spin)'), KICK_LOW = tune('KICK_LOW', 0.25, 'Extra tilt per hit as spin runs low');
// a kick past STAGGER_MIN staggers the top for (kick - STAGGER_MIN) * STAGGER_K physics s (at
// most STAGGER_MAX): its tip keeps STAGGER_GRIP of its grip and STAGGER_RISE of its rising,
// and the wobble costs STAGGER_DRAIN of spin a second
export const STAGGER_MIN = tune('STAGGER_MIN', 0.05, 'Tilt that starts a stagger'), STAGGER_K = tune('STAGGER_K', 8, 'Stagger length per tilt'), STAGGER_MAX = tune('STAGGER_MAX', 2.4, 'Longest stagger');
export const STAGGER_GRIP = tune('STAGGER_GRIP', 0.75, 'Grip kept while staggered'), STAGGER_RISE = tune('STAGGER_RISE', 0.1, 'Righting kept while staggered'), STAGGER_DRAIN = tune('STAGGER_DRAIN', 0.02, 'Spin lost while staggered');
// while staggered below SAG_S of spin, it sags lower, at up to SAG * sin(lean) rad a second
export const SAG = tune('SAG', 3.7, 'Sag while staggered at low spin'), SAG_S = tune('SAG_S', 0.5, 'Sag starts below this spin');
// a ball tip rolls with a knock and stands back up: it feels BALL_STEADY of any knock
export const BALL_STEADY = tune('BALL_STEADY', 0.5, 'Ball tips: share of a knock felt');
// a ball race on the track (GB145) is an automatic balancer: a knock tips it over this much less
export const BALANCER = tune('BALANCER', 0.3, 'Ball-race track (GB145): knock reduction');
// free steel balls in the wheel (Gimbal 4D, Free Mode): they roll to cancel a wobble (BALANCER, as a
// ball race does) and, sliding along their slots as a hit lands, soak up this share of its bounce
// (a dead-blow hammer's shot). Series 5, lesson 65
export const BALLS_SOAK = tune('BALLS_SOAK', 0.35, 'Free balls in the wheel (Gimbal 4D Free): bounce soaked up');

// ---------- the end of a spin ----------
group('The end of a spin');
// lying on its rim: out after RIM_OUT_T s below RIM_OUT_S of spin, or, while staggered, after
// RIM_T_STG s below RIM_S_STG; any top leaning past FALL_TILT (rad) has fallen
export const RIM_OUT_T = tune('RIM_OUT_T', 1.6, 'Time lying on its rim before out'), RIM_OUT_S = tune('RIM_OUT_S', 0.3, 'Out when lying on rim below this spin');
export const RIM_T_STG = tune('RIM_T_STG', 0.8, 'Staggered: time on rim before out'), RIM_S_STG = tune('RIM_S_STG', 0.45, 'Staggered: out below this spin');
export const FALL_TILT = tune('FALL_TILT', 1.3, 'Fallen when leaning past (radians)');
// the last of the spin: below WOBBLE_S its axis cones round plumb, up to WOBBLE_MAX (rad) at
// the end, turning WOBBLE_TURN rad/s: a real top's dying wobble, its tip circling under it
export const WOBBLE_S = tune('WOBBLE_S', 0.09, 'Dying wobble: starts below this spin');
export const WOBBLE_MAX = tune('WOBBLE_MAX', 0.1, 'Dying wobble: widest cone at the end (rad)');
export const WOBBLE_TURN = tune('WOBBLE_TURN', 9, 'Dying wobble: how fast the axis cones round (rad/s)');
export const RIM_MU = tune('RIM_MU', 0.32, 'Rim on floor: friction'); // the wheel's rim on the floor
export const RIM_SCRAPE = tune('RIM_SCRAPE', 0.03, 'Rim on floor: spin lost'); // spin the rim scraping the floor takes

// ---------- walls and pockets (each stadium's shape is in content/stadiums.js) ----------
group('Walls and pockets');
export const WALL_FRICTION = tune('WALL_FRICTION', 0.02, 'Wall: grinding friction'); // rim grinding along the wall
// slower than this outward (units / physics s), a top riding round the wall is held there, not
// bounced (else it would be charged for a wall hit every substep: lesson 7)
export const WALL_RIDE = tune('WALL_RIDE', 3, 'Wall: speed below which a top rides it');
export const WALL_BOUNCE = tune('WALL_BOUNCE', 1.45, 'Wall: bounce strength'); // wall impulse factor for a real hit (e 0.45)
export const GEAR_RAIL = tune('GEAR_RAIL', 8, 'Wall: a gear tip meshing with a stadium gear rail drives this many times harder');
export const WALL_BUMP_SPIN = tune('WALL_BUMP_SPIN', 0.004, 'Wall: spin lost per hit'); // spin a wall hit takes per unit speed (÷ RIM_SURF)
export const POCKET_V = tune('POCKET_V', 3, 'Pocket: speed needed to leave'); // how fast a top must head out to leave by a pocket

// ---------- Wide Defense's skirt ----------
group("Wide Defense's skirt");
export const DASH_T = tune('DASH_T', 3, 'Wide Defense: longest dash'); // longest dash after a hit (physics s)
// a skid ring or disc low on a track (Series 3.2, extras { kind: 'skid' }): leaning far enough,
// it touches down before the wheel's rim. A fixed disc scrapes and bites; a free ring turns with
// the floor and props the top up for almost nothing
export const SKID_MU = tune('SKID_MU', 0.45, 'Skid disc: friction on the floor');
export const SKID_DRAG = tune('SKID_DRAG', 0.02, 'Skid disc: spin it scrapes off');
export const SKID_DRIVE = tune('SKID_DRIVE', 0.25, 'Skid disc: lurch its spinning edge gives');
export const SKID_FREE_MU = tune('SKID_FREE_MU', 0.12, 'Free skid ring: friction on the floor');
export const SKID_FREE_DRAG = tune('SKID_FREE_DRAG', 0.0006, 'Free skid ring: spin it costs');
export const SKID_RISE = tune('SKID_RISE', 0.3, 'Skid ring or disc: how fast it props the top up');
// resting on a free skid ring it keeps turning, as on a free saucer (Eternal Wide Defense's skirtLow, skirtOut)
export const SKID_FREE_LOW = tune('SKID_FREE_LOW', 0.025, 'Free skid ring: lowest spin it stays up at'), SKID_FREE_OUT = tune('SKID_FREE_OUT', 0.27, 'Free skid ring: out lying on it below this spin');
export const SKIRT_SURF = tune('SKIRT_SURF', 0.3, 'Wide Defense: share of the saucer rim\'s speed that rolls it when not biting');
// The tyre (lesson 83): a saucer's bite goes with the share of the top's weight on it
export const TYRE_FROM = tune('TYRE_FROM', 0.15, 'Wide Defense tyre: weight share on the saucer where it starts to bite');
export const TYRE_FULL = tune('TYRE_FULL', 1, 'Wide Defense tyre: weight share for a full bite (a dash)');
export const TYRE_MAX = tune('TYRE_MAX', 0.6, 'Wide Defense tyre: strongest bite from leaning alone (a hard hit bites in full)');
export const TYRE_V = tune('TYRE_V', 1, 'Wide Defense tyre: fastest a leaning bite drives it (world units/s)');
export const TYRE_MU = tune('TYRE_MU', 1, 'Wide Defense tyre: saucer grip needed (a free saucer slips)');
export const TYRE_DRIVE = tune('TYRE_DRIVE', 2, 'Wide Defense tyre: drive (times skirtDrive)');
export const TYRE_RISE = tune('TYRE_RISE', 1, 'Wide Defense tyre: how fast it stands up off the saucer (times skirtRise)');
export const SKIRT_BITE_T = tune('SKIRT_BITE_T', 0.35, 'Wide Defense: skirt bite time after a hit'); // after a touch, a landing skirt bites this long

// ---------- collisions: the impulse model (collideImpulse, the default) ----------
group('Collisions: the impulse model');
export const RIM_E = tune('RIM_E', 0.35, 'Hits: bounciness of metal rims'); // restitution of metal rims meeting head-on
export const RIM_FRICTION = tune('RIM_FRICTION', 0.25, 'Hits: rim-on-rim friction'); // metal on metal, rims sliding past
export const OPP_RIM_MU = tune('OPP_RIM_MU', 0.5, 'Hits: share of rim friction between opposite-spin metal rims (rubber grips in full)');
// Rubber evens out spin with an opposite spinner (owner, lesson 86): each touch closes RUBBER_EVEN
// x steal of the gap between the rims' surface speeds (in full for a touch changing a top's speed by
// RUBBER_EVEN_V or more), so a weak launch catches up within a few touches; neither gains past even
export const RUBBER_EVEN = tune('RUBBER_EVEN', 0.2, 'Hits: rubber evens spin with an opposite spinner (share per touch)');
export const RUBBER_EVEN_V = tune('RUBBER_EVEN_V', 0.3, 'Hits: rubber evening, full for a touch this hard (speed change)');
// No timer (owner, 26 Dec): a match runs until one top stops or leaves the stadium. MATCH_LIMIT
// above 0 brings back a time limit, judged by JUDGE_L; at 0 only a hidden backstop of MATCH_BACKSTOP
// seconds remains, far past any top's spin (about 3.5 min at most), so a stuck simulation still ends
export const MATCH_LIMIT = tune('MATCH_LIMIT', 0, 'Match: time limit (s); 0 = none, until a top stops');
export const MATCH_BACKSTOP = 900;
export const JUDGE_L = tune('JUDGE_L', 1, 'Time limit: judge by spin stored (1: rate x spin inertia) or by spin rate (0)');
// only this share of the rims' real surface speed along the normal becomes a shove (rims flex,
// faces only clip). Calibrated so hard hits match the old model's count and size (lesson 9)
export const RIM_STRIKE = tune('RIM_STRIKE', 0.03, 'Hits: share of rim speed that shoves');
// a bite (lesson 67): where two sheer faces leaning the same way lock together (a blade meeting
// a hook), the strike share is RIM_STRIKE * (1 + HOOK_BITE * bite), bite 0..1 from the shallower
// of the two faces. Hooks on a defender or stamina wheel let a smash attacker ring it out
export const HOOK_BITE = tune('HOOK_BITE', 8, 'Hits: extra strike where two sheer faces lock (a hook bites)');
export const HOOK_BITE_POW = tune('HOOK_BITE_POW', 3, 'Hits: how much steeper a face must be to bite (1: any steep step; 3: only deep sheer hooks)');
export const STRIKE_FACE = tune('STRIKE_FACE', 8, 'Hits: extra strike from a sheer face at the contact (recoil)'), STRIKE_FACE_POW = tune('STRIKE_FACE_POW', 3, 'Hits: how sheer a face must be to add strike');
export const STRIKE_FACE_ATK = tune('STRIKE_FACE_ATK', 1, 'Hits: sheer-face strike weighted by its wheel attack rating (0 none, 1 fully)');
export const STRIKE_ATK = tune('STRIKE_ATK', 0, 'Hits: extra strike from the attack rating (to compare with STRIKE_FACE)');
// a defender's grip (def) takes up this much of a shove: hold = (1 - def * RIM_HOLD) * (1 - kb)
export const RIM_HOLD = tune('RIM_HOLD', 0.45, 'Hits: defense grip absorbs this much');
export const HOLD_DEF = tune('HOLD_DEF', 1, 'Hits: share of part defense ratings that grips the floor');
export const HOLD_MIN = tune('HOLD_MIN', 0.3, 'Hits: least a top can be held'); // a touch is too short for the floor to hold more
export const DEF_MAX = tune('DEF_MAX', 0.95, 'Hits: most defense allowed'); // the most a part's defense adds up to
// a grippy tip holds the floor through a touch: the hold drops by up to RIM_GRIP, from nothing
// at tip friction TIP_GRIP_FROM to all of it at 1 (Rubber Flat is thrown ~1/5 less than Flat)
export const RIM_GRIP = tune('RIM_GRIP', 0.35, 'Hits: rubber tip grip absorbs this much'), TIP_GRIP_FROM = tune('TIP_GRIP_FROM', 0.5, 'Hits: grip counts above this tip friction');
// the floor's hold is a force at the tip, l below the centre of mass, which levers the top over
// (more for a tall one); only this share is felt (a real top's gyroscope is stiffer). At 1,
// every plain hit tipped tops 13-18°. scripts/physics/recoil.mjs measures it
export const FLOOR_LEVER = tune('FLOOR_LEVER', 0.15, 'Hits: tipping from the floor holding the tip');
export const HIT_CAP = tune('HIT_CAP', 12, 'Hits: most speed one touch gives'); // most speed one touch can give a top
// the steepest a face can turn the contact (rad), and the span (rad) its slope is read over
export const FACE_MAX = tune('FACE_MAX', 1.1, 'Hits: steepest blade face (radians)'), FACE_SPAN = tune('FACE_SPAN', 0.03, 'Hits: how blade slopes are read');
// Track heights are tenths of a mm. Further apart than UNDER (a wheel's thickness, 9 mm) the
// lower wheel passes under and meets the other's track, of radius TRACK_R (or its extras)
export const UNDER = tune('UNDER', 90, 'Pass under: height gap needed (0.1 mm)'), TRACK_R = tune('TRACK_R', 0.17, 'Pass under: plain track radius');
// ...which is plastic, round and smooth: a soft touch (TRACK_E, TRACK_MU), never a smash
export const TRACK_E = tune('TRACK_E', 0.1, 'Pass under: track bounciness'), TRACK_MU = tune('TRACK_MU', 0.12, 'Pass under: track friction');
// ...unless the track carries an extra there: a rubber band (R145) soaks the blow entirely
// (BAND_E) and only half lifts; a free disc (ED145) turns with the touch, so it barely grips
// (FREE_DISC_MU) and takes almost no spin
export const BAND_E = tune('BAND_E', 0, 'Rubber band track (R145): bounciness'), FREE_DISC_MU = tune('FREE_DISC_MU', 0.02, 'Free disc track (ED145): friction');
// Series 3.2: both now sit out under the wheel's rim, where an upper attack's ramp lands from
// below (4-9 mm lower): the share of the lift it still gets
export const BAND_LIFT = tune('BAND_LIFT', 0.5, 'Rubber skirt (R145): lift an upper attack keeps'), FREE_DISC_LIFT = tune('FREE_DISC_LIFT', 0.65, 'Free disc (ED145): lift an upper attack keeps');
// ARMOR_LIFT: AR145's plates slope down and out under the wheel, the wrong way for an upper
// attack's ramp: the lift it gives is this share. ARMOR_E: how hard an attacker that meets the
// plates bounces off them (hard plastic, against TRACK_E for a bare track). ARMOR_RECOIL: the
// stat model's recoil on that attacker
export const ARMOR_LIFT = tune('ARMOR_LIFT', 0.35, 'AR145 armour: lift share'), ARMOR_E = tune('ARMOR_E', 0.55, 'AR145 armour: bounce'), ARMOR_RECOIL = tune('ARMOR_RECOIL', 1.4, 'AR145 armour: recoil (stat model)');
// upper attack: a ramp LIFT_SPAN (tenths of a mm) or more below the other wheel gets fully under
export const LIFT_SPAN = tune('LIFT_SPAN', 40, 'Upper attack: height below needed for full lift (0.1 mm)');
// how far the rims wobble up and down (tenths of a mm, drawn once per touch), and how many mm
// one world unit is (to turn a lean into a rim height: a 10° lean lifts a wheel's far rim ~3 mm)
export const RIM_WOBBLE = tune('RIM_WOBBLE', 10, 'Rim wobble per touch (0.1 mm): chance of passing under / upper catch'), MM_PER_UNIT = tune('MM_PER_UNIT', 33, 'World unit in mm (for rim heights)');
// a top lifted by an upper attack's ramp loses this much of its grip per unit of lift, so the
// blow's sideways push moves it further (the vertical part adds to the horizontal)
export const LIFT_UNWEIGHT = tune('LIFT_UNWEIGHT', 1.5, 'Upper attack: grip lost per lift (adds to push)');
// a wheel's `lip` (an overhanging rim edge, or heads, that an upturned face catches from
// below) scales the lift it takes from an upper attack: 1 by default; above 1 it is caught
// more, below 1 (a smooth sloping underside) the ramp slides off. LIP_MAX caps it
export const LIP_MAX = tune('LIP_MAX', 2, 'Upper attack: most a wheel lip can be caught');

// ---------- collisions: the older stat model (collide, COLLIDE = 'stat'), kept for comparison ----------
group('Collisions: the older stat model (COLLIDE=stat)');
export const COLLIDE_MODEL = env.COLLIDE ?? 'impulse'; // 'impulse' or 'stat'
export const RESTITUTION = tune('RESTITUTION', 0.3, 'Old model: bounciness');
// spinning rims that touch spring apart: parting speed at full spin per unit of rim radius
// (REBOUND), fading to nothing at REBOUND_V of passing speed; REBOUND_GRIND: extra spin it takes
export const REBOUND = tune('REBOUND', 9, 'Old model: spring-apart strength'), REBOUND_V = tune('REBOUND_V', 2, 'Old model: spring-apart fade speed'), REBOUND_GRIND = tune('REBOUND_GRIND', 2.5, 'Old model: spring-apart spin cost');
// opposite-spin absorption: a round rim's extra grip, the spin two round rims save, the rate
export const ABSORB_ROUND = tune('ABSORB_ROUND', 0.25, 'Old model: round rim spin grip'), MESH_SAVE = tune('MESH_SAVE', 0.35, 'Old model: meshing saves spin'), ABSORB = tune('ABSORB', 0.02, 'Old model: spin absorption rate');
// upper attack: share of the shove's speed that becomes lift, and how much of it tips the top
export const LIFT_K = tune('LIFT_K', 1.2, 'Old model: upper lift'), LIFT_TIP = tune('LIFT_TIP', 0.5, 'Old model: upper tilt');
export const RIM_DAMP = tune('RIM_DAMP', 0.45, 'Old model: rubber rim damping'); // how much an all-rubber or plastic rim damps a blow
// a hit's lever on the tilt, as a share of the wheel's radius, and a caught smash's extra
export const KNOCK = tune('KNOCK', 0.5, 'Old model: hit tilt lever'), KNOCK_SMASH = tune('KNOCK_SMASH', 1.0, 'Old model: smash tilt lever');
export const STRIKE = tune('STRIKE', 2.9, 'Old model: strike strength'); // strength of a rim's strike
// track extras a low attacker meets when it dives under the taller top's wheel (stat model):
// a rubber band (R145) soaks this share of the blow, a free disc (ED145) lets this much drain through
export const BAND_SOAK = tune('BAND_SOAK', 0.7, 'Old model: rubber band soak'), FREE_DISC_DRAIN = tune('FREE_DISC_DRAIN', 0.3, 'Old model: free disc spin drain');
