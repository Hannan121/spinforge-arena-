# beta_physics: notes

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

## Suggested order

Start with 1 (inertia from parts), which is low risk and has a clear physical basis. Then 3 (impulse-based rim contact), the biggest change in feel. 2 (launch by impulse or energy) is the biggest balance shift, so do it last, behind a toggle, and check it with `npm run sim` and `scripts/quickbal.mjs` against `main`'s numbers.
