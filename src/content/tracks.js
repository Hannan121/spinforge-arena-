// Spin tracks: the shaft between the wheel and the tip. height (mm) sets how tall the top
// stands: low tracks hit upward into taller tops; tall ones let low attacks pass under,
// but put the weight higher, so they topple sooner.
//
// extras: pieces mounted on the track, drawn in 3D and some felt by the physics:
//   { kind: 'wings', n }         fins: weight held out from the shaft (a little spin inertia;
//                                their effect on the air is too small to count)
//   { kind: 'disc', r, h, at }   a flat disc (r: radius, h: thickness, at: 0..1 up the track)
//   { kind: 'boost', r, at }     a thick disc with weights set round its edge
//   { kind: 'claws', n }         claws under the wheel: low attackers can't lift it, and get hit back
//   { kind: 'band', r }          a rubber band: a low attacker's blow is soaked up, its lift halved
//   { kind: 'race', r }          a ball race: an automatic balancer, knocks tip the top over less
//   { kind: 'freedisc', r }      a disc that turns on its own: low hits glance off it and take
//                                little spin (it adds no spin inertia, since it doesn't spin with the top)
//   { kind: 'skid', r, at, free } a ring or disc low on the track (at: 0..1 up it) that touches the
//                                floor when the top leans, before the wheel's rim: a fixed disc
//                                scrapes and bites; a free one (free: true) turns with the floor
// New kinds are added in render.js (TRACK_EXTRAS) and, if they change how it fights,
// resolveBuild (parts.js). Each extra's share of the track's weight counts toward the top's
// spin inertia at its own radius (EXTRA_K in parts.js).

export const TRACKS = [
  // Series 3.2 (art/blueprints/series3.py): the ring-out kit's track
  { id: 't70', name: 'T70', height: 70, weight: 1.1, atk: 0.06, def: 0, sta: -0.02, desc: 'The lowest track. Its wheel sits under almost every other top\'s, so an upturned face gets fully under a T100 defender\'s rim. The wheel rides close to the floor, so its rim scrapes sooner when it leans.' },
  { id: 't85', name: 'T85', height: 85, weight: 1.2, atk: 0.04, def: 0.02, sta: 0, desc: 'Low and stable. Hits upward into taller tops.' },
  { id: 't100', name: 'T100', height: 100, weight: 1.3, atk: 0.02, def: 0.02, sta: 0.02, desc: 'The standard height.' },
  { id: 'w105', name: 'W105', height: 105, weight: 1.9, atk: 0, def: 0.05, sta: 0.04, extras: [{ kind: 'wings', n: 3 }], desc: 'Three wings hold extra weight out from the shaft, so it keeps its spin a little longer.' },
  { id: 'd125', name: 'D125', height: 125, weight: 2.6, atk: 0, def: 0.08, sta: 0.04, extras: [{ kind: 'disc', r: 0.34, h: 0.04, at: 0.35 }], desc: 'A defense disc. Heavy, absorbs knockback.' },
  { id: 't130', name: 'T130', height: 130, weight: 1.4, atk: 0, def: 0.02, sta: 0.04, desc: 'Tall and plain. Rides above most attackers.' },
  { id: 'h145', name: 'H145', height: 145, weight: 1.6, atk: 0, def: 0.02, sta: 0.06, desc: 'Tall. Low attackers pass underneath its wheel.' },
  { id: 'c145', name: 'C145', height: 145, weight: 2, atk: 0.05, def: 0.02, sta: -0.01, extras: [{ kind: 'claws', n: 3 }], desc: 'Three claws under the wheel reach down: low attackers that dive under it get hit back instead of lifting it.' },
  { id: 'bd145', name: 'BD145', height: 145, weight: 3, atk: 0, def: 0.1, sta: 0.02, extras: [{ kind: 'boost', r: 0.33, at: 0.3 }], desc: 'A heavy boost disc: extra weight low down that soaks up hits, on a tall track that low attackers pass under.' },
  // Series 3 (art/blueprints/series3.py, drawn from their blueprints)
  { id: 'r145', name: 'R145', height: 145, weight: 2.5, atk: 0, def: 0.06, sta: 0.03, extras: [{ kind: 'band', r: 0.46 }], desc: 'A wide rubber skirt on the track, right under the wheel\'s rim. An upper attack\'s ramp lands on rubber instead of the rim: it lifts the top only half as much. A low attacker that dives right underneath hits rubber too, and the blow is soaked up.' },
  { id: 'gb145', name: 'GB145', height: 145, weight: 3, atk: 0, def: 0.03, sta: 0.07, extras: [{ kind: 'race', r: 0.23 }], desc: 'Four steel balls free in a closed race. Spinning, they roll round to whichever side cancels a wobble, so knocks tip it over less, and their weight out at the race keeps it spinning.' },
  { id: 'ed145', name: 'ED145', height: 145, weight: 2.7, atk: 0, def: 0.05, sta: 0.05, extras: [{ kind: 'freedisc', r: 0.5 }], desc: 'A disc as wide as the wheel turns freely on the track just under it. An upper attack\'s ramp catches the disc, which turns away with it, so the top is lifted less. A low hit right underneath glances off it and takes almost no spin.' },
  // Series 3.2 (art/blueprints/series3.py): skid tracks, felt by the physics' skid contact
  { id: 'fr100', name: 'FR100', height: 100, weight: 2.0, atk: 0, def: 0.03, sta: 0.06, extras: [{ kind: 'skid', r: 0.33, at: 0.28, free: true }], desc: 'A wide ring turns freely low on the track. Leaning far, the top lands on the ring instead of its wheel\'s rim, and the ring rolls with the floor: it props the top back up for almost no spin.' },
  { id: 'ds85', name: 'DS85', height: 85, weight: 2.3, atk: 0.04, def: 0.04, sta: -0.03, extras: [{ kind: 'skid', r: 0.36, at: 0.14 }], desc: 'A low attack track with a wide fixed disc just above the tip. Knocked or banked into a lean, the disc scrapes the floor: it stops the top going over, and its spinning edge bites and lurches it back into the fight, at a cost in spin.' },
  { id: 't230', name: 'T230', height: 230, weight: 2.2, atk: -0.04, def: 0, sta: 0.08, desc: 'The tallest track: almost every wheel passes under it. Top-heavy, so it topples sooner.' },
];
