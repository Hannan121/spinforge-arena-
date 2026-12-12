import { rimStats } from './shapes.js';
import { BOLTS, RINGS, WHEELS, TRACKS, TIPS, PAINTS, RIVALS } from './content/index.js';

// Every top is five layers, top to bottom: face bolt -> energy ring -> fusion wheel
// (metal) -> spin track -> performance tip, plus a colour scheme. The parts themselves are
// in content/; this turns a build into the numbers the physics and the renderer use.

export { BOLTS, RINGS, WHEELS, TRACKS, TIPS, PAINTS, RIVALS };

export const byId = (list, id) => list.find((p) => p.id === id) ?? list[0];

// Resolve a build ({bolt, ring, wheel, mode, track, tip, paint}) into the numbers physics uses.
export function resolveBuild(build) {
  const bolt = byId(BOLTS, build.bolt);
  const ring = byId(RINGS, build.ring);
  const wheel = byId(WHEELS, build.wheel);
  const track = byId(TRACKS, build.track);
  const tip = byId(TIPS, build.tip);
  const paint = byId(PAINTS, build.paint);
  const mode = wheel.is4D ? (wheel.modes.find((m) => m.id === build.mode) ?? wheel.modes[0]) : null;
  const w = mode ? { ...wheel, ...mode } : wheel;
  const rim = mode
    ? { core: wheel.core, frame: wheel.frame, rot: (mode.turn * Math.PI * 2) / wheel.frame.n, flip: !!mode.flip }
    : { shape: wheel.shape, n: wheel.contacts };
  const weight = bolt.weight + ring.weight + wheel.weight + track.weight + 1.5;
  const atk = clamp01(w.atk + ring.atk + track.atk + tip.mu * 0.12);
  const def = clamp01(w.def + ring.def + track.def + tip.def + tip.kb * 0.5 + (weight - 40) * 0.006);
  const sta = clamp01(w.sta + ring.sta + track.sta + (0.02 - tip.drag) * 6 - w.air * 20 + 0.06);
  return {
    parts: { bolt, ring, wheel, track, tip, mode, paint },
    spin: wheel.spin,
    weight,
    mass: weight / 42,
    radius: wheel.radius,
    rEff: w.rEff,
    air: w.air,
    rim,
    ...rimStats(rim, `${wheel.id}:${mode?.id ?? ''}`),
    steal: w.steal,
    atk, def, sta,
    height: track.height,
    // track extras the physics feels: wings smooth the air, claws reach down
    wings: extraCount(track, 'wings'),
    claws: extraCount(track, 'claws'),
    tip,
    type: classify(atk, def, sta),
  };
}

const extraCount = (track, kind) => (track.extras ?? []).filter((e) => e.kind === kind).reduce((n, e) => n + (e.n ?? 1), 0);

// A short name for a build, e.g. "Talon T85RF"
export function buildName(build) {
  const wheel = byId(WHEELS, build.wheel), track = byId(TRACKS, build.track), tip = byId(TIPS, build.tip);
  return `${wheel.name} ${track.name}${tip.short}`;
}

// A build with every part present and a 4D mode its wheel has (fills gaps in old saves)
export function cleanBuild(b = {}) {
  const pick = (list, id) => (list.some((p) => p.id === id) ? id : list[0].id);
  const out = {
    bolt: pick(BOLTS, b.bolt), ring: pick(RINGS, b.ring), wheel: pick(WHEELS, b.wheel),
    track: pick(TRACKS, b.track), tip: pick(TIPS, b.tip), paint: pick(PAINTS, b.paint ?? 'stock'),
  };
  const w = byId(WHEELS, out.wheel);
  out.mode = w.is4D ? (w.modes.find((m) => m.id === b.mode) ?? w.modes[0]).id : null;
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

