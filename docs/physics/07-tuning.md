# 07. Tuning: every value, what it does, and how to change it safely

Every number that tunes the physics is in **`src/tuning.js`**, with a short comment. This page is the longer reference: each value's job, what moving it does, what it was measured against, and which script checks it. The parts' own numbers (tips, wheels, tracks) are in `src/content/` and belong to part design. Each stadium's shape is in `src/content/stadiums.js`.

## How to tune

1. **Edit the value in `src/tuning.js`.** Nothing else needs changing; `src/physics.js` reads it (as `P.NAME`).
   - **Or in the game**, with the hidden developer panel (`src/devtools.js`): tap the title's logo, or the "Paused" heading, five times quickly, and give the developer password. Every value is listed by section, with its comment from `tuning.js` as help, a search box, and a reset per value. Values the physics reads every step change at once; a top's body and the launch change from the next round. Changes are kept on that device only, and an orange DEV badge shows how many are active. Each setting shows its **name in plain words** (the third argument of `tune()`), with its code name and default underneath. **Copy changes** gives JSON; `node scripts/apply-tuning.mjs changes.json` (or the JSON as an argument) writes it into `tuning.js`. **Lock** asks for the password again next time. Change the password with `node scripts/dev-password.mjs "<new password>"`: only its SHA-256 is in the code. It keeps casual players out, not a determined one (the game runs on their device).
   - **Adding a value:** define it with `tune('NAME', value)` under its `group(...)` in `tuning.js`, and read it in `physics.js` as `P.NAME`. A plain import would be a snapshot the panel can't change.
2. **Or try it for one run without editing**, from the environment, by its own name (Node scripts only; the browser uses the file):
   ```
   TIP_GYRO=2 node scripts/physics/flatpath.mjs classic f
   ```
   A value that isn't a number stops the run with an error, so a typo can't pass silently.
3. **Check with the scripts named for that value** (below, and the tool list in [05](05-testing-and-calibration.md)). Compare with the reference numbers at the end of this page. Always check the **Classic Bowl and the Pro Stadium** (steep walls expose lean problems: lesson 17 in [06](06-lessons-and-open-problems.md)), and whole lives (`life.mjs`), not just the first seconds.
4. **A change that should alter nothing** (a refactor, a renamed value): `node scripts/physics/fingerprint.mjs` (and with `COLLIDE=stat`) must print the same number before and after.
5. **Record what you learn** in [06](06-lessons-and-open-problems.md), and update this page and the comment in `tuning.js`.

Old override names, renamed when everything moved to `tuning.js`: `WALL_F` is now `WALL_FRICTION`; `FRISE` is `FLAT_RISE`; `FLAT_ROLLC=0` is `FLAT_ROLL=0`; `RIMSCRAPE_K` (a divisor) is `RIM_SCRAPE` (the value itself, 0.03). `WALL_S`, the stadium wall's steepness, stays in `src/content/stadiums.js`.

## Clocks, gravity, spin

| Value | Now | What it does | Moving it |
| --- | --- | --- | --- |
| `G` | 18 | Gravity (world units per physics s²) | Sets orbit speeds and how hard slopes pull. Retunes almost everything |
| `W0` | 60 | Full-power spin, rad per physics s. Spin `s` is a share of it | Sets the gyroscope's stiffness against everything. Kept low to read on screen and stay stable; the `*_SURF` and `*_GYRO` factors make up for it |
| `SUB` | 1/480 | Physics substep (physics s) | Smaller is steadier and slower to run |
| `TIME_SCALE` | 4 | Physics runs this much faster than the clock | 4 gives real speed (see [02](02-video-measurements.md)). **Changing it undid the round tips' calibration once** (lesson 11) |
| `SPIN_DRAIN` | 0.55 | **Overall stamina dial.** Every per-second spin loss is multiplied by it: scrub, air, rim scraping, staggers, and the share of tip, rim and skirt friction torque that reaches the spin. Hits are not | Set from your real solo times (stamina tops 2–3 min, rubber flat 1–1.15 min, balls in between). `scripts/physics/solo.mjs` in Classic and Pro |
| `SPIN_LOSS` | `SPIN_DRAIN`/`TIME_SCALE` | Per-second spin losses, per physics second | Derived; don't set on its own |

## The top's body

| Value | Now | What it does |
| --- | --- | --- |
| `TRACK_H_K` | 0.0028 | World units per tenth of a mm of track height |
| `COM_ABOVE_TRACK` | 0.04 | Centre of mass above the track. With the track, sets `l`, so how tall tops are for balance and `sCrit` |
| `I1_SPIN_SHARE`, `I1_MASS` | 0.5, 0.012 | Tilt inertia `I1 = 0.5 I3 + 0.012 m` (a disc). Sets `sCrit` and the wobble rate |
| `MU_SLIDE_BASE`, `MU_SLIDE_K` | 0.15, 0.8 | Tip sliding friction from its `mu`, unless its contact gives `slide` |
| `AIR_I3`, `AIR_K`, `AIR_BASE` | 0.21, 4, 0.012 | Air drag as a torque: `(air × AIR_K × ω + AIR_BASE) × AIR_I3 / I3`. Heavier, rim-weighted tops lose less |

## Launch

