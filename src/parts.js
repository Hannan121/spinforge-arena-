import { shapeStats } from './shapes.js';

// Part catalogue. Every top is five layers, top to bottom:
// face bolt -> energy ring -> fusion wheel (metal) -> spin track -> performance tip.
// 4D wheels and 4D tips change mode: wheels by flipping their frame before battle,
// tips by themselves mid-battle when spin drops.
// Stats are 0..1. Weights are grams.

export const BOLTS = [
  { id: 'comet', name: 'Comet', glyph: 'comet', color: '#ffd23f', weight: 1 },
  { id: 'fang', name: 'Fang', glyph: 'fang', color: '#ff5d5d', weight: 1 },
  { id: 'crown', name: 'Crown', glyph: 'crown', color: '#c9a7ff', weight: 1 },
  { id: 'eye', name: 'Eye', glyph: 'eye', color: '#5df2ff', weight: 1 },
  { id: 'flame', name: 'Flame', glyph: 'flame', color: '#ff9a3c', weight: 1 },
  { id: 'wave', name: 'Wave', glyph: 'wave', color: '#4da3ff', weight: 1 },
];

export const RINGS = [
  { id: 'gale', name: 'Gale', color: '#22d3c5', weight: 3, atk: 0.06, def: 0, sta: 0.02, lobes: 3, desc: 'Swept edges. A little extra bite.' },
  { id: 'bastion', name: 'Bastion', color: '#ffb000', weight: 3.5, atk: 0, def: 0.06, sta: 0.01, lobes: 6, desc: 'Thick and round. Soaks hits.' },
  { id: 'halo', name: 'Halo', color: '#a46bff', weight: 2.8, atk: 0, def: 0.02, sta: 0.06, lobes: 8, desc: 'Smooth ring. Less drag.' },
  { id: 'ember', name: 'Ember', color: '#ff4b3e', weight: 3.2, atk: 0.04, def: 0.03, sta: 0, lobes: 4, desc: 'Balanced, slightly aggressive.' },
  { id: 'frost', name: 'Frost', color: '#9fe8ff', weight: 3, atk: 0.02, def: 0.03, sta: 0.03, lobes: 5, desc: 'An all-rounder.' },
];

// shape: outline used for the metal wheel. contacts: number of contact points.
// rEff: how far out the weight sits (inertia). air: air drag. steal: spin steal on opposite-spin contact.
export const WHEELS = [
  { id: 'talon', name: 'Talon', type: 'Attack', spin: 1, weight: 40, radius: 0.56,
    atk: 0.9, def: 0.32, sta: 0.36, rEff: 0.92, air: 0.0035, contacts: 3, shape: 'blade', steal: 0,
    desc: 'Three hooked blades. Hits hard, recoils hard.' },
  { id: 'rampart', name: 'Rampart', type: 'Defense', spin: 1, weight: 47, radius: 0.57,
    atk: 0.3, def: 0.9, sta: 0.55, rEff: 1.0, air: 0.003, contacts: 12, shape: 'ring', steal: 0,
    desc: 'The heaviest wheel: a smooth wall of metal. Smash attacks slide right off.' },
  { id: 'orbit', name: 'Orbit', type: 'Stamina', spin: 1, weight: 36, radius: 0.6,
    atk: 0.2, def: 0.45, sta: 0.92, rEff: 1.18, air: 0.0022, contacts: 8, shape: 'round', steal: 0,
    desc: 'Weight pushed to the rim. Spins forever; light, so easy to push.' },
  { id: 'fulcrum', name: 'Fulcrum', type: 'Balance', spin: 1, weight: 40, radius: 0.57,
    atk: 0.58, def: 0.6, sta: 0.6, rEff: 1.02, air: 0.0032, contacts: 6, shape: 'teeth', steal: 0,
    desc: 'Six square teeth. Good at everything, best at nothing.' },
  { id: 'hornet', name: 'Hornet', type: 'Attack', spin: 1, weight: 39, radius: 0.57,
    atk: 0.7, def: 0.45, sta: 0.42, rEff: 0.98, air: 0.0036, contacts: 12, shape: 'spikes', steal: 0,
    desc: 'Twelve short spikes: a barrage of rapid hits that grinds spin away.' },
  { id: 'serpent', name: 'Serpent', type: 'Attack', spin: -1, weight: 39, radius: 0.57,
    atk: 0.74, def: 0.42, sta: 0.48, rEff: 0.98, air: 0.0035, contacts: 3, shape: 'hook', steal: 0.6,
    desc: 'LEFT SPIN. Rubber-lined hooks steal spin from right-spinners.' },
  { id: 'tempest4d', name: 'Tempest 4D', type: '4D', spin: 1, weight: 44, radius: 0.58, is4D: true,
    rEff: 1.05, shape: 'blade', contacts: 4,
    desc: 'Four blades on a metal frame. Blades forward to smash; turn the frame over and the same blades trail, so hits glance off their ramps and it spins longer.',
    modes: [
      { id: 'attack', name: 'Attack Mode', blurb: 'sheer blade faces lead: big smash hits', flip: false, atk: 0.86, def: 0.42, sta: 0.44, air: 0.0037, steal: 0 },
      { id: 'stamina', name: 'Stamina Mode', blurb: 'same frame turned over: ramps lead, hits glance off, spins longer', flip: true, atk: 0.5, def: 0.52, sta: 0.74, air: 0.0027, steal: 0 },
    ] },
  { id: 'eclipse4d', name: 'Eclipse 4D', type: '4D', spin: -1, weight: 43, radius: 0.58, is4D: true,
    rEff: 1.02, shape: 'hook', contacts: 3,
    desc: 'LEFT SPIN. Three hooks on a metal frame. Hooks forward to smash; turn it over and their rounded backs lead, grinding to drain spin.',
    modes: [
      { id: 'smash', name: 'Smash Mode', blurb: 'hooks lead: they catch and smash', flip: false, atk: 0.84, def: 0.46, sta: 0.45, air: 0.0037, steal: 0.3 },
      { id: 'absorb', name: 'Absorb Mode', blurb: 'frame turned over: rounded backs lead and grind to drain spin', flip: true, atk: 0.46, def: 0.46, sta: 0.52, air: 0.0028, steal: 0.45 },
    ] },
  { id: 'bulwark4d', name: 'Bulwark 4D', type: '4D', spin: 1, weight: 46, radius: 0.58, is4D: true,
    rEff: 1.04, shape: 'saw', contacts: 12,
    desc: 'Twelve saw teeth on a metal frame. Ramps forward and attacks slide off; turn it over and the sheer steps lead, chipping back at every touch.',
    modes: [
      { id: 'guard', name: 'Guard Mode', blurb: 'saw ramps lead: attacks slide off', flip: true, atk: 0.32, def: 0.9, sta: 0.46, air: 0.003, steal: 0 },
      { id: 'counter', name: 'Counter Mode', blurb: 'frame turned over: sheer steps lead and chip back at every touch', flip: false, atk: 0.62, def: 0.72, sta: 0.48, air: 0.0034, steal: 0 },
    ] },
];

