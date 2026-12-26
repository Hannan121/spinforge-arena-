# 04. Parts and stadiums: what each field does physically

This file is for anyone designing parts (the better_asthetics branch does that) or stadiums. Under pure-physics collisions, a part fights the way its shape, weight and height say, not the way its ratings say.

## Wheels (`src/content/wheels.js`)

| Field | Physical effect |
| --- | --- |
| outline: `shape` + `contacts`, or a 4D `core`/`frame` with `modes` | **Everything about a hit.** The outline (`rimR`) turns with the top. Where it meets the other top, the slope of the faces touching tilts the push: a sheer leading face turns the rims' speed into a hard shove (smash); a ramp or round rim lets the other top glance off (deflect); many small faces give many small touches (barrage) |
| `weight` | Mass: knockback received, how much spin a touch costs, and floor friction (spin time alone) |
| `radius` | Reach, and the lever arm of everything at the rim |
| `rEff` | How far out the weight sits: spin inertia (flywheel), and so stamina and how little spin each hit takes. Workshop limit: weight × rEff² ≤ 50 |
| `air` | Air drag (a torque, so less effect on heavy, rim-weighted tops) |
| `steal` | Rubber on the rim: more rim friction and less bounce; against an opposite spinner each touch evens out the rims' speeds (`RUBBER_EVEN`, lesson 86), so a weak launch catches up and then the two run even |
| `upper` (0–1, optional, per mode too) | How far the striking faces ramp upward. Lifts a taller top this wheel gets under |
| `lip` (optional, default 1) | How much of an underside the wheel gives an upper attack to catch (a catch lip, low heads): it scales the lift this wheel takes when a lower wheel's ramp gets under it, up to `LIP_MAX`. Above 1: caught more (Rampart, Bastion 1.4, Granite 1.3, Pyre 1.2, Orbit 1.15). Below 1: a smooth sloping underside the ramp slides off |
| `def` | With the ring's, track's and tip's: the floor grip that takes up part of a shove (`RIM_HOLD`) |
| `atk`, `sta` | **No effect on fights** under the default model. Garage labels only (the stat model still reads them) |
| `pop` | Frame pieces that spring out at a gauge reading, changing the outline and reach |

**Outline convention.** θ runs the way the rim moves. A face where the radius **drops** as θ grows is a **leading** face: it meets the other top first. The pure-physics model reads the outline at the contact with `θ = spin × (worldAngle − rimPhase)` and takes the face slope from its derivative there, over ±0.03 rad. Main's `profile()` mirrors outlines as it reads them (`shape(1 − u)`). After any change to that, check that a smash wheel leading with its sheer faces hits harder than with its ramps.

**Designing for a type:**

- **Smash attacker:** a few deep protrusions with sheer or steeply climbing leading faces and open gaps in front of them, so the other rim meets a head, not a slope. Keep the weight up; light attackers recoil.
- **Upper attacker:** wings whose striking faces curve **up** (`upper` 0.5–0.7), on a low track (85–105). It only works from below: the lift is full at 4 mm lower and zero beyond about 9 mm, where the wheel passes under. Covered smash points (wings curving into their gaps) trade smash for safety.
- **Defense:** near-round, shallow bumps, small gaps (high coverage, low depth): blows glance off with little recoil. Heavy, with `rEff` about 1. High `def` across the parts, and a gripping tip.
- **Give attackers something to catch** (Series 3.1). A perfectly round defense or stamina rim leaves an attacker nothing to bite, and nothing gets rung out. Most should carry small catch points, as the real Earth, Flame and Thermal wheels do: a few low heads (1–3.5 mm proud) each with one sheer face, and a catch lip (`lip` above 1). Keep a few unique wheels smooth (Gyrodisc, Cyclone 4D). Weight is the other lever: 44 g rather than 47 lets a clean hit move a defender.
- **Ring-outs depend on height first** (lesson 36): a defender on a track no taller than the attacker's gets little lift and meets it rim to rim at its centre of mass, so it is hard to ring out whatever its outline. Tall defenders (125–145) can be rung out.
- **A ring-out attacker needs the scoop and the height together** (lesson 46): `upper` 0.8–0.9 on T70, 3 mm or more under the defender's track. Either alone does little. Updraft T70 is the reference.
- **Stamina:** round, weight at the rim (high `rEff`), low `air`. A tip that is wide and pointed, so it has something to lean on late in the battle.
- **Barrage:** many small protrusions.

