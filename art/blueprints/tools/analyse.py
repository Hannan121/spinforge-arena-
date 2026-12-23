# Builds every assembly (build.py), verifies each mode, measures it, and renders the views and
# sections the drawing sheets use. Development tool: needs the bpy module (or Blender's Python)
# plus shapely. Run from the repository:
#   python art/blueprints/tools/analyse.py [ids...]        -> art/blueprints/out/work/<id>/
import os, sys, json, math, time
import bpy, bmesh
from mathutils import Matrix, Vector
from shapely.geometry import Polygon, MultiPolygon, LineString
from shapely.ops import unary_union, polygonize

HERE = os.path.dirname(os.path.abspath(__file__))
BP = os.path.dirname(HERE)
sys.path.insert(0, BP)
import spec, build  # noqa: E402

OUT = os.path.join(BP, 'out', 'work')
RES = 1100

# ------------------------------------------------------------------ geometry helpers ----
def world_mesh(ob, extra=None):
    me = ob.data.copy()
    m = ob.matrix_world.copy()
    if extra is not None:
        m = extra @ m
    me.transform(m)
    return me

def sharp_of(ob):
    """The unbevelled mesh of a built or placed object."""
    src = ob.data
    name = None
    for o in bpy.data.objects:
        if o.data is src and 'sharp_mesh' in o:
            name = o['sharp_mesh']
    return bpy.data.meshes[name] if name else src

def temp_obj(me, name='_t'):
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    return ob

def volume_of(me):
    bm = bmesh.new(); bm.from_mesh(me)
    v = abs(bm.calc_volume()); bm.free()
    return v

def intersect_volume(a, b, ma=None, mb=None):
    """Volume shared by two placed objects (their unbevelled meshes); ma/mb extra transforms."""
    A = temp_obj(world_mesh_sharp(a, ma), '_A'); B = temp_obj(world_mesh_sharp(b, mb), '_B')
    mod = A.modifiers.new('i', 'BOOLEAN'); mod.operation = 'INTERSECT'; mod.object = B
    try:
        mod.solver = 'MANIFOLD'
    except TypeError:
        mod.solver = 'EXACT'
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(A.evaluated_get(dg))
    v = volume_of(me)
    for o in (A, B):
        m = o.data; bpy.data.objects.remove(o); bpy.data.meshes.remove(m)
    bpy.data.meshes.remove(me)
    return v

def world_mesh_sharp(ob, extra=None):
    me = sharp_of(ob).copy()
    m = ob.matrix_world.copy()
    if extra is not None:
        m = extra @ m
    me.transform(m)
    return me

def plan_polys(ob, sharp=True):
    me = world_mesh_sharp(ob) if sharp else world_mesh(ob)
    me.calc_loop_triangles()
    tris = []
    for t in me.loop_triangles:
        p = [me.vertices[i].co for i in t.vertices]
        poly = Polygon([(v.x, v.y) for v in p])
        if poly.area > 1e-6:
            tris.append(poly)
    bpy.data.meshes.remove(me)
    # (snapped to a fine grid: fine serrations make slivers that can upset a plain union)
    try:
        u = unary_union(tris)
    except Exception:
        from shapely import union_all
        u = union_all(tris, grid_size=1e-4)
    u = u.buffer(0.002).buffer(-0.002).simplify(0.01)
    return geom_to_list(u)

def geom_to_list(g):
    polys = [g] if isinstance(g, Polygon) else list(getattr(g, 'geoms', []))
    out = []
    for p in polys:
        if p.is_empty or p.area < 0.01:
            continue
        out.append({'ext': [list(c) for c in p.exterior.coords], 'holes': [[list(c) for c in h.coords] for h in p.interiors]})
    return out

def section_polys(ob, angle_deg):
    """Cut through the axis along the line at angle_deg: (s, z) where s runs along that line."""
    me = world_mesh_sharp(ob, Matrix.Rotation(-math.radians(angle_deg), 4, 'Z'))
    bm = bmesh.new(); bm.from_mesh(me)
    res = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, 0), plane_no=(0, 1, 0), dist=1e-6)
    segs = []
    for e in res['geom_cut']:
        if isinstance(e, bmesh.types.BMEdge):
            a, b = e.verts
            if abs(a.co.y) < 1e-4 and abs(b.co.y) < 1e-4:
                segs.append(LineString([(a.co.x, a.co.z), (b.co.x, b.co.z)]))
    bm.free(); bpy.data.meshes.remove(me)
    if not segs:
        return []
    polys = list(polygonize(unary_union(segs)))
    g = Polygon()
    for p in sorted(polys, key=lambda p: -p.area):
        g = g.symmetric_difference(p)
    return geom_to_list(g.buffer(0))

