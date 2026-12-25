# Exports blueprint assemblies (spec.py) as wheels the game can use:
#   - a model (public/assets/models/<id>.glb): each part its own object (Core, Frame, FramePads,
#     Blade0.. / Bumper0.., Wheel), in world units, Y up, unplaced (the game places the frame per
#     mode itself), a 4D frame centred on its own mid-height so the game can turn it over in place;
#   - its outlines and modes (src/content/drawn.js): each part's rim, sampled round the full turn
#     from the blueprint's own geometry, and for each mode the frame's turn, whether it is turned
#     over, the height it sits at and the top of the stack, so the wheel fights the way it is drawn.
# Needs bpy (Blender's Python or the bpy module) and shapely.
#   python art/blueprints/tools/export_game_model.py              # every drawn wheel
#   python art/blueprints/tools/export_game_model.py quetzal4d    # one
import os, sys, math, json
import bpy, bmesh
from mathutils import Matrix
from shapely.geometry import Polygon, LineString
from shapely import union_all

HERE = os.path.dirname(os.path.abspath(__file__))
BP = os.path.dirname(HERE)
ROOT = os.environ.get('SPINFORGE_ROOT') or os.path.dirname(os.path.dirname(BP))
sys.path.insert(0, BP)
import spec, build  # noqa: E402

MAT_NAME = {'zamak': 'Metal', 'zamak_frame': 'Frame', 'pc_yellow': 'Plastic', 'pc': 'Plastic', 'rubber': 'Rubber', 'steel': 'Dark',
            **{k: 'Ring' for k in spec.MATERIALS if k.startswith('pc_') and k != 'pc_yellow'}}   # energy rings: the game tints 'Ring'
MM = 0.58 / 25.0      # world units per mm across: a 50 mm wheel is the game's 0.58 radius
KZ = 0.40             # heights squeezed to the game's wheel thickness (15 mm -> 0.14)
SAMPLES = 360
# the drawn wheels the game uses, and the game's id for each
WHEELS = {'quetzal4d': 'quetzal4d', 'vortex4d': 'vortex4d', 'aegis4d': 'aegis4d', 'cyclone4d': 'cyclone4d',
          'tempest4d': 'tempest4d', 'eclipse4d': 'eclipse4d', 'phalanx4d': 'phalanx4d', 'variares4d': 'variares4d', 'bulwark4d': 'bulwark4d',
          'aerostrike': 'aerostrike', 'bastion': 'bastion', 'gyrodisc': 'gyrodisc', 'rampart': 'rampart', 'granite': 'granite', 'pyre': 'pyre', 'orbit': 'orbit',
          # Series 3
          'paradox': 'paradox', 'seraph': 'seraph', 'updraft': 'updraft', 'kraken4d': 'kraken4d', 'solaris4d': 'solaris4d',
          # Series 3.3
          'kindle': 'kindle', 'isotherm': 'isotherm',
          # Series 5
          'forgewing': 'forgewing', 'regent': 'regent', 'cinder': 'cinder', 'viper': 'viper', 'gimbal4d': 'gimbal4d',
          # Series 6
          'crest': 'crest', 'equinox': 'equinox', 'fulcrum': 'fulcrum', 'wyrm': 'wyrm', 'serpent': 'serpent', 'nocturne': 'nocturne', 'counter': 'counter',
          **{f'er_{r}': f'ring_{r}' for r in ('narwhal', 'plume', 'mane', 'wyrmscale', 'rampage', 'aquila', 'warden', 'tide', 'swanwing', 'nova', 'corona', 'helix', 'facet', 'circuit')}}

def plan(me):
    me.calc_loop_triangles()
    tris = []
    for t in me.loop_triangles:
        p = [me.vertices[i].co for i in t.vertices]
        poly = Polygon([(round(v.x, 4), round(v.y, 4)) for v in p])
        if poly.area > 1e-7:
            tris.append(poly if poly.is_valid else poly.buffer(0))
    # (snapped to a fine grid: thousands of slivers from fine serrations can upset a plain union)
    return union_all(tris, grid_size=1e-4).buffer(0.001)

def outline(geom, R):
    """The rim's radius (a share of R) at each CCW angle, sampled round the full turn."""
    out = []
    for i in range(SAMPLES):
        a = 2 * math.pi * i / SAMPLES
        ray = LineString([(0, 0), (1.5 * R * math.cos(a), 1.5 * R * math.sin(a))])
        hit = ray.intersection(geom)
        r = 0.0
        for g in getattr(hit, 'geoms', [hit]):
            for x, y in getattr(g, 'coords', []):
                r = max(r, math.hypot(x, y))
        out.append(round(r / R, 4))
    return out

def spin_inertia(me, density):
    """Mass (g) and spin inertia about Z (g mm^2) of a closed mesh in mm: signed tetrahedra
    from the origin, each contributing V/10 * (a^2 + b^2 + c^2 + ab + ac + bc) in x and in y."""
    me.calc_loop_triangles()
    V = I = 0.0
    for t in me.loop_triangles:
        a, b, c = (me.vertices[i].co for i in t.vertices)
        v = a.dot(b.cross(c)) / 6.0
        V += v
        I += v / 10.0 * sum(p * p + q * q + w * w + p * q + p * w + q * w for p, q, w in ((a.x, b.x, c.x), (a.y, b.y, c.y)))
    return abs(V) * density, abs(I) * density