**Guide values for `upper`:**

| `upper` | Faces |
| --- | --- |
| 0 | standing square |
| 0.2–0.35 | a slight upward sweep |
| 0.5–0.7 | clearly curling up (an upper-attack wheel) |
| above 0.7 | only for a part built for nothing else |

Measured (`scripts/physics/upper.mjs`): a low Talon W105 RF against a tall Rampart H145 WD won 0 of 16 at `upper` 0 and 7 of 16 at 0.6, mostly by knock-out. The defender spent 62% of its spin off the floor, against 38%.

## Tips (`src/content/tips.js`, field `contact`)

| Field | Physical effect |
| --- | --- |
| `kind` | `'flat'` (a face that rides its edge) or `'ball'` (a round end; points are small balls) |
| `r` | Flat: face radius, which sets how far off the axis the edge touches, and so rolling speed. Ball: ball radius, the offset on a slope or lean, and so how hard it rolls round the bowl |
| `a` | The contact patch radius sitting flat: Contensou softening and scrub |
| `edge` (flat) | The patch while riding the edge |
| `th` (flat) | The lean relative to the floor at which it's fully on its edge |
| `rise` | How hard friction stands it back up (1 if left out). **Low for points (0.09–0.15)** so the lean lasts and turns into loops. Balls 0.35. Flats about 0.05–0.08 |
| `skate` (round tips) | The share of sliding friction left against sliding sideways (0.3 for points: they skate). Spin still scrubs at full friction |
| `free` (round tips) | The point spins in its own casing: no rolling from the spin (Free Ball). It also drops the patch glide that keeps a round tip standing, so a fine free point falls over at mid spin: Free Sharp is not `free` and carries its casing in a tiny `spinDrag` instead (lesson 82) |
| `slide` | The sliding friction, if not 0.15 + 0.8·`mu` |
| `spinDrag` | The spin lost per unit of normal force (plus patch scrub) |
| `couple` | How much of the contact's friction torque reaches the spin |
| `drive` (flat) | How hard the edge, rolling like a wheel, drives the top (always on, as far as grip allows) |
| `driveTo` (flat) | Read by `beta_overhaul`'s drive (a tip's own top speed) and the old drive; the current drive caps speed with `FLAT_TOP` |
| `skirt`, `skirtH`, `skirtMu`, `skirtCouple`, `skirtDrag`, `skirtDrive`, `skirtRise`, `skirtLow` | A wide saucer above the point (Wide Defense): props the top up when leaning, bites and dashes when knocked, lets it spin on at low spin A saucer gripping at least `TYRE_MU` (1) is a tyre: the more of the top's weight comes down on it, the harder it bites and the straighter and longer the dash, at any spin (lesson 83); a taller track's higher centre of mass leans harder onto it. A free saucer (EWD, `skirtMu` 0.4) slips instead |
| `mu`, `kb`, `def`, `stab` | `mu` sets the sliding friction (via `muC`) and traction. `kb` and `def` set floor grip in hits. `stab` scales rising (cubed) |

**Behaviour by tip (v1.2.1):**
- **Flats** roll round the bowl and ride the outer wall in walled stadiums. Rubber flats (high `mu`) have the most traction.
- **Balls and points** were calibrated to loop like V1 at the half-speed time scale. At today's real time scale they settle in the centre again (see 06).
- **Free Sharp** parks in the centre and outlasts the others, as the real part does.
- **Custom workshop tips** (`src/workshop.js`, `tipSpec`) follow the same model: points get rise × 0.15, `skate` 0.3, and spin drag × 1.5 (fine) to × 1.1 (stout); balls get spin drag × 0.75.

## Tracks, rings and bolts