def extents(objs):
    zs, rs = [], []
    for ob in objs:
        me = world_mesh_sharp(ob)
        for v in me.vertices:
            zs.append(v.co.z); rs.append(math.hypot(v.co.x, v.co.y))
        bpy.data.meshes.remove(me)
    return min(zs), max(zs), max(rs)

# ------------------------------------------------------------------ drawing materials ---
def toon_material(key):
    name = 'T_' + key
    m = bpy.data.materials.get(name)
    if m:
        return m
    col = spec.MATERIALS[key]['color']
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear()
    geo = nt.nodes.new('ShaderNodeNewGeometry')
    dot = nt.nodes.new('ShaderNodeVectorMath'); dot.operation = 'DOT_PRODUCT'
    L = Vector((0.35, -0.5, 0.8)).normalized()
    dot.inputs[1].default_value = L
    ab = nt.nodes.new('ShaderNodeMath'); ab.operation = 'ABSOLUTE'
    mr = nt.nodes.new('ShaderNodeMapRange')
    mr.inputs['From Min'].default_value = 0; mr.inputs['From Max'].default_value = 1
    mr.inputs['To Min'].default_value = 0.62; mr.inputs['To Max'].default_value = 1.05
    mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY'
    mix.inputs['Factor'].default_value = 1.0
    mix.inputs[6].default_value = (*col, 1)
    em = nt.nodes.new('ShaderNodeEmission')
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    nt.links.new(geo.outputs['Normal'], dot.inputs[0])
    nt.links.new(dot.outputs['Value'], ab.inputs[0])
    nt.links.new(ab.outputs[0], mr.inputs['Value'])
    nt.links.new(mr.outputs['Result'], mix.inputs[7])
    nt.links.new(mix.outputs[2], em.inputs['Color'])
    nt.links.new(em.outputs[0], out.inputs['Surface'])
    return m

def setup_render():
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.samples = 10
    sc.cycles.use_denoising = False
    sc.cycles.device = 'CPU'
    sc.render.film_transparent = True
    sc.view_settings.view_transform = 'Standard'
    sc.render.use_freestyle = True
    sc.render.line_thickness_mode = 'ABSOLUTE'
    sc.render.line_thickness = 1.25
    vl = sc.view_layers[0]
    vl.use_freestyle = True
    fs = vl.freestyle_settings
    fs.crease_angle = math.radians(140)
    ls = fs.linesets[0] if fs.linesets else fs.linesets.new('L')
    ls.select_by_visibility = True
    ls.select_by_edge_types = True
    ls.select_silhouette = True; ls.select_border = True; ls.select_crease = True
    ls.linestyle.color = (0.05, 0.06, 0.08)
    if not sc.world:
        sc.world = bpy.data.worlds.new('W')
    cam = bpy.data.cameras.get('DrawCam') or bpy.data.cameras.new('DrawCam')
    co = bpy.data.objects.get('DrawCam') or bpy.data.objects.new('DrawCam', cam)
    if co.name not in sc.collection.objects:
        sc.collection.objects.link(co)
    sc.camera = co
    cam.clip_start = 1; cam.clip_end = 2000
    return co

