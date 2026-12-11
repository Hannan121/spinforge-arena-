# Spinforge Arena

A 3D spinning-top battler for the browser. Build a top from five parts, choose where you stand, aim, bank and rip, then battle rivals across four stadiums.

**Play it:** https://patch.gg/play/hisham/spinforge-arena

## Features

- **Five-part tops:** Face Bolt, Energy Ring, metal Fusion Wheel, Spin Track and Performance Tip. 4D wheels flip between two modes before battle; 4D tips change mid-fight. Left-spin wheels steal spin from right-spinners.
- **Skill launch:** pick your spot, aim, stop the bank needle (flat keeps spin, banked attacks), and time the power bar for a perfect rip.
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
| `src/physics.js` | Movement, flower patterns, collisions, spin steal, ring-outs and judging a round (no rendering, runs headless) |
| `src/stadiums.js` | Stadium shapes, walls, exit pockets |
| `src/ai.js` | How rivals choose their launch |
| `src/render.js` | three.js stadiums, procedural tops and sparks |
| `src/audio.js` | Synthesized sound effects and music |
| `src/input.js` | Keyboard, mouse, touch and controller as one set of actions |
| `src/main.js` | Screens, garage, launch steps, battle loop and HUD |

Built with [three.js](https://threejs.org) and [Vite](https://vite.dev).
