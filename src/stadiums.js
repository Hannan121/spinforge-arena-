// Stadium shapes. h(r) is the floor height at distance r from the centre; dh(r) its slope.
// pockets: gaps in the wall (angle in radians, measured as atan2(z, x)) that a top can leave through.
// hop: outward speed at the wall needed to fly over it. Infinity = can't.

const deg = Math.PI / 180;

export const STADIUMS = [
  {
    id: 'classic', name: 'Classic Bowl', R: 6, wallH: 0.75, hop: 3.2,
    pockets: [90, 210, 330].map((a) => ({ a: a * deg, w: 22 * deg })),
    h: (r) => 0.03 * r * r,
    dh: (r) => 0.06 * r,
    floor: '#1d2a44', line: '#3d5a8a', wall: '#2c3e63', accent: '#56b6ff',
    desc: 'A smooth bowl with three exit pockets. Fair for every type.',
  },
  {
    id: 'cyclone', name: 'Cyclone Ridge', R: 6, wallH: 0.8, hop: 2.8,
    pockets: [30, 150, 270].map((a) => ({ a: a * deg, w: 16 * deg })),
    ridge: { r: 4.2, w: 0.5, boost: 6 },
    h: (r) => 0.035 * r * r + 0.3 * Math.exp(-(((r - 4.2) / 0.45) ** 2)),
    dh: (r) => 0.07 * r - 0.3 * 2 * ((r - 4.2) / 0.2025) * Math.exp(-(((r - 4.2) / 0.45) ** 2)),
    floor: '#2a1838', line: '#7a3d8a', wall: '#4b2a5e', accent: '#ff5df2',
    desc: 'A raised rail slings gripping tips around at speed. Attackers love it.',
  },
  {
    id: 'well', name: 'Gravity Well', R: 6, wallH: 1.3, hop: Infinity,
    pockets: [],
    h: (r) => (r < 1.2 ? 0.02 * r * r : 0.0288 + 0.15 * (r - 1.2) ** 1.45 + 0.048 * (r - 1.2)),
    dh: (r) => (r < 1.2 ? 0.04 * r : 0.15 * 1.45 * (r - 1.2) ** 0.45 + 0.048),
    floor: '#14302a', line: '#2f7a62', wall: '#1f4a3f', accent: '#5dffb4',
    desc: 'Steep, walled and inescapable. Only spin decides it.',
  },
  {
    id: 'mesa', name: 'Open Mesa', R: 6, wallH: 0, hop: 0, open: true,
    pockets: [],
    h: (r) => 0.016 * r * r,
    dh: (r) => 0.032 * r,
    floor: '#3a2614', line: '#8a5a2f', wall: '#5e3d1f', accent: '#ffb35d',
    desc: 'A shallow dish with no wall at all. One good hit and you are gone.',
  },
];

export function inPocket(st, angle) {
  for (const p of st.pockets) {
    let d = Math.abs(angle - p.a) % (Math.PI * 2);
    if (d > Math.PI) d = Math.PI * 2 - d;
    if (d < p.w / 2) return true;
  }
  return false;
}