def render(objs, view, W, path, zlo=None, zhi=None):
    """Render objs alone. Returns the view's extent in mm: [x0, x1, y0, y1]."""
    sc = bpy.context.scene
    co = sc.camera; cam = co.data
    for o in sc.objects:
        if o.type == 'MESH':
            o.hide_render = o not in objs
    cam.type = 'ORTHO'
    rx = RES
    if view == 'top':
        ry = RES; cam.ortho_scale = 2 * W
        co.location = (0, 0, 500); co.rotation_euler = (0, 0, 0)
        ext = [-W, W, -W, W]
    elif view == 'bottom':
        ry = RES; cam.ortho_scale = 2 * W
        co.location = (0, 0, -500); co.rotation_euler = (math.pi, 0, 0)
        ext = [-W, W, -W, W]
    elif view == 'elev':
        h = (zhi - zlo)
        ry = max(64, int(round(RES * h / (2 * W))))
        h = 2 * W * ry / rx
        zc = zlo + h / 2
        cam.ortho_scale = 2 * W
        co.location = (0, -500, zc); co.rotation_euler = (math.pi / 2, 0, 0)
        ext = [-W, W, zlo, zlo + h]
    else:  # iso
        ry = int(RES * 0.78); cam.ortho_scale = 1.95 * W
        d = Vector((0.62, -1.0, 0.78)).normalized() * 500
        zc = (zlo + zhi) / 2 - 0.12 * W
        co.location = (d.x, d.y, zc + d.z)
        co.rotation_euler = (Vector((0, 0, zc)) - co.location).to_track_quat('-Z', 'Y').to_euler()
        ext = None
    sc.render.resolution_x, sc.render.resolution_y = rx, ry
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)
    return ext

# ------------------------------------------------------------------ analysis ------------
def checks_4d(asm, mode, placed):
    core = placed['core']
    res = {}
    movers = [k for k in placed if k != 'core']
    for k in movers:
        res[f'clear core/{k}'] = round(intersect_volume(core, placed[k]), 3)
    if 'pads' in placed:
        res['clear frame/pads'] = round(intersect_volume(placed['frame'], placed['pads']), 3)
    f = placed['frame']
    res['rests (frame 0.05 lower overlaps)'] = round(intersect_volume(core, f, None, Matrix.Translation((0, 0, -0.05))), 3)
    for sgn in (1, -1):
        res[f'locked (frame turned {sgn * 1.5:+.1f} deg overlaps)'] = round(intersect_volume(core, f, None, Matrix.Rotation(math.radians(sgn * 1.5), 4, 'Z')), 3)
    ok = all(v < 0.5 for k, v in res.items() if k.startswith('clear')) and all(v > 0.02 for k, v in res.items() if not k.startswith('clear'))
    return res, ok

def checks_slide(asm, mode, placed):
    core = placed['core']; res = {}
    for k in placed:
        if k == 'core':
            continue
        res[f'clear core/{k}'] = round(intersect_volume(core, placed[k]), 3)
        if mode.id == 'out':
            # half way along the travel too
            c = asm.modes[0].place[k].slide_dir
            mv = Matrix.Translation((-3 * math.cos(math.radians(c)), -3 * math.sin(math.radians(c)), 0))
            res[f'clear core/{k} half way'] = round(intersect_volume(core, placed[k], None, mv), 3)
    ok = all(v < 0.5 for v in res.values())
    return res, ok

def checks_tip(asm, mode, placed):
    res = {}
    ks = list(placed)
    for i in range(len(ks)):
        for j in range(i + 1, len(ks)):
            res[f'clear {ks[i]}/{ks[j]}'] = round(intersect_volume(placed[ks[i]], placed[ks[j]]), 3)
    lows = {k: round(extents([o])[0], 3) for k, o in placed.items()}
    res.update({f'lowest point of {k}': v for k, v in lows.items()})
    ok = all(v < 0.5 for k, v in res.items() if k.startswith('clear'))
    return res, ok

