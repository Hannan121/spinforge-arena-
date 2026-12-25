// Energy rings: the coloured plastic ring under the face bolt. lobes: how many bumps its
// outline has. atk/def/sta are small bonuses added to the wheel's. `model`: modelled in
// Blender from its blueprint (art/blueprints/series3.py), drawn in place of the sculpted
// ring once loaded; spin: the direction it is modelled for (mirrored for the other). The ten
// Series 3 rings are traced from the owner's design sheet (art/blueprints/reference/rings);
// `inlay`: the colour of a second-colour part set into the ring's face.
import { DRAWN } from './drawn.js';
const m = (id) => ({ url: DRAWN['ring_' + id].url, object: 'Ring' });

export const RINGS = [
  { id: 'gale', name: 'Gale', tier: 'rookie', color: '#22d3c5', weight: 3, atk: 0.06, def: 0, sta: 0.02, lobes: 3, desc: 'Swept edges. A little extra bite.' },
  { id: 'bastion', name: 'Bastion', tier: 'rookie', color: '#ffb000', weight: 3.5, atk: 0, def: 0.06, sta: 0.01, lobes: 6, desc: 'Thick and round. Soaks hits.' },
  { id: 'halo', name: 'Halo', tier: 'rookie', color: '#a46bff', weight: 2.8, atk: 0, def: 0.02, sta: 0.06, lobes: 8, desc: 'Smooth ring. Less drag.' },
  { id: 'ember', name: 'Ember', tier: 'rookie', color: '#ff4b3e', weight: 3.2, atk: 0.04, def: 0.03, sta: 0, lobes: 4, desc: 'Balanced, slightly aggressive.' },
  { id: 'frost', name: 'Frost', tier: 'rookie', color: '#9fe8ff', weight: 3, atk: 0.02, def: 0.03, sta: 0.03, lobes: 5, desc: 'An all-rounder.' },
  // Series 3, from their blueprints
  { id: 'narwhal', name: 'Narwhal', tier: 'pro', color: '#38d6d6', weight: 3.2, atk: 0.06, def: 0, sta: 0.01, lobes: 3, model: m('narwhal'), inlay: '#9466d9', desc: 'A unicorn horn at the crown, four swept blades round the rim edged in violet. Attack.' },
  { id: 'plume', name: 'Plume', tier: 'pro', color: '#3f6bd9', weight: 3.3, atk: 0, def: 0.01, sta: 0.06, lobes: 8, model: m('plume'), desc: 'A sweep of feathered wings round the ring, every feather drawn in. Stamina.' },
  { id: 'mane', name: 'Mane', tier: 'pro', color: '#3fb36a', weight: 4.2, atk: 0, def: 0.07, sta: 0.01, lobes: 6, model: m('mane'), inlay: '#e8b33a', desc: 'Twelve mane blocks round the hub, each with a gold inlaid panel. The heaviest ring: defense.' },
  { id: 'wyrmscale', name: 'Wyrmscale', tier: 'pro', color: '#9466d9', weight: 4, atk: 0.04, def: 0.02, sta: 0.02, lobes: 8, spin: -1, model: m('wyrmscale'), inlay: '#f2852e', desc: 'A coiled dragon whose body is the ring: head at the crown, a braid of scales down its back. Left spin.' },
  { id: 'rampage', name: 'Rampage', tier: 'pro', color: '#d93838', weight: 3.7, atk: 0.07, def: 0.01, sta: 0, lobes: 2, model: m('rampage'), desc: 'A charging bull: two great horns sweep out from the crown, two more curl down to the base. Heavy smash.' },
  { id: 'aquila', name: 'Aquila', tier: 'pro', color: '#ebb840', weight: 3.1, atk: 0.02, def: 0, sta: 0.05, lobes: 2, model: m('aquila'), desc: 'An eagle at the crown, its wings swept round both sides, tail feathers at the base. Aero stamina.' },
  { id: 'warden', name: 'Warden', tier: 'pro', color: '#f2852e', weight: 3.7, atk: 0.05, def: 0.02, sta: 0, lobes: 3, model: m('warden'), desc: 'Three hound heads on a chain that runs round the ring. Barrage.' },
  { id: 'tide', name: 'Tide', tier: 'pro', color: '#59cccc', weight: 3.5, atk: 0, def: 0.05, sta: 0.02, lobes: 6, model: m('tide'), desc: 'Braided waves flowing round the ring, their crests curling over. Wave defense.' },
  { id: 'swanwing', name: 'Swanwing', tier: 'pro', color: '#dbe9f5', weight: 3.4, atk: 0.01, def: 0.04, sta: 0.03, lobes: 2, model: m('swanwing'), desc: 'A swan, its neck curled at the crown and its wings swept round the ring. Deflection.' },
  // Series 3.3: rings round enough to sit on any wheel, each with its own pattern
  { id: 'corona', name: 'Corona', tier: 'champion', color: '#ffb52e', weight: 3.4, atk: 0.02, def: 0.02, sta: 0.04, lobes: 12, model: m('corona'), desc: 'Twelve sun rays round a raised halo, the same both ways round: it suits any wheel. A little of everything.' },
  { id: 'helix', name: 'Helix', tier: 'champion', color: '#b06bff', weight: 3.5, atk: 0.04, def: 0.01, sta: 0.03, lobes: 3, model: m('helix'), desc: 'Three ribs spiral out round a smooth, round ring. A little bite, a little stamina.' },
  { id: 'facet', name: 'Facet', tier: 'champion', color: '#cfeaff', weight: 3.2, atk: 0, def: 0.05, sta: 0.03, lobes: 8, model: m('facet'), desc: 'An octagon cut like a gem: eight flat facets and eight diamond marks. Defense.' },
  { id: 'circuit', name: 'Circuit', tier: 'champion', color: '#33e08a', weight: 3.5, atk: 0.01, def: 0.02, sta: 0.05, lobes: 6, model: m('circuit'), desc: 'A round ring etched with circuit traces and raised nodes. Stamina.' },
  { id: 'nova', name: 'Nova', tier: 'pro', color: '#52545c', weight: 3.5, atk: 0, def: 0.02, sta: 0.06, lobes: 8, model: m('nova'), inlay: '#e8b33a', desc: 'A plain heavy ring with a gold star at each quarter and an orbit line round it. Ultra stamina.' },
];
