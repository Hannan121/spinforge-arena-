# beta_physics: notes

> This is the lab notebook: every experiment in order, with intermediate results. The organised reference is [docs/physics/](physics/README.md).

Beta branch for physics work, kept apart from `main`. Nothing here goes to Patch until it is merged and published on purpose.

## Sources (used as a reference, not as the last word)

1. **"Beyblade physics" compilation** (angular momentum, angular dynamics, energy and friction, materials, gyroscopics). It is a short text pasted over and over. Its useful claims are:
   - L = Iω. More L means it is harder to change the top's spin or axis, which is why stamina types last.
   - I = ½mr² for a disc, and I = k·m·r² in general. Metal at the rim raises I without much extra mass.
   - The tip's friction slows the spin: τ = μ·N·r. Sharp tips have little friction, flat tips more.
   - Rotational kinetic energy is KE = ½Iω². Attack types turn some of it into linear momentum when they hit.
   - In a collision, total angular momentum is conserved apart from outside torques. An angular impulse can knock an opponent off balance or send it another way.
   - Collisions can be elastic or inelastic, depending on material and angle.
   - Gravity makes a slowing top precess, and the precession grows as the spin falls.
   - The arena surface matters: a smooth floor favours stamina, a textured one favours attack.
2. **PHY310 coursework report, "Beyblades and the physics behind"**. A school-level report. Its useful claims are:
   - A launch is torque × lever arm (they use 150 N on a 1.7 cm arm, about 2.55 N·m) acting through τ = Iα.
   - Precession speeds up as spin drops, until the top bobs and stops.
   - It cites centripetal force (F = mv²/r) for curved paths, and Newton's three laws. On the third law: when two tops hit, both get the same force.
   - Its experiment times spin length against mass and radius with the launch held fixed, works out KE = ½Iω², and treats friction and air drag as the losses.
   - Two mistakes to ignore: it calls the inward force "centrifugal", and its sum writes "12 cm" where it means 1.7 cm.

3. **WBO forum thread "The Physics of Beyblades"** (community.worldbeyblade.org/t/4382, 2015 to 2016, 46 posts). Players with competitive experience answering a high-school lab group. The most reliable posters are Cake, Angry_Face and Kai-V. Some answers from younger posters are muddled and corrected in the thread: FlameCapricorn's recoil "equation", and 1234beyblade's "wide or sharp", which Cake corrects to "wide *and* pointed". What it adds:
   - **The launch gives the same energy, not the same speed (Cake).** "Lower rotational inertia with the same launch energy will result in a higher-speed launch": light, inward-weighted tops reach higher RPM than heavy, rim-weighted ones. A longer ripcord means more energy.
   - **Mass and where it sits (Cake, Angry_Face, Kai-V).** Heavier tops lose less to hits, both in knockback and in spin lost or equalised. Weight at the rim gives a "flywheel effect": the best stamina wheel is about 95% of its mass in a metal outer ring on a 2 g plastic core. A metal face bolt adds mass but pulls it inward, which helps attack and defense but hurts stamina. Winged tracks have **negligible aerodynamic effect**: the wings only add mass. A stamina top shouldn't be far lighter than the attackers it meets.
   - **Heavier means more friction too (Dracomageat).** Spin time alone can suffer, but in battle the extra weight wins.
   - **Shape and recoil (Cake).** Rounder rims give less recoil. Square, sheer protrusions give strong attack *and* strong recoil. Sloped protrusions give strong attack with *less* recoil, because they work as ramps.
   - **Where the hit lands (Cake, Angry_Face).** A contact far from the axis has far more effect, through more torque and a faster surface. A low top's wheel that only grinds a tall top's plastic track hurts itself, because the hit is at its own rim, and barely touches the tall top, because it's near that top's axis. This is why low-track stamina loses to 230-height stamina, while 145 destabilises 230 and wins.
   - **Hitting costs the attacker.** Attackers lose a lot of energy on each hit, turning it into knockback. If a defender survives the first few seconds, the attacker has nothing left. This is Newton's third law, which the students asked about.
   - **Spin direction (Kai-V, Cake).** Flat tips' edges act as small wheels, so the **spin direction sets which way a top circles the bowl** (banking changes which part of the edge touches). Same-spin attackers circle together, so they meet at low relative speed: this is "mobile defense". Opposite spins circle the opposite way and meet head-on. Opposite spins usually **equalise**. Rubber, or designs that unsettle the opponent, steal spin outright, and players sometimes launch softer to steal from the start. In opposite-spin stamina matches, three things decide the winner: absorbing rotational energy efficiently, a low centre of gravity, and being able to keep precessing at very low spin.
   - **Tips and materials (Cake, StormPyxis, Kai-V).**
     - Friction: rubber is high, which gives grip, defense and attack but poor stamina. Plastic is in between. Metal is low and slides.
     - Flats convert spin into travel. Super-wide flats have poor stamina.
     - A pure sharp tip wastes nothing but has nothing to lean on late in a battle.
     - **Wide *and* pointed (the Defense/WD cone) is best**: low friction early, then the cone's base is a ring to lean on.
     - Late in a battle the top precesses until its perimeter touches the floor, and that friction (torque μNr at a large r) stops it fast. A smooth ring at a *smaller* radius takes the contact with less torque and adds seconds.
     - The tip touches the floor at a small dot even on a ball. The top stays mostly upright and the flat rides its edge (Kai-V).
     - A Metal Flat is the "tornado staller": flat-tip movement with metal's low friction, held in orbit by the bowl's ridge.
   - **Tracks (Cake).** A heavy disc track like BD145 scrapes the floor unless the tip is taller. Free-spinning tracks or rings give a low-friction cushion at the end, which spin stealers rely on.