| Value | Now | What it does |
| --- | --- | --- |
| `MAX_BANK` | 0.45 rad (26°) | Lean at a fully banked launch. **Decides flats' patterns:** upright orbits, banked flowers |
| `PUSH_CM_MIN`, `PUSH_CM_MAX`, `PUSH_TIME`, `PUSH_BANK`, `PERFECT_V` | 7, 15, 0.4 s, 0, 1.06 | **The launch push:** the launcher carries the top along the launch direction 7 cm (no power) to 15 cm (full power) over `PUSH_TIME`, and it leaves at that speed (15 cm in 0.4 s: 0.375 m/s, about 3.5× the old throw). `PUSH_BANK` adds speed per unit of bank (0: a tilt doesn't throw harder). At 0.2 s (0.75 m/s) banked balls slammed into the wall leaning and fell within 5–7 s
| `LAUNCH_S`, `LAUNCH_S_POWER`, `LAUNCH_S_BANK`, `PERFECT_S` | 0.62, 0.38, 0.1, 1.08 | Spin `(0.62 + 0.38 power)(1 − 0.1 × abs(bank))`, ×1.08 perfect |

The computer rivals' launches (aim, bank, power per style) are in `src/ai.js`.

## Real surface speed

The game's tops spin 3.5–6 times too slowly for their size (to read on screen and keep the integration stable), so where spinning surfaces rub, friction feels a real top's surface speed, and spin given or taken there is measured against a real top's spin.

| Value | Now | What it does | Checked by |
| --- | --- | --- | --- |
| `TIP_SURF` | 3.5 | Tips rolling and driving. In a bowl a round tip's rolling push is a fixed share of the speed a circle needs: above 1 tops climb out. At 6 Wide Ball spiralled out; 3.5 keeps it just under 1 | `settle.mjs`, `calib.mjs` |
| `TIP_PATCH_SURF` | 8 | The spinning patch softening sliding (Contensou), round tips | `settle.mjs` |
| `RIM_SURF` | 6 | Rims rubbing each other or the wall: a hit costs a few percent of spin, not half | `typematrix.mjs`, `calib.mjs` |

## The tip on the floor

| Value | Now | What it does | Moving it |
| --- | --- | --- | --- |
| `PATCH_SCRUB` | 0.1 | Share of the patch's scrub that reaches the spin | Main stamina dial for all tips. Check `life.mjs`, `settle.mjs` |
| `SCRUB_TILT` | 2 | Scrub grows by (1 + 2 × tilt) | Leaning tops burn spin faster |
| `FLAT_SCRUB` | 0.85 | Flat faces' scrub and spin drag multiplier: the flats' own stamina dial, on top of `SPIN_DRAIN` | At 0.65 (before settling): Flat 94–103 s, Rubber Flat 64–70 s, Semi-Flat 125–133 s (`solo.mjs`). Settled flats circle calmly instead of tearing round in rosettes and spent less (Rubber Flat 88 s, Flat 116 s); at 0.85 Flat 100 s, Rubber Flat 75 s (61 s from the computer's attack launch), Semi-Flat 116 s, Metal Flat 132 s. At 1 the faster flats lived 78 s and 52 s |
| `ROUND_SCRUB` | 1.4 | The same for round tips and points (a wide ball scrubs much more than a fine point) | 1 gave stamina tops 3.6-3.9 min after lesson 82; 1.4 brings Orbit H145 Sharp to 180-184 s (owner: about 3 min); 1.7 gives 161 s; 3 cut them to 75 s |
| `RISE_K`, `RISE_FADE_S` | 0.13, 0.35 | Rising torque `0.13 × stab³ × rise × N × l`, fading below s 0.35. Also fades nutation damping | Stronger: round tips stand up faster but lose their loops (balls sink to the centre); weaker: they lean and wobble |
| `BALL_RISE` | 2 | Round tips' (Ball, Wide Ball) righting, times their tip's `rise` | At 1 a Wide Ball launched leaning 25° kept the lean for 4 s at full spin, leaned further while circling and fell at 7 s (Classic, forward tilt at the centre) or 4 s (Pro, along the bowl). At 2 no ball falls early, and balls still run petals from a throw at the centre and circles along the bowl |
| `BALL_DRIVE` | 0.45 | A leaning ball touches off its axis and rolls the top along square to that offset, as a flat's edge does (`drive` 0.3–1 for flats), so the launch memory steers balls too | At 0 a banked ball only spiralled into the middle within 5 s; at 0.6 a fully banked ball thrown along the bowl leaned over and stopped at 3.5 s; at 0.45 a banked ball runs slower, rounder flowers or orbits, an upright one still settles in the middle, and it keeps its spin (0.55 at 30 s against 0.56) |
| `BALL_TOP` | 0.6 | A ball's rolling speed cap, as a share of a Flat's | |
| `BALL_LEAN_FULL` | 0.2 rad | The lean (from the floor's normal) at which a ball's drive is full; it grows as the square below | |
| `BALL_LEAN_MAX` | 2 | Past this many `BALL_LEAN_FULL` of lean a ball has no drive until it rights itself (and none while its rim scrapes) | Without it a ball banked hard along the bowl was driven while leaning, its slipping side tipped it further, and it raced the wall and fell in 3 s (Classic, Pro, Well, Cyclone); at 2.6 and 3.2 balls fell again; at 2, none of 72 banked ball launches across four stadiums fell, except a Wide Ball banked hard the other way in Pro, which is how a hard-banked Rubber Flat already falls in Well and Cyclone. A ball banked hard straight at the centre therefore rights itself before it drives, and orbits more than it flowers; at half bank it flowers |
| `BALL_CIRCLE` | 0.5 | Share of a circle memory a ball keeps | At 0 a banked ball thrown along the bowl didn't orbit, it spiralled into the middle; at 1 three of 72 launches raced the wall and fell |
| `FLAT_RISE` | 8 | Flat faces' righting, times their tip's `rise` | 4: the upright orbit still broke at half spin; 12+: a banked flat loses its lean (and its flower) almost at once. Check `lifepath.mjs` (06, lessons 25–26) |
| `FLAT_RISE_PLUMB` | 1 | Flats right toward this blend of plumb (1) and the floor's normal (0) | Toward the normal, an orbiting flat leans into the bowl and its orbit breaks into petals once it slows into the flat middle (lesson 25) |
| `FLAT_ROLL` | 1 | 1: a flat edge's contact slips at real surface speed. 0: at the game's | **At 0 flats trip over their own edge** and die (lesson 1) |

## Flat tips: the edge is a wheel

| Value | Now | What it does | Checked by |
| --- | --- | --- | --- |
| `FLAT_GRIP` | 2.5 | Traction multiplier for the edge's drive | `life.mjs`, `calib.mjs` (laps a second) |
| `FLAT_TOP` | 7.5 | Rolling speed cap for a Flat (units per physics s) | 4.6 until 22 Dec: attackers hit stamina tops at 0.8–1.1 m/s and never rang one out. Real rubber flats lap the wall at 1.3–1.6 a second (02, V2); 7.5 gets there and rings stamina tops out. Check `ringout.mjs`, `solo.mjs` |
| `DRIVE_COST` | 1 | Share of the drive's spin cost (traction × lever) the top pays | A calibration dial; 0.5–0.7 changed nothing measurable (the faster flats' extra spin loss is wall riding, not the drive) |
| `FLAT_TOP_S`, `FLAT_TOP_POW` | 0.9, 1.25 | Below `FLAT_TOP_S` of spin the cap falls as (spin / 0.9)^1.25: **flats slow down as they run down**, a tired one sooner | 0: a fixed cap (v1.3). At `FLAT_TOP` 7.5 with power 1, flats crashed into the Pro wall at half spin and fell (12 of 36 Rubber Flat launches); 1.5 stopped all but 1 but tired attackers stopped beating stamina; 1.25: 3 of 36. `FLAT_TOP_S` 1.2 (proportional all the way) stopped them all but cost the fresh speed and the ring-outs |
| `FLAT_DRIVE_TO`, `FLAT_REF_R`, `FLAT_TOP_MU`, `FLAT_TOP_MU_K` | 0.7, 0.07, 0.8, 0.25 | Each flat's own cap: `FLAT_TOP × driveTo/0.7 × √(r/0.07) × (0.8 + 0.25 mu)`. `FLAT_REF_R` is also the face width that gets all of `TIP_GYRO` | |
| `FLAT_WANT_V` | 0.5 | The drive pushes in full once this far from its rolling speed | |
| `FLAT_SIDE` | 0.15 | Sideways grip across the rolling line, as a share of traction | At 1 flats snapped onto each new line; 0.15 carves arcs |
| `FLAT_EDGE_IN` | 0.35 | Drive fades in as the tip comes onto its edge | 0: paths kink as the lean swings through upright |
| `TIP_GYRO` | 3.5 | A flat edge's tipping friction is divided by `1 + (TIP_GYRO − 1) × min(1, (r/0.07)²) × (μC/FLAT_REF_MU)^TIP_GYRO_MU` | `lifepath.mjs`, `flatpath.mjs`, `lean.mjs`, `life.mjs` and `settle.mjs` in Classic **and Pro**. 5–6 for every flat toppled them on the Pro wall |
| `TIP_GYRO_MU`, `FLAT_REF_MU` | 2, 0.646 | More stiffness for a grippier face: Rubber Flat gets about 6, Flat 3.5 | 0: Rubber Flat curled in loops and reversed its orbit; 3: it died early in Pro (lesson 27) |
| `TIP_GYRO_N` | 1 | The same division for the floor's push, which precesses the lean | 1.5–3 changed nothing useful; 6 turned the flower into loops round an off-centre point |
| `NUT_DAMP` | 20 | Flats' nutation dies at this rate per physics s, without adding spin | `lean.mjs` (n should be about 0), `spinloss.mjs` |
| `NUT_DAMP_ROUND` | 0.03 | The share of that for round tips and points. Their wobble let the tip's friction drain the spin (Wide Ball lost 0.33 of its spin that way in 30 s, more than scrub and air: Wide Ball spun 51 s, Ball 82 s). Any damping at all stops it (0.01 and 1 give the same) | `solo.mjs`, `spinloss.mjs wb` |

What `TIP_GYRO` and `NUT_DAMP` did (Classic Bowl, `flatpath.mjs` and drawings from `pathsvg.mjs`):

| Setting | Upright launch | Banked launch | Notes |
| --- | --- | --- | --- |
| v1.3 (both off) | Flower | Flower | Lean converged to 10–22° within 1 s whatever the bank; nutation 13–17° |
| `NUT_DAMP` only | Sinks to the centre | Clean flower | The edge squared up to the floor, so no drive |
| `TIP_GYRO` 2 | Flower | Flower | |
| `TIP_GYRO` 3.5, righting toward the floor | Orbit for 6–9 s, **then petals** | Flower | The step before the current values |
| `TIP_GYRO` 5 | Orbit | Flower | Flats toppled on the Pro wall |
| 6, applied to the normal force too | Orbit | Loops round an off-centre point | Slowing precession kills petals: leave the normal force alone |
| **Now:** `TIP_GYRO` 3.5 (× friction²), righting 8× toward plumb, cap following spin, `FLAT_SCRUB` 2 | **Ellipses all life**, slowing and shrinking inward (Flat: 0 centre passes; Rubber Flat rides the wall first) | **Flower** about 12 s (Flat), 4–8 s (Rubber Flat), then the same ellipses | Solo lives as v1.3; every flat healthy in Pro |

## Launcher memory (flat and ball tips)

A declared rule on top of the physics: the physics alone didn't make the launch decide a flat's pattern (lesson 38 in [06](06-lessons-and-open-problems.md)). At launch it notes how directly the throw points at the centre (`toward`: 0 along the bowl, 1 straight in) and the bank (a forward-lean bank counts `MEMORY_PITCH` of it). For a while after, the drive of a flat's edge (or a leaning ball's, `BALL_DRIVE`) is steered:
- **flower** (`bank × toward`, a "rush"): it drives in along the line through the middle and coasts out (`FLOWER_OUT`) until the slope turns it back, then in and across again, and its motion round the bowl settles (`FLOWER_DAMP`) to the line turning slowly round the way its spin orbits (`FLOWER_SWIRL`), so each pass leaves at a new angle and the petals sweep round the bowl;
- **circle** (`bank × (1 − toward)`): it keeps driving round the bowl the way it is going, held to the widest circle it has run (up to `CIRCLE_MAX_R`), steering back out if it drifts in but not in (`CIRCLE_IN`).
While it remembers, the edge stays engaged (upright in the flat middle a flat has no edge to drive with). Both fade over `MEMORY_TIME` and below `RISE_FADE_S` of spin; then the plain physics takes over.

| Value | Now | What it does |
| --- | --- | --- |
| `LAUNCH_MEMORY` | 1 | Strength. 0 = pure physics |
| `MEMORY_TIME` | 15 s | How long it lasts (fades exponentially) |
| `FLOWER_STEER` | 0.5 | How strongly a flower memory drives it in and out through the middle. At 1 it lost the physics' own sideways drift that fans the passes into petals, and made loops |
| `FLOWER_DAMP` | 5 | How fast a flower memory brings its motion round the bowl to `FLOWER_SWIRL` (per physics s), so it runs in and out through the middle instead of being slung into an orbit | At 2 with the faster flats (`FLAT_TOP` 7.5), a half-tilted Flat looped round the wall and Rubber Flat bunched to one side; 5 brings the petals back at full speed |
| `FLOWER_SWIRL` | 0.8 rad/s | How fast the flower's line turns round the bowl. At 0 (damping the motion round the bowl to nothing) every pass ran the same line: a flower in one place that curled into loops (the owner's complaint, lesson 80); at 0.4 Rubber Flat still bunched to one side; at 0.8 the petals sweep the bowl for Flat, Rubber Flat and Ball |
| `FLOWER_TOP` | 1 | Share of the top speed while a flower memory steers | 0.6 also brought the petals back, but slows the rush; left at 1 |
| `FLOWER_OUT` | 0 | Share of the drive on the way out from the middle: a rush builds its speed toward the centre and coasts out. At 1 a fully tilted Rubber Flat rushed at the centre in the Pro Stadium slammed the wall each petal, leaned further each time and flew out at 3.3 s |
| `CIRCLE_STEER` | 1 | How strongly a circle memory keeps it driving round |
| `CIRCLE_HOLD` | 0.15 | Steers back toward its circle within this share of R |
| `CIRCLE_MAX_R` | 0.8 | The circle it holds is the widest it has run, up to this share of R (a perpendicular launch circles the perimeter). Holding the launch radius steered a fast flat that swung wide straight back through the middle |
| `CIRCLE_IN` | 0 | Most it steers inward. At 0.3 the strong drive aimed down the slope sent a fully tilted Rubber Flat across the bowl and over the far wall within a second, every time |
| `MEMORY_PITCH` | 1 | Share of a forward-lean bank (axis `pitch`) that counts. A forward tilt toward the centre is the real "rush" launch (your launch video): it counts in full |
| `SETTLE_STEER` | 0.6 | **Settling**, as the memory fades (and from the start for an upright launch): this share of the edge's drive turns to round the bowl the way the top is going. With `SETTLE_DAMP` it makes ellipses and petals into circles that shrink as the spin falls (the owner's drawings, lesson 81) |
| `SETTLE_DAMP` | 2 per s | Settling: its motion in and out of the bowl dies at this rate. Without it an upright Flat ran a rosette from 0.1 to 0.9 R every second from 10 to 40 s. At 0.8 the rosette still ran to 20 s; at 2 it rounds off by 20-25 s and spirals in; at 4 it's a perfect circle by 14 s (too tidy) |
| `SETTLE_BANK` | 0.6 | Settling waits while a banked launch is remembered: a bank of this share or more holds it off in full, fading as the memory's square (so the petals run first, then round off). At 0.25 with a plain fade it waited too long and Rubber Flat curled into loops on one side at 20-30 s; at 1.5 it started too soon |
| `SETTLE_HIT_T` | 1 s | Settling is off this long after a hit (and while staggered), so a knock flies out as far as it did |

