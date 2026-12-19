# 06. Lessons and open problems

What was tried, what worked, what failed and why, and what is still unsolved. Read this before changing the physics: most of these lessons cost hours to learn.

## Timeline

1. **Spin inertia from the parts, air drag as a torque.** Wings became weight only. Kestrel (light, winged) lost about 10 win points; everything else was within noise.
2. **Round tips and points loop** instead of sinking into the centre (from V1):
   - `TIP_SURF` added
   - points got `skate` and a slower rise, with spin drag compensated
   - Free Sharp marked `free`

   This was calibrated at the half-speed time scale.
3. **Wide Ball spiralled outward.** Fixed by splitting the surface factor: `TIP_SURF` 3.5 for the push, `TIP_PATCH_SURF` 8 for the softening.
4. **The launch bank** went from one side only to −1..1, then gained a second axis (forward/back). The launch marker shows the ripcord.
5. **Regulation Dish:** the first non-parabolic stadium, with petals from the floor's shape.
6. **Impulse collisions** (`collideImpulse`) were built, calibrated with `RIM_SURF` and `RIM_STRIKE`, and made the default ("pure physics"). The parts' `atk` and `sta` stopped mattering in fights.
7. **The upper-attack hook** (`upper`). The better_asthetics branch implemented it independently for the stat model and designed Zephyr around it.
8. **Pro Stadium:** real proportions and timing.
9. **Real speed** (`TIME_SCALE` 2 → 4, flats rolling like wheels, wall riding). Two attempts were saved as patches in `docs/experiments/`. Then plan A:
   - stadium outer curves levelled at about 33°
   - `hop` scaled to real speeds
   - pockets as ramps
   - wall riding
   - the flat contact counting its rolling (the tripping fix)
   - spin costs measured against real spin
10. **v1.2** merged the physics with the better_asthetics designs. v1.2.1 added the offline build.
11. **v1.3** (main, from `beta_overhaul`): new wheels from the technical drawings, the flats' flower drive (`FLAT_TOP` 4.6 scaled per tip, `FLAT_GRIP` 2.5, `FLAT_SIDE` 0.15, `FLAT_EDGE_IN`), balance types, fourteen rivals. Merged into beta_physics.
12. **After v1.3 on beta_physics** (your requests):
   - flats: the launch decides orbit (upright) or flower (banked): `TIP_GYRO`, `NUT_DAMP`, flat edge friction's spin share ÷ `TIP_SURF`, the flat face's glide (lessons 14–17, 19–20)
   - collisions: rubber grip (`RIM_GRIP`), the floor's lever (`FLOOR_LEVER`), steady ball tips (`BALL_STEADY`), soft plastic-track contacts (`TRACK_E`, `TRACK_MU`) (lesson 21)
   - every tuning value moved to `src/tuning.js`, documented in [07](07-tuning.md), checked unchanged with `fingerprint.mjs` (lesson 22)

## Lessons

1. **The game's tops spin 3.5–6× too slowly for their size, and every contact feels it.** That slowness is on purpose, for readability and integration stability. But wherever a spinning surface rubs something, the physics must use a real top's surface speed. Any spin given or taken there must be divided by the same factor, because a real top's angular momentum is that much bigger.
   - **Without the surface speed:** round tips couldn't roll themselves along; flats' edges were seen as skidding.
   - **Without the division:** one hit cost half a top's spin (`RIM_SURF`); flats' drive and wall hits drained them in seconds.
   - So: `TIP_SURF`, `TIP_PATCH_SURF`, `RIM_SURF`, the drive's spin cost ÷ `TIP_SURF`, and wall impacts ÷ `RIM_SURF`.
