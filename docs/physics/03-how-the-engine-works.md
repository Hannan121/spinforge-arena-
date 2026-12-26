# 03. How the engine works

This file walks through `src/physics.js` in the order a physics step runs, then the parts maths in `src/parts.js` that feeds it. Every constant is listed with its value and why it's there. All of them now live in `src/tuning.js` (imported by `physics.js`); [07](07-tuning.md) is the full reference for tuning them. Line references are to version 1.2.1 and have moved.

## 1. Clocks, steps and units

- `step(world, dt)` takes a frame of **clock time** `dt` and runs it as `n` substeps of about 1/480 s of **physics time**, where physics time runs `TIME_SCALE` = 4 times faster than the clock.
- Each substep calls `moveTop` for each top (or `flyOut` for one leaving the stadium), then one collision check.
- **Why `TIME_SCALE` exists:** the stadium is drawn about 9–10 tops across, like a real one. To match real gravity in screen time at that scale, the physics has to run faster than the clock.
  - At 4, a free orbit of a bowl takes about as long as in a real stadium, and a rubber flat can lap the rim in under a second.
  - At the old value of 2, everything moved in half-speed slow motion.
- Per-second spin losses are multiplied by `SPIN_LOSS = 1/TIME_SCALE`, so a round lasts the same clock time whatever the scale.
- `G` = 18 (units/s² in physics time). `W0` = 60 rad/s is a full-power rip, and spin `s` is a share of it.

## 2. The top as a rigid body

Built by `createTop(build)` from `resolveBuild(build)` in `parts.js`:

| Quantity | How it's made |
| --- | --- |
| `m` | weight / 42 (weight is the parts' sum in the game's grams) |
| `I3` (spin inertia) | the parts' `spinI` (each part's mass × its radius of gyration², see §11) × a scale fixed so the default top (Talon, Gale, Comet, T85, RF) keeps its historical value |
| `I1` (tilt inertia) | 0.5·I3 + 0.012·m (a flat disc-like body) |
| `l` (tip to centre of mass) | `TIP_H` (0.12) + track height (tenths of mm) × 0.0028 + 0.04 |
| `sCrit` | 2√(I1·m·G·l) / (I3·W0): the "fast top" limit. Below it the top can't hold itself up |
| `muC` | the tip's sliding friction: `contact.slide` if given, else 0.15 + 0.8·`tip.mu` |
| `inertia` | I3 / REF_I3 × 0.94: how hard its spin is to change, for the old collision model |

- **State:** position and velocity, a unit axis `(ax, ay, az)` pointing up out of the face bolt, and angular momentum `L`. Spin rate is `ω = −spin·(L·axis)/I3`, positive in the top's own direction (`spin` is +1 for right, −1 for left).
- **Integration** (end of `moveTop`): position moves with velocity. The axis turns about `L` at the rate |L|/I1. That's exact for a free symmetric body, so precession and nutation are right and stay stable however fast the top wobbles.
- **Nutation damping (flats only, `NUT_DAMP` 20 per physics second):** a real top's nutation is tiny and its tip's friction kills it at once. Here it sat at 13–17° for flats and never died, which swung the flat edge's drive round many times a second. So while a flat stands on its tip, its axis is drawn toward `L` at this rate (scaled by s/0.35 below that spin), and `L` shrinks so the spin about the axis stays as it was. A first version kept `|L|` and moved the axis, which pumped the wobble's angular momentum into spin: tops lived 90 s.
- Two angles are kept:
  - `spinAngle`: the drawn rotation, clamped to 32 rad/s so the blur reads.
  - `rimPhase`: the true rotation, used to find which part of the outline touches in a collision.
- **The spin gauge** the player sees: `(s − sCrit)/(1.05 − sCrit)`, clamped 0–1. 4D tips shift and spring-out pieces pop at a reading of it.

## 3. Launch

`launch(top, {x, z, aim, bank, power, perfect, axis})`:

- **`aim`** is the way the launcher moves (the ripcord goes the other way): the direction of the throw.
- **`bank`** (−1 to 1) leans the axis by `bank × MAX_BANK` (0.45 rad, about 26°) toward `leanDir`:
  - `axis: 'side'`, positive: to the right of the aim for a right-spinner (left for a left-spinner). The spinning edge then drives the top on along the aim. Negative leans the other way: the edge drives against the throw, and the top checks and curls back.
  - `axis: 'pitch'`: forward along the aim (positive) or back. The edge then drives the top across its throw, so it curves to one side.
