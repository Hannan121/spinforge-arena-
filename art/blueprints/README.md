# Part blueprints

Accurate drawings and Blender build data for Spinforge Arena's parts: eight 4D wheels, four single-piece
wheels, nine spin tracks and three performance tips. Everything here comes from one file, `spec.py`.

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
All 16 mode and state configurations pass.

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
