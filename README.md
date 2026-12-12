# Spinforge Arena

A 3D spinning-top battler for the browser. Build a top from five parts, choose where you stand, aim, bank and rip, then battle rivals across four stadiums.

**Play it:** https://patch.gg/play/hisham/spinforge-arena

## Features

- **Five-part tops:** Face Bolt, Energy Ring, metal Fusion Wheel, Spin Track and Performance Tip. 4D wheels are a core with its own blades plus a metal frame with its own, and a mode sets the frame on the core differently: Tempest 4D lines its frame blades up with the core's for five deep smash blades, or turns the frame half a blade for ten in a row (barrage); Bulwark 4D's fanged blocks fill the gaps between its core teeth for a near-round wall, or turn over to sit on the teeth with their fangs forward (counter); Eclipse 4D turns its rubber pads from behind its hooks to in front of them (absorb). 4D tips change mid-fight: Shift 4D drops from flat to sharp, Drop 4D from sharp to flat. Left-spin wheels steal spin from right-spinners.
- **Shape decides the hit:** a wheel's outline (shared by the renderer and the physics) sets its Smash (deep, sheer protrusions), Barrage (many protrusions) and Deflect (smooth rim) ratings. Weight matters: heavy tops get knocked back less and hit harder. Flat tips are fast and aggressive, sharp tips stable and long-lived.
- **Rigid-body spin physics:** each top is simulated as a real gyroscope (mass, spin and tilt inertia, angular momentum) on a bowl that works like a gravity well. Tip friction follows the spinning contact patch: a wide flat face glides and drives itself along, a fine point grips and barely moves. Rubber Flat is the fastest and wildest, then Extreme Flat (wide hard plastic, less grip), Flat and Semi-Flat; Ball and Wide Ball roll in slow orbits; Defense and Wide Defense settle in the centre fast (Wide Defense's skirt catches the floor when it leans); Sharp creeps to the centre and Free Sharp, a point that spins in its casing, outlasts it. Tracks run from T85 to T230, with wings (W105), a defense disc (D125), claws that hit back at low attackers (C145) and a heavy boost disc (BD145). A hard, fully banked launch rides the outer bowl in a wide ellipse, then spirals into the centre as spin fades; a flat launch flowers closer in. As spin runs out, tops wobble wider, roll round on their rim and settle.
- **Skill launch:** pick your spot, aim, stop the bank needle and time the power bar. Banked launches rip off fast and curve; flat ones drop in calmly. A dotted line predicts the path and warns when it flies out.
- **Four stadiums:** Classic Bowl, Cyclone Ridge, Gravity Well and Open Mesa.
- **Six rivals** at Rookie, Pro or Champion skill. Ring out for 2 points, outspin for 1, first to 3 wins.
- Plays with mouse and keys, a controller, or touch on phones.

## Run it

```sh
npm install
npm run dev      # play locally
npm run build    # build into dist/
npm run sim      # headless balance check: every rival against every other
```

## Code

| File | What it does |
| --- | --- |
| `src/parts.js` | Every part and its stats, rival builds, and how a build turns into physics numbers |
| `src/shapes.js` | Wheel outlines (single wheels, and 4D cores and frames combined into one rim), and the Smash / Barrage / Deflect ratings measured from the rim |
| `src/physics.js` | Rigid-body top simulation (gyroscopic precession, tip and rim contacts, friction), launch and path prediction, shape- and weight-based hits, spin steal, ring-outs and judging a round (no rendering, runs headless) |
| `src/stadiums.js` | Stadium shapes, walls, exit pockets |
| `src/ai.js` | How rivals choose their launch |
| `src/render.js` | three.js stadiums, procedural tops (4D core and the frame that turns and flips on it), sparks, trails and the launch path |
| `src/audio.js` | Synthesized sound effects and music |
| `src/input.js` | Keyboard, mouse, touch and controller as one set of actions |
| `src/main.js` | Screens, garage, launch steps, battle loop and HUD |

Built with [three.js](https://threejs.org) and [Vite](https://vite.dev).