- **Launch push:** the launcher carries the top 7 cm (no power) to 15 cm (full power) along `aim` over 0.4 s (`PUSH_*` in 07), and the top leaves at that speed (0.375 m/s at full power), × 1.06 for a perfect rip. It lands on the chosen spot.
- **Launcher memory** (flat and ball tips): the launch also records how directly the throw points at the centre and how hard it is banked; for a while the drive keeps a flower whose petals sweep round the bowl (banked at the centre) or a circle (banked along the bowl). A leaning ball touches off its axis and rolls like a gentle flat edge (`BALL_DRIVE`), so balls run the same patterns, slower; upright, a flat orbits and a ball settles in the middle. See [07](07-tuning.md), "Launcher memory".
- **Spin:** `s = (0.62 + 0.38·power) × (1 − 0.1|bank|)`, × 1.08 for perfect, with L along the axis. Every top gets the same spin rate whatever its inertia. A real launcher gives a fixed energy, so heavy tops really spin slower; that's not modelled yet (see 06).

## 4. The tip on the floor

Each substep, `moveTop` finds where the tip touches:

- **Ball (round tips and points, `kind: 'ball'`):** the ball's centre sits `r` up the axis from the axis base. It touches straight down the floor's normal under it, so on a slope or with a lean the contact sits off the axis.
- **Flat face (`kind: 'flat'`):** the face's rim is rounded, so the contact rolls out from the centre to the edge as the top leans relative to the floor. It's fully on the edge at a lean of `th`. The contact patch radius goes from `a` (sitting flat) to `edge` (on its edge). `edgeQ` (0–1) records how far onto the edge it rides.

`contact(...)` then resolves that point:

