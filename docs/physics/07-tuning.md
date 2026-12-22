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
| `LAUNCH_V`, `LAUNCH_V_BANK`, `PERFECT_V` | 0.9, 0.9, 1.06 | Throw speed `power × (0.9 + 0.9 × abs(bank))`, ×1.06 for a perfect rip (you asked for faster launches). `LAUNCH_V_BANK` 1.5 with 0.6 (3.5× a flat launch) killed banked flats thrown along the bowl on the wall; the launcher memory's circle hold now prevents that at any speed tested |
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
| `FLAT_SCRUB` | 1 | Flat faces' scrub and spin drag multiplier: the flats' own stamina dial, on top of `SPIN_DRAIN` | With `SPIN_DRAIN` 0.55: Flat 86–88 s, Rubber Flat 55–62 s, Semi-Flat 101–107 s (`solo.mjs`) |
| `ROUND_SCRUB` | 1 | The same for round tips and points (a wide ball scrubs much more than a fine point) | 3 cut stamina tops to 75 s |
| `RISE_K`, `RISE_FADE_S` | 0.13, 0.35 | Rising torque `0.13 × stab³ × rise × N × l`, fading below s 0.35. Also fades nutation damping | Stronger: round tips stand up faster but lose their loops (balls sink to the centre); weaker: they lean and wobble |
| `FLAT_RISE` | 8 | Flat faces' righting, times their tip's `rise` | 4: the upright orbit still broke at half spin; 12+: a banked flat loses its lean (and its flower) almost at once. Check `lifepath.mjs` (06, lessons 25–26) |
| `FLAT_RISE_PLUMB` | 1 | Flats right toward this blend of plumb (1) and the floor's normal (0) | Toward the normal, an orbiting flat leans into the bowl and its orbit breaks into petals once it slows into the flat middle (lesson 25) |
| `FLAT_ROLL` | 1 | 1: a flat edge's contact slips at real surface speed. 0: at the game's | **At 0 flats trip over their own edge** and die (lesson 1) |

## Flat tips: the edge is a wheel

| Value | Now | What it does | Checked by |
| --- | --- | --- | --- |
| `FLAT_GRIP` | 2.5 | Traction multiplier for the edge's drive | `life.mjs`, `calib.mjs` (laps a second) |
| `FLAT_TOP` | 4.6 | Rolling speed cap for a Flat (units per physics s) | Lower: flats turn back before the wall (petals); higher: they ride the wall. 3 held the upright orbit by itself but 3.5 didn't (knife-edged) |
| `FLAT_TOP_S` | 0.9 | Below this spin the cap falls with the spin: **flats slow down as they run down**, their orbits shrinking inward | 0: a fixed cap (v1.3), flats race to the end. 0.6 kept attack punch longer but broke the upright orbit again. `lifepath.mjs` shows speed per window |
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

## Launcher memory (flat tips)

A declared rule on top of the physics: the physics alone didn't make the launch decide a flat's pattern (lesson 38 in [06](06-lessons-and-open-problems.md)). At launch it notes how directly the throw points at the centre (`toward`: 0 along the bowl, 1 straight in) and the bank (a forward-lean bank counts `MEMORY_PITCH` of it). For a while after, the flat's edge drive is steered:
- **flower** (`bank × toward`): it keeps running the way it is going, straight through the centre, until the slope turns it back: petals;
- **circle** (`bank × (1 − toward)`): it keeps driving round the bowl the way it is going, held to the circle it was launched on (so it doesn't climb the wall: no ring-outs or rim scrapes from it).
While it remembers, the edge stays engaged (upright in the flat middle a flat has no edge to drive with). Both fade over `MEMORY_TIME` and below `RISE_FADE_S` of spin; then the plain physics takes over.

| Value | Now | What it does |
| --- | --- | --- |
| `LAUNCH_MEMORY` | 1 | Strength. 0 = pure physics |
| `MEMORY_TIME` | 15 s | How long it lasts (fades exponentially) |
| `FLOWER_STEER` | 1 | How strongly a flower memory keeps it running through the centre |
| `CIRCLE_STEER` | 1 | How strongly a circle memory keeps it driving round |
| `CIRCLE_HOLD` | 0.15 | Steers back to its launch circle within this share of R |
| `MEMORY_PITCH` | 0.5 | Share of a forward-lean bank (axis `pitch`) that counts |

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
| `RIM_MU`, `RIM_SCRAPE` | 0.32, 0.03 | The rim on the floor: friction, and spin the scraping takes |

## Walls and pockets

| Value | Now | What it does |
| --- | --- | --- |
| `WALL_FRICTION` | 0.02 | Rim grinding along the wall. Was mostly drain once the edge did the rolling |
| `WALL_RIDE` | 3 | Slower than this outward, a top riding the wall is held, not bounced. **Anything charged per wall contact must use it** (lesson 7) |
| `WALL_BOUNCE`, `WALL_BUMP_SPIN` | 1.45, 0.004 | A real wall hit: impulse factor (restitution 0.45), and spin taken per unit speed (÷ `RIM_SURF`) |
| `POCKET_V` | 3 | How fast a top must head out to leave by a pocket |
| `DASH_T`, `SKIRT_BITE_T` | 3, 0.35 | Wide Defense: longest dash, and how long after a touch a landing skirt bites |
| `SKID_MU`, `SKID_DRAG`, `SKID_DRIVE` | 0.45, 0.02, 0.25 | A fixed skid disc on a track (DS85): its grip on the floor, the spin it scrapes off, and the lurch its spinning edge gives | `skidbattle` probe: DS85 on its disc 0.6% of a battle, on its rim 0.3% (T85: 0.9%) |
| `SKID_FREE_MU`, `SKID_FREE_DRAG`, `SKID_RISE` | 0.12, 0.0006, 0.3 | A free skid ring (FR100): its grip, the spin it costs, and how fast a skid ring or disc props the top up | `solo.mjs`: FR100 catches the top in its last seconds; it never lies on its rim |
| `SKID_FREE_LOW`, `SKID_FREE_OUT` | 0.025, 0.27 | Resting on a free skid ring, the top keeps turning, as on Eternal Wide Defense's free saucer (`skirtLow`, `skirtOut`) | as above |

Each stadium's `hop` (outward speed that throws a top over its wall), wall height and floor shape are in `src/content/stadiums.js`, with `WALL_S` (0.55, the wall's steepness) at its top.

