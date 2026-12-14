// Stadiums. Everything about one is here: the physics reads the floor and the wall from it,
// and the renderer builds it from the same numbers.
//
// R: radius (world units; tops are ~1.2 across). h(r): floor height at distance r from
// the centre; a bowl is h = k r². wallH: wall height (0 with open: true for no wall).
// hop: outward speed at the wall that throws a top over it (Infinity: never).
// pockets: gaps in the wall a top can leave through: a (angle, radians, as atan2(z, x))
// and w (width, radians). Colours: floor, line (the floor grid), wall, accent (glowing trim).
// rails: glowing rings drawn on the floor at these radii (to mark a ridge in h(r)).

const deg = Math.PI / 180;

export const STADIUMS = [
  {
    id: 'classic', name: 'Classic Bowl', R: 6, wallH: 0.75, hop: 3.2,
    pockets: [90, 210, 330].map((a) => ({ a: a * deg, w: 22 * deg })),
    h: (r) => 0.03 * r * r,
    floor: '#1d2a44', line: '#3d5a8a', wall: '#2c3e63', accent: '#56b6ff',
    desc: 'A smooth bowl with three exit pockets. Fair for every type.',
  },
  {
    id: 'cyclone', name: 'Cyclone Ridge', R: 6, wallH: 0.8, hop: 2.8,
    pockets: [30, 150, 270].map((a) => ({ a: a * deg, w: 16 * deg })),
    h: (r) => 0.035 * r * r + 0.3 * Math.exp(-(((r - 4.2) / 0.45) ** 2)),
    rails: [4.2],
    floor: '#2a1838', line: '#7a3d8a', wall: '#4b2a5e', accent: '#ff5df2',
    desc: 'A raised rail slings gripping tips around at speed. Attackers love it.',
  },
  {
    id: 'well', name: 'Gravity Well', R: 6, wallH: 1.3, hop: Infinity,
    pockets: [],
    h: (r) => (r < 1.2 ? 0.02 * r * r : 0.0288 + 0.15 * (r - 1.2) ** 1.45 + 0.048 * (r - 1.2)),
    floor: '#14302a', line: '#2f7a62', wall: '#1f4a3f', accent: '#5dffb4',
    desc: 'Steep, walled and inescapable. Only spin decides it.',
  },
  {
    id: 'mesa', name: 'Open Mesa', R: 6, wallH: 0, hop: 0, open: true,
    pockets: [],
    h: (r) => 0.016 * r * r,
    floor: '#3a2614', line: '#8a5a2f', wall: '#5e3d1f', accent: '#ffb35d',
    desc: 'A shallow dish with no wall at all. One good hit and you are gone.',
  },
  {
    id: 'crater', name: 'Twin Crater', R: 6, wallH: 0.9, hop: 3.4,
    pockets: [0, 180].map((a) => ({ a: a * deg, w: 18 * deg })),
    // a flat-bottomed dish with a ring-shaped trough halfway out: tops that drift out
    // settle into the trough and circle there instead of the centre
    h: (r) => 0.022 * r * r - 0.22 * Math.exp(-(((r - 2.6) / 0.7) ** 2)),
    rails: [2.6],
    floor: '#2b2416', line: '#8a7a3d', wall: '#4e4424', accent: '#ffe066',
    desc: 'A trough rings the centre. Tops settle into it and circle, so they keep meeting.',
  },
  {
    // laid out like a standard tournament stadium: a near-flat dish in the middle, a slope
    // that steepens toward the rim (so it is not a parabola: a top's orbit turns a little
    // each lap and traces petals, as in a real stadium), a raised ridge near the rim that
    // holds tops racing round inside it, a short ledge outside the ridge, and a wall with
    // three exit pockets a third of a turn apart
    id: 'regulation', name: 'Regulation Dish', R: 6, wallH: 0.8, hop: 3.0,
    pockets: [90, 210, 330].map((a) => ({ a: a * deg, w: 20 * deg })),
    h: (r) => 0.006 * r * r + 0.0035 * r * r * r + 0.16 * Math.exp(-(((r - 4.7) / 0.32) ** 2)),
    rails: [4.7],
    floor: '#262b36', line: '#66738c', wall: '#363d4d', accent: '#e8eefc',
    desc: 'Built like a tournament stadium: a flat centre, a slope that steepens to a ridge near the rim, three pockets. Tops trace petals here.',
  },
  {
    // shaped after a real competition stadium, to real proportions and timing: a centre so
    // nearly flat that a top wandering there takes about 4 s a loop (as stamina tops do in
    // real battles), a floor that curves up ever more steeply into the outer wall, so a top
    // racing round near the rim laps in well under a second (as rubber flats do), a raised
    // ridge that holds tops in, the outer track beyond it, and three exit pockets
    id: 'pro', name: 'Pro Stadium', R: 6, wallH: 0.6, hop: 3.6,
    pockets: [90, 210, 330].map((a) => ({ a: a * deg, w: 16 * deg })),
    h: (r) => 0.004 * r * r + 0.000285 * r ** 5 + 0.25 * Math.exp(-(((r - 4.8) / 0.18) ** 2)),
    rails: [4.8],
    floor: '#1f2633', line: '#7d8aa3', wall: '#2e3646', accent: '#9fd2ff',
    desc: 'Shaped and timed like a real competition stadium: a flat centre where stamina tops wander slowly, a curved outer wall that attackers race round in under a second, a ridge and three pockets.',
  },
];
