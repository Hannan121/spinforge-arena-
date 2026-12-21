# Spinforge physics: what we know and how the game uses it

This folder is the reference for the game's spinning-top physics. It's written for anyone picking the work up, human or agent: what real tops do, what was measured, how the simulation works, how parts and stadiums feed into it, how to test it, and what is still unsolved.

It was compiled from:
- two papers on Beyblade physics
- a forum thread of experienced players
- the fandom parts wiki
- two real battle videos, measured frame by frame
- the code in `src/` as of version 1.3 plus beta_physics
- every experiment run on the `beta_physics` branch

The lab notebook those experiments came from, with every intermediate result, is `docs/beta_physics.md`.

## Read in this order

| File | What it covers |
| --- | --- |
| [01-real-world-physics.md](01-real-world-physics.md) | How real tops and Beyblades behave, from the sources, by topic, with each claim's source and how far to trust it |
| [02-video-measurements.md](02-video-measurements.md) | The two battle videos: what was measured, how, and the calibration targets they give |
| [03-how-the-engine-works.md](03-how-the-engine-works.md) | The simulation step by step: units, the rigid body, tips on the floor, walls, collisions, the end of a spin. Formulas and every constant |
| [04-parts-and-stadiums.md](04-parts-and-stadiums.md) | What each field of a wheel, tip, track and stadium does physically, and how to design parts that fight the way they look |
| [05-testing-and-calibration.md](05-testing-and-calibration.md) | How to measure the physics: the scripts, what each number means, how noisy it is |
| [06-lessons-and-open-problems.md](06-lessons-and-open-problems.md) | What was tried, what failed and why, mistakes worth not repeating, and what is unsolved |
| [07-tuning.md](07-tuning.md) | Every tuning value in `src/tuning.js`: what it does, what moving it does, what it was measured against, which script checks it, and the reference numbers to compare with |

**To change how the physics feels,** edit `src/tuning.js` (every value has a comment), override a value by name for one Node run (`TIP_GYRO=2 node scripts/physics/flatpath.mjs`), or use the hidden developer panel in the game (see [07](07-tuning.md)). Then check with the scripts [07](07-tuning.md) names, and record what you learned in [06](06-lessons-and-open-problems.md).

## The model in one page