## What the game already does (src/physics.js)

The engine is already a real rigid-body gyroscope, so most of the papers' ideas are already there and come out of the simulation by themselves:

| Paper concept | In the game |
| --- | --- |
| L = Iω, gyroscopic stiffness | The angular momentum vector is integrated, and the axis turns about L at a rate of |L|/I1. Below the critical spin `sCrit` (I3·ω > 2√(I1·m·g·l)), the top can't stay up. |
| Precession grows as spin falls | Emerges from gravity's torque: precession rate is about m·g·l / (I3·ω). |
| τ = μ·N·r at the tip | Patch scrub `μ·N·(2/3)·a`, plus `spinDrag`. A wide rubber flat burns spin and a fine point barely does. |
| Sharp vs flat tips | Contact geometry per tip in `content/tips.js`, Contensou friction, and the rising torque. |
| Centripetal motion and orbits | The bowl's slope and normal force give orbits and spirals with no scripting. |
| Air resistance | Spin-proportional drag, which wings reduce. |

## Where it departs from the physics (candidates for this branch)

1. **Spin inertia is a guess, not built from the parts.** `I3 = m·(0.72·R·√rEff)²` puts the whole top's mass (bolt, ring, track and tip too) out at the wheel's radius distribution. Following I = Σ kᵢ·mᵢ·rᵢ², each layer would add its own mass at its own radius: wheel mass weighted by `rEff` near the rim, the ring at its radius, and the track and tip close to the axis. Heavy-rim wheels would then really have more I, and a tall heavy track would add mass but not I.
2. **Launch ignores inertia.** Every top leaves the launcher with the same ω (`s = 0.62 + 0.38·power`), so a heavier, higher-I top gets more L and KE for nothing. The papers' τ = Iα and KE = ½Iω² point to a launcher that delivers a fixed **angular impulse** (ω = τΔt / I) or a fixed **energy** (ω = √(2E/I)). Heavy tops would spin slower but carry more momentum. That trade-off is real, but it touches balance everywhere, because `s`, `gauge` and `sCrit` are all fractions of W0.
3. **Collisions are stat formulas, not impulses.**
   - Spin loss is subtracted straight from `s` (`drain / inertia`) instead of coming from a friction impulse at the rims.
   - The two tops don't get equal and opposite impulses (`dvA` and `dvB` are built separately, with `hold` scaling and HIT_CAP). The coursework's Newton's-third-law point is broken on purpose here.
   - The sideways throw `T` comes from "power", not from Coulomb friction bounded by μ·jn.

   A real rim-contact impulse would cover a lot by itself. With **same spin**, the rims race past each other at a slip of 2ωR, so they repel hard. With **opposite spin**, the rims move the same way, slip is small, and spin trades across (spin steal). Shape stats (smash, barrage, deflect) can stay on as modifiers to μ, to restitution and to where the impulse lands, rather than as the whole model.
4. **Restitution is one constant (0.3).** The materials paper suggests it should depend on what meets: metal on metal is lively, and rubber rings or pads (Eclipse absorb) soak up the hit.
5. **Every stadium floor has the same friction.** A per-stadium floor μ multiplier (smooth or textured) would favour stamina or attack, as paper 1 describes.
6. **Telemetry could teach the physics.** Practice mode already shows spin, speed and lean. It could also show I, L, rotational KE, and precession rate against spin. The coursework's experiment (spin time against mass and radius at a fixed launch) is what `scripts/tipcmp.mjs` and practice "relaunch the same" already do.

### Checked against the thread

