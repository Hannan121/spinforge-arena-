import { rimStats, rimR } from './shapes.js';
import { BOLTS, RINGS, WHEELS, TRACKS, TIPS, PAINTS, RIVALS } from './content/index.js';

// Every top is five layers, top to bottom: face bolt -> energy ring -> fusion wheel
// (metal) -> spin track -> performance tip, plus a colour scheme. The parts themselves are
// in content/; this turns a build into the numbers the physics and the renderer use.

export { BOLTS, RINGS, WHEELS, TRACKS, TIPS, PAINTS, RIVALS };

// parts being designed in the workshop, by id: not in any list until they're saved
export const DRAFTS = new Map();
export const byId = (list, id) => list.find((p) => p.id === id) ?? DRAFTS.get(id) ?? list[0];

// Resolve a build ({bolt, ring, wheel, mode, track, trackSet, tip, tipSet, paint}) into the numbers physics uses.
export function resolveBuild(build) {
  const bolt = byId(BOLTS, build.bolt);
  const ring = byId(RINGS, build.ring);
  const wheel = byId(WHEELS, build.wheel);
  // a track with settings (a height you set, VH): the chosen one's height and name over its own
  const trackPart = byId(TRACKS, build.track);
  const tset = trackPart.settings ? (trackPart.settings.find((x) => x.id === build.trackSet) ?? trackPart.settings[0]) : null;
  const track = tset ? { ...trackPart, ...tset, id: trackPart.id, setting: tset.id } : trackPart;
  // a tip with settings: the chosen one's stats and contact over the tip's own
  const tipPart = byId(TIPS, build.tip);
  const setting = tipPart.settings ? (tipPart.settings.find((x) => x.id === build.tipSet) ?? tipPart.settings[0]) : null;
  const tip = setting ? { ...tipPart, ...setting, id: tipPart.id, name: tipPart.name, short: tipPart.short, setting: setting.id } : tipPart;
  const paint = byId(PAINTS, build.paint);
  const mode = wheel.is4D ? (wheel.modes.find((m) => m.id === build.mode) ?? wheel.modes[0]) : null;
  const w = mode ? { ...wheel, ...mode } : wheel;
  const rim = mode
    ? { core: wheel.core, frame: wheel.frame, rot: -(mode.turn * Math.PI * 2) / wheel.frame.n, /* mirrored with the outlines (shapes.js) */ flip: !!mode.flip }
    : { shape: wheel.shape, n: wheel.contacts };
  // (a tip's own weight: metal tips are heavier than the usual 1.5 g)
  const tipW = tip.weight ?? TIP_G;
  const weight = bolt.weight + ring.weight + wheel.weight + track.weight + tipW;
  // what the wheel's own numbers come to with the rest of the top
  const rated = (w) => ({
    atk: clamp01(w.atk + ring.atk + track.atk + tip.mu * 0.12),
    def: clamp01(w.def + ring.def + track.def + tip.def + tip.kb * 0.5 + (weight - 40) * 0.006),
    sta: clamp01(w.sta + ring.sta + track.sta + (0.02 - tip.drag) * 6 - w.air * 20 + 0.06),
    air: w.air,
  });
  const { atk, def, sta } = rated(w);
  // (a workshop wheel's rev changes whenever its outline does)
  const key = `${wheel.id}${wheel.rev != null ? '~' + wheel.rev : ''}:${mode?.id ?? ''}`;
  // spring-out pieces: tucked in to start with; `pop` is what the top becomes once they're out.
  // A `reverse` pop is the other way round: flung out by the spin to start with, drawn in at pop.at
  let pop = null;
  const rev = !!wheel.pop?.reverse;
  if (wheel.pop) {
    const tucked = { ...rim, frameScale: wheel.pop.tucked }, out = { ...rim, frameScale: 1 };
    const after = rev ? tucked : out;
    rim.frameScale = rev ? 1 : wheel.pop.tucked;
    pop = { at: wheel.pop.at, reverse: rev, stats: { ...rated({ ...w, ...wheel.pop.stats }), rim: after, radius: wheel.radius * (rev ? rimReach(tucked) : 1), ...rimStats(after, key + (rev ? ':in' : ':out')) } };
  }
  return {
    parts: { bolt, ring, wheel, track, tip, mode, paint, setting },
    spin: w.spin,
    weight,
    mass: weight / 42,
    // tucked in, the pieces don't reach the rim
    radius: wheel.radius * (pop && !rev ? rimReach(rim) : 1),
    rEff: w.rEff,
    spinI: spinInertia(bolt, ring, wheel, track, w.rEff, tipW),
    tipWeight: tipW,
    air: w.air,
    rim,
    ...rimStats(rim, key + (pop ? (rev ? ':out' : ':in') : '')),
    pop,
    steal: w.steal,
    // how far its striking faces ramp upward (0..1): a lower top's ramp lifts the other
    upper: w.upper ?? 0,
    // how much an upper attack from below catches on its underside (1: as most wheels)
    lip: w.lip ?? 1,
    // free steel balls in the wheel (0..1, Gimbal 4D Free): a balancer, and they soak up a hit's bounce
    balls: w.balls ?? 0,
    atk, def, sta,
    height: track.height,
    // track extras the physics feels: wings smooth the air, claws reach down
    wings: extraCount(track, 'wings'),
    claws: extraCount(track, 'claws'),
    band: extraCount(track, 'band'), freeDisc: extraCount(track, 'freedisc'), balancer: extraCount(track, 'race') + (w.balls ? 1 : 0), armor: extraCount(track, 'armor'),
    // a skid ring or disc low on the track: { r, at, free } (it touches the floor when the top leans)
    skid: (track.extras ?? []).find((e) => e.kind === 'skid') ?? null,
    tip,
    type: classify(atk, def, sta),
  };
}