def export(aid):
    asm = spec.get(aid)
    build.clear_scene()
    built, modes = build.build_assembly(asm, bevel=False)
    # geometry in mm as built (left-spin parts already mirrored); outlines want the right-spin
    # drawing, which the game mirrors itself for a left-spin wheel
    R = max(max(math.hypot(v.co.x, v.co.y) for v in ob.data.vertices) for ob in built.values())
    lines = {}
    zr = {}
    mass = inertia = 0.0
    for pid, ob in built.items():
        m_, i_ = spin_inertia(ob.data, spec.MATERIALS[asm.parts[pid].mat]['density'])
        mass += m_; inertia += i_
        g = plan(ob.data)
        o = outline(g, R)
        if asm.spin < 0:        # (the game mirrors a left-spin wheel's outlines itself)
            o = [o[(-i) % SAMPLES] for i in range(SAMPLES)]
        lines[pid] = o
        zs = [v.co.z for v in ob.data.vertices]
        zr[pid] = (min(zs), max(zs))
    # frames (and pads) centre on the frame's own mid-height, so the game can turn them over in place
    fz = zr.get('frame')
    zc = (fz[0] + fz[1]) / 2 if fz else 0.0
    objs = []
    for pid, ob in built.items():
        ob.name = asm.parts[pid].obj
        me = ob.data
        shift = -zc if pid == 'frame' or (pid == 'pads' and spec.pads_owner(asm) == 'frame') else 0.0
        me.transform(Matrix.Translation((0, 0, shift)))
        me.transform(Matrix.Diagonal((MM, MM, MM * KZ, 1.0)))
        me.materials.clear()
        name = 'Inlay' if pid == 'inlay' else MAT_NAME[asm.parts[pid].mat]   # an energy ring's inlay: its second colour
        me.materials.append(bpy.data.materials.get(name) or bpy.data.materials.new(name))
        for c in ob.users_collection:
            c.objects.unlink(ob)
        bpy.context.scene.collection.objects.link(ob)
        objs.append(ob)
    for o in bpy.data.objects:
        o.select_set(o in objs)
    for c in list(bpy.data.collections):
        bpy.data.collections.remove(c)
    out = os.path.join(ROOT, 'public', 'assets', 'models', f'{WHEELS[aid]}.glb')
    bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', use_selection=True, export_apply=True, export_yup=True,
                              export_texcoords=False, export_normals=True, export_materials='EXPORT', export_cameras=False, export_lights=False)
    # modes: the frame's turn (a share of a full turn, the way the game reads it), flip, height
    md = {}
    for m in asm.modes:
        p = m.place.get('frame')
        top = max(zr[k][1] + m.place[k].z for k in m.place) * MM * KZ
        e = {'top': round(top, 4)}
        if p is not None:
            turn = p.rot / 360.0 * (1 if asm.spin >= 0 else -1)
            e.update({'turn': round(turn, 5), 'flip': bool(p.flip), 'frameY': round((p.z + zc) * MM * KZ, 4)})
        seat = asm.doc.get('ring_seat')
        if isinstance(seat, dict):
            seat = seat.get(m.id)
        if seat is not None:
            e['seat'] = round(seat * MM * KZ, 4)     # where the energy ring's body rests: the deck it nests on
        md[m.id] = e
    info = {'radius': round(R * MM, 4), 'outlines': lines, 'modes': md, 'url': f'assets/models/{WHEELS[aid]}.glb',
            'objects': {pid: asm.parts[pid].obj for pid in built}, 'height': round(max(z[1] for z in zr.values()) * MM * KZ, 4),
            # as the blueprint is drawn: its mass (g) and how far out it carries it, in the game's rEff
            # (spin inertia = weight * (0.72 * radius)^2 * rEff, parts.js spinInertia)
            'mass': round(mass, 1), 'rEff': round(inertia / mass / (0.72 * R) ** 2, 3)}
    if asm.kind == 'slide':
        info['slide'] = round(max(abs(m.place['blade0'].slide) for m in asm.modes) * MM, 4)
    print(f'{aid}: R {R:.2f} mm -> radius {R * MM:.3f}, {mass:.1f} g, rEff {info["rEff"]}, {len(built)} objects -> {out}')
    return info

if __name__ == '__main__':
    # run directly (python export_game_model.py ids) or inside Blender (blender -b -P export_game_model.py -- ids)
    args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
    ids = [a for a in args if not a.startswith('-')] or list(WHEELS)
    path = os.path.join(ROOT, 'src', 'content', 'drawn.js')
    data = {}
    if os.path.exists(path):
        txt = open(path).read()
        data = json.loads(txt[txt.index('{'):txt.rindex('}') + 1])
    def write():
      with open(path, 'w', encoding='utf-8', newline='\n') as f:
        f.write('// Generated by art/blueprints/tools/export_game_model.py from the blueprints (art/blueprints/spec.py):\n'
                '// each drawn wheel\'s parts\' rims, sampled round the full turn (a share of the wheel\'s radius, at CCW\n'
                '// angles seen from above, drawn for right spin), and its modes as the blueprint places the frame.\n'
                '// Do not edit by hand: change the blueprint and export again.\n')
        f.write('export const DRAWN = ' + json.dumps(data, separators=(',', ':')) + ';\n')
    for aid in ids:
        data[WHEELS[aid]] = export(aid)
        write()
    print('wrote', path, f'{os.path.getsize(path) // 1024} KB')
