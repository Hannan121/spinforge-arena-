# Part tiers

Every part belongs to a tier: **rookie**, **pro** or **champion**. Rookie parts are yours from the start;
pro parts unlock when you beat the rookie bladers, champion parts when you beat the pro bladers. The
campaign, its rivals and tournaments are another bot's work: this file only says which part is in which
tier, and what each tier's parts are built to be, so both sides read the same thing.

## What the tiers are

| Tier | Wheels | Built to be |
|---|---|---|
| Rookie | single fusion wheels, 36–40 g | simple shapes, plastic tips, plain tracks: easy to read, forgiving |
| Pro | single fusion wheels, 42–46 g | refined shapes, metal tips, gimmick tracks (discs, armour, free rings) |
| Champion | 4D wheels (metal frame on a core), 58–64 g | heavier and bulkier: about 40–50% more spin inertia and 35–45% more mass than a pro wheel |

A 4D wheel is better, not unbeatable: a pro build picked to counter it should still win 30–40% of the
time, and within each tier every build must have an answer that wins 25–40% across launch leans
(checked with `scripts/ringoutbench.mjs` and `scripts/physics/` once the parts exist).

Why 4D is stronger in the physics, not by a rating: in a collision a top's weight decides how far it is
knocked and how much spin a touch costs, and its spin inertia (weight times `rEff`², weight held out at the
rim) decides how long it spins and how little each hit takes. A 60 g 4D with its frame at the rim carries
about half again the inertia of a 42 g single, so it outlasts it and shrugs off its hits. Light attackers
recoil off it, as the physics notes say; the pro counter is a heavy, sheer-faced smash wheel (Arbalest) on
a low track hitting up under it.

## Which part is in which tier

Every part carries this as its `tier` field in `src/content/` (`npm run check` checks it: a 4D wheel is
champion, a rookie single wheel weighs 36-40 g, a pro one 42-46 g). A single wheel's tier follows its weight.

**Wheels**
- Rookie: Zephyr, Serpent (attack); Counter (defense); Orbit, Gyrodisc, Isotherm, Cinder (stamina); Fulcrum, Viper (balance)
- Pro: Talon, Strix, Wyrm, Hornet, Aerostrike, Seraph, Updraft, Forgewing (attack); Granite, Rampart, Bastion (defense); Pyre, Kindle (stamina); Equinox, Nocturne, Crest, Paradox, Regent (balance)
- Champion: Tempest 4D, Eclipse 4D, Bulwark 4D, Phalanx 4D, Quetzal 4D, Vortex 4D, Aegis 4D, Cyclone 4D, Variares 4D, Kraken 4D, Solaris 4D, Gimbal 4D

**Tracks**
- Rookie: T70, T85, T100, T130, W105
- Pro: D125, H145, C145, R145, ED145, FR100, DS85, T230, TW105, SK130, SW170
- Champion: BD145, GB145, AR145, VH

**Tips**
- Rookie: Flat, Rubber Flat, Semi-Flat, Sharp, Ball, Defense, Rubber Ball
- Pro: Swirl Rubber Flat, Extreme Flat, Free Sharp, Wide Ball, Wide Defense, Coat Sharp, Hollow Flat, Metal Flat, Metal Sharp, Metal Ball, Clutch Flat, Free Ball, Gear Flat
- Champion: Eternal Wide Defense, Tri-Dial, Shift 4D, Gyro Ball 4D, Drop 4D

**Energy rings**
- Rookie: Gale, Bastion, Halo, Ember, Frost
- Pro: Narwhal, Plume, Mane, Wyrmscale, Rampage, Aquila, Warden, Tide, Swanwing, Nova
- Champion: Corona, Helix, Facet, Circuit

**Face bolts and colours:** all rookie (they change the look only).

Each tier has every type (attack, defense, stamina, balance), so every tier can field an answer to every
build in it.

## What changes in the parts

- Rookie wheels come down to 36–40 g and pro wheels sit at 42–46 g (most are 42–46 today).
- The eleven 4D wheels are redrawn bulkier: a thicker metal frame carried out to the rim, 58–64 g in all,
  `rEff` up so the inertia rises about 45%. Today they weigh 42–47 g, the same as single wheels.
- Wheels are drawn in the construction of the owner's references (the Thermal photos and the fusion-wheel
  CAD renders): a flat deck with a keyed hub and cut-outs, a cup wall the ring nests in, and chunky
  chamfered blocks. The shapes stay the game's own.
- Every part gets a `tier` field in `src/content/`; the garage shows a locked part greyed out with the
  tier that unlocks it.
