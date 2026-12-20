# Handoff to the better_aesthetics branch: designing parts for the pure-physics model

> The full, current reference for what each part field does physically is [docs/physics/04-parts-and-stadiums.md](physics/04-parts-and-stadiums.md).
>
> **Since v1.3 (beta_physics):** every physics tuning value moved from `src/physics.js` to `src/tuning.js` ([docs/physics/07-tuning.md](physics/07-tuning.md)); if your branch edits constants at the top of `physics.js`, make the edit in `tuning.js` instead when merging. Part fields that now matter more: a flat tip's face radius `r` (a narrower face than Flat's 0.07 gets less gyroscopic stiffening: it acts part point), a tip's `mu` (above 0.5 it holds the floor in a hit, so rubber is thrown less), a ball tip (`kind: 'ball'`) feels half of every knock, and track height (`l`) levers a top over in hits. Flats now run ellipses for their whole life when launched upright and the flower for a while when banked, and slow down as their spin goes; a tip's grip (`mu`) also sets how stiff its gyroscope is against its edge's friction (rubber more). Flat stamina is tuned by `FLAT_SCRUB` in `tuning.js`, not per tip. Attack types lose punch as they slow, and the Semi-Flat and Wide Defense balance rivals now beat attack about 94% in Classic Bowl: worth looking at in rival and part design.

From the `beta_physics` branch. You own part design: wheels, tips, tracks, rings and rival builds. `beta_physics` owns the physics. This file says what the physics now reads from a part, so that parts fight the way they look, and lists the parts and values this physics needs. Nothing here has to be copied blindly: the numbers are starting points, to be checked with the scripts at the end.

## 1. What changed in the physics

