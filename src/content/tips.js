// Performance tips: what touches the floor. They decide how a top moves.
//
// Each tip is self-contained: its stats, how it touches the floor (contact) and how it
// looks (look). Add an entry here and the garage, the physics and the 3D model pick it up.
//
// mu: grip on the floor (0..1, how aggressively it drives). drag: spin it costs (a stat
// for the garage). stab: how quickly it rights itself. kb: knockback resistance.
// def: defense bonus.
//
// contact, the shape that touches the floor (world units; the whole top is ~1.2 across):
//   kind 'flat': a flat face. r: face radius, a: radius of the patch that touches when it
//     sits flat, edge: the patch while it rides its edge, th: lean (radians) at which it's
//     fully on its edge. Leaning rolls the contact out to the edge and drives the top along.
//   kind 'ball': a round end. r: its radius (bigger rolls further), a: the squashed patch.
//   rise: how strongly the floor stands it back up (1 if left out).
//   spinDrag: friction on the spin per unit of weight. couple: how much of the sliding
//     friction reaches the spin. skirt, skirtH: a wide skirt (radius, height above the tip)
//     that catches the floor when it leans; skirtMu, skirtCouple, skirtDrag: its grip, how
//     much of that reaches the spin and the spin it scrapes off; skirtDrive: how hard its
//     spinning edge throws the top along; skirtRise: how fast it props the top back up;
//     skirtLow: the lowest spin it stays up at while it leans on the skirt; skirtOut: lying on
//     the skirt below this spin for a while finishes it (as lying on the rim below 0.3 does).
//   slide: the tip's friction when it slides across the floor, if not the one its mu gives
//     (0.15 + 0.8 mu): a fine hard point that skates when it's pushed.
//   free (round tips): the point spins in its own casing, so its surface doesn't move with
//     the top's spin (no rolling drive from it).
//   skate (round tips): how much of that friction is left against sliding sideways, for a
//     fine point that skates across the floor instead of digging in (1 if left out). Its
//     spin still scrubs at the full friction, so it skates without spinning any longer.
//   drive (flat faces): how hard the edge, rolling like a wheel, drives the top along (all
//     the time, as hard as its grip allows; see docs/physics/03-how-the-engine-works.md).
//     driveTo: the share of the edge's own rolling speed it aims for (read by the stat-era
//     drive and the beta_overhaul branch; the current rolling drive caps speed by FLAT_TOP).
//
// look: color (and rough for its finish), then parts, drawn from the floor up (the tip
// is TIP_H tall; y is each part's centre):
//   { cyl: [rTop, rBottom, height], y, open }   { cone: [r, height] } (point down, at the floor)
//   { ball: r, y, sy }   (sy squashes it)        { disc: [rInner, rOuter], y } (a flat face)
//   { ribs: [r, height, n], y, w }   (n upright ribs round a band: a grooved grip; w is
//     how far each stands out)
//   { slots: [rInner, rOuter, n, arc], y }   (n round-ended arc cut-outs in a flat deck,
//     each arc of a turn long: balance holes)
//   { swirl: [r, height, n, twist], y }   (n ridges round a band, each leaning round it by
//     twist radians: curved grip ridges)
// weight: grams (1.5 if left out). Metal tips are heavier: more of the top's weight, low down.
//
// mat: 'tip' (default, the tip's colour), 'metal', 'dark' or 'accent' (the look's accent
// colour, with accentRough for its finish: an insert in another material, such as rubber).
// name: a part that changes when a 4D tip shifts. BODY is the moulded body most tips share.
//
// A tip with `settings` is turned to one of them before a battle (in the garage, or before
// any launch): each setting has its own stats and contact, and parts of its look marked
// `setting: id` are drawn only on that setting.
//
// 4D tips: shiftAt (the reading of the spin gauge it shifts at, 0..1) and after: the stats,
// contact and look it changes to. after.look can hide named parts or move them (dy) and
// kick (radians) jolts the top into a lean as it shifts. burst (speed) throws it off along
// the way it's moving as the new tip bites, leaning by kick so the edge keeps driving.

export const TIP_H = 0.12;

