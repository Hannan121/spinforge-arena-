# Phalanx 4D for Spinforge Arena, built from the same outline the game's physics uses
# (src/shapes.js: triHeadCore for the core, popBlade for the blades), in game units.
# Blender Z up; the glTF export turns it Y up. Heads sit at 0, 120 and 240 degrees from +X,
# blades in between (60, 180, 300). Objects: Core (materials Metal, Dark), Blade0..2 (Frame).
import bpy, bmesh
from math import pi, cos, sin

R = 0.64
M = 240  # points round the outline

def ss(a, b, x):
    t = min(1.0, max(0.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)

def core_prof(u):
    d = min(u, 1 - u)
    head = 0.62 + 0.25 * (1 - ss(0.05, 0.085, d))
    wing = 0.62 + 0.12 * ss(0.17, 0.29, d) * (1 - ss(0.3, 0.33, d))
    return max(head, wing)

def blade_prof(u):
    e = abs(u - 0.5)
    v = 1 - 0.08 * (e / 0.32) ** 1.5 if e < 0.32 else 0.92 - 0.3 * ss(0.32, 0.36, e)
    return max(0.62, v)

def core_r(th):
    u = ((th / (2 * pi)) * 3) % 1.0
    return core_prof(u) * R

# a clean scene
for o in list(bpy.data.objects):
    bpy.data.objects.remove(o, do_unlink=True)
for m in list(bpy.data.meshes):
    bpy.data.meshes.remove(m)

def mat(name, color, metal, rough):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes.get('Principled BSDF')
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Metallic'].default_value = metal
    b.inputs['Roughness'].default_value = rough
    return m

M_METAL = mat('Metal', (0.85, 0.87, 0.9), 1.0, 0.22)
M_DARK = mat('Dark', (0.22, 0.24, 0.28), 1.0, 0.38)
M_FRAME = mat('Frame', (0.91, 0.86, 0.77), 1.0, 0.18)

def add_prism(bm, outer, z0, z1, inner=None, mi=0, smooth=True):
    """A prism over a CCW outline, or a ring between outer and inner (same point count)."""
    n = len(outer)
    ob = [bm.verts.new((x, y, z0)) for x, y in outer]
    ot = [bm.verts.new((x, y, z1)) for x, y in outer]
    for i in range(n):
        j = (i + 1) % n
        f = bm.faces.new((ob[i], ob[j], ot[j], ot[i])); f.smooth = smooth; f.material_index = mi
    if inner is None:
        f = bm.faces.new(list(reversed(ob))); f.material_index = mi
        f = bm.faces.new(ot); f.material_index = mi
    else:
        ib = [bm.verts.new((x, y, z0)) for x, y in inner]
        it = [bm.verts.new((x, y, z1)) for x, y in inner]
        for i in range(n):
            j = (i + 1) % n
            f = bm.faces.new((ib[j], ib[i], it[i], it[j])); f.smooth = smooth; f.material_index = mi
            f = bm.faces.new((ot[i], ot[j], it[j], it[i])); f.material_index = mi
            f = bm.faces.new((ob[j], ob[i], ib[i], ib[j])); f.material_index = mi

def outline(rfn, scale=1.0):
    return [(rfn(2 * pi * i / M) * scale * cos(2 * pi * i / M), rfn(2 * pi * i / M) * scale * sin(2 * pi * i / M)) for i in range(M)]

def in_slot(th):
    # the blade slots: 40 degrees either side of 60, 180, 300
    for c in (pi / 3, pi, 5 * pi / 3):
        if abs((th - c + pi) % (2 * pi) - pi) < 40 * pi / 180:
            return True
    return False

def finish(obj, width=0.0035):
    bev = obj.modifiers.new('Bevel', 'BEVEL')
    bev.width = width; bev.segments = 2; bev.limit_method = 'ANGLE'; bev.angle_limit = 40 * pi / 180
    bev.harden_normals = False

# ---- the core: three stacked castings, a raised tier, hexagon bosses on the heads ----
bm = bmesh.new()
add_prism(bm, outline(core_r), 0.0, 0.02)                     # lower plate
mid = lambda th: min(core_r(th), 0.66 * R) if in_slot(th) else core_r(th)
add_prism(bm, outline(mid), 0.02, 0.05)                       # middle, cut back for the slots
add_prism(bm, outline(core_r), 0.05, 0.07)                    # upper plate
add_prism(bm, outline(core_r, 0.84), 0.07, 0.083)             # raised inner tier
for k in range(3):
    a = 2 * pi * k / 3
    cx, cy = cos(a) * 0.79 * R, sin(a) * 0.79 * R
    hexo = [(cx + 0.05 * cos(a + q * pi / 3), cy + 0.05 * sin(a + q * pi / 3)) for q in range(6)]
    hexi = [(cx + 0.03 * cos(a + q * pi / 3), cy + 0.03 * sin(a + q * pi / 3)) for q in range(6)]
    add_prism(bm, hexo, 0.07, 0.094, inner=hexi, smooth=False)               # the boss
    add_prism(bm, [(cx + 0.031 * cos(a + q * pi / 3), cy + 0.031 * sin(a + q * pi / 3)) for q in range(6)],
              0.065, 0.081, mi=1, smooth=False)                               # its dark floor
# six slotted screws on the tier, between the heads and the slots, and an engraved ring
for k in range(6):
    a = pi / 6 + k * pi / 3
    cx, cy = cos(a) * 0.5 * R, sin(a) * 0.5 * R
    add_prism(bm, [(cx + 0.013 * cos(2 * pi * q / 12), cy + 0.013 * sin(2 * pi * q / 12)) for q in range(12)], 0.08, 0.089, mi=1)
    add_prism(bm, [(cx - 0.011, cy - 0.002), (cx + 0.011, cy - 0.002), (cx + 0.011, cy + 0.002), (cx - 0.011, cy + 0.002)], 0.087, 0.0905, smooth=False)
add_prism(bm, [(0.47 * R * cos(2 * pi * i / 96), 0.47 * R * sin(2 * pi * i / 96)) for i in range(96)], 0.08, 0.0838,
          inner=[(0.455 * R * cos(2 * pi * i / 96), 0.455 * R * sin(2 * pi * i / 96)) for i in range(96)], mi=1)
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
me = bpy.data.meshes.new('Core')
bm.to_mesh(me); bm.free()
me.materials.append(M_METAL); me.materials.append(M_DARK)
core = bpy.data.objects.new('Core', me)
bpy.context.scene.collection.objects.link(core)
finish(core)

# ---- three blades, each its own piece so the game can slide it in and out ----
blades = []
for k in range(3):
    pts_o, pts_i = [], []
    S = 48
    for i in range(S + 1):
        u = 0.14 + 0.72 * i / S
        th = (k + u) * 2 * pi / 3
        r = blade_prof(u) * R
        pts_o.append((r * cos(th), r * sin(th)))
    # the blade as one closed outline: out along the outer edge, back along the inner arc
    ring = pts_o + [(0.58 * R * cos((k + 0.14 + 0.72 * i / S) * 2 * pi / 3), 0.58 * R * sin((k + 0.14 + 0.72 * i / S) * 2 * pi / 3)) for i in range(S, -1, -1)]
    bm = bmesh.new()
    add_prism(bm, ring, 0.022, 0.048)
    # a raised lip along the outer edge (set in a hair, so no faces lie on each other)
    sc = lambda x, y, d: (x * (1 - d / ((x * x + y * y) ** 0.5)), y * (1 - d / ((x * x + y * y) ** 0.5)))
    lip = [sc(x, y, 0.0015) for x, y in pts_o] + list(reversed([sc(x, y, 0.03) for x, y in pts_o]))
    add_prism(bm, lip, 0.046, 0.054)
    # a raised rib down its middle
    c = (k + 0.5) * 2 * pi / 3
    px, py, hw, r0, r1 = -sin(c), cos(c), 0.011, 0.6 * R, 0.95 * R
    rib = [(cos(c) * r0 + px * hw, sin(c) * r0 + py * hw), (cos(c) * r0 - px * hw, sin(c) * r0 - py * hw),
           (cos(c) * r1 - px * hw, sin(c) * r1 - py * hw), (cos(c) * r1 + px * hw, sin(c) * r1 + py * hw)]
    add_prism(bm, rib, 0.046, 0.055, smooth=False)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(f'Blade{k}')
    bm.to_mesh(me); bm.free()
    me.materials.append(M_FRAME)
    ob = bpy.data.objects.new(f'Blade{k}', me)
    bpy.context.scene.collection.objects.link(ob)
    finish(ob, 0.003)
    blades.append(ob)

# a look: light and camera
sc = bpy.context.scene
if not sc.world:
    sc.world = bpy.data.worlds.new('World')
sc.world.color = (0.05, 0.06, 0.08)
ld = bpy.data.lights.new('Key', 'SUN'); ld.energy = 4
lo = bpy.data.objects.new('Key', ld); lo.rotation_euler = (0.7, 0.2, 0.6); sc.collection.objects.link(lo)
cd = bpy.data.cameras.new('Cam'); cd.lens = 50
co = bpy.data.objects.new('Cam', cd); sc.collection.objects.link(co)
co.location = (0.0, -1.6, 1.35); co.rotation_euler = (0.86, 0.0, 0.0)
sc.camera = co

dg = bpy.context.evaluated_depsgraph_get()
tris = 0
for o in [core] + blades:
    ev = o.evaluated_get(dg).to_mesh()
    tris += sum(len(p.vertices) - 2 for p in ev.polygons)
    o.evaluated_get(dg).to_mesh_clear()
# export: Y up, modifiers applied; then compress with gltfpack -cc -kn -km for the game
for o in bpy.data.objects:
    o.select_set(o.name in ('Core', 'Blade0', 'Blade1', 'Blade2'))
bpy.ops.export_scene.gltf(filepath='/work/phalanx4d.glb', export_format='GLB', use_selection=True, export_apply=True,
                          export_yup=True, export_texcoords=False, export_normals=True, export_materials='EXPORT',
                          export_cameras=False, export_lights=False)
result = {'objects': [o.name for o in [core] + blades], 'triangles': tris}
