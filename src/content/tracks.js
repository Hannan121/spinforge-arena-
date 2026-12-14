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
// New kinds are added in render.js (TRACK_EXTRAS) and, if they change how it fights,
// resolveBuild (parts.js). Each extra's share of the track's weight counts toward the top's
// spin inertia at its own radius (EXTRA_K in parts.js).

export const TRACKS = [
  { id: 't85', name: 'T85', height: 85, weight: 1.2, atk: 0.04, def: 0.02, sta: 0, desc: 'Low and stable. Hits upward into taller tops.' },
  { id: 't100', name: 'T100', height: 100, weight: 1.3, atk: 0.02, def: 0.02, sta: 0.02, desc: 'The standard height.' },
  { id: 'w105', name: 'W105', height: 105, weight: 1.9, atk: 0, def: 0.05, sta: 0.04, extras: [{ kind: 'wings', n: 3 }], desc: 'Three wings hold extra weight out from the shaft, so it keeps its spin a little longer.' },
  { id: 'd125', name: 'D125', height: 125, weight: 2.6, atk: 0, def: 0.08, sta: 0.04, extras: [{ kind: 'disc', r: 0.34, h: 0.04, at: 0.35 }], desc: 'A defense disc. Heavy, absorbs knockback.' },
  { id: 't130', name: 'T130', height: 130, weight: 1.4, atk: 0, def: 0.02, sta: 0.04, desc: 'Tall and plain. Rides above most attackers.' },
  { id: 'h145', name: 'H145', height: 145, weight: 1.6, atk: 0, def: 0.02, sta: 0.06, desc: 'Tall. Low attackers pass underneath its wheel.' },
  { id: 'c145', name: 'C145', height: 145, weight: 2, atk: 0.05, def: 0.02, sta: -0.01, extras: [{ kind: 'claws', n: 3 }], desc: 'Three claws under the wheel reach down: low attackers that dive under it get hit back instead of lifting it.' },
  { id: 'bd145', name: 'BD145', height: 145, weight: 3, atk: 0, def: 0.1, sta: 0.02, extras: [{ kind: 'boost', r: 0.33, at: 0.3 }], desc: 'A heavy boost disc: extra weight low down that soaks up hits, on a tall track that low attackers pass under.' },
  { id: 't230', name: 'T230', height: 230, weight: 2.2, atk: -0.04, def: 0, sta: 0.08, desc: 'The tallest track: almost every wheel passes under it. Top-heavy, so it topples sooner.' },
];