// height in mm (sets how tall the top stands). Taller dodges low attacks but topples sooner.
export const TRACKS = [
  { id: 't85', name: 'T85', height: 85, weight: 1.2, atk: 0.04, def: 0.02, sta: 0, stab: 1.1, wings: 0, desc: 'Low and stable. Hits upward into taller tops.' },
  { id: 't100', name: 'T100', height: 100, weight: 1.3, atk: 0.02, def: 0.02, sta: 0.02, stab: 1.0, wings: 0, desc: 'The standard height.' },
  { id: 'w105', name: 'W105', height: 105, weight: 1.9, atk: 0, def: 0.05, sta: 0.04, stab: 1.0, wings: 3, desc: 'Three wings add weight and smooth airflow.' },
  { id: 'd125', name: 'D125', height: 125, weight: 2.6, atk: 0, def: 0.08, sta: 0.04, stab: 0.98, wings: 0, desc: 'A defense disc. Heavy, absorbs knockback.' },
  { id: 'h145', name: 'H145', height: 145, weight: 1.6, atk: 0, def: 0.02, sta: 0.06, stab: 0.82, wings: 0, desc: 'Tall. Low attackers pass underneath its wheel.' },
];

// mu: grip on the stadium (how aggressively it moves). drag: spin lost to friction.
// stab: how quickly it recovers from wobble. kb: knockback resistance.
// 4D tips have a second state they switch to when spin drops below `shiftAt`.
export const TIPS = [
  { id: 'f', name: 'Flat', short: 'F', mu: 0.62, drag: 0.016, stab: 0.55, kb: 0, def: 0, shape: 'flat', desc: 'Flat and grippy: races around in aggressive flower patterns. Wobbles when hit.' },
  { id: 'rf', name: 'Rubber Flat', short: 'RF', mu: 0.95, drag: 0.019, stab: 0.48, kb: 0.08, def: 0, shape: 'rflat', desc: 'Widest and grippiest: the most aggressive and fastest tip. Burns stamina, least stable.' },
  { id: 'sf', name: 'Semi-Flat', short: 'SF', mu: 0.36, drag: 0.014, stab: 0.72, kb: 0.02, def: 0.02, shape: 'semiflat', desc: 'Half flat, half point: moves, then settles. A middle ground.' },
  { id: 's', name: 'Sharp', short: 'S', mu: 0.05, drag: 0.0075, stab: 1.0, kb: -0.05, def: -0.02, shape: 'sharp', desc: 'A fine point: the most stable tip. Settles in the centre and spins forever, but slides when pushed.' },
  { id: 'b', name: 'Ball', short: 'B', mu: 0.2, drag: 0.013, stab: 0.85, kb: 0.1, def: 0.1, shape: 'ball', desc: 'Rounded: rolls with hits and stays upright. A steady defender.' },
  { id: 'wb', name: 'Wide Ball', short: 'WB', mu: 0.26, drag: 0.0135, stab: 0.95, kb: 0.16, def: 0.16, shape: 'wball', desc: 'A wide dome: very hard to topple or push.' },
  { id: 'shift4d', name: 'Shift 4D', short: 'XS', is4D: true, mu: 0.75, drag: 0.024, stab: 0.52, kb: 0.04, def: 0, shape: 'shift',
    shiftAt: 0.5, after: { mu: 0.05, drag: 0.01, stab: 0.95, kb: -0.02, def: 0 },
    desc: '4D: attacks as a flat, then snaps to a sharp at half spin.' },
  { id: 'gyro4d', name: 'Gyro Ball 4D', short: 'GB', is4D: true, mu: 0.14, drag: 0.013, stab: 0.9, kb: 0.05, def: 0.04, shape: 'gyro',
    desc: '4D: a free-spinning bearing ball. Barely loses spin.' },
];

