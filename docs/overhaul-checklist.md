# Parts overhaul: checklist

The owner's overhaul (Series 4 and 5, branch `series-3.2-parts`). Each part is drawn first, approved by the owner, then built in Blender and put in the game. When every box is ticked, the work is committed and pushed to GitHub.

Tiers (from `docs/part-tiers.md`): Rookie single wheels 36-40 g, Pro single wheels 42-46 g, Champion 4D 58-64 g.

## Done

- [x] Ten energy rings traced from the owner's reference sheet (scales, horns, dragon faces), in the game
- [x] 4D wheels redrawn heavier (Quetzal, Vortex, Aegis, Cyclone, Tempest, Eclipse, Phalanx, Vari-Ares, Kraken, Solaris, Bulwark), in the game
- [x] Eclipse 4D: spikier, scaled claws and a wedge nose (more smash and upper attack)
- [x] Tempest 4D: swept, Blitz-style wings with a steep scoop (more upper attack)
- [x] Vortex 4D kept at four talons (Barrage mode a good defender)
- [x] Defense parts slope both ways (Regent heads, Gimbal lobes)
- [x] Series 5 in the game: Forgewing, Regent, Cinder, Viper, Gimbal 4D; tracks TW105, SK130, SW170; tips Clutch Flat, Free Ball, Gear Flat, Rubber Ball
- [x] Physics: free balls in a wheel (`balls`, `BALLS_SOAK`); per-skid `mu` and `drive`

## To do

1. [x] **Gimbal 4D**: five fat straight ribs per lobe and mirrored waves on the skirt's top and underside (63.1 g); catch lip 1.2; tuned to 69-70% (rim factor 0.87). Attack rivals still win only 17-23%: see item 7
1b. [x] **Series 6, regular wheels with hooks that bite** (owner, 24 Dec): the game now gives hooks a bite (`HOOK_BITE` 8, lesson 67). Targets: stamina wheels can be rung out by attack; attackers smash each other out; defenders rarely; barrage wheels get bitten often; balance wheels average to good at all three. Hooks drawn into each wheel's motif; defense and symmetric stamina wheels symmetric.
   - [x] Physics: `HOOK_BITE` in `collideImpulse`, tuning row, lesson 67
   - [x] Batch 1 approved: Granite (symmetric), Pyre, Paradox (sheet 57)
   - [x] Approved and drawn: Rampart, Bastion, Regent (sheet 58), Kindle, Cinder, Orbit (59), Crest, Fulcrum (60); Isotherm and Equinox keep their earlier looks (owner); Gyrodisc stays smooth; Viper and Forgewing keep their Series 5 hooks
   - [x] Exported (13 models, Crest/Equinox/Fulcrum now drawn), `lip` per role, `HOOK_BITE_POW` 3, surveyed (lesson 68)
   - [x] Approved and in the game (sheets 61-62, lesson 69): Wyrm (left, pure smash, steal 0), Serpent (left, barrage: twelve rubber ridges, 2 mm gaps, small scoops, steal 0.35), Nocturne (new Pro balance: faceted blocks and sickle claws); Equinox labelled balance with high attack and good stamina, otherwise unchanged
   - [x] Pyre redrawn (owner, sheet 57, lesson 70): symmetric, alternate tongues turned round, arrows between the hooks, 2.2 mm gaps between the tails, smooth tongues with the weight at the rim (41.6 g, rEff 1.125, air 0.0019): alone 155 s, beats Rampart 70-75%, rung out by Aerostrike 3 and Updraft 11 of 20
   - [x] Cinder redrawn (owner, sheet 59, lesson 71): four flames (two big, two small), symmetric, swept to sharp points with tiny deep gaps between, the weight at the rim (39.8 g, rEff 1.111, air 0.0019): alone 154 s, beats Rampart 60-85%, rung out by Aerostrike 2 and Updraft 14 of 20
2. [x] **Tempest 4D and Eclipse 4D** in the champion range, looks unchanged (lesson 72): Tempest 58.9 g (wings 0.5 mm thicker), Eclipse 58.7 g (claws 1.2 mm thicker); no loss in battle. Before and after drawings: `art/blueprints/sheets/Before_After_2026-12-24.pdf`
3. [x] **Pro wheels** checked against their own tier (lesson 79): Regent 84%, Forgewing 71% in the pro tier (their 15-37% was against champion rivals); Viper is now rookie, 42-46% there. Weakest pro builds: Hornet 22%, Talon and Pyre 26% (Talon and Hornet are being redrawn, item 5)
4. [ ] **Stadiums**, drawings first:
   - [x] Drafts drawn (`art/stadiums/sheets/`), physics fields ready (`grip`, `wallBounce`, `gearRail` with `GEAR_RAIL`): waiting for the owner's approval
   - [ ] Colosseum: a very large stadium
   - [ ] Rebound Rail: a wall that pushes tops back into the centre to force contact, with a gear rail for Gear Flat
   - [ ] Grit Pit and Glass Dish: grippy and slick floors (per-stadium friction)
   - [ ] Keep: favours defense without being unbeatable
