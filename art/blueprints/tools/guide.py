# Writes art/blueprints/BUILD_GUIDE.md: step-by-step Blender instructions for every part, generated
# from spec.py (and the measured results in out/work/*/data.json when present), so the written
# numbers are the same ones the model and the drawings use.
#   python art/blueprints/tools/guide.py
import os, sys, json, math

HERE = os.path.dirname(os.path.abspath(__file__))
BP = os.path.dirname(HERE)
sys.path.insert(0, BP)
import spec  # noqa: E402

WORK = os.path.join(BP, 'out', 'work')

def g(x):
    return f'{x:.3f}'.rstrip('0').rstrip('.') if isinstance(x, float) else str(x)

def sample_table(f, a0, a1, step):
    n = int(round((a1 - a0) / step))
    vals = [(a0 + i * step, f(a0 + i * step)) for i in range(n + 1)]
    lines, row = [], []
    for a, r in vals:
        row.append(f'{a:7.2f}:{r:6.2f}')
        if len(row) == 6:
            lines.append('  '.join(row)); row = []
    if row:
        lines.append('  '.join(row))
    return '\n'.join(lines)

def describe(kind, p):
    sign = 'ADD' if kind == 'add' else 'CUT'
    rot = f', then rotate {g(p.rot)} deg about Z' if p.rot else ''
    out = []
    if p.kind == 'revolve':
        pts = ' '.join(f'({g(r)}, {g(z)})' for r, z in p.profile)
        out.append(f'**{sign} revolve** "{p.label}": turn the closed (r, z) profile {pts} a full 360 deg about Z ({p.seg} segments){rot}.')
    elif p.kind == 'sphere':
        out.append(f'**{sign} sphere** "{p.label}": radius {g(p.r)}, centre ({g(p.c[0])}, {g(p.c[1])}, {g(p.c[2])}) ({p.seg} segments){rot}.')
    elif p.kind == 'prism':
        pts = ' '.join(f'({x:.3f}, {y:.3f})' for x, y in p.pts)
        if len(p.pts) > 12:
            xs = [x for x, y in p.pts]; ys = [y for x, y in p.pts]
            cx, cy = sum(xs) / len(xs), sum(ys) / len(ys)
            out.append(f'**{sign} prism** "{p.label}": {len(p.pts)}-point outline centred near ({cx:.2f}, {cy:.2f}), extruded Z {g(p.z0)} to {g(p.z1)}{rot}. Points (x, y):')
            out.append('```\n' + '\n'.join(' '.join(f'({x:.3f},{y:.3f})' for x, y in p.pts[i:i + 6]) for i in range(0, len(p.pts), 6)) + '\n```')
        else:
            out.append(f'**{sign} prism** "{p.label}": outline (x, y) {pts}, extruded Z {g(p.z0)} to {g(p.z1)}{rot}.')
    elif p.kind == 'silhouette':
        if sum(len(L) for L in p.loops) > 60:   # a traced outline: too long to list, it is in its trace file
            loops = f'{len(p.loops)} loop(s), {sum(len(L) for L in p.loops)} points, traced (the points are in reference/rings/trace_<id>.json; series4.ring_traced derives this outline from them)'
        else:
            loops = '; '.join(f'loop {i + 1} ({"outside" if i == 0 else "hole"}): ' + ' '.join(f'({x:.3f},{y:.3f})' for x, y in L) for i, L in enumerate(p.loops))
        out.append(f'**{sign} silhouette** "{p.label}": an outline with holes, extruded Z {g(p.z0)} to {g(p.z1)}{rot}. {loops}.')
    else:
        def side(v, what):
            if callable(v):
                return f'{what} = {v.text}' if hasattr(v, 'text') else f'{what} varies (see table)'
            return f'{what} = {g(v)}'
        out.append(f'**{sign} polar sweep** "{p.label}": from {g(p.a0)} to {g(p.a1)} deg (one column every {g(p.step)} deg, {len(p.rows)} across the radius); '
                   f'{side(p.r_in, "r_in")}; {side(p.r_out, "r_out")}; {side(p.z0, "z_bottom")}; {side(p.z1, "z_top")}{rot}.')
        if callable(p.r_out) and getattr(p.r_out, 'args', 'a') == 'a':
            span = p.a1 - p.a0
            a1 = p.a0 + (120 if span >= 359 and 'frac(a/120)' in getattr(p.r_out, 'text', '') else 180 if span >= 359 and 'frac(a/180)' in getattr(p.r_out, 'text', '') else 60 if span >= 359 else span)
            step = 2.0 if (a1 - p.a0) > 40 else 1.0
            out.append(f'r_out sampled (angle deg : radius mm){" over one repeat" if span >= 359 else ""}:\n```\n' + sample_table(p.r_out, p.a0, a1, step) + '\n```')
    return out

