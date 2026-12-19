// Wheel outlines, shared by the renderer (what you see) and the physics (how it hits),
// so a wheel always fights the way it looks.
//
// profile(shape, u) is a piece's radius (as a fraction of the wheel's radius) at u, the
// position within one segment (0..1). A piece with n segments repeats it n times.
// u runs the way the rim moves as the wheel spins. The outlines below are written with
// each protrusion's long curved ramp first and its sheer hooked tip at the end of its
// segment (u -> 1); profile() mirrors them as it reads them, so on the wheel the curved
// back sweeps into the spin first and the hooked tip trails, as on a real metal wheel.
// (rimStats measures the outline as written, its hooked tip forward: see there.)

const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// The outlines, by name. Add your own here, or give a wheel its own function instead of a
// name (shape: (u) => radius).
export const PROFILES = {
  // long ramp, then a sheer drop: a big hooked blade
  blade: (u) => u < 0.78 ? 0.68 + 0.32 * Math.pow(u / 0.78, 1.7) : 0.68 + 0.32 * ((1 - u) / 0.22) ** 0.6,
  // rounded hook
  hook: (u) => u < 0.62 ? 0.74 + 0.26 * Math.sin((u / 0.62) * Math.PI / 2) : 0.74 + 0.26 * ((1 - u) / 0.38) ** 2,
  // square teeth
  teeth: (u) => 0.83 + 0.17 * ss(0.12, 0.22, u) * (1 - ss(0.62, 0.72, u)),
  // many small, sharp bumps
  spikes: (u) => 0.9 + 0.1 * (1 - Math.abs(u * 2 - 1)) ** 1.5,
  // gentle scallops
  round: (u) => 0.965 + 0.035 * Math.cos(u * Math.PI * 2),
  // almost a perfect circle
  ring: (u) => 0.985 + 0.015 * Math.cos(u * Math.PI * 2),
  // three main wings with small gaps between them, each split into four sub-wings like
  // feathers that grow toward its hooked end; the first curves gently up out of the gap, so
  // the wing meets the other top with a slope, not a wall (d: degrees along a third of a turn)
  subWings: (u) => {
    const d = u * 120;
    if (d >= 102) return 0.72;
    if (d > 99) return 0.72 + 0.28 * (1 - ss(99, 102, d));
    if (d < 28) return 0.72 + 0.18 * Math.sin((d / 28) * Math.PI / 2) ** 1.4;   // out of the gap
    const k = Math.min(3, Math.floor((d - 28) / 18)), t = (d - 28 - 18 * k) / 18; // the sub-wings
    const peak = [0.93, 0.96, 0.985, 1][k];
    return 0.88 + (peak - 0.88) * Math.sin(Math.min(1, t / 0.85) * Math.PI / 2) * (1 - ss(0.88, 1, t) * (k < 3 ? 1 : 0));
  },
  // four broad wings that slope gently up into tiny gaps: nearly round, so blows glance off
  slopeQuad: (u) => {
    const d = u * 90;
    if (d > 87) return 0.89;
    return 0.89 + 0.11 * (d / 84) ** 0.8 * (1 - ss(84, 87, d));
  },
  // three heavy heads: a long ramp climbing to a jaw, then the head, then its sheer back
  dragonHead: (u) => {
    const d = u * 120;
    if (d > 104) return 0.7;
    const ramp = 0.7 + 0.24 * ss(0, 70, d);
    const jaw = 0.06 * Math.exp(-(((d - 58) / 6) ** 2));
    const head = d > 74 ? 0.94 + 0.06 * Math.sin(Math.min(1, (d - 74) / 18) * Math.PI / 2) : 0;
    return Math.max(ramp + jaw, head) * (d > 98 ? 1 - (1 - 0.7 / 1) * ss(98, 104, d) : 1);
  },
  // six small flame tips on a nearly round rim, each a soft rise to a point
  flameTips: (u) => 0.93 + 0.07 * (u < 0.75 ? Math.sin((u / 0.75) * Math.PI / 2) ** 2 : 1 - ss(0.75, 1, u)),
  // three exposed points: a long curved back climbing to a rounded head that juts out at the
  // front, then a sheer face and a deep open gap in front of it, so the other rim meets the
  // head, not a slope (what the best real attack wheels have and the weak ones cover up)
  strixPoints: (u) => {
    const d = u * 120;
    if (d > 106) return 0.68;
    if (d > 99) return 0.68 + 0.32 * (1 - ss(99, 106, d));
    const back = 0.68 + 0.27 * Math.sin(Math.min(1, d / 78) * Math.PI / 2) ** 1.25;
    const head = 0.95 + 0.05 * Math.sin(Math.min(1, Math.max(0, (d - 74) / 22)) * Math.PI / 2);
    return d < 74 ? back : head;
  },
  // balance: per half turn, a smash wing (ramp up, sheer face) and a broad rounded deflect arc,
  // so it can strike and also turn blows aside
  crossBalance: (u) => {
    if (u < 0.5) {
      const t = u / 0.5;
      return t < 0.8 ? 0.76 + 0.24 * (t / 0.8) ** 1.4 : 0.76 + 0.24 * (1 - ss(0.86, 0.93, t));
    }
    const t = (u - 0.5) / 0.5;
    return 0.76 + 0.22 * Math.sin(Math.PI * Math.min(1, Math.max(0, (t - 0.08) / 0.84))) ** 0.5;
  },
  // balance: three heavy rounded lobes, each with a short sheer step at its front: mostly
  // smooth (blows glance off) with three small faces to bite with
  crestLobes: (u) => {
    const d = u * 120;
    if (d > 100) return 0.86;
    return 0.86 + 0.13 * Math.sin(Math.min(1, d / 70) * Math.PI / 2) ** 0.8 * (1 - ss(95, 100, d));
  },
  // ---- 4D pieces: a core and a metal frame that sits on it ----
  // a core: a disc with swept blades (a ramp, then a sheer face)
  sweptCore: (u) => Math.max(0.7, u < 0.42 ? 0 : u < 0.86 ? 0.7 + 0.25 * ((u - 0.42) / 0.44) ** 1.3 : 0.95 - 0.25 * ss(0.86, 0.93, u)),
  // a frame: a thin band with swept blades that reach the full radius
  sweptFrame: (u) => Math.max(0.7, u < 0.55 ? 0 : u < 0.9 ? 0.7 + 0.3 * ((u - 0.55) / 0.35) ** 1.2 : 1 - 0.3 * ss(0.9, 0.96, u)),
  // ---- Tempest 4D: an open ring core with three pairs of fins, and a ring frame with
  // three more fins that drop into the gaps between them ----
  // one fin: a squared heel, a curved back climbing to its tip, a squared toe (t: 0..1 along
  // it, as written). Fins that sit end to end meet heel to toe above the middle of the
  // rim's depth, so a row of them reads, and hits, as one long wing
  fin: (t) => t < 0 || t > 1 ? 0.72 : 0.88 + 0.12 * Math.sin(Math.min(1, t / 0.8) * Math.PI / 2) ** 1.3 * (1 - ss(0.8, 1, t)),
  // the core, per third of a turn: fin A (26 deg), a gap one frame fin wide (24 deg), fin B
  // (26 deg), then a wide gap (44 deg)
  pairCore: (u) => {
    const d = u * 120;
    return d <= 26 ? PROFILES.fin(d / 26) : d < 50 ? 0.72 : d <= 76 ? PROFILES.fin((d - 50) / 26) : 0.72;
  },
  // the frame, per third of a turn: one fin (26 deg: a degree longer each end than the gap
  // it fills, so it meets the fins either side without a crack) on a ring that sits inside
  // the core's band
  ringFrame: (u) => (u * 120 <= 26 ? PROFILES.fin((u * 120) / 26) : 0.72),
  // a core with three wide square teeth (each half its segment)
  teethCore: (u) => 0.72 + 0.23 * ss(0.25, 0.3, u) * (1 - ss(0.7, 0.75, u)),
  // a frame of three wide blocks: a ramp at the back, a flat top, a sheer fang at the front.
  // Each block is centred a quarter of the way along its segment, so turning the frame
  // over moves the blocks half a segment: from over the core's teeth to over its gaps.
  fangFrame: (u) => {
    const v = (u + 0.25) % 1;
    return 0.72 + 0.28 * ss(0.1, 0.3, v) * (1 - ss(0.82, 0.86, v));
  },
  // a core with big hooks (curved ramp, sheer tip)
  hookCore: (u) => Math.max(0.72, u < 0.3 ? 0 : u < 0.8 ? 0.72 + 0.28 * Math.sin(((u - 0.3) / 0.5) * Math.PI / 2) : 1 - 0.28 * ss(0.8, 0.86, u)),
  // a frame with rounded rubber pads
  padFrame: (u) => 0.74 + 0.22 * (u > 0.29 && u < 0.71 ? 0.5 - 0.5 * Math.cos(((u - 0.29) / 0.42) * Math.PI * 2) : 0),
  // ---- dual-spin pieces: symmetric, so they fight the same either way round ----
  // a thick core of three broad wings, each tapering to a sharp point at its middle that
  // smashes whichever way it spins, with three angular indents down each flank, larger
  // toward the root, for smaller spiking hits; between the wings the body steps down to a
  // rim where the plastic frame runs (d: degrees from a wing's point, per third of a turn)
  triWingCore: (u) => {
    const d = Math.min(u, 1 - u) * 120;
    if (d > 43) return 0.7;
    const flank = 1 - 0.12 * (d / 40) ** 0.65;
    // indents: [where, half-width, depth], V-shaped
    const notch = [[11, 1.8, 0.016], [20, 2.6, 0.026], [29, 3.4, 0.038]].reduce((m, [c, w, k]) => m + k * Math.max(0, 1 - Math.abs(d - c) / w), 0);
    return d > 40 ? 0.7 + (flank - 0.7) * (1 - ss(40, 43, d)) : flank - notch;
  },
  // a plastic frame: in each gap between the wings, a smooth arc along the rim, a broad
  // rounded bumper reaching nearly as far out as the wings' points when it's out, so blows
  // glide off it (its defense mode)
  triPlastic: (u) => {
    const d = Math.abs(u - 0.5) * 120;
    return d < 21 ? 0.7 + 0.27 * Math.sqrt(Math.max(0, 1 - (d / 21) ** 4)) : 0.7;
  },
};