## Collisions: the impulse model (the default)

| Value | Now | What it does | Measured |
| --- | --- | --- | --- |
| `RIM_E` | 0.35 | Restitution, metal rims head-on (less with rubber) | |
| `RIM_FRICTION` | 0.25 | Metal on metal as rims slide past | |
| `RIM_STRIKE` | 0.03 | Share of real rim speed along the normal that becomes a shove | 0.15 threw attackers out on the first touch; 0.03 matches the old model's hard hits (lesson 9) |
| `RIM_HOLD` | 0.45 | A defender's `def` takes up this much of a shove | |
| `HOLD_MIN`, `DEF_MAX` | 0.3, 0.95 | Limits on how much the floor holds, and on total defense | |
| `RIM_GRIP`, `TIP_GRIP_FROM` | 0.35, 0.5 | Grippy tips hold the floor: hold × (1 − 0.35 × clamp((mu − 0.5)/0.5)) | Rubber Flat thrown 1.37 against Flat's 1.69 (`recoil.mjs`) |
| `FLOOR_LEVER` | 0.15 | The floor's hold, a force at the tip, levers the top over; tall tops more | At 1 every plain hit tipped tops 13–18°. Grip is left out of the lever (with it, rubber flats tipped 15°) |
| `HIT_CAP` | 8.5 | Most speed one touch gives a top | |
| `FACE_MAX`, `FACE_SPAN` | 1.1 rad, 0.03 rad | Steepest face angle, and the span a face's slope is read over | |
| `UNDER`, `TRACK_R` | 90 (9 mm), 0.17 | Further apart in height than `UNDER`, the lower wheel meets the other's track, radius 0.17 or its extras. Once wrongly 3 mm (lesson 8) | `upper.mjs` |
| `TRACK_E`, `TRACK_MU` | 0.1, 0.12 | Meeting the plastic track: soft, never a smash, no strike term | Tall top moved 0.17 and never staggered (was 0.45, always) |
| `BAND_E`, `FREE_DISC_MU` | 0, 0.02 | A wheel passing under and meeting an R145 rubber band: no bounce; an ED145 free disc: almost no grip (it turns with the touch) | Only met by a wheel 9 mm lower (06, lesson 30) |
| `BALANCER` | 0.3 | A GB145 ball race takes this share off every knock | `recoil.mjs` |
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

## Reference numbers (beta_physics, 22 December 2026, after Series 3.1 and the launcher memory)

Compare a change against these. Medians and single runs vary; rerun before trusting a difference.

| Script | Result |
| --- | --- |
| `solo.mjs` (Classic) | Stamina (Orbit Sharp, Orbit Wide Defense) 158–178 s; Defense 135–140 s; Ball 144–149 s, Wide Ball 133–142 s; Flat 82–88 s; Semi-Flat 100–107 s; Rubber Flat 63–66 s |
| `solo.mjs pro` | Stamina 159–176 s; balls 137–148 s; Flat 73–74 s; Rubber Flat 46 s |
| `AIMS=all pathsvg.mjs f classic 0,0.5,1 10` | Flat: circles along the bowl (any bank); flower from a full bank at the centre; circles unbanked |
| `recoil.mjs` | Heavy striker throws a light top 1.84, a light striker 1.37; tall top leaning 12° away: 25% of touches reach its track; upper attacker W105 at H145 pushes 2.0 |
| `upper.mjs` | 5/16 wins with the ramp (noisy: 0–6 seen), 1/16 without |
| `typematrix.mjs 3 classic` | Attack beats stamina 56%, defense beats attack 69%, stamina vs defense 50%, balance beats attack 85% |
| `typematrix.mjs 3 pro` | Attack 48/14/35/7; defense beats attack 72%; stamina beats defense 72% |
| `fingerprint.mjs` | 1968969219 (the values in this page; it uses random wobble draws seeded with the rest) |