5. [ ] **Series 4 attack drafts** (Talon, Strix, Hornet, Arbalest): mirrored for right spin and reweighed into the pro range (Talon 42.5 g, Strix 41.8, Hornet 41.6, Arbalest 46.0; sheets 48-49); Zephyr drawn (rookie upper attack, three wings of four feathers, 37.2 g, sheet 64). Waiting for the owner's approval, then into the game
6. [x] **Tier field** on every part (rookie / pro / champion): every wheel, ring, track, tip and bolt has `tier`; `npm run check` checks it (4D champion, rookie single wheels 36-40 g, pro 42-46 g); the garage shows it; `docs/part-tiers.md` lists it
6b. [x] **Counter** (owner's reference, 25 Dec): rookie defense, six broad chamfered blocks, deep gaps with sheer 3.2 mm hooks at both ends (the owner: hooks and some smash from the gaps), 38.0 g, sheet 63; filled the rookie tier's missing defense wheel
7. [ ] **Counter-matrix**: every build has an answer that beats it 25-40% of the time across launch leans (script and report)
   - [x] Defense beats attack 67-70% (owner's target 60-70%) after the owner's video: recoil from sheer attack blades (`STRIKE_FACE` 8, lesson 76); stamina still beats defense in the Series 6 survey. Still open: Talon and Aerostrike (flat attackers) rarely touch defenders and lose 92-100%
   - [x] Orbit keeps rEff 1.18 (balance now beats it 31-56%, defense 25-38%); Gimbal's attackers now win 33-40% (lesson 77)
   - [x] Opposite spin: `OPP_RIM_MU` 0.5 (Wyrm vs Rampart 94% -> 56%) and `JUDGE_L` (no more locked draws at the time limit), lesson 78; Serpent keeps beating defenders by steal and late contact, beaten by an orbiting flat (owner: as designed)
   - [x] `scripts/tiermatrix.mjs` per tier: rookie and pro runs (lesson 79); every build has an answer winning at least 25%
   - [x] Champion tier run (lesson 80: every build has an answer winning 75-100%; stamina 25%)
   - [ ] Rookie attack beats defense 58-88% (too high); 63-75% after lessons 81-83, 75% after lesson 84 (4 a pair), recheck with more runs
   - [x] Launch decides the path: banked flats and balls run flowers whose petals turn round the bowl, flat tangential launches orbit (lesson 80)
   - [x] Real paths from the owner's drawings and videos: petals and ellipses round off into a shrinking circle and settle at the centre; Wide Defense comes in within about 30 s, dashes once when knocked and circles back in; every top wobbles on the spot at the end (lesson 81). Not done: Wide Defense's triangle death away from the centre
   - [x] Tip stamina in the real order: free tips, then sharps (10-20 s+ past balls), Wide Defense, balls, flats, rubber; Free Sharp no longer falls over early (lesson 82). Stamina tops back to about 3 min alone (owner, `ROUND_SCRUB` 1.4)
   - [x] Wide Defense's saucer is a tyre: the bite grows with the weight on it, dashes straight and lifts off (lesson 83). Not done: clean triangle death (a dying one curls into loops at the centre)
   - [x] Pro tier: balance beat defense 78% (defense 3%) after the 3-minute scaling; now 32-47% after the tips were put in clear steps (lesson 84)
   - [x] Stamina beat balance 91-100% (lesson 84): Semi-Flat now settles inward and there is no timer; pro 50-50, rivals 47-53%, rookie 72% (lesson 85)
   - [x] No timer (owner): a round runs until a top stops or leaves (`MATCH_LIMIT` 0, lesson 85)
   - [x] Metal Ball no longer falls at 6 s from banked launches (`rise` 0.45, lesson 85)
   - [ ] With no timer, pro balance beats defense 83% again: the pro balance wheels carry more spin inertia than four of five pro defense wheels (part weights, better_asthetics branch; lesson 85)
   - [x] Rubber evens out spin with an opposite spinner: a weak launch catches up within about 4 s of contact (`RUBBER_EVEN`, owner, lesson 86)
   - [ ] Rookie attack beats defense 75% (100% before rubber evening; Counter is the tier's only defense build)
   - [x] Champion with no timer: Eclipse 4D on the stock Semi-Flat loses to defense 97%; on Wide Defense its Barrage Mode beats every champion defense build 18 of 18 and still loses to attack 63% (owner: the player picks the build for the job; lesson 85)
   - [x] Champion: Eclipse 4D wins every bell against the defense 4Ds (more spin inertia): the owner is fine with it (26 Dec)
   - [ ] Champion: defense beats attack only 45% (still 45% with no timer)
   - [ ] Defense beats attack 67% among the rivals after lesson 84 (typematrix; 77% after lesson 83 (83% after `JUDGE_L`; was 67% with Coil's 20 locked rounds counted as draws; about 80% of decided rounds before as well). Kestrel, Riptide, Gust and Harrier lose 100% because they rarely touch a defender (lesson 73); Vortex rings defenders out 7 of 10. Owner's target 60-70%: open
8. [ ] **Vortex 4D** (optional): shorten the talons' sweep for more smash, if the owner wants it
9. [x] **Viewer artifact**: 35 wheels with tier filter and phone layout, Wyrm, Serpent, Nocturne, Counter, new Pyre, Cinder, Tempest, Eclipse
10. [ ] **Play-test**: a full battle in the browser (not only the garage), no console errors; `npm run check` and `npm run build`
11. [ ] **Record** lessons in `docs/physics/06-lessons-and-open-problems.md`, sheets and `BUILD_GUIDE.md` regenerated
12. [ ] **Commit and push** everything to GitHub
