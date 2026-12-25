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

import { DRAWN } from './drawn.js';

// Wheels drawn in art/blueprints and modelled from those drawings: each part's rim is sampled
// from the blueprint's own geometry (content/drawn.js), so the physics fights the wheel that is
// drawn, and each mode places the same frame the way the drawing does (its turn, whether it is
// turned over, the height it sits at). drawn(id, part) is a part's rim as a shape (u: 0..1 round
// the full turn), drawnMode(id, mode) the mode's placement and stack height.
function drawn(id, ...parts) {
  const rs = parts.map((p) => DRAWN[id].outlines[p]);
  return (u) => {
    let best = 0;
    for (const r of rs) {
      const n = r.length, x = (((u % 1) + 1) % 1) * n, i = Math.floor(x), f = x - i;
      best = Math.max(best, r[i % n] * (1 - f) + r[(i + 1) % n] * f);
    }
    return best;
  };
}
const drawnMode = (id, m) => DRAWN[id].modes[m];
const G4_RIM = 0.87; // Gimbal 4D: see its entry
const drawnTop = (id) => DRAWN[id].modes.as_built.top;
// a drawn wheel's own weight (g) and how far out it carries it (rEff), measured from the blueprint
const drawnWeight = (id) => Math.round(DRAWN[id].mass);
const drawnREff = (id) => DRAWN[id].rEff;

