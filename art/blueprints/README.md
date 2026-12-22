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
