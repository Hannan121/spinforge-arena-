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
//                                scrapes and bites; a free one (free: true) turns with the floor.
//                                mu, drive (optional, fixed only): its own grip (SKID_MU if left out)
//                                and how hard it lurches, a share of SKID_DRIVE (rubber pads: TW105)
//   { kind: 'armor', r, n, at } armour: a wide hard skirt under the wheel (at: 0..1 up the track)
//                                with n plates sloping down and out. A low attacker's ramp meets
//                                the plates, which slope the wrong way to lift it (ARMOR_LIFT),
//                                and it is struck back off hard plastic (ARMOR_E, ARMOR_RECOIL)
//
// settings: a track you set to one of several heights (VH): each setting gives its own id,
// name, height, stats and blurb, chosen in the garage or before each launch, as a tip's are.
// New kinds are added in render.js (TRACK_EXTRAS) and, if they change how it fights,
// resolveBuild (parts.js). Each extra's share of the track's weight counts toward the top's
// spin inertia at its own radius (EXTRA_K in parts.js).

export const TRACKS = [
  // Series 3.2 (art/blueprints/series3.py): the ring-out kit's track
  { id: 't70', name: 'T70', tier: 'rookie', height: 70, weight: 1.1, atk: 0.06, def: 0, sta: -0.02, desc: 'The lowest track. Its wheel sits under almost every other top\'s, so an upturned face gets fully under a T100 defender\'s rim. The wheel rides close to the floor, so its rim scrapes sooner when it leans.' },
  { id: 't85', name: 'T85', tier: 'rookie', height: 85, weight: 1.2, atk: 0.04, def: 0.02, sta: 0, desc: 'Low and stable. Hits upward into taller tops.' },
  { id: 't100', name: 'T100', tier: 'rookie', height: 100, weight: 1.3, atk: 0.02, def: 0.02, sta: 0.02, desc: 'The standard height.' },
  { id: 'w105', name: 'W105', tier: 'rookie', height: 105, weight: 1.9, atk: 0, def: 0.05, sta: 0.04, extras: [{ kind: 'wings', n: 3 }], desc: 'Three wings hold extra weight out from the shaft, so it keeps its spin a little longer.' },
  { id: 'd125', name: 'D125', tier: 'pro', height: 125, weight: 2.6, atk: 0, def: 0.08, sta: 0.04, extras: [{ kind: 'disc', r: 0.34, h: 0.04, at: 0.35 }], desc: 'A defense disc. Heavy, absorbs knockback.' },
  { id: 't130', name: 'T130', tier: 'rookie', height: 130, weight: 1.4, atk: 0, def: 0.02, sta: 0.04, desc: 'Tall and plain. Rides above most attackers.' },
  { id: 'h145', name: 'H145', tier: 'pro', height: 145, weight: 1.6, atk: 0, def: 0.02, sta: 0.06, desc: 'Tall. Low attackers pass underneath its wheel.' },
  { id: 'c145', name: 'C145', tier: 'pro', height: 145, weight: 2, atk: 0.05, def: 0.02, sta: -0.01, extras: [{ kind: 'claws', n: 3 }], desc: 'Three claws under the wheel reach down: low attackers that dive under it get hit back instead of lifting it.' },
  { id: 'bd145', name: 'BD145', tier: 'champion', height: 145, weight: 3, atk: 0, def: 0.1, sta: 0.02, extras: [{ kind: 'boost', r: 0.33, at: 0.3 }], desc: 'A heavy boost disc: extra weight low down that soaks up hits, on a tall track that low attackers pass under.' },
  // Series 3 (art/blueprints/series3.py, drawn from their blueprints)
  { id: 'r145', name: 'R145', tier: 'pro', height: 145, weight: 2.5, atk: 0, def: 0.06, sta: 0.03, extras: [{ kind: 'band', r: 0.46 }], desc: 'A wide rubber skirt on the track, right under the wheel\'s rim. An upper attack\'s ramp lands on rubber instead of the rim: it lifts the top only half as much. A low attacker that dives right underneath hits rubber too, and the blow is soaked up.' },
  { id: 'gb145', name: 'GB145', tier: 'champion', height: 145, weight: 3, atk: 0, def: 0.03, sta: 0.07, extras: [{ kind: 'race', r: 0.23 }], desc: 'Four steel balls free in a closed race. Spinning, they roll round to whichever side cancels a wobble, so knocks tip it over less, and their weight out at the race keeps it spinning.' },
  { id: 'ed145', name: 'ED145', tier: 'pro', height: 145, weight: 2.7, atk: 0, def: 0.05, sta: 0.05, extras: [{ kind: 'freedisc', r: 0.5 }], desc: 'A disc as wide as the wheel turns freely on the track just under it. An upper attack\'s ramp catches the disc, which turns away with it, so the top is lifted less. A low hit right underneath glances off it and takes almost no spin.' },
  // Series 3.2 (art/blueprints/series3.py): skid tracks, felt by the physics' skid contact
  { id: 'fr100', name: 'FR100', tier: 'pro', height: 100, weight: 2.0, atk: 0, def: 0.03, sta: 0.06, extras: [{ kind: 'skid', r: 0.33, at: 0.28, free: true }], desc: 'A wide ring turns freely low on the track. Leaning far, the top lands on the ring instead of its wheel\'s rim, and the ring rolls with the floor: it props the top back up for almost no spin.' },
  { id: 'ds85', name: 'DS85', tier: 'pro', height: 85, weight: 2.3, atk: 0.04, def: 0.04, sta: -0.03, extras: [{ kind: 'skid', r: 0.36, at: 0.14 }], desc: 'A low attack track with a wide fixed disc just above the tip. Knocked or banked into a lean, the disc scrapes the floor: it stops the top going over, and its spinning edge bites and lurches it back into the fight, at a cost in spin.' },
  // Series 3.3 (art/blueprints/series3.py): a track you set to a height, and armour
  { id: 'vh', name: 'VH', tier: 'champion', height: 140, weight: 2.1, atk: 0, def: 0.02, sta: 0.04, vh: true,
    settings: [
      { id: '100', name: 'VH100', height: 100, atk: 0.02, def: 0.03, sta: 0.02, blurb: 'low: hits upward into taller tops, and stays upright longer' },
      { id: '120', name: 'VH120', height: 120, atk: 0.01, def: 0.03, sta: 0.03, blurb: 'the middle of the low half' },
      { id: '140', name: 'VH140', height: 140, atk: 0, def: 0.02, sta: 0.04, blurb: 'tall: most low attackers pass under' },
      { id: '160', name: 'VH160', height: 160, atk: -0.01, def: 0.01, sta: 0.05, blurb: 'taller: clear of every wheel on a 145 track' },
      { id: '180', name: 'VH180', height: 180, atk: -0.02, def: 0, sta: 0.06, blurb: 'tallest: above nearly everything, but top-heavy, so it topples sooner' },
    ],
    desc: 'A track you set: a base and four risers that lock between it and the wheel, so it stands 100, 120, 140, 160 or 180. Set it low to fight under tall tops, high to let low attackers pass under. You can reset it before each launch.' },
  { id: 'ar145', name: 'AR145', tier: 'champion', height: 145, weight: 3.3, atk: 0, def: 0.1, sta: 0.01, extras: [{ kind: 'armor', r: 0.47, n: 6, at: 0.72 }],
    desc: 'Armoured: six heavy plates slope down and out from a skirt just under the wheel. A low attacker that dives under meets the plates instead of the rim: they slope the wrong way for its ramp, so it barely lifts the top, and it bounces off hard plastic. The heaviest track.' },
  // Series 5 (art/blueprints/series5.py, sheet 54)
  { id: 'tw105', name: 'TW105', tier: 'pro', height: 105, weight: 2.1, atk: 0.04, def: 0.02, sta: -0.02, extras: [{ kind: 'wings', n: 3 }, { kind: 'skid', r: 0.38, at: 0.2, mu: 0.8, drive: 1.6 }],
    desc: 'Three turbine wings swept back off a hub ring low on the track, each tipped in rubber. Banked hard or knocked into a lean, a rubber tip lands on the floor first and kicks the top forward: a rush back into the fight, at a cost in spin.' },
  { id: 'sk130', name: 'SK130', tier: 'pro', height: 130, weight: 2.6, atk: 0, def: 0.07, sta: 0.04, extras: [{ kind: 'disc', r: 0.42, h: 0.03, at: 0.5 }],
    desc: 'Six curved spokes carry a scalloped weight rim halfway up a tall track: weight out at the rim of the disc, for a steadier, heavier top, and a top passing under meets the disc instead of the shaft.' },
  { id: 'sw170', name: 'SW170', tier: 'pro', height: 170, weight: 2.2, atk: -0.02, def: 0, sta: 0.08, extras: [{ kind: 'skid', r: 0.37, at: 0.15, free: true }],
    desc: 'A tall track with a free ring of three swept wings low on it. Late in the spin, leaning far, a wing tip lands first and the ring rolls with the floor, so the top keeps turning on it. Tall, so most wheels pass under it, but top-heavy.' },
  { id: 't230', name: 'T230', tier: 'pro', height: 230, weight: 2.2, atk: -0.04, def: 0, sta: 0.08, desc: 'The tallest track: almost every wheel passes under it. Top-heavy, so it topples sooner.' },
];
