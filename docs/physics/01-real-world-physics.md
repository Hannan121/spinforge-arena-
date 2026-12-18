# 01. How real tops behave: what the sources say

This is the real-world knowledge the game's physics is built on, sorted by topic. Each claim names its source and how far to trust it. The sources are references, not the last word: where one is wrong, it says so.

## The sources

| Tag | Source | Trust |
| --- | --- | --- |
| **P1** | "Beyblade physics" compilation (angular momentum, angular dynamics, energy and friction, materials, gyroscopics). A short text repeated many times over | Sound textbook physics, little detail |
| **P2** | PHY310 coursework report, "Beyblades and the physics behind" (school level) | Basic. It calls the inward force "centrifugal", and one sum writes "12 cm" for 1.7 cm |
| **WBO** | World Beyblade Organization forum, "The Physics of Beyblades" (community.worldbeyblade.org/t/4382, 2015–16, 46 posts) | Experienced competitive players. Most reliable: Cake, Angry_Face, Kai-V. Some answers from young players are muddled; the thread corrects them |
| **WIKI** | Beyblade fandom wiki: parts pages and "Upper Attack". Read through its MediaWiki API, since the pages sit behind a bot check | Good for part descriptions and competitive consensus |
| **V1** | Video 1: Rock Leone 145WB against Earth Eagle 145WD, overhead | Measured (see 02) |
| **V2** | Video 2: Galaxy Pegasis W105R²F against Earth Aquila 145WD, side view | Measured (see 02) |

## 1. Spin, angular momentum and inertia

- **L = Iω** (P1, P2). Angular momentum is what makes a top hard to stop or tip over. More of it means more stamina and more stability.
- **I = Σ k·m·r²** (P1). A disc is I = ½mr². Weight far from the axis raises I much more than the same weight near it.
  - Heavy metal at the rim gives a big I without much extra mass: the "flywheel effect" (P1, WBO Kai-V).
  - The best stamina wheels carry about 95% of their mass in an outer metal ring on a 2 g plastic core (WBO Angry_Face).
- **Where weight goes matters as much as how much** (WBO Cake):
  - A metal face bolt adds mass at the axis. That helps attack and defense (more mass to resist knockback) but not stamina.
  - Winged tracks do nothing measurable to the air; their wings only add weight (WBO Cake; WIKI on W105: "the effect is barely noticeable").
- **Heavier tops lose less to hits,** both in knockback and in spin lost or equalised (WBO Cake). But heavier also means more floor friction, so spin time alone can suffer (WBO Dracomageat). In battle the weight wins.
- **Energy:** KE = ½Iω² is stored in the spin. Attack types turn part of it into linear momentum when they hit (P1).
- **The launch gives a fixed energy, not a fixed spin rate** (WBO Cake: "lower rotational inertia with the same launch energy will result in a higher-speed launch"). Light, inward-weighted tops reach a higher RPM. Heavy, rim-weighted ones spin slower but carry more L. A longer ripcord means more energy. P2 frames the launch as torque × lever arm through τ = Iα (150 N on a 1.7 cm arm, about 2.55 N·m).

## 2. Friction, tips and stamina

- **Tip friction is the main spin loss** (P1, P2). The torque is τ = μ·N·r, where r is the radius of the contact. Air drag is the other loss (P2).
- **Materials** (WBO Cake, StormPyxis):
  - **Rubber:** high friction. Grip, defense and attack, poor stamina.
  - **Plastic:** in between.
  - **Metal:** low friction. Slides around, loses little spin.
  - Surface treatment and wear change friction over time (P1; WIKI: a new R²F is "too fast and hard to control" until worn in).
- **Tip shapes:**
  - **Flat:** fast, aggressive movement. A flat's edge acts as a small wheel that rolls the top along: the top is "mostly always upright", and the tip's rim rides its edge (WBO Kai-V, Cake). Super-wide flats burn their stamina (WBO Cake).
  - **Sharp:** wastes almost nothing while upright, but has nothing to lean on late in a battle, so it falls early (WBO Cake).
  - **Wide and pointed** (the Defense / Wide Defense cone) is best for stamina. It has low friction early, and the cone's base is a ring to lean on as the spin fades (WBO Cake, correcting a younger poster's "wide or sharp").
    - Wide Defense outlasts Defense and can spin at lower spin rates, but rights itself more slowly once leaning (WIKI).
    - Its point slides, so it's easier to push around than Wide Ball, but it recovers quickly (WIKI).
  - **Ball:** balanced. It recovers well and has more area to recover with (WBO StormPyxis).
  - **Rubber flats, including the six-curve R²F:** the fastest and most aggressive, with low stamina. R²F is "much lower than RF" in stamina (WIKI).
  - **Metal Flat:** the "tornado staller". It moves like a flat but slides on low-friction metal, and circles the bowl held in by the stadium's ridge (WBO Cake).
- **Even a ball touches the floor at a small dot** (WBO Kai-V).
- **The end of a spin** (WBO Cake, P2):
  - As spin falls, the top precesses more and more, until some part of its perimeter touches the floor.
  - That contact's friction at a large radius stops it fast.
  - A smooth ring at a smaller radius (a cone base, a wide smooth track) takes that contact with less torque and adds seconds.
- **Free-spinning parts** (bearing tracks, free-spinning tips) give a low-friction cushion at the very end. Spin stealers rely on them (WBO Cake).
- **Tracks:** a heavy disc track (BD145) scrapes the floor unless the tip is taller (WBO Cake).

