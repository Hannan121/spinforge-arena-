# Builds Spinforge Arena parts in Blender from spec.py. Pure bpy + bmesh, so it runs inside
# Blender (blender -b -P build.py -- <ids>) or with the bpy module (python build.py <ids>).
#
#   python build.py quetzal4d            build one assembly, all modes, save out/blend/quetzal4d.blend
#   python build.py all --glb            every assembly, and a .glb per assembly (in metres)
#
# Each part is made the way the guide describes it: every `add` primitive is a closed mesh,
# unioned in order; every `cut` is subtracted (boolean, Manifold solver, Exact as fallback);
# then a bevel, then the left-spin mirror if the part has one. Modes are collections of
# linked duplicates, placed exactly as spec.Place says.
import os, sys, math
import bpy, bmesh
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import spec  # noqa: E402

# ------------------------------------------------------------------ mesh primitives ----
def _bm_from(verts, faces):
    bm = bmesh.new()
    vs = [bm.verts.new(v) for v in verts]
    for f in faces:
        ids = []
        for i in f:
            if not ids or ids[-1] != i:
                ids.append(i)
        if len(ids) > 1 and ids[0] == ids[-1]:
            ids.pop()
        if len(set(ids)) >= 3:
            try:
                bm.faces.new([vs[i] for i in ids])
            except ValueError:
                pass
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm

def mesh_revolve(p):
    S = p.seg
    verts, faces, idx = [], [], {}
    def vid(s, k):
        r, z = p.profile[k]
        key = ('axis', k) if r < 1e-9 else (s % S, k)
        if key not in idx:
            a = 2 * math.pi * (s % S) / S
            idx[key] = len(verts)
            verts.append((r * math.cos(a), r * math.sin(a), z))
        return idx[key]
    K = len(p.profile)
    for s in range(S):
        for k in range(K):
            k2 = (k + 1) % K
            faces.append([vid(s, k), vid(s + 1, k), vid(s + 1, k2), vid(s, k2)])
    return _bm_from(verts, faces)

def mesh_polar(p):
    full = abs(p.a1 - p.a0) >= 360 - 1e-9
    n = max(2, int(round(abs(p.a1 - p.a0) / p.step)))
    angles = [p.a0 + (p.a1 - p.a0) * i / n for i in range(n if full else n + 1)]
    rows = p.rows
    J = len(rows)
    verts, top, bot = [], [], []
    for a in angles:
        ri, ro = spec.val(p.r_in, a), spec.val(p.r_out, a)
        if ro < ri + 0.02:
            ro = ri + 0.02
        ca, sa = math.cos(math.radians(a)), math.sin(math.radians(a))
        tcol, bcol = [], []
        for rho in rows:
            r = ri + rho * (ro - ri)
            z0 = p.z0(a, r) if getattr(p.z0, 'args', 'a') == 'ar' else spec.val(p.z0, a)
            z1 = p.z1(a, r) if getattr(p.z1, 'args', 'a') == 'ar' else spec.val(p.z1, a)
            if z1 < z0 + 0.02:
                z1 = z0 + 0.02
            tcol.append(len(verts)); verts.append((r * ca, r * sa, z1))
            bcol.append(len(verts)); verts.append((r * ca, r * sa, z0))
        top.append(tcol); bot.append(bcol)
    faces = []
    N = len(angles)
    for i in range(N if full else N - 1):
        i2 = (i + 1) % N
        for j in range(J - 1):
            faces.append([top[i][j], top[i2][j], top[i2][j + 1], top[i][j + 1]])
            faces.append([bot[i][j], bot[i][j + 1], bot[i2][j + 1], bot[i2][j]])
        faces.append([top[i][J - 1], top[i2][J - 1], bot[i2][J - 1], bot[i][J - 1]])
        faces.append([top[i][0], bot[i][0], bot[i2][0], top[i2][0]])
    if not full:
        faces.append([top[0][j] for j in range(J)] + [bot[0][j] for j in reversed(range(J))])
        faces.append([top[N - 1][j] for j in reversed(range(J))] + [bot[N - 1][j] for j in range(J)])
    return _bm_from(verts, faces)

def mesh_prism(p):
    pts = p.pts
    n = len(pts)
    verts = [(x, y, p.z0) for x, y in pts] + [(x, y, p.z1) for x, y in pts]
    faces = [list(range(n)), [n + i for i in range(n)]]
    for i in range(n):
        j = (i + 1) % n
        faces.append([i, j, n + j, n + i])
    return _bm_from(verts, faces)

