# 05. Testing and calibrating the physics

All the physics runs headless in Node: no browser, no rendering. Every script imports `src/physics.js` directly.

## The tools

| Command | What it tells you | Runtime |
| --- | --- | --- |
| `npm run check` | Content is valid, and each wheel's measured outline ratings | seconds |
| `node scripts/quickbal.mjs <runs per pair> <stadium>` | Every rival against every other in one stadium: win rates, how rounds end, touches per round, average length | 1–3 min at 3–4 runs |
| `npm run sim -- <runs per pair>` (`scripts/sim.mjs`) | The same in all stadiums, plus each rival's solo spin time and a matrix for one stadium | 5–10 min at 8 runs |
| `node scripts/tipcmp.mjs <tips...>` | Tips on the same top, alone, on three track heights: spin time, the spin it sleeps at, its lean late in the spin, recovery time after being tipped 0.25 and 0.45 rad | 1–2 min |
| `node scripts/physics/calib.mjs [stadium]` | **The video targets.** Rubber flat and flat alone (laps per second, radius, ring-outs); ball and Wide Defense alone; rubber flat against a tall Wide Defense defender (hit rhythm, wins) | 1–2 min |
| `node scripts/physics/life.mjs [stadium] [tips]` | A flat attacker alone over its whole life: spin time, how it ends, laps per second | about 1 min |
| `node scripts/physics/settle.mjs [stadium] [tips]` | Round tips launched with sideways speed: radius and net orbit per 10 s, so you can see whether they loop or sink to the centre | about 1 min |
| `node scripts/physics/upper.mjs [stadium]` | Upper attack on and off, for a low attacker against a tall defender | about 1 min |
| `node scripts/physics/solo.mjs [stadium]` | **How long each kind of top spins alone** (stamina, defense, balls, flats, rubber flat), launched as a player would and as the computer launches its style, against your real solo times | 1–3 min |
| `node scripts/physics/lifepath.mjs [tip] [stadium] [banks] [window s] [wheel] [track]` | **A flat's whole life in windows:** spin, speed, distance out, centre share and passes, circling. Shows whether it slows down as its spin goes and whether its pattern (orbit upright, flower banked) lasts. Read late windows too: flats looked right for 6–9 s and then broke | about 1 min |
| `node scripts/physics/flatpath.mjs [stadium] [tip] [wheel] [track] [aim]` | **A flat's pattern per launch:** for aims tan/mid/in and banks 0/0.5/1, share of time in the centre, centre passes per 10 s, share in the outer ring, how much it circles one way (circ), spin at 2/6/10 s and the worst 0.25 s spin drop. Orbit: centre near 0, circ near 1. Flower: centre 15%+, many passes | about 1 min |
| `node scripts/physics/pathsvg.mjs [out.svg] [tip] [stadium] [banks] [seconds]` | **Draws** a top's paths for two aims (`AIMS=all`: both tangential directions and the centre; `AXIS=pitch` for the other bank) and several banks, coloured by time, as an SVG to open in a browser. Look before trusting numbers: a flower's "circling" score is ill defined | seconds |
| `node scripts/physics/lean.mjs [tip] [stadium] [seconds]` | A top's real lean (its angular momentum's tilt) and its nutation every 0.25 s, upright and banked. Launch lean should last; nutation should be near 0 | seconds |
| `node scripts/physics/tiplife.mjs [tip or tip=spinDrag[:rise]...]` | **Tip stamina order**: each tip on the same top (Rampart H145; `TRACK`, `WHEEL`, `STADIUM` change it), one launch, seconds alone; with no tips the reference list. Overrides try a `spinDrag` without editing `tips.js` (lesson 84) | 1–2 min |
| `node scripts/physics/spinloss.mjs [tip] [stadium] [bank] [seconds] [wheel] [track]` | **Where the spin goes**, per line of `physics.js`, plus the untagged rest (see below) | seconds |
| `node scripts/physics/fingerprint.mjs` | One number for the whole physics (seeded). Same before and after = behaviour unchanged. Run with `COLLIDE=stat` too | about 20 s |
| `node scripts/physics/ringout.mjs [N] [stadium] [defender style]` | **Can attackers ring out stamina tops** (or another style)? Every attack rival against every rival of that style, N fights each: wins, ring-outs, hits a fight, the hardest kick given to the defender and its fastest outward speed near the wall, against the stadium's `hop` | minutes |
| `ATK=Kestrel TGT=Anvil,Umbra SPD=2,4,6,8 node scripts/physics/smash.mjs` | **How much weight and speed count in one strike**: the attacker (weight scaled 0.8, 1, 1.25) at each approach speed into a target at rest; the target's speed after, the attacker's recoil, and how far out the target got | a minute |
| `node scripts/physics/spincost.mjs` | **Spin a strike costs**, each top, and the attacker's spin over the next 1.5 s (its drive racing back) | seconds |
| `node scripts/physics/recoil.mjs [strikes]` | **One clean strike, measured,** for pairs that differ in weight (both ways), tip, height, lean (a tall top leaning away), upper ramps, pass-under and track extras (R145, ED145, GB145). Also the share of touches that met the track or got a ramp under: speed each top picks up, peak tilt, how often each staggers, smash share | seconds |
| `python3 -I scripts/physics/track_video.py <frames> <start> <fps> [--red]` | Track tops in a new reference video (see 02) | depends |
| `node scripts/apply-tuning.mjs <changes.json or JSON>` | Writes values (the developer panel's "Copy changes") into `src/tuning.js` | instant |
| `node scripts/dev-password.mjs "<password>"` | Sets the in-game developer panel's password (its SHA-256 in `src/devtools.js`) | instant |
| `npm run build:offline` | Builds the one-file offline game (`dist-offline/spinforge-arena-offline.html`), for playing a build anywhere. It prints how many files and models it embedded (25 models today); test it with the network blocked | about 10 s |

## Reading the numbers

- **Noise.** Launches are random (rival launch noise), and so are some knock directions. With n rounds per rival in a stadium, a win rate moves by about ±100/√n points from chance: ±7 at 56 rounds, ±13 at 16. Compare large runs, or rerun.
- **Medians over 5 runs** in `calib.mjs` can still jump between runs, especially where a top sometimes dies early. Don't tune to one run; when unsure, check whole-life behaviour with `life.mjs`.
- **"laps/s" for a top sitting in the centre is jitter,** not laps. Read it together with the radius: a top at 0.02–0.05 R is parked.
- **Clock against physics time.** `world.t` is clock time, which is what the targets in 02 are in. Velocities (`t.vx`) are physics time: multiply by `TIME_SCALE` for screen speed.

## The calibration targets

| Behaviour | Target (source) |
| --- | --- |
| Rubber flat, alone | Laps the outer bowl at about 1.3–1.6 a second, riding the wall; stays in (V2) |
| Flat after a hit | Back to full speed in about 0.2–0.4 s (V2) |
| Flat attacker against a defender | Hits about every 0.6 s (V2) |
| Ball, Wide Ball, Wide Defense, points | Loop at 0.1–0.3 rev/s, 0.2–0.5 R out, spiralling in over tens of seconds; never sink straight to the centre (V1) |
| Wide Defense against Wide Ball | Wide Defense roams wider (V1, WIKI) |
| Same-spin flats | Circle the bowl the same way (WBO) |
| Flat's launch | Upright: orbits round the centre for its whole life. Banked: flower petals through the centre, turning into ellipses as the lean fades. Not the flower all the time (user, from the videos) |
| Solo spin times | Stamina tops 2–3 min, balls in between, a metal flat 1.5–2 min, a rubber flat 1–1.15 min (you, from real tops). On one top: free tips longest (the free wide tip most), then sharps, at least 10–20 s past balls, then flats, rubber least (owner, 26 Dec; lesson 82). Ball has decent stamina, Metal Flat the best of the flats, Rubber Flat the fastest and the worst, with clear steps between (owner, 26 Dec). On Rampart H145: Sharp 142 s, Wide Defense 136, Metal Ball 132, Ball 129, Wide Ball 125, Metal Flat 122, Semi-Flat 117, Hollow Flat 114, Flat 109, Rubber Flat 89 (lesson 84); stamina tops about 3 min |
| Flat slowing down | As its spin goes, it slows and its path shrinks inward; spin falls gradually (user) |
| Weight in a hit | The lighter top is moved more; the heavier recoils less (user, Newton) |
| Grip in a hit | A rubber tip is thrown less than a plastic one (user) |
| Balance in a hit | Ball tips rarely stagger; tall tops lose balance more than short ones (user) |
| Hitting the plastic track | Passing under the wheel and meeting the track: no smash, little recoil for either (user) |
| Upper attack | A low wheel with up-curved faces knocks out a tall defender; without the ramp it can't (V2, WIKI) |
| Hitting | Costs the attacker spin (WBO, Newton's third law) |
| Weight | Heavier and rim-weighted tops lose less spin to air and to hits (P1, WBO) |
| Solo spin times | Comparable to `main` before a physics change, unless the change means to alter stamina |

## How to find where spin goes

When a top dies too fast, measure each spin loss rather than guessing. That's how the flats' tripping bug and the v1.3 flats' hidden stamina prop were found (see 06). **`node scripts/physics/spinloss.mjs` does it for you:** it copies `src` to a temporary folder, tags each `addSpin(t, x)`, runs one top and prints the losses per source line, the total, and the untagged rest. Doing it by hand: read the spin fresh (`spinRate(t) / W0`) before each call, not `t.s`, which is stale between calls and folds other losses into the tag. The sites are:

| Tag | Spin loss from |
| --- | --- |
| `stagger` | wobbling while knocked off balance |
| `scrub` | the tip's patch rubbing the floor |
| `drivepay` | a flat's drive paying for its speed |
| `skirt` | Wide Defense's skirt on the floor |
| `rimscrape` | the wheel rim scraping the floor |
| `air` | air drag |
| `wallbump` | hitting the wall |
| `wallfric` | the rim grinding along the wall |

Also wrap `moveTop` to record the total. If the tags add up to less than the total, the rest is contact friction reaching the spin through `couple` (for flats, divided by `TIP_SURF`), and nutation damping.

## Tuning values

Every tuning value is in `src/tuning.js`; [07](07-tuning.md) explains each one, says which of these scripts checks it, and lists the reference numbers to compare against. Any value can be overridden for one Node run by its name: `TIP_GYRO=2 node scripts/physics/flatpath.mjs`.

## Testing in a browser

- `scripts/playtest.cjs <url> <outdir>` plays one round headlessly and reports console errors and any outside hosts.
- `scripts/workshoptest.cjs [device]` runs the workshop end to end. It expects the game at `127.0.0.1:8080`.
- `npx vite preview --port 8080` serves a build.
- To test the offline file with every network request blocked, route all non-`file:`/`data:`/`blob:` requests to abort in Playwright, then run the playtest steps.
