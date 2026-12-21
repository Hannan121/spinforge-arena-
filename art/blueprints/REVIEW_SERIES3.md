# Review of the ten Series 3 sheets (image-model drawings, December 2026)

These ten sheets were drawn by an image model in the style of this folder's sheets. Their
footers say "Generated from art/blueprints/spec.py ... verified in Blender, 0 mm³ clipping",
but none of these parts was ever in spec.py and nothing on them was checked. They're
numbered 29–34 "of 27". This file lists what's wrong with each sheet, which designs the game
already has, and what was redrawn from spec.py (drawings that come from the same numbers
that build the Blender model, so they can't disagree with it).

## What's wrong, sheet by sheet

**Sheet 29 / 30 — Chronos 4D**
- The core's top view has 4 spokes; its underside has 8 ribs. Both can't be right.
- The frame's underside is labelled 0° up and 90° right. Turned over about X, 90° belongs at the bottom.
- Heights don't add up: seat deck 7.6 + frame 7.8 = 15.4, but Mode A says 15.0. Frame at 6.8 + 7.8 = 14.6, but Mode B says 14.2.
- Core and frame are both Ø49.6 and the core's rim is a closed disc. So in Mode B the frame can't "drop between the core blades" to make 8 fins: the core has no blades at the rim.
- The mechanism (frame stacked on the blades, or turned 45° and dropped between them) is **Vortex 4D**, already in the game.

**Sheet 31 — Nemesis 4D / Hyperion 4D**
- Nemesis: Mode A stands 19.2 mm and Mode B 15.2 mm, but the only change is a turn about Z, and a turn can't change a part's height. Neither height fits core 11.6 + frame 7.6.
- Nemesis is **Eclipse 4D** (left spin, rubber pads behind the hooks or in front of them).
- Hyperion: 4 anvil blocks and 4 peg bosses at the same angles (0/90/180/270) occupy the same space. Mode A frame 8.2 on a deck at 8.0 gives 16.2, not 15.8.
- Hyperion is 55.6 g, far over every wheel in the game (36–47 g). It's also drawn a second time as Solaris 4D on sheet 4D-04.

**Sheet 32 — Leviathan, Valkyrie, Mantis, Citadel**
- Citadel at 72.4 g is half as heavy again as any wheel in the game. Citadel is also already a rival's name.
- Leviathan (left-spin reverse hooks) duplicates **Wyrm / Serpent**. Mantis (12 saw teeth) duplicates **Hornet** (12 spikes).
- Valkyrie is the name of a well-known existing toy; its upper-attack wedge idea is kept under an original name (Seraph).
- Every section view shows the same generic stepped hub, whatever the wheel's top view shows.

**Sheets WF-02 / WF-03 — Fenrir, Aegis-X, Zephyr, Titan, Tempest-Slash, Ironclad, Vapor-Disc, Paradox**
- Sections show a **threaded** Ø22 bore. The wheel's bore is plain: the face bolt threads into the track (M10 x 1.25). WF-02 adds keys in the bore, which don't fit the 4D hub collar.
- Names clash with parts already in the game: Zephyr (an attack wheel), Aegis-X (Aegis 4D), Tempest-Slash (Tempest 4D).
- Duplicates: Fenrir / Tempest-Slash are Talon or Aerostrike; Aegis-X / Ironclad are Bastion; Zephyr / Vapor-Disc are Gyrodisc; Titan (two smash + two deflect) is Equinox.
- Paradox (balance) is the one new idea. It's kept and redrawn.

**Sheet ER-MASTER-10 — energy rings**
- Bore Ø14.2 "standard M10 face-bolt seat" fits nothing. The ring has to take the M10 bolt (Ø10.2 clearance) and drop a boss into the wheel's Ø22 bore.
- 2.05–2.5 g is too light for a Ø37 × 6 mm polycarbonate ring. The game's rings are 2.8–3.5 g.
- The sculpted motifs (feathers, scales, a lion's mane) have no profile, section or build order, so an agent can't build them. The "anti-rotation keyway" is named but not drawn.
- The themes are characters from an existing toy line (Pegasus, Leone, L-Drago, Bull, Eagle, Kerbecs, Aquario, Cygnus, Orion, Striker/Unicorn). They're replaced by original ones below.

**Sheet 4D-04 — Solaris 4D, Kraken 4D, Chimera 4D**
- Chimera: Mode A Ø50.2, Mode B Ø52.4 after only a 60° turn of the same frame. A turn can't change a diameter. It's **Eclipse 4D** again, with rubber arcs.
- Kraken: "claws retracted at high spin, deploy below 35%" is what **Phalanx 4D** and **Vari-Ares 4D** already do. The sheet doesn't draw the latch that would hold the claws in against the pull of the spin.
- Solaris: the same flip as Hyperion. Kept once, redrawn so its two heights add up.

**Sheet 33 — tracks**
- ED145: top view Ø33.0, elevation Ø23.0.
- All four sections carry the same Z ticks (14.5, 11.8, 5.8, 3, "2 0") whatever the part: copied, not measured.
- The bore is labelled Ø15.6. That's the outside of the grip collar; the bore is the M10 thread.
- H145 is drawn with two horns, but the game's H145 is plain, and downward-deflecting claws are already C145.
- GB145's balls sit in round pockets, so they can't move. Balls that shift with spin need a race to run in.
- Captions are garbled ("Seepdanev through 0 / 180° axis").

**Sheet 34 — tips**
- Section ticks run Z = 0 at the top downward. Everywhere else Z = 0 is the floor contact and Z goes up.
- No tip has the bayonet boss and lugs, so none of them could attach to a track.
- CS: the rubber ring is recessed 6.4 mm up inside the body, where it can never touch the floor, so it does nothing.
- EWD: the section is one solid hatch with no bearing gap, so the saucer can't spin freely.
- F:D (flat at high spin, sharp at low) is **Shift 4D / Drop 4D**, already in the game.

## What Series 3 keeps, redrawn from spec.py

| Part | Kind | What's new about it |
| --- | --- | --- |
| Paradox | balance wheel | Five heavy rounded lobes, each ending in a short sheer step: balance with more defense and stamina than Equinox or Crest |
| Seraph | upper-attack wheel | Three steep launch ramps on the top face (from "Valkyrie") |
| Kraken 4D | 4D, sliding claws | The reverse of Phalanx: centrifugal claws fling **out** while it spins fast (attack), and springs draw them back in as spin fades (a compact, round stamina finish) |
| Solaris 4D | 4D, flip | High mode: wings stand on the core's pegs for upper smash. Flipped: the frame drops into the core's recesses, a low, round discus |
| R145 | track | A rubber band round the track: low attackers' hits are soaked up, not lifted |
| GB145 | track | Four steel balls in a race. Spinning fast, they ride at the outside, adding spin inertia; when the top leans they roll to the low side and steady it |
| ED145 | track | A free-spinning disc: low hits meet a disc that doesn't turn with the top, so they glance off and steal no spin |
| Coat Sharp (CS) | tip | A sharp point with a rubber collar 1.6 mm up: upright it's a sharp; leaning, the collar grips and pulls the top back upright |
| Eternal Wide Defense (EWD) | tip | Wide Defense whose saucer turns freely on a bearing: leaning on it costs almost no spin |
| 10 energy rings | rings | Original themes in place of toy-line characters (below), Ø36.4–37.2, M10 bolt hole, Ø21.8 boss into the wheel's bore |

Energy ring themes: Narwhal (horn crest), Plume (swept feathers), Mane (12 blocks), Wyrmscale
(serpent scales), Rampage (two horns), Aquila (wings), Warden (three heads), Tide (waves),
Swanwing (swept wings), Nova (four stars).