## 3. Gyroscopic stability, precession and rising

- **Gyroscopic stability** keeps a fast top upright. It resists tilting in proportion to its angular momentum (P1, P2).
- **Precession:** a torque makes a spinning top's axis move at right angles to it (P1). Gravity's torque on a leaning top swings the lean round instead of tipping it over.
- **Precession speeds up as spin falls,** until the top "bobs up and down and stops" (P2, P1). The circling and wobbling at the end of a battle is this (P1).
- **Stability rises with both spin rate and I** (P1).
- **Rising** (standard top physics, behind WBO's "tips that recover"): friction at a spinning tip slipping on the floor makes a torque that stands the top up. Fine, round tips do it best. It fades as spin dies.

## 4. Motion in the bowl

- **The bowl's slope pulls a top toward the centre,** the centripetal force (P2, mislabelled "centrifugal" there). A top with sideways speed orbits instead of falling straight in. Friction drains the orbit, so it spirals in.
- **Spin direction sets which way a flat circles the bowl,** because the edge rolls it (WBO Cake). Banking the launch changes which part of the edge touches, and so the direction of travel.
- **Same spin or opposite spin** (WBO Cake):
  - Same-spin attackers circle the same way, so they meet at low relative speed. That's "mobile defense": minimising impacts by matching speed.
  - Opposite spins circle opposite ways and meet head-on, at much higher relative speed.
- **Real round tips and points don't park in the centre** while they have spin (V1). They wander and loop in slow flower patterns (V1: 0.1–0.26 rev/s), spiralling in slowly.
- **Real rubber flats race round the outer bowl,** riding along the wall, and lap about 1.3–1.6 times a second (V2). They're back up to full speed about 0.2–0.4 s after a hit (V2).
- **Stadium shape.** Real stadiums have a near-flat centre and a floor that curves up to the wall, with a raised "tornado ridge" that holds tops in (WBO Cake). Because the floor is not a parabola, an orbit there turns a little each lap and traces petals. It's the same effect as a planet's orbit precessing.
- **Floor surface:** a smooth floor favours stamina types, a textured one attack types (P1).

## 5. Collisions

- **Newton's third law:** both tops get the same force when they hit, whatever their sizes (P2). So **hitting costs the attacker too.** Attack types lose a lot of energy on each hit, turning it into knockback. If a defender survives the first few seconds, the attacker has nothing left (WBO Cake).
- **Angular momentum is conserved** apart from outside torques (P1). An angular impulse can knock an opponent off balance or redirect it.
- **Elastic or inelastic** depending on material and angle (P1). Rubber soaks hits up; metal on metal is lively.
- **Shape decides the hit** (WBO Cake, WIKI):
  - **Rounder rims** give less recoil. A near-round wheel with small gaps "behaves like any wheel with no spaces: minimal recoil" (WIKI, Earth).
  - **Square, sheer protrusions** give a strong attack and strong recoil. Wyvang and Variares are the WBO's examples.
  - **Sloped protrusions** give a strong attack with less recoil: they act as ramps that deflect force outward.
  - **Covered smash points** (wings curving into their own gaps) weaken attack (WIKI, Galaxy).
- **Where the hit lands matters** (WBO Cake, Angry_Face):
  - A contact far from the axis has far more effect, because the surface there moves faster and the lever is longer.
  - A low top's wheel grinding only a tall top's plastic track is hit at its own rim, while the tall top is hit near its axis. So low-track stamina loses to 230-height stamina.
  - A 145 destabilises a 230 and wins.
- **Height classes** (WBO Angry_Face): low (85–125), mid (130–160 and 4D bottoms), high (165–230). Track numbers are height in tenths of a millimetre.
- **Upper attack** (WIKI "Upper Attack"):
  - A part with a ramp-like slope reaches under the other top and lifts it off the floor.
  - A lifted top has no grip, so "its defense is effectively nil", and it's easily knocked out.
  - The attacker must be lower and spinning faster than the target.
  - Galaxy's wings, each four sub-wings curving up, do it (WIKI Galaxy, V2).
  - Destabilisers use a weak form of it.
- **Opposite-spin contact** (WBO Kai-V, Angry_Face):
  - The rims move the same way where they touch, so they don't grind. Spin equalises: it flows from the faster to the slower.
  - Rubber, or a design that unsettles the other top, steals spin outright. Players sometimes launch softer to steal from the start.
  - Winners in opposite-spin stamina battles: efficient absorption, a low centre of gravity, and precessing at very low spin.
- **Same-spin contact:** the rims race past each other at about 2ωR, so they grind, repel and both lose spin.

## 6. Disagreements and corrections in the sources

- "Recoil = 1 / (m·v / area)" (WBO FlameCapricorn) is not physics. Ignore it.
- "A wide tip OR a sharp tip for stamina" (WBO 1234beyblade) is corrected by Cake: wide AND pointed.
- "Beyblades don't have that many axes of rotation", dismissing precession (WBO Kai-V), is wrong. Precession is central to late-battle behaviour (P1, P2, V1).
- P2 calls the inward force "centrifugal". It's centripetal, supplied by the slope.
- Real stadium speeds are much faster than earlier versions of the game showed. The game used to run gravity at a quarter of its real strength in screen time; it now runs at real time (see 03).
