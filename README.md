# Spinforge Arena

A 3D spinning-top battler for the browser. Build a top from five parts, choose where you stand, aim, bank and rip, then fight your way through a campaign of rivals across seven stadiums.

**Play it:** https://patch.gg/play/hisham/spinforge-arena

## What's new in 1.2

A major change to how the game plays, combining the better_asthetics part designs with the beta_physics physics:
- **Pure-physics collisions.** Every touch between two tops is one equal and opposite impulse where the wheels' real outlines meet. Face slopes, weight, spin inertia and height decide hits; nothing is scripted from ratings.
- **Upper attack.** A wheel's `upper` lifts a taller top it gets under; a lifted top has no grip until it lands. Zephyr is built for it.
- **Real speed.** The physics runs at real time. Flat tips roll like wheels and run the flower pattern real flats do: smooth petals out toward the rim and back through the centre, the pattern turning round as they go (Rubber Flat widest and wildest, Swirl Rubber Flat riding the rim and diving across, Semi-Flat tight and calm); round tips and points loop the bowl in slower flowers, and every stadium curves up to a wall that can hold them. There's a new Pro Stadium, shaped and timed like a real competition stadium, and Regulation Dish.
- **Physics from the parts.** Spin inertia is built from every part's weight and where it sits, and air drag is a torque, so rim-weighted tops keep their spin.
- **Launch.** The bank leans left or right of the launch line, or forward or back. The ripcord shows behind the launcher.
- **New parts and art.** New wheels Zephyr, Granite, Wyrm and Pyre, the Swirl Rubber Flat tip, a ringed Tempest 4D, a redesigned Phalanx 4D, and sharper, thicker cast parts.

Still being tuned: flat-tip stamina at real speed, the computer rivals' launches at real speed, and balance (defense types are strong). See `docs/beta_physics.md`.

## Features

