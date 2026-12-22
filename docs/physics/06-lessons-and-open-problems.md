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
13. **Flats over their whole life** (your request: not the flower all the time; slow down; the launch decides flower or ellipse): righting toward plumb (`FLAT_RISE` 8, `FLAT_RISE_PLUMB` 1), the rolling cap falling with the spin (`FLAT_TOP_S` 0.9), more gyroscopic stiffness for grippy faces (`TIP_GYRO_MU` 2), and a flat stamina dial (`FLAT_SCRUB` 2) to keep solo lives as before (lessons 25–28). New script: `lifepath.mjs`.
14. **Pull request #2 (Series 3 parts) merged** into main and beta_physics: Kraken 4D, Solaris 4D, Paradox, Seraph, tracks R145 (rubber band), GB145 (ball race), ED145 (free disc), tips Coat Sharp and Eternal Wide Defense, ten rings, and the Wide Defense fix (lying on the saucer below `skirtOut` 0.27 finishes it: Wide Defense alone 74 s → 55 s). Its new numbers moved to `tuning.js` (`BAND_SOAK`, `FREE_DISC_DRAIN`, `BALANCER`), and the band and free disc were given an effect in the default impulse model too (`BAND_E`, `FREE_DISC_MU`); the PR had them in the stat model only.
15. **The in-game developer panel:** `tuning.js` registers every value in a live object `P`, `physics.js` reads `P.NAME` (190 references; fingerprints unchanged, about 3% slower), and `src/devtools.js` edits them behind a hidden tap and a password. `scripts/apply-tuning.mjs` writes panel values back into `tuning.js`.
16. **Series 3.1, latch points** (your request: give attackers something to catch, make ring-outs possible): Rampart, Bastion, Granite, Pyre and Orbit redrawn with small catch heads and a catch lip (sheets 31–33), lighter defenders (Rampart 44 g, Bastion 45 g, Granite 44 g, defense ratings 0.8–0.84), the `lip` field (`LIP_MAX`), and the rivals' attack launch banked hard (0.7–1) so flats cross the centre at speed (lessons 34–37). New script: `scripts/latchbench.mjs`.