def part_section(asm, pid, part, data):
    L = [f'#### {part.name}', '',
         f'Object name **`{part.obj}`** · material **{spec.MATERIALS[part.mat]["name"]}** · bevel {g(part.bevel)} mm (2 segments, edges sharper than 35 deg)' +
         (' · **mirror in Y as the last step (left spin)**' if part.mirror else '')]
    if data and pid in data['parts']:
        p = data['parts'][pid]
        L.append(f'Expected when done: volume {p["volume"]:.0f} mm³, mass {p["mass"]:.2f} g, Z {g(p["z"][0])} to {g(p["z"][1])}, largest radius {p["rmax"]:.2f} mm.')
    L.append('')
    for i, (kind, prim) in enumerate(part.ops):
        d = describe(kind, prim)
        L.append(f'{i + 1}. ' + d[0])
        for extra in d[1:]:
            L.append('')
            L.append('   ' + extra.replace('\n', '\n   '))
    L.append('')
    return L

def mode_section(asm, data):
    L = ['#### Modes', '', '| Mode | Part | Rotate about Z | Turned over | Local Z0 placed at | Slide | Expected height | Checks |', '|---|---|---|---|---|---|---|---|']
    for m in asm.modes:
        md = data['modes'].get(m.id, {}) if data else {}
        ok = ('passed' if md.get('ok') else 'FAILED') if 'ok' in md else '-'
        for k, p in m.place.items():
            L.append(f'| {m.name} | {asm.parts[k].obj} | {p.rot:+.2f} deg | {"yes" if p.flip else "no"} | {p.z:g} | {p.slide:+g} mm along {p.slide_dir:g} deg | '
                     f'{md.get("height", m.height):g} (spec {m.height:g}) | {ok} |')
    L.append('')
    for m in asm.modes:
        L.append(f'- **{m.name}**: {m.blurb}')
        md = data['modes'].get(m.id, {}) if data else {}
        if md.get('checks'):
            L.append('  Checks: ' + '; '.join(f'{k} = {v:g}' for k, v in md['checks'].items()))
    L.append('')
    return L

