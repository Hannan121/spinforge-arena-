// Rival bladers. The campaign fights them in this order, each in their home stadium, at
// the skill given (rookie, pro or champion). style tells the AI how to launch: attack,
// defense, stamina or balance. A build names parts by id, and may pick a 4D mode and a
// paint. Add a rival here and it shows up in the campaign, custom battles and practice.

export const RIVALS = [
  { id: 'kestrel', name: 'Kestrel', title: 'the Diver', style: 'attack', home: 'classic', skill: 'rookie',
    build: { bolt: 'fang', ring: 'gale', wheel: 'talon', track: 'w105', tip: 'f', paint: 'inferno' } },
  { id: 'umbra', name: 'Umbra', title: 'the Thief', style: 'stamina', home: 'well', skill: 'rookie',
    build: { bolt: 'eye', ring: 'frost', wheel: 'eclipse4d', mode: 'absorb', track: 'h145', tip: 'gyro4d', paint: 'midnight' } },
  { id: 'riptide', name: 'Riptide', title: 'the Current', style: 'attack', home: 'cyclone', skill: 'pro',
    build: { bolt: 'bolt', ring: 'gale', wheel: 'hornet', track: 'c145', tip: 'rf', paint: 'venom' } },
  { id: 'drift', name: 'Drift', title: 'the Patient', style: 'stamina', home: 'classic', skill: 'pro',
    build: { bolt: 'wave', ring: 'halo', wheel: 'orbit', track: 'h145', tip: 's', paint: 'glacier' } },
  { id: 'anvil', name: 'Anvil', title: 'the Wall', style: 'defense', home: 'crater', skill: 'pro',
    build: { bolt: 'comet', ring: 'bastion', wheel: 'bulwark4d', mode: 'defense', track: 'd125', tip: 'b', paint: 'gold' } },
  { id: 'monolith', name: 'Monolith', title: 'the Unmoved', style: 'defense', home: 'mesa', skill: 'pro',
    build: { bolt: 'crown', ring: 'bastion', wheel: 'rampart', track: 't100', tip: 'wb', paint: 'onyx' } },
  { id: 'citadel', name: 'Citadel', title: 'the Keep', style: 'balance', home: 'classic', skill: 'champion',
    build: { bolt: 'star', ring: 'frost', wheel: 'bulwark4d', mode: 'counter', track: 'bd145', tip: 'wd', paint: 'sakura' } },
  { id: 'vortex', name: 'Vortex', title: 'the Storm', style: 'attack', home: 'cyclone', skill: 'champion',
    build: { bolt: 'flame', ring: 'ember', wheel: 'tempest4d', mode: 'assault', track: 't100', tip: 'shift4d', paint: 'stock' } },
];