- **Track `height`** (tenths of a millimetre) sets:
  - the centre of mass height: `l`, and so gyroscopic stability; tall tops topple sooner
  - where wheels meet:
    - within 9 mm, the wheels overlap, and a lower one with `upper` lifts
    - beyond 9 mm, the lower wheel meets the taller top's track: a small radius near its axis, so the taller top barely feels it and the lower one is struck at its rim (WBO's 85 against 230)
- **Track `extras`** count for spin inertia at their own radius (wings 0.22, disc r/√2, boost disc 0.8r, claws 0.25). In a pass-under contact they're what gets hit (disc and boost disc r, claws 0.3, wings 0.32). Wings do nothing to the air.
- **R145's band and ED145's free disc** (Series 3.2, Mk II) reach out under the wheel's rim. An upper attack from below lands on them: the taller top keeps `BAND_LIFT` (0.5) or `FREE_DISC_LIFT` (0.65) of the lift. They are the counter to upper attack.
- **Skid ring or disc** (`{ kind: 'skid', r, at, free }`, Series 3.2): a ring or disc `at` (0..1) up the track, `r` out. Leaning far enough, its edge touches the floor before the wheel's rim (a contact like a tip's skirt, `S.skid` in `physics.js`). A fixed disc (DS85) scrapes spin (`SKID_DRAG`) and its spinning edge lurches the top along (`SKID_DRIVE`); a free ring (FR100) turns with the floor, costs almost nothing, and the top keeps turning on it at low spin (`SKID_FREE_LOW`, `SKID_FREE_OUT`). It touches at a lean of atan((tip height + at × track height) / r): DS85 about 23°, FR100 about 32°, a 50 mm wheel's rim 37°.
- **Armour** (`{ kind: 'armor', r, n, at }`, Series 3.3, AR145): `n` plates round a skirt `at` up the track, reaching `r`, sloping down and out. A low attacker that reaches under the wheel meets the plates: it lifts the top only `ARMOR_LIFT` (0.35) as much and bounces off (`ARMOR_E`). Its weight counts at 0.6 r, so heavy armour also adds a little stamina: keep it on a tall track and below 3.5 g, or defense starts beating stamina.
- **Track settings** (`settings`, Series 3.3, VH): a track you set to one of several heights, each with its own name, height and stats. The track's height is everything about it the physics feels (centre of mass, which wheels pass under, the lean its rim touches at), so VH180 plays as a 180 track and VH100 as a 100 track.
- **Tip weight** (`weight`, Series 3.3): metal tips weigh more (Metal Ball 3.2 g, Metal Sharp 2.8 g, Metal Flat 2.6 g against 1.5 g). It adds to the top's weight and pulls its centre of mass down, a little steadier; the long spin comes from the steel's low friction (`mu`, `spinDrag`), not the weight.
- **Energy ring:** weight at radius 0.3 (inertia), plus rating bonuses (only `def` matters in fights).
- **Face bolt:** weight at radius 0.1: mass with almost no inertia.

## Stadiums (`src/content/stadiums.js`)

| Field | Effect |
| --- | --- |
| `R` | Radius (6 for all; a top is about 1.2 across, as in a real stadium) |
| `h(r)` | Floor height. Its slope pulls tops in (the centripetal force); its shape sets how orbits behave |
| `wallH` | Wall height (drawing) |
| `hop` | Outward speed at the wall that throws a top over it. At real speed, walled stadiums use 7–9 (Gravity Well `Infinity`) |
| `pockets` | Gaps in the wall (`a` angle, `w` width). A top must head out faster than `POCKET_V` (3) to leave through one |
| `grip` | Floor friction for every tip, a multiple of the usual (default 1): gritty floors above 1, glass below |
| `wallBounce` | How hard the wall throws a top back (default `WALL_BOUNCE` 1.45, restitution 0.45): a springy wall above that |
| `gearRail` | A toothed rail at the foot of the wall: a tip with `gear` (Gear Flat) meshes and is driven round `GEAR_RAIL` times harder |
| `open` | No wall at all: past `R` is out (Open Mesa) |
| `rails` | Glowing rings drawn at ridge radii |

### The geometry of orbits (designing `h(r)`)

