// Fusion wheels: the metal wheel. This is what hits.
//
// A plain wheel is one piece: `shape` names an outline in shapes.js (blade, hook, teeth,
// spikes, round, ring) or is your own function (u) => radius, where u (0..1) runs along
// one segment: write each protrusion with its long curved back first and its hooked tip at
// the end (u -> 1); the game mirrors it so the curved back sweeps into the spin and the tip
// trails, as on a real metal wheel. `contacts` is how many segments go round. Smash,
// barrage and deflect are measured from the outline itself, so a wheel fights the way it looks.
//
// `upper` (0..1, on a wheel or a 4D mode): how far its striking faces ramp upward, wings
// whose tips curve up. Up to 9 mm of track height lower than the other top (fully from 4
// mm lower), that share of each blow lifts the other top, and a top off the floor has no
// grip to hold on with. 0: square faces; 0.2-0.35 a slight sweep; 0.5-0.7 an upper-attack
// wheel. Drawn: the wings curl up toward their tips by as much.
//
// A 4D wheel (is4D) is a core and a metal frame, each a { shape, n } piece. Each of its
// modes sets the frame on the core: `turn` (fractions of one frame segment) and `flip`
// (turned over). Modes also carry their own atk/def/sta/air/steal. Add a mode to the list
// and the garage, the launch panel and the 3D model pick it up.
//
// A wheel with `pop` has frame pieces that spring in and out with spin: tucked in (the
// frame drawn and measured at pop.tucked of its size) while it spins fast, sprung out
// once the spin gauge falls to pop.at, when pop.stats replace the mode's own. A frame with
// `slide` sits inside the core's thickness, so its pieces slide out of the core's sides.
// A core with `heads` (a share of the radius) gets a sunken hexagon on each protrusion there.
// `model` swaps the drawn core and frame for a model made in Blender: its file, and the names
// of its core and its frame pieces (each slides out along its own line from the centre). A mode can
// also set `spin` (1 right, -1 left), so one wheel can be used either way round.
//
// atk/def/sta: 0..1. weight: grams. radius: world units. rEff: how far out the weight sits
// (spin inertia). air: air drag. steal: spin stolen from opposite-spin tops on contact.
// hub: the colour of a 4D wheel's centre.
// upper (optional, 0..1; a mode can set its own): how far the wheel's striking faces ramp
// upward, like wings whose tips curve up. When this wheel sits lower than the other top's,
// that share of each shove lifts the other top, and a top lifted off the floor has no grip
// (no defense) until it lands: an upper attack. 0 or left out: faces that stand square.