1. **Normal impulse:** pushes out of the floor, with a soft velocity bias for penetration (no bounce).
2. **Friction:** stops the contact point sliding, as far as `μ × normal impulse` allows, with two refinements:
   - **Contensou:** the patch's own spinning speed `u = ω_normal × patch × patchSurf` means only `v/√(v² + u²)` of the full Coulomb force opposes sliding at speed `v`. A wide, fast-spinning patch glides; a fine point grips.
   - **Real surface speed:** the contact's velocity includes the tip's surface moving at `surf` times the game's spin. For round tips and flats, `surf = TIP_SURF` (3.5); for a free-spinning tip (`free: true`) it's 1, because its point turns in its casing. So a rolling tip's contact barely slides, and friction rolls the top along instead of braking it.
   - Of the friction torque along the spin axis, only `couple` of it reaches the spin; the rest is the floor's give. For a flat it's also divided by `TIP_SURF` (`spinSurf`), as the drive's cost is: the edge slips at a real top's surface speed, so what it takes is a share of a real top's spin.
   - **Tipping (flats, `gyro`):** the friction torque's part across the axis is divided by `1 + (TIP_GYRO − 1) × min(1, (r / 0.07)²) × (μC / 0.646)^TIP_GYRO_MU`, with `TIP_GYRO` 3.5 and `TIP_GYRO_MU` 2. The edge's friction leans a real top over against several times this one's angular momentum. A face as wide as a Flat's gets 3.5; Semi-Flat (r 0.045) about 2; Rubber Flat, whose grippier edge tips it harder, about 6.
   - (`TIP_GYRO_N`, 1: the same division for the floor's push, which precesses the lean. Left at 1; see 07.)
   - **Flat face patch:** `patchSurf = TIP_SURF` for flats too, so a calm flat glides round the bowl instead of grinding into the centre. Their scrub (step 4) still uses the game's own patch speed, as their stamina was tuned.
3. **Rising:** `rise()` turns the angular momentum toward plumb (balls, and flat faces: `FLAT_RISE_PLUMB` 1) or toward the floor's normal (other contacts). Its strength is `0.13 × stab³ × rise × normal impulse × l`, fading below s = 0.35, and `FLAT_RISE` (8) times that for flat faces. This is what stands tops back up after a knock, and what keeps an upright flat's orbit going for its whole life (see below).
4. **Scrub:** the spinning patch rubs the floor. The spin loses `normal impulse × (spinDrag + μ × (2/3) × patch × PATCH_SCRUB × u/√(u² + slip²)) × SPIN_LOSS × (1 + 2·tilt)`, times `FLAT_SCRUB` (2) for flat faces (their stamina dial). A wide rubber face burns spin, a fine point barely any, and a patch also sliding across the floor scrubs less (the other half of the Contensou effect).
5. **Flat edge drive** (flats with `drive`): the edge is a wheel on the floor.
   - It touches off the axis at offset `o` (to the side the top leans, or uphill on a slope) and rolls the top square to `o`, in the spin's sense.
   - It aims for the edge's rolling speed: `vRoll = min(top, |ω| × |o| × TIP_SURF)`, where `top = FLAT_TOP × driveTo/0.7 × √(r/0.07) × (0.8 + 0.25 μ) × min(1, s / FLAT_TOP_S)` (v1.3: wider, grippier faces roll faster; `FLAT_TOP_S` 0.9: below 90% spin the cap falls with the spin, so a flat slows down as it runs down).
   - It pushes or holds back by `traction = drive × FLAT_GRIP × μ × grip × normal impulse / m × onEdge`, scaled by how far short or over it is. `onEdge = min(1, edgeQ / FLAT_EDGE_IN)²`: barely on its edge, the edge's direction is all but undefined, so it drives in gently.
   - The push is paid for in spin: `dv × m × |o| × couple × SPIN_LOSS / (I3·W0·TIP_SURF)`, measured against a real top's spin.
   - Like a tyre it also grips sideways (`FLAT_SIDE`): sliding across its rolling line is held back, so it carves round as the slope turns that line.
6. **Stagger:** after a big knock the tip keeps `STAGGER_GRIP` (0.75) of its grip and `STAGGER_RISE` (0.1) of its rising.

| Constant | Value | Meaning |
| --- | --- | --- |
| `TIP_SURF` | 3.5 | real-to-game surface speed at the tip (rolling, drive) |
| `TIP_PATCH_SURF` | 8 | the same for the patch's Contensou softening, set on its own because patch sizes are rough |
| `PATCH_SCRUB` | 0.1 | share of patch scrub reaching the spin |
| `FLAT_GRIP` | 2.5 | flat edge traction multiplier |
| `FLAT_TOP` | 4.6 | flat rolling speed cap for a Flat (units/s, physics time), scaled per tip as above |
| `FLAT_EDGE_IN` | 0.35 | how far onto its edge a flat must ride before it drives in full |
| `FLAT_SIDE` | 0.15 | flat sideways grip, as a share of traction |
| `FLAT_TOP_S` | 0.9 | below this spin a flat's rolling cap falls with the spin |
| `FLAT_RISE`, `FLAT_RISE_PLUMB` | 8, 1 | flat faces' righting strength, and toward plumb |
| `FLAT_SCRUB` | 2 | flat faces' scrub and spin drag multiplier |
| `TIP_GYRO`, `TIP_GYRO_MU` | 3.5, 2 | real-to-game angular momentum against a flat edge's tipping friction (less for a narrow face, more for a grippy one) |
| `NUT_DAMP` | 20 | flats' nutation damping rate (per physics second) |

**How the launch decides a flat's pattern, and why it slows down.** The edge drives the top square to the offset of its contact, which is the lean relative to the floor.
- **Upright launch:** the righting (toward plumb) holds the top upright, so on the slope it leans against the floor (outward) and the edge drives it round the bowl. As its spin goes, its rolling cap falls (`FLAT_TOP_S`), so it slows, its orbit shrinks inward, and late in its spin it circles slowly near the centre and stops there. Rubber Flat rides the wall first, as in video 2.
- **Banked launch:** it keeps its lean (stiff gyroscope, no nutation), so the edge drives it across the centre; climbing the far slope turns the relative lean and brings it back: petals, turned a little each time by precession. The righting takes the lean away over about 12 s (Flat) or 4–8 s (Rubber Flat), and it then runs the same shrinking ellipses.
- **History:** in v1.3 every launch ran the same flower to the end (the tip's friction squared the top up to the floor within a second, and nutation never died). With `TIP_GYRO` and `NUT_DAMP` alone, the launch decided for the first 6–9 s, then upright orbits broke into petals: righting toward the floor's normal left an orbiting flat leaning into the bowl, and once it slowed and drifted into the flat middle that lean reversed its drive (06, lesson 25).

**Why `TIP_SURF` is 3.5.** In a parabolic bowl, a round tip's rolling push is a fixed share of the speed a circle needs, the same at every radius (the push from the slope offset and the circle speed both grow in proportion to r). Above 1 a top climbs outward forever; below it the top spirals in. At 6, Wide Ball (the biggest ball, r = 0.13) climbed. 3.5 keeps even Wide Ball just under 1.

## 5. Other contacts with the floor

- **Skirt** (Wide Defense, `skirt`, `skirtH`, ...): once the top leans far enough, the saucer's low edge touches down and props it up (`skirtRise`).
  - After a knock that staggers it, or within `SKIRT_BITE_T` (0.35 s) of a touch from the other top, the skirt bites (`skirtMu`) and its spinning edge throws the top off sideways (`skirtDrive`): a dash lasting up to `DASH_T` (3 physics seconds).
  - It keeps spinning on the skirt down to `skirtLow`.
- **Wheel rim:** when the top leans far enough, the rim on the low side touches the floor. It's resolved as a contact with `RIM_MU` (0.32) and `couple` 0.5, and it scrapes spin at `j × 0.03 × SPIN_LOSS`. Scraping metal eats spin fast.
- **Face bolt:** touches only if the top is lying right over.

## 6. Air drag

Air drag is a torque, so it slows each top by torque/I3: `dω = (air × 4 × ω + 0.012) × dt × SPIN_LOSS × (AIR_I3 / I3)`. `AIR_I3` (0.21) is a typical 50 g top, which loses what every top lost before this change. Lighter or inward-weighted tops lose more; heavy, rim-weighted ones less. Track wings add weight out from the shaft (inertia) and nothing to the air.

## 7. Walls, pockets and the outer track

When a top's wheel reaches the wall (`r + radius > R`):

- **Pocket:** if it's heading out faster than `POCKET_V` (3), it leaves through the pocket. A pocket's floor ramps up and out, so a top riding round the wall past it is held in like the wall.
- **Over the wall:** heading out faster than the stadium's `hop` sends it over. Values are scaled to real speeds: 7–9 for walled stadiums, `Infinity` for Gravity Well.
- **Otherwise the wall holds it.** Heading out slower than `WALL_RIDE` (3), it's held there without bouncing, which is how a fast top rides round the wall pressed against it. Faster, it bounces with restitution 0.45 and loses `0.004 × vr / RIM_SURF` of spin.
- **The rim grinds along the wall** like a gear on a rack, with friction `WALL_FRICTION` (0.02), at a real rim surface speed. It drives the top round the wall at a spin cost measured against real spin. It's kept small because it mostly drains spin once the tip does the rolling.
- **Open stadiums** (Open Mesa) have no wall: past `R` is out.

## 8. The end of a spin

A spinning top goes to sleep, a 1-point outspin, when any of these happens:
- its spin is below `skirtLow`, or below 0.035 for tips without a skirt
- it has lain on its rim over 1.6 s below `RIM_OUT_S` (0.3)
- while staggered, it has been on its rim over `RIM_T_STG` (0.8 s) below `RIM_S_STG` (0.45)
- it leans over 1.3 rad (about 75°)

Lying on a skirt counts at half rate, unless the skirt is one it can rest on (`skirtLow`). A top that leaves the stadium is out, a 2-point ring-out, and tumbles away in `flyOut`. `judge()` decides the round. There is no time limit (owner, 26 Dec; `MATCH_LIMIT` 0): a round runs until one top stops or leaves, with a hidden 900 s backstop (`MATCH_BACKSTOP`) far past any top's spin. A `MATCH_LIMIT` above 0 brings back a time limit decided on remaining spin: by the spin each top has stored (rate × spin inertia, `JUDGE_L`), a draw only within 2%.

## 9. Collisions: the impulse model (`collideImpulse`, the default)

1. **Broad phase:** the centres are closer than the two wheel radii added together.
2. **Where each top is met.** Along the line between the centres, at world angle α, each top's edge is its real outline, turned to where its spin has taken it: `θ = spin × (α − rimPhase)`, radius `R = wheelRadius × rimR(rim, θ)`.
   - **Effective height gap:** track heights, plus each rim's height at the side facing the other as its top leans (`−R × (horizontal axis · direction to the other) × MM_PER_UNIT`: a top leaning away from the other lifts its near rim; leaning toward it lowers it; 10° lifts a wheel's rim about 3 mm), plus a rim wobble drawn once per touch (±`RIM_WOBBLE`, 1 mm).
   - If that gap is more than `UNDER` (90, 9 mm), the lower wheel passes under and meets the taller top's track instead: radius 0.17, or a disc, boost disc, claws (0.3) or wings (0.32) at their own radius. A T85 wheel reaches an upright H145 top's track rarely; one leaning 16° away, about 60% of the time (`recoil.mjs`).
3. **Overlap:** they touch if R_a + R_b exceeds the distance between them. They're pushed apart, by mass share.
4. **Face angle.** Each surface's normal turns from straight out by `ψ = atan2(−dR/dα, R)`, read over `FACE_SPAN` (0.03 rad) and capped at `FACE_MAX` (1.1 rad). The contact normal is α + (ψa + ψb)/2.
   - A sheer leading face tilts it a lot; a round rim not at all.
   - Convention (`shapes.js`): θ runs the way the rim moves, so a face where the radius drops as θ grows is a leading face.
5. **Contact point** on the line between them, at the lower wheel's height if one passes under, else halfway between the two heights.
6. **Velocities at the contact,** split in two: the bodies' motion and wobble, and the rims' surfaces spinning past.
   - Closing speed `vn` = body part along the normal + `RIM_STRIKE` (0.03) × `RIM_SURF` (6) × surface part along the normal.
   - That strike share grows with a bite (`HOOK_BITE`, two sheer faces locking) and with recoil: `1 + STRIKE_FACE × face`, the sheerest face at the contact (`(psi / FACE_MAX) ^ STRIKE_FACE_POW`) weighted by its wheel's attack rating, so a fast attacker's sheer blade smashes even on a slow touch (lesson 76).
   - So a leading face sweeping into the other rim strikes, but only a small share of the huge real rim speed becomes a shove: rims flex, and faces only clip.
   - If they're not closing, nothing happens.
7. **Normal impulse:** `jn = −(1 + e) × vn / (k_a + k_b)`, where `k` is each top's inverse effective mass along the normal at its contact, including rotation.
   - `e = RIM_E (0.35) × (1 − 0.7 × rubber)`, where rubber is the larger `steal`.
   - A defender's grip on the floor scales its linear share by `hold = max(0.3, (1 − def × RIM_HOLD) × (1 − kb) × grip)`, with `RIM_HOLD` 0.45. A top off the floor has hold 1.
   - `grip = 1 − RIM_GRIP (0.35) × clamp((μ − 0.5) / 0.5)`: a grippy tip holds the floor through the touch. Rubber Flat (μ 0.95) is thrown about a fifth less than Flat; balls and points not at all less.
   - **On the plastic track** (one wheel passed under, step 2): no strike term in `vn` (the track has no blade), `e = TRACK_E` (0.1), `μ = TRACK_MU` (0.12), and it is never labelled a smash. Neither top is thrown far.
   - `jn` is capped so no top gains more than `HIT_CAP` (8.5) of speed from one touch.
8. **Friction** between the rims sliding past each other at full real speed (`RIM_SURF` × surface part), with `μ = RIM_FRICTION (0.25) + 0.6 × rubber`, capped at μ·jn.
   - **Same spin:** the rims race past each other (about 2ωR), so friction saturates and both lose spin.
   - **Opposite spin:** the rims run the same way, so the slip is only their difference. Friction drags the slower one along and holds the faster back: spin flows across (absorption, or "steal"). Bare metal passes only `OPP_RIM_MU` (0.5) of `RIM_FRICTION` here; rubber (`steal`) grips in full.
9. **Upper attack.** If a top's wheel is lower than the other's (by the effective gap above, so a ramp sometimes catches a top it isn't quite low enough for), by up to `UNDER`, with full effect from `LIFT_SPAN` (40, 4 mm) lower, `upper × jn` of vertical impulse lifts the other top (the striker presses down). The lifted top loses that share × `LIFT_UNWEIGHT` (1.5) of its grip for the touch, so the same blow pushes it further sideways (W105 Zephyr at H145: 2.0 against about 1.6).
10. **Applying it** (`shove`): b gets +J at its contact, a gets −J.
    - Linear: J × hold / m.
    - Angular: r × J. Its part along the spin axis changes spin **divided by `RIM_SURF`**, because a real top's spin is that much bigger, so one hit costs a few percent, not half. Its part across the axis tips the top through `knock()`.
    - **The floor's hold** is a force −(1 − hold) J at the tip, `l` below the centre of mass: it adds `l × (1 − hold) × (axis × J) × FLOOR_LEVER` to the tipping. So a tall top goes over further than a short one in the same hit. `FLOOR_LEVER` (0.15) is the share a real top's bigger angular momentum would feel (at 1 every plain hit tipped tops 13–18°). The hold here leaves out the rubber grip: soft rubber gives rather than levering the top over.
    - So the striker pays spin for its hits, and a hit above or below a centre of mass tips that top.
11. **`knock()`:** a ball tip feels `BALL_STEADY` (0.5) of it (it rolls with the knock and stands back up). The tipping kick is capped at `KICK_MAX` (0.12 rad) at full spin, plus `KICK_LOW` (0.25) more as the gauge empties. A kick over `STAGGER_MIN` (0.05) staggers the top for (kick − 0.05) × 8 physics seconds, at most 2.4, and a skirt then dashes.

**Calibration of `RIM_STRIKE`:**

| `RIM_STRIKE` | Kestrel against Monolith |
| --- | --- |
| 0.15 | Speed changes of 9–17: the attacker flew out on its first touch |
| 0.03 | 36 hard hits (speed change over 1.5) per 6 rounds at 1.6–4.7, matching the old model's 38 at 1.6–4.8 |

## 10. The stat model (`collide`, `COLLIDE='stat'`)

This is the older hit model, kept for comparison. It isn't physically consistent; the impulse model replaced it.

- **Hit power** comes from the striker's stats: attack rating, mass, smash (a random "catch" chance from smash against the other's smoothness), barrage and spin (`strike()`). The two tops' changes in velocity are built separately.
- **It adds:**
  - a rebound for gently touching spinning rims (`REBOUND`)
  - spin drain from `atk`, eased by `sta` and `def`
  - opposite-spin absorption, gear-like, with round rims and rubber gripping (`ABSORB`, `ABSORB_ROUND`, `MESH_SAVE`)
  - rim damping for rubber or plastic (`RIM_DAMP`)
  - a random "wrench" knock
  - its own upper-attack lift (`LIFT_K`, `LIFT_TIP`), using the same `UNDER`/`LIFT_SPAN` rule

## 11. From parts to numbers (`src/parts.js`)

- **Weight:** bolt + ring + wheel + track + 1.5 (tip and core). `mass = weight / 42`.
- **Spin inertia** `spinInertia()`: the sum of mass × k² over the parts:

  | Part | Radius of gyration k |
  | --- | --- |
  | Wheel | 0.72 × radius × √rEff (`rEff` is how far out its weight sits) |
  | Energy ring | 0.3 |
  | Face bolt | 0.1 |
  | Tip | 0.04 |
  | Track shaft (first 1.3 g) | 0.06 |
  | Rest of the track's weight | shared among its extras: wings 0.22, disc r/√2, boost disc 0.8r, claws 0.25; or along the shaft (0.06) if it has none |

  So weight at the rim is a flywheel; weight on the axis adds mass and almost no inertia. The workshop caps a wheel at weight × rEff² ≤ 50: a lighter wheel can push more of its weight out.
- **Ratings** `atk`, `def`, `sta` sum the parts' bonuses.
  - The impulse model reads only `def` (for floor grip, with the tip's `kb`).
  - `atk` and `sta` show in the garage and drive the stat model.
- **Outline ratings** from `rimStats()`:
  - `smash`: deep protrusions with a steep leading climb over 20°, room and an open rim
  - `barrage`: many protrusions
  - `smooth`: little to catch on
  - `soft`: rubber or plastic at the outer edge

  The impulse model reads the outline directly, not these.
- **`upper`** comes from the wheel or its 4D mode (default 0). In v1.2.1, Zephyr has 0.55 and Wyrm (left spin, three heavy heads on up-curling ramps) has 0.4.