- **Free circular orbit** at radius r on slope h'(r): `v² = G × h'(r) × r`, and the lap time on screen is `2π / (TIME_SCALE × √(G × h'(r) / r))`. Print it for a profile with:

  ```
  node -e "import('./src/stadiums.js').then(({STADIUMS})=>{for(const st of STADIUMS){const row=[];for(const r of [1.5,3,4.5,5.4]){const e=1e-3,s=(st.h(r+e)-st.h(r-e))/(2*e);row.push('r'+r+' '+(Math.atan(s)*57.3).toFixed(0)+'deg lap '+(2*Math.PI/(4*Math.sqrt(Math.max(1e-6,18*s/r)))).toFixed(2)+'s')}console.log(st.id,row.join('  '))}})"
  ```
- **A parabola** (`h = k r²`) has the same lap time at every radius (`2π / (TIME_SCALE × √(2kG))`), and its orbits are ellipses **centred** on the middle. That differs from a planet's, which has the centre at a focus. A frictionless top retraces the same ellipse forever; only tip drive and friction make petals or spirals.
- **A floor that steepens faster than a parabola** (`h ∝ rⁿ`, n > 2) makes inner loops slow and outer laps fast. It also turns an orbit a little each lap: the angle between nearest and farthest points of a nearly circular orbit is `π/√(n + 2)`. That's 90° for a parabola, less for steeper floors, so the stadium itself traces petals, as real ones do.
- **Real-stadium timing** (V1, V2): a free loop near the centre takes about 4 s, which needs a nearly flat centre (slope of only a few degrees). A lap near the rim takes 0.6–1.0 s, which needs about 30–35° there.
- **Rim clearance.** A top's wheel rim touches the floor once the top leans about 39° relative to the floor under it. A gyroscope stays upright, so a floor steeper than about 35° makes a racing top's uphill rim scrape, and its spin collapses. Every walled stadium's outer curve therefore **levels off at about 33°** (`WALL`: a slope of `WALL_S` (0.55) easing in around `WALL_AT` (4.3)), and tops faster than that slope can hold ride the wall instead.
- **A ridge that holds tops in** must have a lip: the slope has to dip just past it (Pro Stadium's ridge at 4.8 does). A ridge on a steep slope that never dips is only a kink.
- **The rolling push ratio.** In a parabolic bowl, a round tip's rolling push is a fixed share of the circle speed at every radius. Keep that share below 1 (`TIP_SURF`) or tops spiral outward.
- **`WALL`** is shared by every walled stadium. Open Mesa uses 0.4 × `WALL` as a soft lip.

**Current profiles (v1.2.1):**

| Stadium | `h(r)` | Character |
| --- | --- | --- |
| Classic Bowl | 0.012r² + WALL | smooth bowl, three pockets |
| Cyclone Ridge | 0.012r² + WALL + rail 0.3 at 4.2 | rail slings gripping tips |
| Gravity Well | 0.02r² + WALL, hop ∞ | no exits |
| Open Mesa | 0.01r² + 0.4 WALL, open | one good hit and you're gone |
| Twin Crater | 0.01r² + WALL − trough 0.22 at 2.6 | tops settle into the trough and keep meeting |
| Regulation Dish | 0.006r² + WALL + ridge 0.16 at 4.7 | tournament layout |
| Pro Stadium | 0.004r² + WALL + ridge 0.25 at 4.8 (with a lip) | real proportions and timing |

## What makes each type win, under pure physics

- **Attack** wins by knock-out: outline (sheer faces, open gaps), speed, a low track, `upper`, enough weight not to recoil out itself, and a flat tip racing round to strike repeatedly. Every hit costs it spin, so it must win early.
- **Defense** wins by surviving: near-round outline, weight, floor grip (`def`, `kb`, gripping tips), and staying grounded. An upper attack takes the grip away.
- **Stamina** wins by outspinning: weight at the rim, low air drag, a tip that wastes little and has something to lean on late, and avoiding hits. Opposite spins trade spin until they're even, so the one that keeps precessing at very low spin wins.
- **Height** matters across all three. Low against tall gets under (lift) or passes under (meets the track); tall tops topple sooner.