Results (Classic Bowl, `AIMS=all node scripts/physics/pathsvg.mjs`): Flat circles from any throw along the bowl, banked or not (after a loop or two when thrown against its spin's natural direction); runs flower petals from a fully banked throw at the centre, a weaker crossing at half bank; circles unbanked. Rubber Flat circles along the bowl in its natural direction, but loops near the middle rather than running clear petals when thrown at the centre (its grippy tip's friction outweighs the steer). What didn't work as a memory: an explicit rotating petal line (loops off to one side), circling the way the throw went (fights the spin's direction), circling the way the edge drives (flips with the lean).

## Knocks and staggers

| Value | Now | What it does |
| --- | --- | --- |
| `KICK_MAX`, `KICK_LOW` | 0.12, 0.25 rad | Most one hit can throw the axis over: 0.12 at full spin, up to 0.37 as the gauge empties |
| `STAGGER_MIN`, `STAGGER_K`, `STAGGER_MAX` | 0.05, 8, 2.4 | A kick over 0.05 staggers for (kick − 0.05) × 8 physics s, at most 2.4 |
| `STAGGER_GRIP`, `STAGGER_RISE`, `STAGGER_DRAIN` | 0.75, 0.1, 0.02 | While staggered: share of grip and rising kept, spin lost a second |
| `SAG`, `SAG_S` | 3.7, 0.5 | Staggered below s 0.5, the top sags lower at up to 3.7 sin(lean) rad/s |
| `BALL_STEADY` | 0.5 | Ball tips feel half of any knock (they roll and stand back up). A tall ball top went from 75% staggered by a side hit to 0% (`recoil.mjs`) |