- **Five-part tops:** Face Bolt, Energy Ring, metal Fusion Wheel, Spin Track and Performance Tip. 4D wheels are a core with its own blades plus a metal frame with its own, and a mode sets the frame on the core differently: Tempest 4D is an open ring core with three pairs of rounded fins and a ring frame that nests in the core's band, one plane with no clipping: its three fins fill the gap in each pair for three long unbroken wings (smash), or move beside the pairs for six wings, long and short in turn (barrage); Bulwark 4D's fanged blocks fill the gaps between its core teeth for a near-round wall, or turn over to sit on the teeth with their fangs forward (counter); Eclipse 4D turns its rubber pads from behind its hooks to in front of them, so they meet the other top first (absorb); Phalanx 4D is symmetric all round, so it fights the same in right or left spin: three thick wings, each tapering to a sharp point with angular indents down its flanks, smash while it spins fast, and as its spin drops to 40% a plastic frame springs out of the gaps between them as smooth, rounded bumpers, so blows glide off and its recoil falls away. The Tri-Dial tip turns to Flat, Ball or Sharp before any launch. 4D tips change mid-fight, when the spin gauge reaches their mark: Shift 4D drops from flat to sharp at 40%, Drop 4D from sharp to flat at 48%, bursting off at speed as the flat ring hits the floor. Tops spinning opposite ways trade spin where their rims touch: the rims run the same way there, so friction drags the slower edge along and holds the faster back, more with rubber.
- **Shape decides the hit:** blades sweep the way real metal wheels' do, the long curved back leading into the spin and the hooked tip trailing. A wheel's outline (shared by the renderer and the physics) sets its Smash (deep protrusions whose leading side climbs steeply into the other top; rubber that leads gives instead), Barrage (many protrusions) and Deflect (smooth rim) ratings. Weight matters: heavy tops get knocked back less and hit harder. Flat tips are fast and aggressive, sharp tips stable and long-lived.
- **Rigid-body spin physics:** each top is simulated as a real gyroscope (mass, spin and tilt inertia, angular momentum) on a bowl that works like a gravity well. Tip friction follows the spinning contact patch: a wide flat face glides and drives itself along, a fine point grips and barely moves. Flat tips ride the edge of their face and keep racing round for most of the battle, and after a hit their gripping edge turns spin back into speed, so a smash doesn't leave them crawling: Swirl Rubber Flat (six ridges curving round its rubber) is the fastest and wildest but burns its spin soonest, then Rubber Flat, Extreme Flat (wide hard plastic, less grip), Flat and Semi-Flat; Ball and Wide Ball roll round the bowl in slow flower loops, driven by their spinning ball, the way real ones do; Defense and Wide Defense spin on needle points that skate rather than dig in, so they loop round in tighter, slower flowers before they settle; Wide Defense's fine point skates when pushed, so it swings out through the bowl and back, its broad saucer bites the floor and dashes it off when it's knocked into a lean, and as its spin fades it leans on the saucer and outlasts Defense, though it rights itself more slowly; Sharp skates in small loops into the centre and Free Sharp, a point that spins in its casing (so it can't roll itself along), parks in the centre and outlasts it. Tracks run from T85 to T230, with wings (W105), a defense disc (D125), claws that hit back at low attackers (C145) and a heavy boost disc (BD145). A hard, fully banked launch rides the outer bowl in a wide ellipse, then spirals into the centre as spin fades; a flat launch flowers closer in. As spin runs out, tops wobble wider, roll round on their rim and settle. Two spinning rims that meet gently spring apart (harder the faster they spin), so settled tops bump, part and roll back together instead of resting against each other; a fast strike is a hit, and an attacker racing past grinds. Hard hits knock tops off balance: the slopes of a wheel's protrusions shove the other rim up or down, so a fast top wobbles and rights itself while one low on spin can be knocked onto its rim and finished.
- **Skill launch:** pick your spot, aim (the way the launcher moves as you rip; the ripcord flies out the other way), stop the bank needle and time the power bar. Banked launches rip off fast and curve; flat ones drop in calmly. Bank left or right of the launch line: one way the spinning tip drives the top on along the aim, the other way it checks it and curls it back. Or bank forward or back, square to it, and the tip curves the top off to one side. A dotted line predicts the path and warns when it flies out.
- **Seven stadiums:** Classic Bowl, Cyclone Ridge, Gravity Well, Open Mesa, Twin Crater (a trough rings the centre, so tops settle into it and keep meeting) and Regulation Dish, laid out like a tournament stadium: a flat centre and a slope that steepens to a ridge near the rim. It isn't a parabola, so a top's orbit turns a little each lap and traces petals, as it does in a real stadium. Pro Stadium is shaped and timed like a real competition stadium: a flat centre where stamina tops wander slowly, and a curved outer wall that attackers race round.
- **Types:** attack beats stamina, stamina beats defense, defense beats attack, and balance tops are good at two or three of those (`node scripts/typematrix.mjs` measures it). Attack wheels hit hardest when they are heavy (about 45 g), their striking points are exposed with open gaps in front, and their faces ramp up (`upper`): the lessons of the best real attack wheels, studied in `art/blueprints/` (Strix is built on all three). Balance: Equinox (two smash wings, two deflect arcs) and Crest (three heavy rounded lobes).
- **Wheels from the technical drawings:** Quetzal 4D (four smash walls, or turned 45 degrees into an unbroken rim), Vortex 4D (four double-height blades or eight), Aegis 4D (armour blocks, turned over to bare their fangs), Cyclone 4D (a closed discus, or vents opened), Vari-Ares 4D (chevron blades that slide out at low spin), Aerostrike, Bastion and Gyrodisc, each modelled from its blueprint (`art/blueprints`), with its rim sampled from the same geometry so it fights the way it is drawn; Tempest, Eclipse and Phalanx 4D are modelled from their drawings too.
- **Series 3 parts, from new technical drawings:** Kraken 4D (three hooked claws that the spin flings out to smash, drawn back in flush with the rim by springs as its spin falls to 35%), Solaris 4D (one frame of four wings worn high on the core's pegs to smash, or turned over and dropped 2.4 mm into a low, round discus), Paradox (balance: five heavy rounded lobes, each ending in a sheer step) and Seraph (upper attack: launch heads whose undersides rise 38 degrees). Tracks R145 (a rubber band that soaks up a low attacker's blow and half its lift), GB145 (a ball race, an automatic balancer: knocks tip it over less) and ED145 (a free-spinning disc that low hits glance off). Tips Coat Sharp (a sharp in a rubber coat: leaning 12 degrees, the coat grips and stands it back up) and Eternal Wide Defense (a free-spinning saucer that costs almost no spin to lean on). Ten energy rings, each modelled from its drawing: Narwhal, Plume, Mane, Wyrmscale, Rampage, Aquila, Warden, Tide, Swanwing and Nova. `art/blueprints/REVIEW_SERIES3.md` says what was wrong with the image-model sheets they came from and why these designs were kept.
- **Something to catch (Series 3.1):** Rampart, Bastion, Granite, Pyre and Orbit were too smooth to bite, so nothing got rung out. Each now carries small catch points like the real Earth, Flame and Thermal wheels (low heads with a sheer face, Flame-style hooks, Thermal-style fins) and a catch lip under the rim that an upper attack can lift (`lip`), and the defenders are lighter. Gyrodisc and Cyclone 4D stay smooth. Rival attackers launch banked hard, so they cross the centre at speed instead of riding the wall. `node scripts/latchbench.mjs` measures how well attackers bite a defender.
- **Campaign:** beat fourteen rivals in order, each in their home stadium at Rookie, Pro or Champion skill. Bring up to two setups and switch between them, and between 4D modes, before any launch. Progress is saved.
- **Custom battle:** your top or a saved build against any rival, a saved build or a custom opponent built in the garage, with your choice of skill, stadium and points to win.
- **Practice:** launch alone or against an opponent with no score. Live telemetry (spin, speed, distance from the centre, lean), the whole path traced on the floor, a log of recent runs, fast-forward, and "relaunch the same" to compare one change at a time.
- **Saved builds and colour schemes:** name and save builds in the garage; give any top one of eight colour schemes.
- **Workshop:** design your own fusion wheels and tips from the garage. A wheel is its protrusions (how many, how deep, how wide, how sheer their leading and back faces), its weight, how much of that weight sits at the rim (lighter wheels can push more of theirs out) and its spin; a tip is a flat, ball or point, its width and its grip. Its outline, ratings and the top in 3D update as you drag, and its smash, barrage and deflect are measured from the shape exactly as the stock wheels' are, so no design is best at everything. Saved parts join the garage lists and work in every mode.
- **Upper attack:** a wheel whose wings curve up (`upper`) and that sits up to 9 mm lower than its opponent gets under it: part of each blow lifts the other top, tipping it away, and a top off the floor has no grip to hold on with. Zephyr is built for it: light, with feathered wings that curl up toward their tips, best low on a rubber flat.
- **Parts drawn like the real thing:** metal wheels are cast thick, the energy ring sitting down in a recess with the metal wall round it and windows in the deck; spin tracks are moulded in smoky plastic with an eight-ribbed grip collar, locking tabs, a body that shows their height (collar, stepped collar, fluted pillar, ribbed column, truss tower) and a bayonet socket the tip locks into. Wheels include Granite (near-round defense, four sloped wings), Wyrm (left-spin heads with jaws and a slight upward curl) and Pyre (six flame tips on a rim-weighted stamina wheel).
- Ring out for 2 points, outspin for 1.
- Plays with mouse and keys, a controller, or touch on phones.