def analyse(asm):
    t0 = time.time()
    build.clear_scene()
    built, modes = build.build_assembly(asm)
    for pid, ob in built.items():
        ob.data.materials[0] = toon_material(asm.parts[pid].mat)
        sm = bpy.data.meshes[ob['sharp_mesh']]
        sm.materials[0] = toon_material(asm.parts[pid].mat)
    for c in bpy.data.collections:
        c.hide_render = False
    cam = setup_render()
    d = os.path.join(OUT, asm.id); os.makedirs(d, exist_ok=True)
    data = {'id': asm.id, 'name': asm.name, 'kind': asm.kind, 'W': asm.sheet_r, 'parts': {}, 'modes': {}, 'views': {}}
    W = asm.sheet_r
    sec_a = getattr(asm, 'section_angle', 0.0)
    data['section_angle'] = sec_a
    # parts on their own
    for pid, ob in built.items():
        part = asm.parts[pid]
        me_s = bpy.data.meshes[ob['sharp_mesh']]
        vol = volume_of(ob.data)
        zl, zh, rmax = extents([ob])
        data['parts'][pid] = {'name': part.name, 'obj': part.obj, 'mat': part.mat, 'volume': round(vol, 1),
                              'mass': round(vol * spec.MATERIALS[part.mat]['density'], 2), 'z': [round(zl, 3), round(zh, 3)], 'rmax': round(rmax, 3)}
    # the views of each part (a blade: blade0 only; pads go with the frame)
    groups = {}
    for pid in built:
        if pid == 'pads':
            continue
        if pid.startswith('blade') and pid != 'blade0':
            continue
        groups[pid] = [built[pid]] + ([built['pads']] if 'pads' in built and pid == spec.pads_owner(asm) else [])
    # render with the sharp meshes for the line views
    def use_sharp(objs, on):
        for o in objs:
            if on:
                o['_bev'] = o.data.name; o.data = sharp_of(o)
            else:
                o.data = bpy.data.meshes[o['_bev']]
    for pid, objs in groups.items():
        zl = min(extents([o])[0] for o in objs); zh = max(extents([o])[1] for o in objs)
        v = {}
        use_sharp(objs, True)
        for view in ('top', 'bottom', 'elev'):
            p = os.path.join(d, f'part_{pid}_{view}.png')
            v[view] = {'png': os.path.basename(p), 'ext': render(objs, view, W, p, zl - 3.2, zh + 1.0)}
        use_sharp(objs, False)
        p = os.path.join(d, f'part_{pid}_iso.png'); render(objs, 'iso', W, p, zl, zh); v['iso'] = {'png': os.path.basename(p)}
        v['plan'] = [plan_polys(o) for o in objs]
        v['section'] = [section_polys(o, sec_a) for o in objs]
        v['z'] = [zl, zh]
        data['views'][pid] = v
    # modes
    for mode in asm.modes:
        placed = modes[mode.id]
        objs = list(placed.values())
        zl, zh, rmax = extents(objs)
        md = {'name': mode.name, 'blurb': mode.blurb, 'height_spec': mode.height, 'height': round(zh - zl, 3), 'zmin': round(zl, 3),
              'diameter': round(2 * rmax, 2), 'place': {k: vars(p) for k, p in mode.place.items()}}
        if asm.kind == '4d':
            md['checks'], md['ok'] = checks_4d(asm, mode, placed)
        elif asm.kind == 'slide':
            md['checks'], md['ok'] = checks_slide(asm, mode, placed)
        elif len(placed) > 1:
            md['checks'], md['ok'] = checks_tip(asm, mode, placed)
        if len(asm.modes) > 1 or asm.kind in ('4d', 'slide') or len(placed) > 1:
            use_sharp(objs, True)
            for view in ('top', 'elev'):
                p = os.path.join(d, f'mode_{mode.id}_{view}.png')
                md[view] = {'png': os.path.basename(p), 'ext': render(objs, view, W, p, zl - 3.2, zh + 1.0)}
            use_sharp(objs, False)
            p = os.path.join(d, f'mode_{mode.id}_iso.png'); render(objs, 'iso', W, p, zl, zh); md['iso'] = {'png': os.path.basename(p)}
            md['plan'] = {k: plan_polys(o) for k, o in placed.items()}
            md['section'] = {k: section_polys(o, sec_a) for k, o in placed.items()}
        data['modes'][mode.id] = md
        print(f'  {asm.id} {mode.id}: height {md["height"]} (spec {mode.height}), dia {md["diameter"]}', md.get('ok', ''), md.get('checks', ''))
    data['mass_total'] = round(sum(p['mass'] for p in data['parts'].values()), 2)
    with open(os.path.join(d, 'data.json'), 'w') as f:
        json.dump(data, f, indent=1)
    print(f'{asm.id}: {data["mass_total"]} g, {time.time() - t0:.0f} s')

if __name__ == '__main__':
    # run directly (python analyse.py ids) or inside Blender (blender -b -P analyse.py -- ids)
    args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
    ids = [a for a in args if not a.startswith('-')]
    for asm in (spec.all_assemblies() if not ids else [spec.get(i) for i in ids]):
        analyse(asm)
