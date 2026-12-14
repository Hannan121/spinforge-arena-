# Exports a blueprint assembly (spec.py) as a model the game loads (content/wheels.js `model`):
# its parts unplaced, each its own object (Core, Bumper0..), in game units, Y up.
#   python art/blueprints/tools/export_game_model.py phalanx4d public/assets/models/phalanx4d.glb
# Scale: the game's wheel radius over the blueprint's largest radius (mm -> world units), and the
# height squeezed to the game's wheel thickness (`--height`, world units) so the model sits with
# the game's energy rings, tracks and bolts. Material names are the ones the game recolours:
# Metal (core), Plastic (a coloured plastic frame), Frame (a metal frame), Dark.
import os, sys, math
import bpy
from mathutils import Matrix

HERE = os.path.dirname(os.path.abspath(__file__))
BP = os.path.dirname(HERE)
sys.path.insert(0, BP)
import spec, build  # noqa: E402

MAT_NAME = {'zamak': 'Metal', 'zamak_frame': 'Frame', 'pc_yellow': 'Plastic', 'pc': 'Plastic', 'rubber': 'Rubber', 'steel': 'Dark'}

def export(aid, out, game_radius, height, bevel=False):
    asm = spec.get(aid)
    build.clear_scene()
    # unbevelled by default: its flat faces are exactly flat, which mirror-like metal shows
    # (the game's own lighting rounds the edges off well enough at this size)
    built, modes = build.build_assembly(asm, bevel=bevel)
    # the parts as built (unplaced); the game places and slides them itself
    rmax = 0.0; zmax = 0.0
    for ob in built.values():
        for v in ob.data.vertices:
            rmax = max(rmax, math.hypot(v.co.x, v.co.y)); zmax = max(zmax, v.co.z)
    s = game_radius / rmax
    kz = height / (zmax * s)
    for o in bpy.data.objects:
        o.select_set(False)
    for pid, ob in built.items():
        ob.name = asm.parts[pid].obj
        me = ob.data
        me.transform(Matrix.Diagonal((s, s, s * kz, 1.0)))
        me.materials.clear()
        m = bpy.data.materials.get(MAT_NAME[asm.parts[pid].mat]) or bpy.data.materials.new(MAT_NAME[asm.parts[pid].mat])
        me.materials.append(m)
        for c in ob.users_collection:
            c.objects.unlink(ob)
        bpy.context.scene.collection.objects.link(ob)
        ob.select_set(True)
    for c in list(bpy.data.collections):
        bpy.data.collections.remove(c)
    bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', use_selection=True, export_apply=True, export_yup=True,
                              export_texcoords=False, export_normals=True, export_materials='EXPORT', export_cameras=False, export_lights=False)
    print(f'{aid}: {len(built)} objects, scale {s:.6f} per mm, height x{kz:.3f}, -> {out}')

if __name__ == '__main__':
    args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
    aid, out = args[0], args[1]
    radius = float(args[2]) if len(args) > 2 else 0.64
    height = float(args[3]) if len(args) > 3 else 0.095
    export(aid, out, radius, height)