- **Each top is a real gyroscope.** It's a symmetric rigid body (mass, spin inertia `I3`, tilt inertia `I1`, centre of mass a height `l` above its tip). Its momentum and angular momentum are integrated at 480 steps per physics second. Precession, nutation, wobbling and falling over all come out of that integration; nothing is scripted.
- **Contacts push back.** Things touch the floor at real points: the tip (a flat face's edge, or a ball or point), a wide skirt (Wide Defense), the wheel's rim when the top leans, and the face bolt when it lies over. Each contact pushes back with a normal impulse and Coulomb friction.
- **Real surface speed.** Real tops spin several times faster for their size than the game's do. The game's spin is kept slow enough to read on screen and to keep the integration stable. So wherever a spinning surface rubs something, friction feels a real top's surface speed, using these factors:

  | Factor | Value | Where it applies |
  | --- | --- | --- |
  | `TIP_SURF` | 3.5 | tips rolling and driving |
  | `TIP_PATCH_SURF` | 8 | the spinning patch softening sliding friction |
  | `RIM_SURF` | 6 | rims rubbing each other or the wall |

  Any spin given or taken there is measured against that real spin. This one idea fixed round tips sinking into the centre, hits costing half a top's spin, and flats tripping over.
- **Flat tips roll like wheels.** The edge touching the floor rolls the top square to its offset from the axis, in the spin's sense. On a slope that offset points uphill, so flats race round the bowl. They grip sideways like a tyre.
- **The launch decides a flat's pattern, and flats slow down.** A real top's gyroscope is several times stiffer than these tops', so a flat keeps the lean it was launched with (`TIP_GYRO`, more for grippy rubber; its nutation dies away: `NUT_DAMP`), and its righting stands it toward plumb (`FLAT_RISE_PLUMB`). Set down upright, it runs ellipses round the centre for its whole life; banked, it runs flower petals through the centre for a while, then the same ellipses. Its edge's rolling speed follows its spin (`FLAT_TOP_S`), so it slows down and its path shrinks inward as it runs down.
- **Round tips and points loop.** A contact sitting off the axis rolls the top along; points skate (low sideways friction) and stand up slowly, so the lean lasts long enough for precession to turn it into loops.
- **Collisions are pure physics.** Every touch between two tops is one equal and opposite impulse where the wheels' real outlines meet, tilted by the slopes of the faces that touch. It has restitution and rim-on-rim friction, and lands at the height the rims meet. The striker pays spin for its hits. Same-spin rims both lose spin; opposite-spin rims trade it. A lower wheel with upward-ramped faces (`upper`) lifts the other top, which loses its grip until it lands.
  - The lighter top is moved more. A grippy (rubber) tip holds the floor and is thrown less. The floor's hold on the tip levers a top over, more for a tall one. Ball tips roll with a knock and rarely stagger. A wheel that passes under and meets the other's plastic track barely moves either top and never smashes.
- **Spin inertia and air drag come from the parts.** Inertia is built from every part's weight at its own radius, and air drag is a torque, so rim-weighted tops keep their spin.
- **The game runs at real time** (`TIME_SCALE` 4). The stadium is about 9–10 tops across, like a real one, and gravity acts as hard in screen time as it does in a real stadium of those proportions. Stadiums curve up to about 33° near the rim and meet a wall a fast top can ride.

## Units

- **Distance:** world units. A top is about 1.2 across (wheel radius about 0.56–0.64); a stadium has radius `R` = 6. One unit is about 3.3 cm of a real stadium.
- **Time:** two clocks.
  - *Clock time* is what the player sees (`world.t`).
  - *Physics time* runs `TIME_SCALE` (4) times faster.

  Velocities, `G` (18) and every per-second constant inside `moveTop` are in physics time. Spin losses that run per second are divided by `TIME_SCALE` (`SPIN_LOSS`), so rounds last the same clock time.
- **Spin:** `s` is spin as a share of `W0` (60 rad/s, a full-power rip in physics time). The gauge the player sees runs from full (`s` about 1.05) to empty at `sCrit`, the spin below which the top can no longer hold itself up.
- **Mass:** `mass = weight / 42`, where weight is in the game's grams (the sum of the parts).
- **Track height:** in tenths of a millimetre. T105 is 10.5 mm, H145 is 14.5 mm. Two wheels overlap if their tracks differ by less than about a wheel's thickness (`UNDER` = 90, 9 mm).

## Where things live

| What | Where |
| --- | --- |
| Rigid body, floor contacts, walls, collisions, judging | `src/physics.js` |
| A build turned into physics numbers (mass, spin inertia `spinI`, ratings, `upper`) | `src/parts.js` (`resolveBuild`, `spinInertia`) |
| Wheel outlines and how they're rated | `src/shapes.js` (`profile`, `rimR`, `rimStats`) |
| Tips' contact geometry | `src/content/tips.js` (`contact`) |
| Stadium floors, walls, pockets | `src/content/stadiums.js` (`h(r)`, `WALL`, `hop`, `pockets`) |
| Rival launches | `src/ai.js` |
| Balance sims | `scripts/sim.mjs`, `scripts/quickbal.mjs`, `scripts/tipcmp.mjs` |
| Physics measurement tools | `scripts/physics/` (see 05) |
| Saved experiments | `docs/experiments/*.patch` |

## Glossary

- **Contensou effect:** a contact patch that is already spinning against the floor resists sliding sideways far less than a still one, because its friction points mostly round the spin. Only the share v / √(v² + u²) opposes sliding at speed v, where u is the patch's own spinning speed.
- **Rising:** friction at a spinning tip that slips on the floor makes a torque that stands the top upright. Fine, round tips do it best.
- **Precession:** gravity's torque on a leaning top turns its lean round instead of tipping it over. It goes faster as the spin falls.
- **sCrit:** the "fast top" limit, `I3·ω > 2√(I1·m·g·l)`. Below it a top can't hold itself up.
- **Stagger:** after a hit throws the axis far over, the tip skips for a moment: less grip, no rising, a small spin drain, and it sags at low spin.
- **Smash, barrage, deflect (smooth):** ratings measured from a wheel's outline. The pure-physics collisions read the outline itself instead; the ratings remain for the garage and the old model.
- **Upper attack:** a lower wheel's upward ramp lifting a taller top.
- **Ring-out:** leaving the stadium, through a pocket or over the wall. It scores 2. Outspin (the other top stops first) scores 1.