2. **Two models of the same physical effect will fight.** The explicit flat drive pushed the top along, while the general floor contact saw the same rolling edge as sliding and applied full friction against it at the tip, below the centre of mass. That tripped the top over: 12° to 43° of lean in 0.4 s. The rim then slammed the floor and took about 70% of the spin. Once the contact counted the edge's rolling surface speed, the flats rode upright at 3–8°. Watch for the same with the explicit `rise()` against contact friction.
3. **Measure before you guess.** Tag every spin-loss site (05). The rim-scrape loss looked like a slope problem, but changing the slope did nothing. The breakdown pointed at the trip instead.
4. **In a parabolic bowl, a round tip's rolling push is a fixed share of the circle speed at every radius.** Over 1, the top spirals out forever; under 1, in. Keep it under 1 for the widest ball.
5. **Rim clearance is about 39°.** A wheel rim touches the floor once the top leans about 39° relative to the floor. Floors steeper than about 35° where fast tops ride make the uphill rim scrape. Level the outer curve off, and let a wall hold anything faster.
6. **Speed thresholds must scale with speed.** At real speed, the old `hop` values (about 3) threw racing flats over the wall within half a second. Pockets needed an outward-speed ramp, or riders drifted out through them.
7. **A top riding the wall touches it every substep.** Anything charged per wall contact (spin loss, bounce) must be charged only on real impacts (`WALL_RIDE`), or riding drains the top.
8. **Track heights are tenths of a millimetre.** W105 against 145 is 4 mm, mostly overlapping wheels: that's upper-attack geometry. The pass-under threshold is a wheel's thickness, about 9 mm. It was once wrongly set to 3 mm.
9. **Calibrate impulses against hit distributions, not intuition.** Real rim speed along a face would give absurd shoves. `RIM_STRIKE` 0.03 was chosen so the hard hits matched the tuned old model's in count and size.
10. **Pure physics drops the game's attack/defense/stamina identity unless the parts carry it.** With impulses, the ratings no longer drive hits. Outline, weight, height, `upper` and tips must do the work, and that's part design. Attackers fell to 11–38% before any parts changed.
11. **Changing the time scale invalidates earlier calibration.** The round-tip looping was tuned at `TIME_SCALE` 2. At 4, Ball and Sharp sit in the centre again within about 10 s (`scripts/physics/settle.mjs`).
12. **Tuning is chaotic across stadiums.** The same flat settings gave 1.3 laps a second in one stadium and stalled in another. Medians over 5 runs can swing a lot. Check several stadiums, and check whole lives.
13. **The sources can be wrong.** Wings don't change the air. "Centrifugal" in P2 is centripetal. The forum's younger posters are corrected within the thread.
14. **The game's small angular momentum makes every tipping torque too strong.** These tops spin 3.5–6 times too slowly for their size (`TIP_SURF`, `RIM_SURF`), so their gyroscopes are that much too weak. Contact friction then squares a flat up to the floor in 0.3–1 s whatever its launch lean, and a 13–17° nutation never dies. Every launch ran the same flower. Dividing the flat edge's tipping friction by `TIP_GYRO` and damping the nutation brought the launch back (orbit upright, flower banked). Scaling the normal force's torque too (`GYRO_N` in experiments) slowed precession and killed the flower: leave it.
15. **Hidden props in old calibration.** v1.3's flat stamina leaned on the nutation: a coning tip slides, and a sliding patch scrubs less. Without the nutation, flats lost twice the spin, all through the edge friction's `couple` torque. Measuring every route (05, "How to find where spin goes", with `spinRate` read before each call, not the stale `t.s`) found it. The edge friction's spin share is now divided by `TIP_SURF`, like the drive's. Round tips rely on the nutation the same way, so `TIP_GYRO` and `NUT_DAMP` are applied to flats only.
16. **Damping a wobble can create spin.** Moving the axis onto `L` while keeping `|L|` raises the spin about the axis. Shrink `L` to keep the spin as it was.
17. **Steep walls test any lean change.** With weaker righting, Semi-Flat (a narrow face) leaned further on each visit to the Pro Stadium's wall and toppled at mid spin, while Classic Bowl looked fine. Check Pro too.
18. **The stadium's floor shape decides what a flat's launch can show.** In a bowl the slope turns a flat's edge drive into orbits or petals. On the Pro Stadium's flat middle, flats run straight across and rebound off the wall whatever the launch.
19. **Flat experiments that didn't work** (so nobody repeats them blind; all in Classic Bowl unless said):
   - Rising toward plumb instead of the floor normal (at 1×): no change while the nutation lasted. At 3× it saved Semi-Flat in Classic but not in Pro; at 10× it killed the flower.
   - Scaling only the edge friction's tipping torque (no nutation damping): paths went back and forth, still no launch dependence.
   - Nutation damping only: a clean flower when banked, but upright flats squared up to the floor, lost their drive and sank to the centre.
   - The flat face gliding at real patch speed only: every launch flowered again.
   - Stiffening against the normal force's torque too (precession slowed 6×): banked flats circled an off-centre point instead of running petals.
   - `TIP_GYRO` 5: right patterns, but flats toppled on the Pro wall. 3.5 for every width: Semi-Flat toppled there. Hence 3.5, less for narrow faces.
   The orbit/flower split appears only for some combinations, and flips with small changes: it is a near-bistable system.
