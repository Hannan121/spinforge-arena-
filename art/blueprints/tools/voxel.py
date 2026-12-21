# A quick voxel check of spec.py parts, with numpy only (no Blender): masses, heights,
# diameters and the clearance between placed parts, so a design can be tuned in seconds
# before it is built and drawn in Blender. Booleans are exact on the grid: every `add`
# ORs a primitive's inside, every `cut` clears it, every `keep` ANDs it.
#
#   python tools/voxel.py kraken4d solaris4d     # every part and mode of these assemblies
#   python tools/voxel.py kraken4d --res 0.2     # finer grid (default 0.3 mm)
import os, sys, math
import numpy as np
from matplotlib.path import Path

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
import spec  # noqa: E402

def _fn_a(f, a):
    """Evaluate f(angle) on an array of angles, through a 0.1 deg table."""
    if not callable(f):
        return np.full(a.shape, float(f))
    q = np.round(a * 10).astype(np.int64)
    u, inv = np.unique(q, return_inverse=True)
    vals = np.array([f(x / 10.0) for x in u])
    return vals[inv]

def _fn_ar(f, a, r):
    if not callable(f):
        return np.full(a.shape, float(f))
    if getattr(f, 'args', 'a') != 'ar':
        return _fn_a(f, a)
    qa = np.round(a * 4).astype(np.int64); qr = np.round(r * 20).astype(np.int64)
    key = qa * 100000 + qr
    u, inv = np.unique(key, return_inverse=True)
    vals = np.array([f((k // 100000) / 4.0, (k % 100000) / 20.0) for k in u])
    return vals[inv]

def inside(p, x, y, z):
    if p.rot:
        c, s = math.cos(math.radians(-p.rot)), math.sin(math.radians(-p.rot))
        x, y = x * c - y * s, x * s + y * c
    if p.kind == 'revolve':
        r = np.hypot(x, y)
        return Path(p.profile).contains_points(np.stack([r, z], 1))
    if p.kind == 'prism':
        m = (z >= p.z0) & (z <= p.z1)
        out = np.zeros(x.shape, bool)
        if m.any():
            out[m] = Path(p.pts).contains_points(np.stack([x[m], y[m]], 1))
        return out
    if p.kind == 'silhouette':
        m = (z >= p.z0) & (z <= p.z1)
        out = np.zeros(x.shape, bool)
        if m.any():
            pts = np.stack([x[m], y[m]], 1)
            k = np.zeros(len(pts), int)
            for loop in p.loops:
                k += Path(loop).contains_points(pts)
            out[m] = (k % 2) == 1
        return out
    if p.kind == 'sphere':
        return (x - p.c[0]) ** 2 + (y - p.c[1]) ** 2 + (z - p.c[2]) ** 2 <= p.r ** 2
    # polar
    a = np.degrees(np.arctan2(y, x)) % 360.0
    span = p.a1 - p.a0
    if span >= 360 - 1e-9:
        rel = a
        m = np.ones(a.shape, bool)
    else:
        rel = (a - p.a0) % 360.0
        m = rel <= span
    out = np.zeros(x.shape, bool)
    if not m.any():
        return out
    aa = (p.a0 + rel[m]) if span < 360 - 1e-9 else rel[m]
    # angles as the spec writes them (a0..a1, may run past 360 or below 0)
    r = np.hypot(x[m], y[m])
    ri = _fn_a(p.r_in, aa); ro = _fn_a(p.r_out, aa)
    mm = (r >= ri) & (r <= ro)
    z0 = _fn_ar(p.z0, aa, r); z1 = _fn_ar(p.z1, aa, r)
    mm &= (z[m] >= z0) & (z[m] <= z1)
    out[m] = mm
    return out

def part_mask(part, X, Y, Z):
    occ = np.zeros(X.shape, bool)
    for kind, p in part.ops:
        if kind == 'add':
            occ |= inside(p, X, Y, Z)
        elif kind == 'cut':
            occ &= ~inside(p, X, Y, Z)
        else:
            occ &= inside(p, X, Y, Z)
    if part.mirror:
        pass  # mirrored parts are evaluated mirrored by the caller (y -> -y)
    return occ

class Grid:
    def __init__(self, W=33.0, z0=-3.0, z1=26.0, res=0.3):
        xs = np.arange(-W, W + 1e-9, res); zs = np.arange(z0, z1 + 1e-9, res)
        self.res = res
        X, Y, Z = np.meshgrid(xs, xs, zs, indexing='ij')
        self.X, self.Y, self.Z = X.ravel(), Y.ravel(), Z.ravel()
        self.v = res ** 3

def local_coords(g, pl, zr):
    """World grid points -> the part's own coordinates under placement pl."""
    x, y, z = g.X, g.Y, g.Z - pl.z
    if pl.slide:
        c = math.radians(pl.slide_dir)
        x, y = x - pl.slide * math.cos(c), y - pl.slide * math.sin(c)
    if pl.rot:
        c, s = math.cos(math.radians(-pl.rot)), math.sin(math.radians(-pl.rot))
        x, y = x * c - y * s, x * s + y * c
    if pl.flip:
        y = -y; z = zr[0] + zr[1] - z
    return x, y, z

def run(asm, res=0.3):
    W = asm.sheet_r + 2
    g = Grid(W=W, res=res)
    out = {'parts': {}, 'modes': {}}
    local = {}
    for pid, part in asm.parts.items():
        y = -g.Y if part.mirror else g.Y
        occ = part_mask(part, g.X, y, g.Z)
        zs = g.Z[occ]
        zr = (zs.min(), zs.max()) if occ.any() else (0, 0)
        local[pid] = zr
        mass = occ.sum() * g.v * spec.MATERIALS[part.mat]['density']
        rmax = np.hypot(g.X[occ], g.Y[occ]).max() if occ.any() else 0
        out['parts'][pid] = dict(mass=round(float(mass), 2), z=(round(float(zr[0]), 2), round(float(zr[1] + res), 2)), dia=round(float(2 * rmax), 2))
    for mode in asm.modes:
        masks = {}
        for pid, pl in mode.place.items():
            part = asm.parts[pid]
            x, y, z = local_coords(g, pl, (local[pid][0], local[pid][1] + res))
            masks[pid] = part_mask(part, x, -y if part.mirror else y, z)
        allm = np.zeros(g.X.shape, bool)
        for m in masks.values():
            allm |= m
        zs = g.Z[allm]
        md = dict(height=round(float(zs.max() - zs.min() + res), 2), dia=round(float(2 * np.hypot(g.X[allm], g.Y[allm]).max()), 2), spec=mode.height,
                  mass=round(float(sum(out['parts'][p]['mass'] for p in mode.place)), 2))
        ks = list(masks)
        clash = {}
        for i in range(len(ks)):
            for j in range(i + 1, len(ks)):
                v = (masks[ks[i]] & masks[ks[j]]).sum() * g.v
                if v > 0:
                    clash[f'{ks[i]}/{ks[j]}'] = round(float(v), 2)
        md['clash'] = clash
        out['modes'][mode.id] = md
    return out

if __name__ == '__main__':
    res = 0.3
    args = sys.argv[1:]
    if '--res' in args:
        i = args.index('--res'); res = float(args[i + 1]); del args[i:i + 2]
    for aid in args:
        asm = spec.get(aid)
        r = run(asm, res)
        print(f'== {asm.name} ({aid})')
        for pid, p in r['parts'].items():
            print(f'   part {pid:8s} {p["mass"]:7.2f} g  z {p["z"]}  dia {p["dia"]}')
        for mid, m in r['modes'].items():
            print(f'   mode {mid:10s} H {m["height"]} (spec {m["spec"]})  dia {m["dia"]}  {m["mass"]} g  clash {m["clash"] or "none"}')