def mesh_silhouette(p):
    bm = bmesh.new()
    edges = []
    for loop in p.loops:
        vs = [bm.verts.new((x, y, p.z0)) for x, y in loop]
        for i in range(len(vs)):
            edges.append(bm.edges.new((vs[i], vs[(i + 1) % len(vs)])))
    bmesh.ops.triangle_fill(bm, use_beauty=True, use_dissolve=False, edges=edges)
    faces = [f for f in bm.faces]
    ext = bmesh.ops.extrude_face_region(bm, geom=faces)
    top = [v for v in ext['geom'] if isinstance(v, bmesh.types.BMVert)]
    bmesh.ops.translate(bm, verts=top, vec=(0, 0, p.z1 - p.z0))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm

def mesh_sphere(p):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=p.seg, v_segments=p.seg // 2, radius=p.r)
    bmesh.ops.translate(bm, verts=bm.verts, vec=p.c)
    return bm

def prim_bmesh(p):
    bm = {'revolve': mesh_revolve, 'polar': mesh_polar, 'prism': mesh_prism, 'silhouette': mesh_silhouette, 'sphere': mesh_sphere}[p.kind](p)
    if p.rot:
        bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(math.radians(p.rot), 3, 'Z'))
    return bm

# ------------------------------------------------------------------ scene helpers -------
def new_obj(name, bm, coll=None):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(name, me)
    (coll or bpy.context.scene.collection).objects.link(ob)
    return ob

def get_coll(name, parent=None):
    c = bpy.data.collections.get(name) or bpy.data.collections.new(name)
    if not any(ch is c for ch in (parent.children if parent else bpy.context.scene.collection.children)):
        (parent.children if parent else bpy.context.scene.collection.children).link(c)
    return c

def apply_modifiers(ob):
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    old = ob.data
    ob.modifiers.clear()
    ob.data = me
    if old.users == 0:
        bpy.data.meshes.remove(old)

def boolean(ob, coll, op):
    m = ob.modifiers.new(op, 'BOOLEAN')
    m.operation = op
    m.operand_type = 'COLLECTION'
    m.collection = coll
    try:
        m.solver = 'MANIFOLD'
    except TypeError:
        m.solver = 'EXACT'
    apply_modifiers(ob)
    if len(ob.data.polygons) == 0 and m.solver != 'EXACT':
        raise RuntimeError('boolean emptied the part')

def material(key):
    name = 'M_' + key
    m = bpy.data.materials.get(name)
    if m:
        return m
    d = spec.MATERIALS[key]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes.get('Principled BSDF')
    b.inputs['Base Color'].default_value = (*d['color'], 1)
    b.inputs['Metallic'].default_value = d['metallic']
    b.inputs['Roughness'].default_value = d['rough']
    m.diffuse_color = (*d['color'], 1)
    return m

def mark_sharp(me, angle=30):
    me.shade_smooth()
    try:
        me.set_sharp_from_angle(angle=math.radians(angle))
    except Exception:
        pass

# ------------------------------------------------------------------ parts ---------------
def build_part(part, name=None, bevel=True):
    """Build one spec.Part. Returns the object (bevelled unless bevel=False); its unbevelled
    mesh is kept in ob['sharp_mesh'] for measuring."""
    name = name or part.obj
    scratch = get_coll('_scratch')
    ob = None
    ops = list(part.ops)
    i = 0
    while i < len(ops):
        kind = ops[i][0]
        j = i
        while j < len(ops) and ops[j][0] == kind:
            j += 1
        group = [p for _, p in ops[i:j]]
        if ob is None:
            if kind != 'add':
                raise ValueError(f'{part.id}: the first operation must add material')
            ob = new_obj(name, prim_bmesh(group[0]))
            group = group[1:]
        if group:
            tmp = bpy.data.collections.new('_ops')
            scratch.children.link(tmp)
            for k, p in enumerate(group):
                new_obj(f'_op{k}', prim_bmesh(p), tmp)
            boolean(ob, tmp, {'add': 'UNION', 'cut': 'DIFFERENCE', 'and': 'INTERSECT'}[kind])
            for o in list(tmp.objects):
                bpy.data.meshes.remove(o.data)
            bpy.data.collections.remove(tmp)
        i = j
    me = ob.data
    if part.mirror:
        me.transform(Matrix.Scale(-1, 4, (0, 1, 0)))
        me.flip_normals()
    me.materials.append(material(part.mat))
    sharp = me.copy(); sharp.name = name + '_sharp'
    ob['sharp_mesh'] = sharp.name
    mark_sharp(sharp)
    if bevel and part.bevel > 0:
        # merge the fine sweep grid on flat faces first, or the bevel clamps itself to nothing
        bm = bmesh.new(); bm.from_mesh(ob.data)
        bmesh.ops.dissolve_limit(bm, angle_limit=math.radians(1.0), verts=bm.verts, edges=bm.edges)
        bm.to_mesh(ob.data); bm.free()
        b = ob.modifiers.new('Bevel', 'BEVEL')
        b.width = part.bevel; b.segments = 2; b.limit_method = 'ANGLE'; b.angle_limit = math.radians(35)
        b.harden_normals = False; b.use_clamp_overlap = True
        apply_modifiers(ob)
    mark_sharp(ob.data)
    return ob

