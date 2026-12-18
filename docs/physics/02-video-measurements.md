# 02. The two reference videos: what was measured

Two real battle videos are the game's calibration targets for how tops move. This file records:
- what each video shows
- how it was measured
- the numbers
- what each finding means for the game

The videos themselves aren't in the repository: they were screen recordings shared in a chat.

## How the measuring was done

- **Frames:** extracted with `ffmpeg`. Contact sheets (one frame every 4–5 s, tiled) give an overview; strips at 4–10 fps around the action show the details; full-rate frames (30 or 60 fps) feed the tracking.
- **Overhead video (V1):** tracked by colour. The tops were teal and purple against a white floor. The purple top needed a dark-desaturated mask, because its colours were (80, 65, 95) rather than saturated. Distances are a share of the inner floor circle's radius: 210 px, centred at (310, 650) in a 592×1280 frame.
- **Side-view video (V2):** tracked by background subtraction. The camera was still, so each continuous stretch's median frame is the empty stadium, and the tops are the blobs that differ from it. The video cuts between rounds with lighting changes, so stretches are split wherever the mean colour jumps. The defender was told apart by its red face bolt. The tool is `scripts/physics/track_video.py`.
- **Reading by eye:** motion blur and shadows make blob centroids jumpy frame to frame, so single-frame speeds are unreliable. Lap times, hit rhythm and recovery were read off timestamped frame strips (`ffmpeg ... drawtext=text='%{pts\:flt\:<start>}'`), which proved the most dependable measure.
- **Playback speed:** V1's recording showed a playback-speed menu (0.85× is possible). V1's rates may therefore be up to about 15% slow.

## V1: Rock Leone 145WB against Earth Eagle 145WD (overhead)

Both are stamina or defense tops on mid-height tracks: Wide Ball (teal) and Wide Defense (purple). Tracked at 10 fps from 18 s to 118 s.

| Window | Teal (Wide Ball) radius / speed | Purple (Wide Defense) radius / speed / net orbit |
| --- | --- | --- |
| 20–30 s | 0.62 R, 0.76 R/s | 0.28 R, 0.48 R/s, −0.10 rev/s |
| 30–40 s | 0.34, 0.56 | 0.50, 0.75, −0.24 |
| 40–50 s | 0.35, 0.71 | 0.71, 1.22, −0.26 |
| 50–60 s | 0.22, 0.31 | 0.52, 0.66, −0.23 |
| 60–70 s | 0.21, 0.33 | 0.38, 0.48, −0.21 |
| 70–80 s | 0.35, 0.53 | 0.33, 0.44, −0.18 |
| 80–90 s | 0.25, 0.37 | 0.29, 0.37, −0.17 |
| 90–100 s | 0.24, 0.34 | 0.31, 0.30, −0.14 |
| 100–110 s | 0.21, 0.19 | 0.23, 0.17, −0.10 |

R is the inner floor circle, about 0.78 of the full stadium radius. The two tops stayed a median 0.49 R apart.

**Findings:**
- **Real round tips and points do not park in the centre** while they have spin. The Wide Defense top circled the same way for the whole battle, at 0.1–0.26 rev/s, spiralling in slowly from about 0.7 R to 0.25 R over a minute. The Wide Ball top wandered 0.2–0.35 R out.
- **In this match Wide Defense roamed wider than Wide Ball.** That fits the wiki: Wide Defense slides and is easier to push; Wide Ball grips.
- **Calibration targets** (stamina and defense tops): slow loops at about 0.1–0.3 rev/s, 0.2–0.5 of the radius out, spiralling in over tens of seconds, never sinking straight to the centre.

## V2: Galaxy Pegasis W105R²F against Earth Aquila 145WD (side view)

- **Attacker:** a light upper-attack wheel (Galaxy), a low W105 track, and a six-curve rubber flat (R²F).
- **Defender:** a near-round defense wheel (Earth), a taller 145 track, and Wide Defense.

The clip is 70 s with several rounds cut together; the attacker won by knock-out.

Read off timestamped frames at 10 fps:

| Time | What happens |
| --- | --- |
| 34.6–35.0 s | The attacker rides the outer bowl along the wall |
| 35.1–35.3 s | It cuts in and strikes the defender from below |
| 35.5 s | It's thrown back to the far wall about 0.2 s after the hit |
| 35.7 s | It's already racing along the wall again |
| 35.9–36.1 s | A second hit. The defender is shoved to the right edge and drifts back to the centre by about 36.6 s |
| 36.3–36.9 s | Thrown to the wall again, it laps the whole outer bowl in about 0.6–0.8 s |

**Findings:**
- **A rubber flat races round the outer bowl, riding the wall,** at about 1.3–1.6 laps a second.
- **It recovers to full speed within about 0.2–0.4 s** of each hit, and strikes about every 0.6 s.
- **The defender barely tips** when struck, is shoved toward the wall, and drifts back to the centre in about 0.5 s. A few hits from below knock it out: that's the upper attack.
- **Calibration targets** (flat attackers): laps of 0.6–0.8 s near the rim, hits about every 0.6 s, recovery within about 0.3 s, and staying in the stadium while racing.

### What the wiki adds about these parts

- **Galaxy** (29.4 g): three main wings, each split into four sub-wings that curve gently up, with small gaps between the wings. The wings curve into their own gaps, covering the smash points. The upward curve is what lifts the opponent.
- **Earth** (31–33 g): four thick, textured wings on a slight incline with tiny gaps. Near-round, with minimal recoil; a top defense and stamina wheel.
- **R²F:** a rubber flat with six right-hand curves; faster and more aggressive than a plain rubber flat, with much lower stamina.
- **Wide Defense:** outlasts Defense and is easier to push than Wide Ball, but recovers quickly.
- **W105:** its wings are meant to push air up, but the effect is barely noticeable.

## How the game compared, and what changed because of it

| Behaviour | Real | Game before | Game now (v1.2.1) |
| --- | --- | --- | --- |
| Round tips and points, alone | Loop at 0.1–0.26 rev/s, 0.2–0.7 R out, for a minute | Sat at the centre within 10 s | At the slower half-speed time scale they looped (Ball about 0.3 rev/s at 0.2 R for 15–30 s). **At today's real time scale they sit at the centre again** (see 06) |
| Wide Ball against Wide Defense | Wide Defense roams wider | Wide Ball swung widest | Unresolved |
| Rubber flat laps | 1.3–1.6 a second along the wall | 0.1–0.35, about 0.45 R out | Median about 0.7 in Classic Bowl (single runs 0.3–0.9), about 0.76 R out; 0.1–0.4 in ridged stadiums |
| Flat recovery after a hit | 0.2–0.4 s | Rebound speed only; then slow cruising | Rolls straight back up to speed |
| Hit rhythm, flat against defender | About 0.6 s | 0.5–1.2 s | 0.7–1.4 s |
| Upper attack knocking out a tall defender | Yes | No mechanism | `upper` lifts it: 7 of 16 wins at `upper` 0.6, against 0 of 16 without |
| Flat staying in the stadium | Yes | Yes (slow) | Yes in walled stadiums; out in Open Mesa by design |