export function profile(shape, u) {
  return (typeof shape === 'function' ? shape : PROFILES[shape])?.(1 - u) ?? 1;
}

const cache = new Map();

// ---- the whole rim ----
// A wheel is one piece ({shape, n}) or, for a 4D wheel, a core and a frame. A mode moves the
// frame on the core: turns it (rot, in radians, along the way the rim moves; parts.js
// mirrors a mode's turn along with the outlines) and/or turns it over (flip, which mirrors it). Wherever either piece reaches further out, that's the rim.
// theta runs the way the rim moves, so a face where the radius drops as theta grows leads.
export function pieceR(piece, theta, rot = 0, flip = false) {
  let t = theta - rot;
  if (flip) t = -t;
  const u = ((((t / (Math.PI * 2)) * piece.n) % 1) + 1) % 1;
  return profile(piece.shape, u);
}
export function rimR(w, theta) {
  if (!w.core) return pieceR(w, theta);
  // frameScale: a frame whose pieces slide in and out (spring-out shields)
  return Math.max(pieceR(w.core, theta), pieceR(w.frame, theta, w.rot ?? 0, !!w.flip) * (w.frameScale ?? 1));
}

// What a rim means in a fight, measured from the rim itself:
//  smash:   deep protrusions with a sheer leading face and room in front of them to catch
//           the other top -> big hits. The same blade leading with a ramp glances off.
//  barrage: how many protrusions stick out -> rapid small hits that grind spin away
//  smooth:  how little there is to catch on: a round rim, a rim mostly covered by blocks
//           with narrow gaps, or protrusions that meet the other top with a ramp
// how far out the rim reaches at theta, and how hard it is there: 1 for metal, less where
// a rubber or plastic piece is the outermost (it gives, and damps the hit)
const GIVE = { rubber: 0.3, plastic: 0.6 };
function rimPart(w, theta) {
  if (!w.core) return { r: pieceR(w, theta), hard: 1 };
  const c = pieceR(w.core, theta), f = pieceR(w.frame, theta, w.rot ?? 0, !!w.flip) * (w.frameScale ?? 1);
  const soft = w.frame.rubber ? GIVE.rubber : w.frame.plastic ? GIVE.plastic : 1;
  return { r: Math.max(c, f), hard: f >= c - 0.02 ? soft : 1 };
}
export function rimStats(w, key = null) {
  // a key names the rim for the cache (outlines given as functions can't be compared)
  if (key && cache.has(key)) return cache.get(key);
  const N = 1440, d = (Math.PI * 2) / N;
  const r = [], hard = [];
  for (let i = 0; i < N; i++) { const p = rimPart(w, i * d); r.push(p.r); hard.push(p.hard); }
  // lead: how sharply the rim rises into the other top as it comes round, measured over
  // the leading 20 degrees of each protrusion, so a blade that sweeps its curved back into
  // the spin counts by how fast that back climbs, not only a sheer wall. Rubber or plastic
  // that leads gives instead of striking: it counts for less (GIVE).
  const W = 80; // samples: 20 degrees
  let min = Infinity, max = -Infinity, lead = 0;
  for (let i = 0; i < N; i++) {
    min = Math.min(min, r[i]); max = Math.max(max, r[i]);
    // j is just ahead of i along the spin, so it meets the other top first: the rim
    // climbing from j back to i is a leading face, rubber if rubber stands out midway up it
    const j = (i + W) % N;
    lead = Math.max(lead, ((r[i] - r[j]) / (W * d)) * hard[(i + W / 2) % N]);
  }
  const depth = max - min;
  // protrusions: runs of rim that stand out above the middle of the depth
  const mid = min + depth * 0.5;
  let count = 0, covered = 0;
  for (let i = 0; i < N; i++) {
    if (r[i] > mid && r[(i + N - 1) % N] <= mid) count++;
    if (r[i] > max - 0.06) covered++;
  }
  if (depth < 0.02) count = 0;
  // soft: how much of what stands out is rubber or plastic, weighted by how much it gives
  let outer = 0, give = 0;
  for (let i = 0; i < N; i++) if (r[i] > mid) { outer++; give += 1 - hard[i]; }
  const soft = outer ? give / outer : 0;
  const coverage = covered / N;
  const sheer = clamp01(lead / LEAD_FULL);
  // fewer, bigger protrusions leave room to dig into the other rim, and so does a rim that
  // is open: narrow notches between blocks can't catch anything
  const room = clamp01(Math.sqrt(4 / Math.max(4, count)));
  const open = Math.min(1, (1 - coverage) * 1.6);
  const smash = clamp01((depth / 0.3) * (0.4 + 0.6 * sheer) * room * open);
  const barrage = clamp01(((count - 2) / 10) * clamp01((depth - 0.04) / 0.05) * (0.2 + 0.8 * clamp01(lead / LEAD_FULL / 0.33) ** 2));
  // (no rim is perfectly smooth: some catch is always possible)
  const smooth = Math.min(0.95, clamp01(1 - (depth / 0.22) * (0.4 + 0.6 * sheer) * (0.3 + 0.7 * open)));
  const res = { depth, smash, barrage, smooth, lead, count, coverage, soft };
  if (key) cache.set(key, res);
  return res;
}

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const LEAD_FULL = 0.35; // a lead this steep (radius per radian, over 20 degrees) counts as fully sheer