export const WHEELS = [
  { id: 'talon', name: 'Talon', tier: 'pro', type: 'Attack', spin: 1, weight: 44, radius: 0.56,
    atk: 0.9, def: 0.32, sta: 0.36, rEff: 0.92, air: 0.0035, contacts: 3, shape: 'blade', steal: 0, upper: 0.4,
    desc: 'Three heavy hooked blades whose faces sweep slightly up. Hits hard, recoils hard.' },
  // the lessons of the best real attack wheels: about 45 g, three exposed points with open
  // gaps in front of them, and striking faces that ramp up to lift the other top off its tip
  { id: 'strix', name: 'Strix', tier: 'pro', type: 'Attack', spin: 1, weight: 46, radius: 0.57,
    atk: 0.92, def: 0.36, sta: 0.36, rEff: 0.96, air: 0.0036, contacts: 3, shape: 'strixPoints', steal: 0, upper: 0.5,
    desc: 'Heavy, with three exposed heads at the front of long curved backs and open gaps before them, their faces ramped up. From a low track it hits under the other top and lifts it off its tip; its weight keeps the recoil down.' },
  { id: 'zephyr', name: 'Zephyr', tier: 'rookie', type: 'Attack', spin: 1, weight: 37, radius: 0.57,
    atk: 0.82, def: 0.28, sta: 0.38, rEff: 0.95, air: 0.0036, contacts: 3, shape: 'subWings', steal: 0,
    // its wings curve up toward their tips: from a lower track it gets under the other top
    upper: 0.55,
    desc: 'Light, with three wings of four feathered sub-wings each that curve up toward their tips. From a low track it reaches under taller tops and lifts them off the floor, where they have no grip to hold on with. Best low, on a rubber flat.' },
  { id: 'granite', name: 'Granite', tier: 'pro', type: 'Defense', spin: 1, weight: 44, radius: DRAWN.granite.radius,
    atk: 0.38, def: 0.82, sta: 0.6, rEff: 1.0, air: 0.003, contacts: 1, shape: drawn('granite', 'wheel'), steal: 0, lip: 1,
    model: { url: DRAWN.granite.url, core: 'Wheel', top: drawnTop('granite') },
    desc: 'Symmetric stone crags on a heavy band, cracks running across them, each crag standing on a small sheer step at both ends. Blows glance off in either spin; a blade square on a step bites now and then, and there is little lip under the rim for an upper attack.' },
  { id: 'wyrm', name: 'Wyrm', tier: 'pro', type: 'Attack', spin: -1, weight: 44, radius: DRAWN.wyrm.radius,
    atk: 0.9, def: 0.34, sta: 0.4, rEff: 0.96, air: 0.0036, contacts: 1, shape: drawn('wyrm', 'wheel'), steal: 0, upper: 0.2,
    model: { url: DRAWN.wyrm.url, core: 'Wheel', top: drawnTop('wyrm') },
    desc: 'LEFT SPIN. Three dragons, each scaled back climbing into the spin to a heavy head with an open jaw and a deep sheer face. All smash: the faces meet right-spinners head-on and throw them, and with no rubber it steals no spin.' },
  { id: 'pyre', name: 'Pyre', tier: 'pro', type: 'Stamina', spin: 1, weight: 42, radius: DRAWN.pyre.radius,
    atk: 0.34, def: 0.5, sta: 0.92, rEff: drawnREff('pyre'), air: 0.0019, contacts: 1, shape: drawn('pyre', 'wheel'), steal: 0, lip: 1.25,
    model: { url: DRAWN.pyre.url, core: 'Wheel', top: drawnTop('pyre') },
    desc: 'Six smooth, rounded flame tongues on a heavy flywheel band, every other one turned round so they pair up face to face, an arrowhead pointing out between each pair of hooks and a narrow gap where the tails meet. Little drag and its weight out at the rim, so it spins on and on; but three hooks lead in either spin and the gaps can be hooked, so an attacker can bite it out.' },
  { id: 'rampart', name: 'Rampart', tier: 'pro', type: 'Defense', spin: 1, weight: 44, radius: DRAWN.rampart.radius,
    atk: 0.3, def: 0.8, sta: 0.55, rEff: 1.0, air: 0.003, contacts: 1, shape: drawn('rampart', 'wheel'), steal: 0, lip: 1,
    model: { url: DRAWN.rampart.url, core: 'Wheel', top: drawnTop('rampart') },
    desc: 'The wall: a heavy ring with four low battlements, crenellated on top, each on a step of under a millimetre at both ends. Almost round, nothing under the rim: blows slide off in either spin, and a blade only rarely bites. Beaten by outlasting it.' },
  { id: 'counter', name: 'Counter', tier: 'rookie', type: 'Defense', spin: 1, weight: drawnWeight('counter'), radius: DRAWN.counter.radius,
    atk: 0.35, def: 0.75, sta: 0.5, rEff: drawnREff('counter'), air: 0.003, contacts: 1, shape: drawn('counter', 'wheel'), steal: 0, lip: 1.05,
    model: { url: DRAWN.counter.url, core: 'Wheel', top: drawnTop('counter') },
    desc: 'Six broad blocks round a low rim, each a flat-topped slab with its outer edge chamfered, parted by deep gaps. Every block ends in a sheer hook at both ends: it strikes back hard in either spin, while the chamfered tops turn glancing blows aside. A defender that counter-attacks, but a blade can bite those hooks too.' },
  { id: 'orbit', name: 'Orbit', tier: 'rookie', type: 'Stamina', spin: 1, weight: 36, radius: DRAWN.orbit.radius,
    atk: 0.2, def: 0.45, sta: 0.92, rEff: 1.18, air: 0.0022, contacts: 1, shape: drawn('orbit', 'wheel'), steal: 0, lip: 1.15,
    model: { url: DRAWN.orbit.url, core: 'Wheel', top: drawnTop('orbit'), seat: drawnMode('orbit', 'as_built').seat },
    desc: 'A thin flywheel with four orbit rails, a moon set in each, each rail on a sheer step at both ends. Light, its weight right out at the rim, so it spins on and on; four hooks either way, so a blade can bite it out.' },
  { id: 'equinox', name: 'Equinox', tier: 'pro', type: 'Balance', spin: 1, weight: 44, radius: DRAWN.equinox.radius,
    atk: 0.68, def: 0.62, sta: 0.6, rEff: drawnREff('equinox'), air: 0.0031, contacts: 1, shape: drawn('equinox', 'wheel'), steal: 0, lip: 1.1, upper: 0.2,
    model: { url: DRAWN.equinox.url, core: 'Wheel', top: drawnTop('equinox') },
    desc: 'Balance with high attack and good stamina. Two smash wings and two broad rounded arcs, in a cross: the wings strike hard, the arcs turn blows aside, and its weight sits out toward the rim, so it spins on.' },
  { id: 'nocturne', name: 'Nocturne', tier: 'pro', type: 'Balance', spin: 1, weight: 44, radius: DRAWN.nocturne.radius,
    atk: 0.62, def: 0.66, sta: 0.6, rEff: drawnREff('nocturne'), air: 0.003, contacts: 1, shape: drawn('nocturne', 'wheel'), steal: 0, lip: 1.1, upper: 0.15,
    model: { url: DRAWN.nocturne.url, core: 'Wheel', top: drawnTop('nocturne') },
    desc: 'A saw of five faceted blocks and five curved sickle claws. The blocks turn blows aside either way; the claws sweep out to sharp hooks and strike. Five is odd, so no two hit at once. Good at attack and defense, average at stamina.' },
  { id: 'crest', name: 'Crest', tier: 'pro', type: 'Balance', spin: 1, weight: 45, radius: DRAWN.crest.radius,
    atk: 0.5, def: 0.74, sta: 0.7, rEff: 1.06, air: 0.0028, contacts: 1, shape: drawn('crest', 'wheel'), steal: 0, lip: 1.1,
    model: { url: DRAWN.crest.url, core: 'Wheel', top: drawnTop('crest') },
    desc: 'Three heavy rounded lobes, each with a crest plate sunk in it and a crest line curling out to a sheer hook. Mostly round, so it defends and lasts; three hooks to bite back with, and for a good attacker to bite.' },
  { id: 'fulcrum', name: 'Fulcrum', tier: 'rookie', type: 'Balance', spin: 1, weight: 40, radius: DRAWN.fulcrum.radius,
    atk: 0.58, def: 0.6, sta: 0.6, rEff: drawnREff('fulcrum'), air: 0.0032, contacts: 1, shape: drawn('fulcrum', 'wheel'), steal: 0, lip: 1.1,
    model: { url: DRAWN.fulcrum.url, core: 'Wheel', top: drawnTop('fulcrum') },
    desc: 'Six square teeth, sheer on both sides, a square sunk in each. Good at everything, best at nothing: six faces to strike with in either spin, and six for a blade to bite. Light, so a good hit moves it.' },
  { id: 'hornet', name: 'Hornet', tier: 'pro', type: 'Attack', spin: 1, weight: 42, radius: 0.57,
    atk: 0.7, def: 0.45, sta: 0.42, rEff: 0.98, air: 0.0036, contacts: 12, shape: 'spikes', steal: 0, upper: 0.3,
    desc: 'Twelve short spikes whose faces slope up: a barrage of rapid hits that grinds spin away and keeps nudging the other top off its tip.' },
  { id: 'serpent', name: 'Serpent', tier: 'rookie', type: 'Attack', spin: -1, weight: 39, radius: DRAWN.serpent.radius,
    atk: 0.74, def: 0.42, sta: 0.48, rEff: 0.98, air: 0.0035, contacts: 1, shape: drawn('serpent', 'wheel', 'pads'), steal: 0.35, upper: 0.2,
    model: { url: DRAWN.serpent.url, core: ['Wheel', 'CorePads'], top: drawnTop('serpent') },
    desc: 'LEFT SPIN. Barrage: three serpents parted by small gaps, their bodies ribbed with twelve rubber ridges. The ridges hit often and lightly, grip a right-spinner\'s rim and drag a little spin across; each head is scooped up underneath for a little upper attack.' },
  // A 4D wheel: core and frame are each a ring of protrusions (shapes.js). A mode turns the
  // frame on the core by `turn` (fractions of one of its segments) and may turn it over
  // (`flip`). The rim, and so how it hits, is wherever either piece reaches further out.
  { id: 'tempest4d', name: 'Tempest 4D', tier: 'champion', type: '4D', spin: 1, weight: drawnWeight('tempest4d'), radius: DRAWN.tempest4d.radius, is4D: true, rEff: drawnREff('tempest4d'),
    // modelled from its blueprint (art/blueprints/series4.py, sheets 10-11): the frame is the cup
    // wall the ring sinks into, turned in the core's plane
    core: { shape: drawn('tempest4d', 'core'), n: 1 }, frame: { shape: drawn('tempest4d', 'frame'), n: 1 }, hub: '#1f6fe0',
    model: { url: DRAWN.tempest4d.url, core: 'Core', frame: ['Frame'] },
    desc: 'Three broad swept wings on the core and three smaller ones on a frame that is the cup wall the ring sinks into. Every wing has a raised leading lip and an underside that sweeps steeply up toward it. Close the frame\'s wings up behind the core\'s for three long wings with open gaps, or set them in the gaps for six.',
    modes: [
      { id: 'assault', name: 'Assault Mode', blurb: 'each frame wing closes up behind a core wing: three long swept wings with open gaps before them, scooped steeply up at the front, for big hits that lift', ...drawnMode('tempest4d', 'assault'), atk: 0.86, def: 0.4, sta: 0.42, air: 0.0037, steal: 0, upper: 0.65 },
      { id: 'barrage', name: 'Barrage Mode', blurb: 'frame wings set in the gaps: six wings, big and small in turn, each scooped up at the front, land more, smaller hits', ...drawnMode('tempest4d', 'barrage'), atk: 0.78, def: 0.44, sta: 0.44, air: 0.0039, steal: 0, upper: 0.5 },
    ] },
  { id: 'eclipse4d', name: 'Eclipse 4D', tier: 'champion', type: '4D', spin: -1, weight: drawnWeight('eclipse4d'), radius: DRAWN.eclipse4d.radius, is4D: true, rEff: drawnREff('eclipse4d'),
    // two layers (art/blueprints/series4.py, sheets 12-13): a base carrying three rubber wedges
    // (the core, with its rubber) and a metal upper with three sloped claws (the frame)
    core: { shape: drawn('eclipse4d', 'core', 'pads'), n: 1 }, frame: { shape: drawn('eclipse4d', 'frame'), n: 1 }, hub: '#6b2bd9',
    model: { url: DRAWN.eclipse4d.url, core: ['Core', 'CorePads'], frame: ['Frame'] },
    desc: 'LEFT SPIN. Three sloped metal claws over three rubber wedges, each claw with five spikes along its back and a saw of five scales at its edge, every scale sheer in front and scooped up underneath. In Smash the metal lies along the rubber like a mask and runs past it to a low wedge nose, so the metal leads; turn the upper 60 degrees and it drops 1.4 mm, the claws standing beside the bare rubber wedges.',
    modes: [
      { id: 'smash', name: 'Smash Mode', blurb: 'metal claws laid over the rubber wedges: a low metal tip leads, its top rising behind it, for heavy side smash and upper attack', ...drawnMode('eclipse4d', 'smash'), atk: 0.88, def: 0.4, sta: 0.42, air: 0.0038, steal: 0.15, upper: 0.7 },
      { id: 'barrage', name: 'Barrage Mode', blurb: 'upper turned 60 degrees and dropped: the rubber wedges stand bare between the metal claws and grip an opposite spinner\'s rim, the metal strikes between them: six hits a turn', ...drawnMode('eclipse4d', 'barrage'), atk: 0.68, def: 0.5, sta: 0.58, air: 0.0033, steal: 0.5, upper: 0.35 },
    ] },
  { id: 'bulwark4d', name: 'Bulwark 4D', tier: 'champion', type: '4D', spin: 1, weight: drawnWeight('bulwark4d'), radius: DRAWN.bulwark4d.radius, is4D: true, rEff: drawnREff('bulwark4d'),
    core: { shape: drawn('bulwark4d', 'core'), n: 1 }, frame: { shape: drawn('bulwark4d', 'frame'), n: 1 }, hub: '#d98a1f',
    model: { url: DRAWN.bulwark4d.url, core: 'Core', frame: ['Frame'] },
    desc: 'Three square teeth on the core, three fanged blocks on the frame, worn either way up on three pegs. One way up the blocks fill the gaps for a near-round wall; turn the frame over and they sit on the teeth with their sheer fangs bared, scooped underneath.',
    modes: [
      { id: 'defense', name: 'Defense Mode', blurb: 'fanged blocks fill the gaps between the core\'s teeth, ramps forward, making a near-round wall that smash attacks slide off', ...drawnMode('bulwark4d', 'defense'), atk: 0.34, def: 0.9, sta: 0.53, air: 0.003, steal: 0 },
      { id: 'counter', name: 'Counter Mode', blurb: 'frame turned over, so its blocks sit on the teeth with sheer fangs bared and gaps to strike back from, the fangs scooped to lift', ...drawnMode('bulwark4d', 'counter'), atk: 0.62, def: 0.7, sta: 0.46, air: 0.0034, steal: 0, upper: 0.4 },
    ] },
  // Three heavy heads and symmetric wings on the core; three curved blades that slide out of
  // slots between the heads. Symmetric all round, so it fights the same in either spin.
  { id: 'phalanx4d', name: 'Phalanx 4D', tier: 'champion', type: '4D', spin: 1, weight: drawnWeight('phalanx4d'), radius: DRAWN.phalanx4d.radius, is4D: true, rEff: drawnREff('phalanx4d'),
    // a thick metal core of three wings, and a plastic frame of three pieces that sit in the
    // gaps between them on springs: pulled in while it spins fast, out as it slows
    core: { shape: 'triWingCore', n: 3, h: 0.085, windows: true }, frame: { shape: 'triPlastic', n: 3, slide: true, plastic: true, color: '#f0b429' }, hub: '#c8322b',
    // modelled in Blender from its blueprint (art/blueprints: spec.py phalanx, sheets 14-15): serrated
    // scoop wings, and bumpers on stems that slide `slide` (world units: 4.2 mm) along their slots
    model: { url: DRAWN.phalanx4d.url, core: 'Core', blades: ['Bumper0', 'Bumper1', 'Bumper2'], slide: DRAWN.phalanx4d.slide, top: drawnMode('phalanx4d', 'out').top },
    desc: 'Three thick wings, each tapering to a sharp point with serrated flanks, that smash in either spin, and a plastic frame in the gaps between them. Spinning fast, the plastic pieces are pulled in and the bare metal smashes; as its spin drops to 40% they spring out into smooth, rounded bumpers that fill the gaps nearly as far out as the wings, so blows glide off plastic and its recoil falls away.',
    pop: { at: 0.4, tucked: 0.845, stats: { atk: 0.6, def: 0.62, sta: 0.64, air: 0.0032 } },
    modes: [
      { id: 'right', name: 'Right Spin', blurb: 'spins right (clockwise), the usual way: it trades blows with other right-spinners', spin: 1, turn: 0, flip: false, atk: 0.84, def: 0.4, sta: 0.42, air: 0.0036, steal: 0, upper: 0.45 },
      { id: 'left', name: 'Left Spin', blurb: 'launched the other way round: against right-spinners the rims mesh and share spin, and it hits the way they spin', spin: -1, turn: 0, flip: false, atk: 0.8, def: 0.4, sta: 0.44, air: 0.0036, steal: 0, upper: 0.45 },
    ] },
  // ---- wheels from the technical drawings (art/blueprints), modelled from them ----
  { id: 'aerostrike', name: 'Aerostrike', tier: 'pro', type: 'Attack', spin: 1, weight: 44, radius: DRAWN.aerostrike.radius,
    atk: 0.88, def: 0.34, sta: 0.38, rEff: 0.95, air: 0.0036, contacts: 1, shape: drawn('aerostrike', 'wheel'), steal: 0, upper: 0.45,
    model: { url: DRAWN.aerostrike.url, core: 'Wheel', top: drawnTop('aerostrike') },
    desc: 'Three swept blades whose dorsal ramps climb to each tip, with open gaps in front of them: smash attack that hits upward, and three triangular windows to keep it light enough to race.' },
  { id: 'bastion', name: 'Bastion', tier: 'pro', type: 'Defense', spin: 1, weight: 45, radius: DRAWN.bastion.radius,
    atk: 0.3, def: 0.84, sta: 0.56, rEff: 1.06, air: 0.003, contacts: 1, shape: drawn('bastion', 'wheel'), steal: 0, lip: 0.95,
    model: { url: DRAWN.bastion.url, core: 'Wheel', top: drawnTop('bastion') },
    desc: 'A heavy armour rim with six bulges ribbed like a tyre, each on a small step at both ends. Blows glance off the bulges in either spin; a blade square on a step can bite, so it can be rung out, but rarely.' },
  { id: 'gyrodisc', name: 'Gyrodisc', tier: 'rookie', type: 'Stamina', spin: 1, weight: 40, radius: DRAWN.gyrodisc.radius,
    atk: 0.18, def: 0.46, sta: 0.94, rEff: 1.2, air: 0.0021, contacts: 1, shape: drawn('gyrodisc', 'wheel'), steal: 0,
    model: { url: DRAWN.gyrodisc.url, core: 'Wheel', top: drawnTop('gyrodisc') },
    desc: 'A smooth lens-shaped flywheel, its weight at the rim and six angled slots to let the air through: round enough that blows glance off, and it spins on and on.' },
  // ---- Series 3 (art/blueprints/series3.py, sheets: see REVIEW_SERIES3.md) ----
  { id: 'paradox', name: 'Paradox', tier: 'pro', type: 'Balance', spin: 1, weight: 46, radius: DRAWN.paradox.radius,
    atk: 0.6, def: 0.74, sta: 0.72, rEff: 1.08, air: 0.0028, contacts: 1, shape: drawn('paradox', 'wheel'), steal: 0, lip: 1.1,
    model: { url: DRAWN.paradox.url, core: 'Wheel', top: drawnTop('paradox') },
    desc: 'Five rounded lobes on a heavy band, each with a claw line curling out to a sheer hook. Mostly round, so it holds up and keeps its spin; five hooks to strike back with, and five for an attacker to bite. Good at a little of everything.' },
  { id: 'seraph', name: 'Seraph', tier: 'pro', type: 'Attack', spin: 1, weight: 44, radius: DRAWN.seraph.radius,
    atk: 0.86, def: 0.32, sta: 0.36, rEff: 0.95, air: 0.0036, contacts: 1, shape: drawn('seraph', 'wheel'), steal: 0, upper: 0.65,
    model: { url: DRAWN.seraph.url, core: 'Wheel', top: drawnTop('seraph') },
    desc: 'Three launch heads whose undersides rise 38 degrees toward the edge, each with a dorsal fin. From a low track it scoops under the other top and lifts it off its tip: the most upper attack of any wheel.' },
  // Series 3.2, the ring-out kit (art/blueprints/series3.py): a wheel built for nothing but the
  // lift, which pays off only from T70 (scripts/ringoutbench.mjs)
  { id: 'updraft', name: 'Updraft', tier: 'pro', type: 'Attack', spin: 1, weight: 44, radius: DRAWN.updraft.radius,
    atk: 0.9, def: 0.26, sta: 0.3, rEff: 0.92, air: 0.0042, contacts: 1, shape: drawn('updraft', 'wheel'), steal: 0, upper: 0.85,
    model: { url: DRAWN.updraft.url, core: 'Wheel', top: drawnTop('updraft') },
    desc: 'Four long, low wings whose undersides rise 45 degrees to a thin scooping edge. On T70 it gets right under a defender\'s rim and throws it out of the stadium. A track or two higher, the scoop barely reaches, and its open wings cost it spin.' },
  // Series 3.3 (art/blueprints/series3.py): symmetric stamina wheels, every lobe tapered both ways
  { id: 'kindle', name: 'Kindle', tier: 'pro', type: 'Stamina', spin: 1, weight: 42, radius: DRAWN.kindle.radius,
    atk: 0.16, def: 0.5, sta: 0.93, rEff: 1.14, air: 0.0019, contacts: 1, shape: drawn('kindle', 'wheel'), steal: 0, lip: 1.2,
    model: { url: DRAWN.kindle.url, core: 'Wheel', top: drawnTop('kindle') },
    desc: 'Three flame blocks on a flywheel band, each with three tongues of flame and a sheer step at both ends. Its weight stays at the rim, so it spins on; three hooks either way give an attacker something to bite.' },
  { id: 'isotherm', name: 'Isotherm', tier: 'rookie', type: 'Stamina', spin: 1, weight: 40, radius: DRAWN.isotherm.radius,
    atk: 0.18, def: 0.42, sta: 0.94, rEff: 1.15, air: 0.002, contacts: 1, shape: drawn('isotherm', 'wheel'), steal: 0, lip: 1.2,
    model: { url: DRAWN.isotherm.url, core: 'Wheel', top: drawnTop('isotherm') },
    desc: 'Two long crescents, each pointed at both ends: its head out at the rim, its tail running on inside the next one\'s head. Its weight sits out at the rim and the outline never dips into a gap, so it spins smoothly either way. Light, so a hard hit moves it.' },
  { id: 'kraken4d', name: 'Kraken 4D', tier: 'champion', type: '4D', spin: 1, weight: drawnWeight('kraken4d'), radius: DRAWN.kraken4d.radius, is4D: true, rEff: drawnREff('kraken4d'),
    core: { shape: drawn('kraken4d', 'core'), n: 1 }, frame: { shape: drawn('kraken4d', 'blade0', 'blade1', 'blade2'), n: 1, slide: true }, hub: '#1f6f8b',
    model: { url: DRAWN.kraken4d.url, core: 'Core', blades: ['Claw0', 'Claw1', 'Claw2'], dirs: [0, 120, 240], slide: DRAWN.kraken4d.slide, top: drawnMode('kraken4d', 'out').top },
    desc: 'A round core with three hooked metal claws in slots through its middle. Spinning fast, the pull of the spin flings the claws out past the rim to smash; as its spin drops to 35%, springs draw them back in flush with the rim and it finishes as a compact, nearly round wheel that keeps spinning.',
    pop: { at: 0.35, reverse: true, tucked: 1 - 3.4 / 27.68, stats: { atk: 0.4, def: 0.58, sta: 0.78, air: 0.0026 } },
    modes: [
      { id: 'claws', name: 'Claw Mode', blurb: 'claws flung out by the spin: three hooked claws smash; below 35% spin they draw in for a round, lasting finish', turn: 0, flip: false, atk: 0.86, def: 0.4, sta: 0.44, air: 0.0037, steal: 0, upper: 0.45 },
    ] },
  { id: 'solaris4d', name: 'Solaris 4D', tier: 'champion', type: '4D', spin: 1, weight: drawnWeight('solaris4d'), radius: DRAWN.solaris4d.radius, is4D: true, rEff: drawnREff('solaris4d'),
    core: { shape: drawn('solaris4d', 'core'), n: 1 }, frame: { shape: drawn('solaris4d', 'frame'), n: 1 }, hub: '#e0a32b',
    model: { url: DRAWN.solaris4d.url, core: 'Core', frame: ['Frame'] },
    desc: 'Four anvils and four pegs on the core, and a frame of four wings worn either way up. Side A up, it rides on the peg tops: the wings stand high, sheer faces first. Turned over, it drops right over the pegs, 2.4 mm lower and mirrored, so the long sloped backs lead.',
    modes: [
      { id: 'high', name: 'High Smash', blurb: 'frame on the peg tops: four wings stand high over the anvils, sheer faces leading, for big hits from above', ...drawnMode('solaris4d', 'high'), atk: 0.86, def: 0.42, sta: 0.4, air: 0.0037, steal: 0, upper: 0.4 },
      { id: 'low', name: 'Low Discus', blurb: 'frame turned over and dropped onto the deck, 2.4 mm lower: the sloped backs lead, a low, round discus that turns blows aside and lasts', ...drawnMode('solaris4d', 'low'), atk: 0.5, def: 0.7, sta: 0.7, air: 0.0028, steal: 0 },
    ] },
  { id: 'quetzal4d', name: 'Quetzal 4D', tier: 'champion', type: '4D', spin: 1, weight: drawnWeight('quetzal4d'), radius: DRAWN.quetzal4d.radius, is4D: true, rEff: drawnREff('quetzal4d'),
    core: { shape: drawn('quetzal4d', 'core'), n: 1 }, frame: { shape: drawn('quetzal4d', 'frame'), n: 1 }, hub: '#22a37a',
    model: { url: DRAWN.quetzal4d.url, core: 'Core', frame: ['Frame'] },
    desc: 'Four smash blocks on the core and an open frame with four sloped wings, seated by tabs in stepped pockets. Stacked, the wings stand on the blocks as four tall walls; turned 45 degrees the tabs drop into deeper pockets and the wings fill the valleys for an unbroken rim.',
    modes: [
      { id: 'attack', name: 'Attack Mode', blurb: 'wings stacked on the blocks: four tall smash walls with open valleys in front of them, the wings sloping up', ...drawnMode('quetzal4d', 'attack'), atk: 0.84, def: 0.42, sta: 0.42, air: 0.0036, steal: 0, upper: 0.45 },
      { id: 'defense', name: 'Defense Mode', blurb: 'frame turned 45 degrees and dropped 0.8 mm: the wings fill the valleys, eight segments in an unbroken rim that blows glance off', ...drawnMode('quetzal4d', 'defense'), atk: 0.42, def: 0.84, sta: 0.52, air: 0.003, steal: 0 },
    ] },
  { id: 'vortex4d', name: 'Vortex 4D', tier: 'champion', type: '4D', spin: 1, weight: drawnWeight('vortex4d'), radius: DRAWN.vortex4d.radius, is4D: true, rEff: drawnREff('vortex4d'),
    core: { shape: drawn('vortex4d', 'core'), n: 1 }, frame: { shape: drawn('vortex4d', 'frame'), n: 1 }, hub: '#3b5bdb',
    model: { url: DRAWN.vortex4d.url, core: 'Core', frame: ['Frame'] },
    desc: 'Four hooked talons on the core and four more on a frame that is the cup wall the ring sinks into, turned in the core\'s plane. Closed up behind the core\'s talons they make four long double talons; turned 45 degrees they sit between them, eight even talons.',
    modes: [
      { id: 'smash', name: 'Smash Mode', blurb: 'each frame talon closes up behind a core talon: four long double talons, scooped underneath, with wide gaps before them for big hits that lift', ...drawnMode('vortex4d', 'smash'), atk: 0.88, def: 0.38, sta: 0.4, air: 0.0037, steal: 0, upper: 0.5 },
      { id: 'barrage', name: 'Barrage Mode', blurb: 'frame turned 45 degrees: eight even hooked talons land many quick hits', ...drawnMode('vortex4d', 'barrage'), atk: 0.76, def: 0.44, sta: 0.44, air: 0.0039, steal: 0, upper: 0.35 },
    ] },
  { id: 'aegis4d', name: 'Aegis 4D', tier: 'champion', type: '4D', spin: 1, weight: drawnWeight('aegis4d'), radius: DRAWN.aegis4d.radius, is4D: true, rEff: drawnREff('aegis4d'),
    core: { shape: drawn('aegis4d', 'core'), n: 1 }, frame: { shape: drawn('aegis4d', 'frame'), n: 1 }, hub: '#8a8f98',
    model: { url: DRAWN.aegis4d.url, core: 'Core', frame: ['Frame'] },
    desc: 'Six pegs on the core and a frame of six armour blocks, each a long ramp at one end and serrated fangs at the other. One way up the ramps lead and blows slide off; turn the frame over and the fangs lead, set a little higher on the peg tops.',
    modes: [
      { id: 'defense', name: 'Defense Mode', blurb: 'side A up, sitting flat on the deck: each block meets the other top with its long ramp, a near-closed wall', ...drawnMode('aegis4d', 'defense'), atk: 0.36, def: 0.9, sta: 0.54, air: 0.003, steal: 0 },
      { id: 'counter', name: 'Counter Mode', blurb: 'frame turned over onto the peg tops: mirrored, so the serrated fangs lead and bite back', ...drawnMode('aegis4d', 'counter'), atk: 0.64, def: 0.7, sta: 0.46, air: 0.0034, steal: 0, upper: 0.4 },
    ] },
  { id: 'cyclone4d', name: 'Cyclone 4D', tier: 'champion', type: '4D', spin: 1, weight: drawnWeight('cyclone4d'), radius: DRAWN.cyclone4d.radius, is4D: true, rEff: drawnREff('cyclone4d'),
    core: { shape: drawn('cyclone4d', 'core'), n: 1 }, frame: { shape: drawn('cyclone4d', 'frame'), n: 1 }, hub: '#14b8a6',
    model: { url: DRAWN.cyclone4d.url, core: 'Core', frame: ['Frame'] },
    desc: 'A vented discus with a flywheel rim and three fins, and a three-shutter frame. Shutters closed, the fins fill the frame flush: a smooth disc for stamina. Turned 60 degrees the shutters ride on the fins and open the vents.',
    modes: [
      { id: 'stamina', name: 'Stamina Mode', blurb: 'shutters over the vents, fins flush in the frame: one smooth, closed discus', ...drawnMode('cyclone4d', 'stamina'), atk: 0.22, def: 0.48, sta: 0.9, air: 0.0022, steal: 0 },
      { id: 'balance', name: 'Balance Mode', blurb: 'frame turned 60 degrees and raised onto the fins: vents open, heavier up top, it holds its ground better', ...drawnMode('cyclone4d', 'balance'), atk: 0.46, def: 0.6, sta: 0.66, air: 0.0032, steal: 0 },
    ] },
  { id: 'variares4d', name: 'Vari-Ares 4D', tier: 'champion', type: '4D', spin: 1, weight: drawnWeight('variares4d'), radius: DRAWN.variares4d.radius, is4D: true, rEff: drawnREff('variares4d'),
    core: { shape: drawn('variares4d', 'core'), n: 1 }, frame: { shape: drawn('variares4d', 'blade0', 'blade1', 'blade2'), n: 1, slide: true }, hub: '#b03030',
    model: { url: DRAWN.variares4d.url, core: 'Core', blades: ['Blade0', 'Blade1', 'Blade2'], dirs: [60, 180, 300], slide: DRAWN.variares4d.slide, top: drawnMode('variares4d', 'out').top },
    desc: 'Three trapezoid smash points, the same both ways round, and three chevron blades in channels between them. Spinning fast the blades sit back behind the points; as its spin drops to 40% they slide out and widen its reach.',
    pop: { at: 0.4, tucked: 1 - 6.0 / 28.25, stats: { atk: 0.58, def: 0.64, sta: 0.62, air: 0.0032 } },
    modes: [
      { id: 'right', name: 'Right Spin', blurb: 'spins right, the usual way', spin: 1, turn: 0, flip: false, atk: 0.86, def: 0.4, sta: 0.42, air: 0.0036, steal: 0, upper: 0.45 },
      { id: 'left', name: 'Left Spin', blurb: 'launched the other way round: against right-spinners the rims mesh and share spin', spin: -1, turn: 0, flip: false, atk: 0.82, def: 0.4, sta: 0.44, air: 0.0036, steal: 0, upper: 0.45 },
    ] },

  // ---- Series 5 (art/blueprints/series5.py, sheets 50-53): pro and rookie fusion wheels and a ball 4D ----
  { id: 'forgewing', name: 'Forgewing', tier: 'pro', type: 'Attack', spin: 1, weight: drawnWeight('forgewing'), radius: DRAWN.forgewing.radius,
    atk: 0.84, def: 0.34, sta: 0.36, rEff: drawnREff('forgewing'), air: 0.0035, contacts: 1, shape: drawn('forgewing', 'wheel'), steal: 0, upper: 0.6,
    model: { url: DRAWN.forgewing.url, core: 'Wheel', top: drawnTop('forgewing') },
    desc: 'Three spread wings. Each feathered back sweeps out into a broad head with a sheer face and a crest along its brow, its underside scooped steeply up, with an open gap in front. Light for an attacker, so it hits from below and lifts rather than trading blows.' },
  { id: 'regent', name: 'Regent', tier: 'pro', type: 'Balance', spin: 1, weight: drawnWeight('regent'), radius: DRAWN.regent.radius,
    atk: 0.4, def: 0.78, sta: 0.64, rEff: drawnREff('regent'), air: 0.0027, contacts: 1, shape: drawn('regent', 'wheel'), steal: 0, lip: 1.05,
    model: { url: DRAWN.regent.url, core: 'Wheel', top: drawnTop('regent') },
    desc: 'A heavy band with six crowned heads, each sloping down on both sides to a small step at its feet, a jewel set in each. Blows glance off whichever way they come; a blade square on a foot bites now and then.' },
  { id: 'cinder', name: 'Cinder', tier: 'rookie', type: 'Stamina', spin: 1, weight: drawnWeight('cinder'), radius: DRAWN.cinder.radius,
    atk: 0.16, def: 0.5, sta: 0.9, rEff: drawnREff('cinder'), air: 0.0019, contacts: 1, shape: drawn('cinder', 'wheel'), steal: 0, lip: 1.2,
    model: { url: DRAWN.cinder.url, core: 'Wheel', top: drawnTop('cinder') },
    desc: 'A ring of fire: two big flames and two small ones, each a rounded crest swept out both ways to sharp points that face each other across tiny deep gaps. Smooth, with its weight out at the rim, so it spins on and outlasts defenders; but it is light, and a blade can catch it in the gaps.' },
  { id: 'viper', name: 'Viper', tier: 'rookie', type: 'Balance', spin: 1, weight: drawnWeight('viper'), radius: DRAWN.viper.radius,
    atk: 0.6, def: 0.52, sta: 0.54, rEff: drawnREff('viper'), air: 0.0031, contacts: 1, shape: drawn('viper', 'wheel'), steal: 0, upper: 0.2,
    model: { url: DRAWN.viper.url, core: 'Wheel', top: drawnTop('viper') },
    desc: 'Two scaled serpents, each coiling smoothly round half the wheel to a head with two fangs and a sheer face: two hard strikes a turn, and long smooth bodies that let blows slide.' },
  // Gimbal 4D's rim factor (balance, lesson 66). As drawn, its 63 g sat so far out that it won
  // ~88% against the campaign; the owner set 60-70%. 0.87 of the drawn rEff (the balls sit in
  // cells, which carry less rim weight than solid zinc would). Its waved underside: lip 1.2.
  { id: 'gimbal4d', name: 'Gimbal 4D', tier: 'champion', type: '4D', spin: 1, weight: drawnWeight('gimbal4d'), radius: DRAWN.gimbal4d.radius, is4D: true, rEff: drawnREff('gimbal4d') * G4_RIM, lip: 1.2,
    // a heavy zinc core with four steel balls in radial slots, under a frame with four rounded lobes
    // whose gates either pin the balls at the rim (Lock) or let them roll (Free: balls, physics.js)
    core: { shape: drawn('gimbal4d', 'core'), n: 1 }, frame: { shape: drawn('gimbal4d', 'frame'), n: 1 }, hub: '#7c8a99',
    model: { url: DRAWN.gimbal4d.url, core: ['Core', 'Balls'], frame: ['Frame'] },
    desc: 'A heavy zinc core with four radial slots, a 6 mm steel ball in each, under a frame with four rounded lobes. Lock pins the balls at the rim for weight and spin; turn the frame 45 degrees and it rises onto sockets, and the balls roll free: they steady the top against a knock and soak up part of every hit.',
    modes: [
      { id: 'lock', name: 'Lock Mode', blurb: 'gates drop into the slots and pin each ball at the rim: a heavy, steady flywheel', ...drawnMode('gimbal4d', 'lock'), atk: 0.46, def: 0.72, sta: 0.74, air: 0.0026, steal: 0 },
      { id: 'free', name: 'Free Mode', blurb: 'frame turned 45 degrees onto its sockets: the balls roll free, steadying the top against knocks and soaking up hits', ...drawnMode('gimbal4d', 'free'), atk: 0.4, def: 0.82, sta: 0.66, air: 0.0027, steal: 0, balls: 1, rEff: drawnREff('gimbal4d') * G4_RIM * 0.97 },
    ] },
];