17. **Solo times and the launcher memory** (your requests: real solo times, faster launches, physics or else a launcher memory; the branch tagged `physics-checkpoint-2026-12-22` locally before this, then beta_overhaul's Series 3.1 merged in): `SPIN_DRAIN` 0.55 on every per-second spin loss and on the friction routes into the spin, round tips' wobble damped (`NUT_DAMP_ROUND`), stamina dials per tip kind (`FLAT_SCRUB`, `ROUND_SCRUB`), throws 1.5× faster, and the launcher memory, and three spin leaks closed (lessons 40–44). New script: `solo.mjs`.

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
25. **Check the whole life, not the first seconds.** The launch-dependent pattern held for 6–9 s, then upright orbits broke into petals at about half spin (`lifepath.mjs`). Cause, found with a lean trace over the life and a diagnostic (righting 30× toward plumb: the orbit then lasted to the end): righting toward the floor's normal left an orbiting flat leaning about 12° into the bowl. As it slowed it drifted into the flat middle, where that lean outweighs the slope, the edge's drive reversed, and the orbit became petals. Righting toward plumb fixes it, at 8× a flat's tip `rise`: weaker (4×) still broke, stronger (12×+) erased a banked launch's lean and its flower.
26. **What didn't fix the broken orbit:** plumb righting at 1–6× (too weak to matter), slower precession (`TIP_GYRO_N` 1.5–3), more sideways grip (`FLAT_SIDE` 0.5), a later edge fade-in, and raising Rubber Flat's own `rise` (0.1, 0.15). A lower speed cap (`FLAT_TOP` 3) held the orbit but was knife-edged (3.5 broke it) and slowed every flat from the start.
27. **A grippy face needs more stiffness than a plain one.** Rubber Flat kept about 5° of lean (its rubber edge tips it harder), curled in small loops, and reversed its orbit's direction once in the middle, against the WBO's "same-spin flats circle the same way". `TIP_GYRO` 6 for every flat fixed it in Classic but toppled the other flats in Pro (and one Extreme Flat stalled at constant spin). Scaling the stiffness with the tip's friction squared gives Rubber Flat about 6 and Flat 3.5, and every flat is healthy in both stadiums.
28. **Slowing down saves spin, and that is a stamina change.** With the cap following the spin, flats lived 1.5–2× longer (Classic Flat 47 s, Rubber Flat 36 s, Semi-Flat 55 s) and the Semi-Flat balance rivals beat everything. Doubling flat scrub (`FLAT_SCRUB` 2) put solo lives back to v1.3's. Holding full speed until 60% spin (`FLAT_TOP_S` 0.6) gave attack more punch but broke the upright orbit again.
29. **Part effects must be wired into the model the game uses.** PR #2's rubber band and free disc acted only in the stat collision model, which the game no longer uses by default. Check new part fields in `collideImpulse` too.
30. **A track's extras under the wheel are only met when a wheel passes under** (9 mm lower, `UNDER`). Against the 145 tracks the lowest track, T85, is 6 mm lower: the wheels meet rim to rim, so R145's band and ED145's disc never touch it in the impulse model (`recoil.mjs`: R145, ED145 and H145 alike). They work as described only against a wheel 9 mm lower (`UNDER=50 node scripts/physics/recoil.mjs`). Whether to add lower tracks, or let a band act on overlapping wheels, is part design.
31. **The offline build missed every model once.** It swapped literal asset paths in the bundled code, but model paths are built at run time (`m('narwhal')`), so none of the 25 models were embedded, silently. It now puts every file in `window.SPINFORGE_ASSETS`, which `render.js` reads first, and prints how many it embedded. Check offline builds with the network blocked.
32. **Playwright clicks are slow under software rendering** (about 4 frames a second here): five clicks took longer than the panel's tap window. Send rapid taps with `element.click()` in `page.evaluate`, and keep tap windows generous for slow phones (3 s).
33. **A banked launch threw too hard.** `LAUNCH_V_BANK` 1.5 made a banked throw 3.5× a flat one: thrown along the bowl, a banked flat hit the wall leaning out (26° bank + 33° wall, past the rim's 39° clearance), scraped its rim (spin 0.78 → 0.39 in 0.5 s) and was out in about 1.5 s. Now 0.6.
34. **Attackers met defenders only once they had slowed down** (Series 3.1, `scripts/latchbench.mjs`, a trace of each hit). The rivals' attack launch (bank 0.3–0.65) put flats onto the outer wall at about 10 world units a second, but every hit on a defender sitting in the centre came at 0.5–2.3: the attacker reached it only after slowing down. Hits threw a defender to at most about 7, and the bowl caught it long before the wall (Classic Bowl `hop` 8). Banking the attack launch hard (0.7–1) makes flats run petals through the centre: attack beat stamina 48% → 70% in `typematrix.mjs 3`, and Gyrodisc on H145 was rung out 25% of the time instead of 8%.
35. **The outline alone barely changes ring-outs.** Small catch heads (0.75–2.5 mm, either face sheer) on Rampart moved attackers' wins within noise (6 runs an attacker: ±20 points) and never produced a ring-out, nor did `HIT_CAP` 11–14 (it isn't the limit) or `RIM_STRIKE` 0.045–0.06 (more KOs on stamina tops, but it cost stamina wins elsewhere, so it was left at 0.03). Catch points matter once the other conditions for a ring-out are met: a tall defender, a fast hit.
36. **Height decides whether a defender can be rung out.** With attackers on T85, a T100 defender is only 1.5 mm higher: it takes 37% of the upper attack's lift (full at `LIFT_SPAN`, 4 mm) and the rims meet at its centre of mass, where its floor grip holds. Rampart on T100 was never rung out; on H145 it was 17% of the time; Bastion on D125 17% after Series 3.1. Wide Ball's `kb` and `def` aren't what makes a low Rampart unbeatable: setting them to 0 changed nothing.
37. **A new field for how a defender is caught from below:** upper attack lift used only the attacker's `upper`. `lip` (default 1, up to `LIP_MAX`) now scales the lift the taller wheel takes, in `collideImpulse` and the stat model.
38. **Launch direction for flats: what was tried** (you asked: along the bowl → circle; toward the centre with a bank → flower, stronger with more bank). What decides the pattern today is the bank: up to half bank, circles from any direction; full bank, petals from any direction (`AIMS=all node scripts/physics/pathsvg.mjs`). The physics already links them in principle (a bank's lean is sideways to the throw: radial for a throw along the bowl, so the edge drives round; tangential for a throw at the centre, so it drives across), but the lean's direction doesn't survive:
   - gravity precesses it round in about 1.6 s at full spin (game rate);
   - slowing precession (`TIP_GYRO_N` 2.5–4) kept it, but then a throw along the bowl in the spin's natural direction rode the wall leaning out and died, the other way ran loops, and a throw at the centre crossed once and circled (the strong righting takes the lean away);
   - letting the lean turn with the path like a wheel's steering made paths hug the wall with cusps;
   - weaker righting with slow precession: no better.
   So the mapping you described isn't reproduced yet (open problems).
39. **Many test runs are noisy.** `upper.mjs` (16 random rounds) has read 6, 2, 1 and 0 wins with the same physics. Compare several runs, or more rounds.
40. **A stamina dial must cover every route spin leaves by, and no route spin is paid by.** Scaling only the tagged losses left two-thirds of Wide Ball's loss untouched (its wobble letting tip friction drain the spin; fixed by damping the wobble). Scaling the tip's friction route but not the rim's, while the drive's cost was also scaled, let a Rubber Flat racing about the Pro wall be spun back up by its rim: it spun at s 0.35 for ever. The drive's cost is work, not wear: it stays unscaled; rim and skirt friction shares now take `SPIN_DRAIN` too. `solo.mjs` caps runs at 400 s: a 400 is a leak.
41. **Throwing a top leaning out into the wall is a self-KO,** for a plain Flat with a full bank thrown along the bowl in its natural direction (26° + a 33° wall, past the rim's 39°), at any throw speed. The launcher memory's circle hold stops it climbing the wall, which also stopped banked Rubber Flats being thrown out over it.
42. **Launcher memory: what worked and what didn't.** Worked: following the top's own motion (flower: keep going straight; circle: keep going round the way it is going), holding the circle to the launch radius, keeping the edge engaged while it remembers, and making the sideways grip follow the steered direction. Didn't: an explicit rotating petal line (loops to one side), circling the way it was thrown (fights the spin's natural direction), circling the way the edge drives (flips with the lean).
43. **Tags don't reach GitHub from here:** `git push` of a tag reports "up to date" without sending it, and the API's ref write is refused by the proxy. Tags made here are local; the person adds them on GitHub.
44. **Three routes fed spin back in, so a top could spin for ever** (found with `solo.mjs`, whose 400 s cap marks a leak, and by measuring spin changes per site in a hovering run):
   - floor and rim friction spinning a racing top back up: a top alone has no energy but its spin, so friction may now only slow the spin (`contact()`);
   - the righting (`rise()`) adding a sideways push to the angular momentum also lengthened it; with the flats' 8× righting, that held tops at exactly `RISE_FADE_S` (0.35) for ever. It now turns the angular momentum without lengthening it;
   - the floor's push: the contact point is found from the floor under the tip's base, so on the Pro Stadium's sharply curving wall the push missed the axis slightly and twisted the top up to speed (0.50 of spin gained in 40 s). The push no longer turns the spin.
   These were latent before; the lower spin drain let gains outweigh the losses.
45. **Launches are pushes.** You push a real launcher 7–15 cm along the launch direction as you rip; the game used to drop the top with about 0.1 m/s. Now the push sets the release speed (`PUSH_*`). With it, a forward tilt toward the centre (the real "rush" launch in your launch video: Storm Pegasus on Rubber Flat rushes the centre in petals; a level launch circles the perimeter) gives the flower, and balls run long petals through the centre too, smaller than the flats', with no memory: the push and the bowl do it. A 0.2 s stroke (0.75 m/s) was too violent: banked balls hit the wall leaning and fell.
46. **The flower memory had to drive in and out, not along.** Driving the way the top was going carried it round the wall; driving at the centre turned any sideways speed into an orbit; driving at the centre with damping trapped it in small loops in the middle; at full strength the passes lost the physics' sideways drift that fans them into petals. What works: in and out along the line through the middle, the way it is moving on it, at half strength, with its motion round the bowl damped.
47. **A tooling trap:** `String.replace(x, str)` reads `$&`, `` $` `` and `$'` in `str` as patterns. Use a replacer function when inserting code. This broke the offline build's inlined script once.

## Open problems (v1.3 + beta_physics)

- **Launch direction decides a flat's pattern through the launcher memory** (07), not the physics alone (lesson 38). Flat matches the request; Rubber Flat circles along the bowl but loops near the middle instead of running clear petals from a banked throw at the centre.
- **The Pro Stadium's steep wall ends some fast or banked launches in 4–7 s** (balls banked along the bowl, some Rubber Flats even unbanked), and a fully forward-banked Wide Ball rushed at the centre falls at 7 s in Classic.
- **In the Pro Stadium a fully banked Rubber Flat thrown along the bowl against its spin's direction climbs the steep wall, drags its rim and is out in about 4 s:** its rubber drive outruns the launcher memory's circle hold.
- **The rubber flat's wall riding** (video 2) now shows only for an unbanked or along-the-bowl launch: the rivals bank hard at the centre, so `calib.mjs` reads about 0.14 laps a second.

- **Flat launch patterns in the Pro Stadium:** its floor is flat in the middle, so flats run straight across and rebound off the wall whatever the launch. Orbit against flower shows clearly in bowl-shaped stadiums only.
- **The rubber flat target (V2 wall riding at 1.3–1.6 laps a second):** `calib.mjs classic` now reads 1.14 laps a second (v1.3 0.82), riding the wall first and slowing later. Hit rhythm against Wide Defense is about 0.94 s in Classic, 0.57 s in Pro (target 0.6).
- **A banked Rubber Flat flowers only 4–8 s** (Flat about 12 s) before settling into ellipses: its stronger stiffness and righting take the lean away sooner.
- **Late in their spin flats sit still in the centre** for their last few seconds (speed under 0.2 R/s below about s 0.2). Real ones wobble round there; the lean growing as the gyroscope weakens isn't modelled strongly enough at the end.
- **A stall at `TIP_GYRO` 6:** one Extreme Flat in the Pro Stadium circled at constant spin (s 0.29) for 90 s, which means something feeds spin back in (likely the edge friction spinning it up while the drive keeps its speed). Not seen with the current values in any stadium (all flats, both launches), but it is a latent energy leak. Reproduce: `TIP_GYRO=6 TIP_GYRO_MU=0 node scripts/physics/lifepath.mjs xf pro 1 10`.
- **Round tips and points** still have the old nutation; `TIP_GYRO` and `NUT_DAMP` would extend their spin times (Ball 46 s became 82 s), so they need a stamina re-tune before they get them.
- **Extreme Flat in a tall stamina build** occasionally lands badly after a hop on the Pro wall and falls at mid spin (`settle.mjs pro xf` 16 s, v1.3 36 s; in attack builds it lives longer than in v1.3).
- **R145 and ED145's extras never come into play** against today's tracks in the default model (lesson 30).
- **Low defenders can't be rung out** (lesson 36): Monolith (Rampart, T100, Wide Ball) beats every attacker. A lower attack track (T70?) or a hit at the centre of mass that the floor grip can't hold would change that; both are part and physics design.
- **Balance types still beat attack about 98%** after Series 3.1.
- **Balance** (`typematrix.mjs 3`), now about where v1.3 was (after PR #2 too: Classic attack 42/33/50/6, defense beats attack 81%, stamina beats defense 89%, balance beats attack 98%): in Classic Bowl attack beats stamina 52% (v1.3 70%), stamina beats defense 72% (67%), defense beats attack 81% (81%), but balance types beat attack 94% (100%). In the Pro Stadium attack is weak (22/39/9%). Attackers lose punch as they slow down; the balance rivals (Semi-Flat and Wide Defense tips) are hard for them. Fixing that is part and rival design (better_asthetics) or the AI's launches.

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