export const WHEELS = [
  { id: 'talon', name: 'Talon', type: 'Attack', spin: 1, weight: 44, radius: 0.56,
    atk: 0.9, def: 0.32, sta: 0.36, rEff: 0.92, air: 0.0035, contacts: 3, shape: 'blade', steal: 0, upper: 0.4,
    desc: 'Three heavy hooked blades whose faces sweep slightly up. Hits hard, recoils hard.' },
  // the lessons of the best real attack wheels: about 45 g, three exposed points with open
  // gaps in front of them, and striking faces that ramp up to lift the other top off its tip
  { id: 'strix', name: 'Strix', type: 'Attack', spin: 1, weight: 46, radius: 0.57,
    atk: 0.92, def: 0.36, sta: 0.36, rEff: 0.96, air: 0.0036, contacts: 3, shape: 'strixPoints', steal: 0, upper: 0.5,
    desc: 'Heavy, with three exposed heads at the front of long curved backs and open gaps before them, their faces ramped up. From a low track it hits under the other top and lifts it off its tip; its weight keeps the recoil down.' },
  { id: 'zephyr', name: 'Zephyr', type: 'Attack', spin: 1, weight: 37, radius: 0.57,
    atk: 0.82, def: 0.28, sta: 0.38, rEff: 0.95, air: 0.0036, contacts: 3, shape: 'subWings', steal: 0,
    // its wings curve up toward their tips: from a lower track it gets under the other top
    upper: 0.55,
    desc: 'Light, with three wings of four feathered sub-wings each that curve up toward their tips. From a low track it reaches under taller tops and lifts them off the floor, where they have no grip to hold on with. Best low, on a rubber flat.' },
  { id: 'granite', name: 'Granite', type: 'Defense', spin: 1, weight: 46, radius: 0.58,
    atk: 0.38, def: 0.92, sta: 0.6, rEff: 1.0, air: 0.003, contacts: 4, shape: 'slopeQuad', steal: 0,
    desc: 'Four thick wings that slope gently up into tiny gaps, nearly round: blows glance off it with little recoil, and it is heavy enough to stand its ground.' },
  { id: 'wyrm', name: 'Wyrm', type: 'Attack', spin: -1, weight: 44, radius: 0.57,
    atk: 0.9, def: 0.34, sta: 0.4, rEff: 0.96, air: 0.0036, contacts: 3, shape: 'dragonHead', steal: 0, upper: 0.4,
    desc: 'LEFT SPIN. Three heavy heads with jaws, on long ramps that climb into the spin and curl up a little: it meets right-spinners head-on and, from a low track, gets under them.' },
  { id: 'pyre', name: 'Pyre', type: 'Stamina', spin: 1, weight: 42, radius: 0.57,
    atk: 0.34, def: 0.5, sta: 0.92, rEff: 1.07, air: 0.0026, contacts: 6, shape: 'flameTips', steal: 0,
    desc: 'Six small flame tips on a nearly round rim, its weight out at the edge: little to catch on and little drag, so it spins on and on.' },
  { id: 'rampart', name: 'Rampart', type: 'Defense', spin: 1, weight: 47, radius: 0.57,
    atk: 0.3, def: 0.9, sta: 0.55, rEff: 1.0, air: 0.003, contacts: 12, shape: 'ring', steal: 0,
    desc: 'The heaviest wheel: a smooth wall of metal. Smash attacks slide right off.' },
  { id: 'orbit', name: 'Orbit', type: 'Stamina', spin: 1, weight: 36, radius: 0.6,
    atk: 0.2, def: 0.45, sta: 0.92, rEff: 1.18, air: 0.0022, contacts: 8, shape: 'round', steal: 0,
    desc: 'Weight pushed to the rim. Spins forever; light, so easy to push.' },
  { id: 'equinox', name: 'Equinox', type: 'Balance', spin: 1, weight: 44, radius: 0.57,
    atk: 0.68, def: 0.62, sta: 0.6, rEff: 1.02, air: 0.0031, contacts: 2, shape: 'crossBalance', steal: 0, upper: 0.2,
    desc: 'Two smash wings and two broad rounded arcs, in a cross. The wings strike, the arcs turn blows aside, and its weight sits out toward the rim: it attacks well and holds up well.' },
  { id: 'crest', name: 'Crest', type: 'Balance', spin: 1, weight: 45, radius: 0.58,
    atk: 0.5, def: 0.74, sta: 0.7, rEff: 1.06, air: 0.0028, contacts: 3, shape: 'crestLobes', steal: 0,
    desc: 'Three heavy rounded lobes, each ending in a short sheer step. Mostly smooth, so blows glance off and it keeps its spin, with three small faces to bite back with.' },
  { id: 'fulcrum', name: 'Fulcrum', type: 'Balance', spin: 1, weight: 40, radius: 0.57,
    atk: 0.58, def: 0.6, sta: 0.6, rEff: 1.02, air: 0.0032, contacts: 6, shape: 'teeth', steal: 0,
    desc: 'Six square teeth. Good at everything, best at nothing.' },
  { id: 'hornet', name: 'Hornet', type: 'Attack', spin: 1, weight: 42, radius: 0.57,
    atk: 0.7, def: 0.45, sta: 0.42, rEff: 0.98, air: 0.0036, contacts: 12, shape: 'spikes', steal: 0, upper: 0.3,
    desc: 'Twelve short spikes whose faces slope up: a barrage of rapid hits that grinds spin away and keeps nudging the other top off its tip.' },
  { id: 'serpent', name: 'Serpent', type: 'Attack', spin: -1, weight: 39, radius: 0.57,
    atk: 0.74, def: 0.42, sta: 0.48, rEff: 0.98, air: 0.0035, contacts: 3, shape: 'hook', steal: 0.6,
    desc: 'LEFT SPIN. Rubber-lined hooks steal spin from right-spinners.' },
  // A 4D wheel: core and frame are each a ring of protrusions (shapes.js). A mode turns the
  // frame on the core by `turn` (fractions of one of its segments) and may turn it over
  // (`flip`). The rim, and so how it hits, is wherever either piece reaches further out.
  { id: 'tempest4d', name: 'Tempest 4D', type: '4D', spin: 1, weight: 44, radius: 0.58, is4D: true, rEff: 1.05,
    // an open ring core with three pairs of fins; the frame is a ring that nests in the core's
    // band, its three fins always dropping into gaps, so the two stay in one plane
    core: { shape: 'pairCore', n: 3 }, frame: { shape: 'ringFrame', n: 3, inline: true }, ringed: true, hub: '#1f6fe0',
    desc: 'An open ring core with three pairs of fins, and a ring frame with three more. Set the frame\'s fins between each pair for three long unbroken wings, or move them beside the pairs for six wings, long and short.',
    modes: [
      { id: 'assault', name: 'Assault Mode', blurb: 'each frame fin fills the gap in a pair: three long unbroken wings of three fins each, with wide gaps between, for big smash hits', turn: 25 / 120, flip: false, atk: 0.86, def: 0.4, sta: 0.42, air: 0.0037, steal: 0, upper: 0.4 },
      { id: 'barrage', name: 'Barrage Mode', blurb: 'frame fins moved into the wide gaps, beside one fin of each pair: six wings, long and short in turn, land more, smaller hits', turn: 75 / 120, flip: false, atk: 0.78, def: 0.44, sta: 0.44, air: 0.0039, steal: 0, upper: 0.3 },
    ] },
  { id: 'eclipse4d', name: 'Eclipse 4D', type: '4D', spin: -1, weight: 43, radius: 0.58, is4D: true, rEff: 1.02,
    core: { shape: 'hookCore', n: 3 }, frame: { shape: 'padFrame', n: 3, rubber: true }, hub: '#6b2bd9',
    desc: 'LEFT SPIN. Three hooks on the core, three rubber pads on the frame. Pads tucked in behind the hooks, so the metal hits first, to smash; turn the frame a third and the rubber pads meet the other top first, gripping its spin away.',
    modes: [
      { id: 'smash', name: 'Smash Mode', blurb: 'rubber pads tucked in behind the hooks, so the metal hooks meet the other top first and smash', turn: 0.33, flip: false, atk: 0.84, def: 0.44, sta: 0.45, air: 0.0037, steal: 0.3 },
      { id: 'absorb', name: 'Absorb Mode', blurb: 'frame turned a third, so the rubber pads sit out in front of the hooks and meet the other top first: they damp hits, grip an opposite spinner\'s rim to even out spin, and the rubber helps it last', turn: -0.05, flip: false, atk: 0.48, def: 0.54, sta: 0.68, air: 0.0029, steal: 0.5 },
    ] },
  { id: 'bulwark4d', name: 'Bulwark 4D', type: '4D', spin: 1, weight: 46, radius: 0.58, is4D: true, rEff: 1.04,
    core: { shape: 'teethCore', n: 3 }, frame: { shape: 'fangFrame', n: 3 }, hub: '#d98a1f',
    desc: 'Three square teeth on the core, three fanged blocks on the frame. One way up the blocks fill the gaps for a near-round wall; turn the frame over and they sit on the teeth with their sheer fangs bared.',
    modes: [
      { id: 'defense', name: 'Defense Mode', blurb: 'fanged blocks fill the gaps between the core\'s teeth, ramps forward, making a near-round wall that smash attacks slide off', turn: 0.25, flip: true, atk: 0.34, def: 0.9, sta: 0.53, air: 0.003, steal: 0 },
      { id: 'counter', name: 'Counter Mode', blurb: 'frame turned over, so its blocks sit on the teeth with sheer fangs bared and gaps to strike back from', turn: 0.25, flip: false, atk: 0.62, def: 0.7, sta: 0.46, air: 0.0034, steal: 0 },
    ] },
  // Three heavy heads and symmetric wings on the core; three curved blades that slide out of
  // slots between the heads. Symmetric all round, so it fights the same in either spin.
  { id: 'phalanx4d', name: 'Phalanx 4D', type: '4D', spin: 1, weight: 45, radius: 0.64, is4D: true, rEff: 1.03,
    // a thick metal core of three wings, and a plastic frame of three pieces that sit in the
    // gaps between them on springs: pulled in while it spins fast, out as it slows
    core: { shape: 'triWingCore', n: 3, h: 0.085, windows: true }, frame: { shape: 'triPlastic', n: 3, slide: true, plastic: true, color: '#f0b429' }, hub: '#c8322b',
    // modelled in Blender from its blueprint (art/blueprints: spec.py phalanx, sheets 14-15): serrated
    // scoop wings, and bumpers on stems that slide `slide` (world units: 4.2 mm) along their slots
    model: { url: 'assets/models/phalanx4d.glb', core: 'Core', blades: ['Bumper0', 'Bumper1', 'Bumper2'], slide: 0.0974, y: 0 },
    desc: 'Three thick wings, each tapering to a sharp point with serrated flanks, that smash in either spin, and a plastic frame in the gaps between them. Spinning fast, the plastic pieces are pulled in and the bare metal smashes; as its spin drops to 40% they spring out into smooth, rounded bumpers that fill the gaps nearly as far out as the wings, so blows glide off plastic and its recoil falls away.',
    pop: { at: 0.4, tucked: 0.845, stats: { atk: 0.6, def: 0.62, sta: 0.64, air: 0.0032 } },
    modes: [
      { id: 'right', name: 'Right Spin', blurb: 'spins right (clockwise), the usual way: it trades blows with other right-spinners', spin: 1, turn: 0, flip: false, atk: 0.84, def: 0.4, sta: 0.42, air: 0.0036, steal: 0 },
      { id: 'left', name: 'Left Spin', blurb: 'launched the other way round: against right-spinners the rims mesh and share spin, and it hits the way they spin', spin: -1, turn: 0, flip: false, atk: 0.8, def: 0.4, sta: 0.44, air: 0.0036, steal: 0 },
    ] },
];