- **Top-on-top hits are pure physics** (`collideImpulse` in `src/physics.js`, now the default; the older stat model stays as `COLLIDE='stat'` for comparison). A hit is one equal and opposite impulse where the two wheels' real outlines touch, with friction between the rims. Nothing scripts the outcome:
  - **The outline does the work.** Each wheel's outline (`rimR` in `src/shapes.js`, from `shape`/`contacts` or core/frame) turns at the top's real spin. Where it meets the other top, the slope of the faces touching tilts the push. A sheer leading face turns the rims racing past each other into a hard shove (smash). A ramp or a round rim lets the other top glance off.
  - **The striker pays.** The spin that drives a shove comes out of the striker. Same-spin rims both lose spin; opposite-spin rims trade it (spin steal, with no separate formula).
  - **Mass and spin inertia** (from `weight`, `rEff`, `radius`, and every other part's weight at its own radius) set how far each top is thrown and how much spin a touch costs.
- **Height matters, in tenths of a millimetre.** Track `height` is in tenths of a mm (105 = 10.5 mm). Wheels within about 9 mm of each other overlap. Further apart, the lower wheel passes under and meets the taller top's track: a small radius near its axis, or a disc, boost disc, claws or wings at their own radius.
- **New field: upper attack, `upper`** (see 3).
- **Spin inertia from the parts.** A wheel's weight sits toward its rim (`rEff`), a ring at radius about 0.3, and bolt, shaft and tip near the axis. A track's extras (disc, boost, claws, wings) count at their radius. So weight at the rim is a flywheel, and weight on the axis is mass without inertia.
- **Air drag is a torque.** Heavy, rim-weighted tops lose less spin to the air. Track wings add weight out from the shaft but do nothing to the air (the wiki agrees for W105).
- **Round tips and points loop** round the bowl instead of sinking into the centre. Points have new contact fields (see 4).
- **The launch bank has two axes:** left/right of the launch line, or forward/back.
- **New stadiums:** Regulation Dish and Pro Stadium, shaped like a real competition stadium (flat centre, a floor curving up into the outer wall, a ridge, three pockets).

## 2. Which part numbers the physics reads now

| Field | Effect in a fight now |
| --- | --- |
| wheel outline (`shape`, `contacts`, core/frame/modes) | **Everything about the hit**: where it lands, how hard, glance or smash, recoil |
| `weight`, `radius`, `rEff` | Mass and spin inertia: knockback, spin cost per touch, stamina |
| `air` | Spin lost to the air (a torque, so less on heavy, rim-weighted tops) |
| `def` (wheel + ring + track + tip) and tip `kb` | How much a top's grip on the floor takes up a shove (`RIM_HOLD`). None while it is lifted off the floor |
| `steal` | Rubber on the rim: more friction (grips and trades spin) and less bounce |
| **`upper`** (new) | Lift on the other top when this wheel sits lower (see 3) |
| track `height`, `extras` | Where the wheels meet, or whether one passes under to the track and its extras |
| tip `contact` (and `mu`, `kb`, `def`) | Movement, stamina, recovery |
| `atk`, `sta` | **No effect on fights now.** Only the garage shows them. Keep them honest as labels, but they can't balance anything |

So a wheel can no longer be made an attacker by raising `atk`. Its outline, weight and height make it one.

## 3. Upper attack: the new `upper` field

`upper` (0..1, on a wheel or on a 4D mode) is how far the wheel's striking faces ramp upward, like wings whose tips curve up. When this wheel sits lower than the other top's wheel (track height up to 9 mm lower, at full effect from 4 mm lower), that share of each shove lifts the other top. A top lifted off the floor has no grip, and so no defense, until it lands. That's how a low attacker with up-curved wings knocks out a tall defender (fandom wiki, "Upper Attack": a ramp reaches under the other top and lifts it; it needs the attacker lower and spinning faster).

Measured here: a low Talon W105 RF against a tall Rampart H145 WD defender. With `upper` 0 the attacker won 0 of 16, all outspins. With `upper` 0.6 it won 7 of 16, 9 rounds ended in ring-outs, and the defender spent 44% of its spin off the floor (21% without).

Guidelines:
- **0:** faces that stand square (most defense and stamina wheels).
- **0.2–0.35:** a slight upward sweep on the striking faces.
- **0.5–0.7:** wings that clearly curve up toward their tips; an upper-attack wheel.
- Above 0.7 only for a part built for nothing else.
- It only works from below, so it suits low tracks (85–105).

## 4. Parts this physics needs (from the reference videos and the wiki)

These are original designs in the game's own style and names, modelled on how real parts behave:

1. **A light upper-attack wheel**, like Galaxy (fandom: three main wings, each split into four sub-wings that curve gently up, small gaps between the wings, light at 29.4 g against about 40 g for heavy wheels):
   - Outline: three swept wings with small gaps. The leading edges shouldn't be sheer: the wings curve into their gaps, so moderate smash.
   - About 15–25% lighter than Talon, `rEff` about 0.95, `upper` about 0.55.
   - Best on a W105-style track with a rubber flat.
2. **A near-round, low-recoil defense wheel**, like Earth (fandom: four thick, textured wings facing each other on a slight incline, tiny gaps, "minimal recoil"):
   - Outline: nearly round, with four shallow, sloped bumps and small gaps (low depth, high coverage).
   - Weight like Rampart or a bit lighter, `rEff` about 1.0, `upper` 0.
3. **A curved rubber flat tip**, like R²F (fandom: a rubber flat with six right-hand curves; faster and more aggressive than plain rubber flat, much lower stamina, too fast to control when new):
   - `kind: 'flat'`, `mu` about 1.0, `drive` about 0.3 (Rubber Flat is 0.22), `driveTo` about 0.8, `spinDrag` about 0.0055 (Rubber Flat is 0.0042), `couple` 0.13.
4. **Custom point tips in the workshop** (`src/workshop.js`, `tipSpec`; requested by the Patch-setup session) should use the stock points' new contact model, so custom points loop too:
   - Points (a ball contact with radius ≤ 0.02): `rise` about 0.15 × the old value, `skate: 0.3`, and `spinDrag` raised about 1.5× for sharp-like points, about 1.1× for defense-like cones.
   - A free-spinning point gets `free: true` and keeps its old rise.
   - Balls: `rise` 0.35, `spinDrag` about 0.75× the old value.
   - The stock tips in `src/content/tips.js` on `beta_physics` are the reference.

## 5. Outline conventions to keep (important after rebasing onto main)

- `rimR(rim, theta)` runs **the way the rim moves**: a face where the radius **drops** as theta grows is a **leading** face. The pure-physics model reads the outline at the contact with `theta = spin * (worldAngle - rimPhase)` and takes the face slope from the outline's derivative there.
- If `main` now mirrors every outline in `profile()` (`shape(1 - u)`, per the Patch-setup session), check after the rebase that a wheel's leading faces still lead in the physics. The quick test: a smash wheel should land harder hits leading with its sheer faces than with its ramps (see 6).
- Measured ratings (`rimStats`: smash, barrage, smooth) are still computed and shown in the garage, but the pure-physics model doesn't use them. It reads the outline directly.

## 6. How to check a part

- `npm run check`: content is valid, and each wheel's measured ratings.
- `node scripts/quickbal.mjs 4 pro`: every rival against every other in one stadium (Pro Stadium here). Watch win rates and how rounds end.
- `node scripts/tipcmp.mjs <tips>`: tips alone: spin time, low-spin lean, recovery from a lean.
- To try `upper` on any build: create the top, set `top.stats.upper` before `launch`, and compare ring-outs and airborne time (the method in the upper-attack test above).

## 7. Where balance stands under pure physics (for rebalancing)

With the stat model, attackers were strong (Kestrel 46%, Riptide 48%, Vortex 82% in Classic Bowl, about 58 ring-outs per 224 rounds). Under pure physics, before any part changes:
- Attackers fall (about 11–38%), defenders rise (Citadel about 95–100%), ring-outs drop sharply, and rounds run longer.
- Attackers now need outline and height to win: sheer leading faces, low tracks, and `upper` where the wings curve up.
- Fresh numbers for the current build are at the end of `docs/beta_physics.md`.

Still to come from `beta_physics`, which you don't need to wait for:
- **Real-speed flats:** rubber flats lapping the rim in under a second, as in the reference video. The physics for it is in `docs/experiments/real_speed_flats.patch`. It needs stadiums with a real curved outer wall, so it's off for now.
- **Step 3:** a launch that gives every top the same energy.