## Physics

How the physics works and why, what real tops do (from papers, players and measured battle videos), how parts and stadiums feed into it, how to test it, and what is still unsolved: [docs/physics/](docs/physics/README.md).

## Run it

```sh
npm install
npm run dev      # play locally
npm run build    # build into dist/
npm run build:offline   # one self-contained HTML file that plays with no connection (dist-offline/)
npm run sim      # headless balance check: every rival against every other
npm run check    # validate src/content and print what every wheel and rival adds up to
node scripts/quickbal.mjs 8   # quicker balance check: every rival against every other in one stadium
node scripts/tipcmp.mjs d wd  # tips alone: how long they spin, the lowest spin they stand at, recovery from a lean
node scripts/typematrix.mjs 4 classic   # attack / defense / stamina / balance against each other
node scripts/attackbench.mjs 16 talon strix   # a wheel's outline as an attacker, all else equal
node scripts/upper.mjs 24 zephyr -1,0  # a low attacker against a tall defender, with its own upper and with none
```

## Adding content

**First read `docs/physics/04-parts-and-stadiums.md` and `06-lessons-and-open-problems.md`** (newest on the `beta_physics` branch): under pure-physics collisions a part fights the way its outline, weight and height say, and a new field must act in `collideImpulse`.

Everything the game is made of lives in `src/content/`, one list per file. Add an entry and it shows up in the garage, the battles, the campaign and practice. Run `npm run check` afterwards: it lists any problem (a missing number, an unknown shape, a rival that names a part that doesn't exist) and prints the new part's ratings. The game also logs problems to the console when it starts.

| File | Holds | To add one |
| --- | --- | --- |
| `bolts.js` | Face bolts (looks only) | an id, name, colour, weight and a `glyph(g)` that draws the emblem on a 2D canvas |
| `rings.js` | Energy rings | stat bonuses, weight, colour and how many lobes it has |
| `wheels.js` | Fusion wheels, plain and 4D | a plain wheel needs a `shape` (a name from `PROFILES` in `src/shapes.js`, or your own function of u from 0 to 1 that returns the rim's radius as a fraction) and how many times it repeats. A 4D wheel has a `core` and a `frame`, each a shape and count, and `modes`, each saying how far the frame `turn`s on the core and whether it's `flip`ped (a mode can also set `spin`, so one wheel runs either way). Add `pop` for frame pieces that spring out once the spin gauge falls to `pop.at`, with the stats they bring. The physics measures smash, barrage and deflect from the outline itself |
| `tracks.js` | Spin tracks | height and stats, plus `extras` (wings, a disc, a boost disc, claws). A new kind of extra is drawn in `TRACK_EXTRAS` in `src/render.js` |
| `tips.js` | Performance tips | stats, a `contact` (flat face or round end, its sizes and friction) and a `look` built from cylinders, cones, balls, discs, ribs and slots (round-ended cut-outs). A 4D tip adds `shiftAt` (the spin-gauge reading it shifts at) and an `after` state it changes to, with an optional `kick` and `burst`. A dial tip adds `settings`, each with its own stats and contact, and look parts marked `setting` |
| `stadiums.js` | Stadiums | radius, floor height `h(r)`, wall height, exit pockets, colours and glowing rails |
| `paints.js` | Colour schemes | colours for any of ring, hub, metal, frame, plastic and tip |
| `rivals.js` | Rivals, in campaign order | a build, a launch style, a home stadium and a skill |

## Art

- Wheels, 4D cores and frames, and energy rings are sculpted from the same outlines the physics fights with (`src/shapes.js`, `sculptGeometry` in `src/render.js`): a raised collar and an engraved groove round the middle, a top that ramps up to each heavy tip with a ridge along it, window pockets between the protrusions, a rim bevelled top and bottom, and crisp machined edges. New parts get all of this from their outline alone.
- A wheel can instead load a model made in Blender: give it `model` in `content/wheels.js` (its file, the names of its core and frame pieces, and how far its spring-out pieces slide). Phalanx 4D is modelled from its blueprint (`art/blueprints`, sheets 14-15): exported with `python art/blueprints/tools/export_game_model.py phalanx4d public/assets/models/phalanx4d.glb`, then `gltfpack -cc -kn -km`. The offline build embeds it. Until a model has loaded, its wheel is drawn from its outline.
- Part blueprints for modelling in Blender are in `art/blueprints/`: drawing sheets for eight 4D wheels, four single-piece wheels, nine spin tracks and three tips (`sheets/Spinforge_Blueprints.pdf`), a step-by-step `BUILD_GUIDE.md`, and a reference builder (`build.py`), all generated from one spec (`spec.py`). Every 4D mode is the same core and frame placed differently, checked in Blender for clipping, seating and locking.
- Metal reflects a real white photo studio: "White Studio 02" by Grzegorz Wronkowski (Poly Haven, CC0), from Patch's asset library. Credits are in `public/CREDITS.md` and on the How to play screen.

## Code

| File | What it does |
| --- | --- |
| `src/content/` | Every part, 4D wheel, tip, stadium, colour scheme and rival (see Adding content), and the checks they must pass |
| `src/parts.js` | How a build turns into the numbers the physics and the renderer use |
| `src/workshop.js` | Parts designed in the workshop: turns a design's settings into a wheel (an outline, and atk/def/sta fitted to the stock wheels from its measured ratings, weight and rim weight) or a tip (contact, stats and look), and saves and restores them |
| `src/shapes.js` | Wheel outlines (single wheels, and 4D cores and frames combined into one rim), and the Smash / Barrage / Deflect ratings measured from the rim |
| `src/physics.js` | Rigid-body top simulation (gyroscopic precession, tip and rim contacts, friction), launch and path prediction, shape- and weight-based hits, spin steal, ring-outs and judging a round (no rendering, runs headless) |
| `src/stadiums.js` | Exit pockets: whether a spot on the rim is open |
| `src/ai.js` | How rivals choose their launch |
| `src/render.js` | three.js stadiums, procedural tops (4D core and the frame that turns and flips on it), sparks, trails and the launch path |
| `src/audio.js` | Synthesized sound effects and music |
| `src/input.js` | Keyboard, mouse, touch and controller as one set of actions |
| `tools/viewer.html` | A development tool, not in the game: any build drawn from above, from the side and at three-quarter view (`npm run dev`, then `/tools/viewer.html?wheel=tempest4d&mode=barrage`; `node scripts/viewshot.cjs out.png "wheel=..."` screenshots it) |
| `src/main.js` | Screens and modes (campaign, custom battle, practice), garage and saved builds, launch steps, battle loop and HUD |

Built with [three.js](https://threejs.org) and [Vite](https://vite.dev).