## The end of a spin

| Value | Now | What it does |
| --- | --- | --- |
| `RIM_OUT_T`, `RIM_OUT_S` | 1.6 s, 0.3 | On its rim for 1.6 s below s 0.3: out |
| `RIM_T_STG`, `RIM_S_STG` | 0.8 s, 0.45 | ...or, while staggered, 0.8 s below s 0.45 |
| `FALL_TILT` | 1.3 rad (74°) | Leaning past this: fallen. Watch for tops reaching it at mid spin (a lean problem, not stamina) |
| `WOBBLE_S`, `WOBBLE_MAX`, `WOBBLE_TURN` | 0.09, 0.1 rad, 9 rad/s | **The dying wobble.** Below `WOBBLE_S` of spin the axis is led toward a cone round plumb, up to `WOBBLE_MAX` wide at the end, turning `WOBBLE_TURN` the way it spins, so its tip runs a small circle under it (owner, and the Wide Defense stamina video: it wobbles on the spot at the end). Before, a top standing exactly upright in the middle had nothing to tip it and sat dead still until it stopped. Kept small (about 3° when it stops) so its rim never touches first: it doesn't end a top any sooner |
| `RIM_MU`, `RIM_SCRAPE` | 0.32, 0.03 | The rim on the floor: friction, and spin the scraping takes |