// The moulded body most tips share, just under the track: a ribbed grip band, then a
// chamfer down to the part that touches the floor (which starts below y = 0.074)
const BODY = [
  { cyl: [0.118, 0.118, 0.026], y: 0.107 },
  { ribs: [0.118, 0.022, 18], y: 0.107, w: 0.01 },
  { cyl: [0.118, 0.094, 0.02], y: 0.084 },
  { cyl: [0.096, 0.096, 0.004], y: 0.073, mat: 'dark' },  // the seam where the body meets the tip
];

export const TIPS = [
  { id: 'f', name: 'Flat', tier: 'rookie', short: 'F', mu: 0.62, drag: 0.016, stab: 0.55, kb: 0, def: 0,
    // (spinDrag 0.0039: the plastic flats step down under the balls, Rubber Flat last, lesson 84)
    contact: { kind: 'flat', rise: 0.06, th: 0.12, r: 0.07, a: 0.05, edge: 0.016, spinDrag: 0.0039, couple: 0.13, drive: 0.22, driveTo: 0.7 },
    look: { parts: [...BODY, { cyl: [0.09, 0.08, 0.06], y: 0.041 }, { cyl: [0.08, 0.075, 0.011], y: 0.0055 }] },
    desc: 'Flat and grippy: races around in aggressive flower patterns. Wobbles when hit.' },
  { id: 'rf', name: 'Rubber Flat', tier: 'rookie', short: 'RF', mu: 0.95, drag: 0.024, stab: 0.48, kb: 0.08, def: 0,
    contact: { kind: 'flat', rise: 0.05, th: 0.1, r: 0.08, a: 0.06, edge: 0.018, spinDrag: 0.0042, couple: 0.13, drive: 0.22, driveTo: 0.7 },
    look: { color: '#e8e9ee', accent: '#d23b3b', accentRough: 0.9, parts: [...BODY, { cyl: [0.094, 0.094, 0.022], y: 0.06 },
      { cyl: [0.1, 0.09, 0.05], y: 0.025, mat: 'accent' }] },
    desc: 'Widest and grippiest: the most aggressive and fastest tip, but its rubber burns through its spin fast. Least stable.' },
  { id: 'srf', name: 'Swirl Rubber Flat', tier: 'pro', short: 'SRF', mu: 1.0, drag: 0.03, stab: 0.45, kb: 0.08, def: 0,
    // a rubber flat with six ridges curving round it the way it spins: they bite the floor
    // harder than a plain rubber flat, so it races faster and wilder, and burns its spin
    contact: { kind: 'flat', rise: 0.05, th: 0.1, r: 0.08, a: 0.06, edge: 0.018, spinDrag: 0.0055, couple: 0.13, drive: 0.3, driveTo: 0.75 },
    look: { color: '#e8e9ee', accent: '#d23b3b', accentRough: 0.9, parts: [...BODY, { cyl: [0.094, 0.094, 0.022], y: 0.06 },
      { cyl: [0.1, 0.09, 0.05], y: 0.025, mat: 'accent' }, { swirl: [0.097, 0.046, 6, 0.6], y: 0.026, mat: 'accent' }] },
    desc: 'A rubber flat with six ridges curving round it: it grips and races faster and wilder than Rubber Flat, too fast to steer when fresh, and burns through its spin much sooner.' },
  { id: 'xf', name: 'Extreme Flat', tier: 'pro', short: 'XF', mu: 0.6, drag: 0.017, stab: 0.45, kb: 0.02, def: -0.02,
    contact: { kind: 'flat', rise: 0.08, th: 0.16, r: 0.085, a: 0.065, edge: 0.024, spinDrag: 0.003, couple: 0.12, drive: 0.22, driveTo: 0.7 },
    look: { parts: [...BODY, { cyl: [0.1, 0.118, 0.034], y: 0.055 }, { cyl: [0.118, 0.105, 0.038], y: 0.019 }, { disc: [0.06, 0.1], y: 0.0005 }] },
    desc: 'The widest flat, in hard plastic: sweeps round in big loops. Less grip than rubber, so it skids when hit.' },
  { id: 'sf', name: 'Semi-Flat', tier: 'rookie', short: 'SF', mu: 0.36, drag: 0.014, stab: 0.72, kb: 0.02, def: 0.02,
    // (spinDrag 0.0048: under Metal Flat, over Hollow Flat; at 0.0034 it lasted as long as Sharp
    // on a heavy top and won most time-limit decisions against Wide Ball defenders, lesson 84;
    // driveTo 0.15: its small face rolls it round slowly, so it orbits about 2 out and closes in;
    // at 0.6 it orbited 3.3 out, wider and longer than Flat, and never met a top at the centre, lesson 85)
    contact: { kind: 'flat', rise: 0.07, th: 0.14, r: 0.045, a: 0.03, edge: 0.012, spinDrag: 0.0048, couple: 0.12, drive: 0.15, driveTo: 0.15 },
    look: { parts: [...BODY, { cyl: [0.088, 0.045, 0.072], y: 0.036 }] },
    desc: 'Half flat, half point: moves, then settles. A middle ground.' },
  { id: 's', name: 'Sharp', tier: 'rookie', short: 'S', mu: 0.05, drag: 0.0075, stab: 1.0, kb: -0.05, def: -0.02,
    // (spinDrag 0.0026: a fine point loses the least spin of the fixed tips; at 0.0042 it lost
    // more than Ball's 0.0022 and spun 131 s on the top a Ball spun 155 s; now 173 s)
    contact: { kind: 'ball', rise: 0.15, skate: 0.3, r: 0.012, a: 0.004, spinDrag: 0.0026, couple: 0.3 },
    look: { parts: [...BODY, { cone: [0.09, 0.074] }] },
    desc: 'A fine point: skates round the bowl in small, slow loops, spiralling into the centre and spinning on. Slides when pushed.' },
  { id: 'fs', name: 'Free Sharp', tier: 'pro', short: 'FS', mu: 0.04, drag: 0.006, stab: 0.95, kb: -0.06, def: -0.02,
    // a point that spins in its casing: the floor barely drags on the spin, and since it
    // turns with the floor instead of scrubbing it, it does little to stand the top up
    // (not `free` in the engine: a free contact loses the patch glide that keeps a round tip
    // standing, and it fell over at s 0.5, 107 s, shorter than Sharp. Its casing is in its tiny
    // spinDrag and couple instead: 0.0005, 180 s, past Sharp and Metal Sharp)
    contact: { kind: 'ball', rise: 0.6, r: 0.012, a: 0.003, spinDrag: 0.0005, couple: 0.05 },
    look: { parts: [{ cone: [0.06, TIP_H], mat: 'metal' }, { cyl: [0.1, 0.075, 0.07], y: TIP_H - 0.035 }] },
    desc: 'A sharp point that spins freely in its casing: barely any friction, so it outlasts every fixed tip. Easily pushed.' },
  { id: 'b', name: 'Ball', tier: 'rookie', short: 'B', mu: 0.2, drag: 0.013, stab: 0.85, kb: 0.1, def: 0.1,
    // (spinDrag 0.0021: decent stamina, the owner's ask: past Wide Ball and every flat, lesson 84)
    contact: { kind: 'ball', rise: 0.35, r: 0.09, a: 0.05, spinDrag: 0.0021, couple: 0.12 },
    look: { parts: [...BODY, { ball: 0.082, y: 0.082 }] },
    desc: 'Rounded: its spinning ball rolls it round the bowl in slow flower loops, and it rolls with hits. A steady defender.' },
  { id: 'wb', name: 'Wide Ball', tier: 'pro', short: 'WB', mu: 0.26, drag: 0.0135, stab: 0.95, kb: 0.16, def: 0.16,
    // (spinDrag 0.00175: under Ball, over the flats; at 0.002 its wide patch scrubbed it below Flat, lesson 84)
    contact: { kind: 'ball', rise: 0.35, r: 0.13, a: 0.065, spinDrag: 0.00175, couple: 0.12 },
    look: { parts: [{ ball: 0.13, y: 0.08, sy: 0.62 }] },
    desc: 'A wide dome: rolls round the bowl in wide, slow loops, and is very hard to topple or push.' },
  { id: 'd', name: 'Defense', tier: 'rookie', short: 'D', mu: 0.12, drag: 0.009, stab: 0.95, kb: 0.12, def: 0.12,
    // a needle point: it skates and loops round the bowl like a sharp, but the stout cone
    // above it and the heavy ribbed body make it far harder to push off its spot
    contact: { kind: 'ball', rise: 0.12, skate: 0.3, r: 0.02, a: 0.007, spinDrag: 0.0032, couple: 0.2 },
    // from the floor up: a 45° cone to a needle point, a chamfer out to a compact body with
    // upright grip ribs, then the boss that seats in the track, with its three lugs
    look: { parts: [
      { cone: [0.08, 0.08] },
      { cyl: [0.13, 0.082, 0.01], y: 0.083 },
      { cyl: [0.13, 0.13, 0.018], y: 0.097 },
      { ribs: [0.13, 0.016, 20], y: 0.097, w: 0.012 },
      { cyl: [0.118, 0.124, 0.008], y: 0.11 },
      { cyl: [0.09, 0.094, 0.006], y: 0.117 },
      { ribs: [0.096, 0.006, 3], y: 0.117, w: 0.014 },
    ] },
    desc: 'A stout 45° cone on a needle point under a compact ribbed body: loops round the bowl in tight, slow flowers before it settles, and is hard to push.' },
  { id: 'wd', name: 'Wide Defense', tier: 'pro', short: 'WD', mu: 0.16, drag: 0.0075, stab: 0.92, kb: 0.06, def: 0.05,
    // spins on its needle point; the wide saucer's shallow underside rides just off the
    // floor. It outlasts Defense: as its spin fades it leans onto the smooth saucer and
    // keeps turning on point and saucer at a spin that would drop Defense, and the saucer
    // stops it leaning far, even on a tall track. But the wide shape is slow to right
    // itself once it is leaning, slower than Defense's stout cone. Knocked into a lean, the
    // saucer's edge bites the floor and the top dashes off. Its fine point grips little, so
    // it is easier to push around than Wide Ball, and it skates round the bowl in slow loops
    contact: { kind: 'ball', rise: 0.09, skate: 0.3, r: 0.018, a: 0.006, spinDrag: 0.0029, couple: 0.18,
      skirt: 0.2, skirtH: 0.034, skirtMu: 1.5, skirtCouple: 0.05, skirtDrag: 0.0015, skirtDrive: 0.3, skirtRise: 0.35,
      skirtLow: 0.03, skirtOut: 0.27, slide: 0.07 },
    // from the floor up: a shallow cone from the point out to a broad saucer with a
    // scalloped rim, two kidney-shaped balance cut-outs in its deck, and the boss that
    // seats in the track, with its three lugs
    look: { parts: [
      { cone: [0.2, 0.034] },
      { cyl: [0.2, 0.2, 0.024], y: 0.046 },
      { ribs: [0.2, 0.022, 28], y: 0.046, w: 0.012 },
      { slots: [0.122, 0.17, 2, 0.32], y: 0.0585, mat: 'dark' },
      { cyl: [0.102, 0.11, 0.014], y: 0.065 },
      { cyl: [0.074, 0.08, 0.048], y: 0.096 },
      { ribs: [0.084, 0.014, 3], y: 0.1, w: 0.014 },
    ] },
    desc: 'A broad saucer with a scalloped rim on a shallow cone to a needle point. Spins on its point; knocked into a lean, the saucer\'s edge bites the floor and it dashes off until it stands up again.' },
  // Series 3 (art/blueprints/series3.py, drawn from their blueprints)
  { id: 'cs', name: 'Coat Sharp', tier: 'pro', short: 'CS', mu: 0.07, drag: 0.008, stab: 1.0, kb: -0.03, def: 0,
    // a steel point in a rubber coat whose edge sits 0.78 mm up: upright only the point
    // touches; leaning 12 degrees, the rubber edge grips the floor and stands the top back up
    contact: { kind: 'ball', rise: 0.15, skate: 0.3, r: 0.012, a: 0.004, spinDrag: 0.0028, couple: 0.3,
      skirt: 0.062, skirtH: 0.014, skirtMu: 1.2, skirtCouple: 0.3, skirtDrag: 0.008, skirtDrive: 0.12, skirtRise: 0.9 },
    look: { color: '#e8e9ee', accent: '#1d1d20', accentRough: 0.9, parts: [
      { cone: [0.02, 0.022], mat: 'metal' },
      { cyl: [0.062, 0.05, 0.022], y: 0.031, mat: 'accent' },
      { cyl: [0.13, 0.068, 0.032], y: 0.058 },
      { cyl: [0.13, 0.13, 0.018], y: 0.083 },
      { ribs: [0.13, 0.016, 20], y: 0.083, w: 0.012 },
      { cyl: [0.09, 0.094, 0.028], y: 0.104 },
      { ribs: [0.096, 0.006, 3], y: 0.117, w: 0.014 },
    ] },
    desc: 'A steel sharp in a rubber coat. Upright it is a sharp, spinning on in the centre. Knocked over a little, the coat\'s edge grips the floor and pulls it back upright.' },
  { id: 'ewd', name: 'Eternal Wide Defense', tier: 'champion', short: 'EWD', mu: 0.14, drag: 0.007, stab: 0.9, kb: 0.05, def: 0.05,
    // Wide Defense whose saucer turns on a spindle: leaning onto it costs almost no spin, and
    // it keeps going on it to a lower spin. Its saucer turns with the floor, so it can't bite
    // and dash the way Wide Defense's does
    contact: { kind: 'ball', rise: 0.09, skate: 0.3, r: 0.018, a: 0.006, spinDrag: 0.0019, couple: 0.18,
      skirt: 0.2, skirtH: 0.036, skirtMu: 0.4, skirtCouple: 0.01, skirtDrag: 0.0003, skirtDrive: 0.05, skirtRise: 0.3,
      skirtLow: 0.025, skirtOut: 0.27, slide: 0.07 },
    look: { color: '#ece8dc', parts: [
      { cone: [0.07, 0.036] },
      { cyl: [0.086, 0.086, 0.008], y: 0.04, mat: 'dark' },
      { cyl: [0.2, 0.2, 0.022], y: 0.054 },
      { ribs: [0.2, 0.02, 20], y: 0.054, w: 0.012 },
      { slots: [0.15, 0.175, 2, 0.25], y: 0.0655, mat: 'dark' },
      { cyl: [0.13, 0.13, 0.024], y: 0.08 },
      { ribs: [0.13, 0.02, 16], y: 0.08, w: 0.01 },
      { cyl: [0.09, 0.094, 0.02], y: 0.104 },
      { ribs: [0.096, 0.006, 3], y: 0.117, w: 0.014 },
    ] },
    desc: 'Wide Defense whose broad saucer turns freely on a spindle: knocked over onto it, it barely loses spin and keeps turning on point and saucer longer than any other tip. It can\'t bite and dash off the way Wide Defense does.' },
  // Series 3.2 (art/blueprints/series3.py): a steel flat
  { id: 'mf', name: 'Metal Flat', tier: 'pro', short: 'MF', weight: 2.6, mu: 0.3, drag: 0.012, stab: 0.5, kb: -0.04, def: -0.02,
    // a steel flat face: it grips the floor far less than plastic, so it skates and holds a
    // speed instead of digging in; little scrub, so it keeps that speed a long time (the real
    // metal flat circling a stadium's ridge for ever). Knocked, it slides away. Its low
    // friction makes it outlast plastic flats, the longest flat but under the balls and sharps
    // (spinDrag 0.0042; at 0.0024 it outlasted Sharp by 20 s, lesson 84)
    contact: { kind: 'flat', rise: 0.06, th: 0.12, r: 0.07, a: 0.05, edge: 0.014, spinDrag: 0.0042, couple: 0.1, drive: 0.2, driveTo: 0.8, slide: 0.12 },
    look: { accent: '#9aa3ad', accentRough: 0.25, parts: [...BODY, { cyl: [0.09, 0.08, 0.05], y: 0.046 }, { cyl: [0.08, 0.072, 0.021], y: 0.0105, mat: 'metal' }] },
    desc: 'A steel flat face. It grips far less than plastic, so it skates round the stadium at a steady speed and keeps it a long time, holding a line round a ridge for ages. Knocked, it slides away instead of digging in.' },
  // Series 3.3 (art/blueprints/series3.py): metal tips and a hollow flat
  { id: 'mb', name: 'Metal Ball', tier: 'pro', short: 'MB', weight: 3.2, mu: 0.15, drag: 0.009, stab: 0.9, kb: 0.12, def: 0.08,
    // a steel ball: heavy and low (it pulls the top's centre of mass down), and steel on the
    // stadium's plastic grips far less than a plastic ball, so it rolls round the bowl in wide,
    // slow loops and scrubs off much less spin. Pushed, it slides rather than digging in
    // (rise 0.45: at 0.3 its slick steel righted it too weakly, so half the computer's banked
    // launches leaned further while the ball drove it faster, scraped the rim and fell at 6 s;
    // at 0.8 it spun for ever. spinDrag 0.0026 keeps it just past Ball, lesson 85)
    contact: { kind: 'ball', rise: 0.45, r: 0.09, a: 0.045, spinDrag: 0.0026, couple: 0.1, slide: 0.14 },
    look: { parts: [...BODY, { ball: 0.082, y: 0.082, mat: 'metal' }] },
    desc: 'A steel ball: twice a plastic ball\'s weight, low down, and it grips the floor far less. It rolls round the bowl in wide, slow loops, scrubs off little spin, and is hard to topple. Pushed hard, it slides.' },
  { id: 'ms', name: 'Metal Sharp', tier: 'pro', short: 'MS', weight: 2.8, mu: 0.04, drag: 0.006, stab: 1.0, kb: -0.04, def: -0.02,
    // a hardened steel point: heavier than a plastic sharp and far smoother on the floor, so it
    // spins on longer in the centre. It skates further when hit
    contact: { kind: 'ball', rise: 0.14, skate: 0.25, r: 0.011, a: 0.0035, spinDrag: 0.0021, couple: 0.26, slide: 0.09 },
    look: { parts: [...BODY, { cone: [0.09, 0.074], mat: 'metal' }] },
    desc: 'A hardened steel point, nearly twice a plastic sharp\'s weight. It barely scrubs the floor, so it settles in the centre and spins on longer than Sharp. Hit, it skates away.' },
  { id: 'hf', name: 'Hollow Flat', tier: 'pro', short: 'HF', mu: 0.5, drag: 0.013, stab: 0.52, kb: 0, def: 0,
    // a flat face with a hollow centre: only a ring touches the floor. Upright it scrubs far less
    // than a solid flat (no patch at the middle), so it keeps more spin; on its edge it drives as
    // a flat does, so it still races round in flower patterns (spinDrag 0.004: just past Flat,
    // under the balls; at 0.0028 it outlasted Ball, lesson 84)
    contact: { kind: 'flat', rise: 0.06, th: 0.11, r: 0.075, a: 0.042, edge: 0.015, spinDrag: 0.004, couple: 0.12, drive: 0.19, driveTo: 0.68 },
    look: { parts: [...BODY, { cyl: [0.09, 0.082, 0.056], y: 0.043 }, { cyl: [0.082, 0.078, 0.015], y: 0.0075 }, { disc: [0.0, 0.05], y: 0.0005, mat: 'dark' }] },
    desc: 'A flat face with a hollow centre: only a ring touches the floor. It races round in flower patterns like Flat, but upright it scrubs off far less spin, so it lasts longer.' },
  { id: 'shift4d', name: 'Shift 4D', tier: 'champion', short: 'XS', is4D: true, mu: 0.75, drag: 0.024, stab: 0.52, kb: 0.04, def: 0,
    contact: { kind: 'flat', rise: 0.06, th: 0.12, r: 0.07, a: 0.046, edge: 0.018, spinDrag: 0.0026, couple: 0.15, drive: 0.22, driveTo: 0.7 },
    look: { color: '#ffb000', parts: [{ cyl: [0.1, 0.08, 0.06], y: 0.06, open: true, name: 'ring' }, { cone: [0.07, TIP_H], mat: 'metal' }] },
    shiftAt: 0.4,
    after: { mu: 0.05, drag: 0.01, stab: 0.95, kb: -0.02, def: 0,
      contact: { kind: 'ball', rise: 0.15, skate: 0.3, r: 0.014, a: 0.005, spinDrag: 0.0047, couple: 0.3 },
      look: { hide: ['ring'] }, label: 'SHARP' },
    desc: '4D: attacks as a flat, then snaps to a sharp when its spin gauge falls to 40%.' },
  { id: 'dial', name: 'Tri-Dial', tier: 'champion', short: 'TD', mu: 0.3, drag: 0.012, stab: 0.8, kb: 0.02, def: 0.02,
    contact: { kind: 'ball', rise: 0.35, r: 0.045, a: 0.03, spinDrag: 0.003, couple: 0.12 },
    // a drum with a three-tab dial; turning it brings a flat, a ball or a point to the floor
    look: { color: '#ff9a3c', parts: [
      { cyl: [0.07, 0.066, 0.034], y: 0.017, setting: 'flat' },
      { ball: 0.044, y: 0.044, setting: 'ball' },
      { cone: [0.055, 0.05], mat: 'metal', setting: 'sharp' },
      { cyl: [0.09, 0.07, 0.04], y: 0.052, mat: 'dark' },
      { cyl: [0.118, 0.1, 0.048], y: TIP_H - 0.024 },
      { ribs: [0.115, 0.03, 3], y: TIP_H - 0.026, mat: 'metal' },
    ] },
    settings: [
      { id: 'flat', name: 'Flat', short: 'F', mu: 0.56, drag: 0.016, stab: 0.55, kb: 0, def: 0,
        contact: { kind: 'flat', rise: 0.06, th: 0.12, r: 0.066, a: 0.046, edge: 0.016, spinDrag: 0.0031, couple: 0.13, drive: 0.2, driveTo: 0.65 },
        blurb: 'a flat face: races round in flower patterns and attacks' },
      { id: 'ball', name: 'Ball', short: 'B', mu: 0.2, drag: 0.013, stab: 0.85, kb: 0.08, def: 0.08,
        contact: { kind: 'ball', rise: 0.35, r: 0.044, a: 0.03, spinDrag: 0.003, couple: 0.12 },
        blurb: 'a rounded end: rolls in slow orbits and soaks up hits' },
      { id: 'sharp', name: 'Sharp', short: 'S', mu: 0.06, drag: 0.008, stab: 0.98, kb: -0.05, def: -0.02,
        contact: { kind: 'ball', rise: 0.15, skate: 0.3, r: 0.012, a: 0.004, spinDrag: 0.0045, couple: 0.3 },
        blurb: 'a fine point: stands still in the centre and spins longest' },
    ],
    desc: 'A dial you turn before each battle: Flat to attack, Ball to defend, Sharp for stamina. Not quite as good as the real thing at any of them.' },
  { id: 'gyro4d', name: 'Gyro Ball 4D', tier: 'champion', short: 'GB', is4D: true, mu: 0.14, drag: 0.013, stab: 0.9, kb: 0.05, def: 0.04,
    contact: { kind: 'ball', rise: 0.5, r: 0.075, a: 0.04, spinDrag: 0.0026, couple: 0.06 },
    look: { color: '#ffb000', parts: [{ ball: 0.075, y: 0.075, mat: 'metal' }, { cyl: [0.12, 0.1, 0.07], y: 0.12 }] },
    desc: '4D: a free-spinning bearing ball. Barely loses spin.' },
  { id: 'drop4d', name: 'Drop 4D', tier: 'champion', short: 'DR', is4D: true, mu: 0.06, drag: 0.008, stab: 0.96, kb: -0.02, def: 0,
    contact: { kind: 'ball', rise: 0.15, skate: 0.3, r: 0.014, a: 0.005, spinDrag: 0.0058, couple: 0.3 },
    look: { color: '#ffb000', parts: [
      { cone: [0.06, TIP_H], mat: 'metal' },
      { cyl: [0.095, 0.075, 0.05], y: 0.085, open: true, name: 'drop' },
      { disc: [0.03, 0.075], y: 0.06, name: 'drop' },
      { cyl: [0.1, 0.1, 0.03], y: TIP_H - 0.015 },
    ] },
    shiftAt: 0.48,
    after: { mu: 0.7, drag: 0.016, stab: 0.45, kb: 0.02, def: 0, kick: 0.14, burst: 1.5,
      contact: { kind: 'flat', rise: 0.05, th: 0.1, r: 0.075, a: 0.05, edge: 0.018, spinDrag: 0.0024, couple: 0.13, drive: 0.22, driveTo: 0.7 },
      look: { move: { drop: -0.06 } }, label: 'FLAT' },
    desc: '4D: a sharp point while it spins fast. At half spin a flat ring drops to the floor and launches it off at speed, and it races round as a flat.' },
  // Series 5 (art/blueprints/series5.py, sheets 55-56)
  { id: 'cf', name: 'Clutch Flat', tier: 'pro', short: 'CF', mu: 0.9, drag: 0.022, stab: 0.5, kb: 0.06, def: 0,
    // a rubber flat ring round a plastic ball core on a centrifugal clutch: spinning fast, three
    // weights fly out and hold the ball up inside the ring; below the clutch speed the ball drops
    contact: { kind: 'flat', rise: 0.05, th: 0.1, r: 0.078, a: 0.056, edge: 0.018, spinDrag: 0.0038, couple: 0.13, drive: 0.22, driveTo: 0.7 },
    look: { color: '#e8e9ee', accent: '#d23b3b', accentRough: 0.9, parts: [...BODY, { cyl: [0.094, 0.094, 0.022], y: 0.06 },
      { cyl: [0.098, 0.088, 0.048], y: 0.024, mat: 'accent', open: true, name: 'ring' }, { ball: 0.05, y: 0.058, name: 'core' }] },
    shiftAt: 0.45,
    after: { mu: 0.22, drag: 0.012, stab: 0.86, kb: 0.08, def: 0.08,
      contact: { kind: 'ball', rise: 0.35, r: 0.05, a: 0.03, spinDrag: 0.0024, couple: 0.12 },
      look: { move: { core: -0.035 } }, label: 'BALL' },
    desc: 'A rubber flat ring round a ball core on a clutch. Spinning fast, it attacks on the rubber; once the spin gauge falls to 45% the clutch lets go, the ball drops through the ring and it settles on the ball to last.' },
  { id: 'fb', name: 'Free Ball', tier: 'pro', short: 'FB', weight: 2.0, mu: 0.12, drag: 0.008, stab: 0.92, kb: 0.06, def: 0.06,
    // a steel ball turning in its own bearing cup: the floor barely drags on the spin and the
    // ball doesn't roll the top round the bowl (free), so it parks in the middle and lasts
    contact: { kind: 'ball', rise: 0.45, free: true, r: 0.065, a: 0.032, spinDrag: 0.0016, couple: 0.06, slide: 0.13 },
    look: { parts: [...BODY, { cyl: [0.085, 0.07, 0.03], y: 0.06, mat: 'dark' }, { ball: 0.065, y: 0.065, mat: 'metal' }] },
    desc: 'A steel ball turning freely in a bearing cup. The floor hardly touches the spin and the ball doesn\'t roll it round the bowl, so it parks in the middle and spins on. Pushed, it slides.' },
  { id: 'gf', name: 'Gear Flat', tier: 'pro', short: 'GF', gear: true, mu: 0.72, drag: 0.02, stab: 0.5, kb: 0.02, def: 0,
    // a flat with sixteen square teeth round its edge: riding the edge, they bite and drive harder
    // than a smooth flat, without rubber's spin cost
    contact: { kind: 'flat', rise: 0.06, th: 0.12, r: 0.1, a: 0.06, edge: 0.018, spinDrag: 0.0034, couple: 0.13, drive: 0.3, driveTo: 0.75 },
    look: { parts: [...BODY, { cyl: [0.09, 0.09, 0.04], y: 0.045 }, { cyl: [0.1, 0.1, 0.025], y: 0.0125 }, { ribs: [0.1, 0.025, 16], y: 0.0125, w: 0.012 }] },
    desc: 'A wide flat with sixteen square teeth round its edge. Riding its edge, the teeth bite and drive it hard: it races round faster than Flat without the spin rubber costs.' },
  { id: 'rb', name: 'Rubber Ball', tier: 'rookie', short: 'RB', mu: 0.85, drag: 0.024, stab: 0.8, kb: 0.18, def: 0.14,
    // the widest rubber tip: a big rubber ball that grips the floor, so it stands up to hits and
    // wanders round the middle, but rubber scrubs off spin
    contact: { kind: 'ball', rise: 0.35, r: 0.144, a: 0.07, spinDrag: 0.0034, couple: 0.14 },
    look: { accent: '#2b2b30', accentRough: 0.95, parts: [{ cyl: [0.118, 0.118, 0.026], y: 0.107 }, { ribs: [0.118, 0.022, 18], y: 0.107, w: 0.01 }, { ball: 0.144, y: 0.098, sy: 0.65, mat: 'accent' }] },
    desc: 'The widest rubber tip: a big rubber ball that grips the floor, so it stands up to hits and holds its ground, wandering round the middle. Rubber costs spin, so it doesn\'t last.' },
];
