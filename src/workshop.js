// The workshop: parts you design yourself. A custom part is kept as its settings (params);
// these turn the settings into a fusion wheel or a tip like the ones in content/. Its
// numbers come from its shape, measured the same way as every other part's, so the
// physics fights it the way it looks and no design is best at everything.

import { rimStats } from './shapes.js';
import { TIP_H } from './content/tips.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const clamp01 = (v) => clamp(v, 0, 1);
const lerp = (a, b, t) => a + (b - a) * t;
const ss = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };

// ---------- fusion wheels ----------
// The settings, with their ranges. n: how many protrusions. depth: how far they stand out
// (a share of the wheel's radius). width: how much of each segment one covers. front and
// back: its leading and trailing faces, from sheer (0) to a long ramp (1). weight: grams.
// rim: how much of that weight is pushed out to the rim, within what the weight allows.
export const WHEEL_SLIDERS = [
  { key: 'n', label: 'Protrusions', min: 1, max: 12, step: 1, fmt: (v) => String(v) },
  { key: 'depth', label: 'Depth', min: 0.04, max: 0.34, step: 0.01, fmt: (v) => Math.round(v * 100) + '%' },
  { key: 'width', label: 'Width', min: 0.15, max: 0.9, step: 0.01, fmt: (v) => Math.round(v * 100) + '%' },
  { key: 'front', label: 'Leading face', min: 0, max: 1, step: 0.01, fmt: (v) => (v < 0.15 ? 'sheer' : v > 0.7 ? 'ramp' : 'sloped') },
  { key: 'back', label: 'Back face', min: 0, max: 1, step: 0.01, fmt: (v) => (v < 0.15 ? 'sheer' : v > 0.7 ? 'ramp' : 'sloped') },
  { key: 'weight', label: 'Weight', min: 34, max: 48, step: 0.5, fmt: (v) => v.toFixed(1) + 'g' },
  { key: 'rim', label: 'Weight at rim', min: 0, max: 1, step: 0.01, fmt: (v) => Math.round(v * 100) + '%' },
];
export const WHEEL_DEFAULTS = { n: 3, depth: 0.26, width: 0.5, front: 0.05, back: 0.75, weight: 41, rim: 0.4, spin: 1 };

// Weight out at the rim spins longer, but a wheel can only hold so much there: the heavier
// it is, the less of it can sit at the rim (weight x rEff^2 stays at most 50, as the
// stock wheels' do).
export const rEffRange = (weight) => [0.88, Math.min(1.2, Math.sqrt(50 / weight))];

// The outline of one segment, as written for shapes.js (which reads it mirrored, so u runs
// against the rim's motion): a base circle, and a protrusion in the middle with its
// leading face first and its back face at the end.
export function wheelOutline(p) {
  const depth = clamp(p.depth, 0.01, 0.4), width = clamp(p.width, 0.05, 0.95);
  const base = 1 - depth;
  const s = 0.5 - width / 2, e = 0.5 + width / 2;
  // (profile() in shapes.js reads every outline mirrored, so the face written at the end of
  // the segment is the one that trails on the wheel: the leading face goes first here)
  let bl = width * (0.04 + 0.9 * clamp01(p.front)), fl = width * (0.04 + 0.9 * clamp01(p.back));
  const k = Math.min(1, (width * 0.98) / (bl + fl)); bl *= k; fl *= k;
  return (u) => {
    if (u <= s || u >= e) return base;
    let h = 1;
    if (u < s + bl) h = Math.min(h, ss((u - s) / bl));
    if (u > e - fl) h = Math.min(h, ss((e - u) / fl));
    return base + depth * h;
  };
}

export function wheelStats(p) {
  const shape = wheelOutline(p);
  const r = rimStats({ shape, n: p.n });
  const [lo, hi] = rEffRange(p.weight);
  const rEff = lerp(lo, hi, clamp01(p.rim));
  // fitted to the stock wheels: smash and barrage make an attacker, a smooth heavy rim a
  // defender, weight at the rim (and little to catch the air) a stamina wheel
  const atk = clamp(0.22 + 0.62 * r.smash + 0.48 * r.barrage, 0.2, 0.9);
  const def = clamp(0.28 + 0.5 * r.smooth * clamp01((p.weight - 34) / 12) + 0.15 * (1 - r.smash), 0.2, 0.9);
  const sta = clamp(0.34 + 1.4 * (rEff - 0.92) + 0.2 * r.smooth - 0.08 * r.smash, 0.2, 0.92);
  const air = 0.0023 + 0.0014 * clamp01((r.depth * Math.sqrt(Math.max(1, r.count))) / 0.55);
  return { shape, rim: r, rEff, atk, def, sta, air };
}