## Walls and pockets

| Value | Now | What it does |
| --- | --- | --- |
| `WALL_FRICTION` | 0.02 | Rim grinding along the wall. Was mostly drain once the edge did the rolling |
| `WALL_RIDE` | 3 | Slower than this outward, a top riding the wall is held, not bounced. **Anything charged per wall contact must use it** (lesson 7) |
| `WALL_BOUNCE`, `WALL_BUMP_SPIN` | 1.45, 0.004 | A real wall hit: impulse factor (restitution 0.45), and spin taken per unit speed (÷ `RIM_SURF`) |
| `GEAR_RAIL` | 8 | How many times harder a gear tip (`gear`: Gear Flat) is driven round a wall with a gear rail (`gearRail`: Rebound Rail draft) | checked when the stadium goes in |
| `POCKET_V` | 3 | How fast a top must head out to leave by a pocket |
| `DASH_T`, `SKIRT_BITE_T` | 3, 0.35 | Wide Defense: longest dash, and how long after a touch a landing skirt bites |
| `SKIRT_SURF` | 0.3 | Wide Defense: resting on its saucer without a bite (an upright top on a steep wall touches it), this share of the saucer rim's speed rolls it along. At full speed a banked Wide Defense rolled round the wall on its saucer at 10 m/s for 40 s; at 0.3 it comes in to the middle in about 30 s, as in the owner's video, and a knocked one dashes once and circles back in |
| `TYRE_FROM`, `TYRE_FULL`, `TYRE_MAX` | 0.15, 1, 0.6 | Wide Defense's tyre (lesson 83): how hard a grippy saucer bites goes with the share of the top's weight on it (smoothed over 0.03 s), from nothing at `TYRE_FROM` to full at `TYRE_FULL`, at most `TYRE_MAX` without a hard hit (a hard hit bites in full, as before). A brushing saucer barely bites; a knocked, dying or tall top leaning onto it dashes. At `TYRE_FROM` 0.3 a dying top only rocked in place |
| `TYRE_DRIVE`, `TYRE_V` | 2, 1 | The leaning bite's straight shove (times `skirtDrive`), pushed where the saucer meets the floor so it stands the top back up, up to `TYRE_V` world units/s. Pushed at the middle instead, a dying top toppled onto its rim; `TYRE_DRIVE` 3 or more topples a dying top leaning 11 degrees |
| `TYRE_MU`, `TYRE_RISE` | 1, 1 | Only saucers gripping at least `TYRE_MU` bite as tyres (Wide Defense 1.5, Coat Sharp 1.2; Eternal Wide Defense's free saucer 0.4 slips). `TYRE_RISE` scales how fast a biting saucer props the top up square to the floor under it |
| `SKID_MU`, `SKID_DRAG`, `SKID_DRIVE` | 0.45, 0.02, 0.25 | A fixed skid disc on a track (DS85): its grip on the floor, the spin it scrapes off, and the lurch its spinning edge gives  A skid can set its own `mu` and `drive` (a share of `SKID_DRIVE`): TW105's rubber pads, 0.8 and 1.6 | `skidbattle` probe: DS85 on its disc 0.6% of a battle, on its rim 0.3% (T85: 0.9%) |
| `SKID_FREE_MU`, `SKID_FREE_DRAG`, `SKID_RISE` | 0.12, 0.0006, 0.3 | A free skid ring (FR100): its grip, the spin it costs, and how fast a skid ring or disc props the top up | `solo.mjs`: FR100 catches the top in its last seconds; it never lies on its rim |
| `SKID_FREE_LOW`, `SKID_FREE_OUT` | 0.025, 0.27 | Resting on a free skid ring, the top keeps turning, as on Eternal Wide Defense's free saucer (`skirtLow`, `skirtOut`) | as above |

Each stadium's `hop` (outward speed that throws a top over its wall), wall height and floor shape are in `src/content/stadiums.js`, with `WALL_S` (0.55, the wall's steepness) at its top.

