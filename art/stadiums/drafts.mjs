// Stadium drafts for the owner's approval (overhaul checklist item 4). Written in the game's own
// format (src/content/stadiums.js) so that, once approved, they move there unchanged. New fields
// the physics will read (each acts in src/physics.js once approved; defaults keep every stadium
// as it is today):
//   grip       floor friction for every tip, a multiple of today's (Grit Pit 1.35, Glass Dish 0.65)
//   wallBounce how hard the wall throws a top back (today WALL_BOUNCE 1.45, restitution 0.45)
//   gearRail   a toothed rail round the foot of the wall: a Gear Flat tip meshes with it and is
//              driven round the wall
// and WALLAT(R): the outer curve that today starts at r 4.3 of 6, moved out with a bigger bowl.
//   node art/stadiums/drafts.mjs  -> art/stadiums/drafts.json (profiles for the drawing sheets)
import fs from 'node:fs';

const deg = Math.PI / 180;
const softplus = (x) => (x > 30 ? x : Math.log1p(Math.exp(x)));
// the outer curve of src/content/stadiums.js, its start moved with the stadium's radius
const WALLR = (R, s = 0.55) => { const at = 4.3 * R / 6, w = 0.35; return (r) => s * w * (softplus((r - at) / w) - softplus(-at / w)); };
const WALL = WALLR(6);
const bump = (r, at, w) => Math.exp(-(((r - at) / w) ** 2));

export const DRAFTS = [
  {
    id: 'colosseum', name: 'Colosseum', R: 9, wallH: 0.9, hop: 9,
    pockets: [45, 135, 225, 315].map((a) => ({ a: a * deg, w: 14 * deg })),
    // half as wide again as the Classic Bowl: a broad, nearly flat arena floor where tops roam
    // far before they meet, a slope that steepens into a high wall, a ridge round the floor
    h: (r) => 0.0055 * r * r + WALLR(9)(r) + 0.18 * bump(r, 7.0, 0.3),
    rails: [7.0],
    floor: '#2e2618', line: '#9a8150', wall: '#4a3c24', accent: '#ffcf70',
    desc: 'A very large arena: half as wide again as the Classic Bowl, a broad flat floor ringed by a ridge, a high wall with four narrow gates. Tops roam far before they meet: room for attackers to build speed, and for stamina to run.',
    notes: ['R 9 (Classic 6): the floor area is 2.25 times larger.', 'Outer curve moved out with the radius (WALLR), so the wall rides the same.', 'Four 14-degree gates (Classic: three of 22).'],
  },
  {
    id: 'rebound', name: 'Rebound Rail', R: 6, wallH: 0.85, hop: 10, wallBounce: 2.4, gearRail: true,
    pockets: [0, 180].map((a) => ({ a: a * deg, w: 12 * deg })),
    // a springy wall that throws tops back toward the centre (restitution about 0.8 against
    // 0.45), so they keep crossing and meeting; a toothed rail at its foot
    h: (r) => 0.014 * r * r + WALL(r),
    rails: [5.55],
    floor: '#13283a', line: '#3f86b0', wall: '#1d4560', accent: '#5fe3ff',
    desc: 'A springy wall throws tops back into the centre, so they keep crossing and meeting: contact is forced. Round its foot runs a toothed rail; a Gear Flat meshes with it and is driven round at speed. Two narrow gates.',
    notes: ['wallBounce 2.4 (today 1.45): a top meeting the wall leaves it at about 0.8 of its speed, back toward the centre.', 'gearRail: a Gear Flat (GF) riding the wall meshes and is driven round it; other tips only rub.', 'A little steeper than Classic (0.014 r^2 against 0.012), hop 10: the springy wall rarely lets one over.'],
  },
  {
    id: 'gritpit', name: 'Grit Pit', R: 6, wallH: 0.75, hop: 8, grip: 1.35,
    pockets: [90, 210, 330].map((a) => ({ a: a * deg, w: 20 * deg })),
    h: (r) => 0.012 * r * r + WALL(r),
    floor: '#3a2a20', line: '#7a5a40', wall: '#523a2a', accent: '#ff9a5a',
    desc: 'A rough, gritty floor: every tip grips harder. Rubber flats tear round and hit hard, but grip costs spin, so stamina tops tire faster. Three pockets.',
    notes: ['grip 1.35: floor friction for every tip 35% higher than the Classic Bowl.', 'Same shape as Classic: only the floor differs.'],
  },
  {
    id: 'glass', name: 'Glass Dish', R: 6, wallH: 0.75, hop: 8, grip: 0.65,
    pockets: [90, 210, 330].map((a) => ({ a: a * deg, w: 20 * deg })),
    h: (r) => 0.012 * r * r + WALL(r),
    floor: '#16283a', line: '#9fd8ff', wall: '#2a4258', accent: '#d8f4ff',
    desc: 'A slick glass floor: tips slide instead of gripping. Attackers skid and struggle to aim, sharp tips spin on and on. Stamina heaven; three pockets.',
    notes: ['grip 0.65: floor friction 35% lower than the Classic Bowl.', 'Same shape as Classic: only the floor differs.'],
  },
  {
    id: 'keep', name: 'The Keep', R: 6, wallH: 1.0, hop: 11,
    pockets: [{ a: 270 * deg, w: 12 * deg }],
    // a seat in the centre a defender settles into, a steeper bowl that draws attackers down
    // onto it, a high wall and one narrow gate: hard to ring a defender out, but an attacker
    // still meets it, and stamina can outlast it
    h: (r) => 0.016 * r * r + WALL(r) - 0.12 * bump(r, 0, 1.1),
    rails: [1.6],
    floor: '#262236', line: '#6a5f9a', wall: '#3a3352', accent: '#b9a8ff',
    desc: 'A fortress: a shallow seat in the centre where a defender settles, a steep bowl that draws attackers down onto it, a high wall and a single narrow gate. Defense is hard to ring out here, but it can still be outspun, or caught.',
    notes: ['Seat 0.12 deep, 1.1 wide, in the centre: a heavy top settles there.', 'Bowl 0.016 r^2 (Classic 0.012): attackers are drawn in to meet the defender.', 'hop 11 and one 12-degree gate: ring-outs are rare, not impossible.'],
  },
];

if (process.argv[1]?.endsWith('drafts.mjs')) {
  const classic = (r) => 0.012 * r * r + WALL(r);
  const out = DRAFTS.map((s) => {
    const n = 120, prof = [];
    for (let i = 0; i <= n; i++) { const r = (s.R * i) / n; prof.push([r, s.h(r)]); }
    return { ...s, h: undefined, prof, classic: Array.from({ length: 121 }, (_, i) => [6 * i / 120, classic(6 * i / 120)]) };
  });
  fs.writeFileSync(new URL('./drafts.json', import.meta.url), JSON.stringify(out));
  console.log('wrote drafts.json:', out.map((s) => s.id).join(', '));
}