const typeOf = (atk, def, sta) => {
  const m = Math.max(atk, def, sta);
  if (m - Math.min(atk, def, sta) < 0.16) return 'Balance';
  return m === atk ? 'Attack' : m === def ? 'Defense' : 'Stamina';
};

export function makeWheel(p, { id, name, rev = 0 }) {
  const s = wheelStats(p);
  const words = s.rim.smash > 0.55 ? 'big smash hits' : s.rim.barrage > 0.45 ? 'a barrage of rapid hits' : s.rim.smooth > 0.7 ? 'a smooth rim that smash attacks slide off' : 'a mix of hits';
  return {
    id, name, rev, custom: true, params: { ...p },
    type: typeOf(s.atk, s.def, s.sta), spin: p.spin < 0 ? -1 : 1, weight: p.weight, radius: 0.58,
    atk: s.atk, def: s.def, sta: s.sta, rEff: s.rEff, air: s.air, contacts: p.n, shape: s.shape, steal: 0,
    desc: `Your design${p.spin < 0 ? ', LEFT SPIN' : ''}: ${p.n} protrusion${p.n > 1 ? 's' : ''}, ${p.weight}g, built for ${words}.`,
  };
}

// ---------- tips ----------
// kind: flat (races round and attacks), ball (rolls and defends) or point (stands still
// and spins). width: how wide it is. grip: hard plastic (0) to rubber (1). Wider and
// grippier always costs something: spin, balance or both.
export const TIP_KINDS = [
  { id: 'flat', name: 'Flat' }, { id: 'ball', name: 'Ball' }, { id: 'point', name: 'Point' },
];
export const TIP_SLIDERS = [
  { key: 'width', label: 'Width', min: 0, max: 1, step: 0.01, fmt: (v) => Math.round(v * 100) + '%' },
  { key: 'grip', label: 'Grip', min: 0, max: 1, step: 0.01, fmt: (v) => (v < 0.25 ? 'hard' : v > 0.6 ? 'rubber' : 'medium') },
];
export const TIP_DEFAULTS = { kind: 'flat', width: 0.5, grip: 0.3 };

const RUBBER = { color: '#d23b3b', rough: 0.9 };

export function tipSpec(p) {
  const w = clamp01(p.width), g = clamp01(p.grip);
  if (p.kind === 'ball') {
    const r = lerp(0.04, 0.13, w), sy = r > 0.09 ? lerp(1, 0.62, (r - 0.09) / 0.04) : 1;
    const parts = [{ ball: r, y: r * sy, sy }];
    const top = 2 * r * sy;
    if (top < TIP_H) parts.push({ cyl: [0.09, Math.min(0.085, r * 0.9), TIP_H - r * sy], y: r * sy + (TIP_H - r * sy) / 2 });
    return {
      mu: 0.16 + 0.1 * w + 0.3 * g, drag: 0.012 + 0.0015 * w + 0.008 * g, stab: 0.8 + 0.15 * w - 0.1 * g,
      kb: 0.06 + 0.1 * w, def: 0.06 + 0.1 * w,
      // (spin drag 0.75x the old: a ball rolls round the bowl now, and the rolling costs spin)
      contact: { kind: 'ball', rise: 0.35, r, a: 0.025 + 0.3 * r, spinDrag: 0.75 * (0.0031 - 0.0004 * w + 0.0012 * g), couple: 0.12 + 0.05 * g },
      look: { ...(g > 0.6 ? RUBBER : {}), parts },
    };
  }
  if (p.kind === 'point') {
    // a narrow point is a tall cone; a wide one a short, stout 45° cone under a ribbed body
    const cr = lerp(0.07, 0.13, w), ch = lerp(TIP_H, 0.075, w);
    const parts = [{ cone: [Math.min(cr, ch * 1.05), ch] }];
    if (ch < TIP_H - 0.004) {
      const bh = TIP_H - ch;
      parts.push({ cyl: [cr, Math.min(cr, ch * 1.05), bh], y: ch + bh / 2 });
      parts.push({ ribs: [cr, bh * 0.8, 20], y: ch + bh / 2, w: 0.012 });
    }
    return {
      mu: 0.05 + 0.08 * w + 0.25 * g, drag: 0.0075 + 0.003 * w + 0.006 * g, stab: 1 - 0.05 * w - 0.1 * g,
      kb: -0.05 + 0.17 * w, def: -0.02 + 0.14 * w,
      // a point skates across the floor (skate: sideways friction only) and stands itself up
      // slowly, so it loops round the bowl as the stock points do; its spin drag is raised to
      // keep its spin time (1.5x for a fine sharp point, 1.1x for a stout defense cone)
      contact: { kind: 'ball', rise: 0.15 * (1 - 0.2 * w), skate: 0.3, r: 0.012 + 0.008 * w, a: 0.004 + 0.003 * w, spinDrag: lerp(1.5, 1.1, w) * (0.0024 + 0.0008 * w + 0.001 * g), couple: 0.3 - 0.1 * w },
      look: { ...(g > 0.6 ? RUBBER : {}), parts },
    };
  }
  // flat
  const r = lerp(0.045, 0.09, w), wide = Math.min(1, w * 2);
  return {
    mu: 0.4 + 0.26 * Math.sqrt(w) + 0.33 * g, drag: 0.014 + 0.003 * w + 0.008 * g, stab: 0.72 - 0.25 * w - 0.1 * g,
    kb: 0.02 + 0.06 * g, def: 0.02 - 0.04 * w,
    contact: { kind: 'flat', rise: 0.07, th: lerp(0.12, 0.16, w), r, a: r * 0.72, edge: lerp(0.012, 0.024, w),
      spinDrag: 0.003 + 0.0012 * g, couple: 0.13, drive: lerp(0.15, 0.22, wide), driveTo: lerp(0.6, 0.7, wide) },
    look: { ...(g > 0.6 ? RUBBER : {}), parts: [{ cyl: [r + 0.03, r + 0.008, TIP_H], y: TIP_H / 2 }] },
  };
}