20. **Look at the paths, not only the numbers.** `flatpath.mjs`'s "circ" score is ill-defined for petals (a petal through the centre reverses its angle), and several settings scored alike while their drawings (`pathsvg.mjs`) showed orbits, loops round an off-centre point, curly epicycles (a leftover 5° nutation on rubber) or petals. Draw before deciding.
21. **Measure collisions before changing them.** `recoil.mjs` showed weight already worked (the lighter top moved more); only grip, balance and the plastic contact needed changes. A new torque at full physical strength (the floor's lever) was again several times too strong for these tops' gyroscopes (13–18° on plain hits), like `RIM_SURF` and `TIP_GYRO`. Counting rubber's grip in that lever tipped rubber flats 15° and undid their lower recoil; soft rubber gives instead of levering, so the lever leaves grip out.
22. **Keep tuning values in one place, and prove a refactor changes nothing.** Every value is in `src/tuning.js` and overridable by name in Node. Moving them there was checked with `fingerprint.mjs`: the same hash before and after, for both collision models.
23. **A shell trap:** in `X=1 && a > $X/f & b > $X/g & wait`, the first `&` sends the whole `X=1 && a` chain to the background, so `X` is unset for `b`, and its output went to `/g`. Set variables on their own line first.
24. **A tooling trap:** `String.replace(x, str)` reads `$&`, `` $` `` and `$'` in `str` as patterns. Use a replacer function when inserting code. This broke the offline build's inlined script once.

## Open problems (v1.3 + beta_physics)

- **Flat launch patterns in the Pro Stadium:** its floor is flat in the middle, so flats run straight across and rebound off the wall whatever the launch. Orbit against flower shows clearly in bowl-shaped stadiums only.
- **The rubber flat target (V2 wall riding at 1.3–1.6 laps a second)** now depends on the launch. Upright, it rides the outer ring (77–83% of its time); the attack AI banks 0.3–0.65, so it runs petals and `calib.mjs` reads 0.24 laps a second. Hit rhythm against Wide Defense rose to about 0.85 s (target 0.6). Whether the AI should launch flats upright for wall riding is an AI choice.
- **Round tips and points** still have the old nutation; `TIP_GYRO` and `NUT_DAMP` would extend their spin times (Ball 46 s became 82 s), so they need a stamina re-tune before they get them.
- **Extreme Flat in a tall stamina build** occasionally lands badly after a hop on the Pro wall and falls at mid spin (`settle.mjs pro xf` 16 s, v1.3 36 s; in attack builds it lives longer than in v1.3).
- **Balance** (`typematrix.mjs 3`): Classic Bowl improved (attack beats stamina 80%, stamina beats defense 94%, defense beats attack 75%; balance 70/67/44; rivals 26–79% against 18–87%). The Pro Stadium is mixed: attack stays weak there (14–56%), and Lumen fell from 59% to 21%.

## Open problems (v1.2.1)

1. **Round tips and points sink to the centre again at real time scale.** They need re-calibrating at `TIME_SCALE` 4: `TIP_SURF`, the rise values, `skate`, and stadium centre slopes. Target: V1's loops.
2. **Wide Ball against Wide Defense is inverted.** In the game Wide Ball roams wider; in V1 Wide Defense does. The ball contact model needs work (its grip and rise), not just a number.
3. **Flat stamina is short at real speed.** Alone, flats last 15–24 s against 47–61 s before real speed. Over 12 s the losses were scrub 0.19–0.27, wall impacts 0.11–0.17, wall friction 0.11–0.17 (since cut) and air 0.11–0.13. Plain Flat runs out before Rubber Flat, which is backwards.
4. **Flats stall on ridges** in Pro Stadium, Regulation Dish and Cyclone Ridge (0.1–0.4 laps a second). Ridge shape and flat dynamics both need looking at.
5. **Rubber flat laps** are a median of about 0.7 a second in Classic Bowl (single runs 0.3–0.9), against V2's 1.3–1.6. Hit rhythm is 0.7–1.4 s, against about 0.6.
6. **The computer rivals' launches** (`src/ai.js`) were designed for the slow game. Attack launches cross the bowl in about half a second.
7. **Collisions need retuning at real time** (`RIM_STRIKE`, `RIM_HOLD`), then balance. Before any part changes, defenders dominate: Citadel 93–95%, Anvil about 81%, attackers 26–38% in Classic Bowl.
8. **The launch gives every top the same spin rate.** Real launches give a fixed energy (`ω = √(2E/I)`): light tops spin faster, heavy ones carry more momentum. Planned as "step 3" behind a switch.
9. **No per-stadium floor friction** (smooth floors favour stamina, textured favour attack; P1).
10. **Parts the physics could use but the game doesn't have:** a Metal Flat (the tornado staller), free-spinning track rings, and disc tracks scraping on low tips.
11. **A hard, fully banked launch** of a ball tip swings it out for its first few seconds. A faster rise fixes it but halves its spin.
12. **The stat collision model** is still in the code for comparison. Decide whether to keep it.

## Work in progress elsewhere

The **`beta_overhaul`** branch (another agent) changes the flats toward the real "flower pattern": petals out toward the rim and back through the centre, the pattern turning as it goes. Its changes:

| | `main` (v1.2.1) | `beta_overhaul` |
| --- | --- | --- |
| `FLAT_TOP` | 8 | 4.6, scaled per tip by `driveTo`, face width √(r/0.07) and grip (0.8 + 0.25·mu) |
| `FLAT_GRIP` | 3 | 2.5 |
| `FLAT_SIDE` | 1 | 0.15 (it carves smooth arcs) |
| Edge fade-in | none | `FLAT_EDGE_IN` 0.35: the drive fades in as the tip comes onto its edge, so the path doesn't kink when the lean swings through upright |
| Swirl Rubber Flat `driveTo` | 0.8 | 0.75 |

It also adds new outlines (`strixPoints`, `crossBalance`, `crestLobes`) and drawn wheels.

Its slower flats turn back down the slope before reaching the wall, which conflicts with V2's wall-riding rubber flat. Both behaviours are real: flower petals for a calmer flat, wall riding for a hot rubber flat. The two branches should be reconciled with the V2 targets in mind: hot rubber flats ride the wall, calmer flats run petals.
