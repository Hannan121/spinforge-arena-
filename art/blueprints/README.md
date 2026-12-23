# Part blueprints

Accurate drawings and Blender build data for Spinforge Arena's parts: ten 4D wheels, thirteen single-piece
wheels, seventeen spin tracks, nine performance tips and fourteen energy rings. Everything here comes from one file, `spec.py`
(the Series 3 parts, 3.1's latch-point wheels, 3.2's ring-out and skid parts and 3.3's metal tips, VH, AR145, Kindle,
Isotherm and four rings are in `series3.py`, which it includes).

| File | What it is |
| --- | --- |
| `sheets/Spinforge_Blueprints.pdf` | All drawing sheets in one PDF (the PNGs in `sheets/` are the same pages) |
| `BUILD_GUIDE.md` | Step-by-step Blender instructions for every part, with every number, for a person or an agent |
| `spec.py` | The single source of truth: each part as an ordered list of solid operations (revolve, polar sweep, prism; add or cut), and each mode as a placement of the same parts |
| `build.py` | The reference Blender builder: pure `bpy`/`bmesh`, builds any part and every mode from `spec.py` |
| `tools/analyse.py` | Builds everything, checks every mode, measures it, renders the views and cuts the sections |
| `tools/sheets.py` | Lays the renders out as drawing sheets with dimensions, sections and index angles |
| `tools/guide.py` | Writes `BUILD_GUIDE.md` from `spec.py` and the measured results |

## How a fusion wheel is built

Measured from a real wheel (40.0 across, 6.9 tall) and photos: a flat deck plate round the hub, a raised
cup wall that the energy ring nests in, and rim blocks that stand on the deck with flat, chamfered facets
and through-windows. A wheel stands about 0.17 of its diameter tall, 8.6 to 9.2 at our 50.0. Kindle and
Isotherm are built that way from two helpers in `series3.py`: `fw_base` (collar, deck and its windows,
cup wall) and `fw_block` (a rim block with a roofed top and chamfers, every face linear across the radius).

## How the energy rings are drawn

The ten energy rings are traced from the owner's design sheet, `reference/rings/er_master_10.webp`.
`tools/trace_rings.py` (run with Blender's Python) finds each ring's outline, the lines drawn on it and
its second-colour inlays, scales them to the diameter the sheet gives, and writes
`reference/rings/trace_<id>.json` with an overlay PNG to check the trace by eye. `ring_traced` in
`series4.py` builds each one on the hub the sheet draws (a bore with two keys, a hub annulus, two
windows left and right) over our boss into the wheel's bore. The creature is the ring: its outline is
the traced one, each region between the drawn lines is domed down to the lines (`RELIEF`), and an inlay
is a second part in its own colour, set flush. Nothing stands proud of the ring. To change a ring, change
the sheet and trace it again.

## Why the modes are right now

A 4D wheel is two rigid parts. The source sheets drew each mode as if the parts had changed shape;
here a mode can only **place** the same frame on the same core: turn it about the axis, turn it over,
and set the height it seats at (or, for Phalanx and Vari-Ares, slide the blades along their channels).
`tools/analyse.py` assembles every mode in Blender and checks it with boolean intersections of the real
meshes: the parts share no volume, the frame rests on the core, and the frame is locked against turning.
All 36 multi-part mode and state configurations pass (a part a mode leaves off, `Place(hide=True)`, is not built into it) (Blender 5.0.1, December 2026), and every assembly's height matches `spec.py`.

## Build a model

```
blender -b -P art/blueprints/build.py -- tempest4d          # -> art/blueprints/out/blend/tempest4d.blend
blender -b -P art/blueprints/build.py -- all --glb          # everything, plus .glb files
```

Or follow `BUILD_GUIDE.md` by hand with any Blender tools. For the game, name materials `Metal`, `Frame` and
`Dark`, scale by the wheel's game radius over its radius in millimetres, and add `model` to the wheel in
`src/content/wheels.js`, as Phalanx 4D does (see the guide's last section of conventions).

## Regenerate the drawings

Needs Blender's Python (or the `bpy` module from PyPI, Python 3.11) with `shapely` and `matplotlib`:

```
python art/blueprints/tools/analyse.py      # build, check, render: art/blueprints/out/work/
python art/blueprints/tools/sheets.py       # sheets: art/blueprints/sheets/
python art/blueprints/tools/guide.py        # BUILD_GUIDE.md
```

Or inside Blender itself (5.0 works; give its Python the packages once with
`<blender>/5.0/python/bin/python -m pip install shapely matplotlib pillow`), passing ids after `--`:

```
blender -b -P art/blueprints/tools/analyse.py -- updraft t70     # build, check, render
blender -b -P art/blueprints/tools/export_game_model.py -- updraft   # the game's model and outline (then gltfpack -cc -kn -km)
blender -b -P art/blueprints/tools/export_game_model.py --          # every game wheel and ring
<blender>/5.0/python/bin/python art/blueprints/tools/sheets.py     # needs no bpy
```