HEAD = r'''# Spinforge Arena: Blender build guide

Generated by `art/blueprints/tools/guide.py` from `art/blueprints/spec.py`. The drawing sheets
(`art/blueprints/sheets/`) and the reference builder (`art/blueprints/build.py`) use the same numbers,
so a model built from this guide matches the drawings exactly.

## Quick start for an agent with Blender

The fastest correct route is to run the reference builder inside Blender. It needs nothing but Blender:

```
blender -b -P art/blueprints/build.py -- quetzal4d            # one assembly -> art/blueprints/out/blend/quetzal4d.blend
blender -b -P art/blueprints/build.py -- all --glb            # everything, plus a .glb each (metres, Y up)
```

Through a Blender tool that runs Python, `exec` the file after setting `sys.argv`, or import it and call
`build.build_assembly(spec.get('quetzal4d'))`. To build by hand, follow the steps below: every part is a
short, ordered list of primitives, each mapped to one Blender operation.

## Conventions

- Millimetres. Build with 1 Blender unit = 1 mm (scene unit scale 0.001).
- Z up along the spin axis, origin on the axis. Z = 0 is the lowest face of the part.
- Angles in degrees, counter-clockwise from +X, seen from above. `a` in a formula is that angle.
- Right spin turns clockwise seen from above, so a protrusion's leading face is its low-angle side.
  Left-spin parts are built as written and then mirrored in Y (`scale y = -1`, apply, flip normals).
- `smoothstep(e0, e1, x)` = t²(3 - 2t) with t = clamp((x - e0)/(e1 - e0), 0, 1). `frac(x)` = x - floor(x).
  `lin(e0, e1, x)` = clamp((x - e0)/(e1 - e0), 0, 1).

## The four operations

1. **Revolve**: a closed (r, z) profile turned 360° about Z. Points with r = 0 sit on the axis and must be
   merged (one vertex). In bmesh: make the ring of verts at each of `seg` angles and bridge consecutive rings,
   or draw the profile and use a Screw modifier (360°, `seg` steps), then merge by distance.
2. **Polar sweep**: a solid swept round the axis from angle a0 to a1. At each angle `a` (one column every
   `step` degrees) it fills radius `r_in(a)`..`r_out(a)` and height `z_bottom`..`z_top`. When a height depends
   on the radius as well (written with `r`), sample it at 15 radii across each column. Build it as a grid:
   top surface, bottom surface, outer wall, inner wall and, if it isn't a full circle, two flat end caps.
3. **Prism**: a flat outline (x, y) extruded from z0 to z1.
4. **Boolean**: every primitive is a closed mesh. **ADD** = union into the part, **CUT** = difference from it,
   strictly in the order listed. Group consecutive ADDs (or CUTs) into one Boolean modifier with a collection
   operand. Use the **Manifold** solver (Blender 4.5+); Exact also works, more slowly. Primitives overlap their
   neighbours by 0.05 to 0.1 mm on purpose, so nothing is joined on a coplanar face.

After the booleans: Limited Dissolve at 1° (merges the sweep grid on flat faces), a **Bevel** of the listed width
(2 segments, angle limit 35°, clamp overlap on), shade smooth with sharp edges above 30°, then the mirror
for left-spin parts.

## Modes are placements, never new parts

A 4D wheel is a core and a frame (Eclipse also has a rubber wheel, `CorePads`, bonded to its base under a metal upper frame). Each mode places the
**same** frame mesh on the **same** core: `world = translate(0, 0, Z0) · rotateZ(rot) · flip?(frame)`, where
flip = rotate 180° about the frame's own X axis inside its own height range (its plan view is mirrored).
Use linked duplicates, one collection per mode (`<id> mode <mode>`). Phalanx and Vari-Ares blades
slide along their own line: `translate(slide · (cos d, sin d, 0))`.

Check every mode as the reference build did, with boolean INTERSECT on the unbevelled meshes:
- core ∩ frame volume < 0.5 mm³ (no clipping);
- frame moved 0.05 mm down: the overlap is > 0 (it rests on the core);
- frame turned ±1.5° about Z: the overlap is > 0 both ways (it is locked against turning).

## Naming and export for the game

- Objects: `Core`, `Frame`, `FramePads`, `CorePads`, `Blade0`..`Blade2`, `Wheel`, `Track`, `Tip`, `Body`, `Needle`, `Sleeve`.
- The game (`src/render.js`, `modelPiece`) recolours model materials by name: name the core's metal
  **`Metal`**, the frame's metal **`Frame`**, any dark inset **`Dark`**. Rubber can stay `Rubber`.
- Game units: a wheel's radius in `src/content/wheels.js` (`radius`, e.g. 0.58) corresponds to its largest
  radius here (e.g. 25.0 mm), so scale by `radius / R_mm` (Tempest: 0.58 / 25.0 = 0.0232). Export glTF
  Y up, modifiers applied, then compress with `gltfpack -cc -kn -km` as `phalanx4d.glb` was.
- 4D wheels in the game place the frame themselves per mode, so export the core and frame unrotated
  (as built in their own part collection), not a mode collection.

'''

def main():
    L = [HEAD]
    toc = []
    body = []
    for asm in spec.all_assemblies() + spec.game_wheels():
        p = os.path.join(WORK, asm.id, 'data.json')
        data = json.load(open(p)) if os.path.exists(p) else None
        anchor = asm.id
        toc.append(f'- [{asm.name}](#{anchor}) ({asm.kind})')
        body.append(f'<a id="{anchor}"></a>\n### {asm.name}')
        body.append('')
        body.append(asm.summary)
        body.append('')
        if asm.game:
            body.append('In the game: ' + ', '.join(f'{k} `{v}`' for k, v in asm.game.items()) + '.')
            body.append('')
        if data:
            body.append(f'Computed mass {data["mass_total"]:.2f} g' + (f' (source sheet {asm.doc["mass"]} g)' if asm.doc.get('mass') else '') + '.')
            body.append('')
        for n in asm.notes:
            body.append(f'> {n}')
        if asm.notes:
            body.append('')
        if asm.index:
            body.append('Index angles (deg, as assembled): ' + '; '.join(f'{lab}: {", ".join(f"{a:g}" for a in angs)}' for lab, angs in asm.index) + '.')
            body.append('')
        for pid, part in asm.parts.items():
            body += part_section(asm, pid, part, data)
        if len(asm.modes) > 1 or asm.kind in ('4d', 'slide'):
            body += mode_section(asm, data)
    L.append('## Parts\n')
    L += toc
    L.append('')
    L += body
    out = os.path.join(BP, 'BUILD_GUIDE.md')
    with open(out, 'w', encoding='utf-8', newline='\n') as f:
        f.write('\n'.join(L))
    print('wrote', out, sum(len(x) for x in L), 'chars')

if __name__ == '__main__':
    main()