// Spin inertia, part by part: I = sum of each part's mass times the square of how far out
// it sits (its radius of gyration k). The wheel's weight sits out toward its rim (rEff),
// the energy ring round the middle, the face bolt, track shaft and tip close to the axis,
// and a track's extras at their own radius. So weight at the rim makes a flywheel, while
// weight on the axis (a heavy track, a tall shaft) adds mass but hardly any inertia.
// Grams x world units squared; physics.js scales it to its own units.
const TIP_G = 1.5; // the tip and its core
const SHAFT_G = 1.3; // a plain track's own weight: the rest of a heavier one is its extras
// (a free disc turns on its own, so it adds no spin inertia; a ball race's balls ride at its rim)
const EXTRA_K = { wings: () => 0.22, disc: (e) => e.r / Math.SQRT2, boost: (e) => 0.8 * e.r, claws: () => 0.25, armor: (e) => 0.6 * e.r,
  band: (e) => 0.9 * e.r, race: (e) => e.r, freedisc: () => 0, skid: (e) => (e.free ? 0 : e.r / Math.SQRT2) };
export function spinInertia(bolt, ring, wheel, track, rEff, tipW = TIP_G) {
  const kWheel = 0.72 * wheel.radius * Math.sqrt(rEff);
  let I = wheel.weight * kWheel ** 2 + ring.weight * 0.3 ** 2 + bolt.weight * 0.1 ** 2 + tipW * 0.04 ** 2;
  const shaft = Math.min(track.weight, SHAFT_G);
  I += shaft * 0.06 ** 2;
  // the rest of the track's weight: shared between its extras, or along a longer shaft
  const extras = (track.extras ?? []).filter((e) => EXTRA_K[e.kind]);
  const rest = track.weight - shaft;
  for (const e of extras) I += (rest / extras.length) * EXTRA_K[e.kind](e) ** 2;
  if (!extras.length) I += rest * 0.06 ** 2;
  return I;
}

// how far out a rim reaches, as a share of the wheel's radius
function rimReach(rim) {
  let m = 0;
  for (let i = 0; i < 720; i++) m = Math.max(m, rimR(rim, (i / 720) * Math.PI * 2));
  return m;
}

const extraCount = (track, kind) => (track.extras ?? []).filter((e) => e.kind === kind).reduce((n, e) => n + (e.n ?? 1), 0);

// A short name for a build, e.g. "Talon T85RF"
export function buildName(build) {
  const wheel = byId(WHEELS, build.wheel), track = byId(TRACKS, build.track), tip = byId(TIPS, build.tip);
  // a track with settings is named by the one chosen (VH140)
  const ts = track.settings && (track.settings.find((x) => x.id === build.trackSet) ?? track.settings[0]);
  return `${wheel.name} ${ts?.name ?? track.name}${tip.short}`;
}

// A build with every part present, a 4D mode its wheel has and a setting its tip has (fills
// gaps in old saves)
export function cleanBuild(b = {}) {
  const pick = (list, id) => (list.some((p) => p.id === id) ? id : list[0].id);
  const out = {
    bolt: pick(BOLTS, b.bolt), ring: pick(RINGS, b.ring), wheel: pick(WHEELS, b.wheel),
    track: pick(TRACKS, b.track), tip: pick(TIPS, b.tip), paint: pick(PAINTS, b.paint ?? 'stock'),
  };
  const w = byId(WHEELS, out.wheel);
  out.mode = w.is4D ? (w.modes.find((m) => m.id === b.mode) ?? w.modes[0]).id : null;
  const tr = byId(TRACKS, out.track);
  out.trackSet = tr.settings ? (tr.settings.find((x) => x.id === b.trackSet) ?? tr.settings[0]).id : null;
  const t = byId(TIPS, out.tip);
  out.tipSet = t.settings ? (t.settings.find((x) => x.id === b.tipSet) ?? t.settings[0]).id : null;
  return out;
}

function classify(atk, def, sta) {
  const m = Math.max(atk, def, sta);
  if (m - Math.min(atk, def, sta) < 0.16) return 'Balance';
  if (m === atk) return 'Attack';
  if (m === def) return 'Defense';
  return 'Stamina';
}

const clamp01 = (v) => Math.max(0, Math.min(1, v));

export const DEFAULT_BUILD = { bolt: 'comet', ring: 'gale', wheel: 'talon', mode: null, track: 't85', tip: 'rf', paint: 'stock' };