## Collisions: the impulse model (the default)

| Value | Now | What it does | Measured |
| --- | --- | --- | --- |
| `RIM_E` | 0.35 | Restitution, metal rims head-on (less with rubber) | |
| `RIM_FRICTION` | 0.25 | Metal on metal as rims slide past | |
| `RIM_STRIKE` | 0.03 | Share of real rim speed along the normal that becomes a shove | 0.15 threw attackers out on the first touch; 0.03 matches the old model's hard hits (lesson 9) |
| `HOOK_BITE` | 8 | Where two sheer faces leaning the same way lock (a blade meeting a hook), the strike share is `RIM_STRIKE × (1 + HOOK_BITE × bite)`, bite 0..1 from the shallower face | 0: hooks did nothing (lesson 35). 8: smash attackers beat hooked Granite 25% with ring-outs, smooth Rampart unchanged; attack against attack 3 ring-outs in `typematrix 3` (0 before), the triangle intact (lesson 67). `scripts/typematrix.mjs`, `ringoutbench.mjs` |
| `HOOK_BITE_POW` | 3 | The bite is `(face / FACE_MAX) ^ HOOK_BITE_POW`: how much steeper a face must be before it bites. Face angles saturate (a 0.9 mm step reads 0.62 of `FACE_MAX`, a 2.1 mm hook 0.97), so at 1 a defender's small step bit nearly as hard as a hook | 1: Bastion rung out 7 of 10 by Updraft, stamina lost to Rampart. 3: a 0.9 mm step bites 0.24, a 1.3 mm step 0.47, a 2.1 mm hook 0.9; smash attackers almost never ring defenders out, upper attack 2-6 in 20 (12-13 before Series 6), stamina rung out by smash 1-6 in 20, attackers ring each other out (lesson 68). Survey in lesson 68, `scripts/typematrix.mjs` |
| `STRIKE_FACE` | 8 | Recoil: the strike share of the rims' speed grows by `1 + STRIKE_FACE × face`, where face is the sheerest face at the contact, `(psi / FACE_MAX) ^ STRIKE_FACE_POW`, weighted by its wheel's attack rating. A fast, high-recoil blade smashes even on a slow touch (the owner's video, lesson 76) | Rivals' defense beats attack 87% → 67% (`dva`, 10 a pair), `typematrix 5`: about 70%; 2-5 gave 73-79% |
| `STRIKE_FACE_POW` | 3 | How sheer a face must be to add strike: at 3 only deep faces count, as for `HOOK_BITE_POW` | At 2 the defenders' small steps counted too and stamina lost to defense |
| `STRIKE_FACE_ATK` | 1 | Each face counts by its own wheel's attack rating (0 none, 1 fully): a stamina wheel's hooks are there to be bitten, not to strike | At 0 a defender meeting Pyre's hooks struck hard: Pyre against Rampart 67% → 8% |
| `STRIKE_ATK` | 0 | The same extra strike from the attack ratings alone, kept to compare | 2.5: defense beats attack 63%, but stamina beat defense only 46% and attack beat stamina 82% |
| `OPP_RIM_MU` | 0.5 | Share of `RIM_FRICTION` between opposite-spin rims (their surfaces run the same way and don't grind; rubber `steal` still grips in full) | 1: Wyrm (Gale, T85, RF) beat Rampart 94% by drawing its spin; 0.25: 38%; 0: Serpent still beat stamina by steal and late contact (lesson 78) |
| `RUBBER_EVEN` | 0.2 | Rubber (`steal`) against an opposite spinner: each touch closes this times `steal` of the gap between the rims' surface speeds (angular momentum kept); in full for a touch changing a top's speed by `RUBBER_EVEN_V` (0.3) | Weak-launched Barrage Eclipse (0.75) against Bulwark 4D (1.02): at 0 the rim friction alone moved 0.03 in 12 touches; 0.1 matched them in about 6 s, 0.2 in about 4 s (`weak.mjs`, scratch). Lesson 86 |
| `MATCH_LIMIT` | 0 | Time limit in seconds; 0 = none, a round runs until a top stops or leaves (the owner: "no timers"), with a hidden backstop of `MATCH_BACKSTOP` 900 s for a stuck simulation | At 90 (before lesson 85) stamina tops of about 3 min took most slow fights to the bell, where stored spin decided them: balance on Semi-Flat beat defense 78%, stamina beat balance 91-100% |
| `JUDGE_L` | 1 | At the time limit, judge by spin stored (rate × spin inertia, angular momentum) instead of rate; a draw only within 2% | 0: two opposite spinners locked together end within 0.02 and draw (Coil's build drew 15-16 of 16 against Rampart) |
| `RIM_HOLD` | 0.45 | A defender's `def` takes up this much of a shove | |
| `HOLD_DEF` | 1 | Share of the parts' defense ratings (wheel, ring, track) that counts as floor grip in a touch; the tip's own `tipDef` always counts | 0.5 and 0 didn't add ring-outs of stamina tops (`ringout.mjs`, `typematrix.mjs`): the hold isn't what kept them in. Left at 1 |
| `HOLD_MIN`, `DEF_MAX` | 0.3, 0.95 | Limits on how much the floor holds, and on total defense | |
| `RIM_GRIP`, `TIP_GRIP_FROM` | 0.35, 0.5 | Grippy tips hold the floor: hold × (1 − 0.35 × clamp((mu − 0.5)/0.5)) | Rubber Flat thrown 1.37 against Flat's 1.69 (`recoil.mjs`) |
| `FLOOR_LEVER` | 0.15 | The floor's hold, a force at the tip, levers the top over; tall tops more | At 1 every plain hit tipped tops 13–18°. Grip is left out of the lever (with it, rubber flats tipped 15°) |
| `HIT_CAP` | 12 | Most speed one touch gives a top (physics units/s; 12 is about 8 R/s on the clock, 1.6 m/s real) | At 8.5 it capped every hit from an attacker faster than about 8 R/s, so above that neither the attacker's weight nor its speed made any difference (`smash.mjs` table in lesson 75). At 12 both still count at the hardest hits seen in battle; ordinary hits (2–6 R/s) are untouched (`recoil.mjs` is the same) |
| `FACE_MAX`, `FACE_SPAN` | 1.1 rad, 0.03 rad | Steepest face angle, and the span a face's slope is read over | |
| `UNDER`, `TRACK_R` | 90 (9 mm), 0.17 | Further apart in height than `UNDER`, the lower wheel meets the other's track, radius 0.17 or its extras. Once wrongly 3 mm (lesson 8) | `upper.mjs` |
| `TRACK_E`, `TRACK_MU` | 0.1, 0.12 | Meeting the plastic track: soft, never a smash, no strike term | Tall top moved 0.17 and never staggered (was 0.45, always) |
| `BAND_E`, `FREE_DISC_MU` | 0, 0.02 | A wheel passing under and meeting an R145 rubber band: no bounce; an ED145 free disc: almost no grip (it turns with the touch) | Only met by a wheel 9 mm lower (06, lesson 30) |
| `BALANCER` | 0.3 | A GB145 ball race takes this share off every knock | `recoil.mjs` |
| `BALLS_SOAK` | 0.35 | Free steel balls in the wheel (Gimbal 4D Free, wheel field `balls`): a rim hit on either top bounces this much less (the balls slide and take up part of it, like a dead-blow hammer's shot). The same wheel also counts as a balancer (`BALANCER`) | `partbench.mjs` (Gimbal Lock against Free) |
| `LIFT_SPAN` | 40 (4 mm) | A ramp this far below the other wheel gets fully under it (upper attack) | `upper.mjs` (noisy: 0–6 of 16 wins with a ramp across runs) |
| `RIM_WOBBLE` | 10 (1 mm) | Rims wobble up and down by up to this, drawn once per touch: the chance part of passing under and of an upper ramp catching | `recoil.mjs` (track and upper columns) |
| `MM_PER_UNIT` | 33 | World unit in mm, to turn a top's lean into its rim's height (0 turns lean off) | |
| `LIFT_UNWEIGHT` | 1.5 | A lifted top loses this much grip per unit of lift: the vertical part of an upper attack adds to the sideways push | `recoil.mjs`: upper attacker at H145 |
| `LIP_MAX` | 2 | The most a wheel's `lip` can scale the lift it takes from an upper attack (lip 1: as every wheel did before; the Series 3.1 latch wheels 1.15–1.4) | `latchbench.mjs` against a tall defender |
| `BAND_LIFT`, `FREE_DISC_LIFT` | 0.5, 0.65 | The share of an upper attack's lift a taller top on R145 (rubber skirt) or ED145 (free disc) still takes | `ringoutbench.mjs` with `DEFS=ram145,ramR145,ramED145`: Seraph 7, 0, 1 of 24 |
| `ARMOR_LIFT`, `ARMOR_E`, `ARMOR_RECOIL` | 0.35, 0.55, 1.4 | AR145's armour: the share of an upper attack's lift the taller top still takes, how hard an attacker that meets the plates bounces, and the stat model's recoil on it | `ringoutbench.mjs` with `DEFS=ram145,ramAR145`: Seraph 9 and 0 of 24, Updraft 14 and 0, Talon W105 14 and 9 |

The lighter top is moved more by the impulse itself (speed change = impulse × hold / mass). Nothing needed tuning for that.

## Collisions: the older stat model (`COLLIDE=stat`)

Kept for comparison: `BAND_SOAK` 0.7 and `FREE_DISC_DRAIN` 0.3 (R145 and ED145 against a low attacker, PR #2), `RESTITUTION` 0.3, `REBOUND` 9, `REBOUND_V` 2, `REBOUND_GRIND` 2.5, `ABSORB_ROUND` 0.25, `MESH_SAVE` 0.35, `ABSORB` 0.02, `LIFT_K` 1.2, `LIFT_TIP` 0.5, `RIM_DAMP` 0.45, `KNOCK` 0.5, `KNOCK_SMASH` 1.0, `STRIKE` 2.9. Their meanings are in the comments in `tuning.js` and section 10 of [03](03-how-the-engine-works.md).

## Reference numbers (beta_physics, 22 December 2026, after the launch push and faster flats)

Compare a change against these. Medians and single runs vary; rerun before trusting a difference.

| Script | Result |
| --- | --- |
| `solo.mjs` (Classic, 26 Dec, after lesson 84) | Stamina 170–194 s; Defense 124–129 s; Ball 120–129 s, Wide Ball 114–124 s; Metal Ball 114–138 s; Flat 81–91 s; Semi-Flat 93–98 s; Rubber Flat 59–75 s; Metal Flat 98–100 s; Hollow Flat 87–93 s; Rampart Wide Defense 128–136 s (tip order on one top: `tiplife.mjs`) |
| `solo.mjs` (Classic, 26 Dec, after lesson 83) | Stamina (Orbit Sharp, Orbit Wide Defense, stamina wheels) 171–197 s; Defense 124 s; Ball 122–126 s, Wide Ball 116–118 s; Metal Ball 126–132 s; Flat 93–100 s; Semi-Flat 109–116 s; Rubber Flat 59–75 s; Metal Flat 132–134 s; Hollow Flat 102–109 s; Rampart Wide Defense 128–133 s |
| `solo.mjs` (Classic, 26 Dec, after lessons 81-82) | Stamina (Orbit Sharp, Orbit Wide Defense) 210–232 s; Defense 148–152 s; Ball 148–155 s, Wide Ball 141–146 s; Metal Ball 159–165 s; Flat 92–100 s; Semi-Flat 119–128 s; Rubber Flat 60–75 s; Metal Flat 132 s; Hollow Flat 107–109 s; Metal Sharp 227–232 s |
| `solo.mjs` (Classic, 22 Dec) | Stamina (Orbit Sharp, Orbit Wide Defense) 155–173 s; Defense 133–141 s; Ball 144–149 s, Wide Ball 134–141 s; Flat 94–103 s; Semi-Flat 125–133 s; Rubber Flat 64–70 s; Metal Flat 144–149 s; Hollow Flat 106–117 s; Metal Ball 174–175 s; Metal Sharp 183–192 s |
| `solo.mjs pro` | Flat 85–89 s; Semi-Flat 124–132 s; Rubber Flat 41–56 s |
| `AIMS=all AXIS=pitch pathsvg.mjs f classic 0,0.5,1 10` | Flat and Rubber Flat: petals through the middle from a tilted throw at the centre (half or full tilt); circles from a level throw or along the bowl; balls run petals from the push alone, smaller than the flats' |
| early endings (launch alone for 10 s: Flat, Rubber Flat, Ball, Wide Ball; 3 aims × 3 banks × 4 spots; side and forward tilt) | Classic: none. Pro: 3 of 36 Rubber Flat launches per tilt direction, at 5–9 s |
| `ringout.mjs 4` (Classic) | Attackers beat stamina tops 44/72 with 4 ring-outs, faster than `hop` at the wall (10.9) |
| `ringoutbench.mjs 8 "wheel=updraft track=t70 tip=rf"` (after merging Series 3.2–3.3) | 43% against Monolith, Bastion, Sable, Lumen and Citadel, 40% by ring-out |
| `ringout.mjs 4 pro` | 28/72, 6 ring-outs |
| `recoil.mjs` | Heavy striker throws a light top 1.84, a light striker 1.37; tall top leaning 12° away: 25% of touches reach its track; upper attacker W105 at H145 pushes 2.0 |
| `typematrix.mjs 3 classic` | Attack beats stamina 63–72% (2–4 ring-outs), defense beats attack 78–81%, stamina beats defense 67%, balance beats attack 67–70%; 4–8 ring-outs in all |
| `typematrix.mjs 3 pro` (at `FLAT_TOP_POW` 1.5) | Attack 44/6/26/9; defense beats attack 81%; stamina beats defense 83% |
| `fingerprint.mjs` | -233062440 (26 Dec, after lesson 85; it uses random wobble draws seeded with the rest) |