export const byId = (list, id) => list.find((p) => p.id === id) ?? list[0];

// Resolve a build ({bolt, ring, wheel, mode, track, tip}) into the numbers physics uses.
export function resolveBuild(build) {
  const bolt = byId(BOLTS, build.bolt);
  const ring = byId(RINGS, build.ring);
  const wheel = byId(WHEELS, build.wheel);
  const track = byId(TRACKS, build.track);
  const tip = byId(TIPS, build.tip);
  const mode = wheel.is4D ? (wheel.modes.find((m) => m.id === build.mode) ?? wheel.modes[0]) : null;
  const w = mode ? { ...wheel, ...mode } : wheel;
  const weight = bolt.weight + ring.weight + wheel.weight + track.weight + 1.5;
  const atk = clamp01(w.atk + ring.atk + track.atk + tip.mu * 0.12);
  const def = clamp01(w.def + ring.def + track.def + tip.def + tip.kb * 0.5 + (weight - 40) * 0.006);
  const sta = clamp01(w.sta + ring.sta + track.sta + (0.02 - tip.drag) * 6 - w.air * 20 + 0.06);
  return {
    parts: { bolt, ring, wheel, track, tip, mode },
    spin: wheel.spin,
    weight,
    mass: weight / 42,
    radius: wheel.radius,
    rEff: w.rEff,
    air: w.air,
    contacts: w.contacts,
    shape: w.shape,
    flip: !!w.flip,
    ...shapeStats(w.shape, w.contacts, !!w.flip),
    steal: w.steal,
    atk, def, sta,
    height: track.height,
    trackStab: track.stab,
    wings: track.wings,
    tip,
    type: classify(atk, def, sta),
  };
}

function classify(atk, def, sta) {
  const m = Math.max(atk, def, sta);
  if (m - Math.min(atk, def, sta) < 0.16) return 'Balance';
  if (m === atk) return 'Attack';
  if (m === def) return 'Defense';
  return 'Stamina';
}

const clamp01 = (v) => Math.max(0, Math.min(1, v));

export const DEFAULT_BUILD = { bolt: 'comet', ring: 'gale', wheel: 'talon', mode: null, track: 't85', tip: 'rf' };

// Original rival bladers.
export const RIVALS = [
  { id: 'kestrel', name: 'Kestrel', title: 'the Diver', style: 'attack',
    build: { bolt: 'fang', ring: 'gale', wheel: 'talon', track: 'w105', tip: 'f' } },
  { id: 'monolith', name: 'Monolith', title: 'the Unmoved', style: 'defense',
    build: { bolt: 'crown', ring: 'bastion', wheel: 'rampart', track: 't100', tip: 'wb' } },
  { id: 'drift', name: 'Drift', title: 'the Patient', style: 'stamina',
    build: { bolt: 'wave', ring: 'halo', wheel: 'orbit', track: 'h145', tip: 's' } },
  { id: 'umbra', name: 'Umbra', title: 'the Thief', style: 'stamina',
    build: { bolt: 'eye', ring: 'frost', wheel: 'eclipse4d', mode: 'absorb', track: 'h145', tip: 'gyro4d' } },
  { id: 'vortex', name: 'Vortex', title: 'the Storm', style: 'attack',
    build: { bolt: 'flame', ring: 'ember', wheel: 'tempest4d', mode: 'attack', track: 't100', tip: 'shift4d' } },
  { id: 'anvil', name: 'Anvil', title: 'the Wall', style: 'defense',
    build: { bolt: 'comet', ring: 'bastion', wheel: 'bulwark4d', mode: 'guard', track: 'd125', tip: 'b' } },
];