// a short code for build names ("Talon T85RF"): the name's initials
const initials = (name) => (name.match(/[A-Za-z0-9]+/g) ?? ['C']).map((x) => x[0].toUpperCase()).join('').slice(0, 3);

export function makeTip(p, { id, name, rev = 0 }) {
  const s = tipSpec(p);
  const what = p.kind === 'flat' ? 'races round and attacks' : p.kind === 'ball' ? 'rolls with hits and stays upright' : 'settles in the centre and spins';
  return {
    id, name, rev, custom: true, params: { ...p }, short: initials(name),
    ...s,
    desc: `Your design: a ${p.width < 0.35 ? 'narrow' : p.width > 0.7 ? 'wide' : 'medium'} ${p.grip > 0.6 ? 'rubber ' : ''}${p.kind === 'point' ? 'point' : p.kind} that ${what}.`,
  };
}

// ---------- saving ----------
// Saved as { wheels: [{id, name, rev, params}], tips: [...] }. Bad entries are dropped.
const num = (v, lo, hi, d) => (Number.isFinite(+v) ? clamp(+v, lo, hi) : d);
export function cleanWheelParams(p = {}) {
  const d = WHEEL_DEFAULTS, out = {};
  for (const s of WHEEL_SLIDERS) out[s.key] = num(p[s.key], s.min, s.max, d[s.key]);
  out.n = Math.round(out.n);
  out.spin = p.spin === -1 ? -1 : 1;
  return out;
}
export function cleanTipParams(p = {}) {
  const d = TIP_DEFAULTS;
  return {
    kind: TIP_KINDS.some((k) => k.id === p.kind) ? p.kind : d.kind,
    width: num(p.width, 0, 1, d.width), grip: num(p.grip, 0, 1, d.grip),
  };
}
// (names show up in menus and build labels: no markup characters)
export const cleanName = (s, fallback) => (String(s ?? '').replace(/[\u0000-\u001f<>&"'`\\]/g, '').replace(/\s+/g, ' ').trim().slice(0, 20) || fallback);
export const newId = (kind) => `my${kind}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;

// Put the saved parts into the part lists (before any build is read)
export function registerCustom(custom, WHEELS, TIPS) {
  const out = { wheels: [], tips: [] };
  for (const e of Array.isArray(custom?.wheels) ? custom.wheels : []) {
    if (!e || typeof e.id !== 'string' || !e.id.startsWith('mywheel-') || WHEELS.some((w) => w.id === e.id)) continue;
    const w = makeWheel(cleanWheelParams(e.params), { id: e.id, name: cleanName(e.name, 'My wheel'), rev: e.rev | 0 });
    WHEELS.push(w); out.wheels.push(w);
  }
  for (const e of Array.isArray(custom?.tips) ? custom.tips : []) {
    if (!e || typeof e.id !== 'string' || !e.id.startsWith('mytip-') || TIPS.some((t) => t.id === e.id)) continue;
    const t = makeTip(cleanTipParams(e.params), { id: e.id, name: cleanName(e.name, 'My tip'), rev: e.rev | 0 });
    TIPS.push(t); out.tips.push(t);
  }
  return out;
}
export const customSave = (WHEELS, TIPS) => ({
  wheels: WHEELS.filter((w) => w.custom).map(({ id, name, rev, params }) => ({ id, name, rev, params })),
  tips: TIPS.filter((t) => t.custom).map(({ id, name, rev, params }) => ({ id, name, rev, params })),
});