These checks used the physics only (a short script, `orbit.mjs`, kept in the session's scratch space, not in the repo). A top was launched at r = 3 in Classic Bowl, and the average orbital angular momentum was measured after 4 s.

- **Spin sets the orbit direction: yes, the game already does this.** A flat launch with F, RF or SF circles with its spin whatever the aim (Talon, right spin: negative; Serpent, left spin: positive). Ball and Sharp barely orbit. A banked launch aimed *against* the natural direction keeps circling the wrong way for 25 s or more, slowly fading. That may be generous: the thread suggests the edge should turn it round sooner.
- **Already matches:**
  - Edge-riding flats, and the contact as a small dot.
  - WD leaning on its cone's base late in a battle (`skirt`, `skirtLow`).
  - Rim contact with the floor as a big spin loss.
  - The opposite-spin steal and equalisation exists, though as a formula rather than physics.
  - Smash measured from sheer protrusions.
- **Contradicts the thread:**
  - **Wings:** `moveTop` cuts air drag by 8% per wing (`1 - 0.08 * S.wings`), and the thread says the wings' aerodynamic effect is negligible.
  - **Sloped protrusions:** in `shapes.js` a sloped protrusion lowers `smash`, so it lowers attack along with recoil. The thread says slopes keep the attack and shed the recoil.
  - **Air drag:** it is applied straight to ω (`dw = air·ω·dt`), not as a torque divided by I3. Mass and inertia then make no difference to air losses, when a heavier, rim-weighted top should lose less.
- **Missing:**
  - The attacker paying spin for its own hits.
  - Where on each top the hit lands, by height (wheel against track).
  - A fixed-energy launch.
  - Metal Flat; free-spinning track or ring.
  - Disc tracks scraping the floor.

### Updated candidate list (thread items added)

7. **Hits cost the striker.** Take the energy a strike puts into the other top's motion out of the striker's spin, at the striker's rim. This would come out on its own from item 3.
8. **Contact radius by height.** When heights differ a lot, the taller top is struck at its track (a small radius, so little spin lost and little tipping) and the lower top at its rim. Replace the flat `eff` height penalty with a contact radius for each top.
9. **Air drag as a torque on I3,** with wings counted as mass only (or a very small effect).
10. **Sloped faces:** keep smash power and reduce recoil (`recoil ∝ sheer`, not just `smash`).
11. **Content ideas, optional:** a Metal Flat tip (flat geometry, low μ); a free-spinning ring track that takes rim contact at low friction; disc tracks that scrape the floor on low tips.

## Suggested order

1. **Inertia from the parts (1) together with air drag as a torque (9).** Low risk, and both change how mass and inertia matter.
2. **Rim contact as an impulse (3), with the striker paying (7), the contact radius by height (8) and restitution by material (4).** This is the biggest change in feel.
3. **The fixed-energy launch (2).** The thread now backs it directly. It is the biggest balance shift, so put it behind a toggle.

Check every step with `npm run sim` and `scripts/quickbal.mjs` against `main`'s numbers.

## Step 1 results (spin inertia from the parts, air drag as a torque)

`npm run sim 8`: every rival against every other, 8 rounds a pair, in all five stadiums, 2,240 rounds per run. That is 56 rounds per rival per stadium, so a win rate moves by about ±7 points from chance alone.

| Rival (build) | Win % main → beta, by stadium (classic, cyclone, well, mesa, crater) | Solo life main → beta (classic) |
| --- | --- | --- |
| kestrel (Talon W105 F, 47 g) | 45→35, 34→20, 35→25, 36→44, 47→42 | 45 s → 34 s |
| riptide (Hornet C145 RF, 47 g) | 44→49, 44→44, 32→36, 29→25, 25→21 | 25 s → 25 s |
| drift (Orbit H145 S, 43 g, rim-weighted) | 44→41, 54→51, 42→42, 63→67, 60→62 | 89 s → 86 s |
| citadel (Bulwark BD145 WD, 55 g) | 78→84, 91→87, 92→94, 77→75, 83→78 | 78 s → 78 s |
| others | within chance | within ±5 s |

Median round 28.0 s → 25.9 s. Ring-outs and outspins come out in the same proportions.

**The one real change is Kestrel.** It loses about a quarter of its solo spin and about 10 points of win rate in three stadiums. Its wings no longer cut air drag, and at 47 g it is one of the lightest tops, so the air now costs it more. That is the physics the sources describe: wings are only weight, and light tops lose more to the air. But it leaves an already middling campaign rival weaker. To decide: accept it, or give Kestrel a build that suits the new physics (a heavier ring or a different track).

## Round tips loop round the bowl (from a real battle video)

**What the video shows.** The reference is a screen recording of a real match: Rock Leone 145WB (teal) against Earth Eagle (purple, normally on 145WD). Both tops were tracked by colour at 10 frames a second, with distances given as a share of the stadium's inner floor circle.
- Earth Eagle circled the same way for the whole battle, at 0.1–0.26 rev/s, and spiralled in only slowly: from about 0.7 of the radius out to about 0.25 over roughly 60 s.
- Rock Leone wandered 0.2–0.35 of the radius out, at 0.2–0.7 radii a second.
- Neither one parked in the centre while it had spin.

**What `main` does.** Every ball and point tip, launched with sideways speed, sat at r ≈ 0 within about 10 s. Only flats kept circling.

**Why** (traced in the sim):
- **Not enough drive.** A round tip is pushed along by its spinning contact whenever that contact sits off the axis, because of a lean or the bowl's slope under it. The game's tops spin about 3–6 times slower for their size than real ones, so that push came out far too weak.
- **Points were held by friction.** Defense's sliding friction (about 0.25) beat the bowl's slope (about 0.18 at mid-radius), so it crept straight in.
- **Points stood up too fast.** The explicit rise stood points upright in under a second, so there was never a lean for precession to turn into loops.

**Change** (commit 84133e4):
- `TIP_SURF = 6`: at a ball or point contact, friction feels the tip's surface moving at a real top's speed. This drives the rolling and softens friction against sliding across the patch (Contensou). Flats keep their own tuned edge drive.
- Points get `skate: 0.3`, which applies to sideways sliding only. Their spin still scrubs at full friction.
- Points get a rise of 15% of the old value.
- Free Sharp is marked `free`: its point spins in its casing, so the spin can't roll it along. It parks in the centre, like the real part.
- Point tips' `spinDrag` is raised so their solo spin times stay close to `main`'s (Sharp on T230 still runs about 14 s longer, because it no longer topples late).

**Movement now.** Ball circles at about 0.3 rev/s and spirals in over 30–40 s. Points loop tighter and slower and settle after about 20 s. In a Wide Ball against Wide Defense duel, both move about three times as fast as on `main` and stay 0.1–0.3 of the radius out for the first 30 s.

**Still off from the video:**
- Here Wide Ball swings widest. In the video it stays near the centre and the Wide Defense top roams wide.
- Changing Wide Ball's rise moves its spread up and down with no clear trend, so this needs a better model of the ball contact, not a number.

**Balance** (`npm run sim 8`, against step 1). This is a big shift toward attack:

| | step 1 | round tips |
| --- | --- | --- |
| Monolith (Rampart T100 WB) | 38–50% | 8–25% |
| Drift (Orbit H145 S) | 41–67% | 16–60% |
| Kestrel, Umbra, Anvil | | up 10–25 points |
| Ring-outs, Cyclone Ridge | 46 | 154 |
| Median round | 25.9 s | 20.6 s |

Defense and stamina tops now travel, so attackers find them, and they get knocked out more. Either the defense rivals need retuning, or `TIP_SURF` should come down (3–4) for a middle ground.

### Fix: Wide Ball spiralled outward (commit 900c087)

In this bowl, a round tip's rolling push is a fixed share of the speed a circle needs, the same at every radius. Above 1 the top climbs outward; below 1 it spirals in. At `TIP_SURF = 6`, Wide Ball's share was about 2.4, so it climbed.

The factor is now split in two:
- `TIP_SURF = 3.5` for the push, which keeps even Wide Ball just under 1.
- `TIP_PATCH_SURF = 8` for the patch's softening of sliding friction.

Every round tip now spirals in after a normal launch. Wide Ball goes 0.19 → 0.16 → 0.11 → 0.03 of the radius over 30 s, Ball loops at about 0.2 for 15 s, and points take 10–20 s. A hard, fully banked launch still swings a ball tip out for its first few seconds while it leans. A quicker rise would stop that but more than halves its spin, so I left it.

Ball and Wide Ball now lean 8–15° late in their spin, against about 1° on `main`, and lose spin faster as a result. Lower spin drag (Ball 0.0022, Wide Ball 0.002) makes up part of it. Solo spin times: Ball 52–59 s (`main` 55–65 s), Wide Ball 45–50 s (`main` 56–67 s).

**Balance** (`npm run sim 8`):

| Rival | step 1 | round tips (6x) | split factors |
| --- | --- | --- | --- |
| Monolith (Rampart T100 WB) | 38–50% | 8–25% | 29–44% |
| Drift (Orbit H145 S) | 41–67% | 16–60% | **10–48%** |
| Anvil (Bulwark D125 B) | 37–54% | 46–66% | 56–72% |
| Ring-outs, Classic / Cyclone | 85 / 46 | 114 / 154 | 116 / 91 |

Median round: 25.9 s at step 1, 20.6 s in both later versions.

Monolith mostly recovers. **Drift is now the weak one.** Its Sharp tip skates (`skate: 0.3`), so hits shove it further, and its solo spin is 77 s against 86 s at step 1. The next knob to try is less skate for the Sharp family (0.5–0.6).

## Step 2 (in progress): rim contacts as real impulses

`collideImpulse` in `src/physics.js`, switched with `COLLIDE` (`setCollide('impulse')`, or the `COLLIDE=impulse` environment variable for the sims). The game still defaults to the old `'stat'` model while this is tuned.

**What it does:**
- **Real outlines.** Each wheel's outline (`rimR`) turns at the top's true spin (`rimPhase`). Two tops touch where the outlines overlap along the line between them. When the tracks differ in height by more than 30 mm, the lower wheel meets the taller top's track instead: a small radius, or a disc, boost disc, claws or wings at their own radius.
- **Face angles.** The contact normal is tilted by the slopes of the faces that meet (capped at 1.1 rad, read over 0.03 rad). A sheer leading face turns the rims racing past each other into a shove; a trailing ramp lets the other top slide.
- **One impulse.** A single equal-and-opposite impulse with restitution `RIM_E` (0.35, lower with rubber), plus Coulomb friction `RIM_FRICTION` (0.25, higher with rubber) between the rim surfaces. It's applied in 3D at the height the rims meet: speed, spin, and the tilt through `knock()`. So the striker pays spin for its hits, same-spin rims both lose spin, and opposite-spin rims trade it, with no separate steal formula.
- **`RIM_SURF = 6`.** The rims' surfaces move at a real top's speed, and the spin a touch gives or takes is measured against that real spin. Without it, one hard hit cost about half a top's spin.
- **`RIM_STRIKE = 0.03`.** Only this share of that surface speed along the normal becomes a shove: real rims flex, and faces only clip each other. 0.15 gave speed changes of 9–17 and the attacker flew out on its first touch. At 0.03 the hard hits match the old model: 36 per 6 rounds at 1.6–4.7, against the old 38 at 1.6–4.8, Kestrel against Monolith.

**Results** (Classic Bowl, every pairing, 4 rounds each):

| | Old model | Impulses |
| --- | --- | --- |
| Ring-outs | 58 | 1–10 |
| Average round | 21 s | 31–35 s |
| Attackers (Kestrel, Riptide, Vortex) | 46%, 48%, 82% | 11–20%, 11–20%, 27–38% |
| Citadel | 66% | 95–100% |

Weakening the defender's floor grip (`RIM_HOLD` 0.45 → 0.1) and raising `RIM_STRIKE` to 0.06 changed little.

**Why.** In the old model, hit power comes from the striker: attack rating, weight, smash and spin. With impulses, it comes only from closing speed and face angles. That makes the attack ratings on wheels, rings and tracks do nothing, and takes most of the attackers' punch away. Pure physics alone doesn't keep the game's attack/defense/stamina identity, so this needs a design decision before more tuning.

## Video 2: a rubber-flat attacker against a Wide Defense defender (Galaxy Pegasis W105R2F vs Earth Aquila 145WD)

**What the video shows.** It's a low side view, with several rounds cut together. Frames at 10 fps, read around the clashes:
- **The attacker** (low W105 track, rubber flat tip with right-hand curves) races along the outer bowl, cuts in and strikes from below. It's thrown back to the far wall about 0.2 s after a hit, and about 0.2 s after that it's racing along the wall again at full speed.
- **Rhythm.** It strikes roughly every 0.6 s, and laps the outer bowl in about 0.6–0.8 s (about 1.3–1.6 laps a second), riding along the wall.
- **The defender** (taller 145 track, Wide Defense tip) sits near the centre and barely tips when struck. It's shoved to the edge and drifts back to the centre in about 0.5 s. After a few hits it's knocked out.

**The wiki** (fandom MediaWiki API; the pages themselves sit behind a bot check):
- **Galaxy:** three main wings, each split into four sub-wings that curve gently up, with gaps between the wings; light, at 29.4 g. The curved-up wings are the upper-attack slope.
- **Earth:** four thick, sloped wings with small gaps, near-round, low recoil, a defense and stamina wheel.
- **Upper attack:** a low part with a ramp reaches under the other top and lifts it. A lifted top's grip on the floor, and so its defense, is gone, so it is easily hit out. It needs the attacker to be lower, and to be spinning faster than the target.
- **Rubber flat (right-hand curved):** faster and more aggressive than a plain rubber flat, with lower stamina.
- **Wide Defense:** easier to push around than Wide Ball (lower friction) but recovers quickly. W105's wings do nothing measurable to the air.

**In the game** (Riptide on Rubber Flat, and Kestrel, against defenders, `scripts`-style probes):
- **Recovery.** Speed comes back at once after a hit, but only because the rebound itself gives speed.
- **Laps.** Flats lap 0.10–0.35 times a second, at about 0.4–0.5 of the radius. They never ride the wall.
- **Hit rate.** One hit every 0.5–1.2 s.

**Why.** In a parabolic bowl a free orbit has the same period at any radius: 2.9 s on screen in Classic Bowl, about 2× a real stadium's. That's on purpose; the physics runs in slow motion for readability. A real rubber flat laps about 2.3× faster than the free orbit, by riding the wall, with the wall supplying the inward force. In the game that would need about 13 units/s, against a wall that throws tops over at an outward 3.2. Raising the flats' cruising cap (1.3 → 3–6), keeping their edge drive on all the time, scaling their rolling limit to a real top's surface speed, and adding rim friction along the wall (the rim grinding round it like a gear on a rack) gave faster flats and hits every 0.5–0.6 s. Alone, they still circled about 0.45 of the radius out at 0.2–0.3 laps a second. Those tests are in a scratch copy, not on the branch.

**What's missing:**
1. **Wall riding.** A spinning rim against the wall should be driven round it and held in, not just bounced. That needs wall friction, and a wall that holds a top pressed against it at speed rather than throwing it over.
2. **Speed scale.** Attackers should lap about 2× the bowl's free orbit. Either the game's time scale for attackers changes, or the stadiums do (steeper outer walls, or a ridge that holds them in).
3. **Upper attack.** Fusion wheel outlines are flat, a radius at each angle, with no vertical slope. A wheel needs a field for how its striking faces ramp up (Galaxy's sub-wings curve up). A lower striker with an upward ramp should lift the target. A lifted top loses its grip on the floor, and with it its defense, until it lands. Part values for this belong to the better_aesthetic branch; the physics hook would live here.

## Pure physics, upper attack, real speed (your decisions: pure physics, flats as fast as real, a real stadium, an upper-attack hook)

- **Pure physics is the default** (`COLLIDE = 'impulse'`). Part balance now comes from outlines, weight, height and the new `upper` field. `atk` and `sta` no longer affect fights. What the physics reads, and the parts it needs, are in `docs/handoff_better_aesthetics.md`, for the better_aesthetics branch.
- **Upper attack** (`upper` on a wheel or mode, 0..1). Track heights are tenths of a mm. A wheel up to 9 mm lower (full effect from 4 mm lower) turns that share of each shove into lift, and a top lifted off the floor has no grip or defense. Test: a low Talon W105 RF against a tall Rampart H145 WD defender, 16 rounds each. With `upper` 0 the attacker won 0/16. With `upper` 0.6 it won 7/16, with 9 ring-outs, and the defender spent 44% of its spin airborne (21% without). The wheel-passes-under threshold is now about a wheel's thickness (9 mm), where it was 3 mm.
- **Pro Stadium** (`id: 'pro'`): `h = 0.004 r² + 0.000285 r⁵ + ridge`. It has a near-flat centre (a free loop there takes about 4 s at real time scale, as the stamina tops in video 1 wander) and a floor curving up into the outer wall, where a free lap takes 0.66–1.0 s (the rubber flat in video 2 laps in 0.6–0.8 s). A raised ridge at r = 4.8 dips just beyond itself, so it holds tops in. Three pockets.
- **Real-speed flats: tried, not on by default.** The work is saved as `docs/experiments/real_speed_flats.patch`:
  - `TIME_SCALE` 2 → 4, so gravity pulls at real strength in screen time.
  - The flat's edge as a wheel: it rolls the top square to where it touches the floor, in the spin's sense, toward its rolling speed at a real top's spin, as hard as its grip allows (`FLAT_GRIP` 3), and capped at about a 0.7 s lap (`FLAT_TOP`).
  - A tyre-like sideways grip.
  - Rim friction against the wall (0.3), so a spinning rim is driven round it.

  In Pro Stadium the rubber flat lapped 1.06–1.29 times a second about 0.6–0.77 of the radius out, and hit a defender about every 0.69 s, which matches video 2. But in 12 s solo runs it left the stadium 2–3 times in 10. In the parabolic stadiums a real-speed flat climbs straight out within about a second: no existing bowl can hold a top circling at that speed. Real stadiums hold attackers with a curved outer wall. So real speed needs every stadium reshaped toward a real profile, or a wall that holds a rim riding along it.

**Balance of the committed build** (pure physics with the upper hook, before any part changes; `qb.mjs`, every pairing, 4 rounds each, 224 rounds per stadium):

| Stadium | Kestrel | Umbra | Riptide | Drift | Anvil | Monolith | Citadel | Vortex | Ring-outs | Average round |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Classic Bowl | 23% | 50% | 13% | 30% | 79% | 73% | 98% | 34% | 6 | 34 s |
| Pro Stadium | 20% | 25% | 11% | 88% | 75% | 52% | 89% | 39% | 0 | 39 s |

No wheel has an `upper` value yet, and attackers need outline, height and `upper` to win. That's part design for the better_aesthetics branch (see the handoff file).

## Real-speed flats in every stadium (option 1): attempted, saved, not on

Saved as `docs/experiments/real_speed_all_stadiums.patch`. It applies on top of commit cbf9aa2 and includes `real_speed_flats.patch`.

**What it does:**
- **Every walled stadium** gets the steep outer curve of a real stadium (`WALL(r) = 0.000285 r⁵`) on top of its own centre and features. A free lap near the rim then takes 0.64–0.75 s at real time scale. Open Mesa gets only a soft lip (1.1 s), so it stays the stadium where a reckless flat flies out.
- **The real-speed physics** from the earlier patch: `TIME_SCALE` 4, the flat's edge as a wheel with tyre-like sideways grip, and rim friction along the wall.
- **Temporary dials:** `FLAT_TOP` (top speed), `FRISE` (how hard a flat squares up to the floor), `WALL_F` (wall friction), `DRIVE_PAY` (how much spin the drive costs).

**What was found:**
1. **Too steep to ride.** A real-speed flat climbs to where the outer curve is 42–53° steep. But a top's wheel rim touches the floor once it leans about 39° relative to it. A gyroscope stays upright, so its rim scrapes there, its spin collapses within a second, and it falls.
2. **Two spin drains were too strong:**
   - Wall friction applied on every physics step while a top presses on the wall: about 0.3 of spin in 0.25 s.
   - The drive paying for its speed out of the game's slow spin, rather than out of a real top's spin (as rim hits now do, `RIM_SURF`). It should be divided by the surface-speed factor (`DRIVE_PAY` 3.5).

   With wall friction off and the drive's cost divided by 3.5, spin held: 0.92 → 0.80 over 1.5 s, against 0.83 → 0.22 before.
3. **Still chaotic.** The best settings gave the rubber flat 1.26–1.31 laps a second in Classic Bowl, matching video 2. But the same settings gave 0–0.45 in other stadiums, with 1–3 self-knock-outs in 5 runs. Plain Flat often stalled leaning into the wall. In a rubber flat against a Wide Defense defender, the attacker won 0–1 of 8 everywhere.

**What a robust version needs** (a dedicated piece of work, not a tuning pass):
- **Lean into the wall.** A flat racing round a steep curve has to lean outward with the floor, the way a real one banks, so its rim clears the floor. Today only a weak "square up to the floor" torque does this.
- **Wall riding without scraping.** A rim against the wall is driven along it and held in at a sustainable spin cost.
- **AI launches planned for real speeds:** where to stand and how hard to bank, so rivals don't knock themselves out.
- **Collisions retuned at real time scale** (`RIM_STRIKE`, `RIM_HOLD`), then balance, together with the parts branch's `upper` values.

## Plan A (real speed everywhere): progress

Work in progress, committed on `beta_physics`. The phone link stays on the last stable build until steps 3 and 4 are done.

**Step 1, stadiums a rider can ride (done):**
- Every walled stadium's outer curve (`WALL` in `content/stadiums.js`) eases up to about 33° near the rim and stays there, instead of steepening to 60°. Gravity Well uses the same curve. Open Mesa keeps a soft lip.
- `hop` values are scaled to real speeds (about 2.5×), so a wall only goes over at real impact speeds.
- Pockets are ramps: a top needs `POCKET_V` (3) of outward speed to leave through one, and one riding round past it is held in.

**Step 2, flats racing and wall riding (largely done in Classic, Crater and Well; Pro, Regulation and Cyclone still trip on their ridges):**
- **The cause of the flats dying,** found by measuring each spin loss. The floor contact treated a rolling flat's edge as sliding, and its friction at the tip tripped the top over (12° → 43° of lean in 0.4 s). Then the rim slammed the floor and took about 0.5 of the spin. The floor contact now counts a flat edge's rolling surface speed (`TIP_SURF`), as it does for round tips. Flats now ride upright (3–8°) round the wall at a steady speed, with no rim scraping.
- **Spin costs measured against a real top's spin:** the drive (÷ `TIP_SURF`) and wall impacts (÷ `RIM_SURF`).
- **Wall riding:** slow contacts (`WALL_RIDE` 3) hold a top against the wall instead of bouncing it. Wall friction is down to 0.02; it was mostly drain once the edge does the rolling.
- **Top speed** `FLAT_TOP` 8.
- **Classic Bowl, solo:** rubber flat laps about 0.8 times a second (a lap in about 1.25 s; video 2: 0.6–0.8 s) and spins 22–24 s. Plain Flat laps about 0.85 times a second and spins 15–16 s. Neither leaves.

**Still to do:**
- **Ridged stadiums** (Pro, Regulation, Cyclone): flats bump the ridge and stall (0.1–0.4 laps a second).
- **Flat stamina:** 15–24 s solo, against 47–61 s on `main`. Over 12 s the losses are floor scrub 0.19–0.27, wall impacts 0.11–0.17, wall friction 0.11–0.17 (now cut) and air 0.11–0.13. Plain Flat runs out before the rubber flat, which shouldn't happen.
- **Step 3: AI launches at real speed.** Rivals' attack launches cross the bowl in about 0.5 s.
- **Step 4: collisions retuned at real time** (`RIM_STRIKE`, `RIM_HOLD`), then balance with the parts branch's `upper` values.

**Dials left to tune** (environment variables for the sims; since the move to `src/tuning.js` every value is overridable by its own name, and `WALL_F`, `FRISE`, `FLAT_ROLLC`, `RIMSCRAPE_K` became `WALL_FRICTION`, `FLAT_RISE`, `FLAT_ROLL`, `RIM_SCRAPE`; see docs/physics/07-tuning.md): `FLAT_GRIP`, `FLAT_TOP`, `FLAT_SIDE`, `FRISE`, `WALL_F`, `WALL_RIDE`, `POCKET_V`, `WALL_S` (stadiums), `RIM_SURF`, `RIM_STRIKE`, `RIM_HOLD`, `RIMSCRAPE_K`, `FLAT_ROLLC=0` (turns off the floor contact's rolling for flats).

## After v1.3: launch-dependent flats and collision feel (your requests)

**What you asked:** flats should flower or orbit depending on the launch, losing spin gradually; heavier tops recoil less; rubber tips recoil less; ball tips keep their balance; tall tops lose it more; a wheel that hits the other's plastic part, missing its metal wheel, makes no smash and little recoil.

**Flats** (commit 72a50e1, then Semi-Flat in fddee8a):
- **Why every launch flowered in v1.3:** a flat's lean relative to the floor converged to 10–22° within a second whatever the bank, and a 13–17° nutation never died. The tip's friction was tipping a gyroscope several times weaker than a real top's.
- **The fix:**
  - the edge friction's tipping torque is divided by `TIP_GYRO` (= `TIP_SURF`, less for a narrow face);
  - flats' nutation is damped (`NUT_DAMP`) without adding spin;
  - the spin edge friction takes is measured against a real top's, as the drive's is;
  - the flat face eases sliding at real speed.
- **Result (Classic Bowl, `scripts/physics/flatpath.mjs`):**

  | Launch | Pattern | Centre | Outer ring |
  | --- | --- | --- | --- |
  | Upright | Orbit: circles the centre, spiralling slowly in | 0–5% | 74–98% |
  | Fully banked | Flower: petals through the centre, about 15 passes per 10 s | 15% | |

  Spin falls gradually (worst 0.25 s drop 0.01–0.02). Solo spin times are as in v1.3 (Classic: Flat 24–36 s, Rubber Flat 18–22 s); Pro is steadier than v1.3.
- **Round tips and points** are unchanged.

**Collisions** (commit fddee8a, `scripts/physics/recoil.mjs`), one strike at 2.2 R/s:

| Case | Before | After |
| --- | --- | --- |
| Speed given to a heavy target / a light one | 1.29 / 1.87 | 1.34 / 1.87 (the lighter is moved more; this already worked) |
| Rubber Flat target / Flat target | 1.57 / 1.69 | 1.37 / 1.69 |
| Tall ball top (H145) staggered by a side hit | 75% | 0% |
| Tall top against tall top (H145 flats): target tilt | 4° | 7° (short pair: 3°) |
| Wheel under a tall top, meeting its track: target moved / staggered | 0.45, 100% | 0.17, 0% |

**Balance** (`typematrix.mjs 3`): Classic Bowl improved: the triangle holds, balance types do well in two of three, and rivals range 26–79% (v1.3: 18–87%). The Pro Stadium is mixed; see docs/physics/06.

## Flats over their whole life (your request: not the flower all the time; they slow down; the launch decides flower or ellipse)

- **Main is still v1.3,** already merged here. The previous step made the launch decide the pattern, but only for 6–9 s: at about half spin, upright orbits broke into petals (`scripts/physics/lifepath.mjs`, a new whole-life view).
- **Cause:** righting toward the floor's normal left an orbiting flat leaning about 12° into the bowl. Once it slowed into the flat middle, that lean reversed its edge's drive.
- **Fix (all in `src/tuning.js`):**
  - flats right toward plumb, at 8× their tip's `rise` (`FLAT_RISE`, `FLAT_RISE_PLUMB`);
  - the rolling cap falls with the spin below 90% (`FLAT_TOP_S`), so flats slow down and their orbits shrink;
  - grippier faces get more gyroscopic stiffness (`TIP_GYRO_MU`); Rubber Flat curled and reversed its orbit without it;
  - flat scrub doubled (`FLAT_SCRUB`) to keep solo lives as in v1.3 (slowing down saved spin).
- **Result, Classic Bowl:**

  | Flat | Upright launch | Banked launch |
  | --- | --- | --- |
  | Flat | Ellipses all life, speed 5.3 → 1.0 R/s | Petals about 12 s, then ellipses |
  | Rubber Flat | Rides the wall first (1.15 laps a second), then ellipses | Petals 4–8 s, then ellipses |

  Lives: Flat 28–31 s, Rubber Flat 22–23 s. Every flat is healthy in the Pro Stadium.
- **Cost:** attack lost some punch. Balance types beat attack 94% in Classic (v1.3 100%, the previous step 70%). Details and what else was tried: docs/physics/06, lessons 25–28, and 07.
