# Spinforge Arena

A 3D spinning-top battler for the browser. Build a top from five parts, choose where you stand, aim, bank and rip, then battle rivals across four stadiums.

**Play it:** https://patch.gg/play/hisham/spinforge-arena

## Features

- **Five-part tops:** Face Bolt, Energy Ring, metal Fusion Wheel, Spin Track and Performance Tip. 4D wheels change mode by turning the same metal frame over on the same core, so the other face of every blade leads (sheer faces smash, ramps deflect); 4D tips change mid-fight. Left-spin wheels steal spin from right-spinners.
- **Shape decides the hit:** a wheel's outline (shared by the renderer and the physics) sets its Smash (deep, sheer protrusions), Barrage (many protrusions) and Deflect (smooth rim) ratings. Weight matters: heavy tops get knocked back less and hit harder. Flat tips are fast and aggressive, sharp tips stable and long-lived.
- **Rigid-body spin physics:** each top is simulated as a real gyroscope (mass, spin and tilt inertia, angular momentum) on a bowl that works like a gravity well. Tip friction follows the spinning contact patch: a wide flat face glides and drives itself along, a fine point grips and barely moves. Rubber Flat is the fastest and wildest, then Flat and Semi-Flat; Ball and Wide Ball roll in slow orbits; Sharp creeps to the centre. A hard, fully banked launch rides the outer bowl in a wide ellipse, then spirals into the centre as spin fades; a flat launch flowers closer in. As spin runs out, tops wobble wider, roll round on their rim and settle.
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
| `src/shapes.js` | Wheel outlines, and the Smash / Barrage / Deflect ratings measured from them |
| `src/physics.js` | Rigid-body top simulation (gyroscopic precession, tip and rim contacts, friction), launch and path prediction, shape- and weight-based hits, spin steal, ring-outs and judging a round (no rendering, runs headless) |
| `src/stadiums.js` | Stadium shapes, walls, exit pockets |
| `src/ai.js` | How rivals choose their launch |
| `src/render.js` | three.js stadiums, procedural tops (4D core and flipping frame), sparks, trails and the launch path |
| `src/audio.js` | Synthesized sound effects and music |
| `src/input.js` | Keyboard, mouse, touch and controller as one set of actions |
| `src/main.js` | Screens, garage, launch steps, battle loop and HUD |

Built with [three.js](https://threejs.org) and [Vite](https://vite.dev).
