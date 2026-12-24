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
2. [ ] **Tempest 4D (57.5 g) and Eclipse 4D (55.8 g)**: bring up into the champion range (58-64 g)
3. [ ] **Pro wheels**: Forgewing, Regent and Viper win only 15-37% against the full campaign; check them against their own tier and tune
4. [ ] **Stadiums**, drawings first:
   - [ ] Colosseum: a very large stadium
   - [ ] Rebound Rail: a wall that pushes tops back into the centre to force contact, with a gear rail for Gear Flat
   - [ ] Grit Pit and Glass Dish: grippy and slick floors (per-stadium friction)
   - [ ] Keep: favours defense without being unbeatable
5. [ ] **Series 4 attack drafts** (Talon, Strix, Hornet, Arbalest): mirror for right spin, owner approval, then into the game
6. [ ] **Tier field** on every part (rookie / pro / champion)
7. [ ] **Counter-matrix**: every build has an answer that beats it 25-40% of the time across launch leans (script and report)
8. [ ] **Vortex 4D** (optional): shorten the talons' sweep for more smash, if the owner wants it
9. [x] **Viewer artifact**: all 28 modelled wheels, tier filter, phone layout
10. [ ] **Play-test**: a full battle in the browser (not only the garage), no console errors; `npm run check` and `npm run build`
11. [ ] **Record** lessons in `docs/physics/06-lessons-and-open-problems.md`, sheets and `BUILD_GUIDE.md` regenerated
12. [ ] **Commit and push** everything to GitHub
