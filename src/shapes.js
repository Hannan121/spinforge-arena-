// Wheel outlines, shared by the renderer (what you see) and the physics (how it hits),
// so a wheel always fights the way it looks.
//
// profile(shape, u) is the rim's radius (as a fraction of the wheel's radius) at u, the
// position within one contact segment (0..1). A wheel with n contacts repeats it n times.

const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function profile(shape, u) {
  switch (shape) {
    // long ramp, then a sheer drop: a big hooked blade
    case 'blade': return u < 0.78 ? 0.68 + 0.32 * Math.pow(u / 0.78, 1.7) : 0.68 + 0.32 * ((1 - u) / 0.22) ** 0.6;
    // rounded hook
    case 'hook': return u < 0.62 ? 0.74 + 0.26 * Math.sin((u / 0.62) * Math.PI / 2) : 0.74 + 0.26 * ((1 - u) / 0.38) ** 2;
    // square teeth
    case 'teeth': return 0.83 + 0.17 * ss(0.12, 0.22, u) * (1 - ss(0.62, 0.72, u));
    // many small, sharp bumps
    case 'spikes': return 0.9 + 0.1 * (1 - Math.abs(u * 2 - 1)) ** 1.5;
    // gentle scallops
    case 'round': return 0.965 + 0.035 * Math.cos(u * Math.PI * 2);
    // almost a perfect circle
    case 'ring': return 0.985 + 0.015 * Math.cos(u * Math.PI * 2);
    default: return 1;
  }
}

// What the outline means in a fight, measured from the outline itself.
//  smash:   how deep and sheer the protrusions are -> big, knock-you-flying hits
//  barrage: how many protrusions there are (that actually stick out) -> rapid small hits that drain spin
//  smooth:  how round the rim is -> other tops' protrusions slide off it
const cache = new Map();
export function shapeStats(shape, contacts) {
  const key = shape + contacts;
  if (cache.has(key)) return cache.get(key);
  let min = Infinity, max = -Infinity, steep = 0;
  const N = 400;
  let prev = profile(shape, 0);
  for (let i = 1; i <= N; i++) {
    const u = i / N;
    const p = profile(shape, u % 1);
    min = Math.min(min, p); max = Math.max(max, p);
    // slope per radian of rim, so more contacts make each edge steeper
    steep = Math.max(steep, Math.abs(p - prev) * N * contacts / (Math.PI * 2));
    prev = p;
  }
  const depth = max - min;
  const smash = clamp01((depth / 0.3) * (0.55 + 0.45 * clamp01(steep / 1.5)));
  // bumps shallower than a few percent of the radius are just a smooth rim
  const barrage = clamp01(((contacts - 2) / 10) * clamp01((depth - 0.05) / 0.05));
  const smooth = clamp01(1 - depth / 0.22);
  const res = { depth, smash, barrage, smooth };
  cache.set(key, res);
  return res;
}

const clamp01 = (v) => Math.max(0, Math.min(1, v));