def placement_matrix(place, zrange):
    m = Matrix.Identity(4)
    if place.flip:
        zmin, zmax = zrange
        m = Matrix.Translation((0, 0, zmin + zmax)) @ Matrix.Rotation(math.pi, 4, 'X')
    m = Matrix.Rotation(math.radians(place.rot), 4, 'Z') @ m
    d = math.radians(place.slide_dir)
    return Matrix.Translation((place.slide * math.cos(d), place.slide * math.sin(d), place.z)) @ m

def zrange(me):
    zs = [v.co.z for v in me.vertices]
    return (min(zs), max(zs))

def build_assembly(asm, bevel=True):
    """Every part once (in collection '<id> parts'), then one collection per mode holding
    placed copies (linked mesh data, placed by object transform)."""
    root = get_coll(asm.id)
    parts_c = get_coll(f'{asm.id} parts', root)
    built = {}
    for pid, part in asm.parts.items():
        ob = build_part(part, f'{asm.id}.{part.obj}', bevel)
        for c in ob.users_collection:
            c.objects.unlink(ob)
        parts_c.objects.link(ob)
        built[pid] = ob
    modes = {}
    for mode in asm.modes:
        mc = get_coll(f'{asm.id} mode {mode.id}', root)
        placed = {}
        for pid, pl in mode.place.items():
            if pl.hide:  # not in this mode (a VH riser left off)
                continue
            src = built[pid]
            ob = bpy.data.objects.new(f'{asm.id}.{mode.id}.{asm.parts[pid].obj}', src.data)
            ob.matrix_world = placement_matrix(pl, zrange(src.data))
            mc.objects.link(ob)
            placed[pid] = ob
        modes[mode.id] = placed
    parts_c.hide_render = True
    return built, modes

def clear_scene():
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    for c in list(bpy.data.collections):
        bpy.data.collections.remove(c)
    for m in list(bpy.data.meshes):
        bpy.data.meshes.remove(m)

def export_glb(asm, modes, path):
    """One .glb per assembly in metres (Y up), the first mode as placed. Scale it to the game's
    radius on load, or see the guide for the game's units."""
    for o in bpy.data.objects:
        o.select_set(False)
    first = modes[asm.modes[0].id]
    for o in first.values():
        o.select_set(True)
    bpy.context.scene.unit_settings.scale_length = 0.001
    # mm -> m through a temporary scale on export
    for o in first.values():
        o.matrix_world = Matrix.Scale(0.001, 4) @ o.matrix_world
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=True, export_yup=True)
    for o in first.values():
        o.matrix_world = Matrix.Scale(1000, 4) @ o.matrix_world

if __name__ == '__main__':
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
    ids = [a for a in argv if not a.startswith('--')]
    out = os.path.join(HERE, 'out', 'blend'); os.makedirs(out, exist_ok=True)
    asms = spec.all_assemblies() if (not ids or ids == ['all']) else [spec.get(i) for i in ids]
    for asm in asms:
        clear_scene()
        bpy.context.scene.unit_settings.system = 'METRIC'
        bpy.context.scene.unit_settings.scale_length = 0.001
        built, modes = build_assembly(asm)
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out, asm.id + '.blend'))
        if '--glb' in argv:
            export_glb(asm, modes, os.path.join(out, asm.id + '.glb'))
        print('built', asm.id, {k: len(v.data.polygons) for k, v in built.items()})
