# Spinforge Arena part blueprints: the single source of truth.
#
# Every part is written here once, as numbers and a short list of solid operations that map
# one-to-one onto Blender (revolve, polar sweep, prism extrude, boolean add / cut). The Blender
# builder (build.py), the drawing sheets (sheets.py) and the written build guide (guide.py) all
# read this file, so a drawing can never disagree with the model or with the instructions.
#
# A 4D wheel is TWO rigid parts, a core and a frame. Its modes never redraw either part: a mode
# is only a placement of the same frame on the same core (a turn about the axis, an optional
# turn-over, and the height it seats at). build.py checks every mode: no clipping, the frame
# rests on the core, and the frame is locked against turning.
#
# Pure Python (math only): it is imported both inside Blender and by plain Python.
#
# CONVENTIONS (all parts)
#   units      millimetres; Blender scene unit scale 0.001 (1 BU = 1 mm while building)
#   axes       Z up along the spin axis; X to the right on the top view; origin on the axis
#   Z = 0      the lowest face of the part (of the core, for a wheel assembly)
#   angles     degrees, measured counter-clockwise from +X, seen from above (+Z looking down)
#   spin       right spin turns clockwise seen from above, so the LEADING face of a protrusion
#              is its low-angle side. Left-spin wheels are built right-spin and then mirrored
#              (y -> -y) as the last step.
#   flip       turning a frame over = rotating it 180 deg about its own X axis inside its own
#              height range: (x, y, z) -> (x, -y, zmin + zmax - z). Its plan view is mirrored.
#   placement  world = translate(z) . rotateZ(rot) . flip? (part). `z` is where the part's
#              local Z = 0 ends up.

from math import pi, sin, cos, sqrt, atan2, radians, degrees, asin

# ---------------------------------------------------------------------------------------
# Materials (density in g/mm^3; colours are for the reference renders and drawings only)
# ---------------------------------------------------------------------------------------
MATERIALS = {
    'zamak':  dict(name='Zamak-3 die-cast zinc (core / single wheel)', density=6.6e-3, color=(0.80, 0.81, 0.83), metallic=1.0, rough=0.28),
    'zamak_frame': dict(name='Zamak-3 die-cast zinc (4D frame)', density=6.6e-3, color=(0.62, 0.78, 0.95), metallic=1.0, rough=0.24),
    'rubber': dict(name='NBR rubber, Shore 70A', density=1.2e-3, color=(0.10, 0.10, 0.11), metallic=0.0, rough=0.85),
    'pc_yellow': dict(name='Polycarbonate, yellow (PC frame)', density=1.2e-3, color=(0.96, 0.74, 0.20), metallic=0.0, rough=0.4),
    'pc':     dict(name='Polycarbonate, smoky translucent', density=1.2e-3, color=(0.66, 0.74, 0.82), metallic=0.0, rough=0.35),
    'pom':    dict(name='POM (acetal), moulded', density=1.41e-3, color=(0.92, 0.90, 0.84), metallic=0.0, rough=0.5),
    'pa_gf':  dict(name='Nylon PA66, 30% glass fibre, black (armour)', density=1.36e-3, color=(0.16, 0.17, 0.19), metallic=0.0, rough=0.55),
    'steel':  dict(name='Hardened steel', density=7.85e-3, color=(0.55, 0.57, 0.60), metallic=1.0, rough=0.2),
}
# Series 3 energy rings: polycarbonate, one tint each (same density as 'pc')
for _k, _n, _c in [('cyan', 'cyan', (0.30, 0.85, 0.85)), ('sapphire', 'sapphire blue', (0.25, 0.42, 0.85)), ('emerald', 'emerald green', (0.25, 0.70, 0.40)),
                   ('violet', 'amethyst violet', (0.58, 0.40, 0.85)), ('crimson', 'crimson red', (0.85, 0.22, 0.22)), ('amber', 'amber gold', (0.92, 0.72, 0.25)),
                   ('orange', 'molten orange', (0.95, 0.52, 0.18)), ('aqua', 'aquamarine', (0.35, 0.80, 0.80)), ('ice', 'ice white', (0.85, 0.92, 0.96)),
                   ('smoke', 'smoked charcoal', (0.32, 0.33, 0.36))]:
    MATERIALS['pc_' + _k] = dict(name=f'Polycarbonate, translucent {_n}', density=1.2e-3, color=_c, metallic=0.0, rough=0.3)

# ---------------------------------------------------------------------------------------
# Small helpers
# ---------------------------------------------------------------------------------------
def ss(a, b, x):
    t = min(1.0, max(0.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)

def lin(a, b, x):
    return min(1.0, max(0.0, (x - a) / (b - a)))

def frac(x):
    return x - int(x // 1)

class Fn:
    """A function with the formula written out, so the guide can print it (and sample it)."""
    def __init__(self, text, f, args='a'):
        self.text, self.f, self.args = text, f, args
    def __call__(self, *a):
        return self.f(*a)

def val(v, *args):
    return v(*args) if callable(v) else v

# ---------------------------------------------------------------------------------------
# Solid primitives. Each maps to one Blender build step (see build.py and guide.py).
# ---------------------------------------------------------------------------------------
class Prim:
    rot = 0.0
    def rotated(self, deg):
        import copy
        p = copy.copy(self); p.rot = self.rot + deg; return p

class Revolve(Prim):
    """A closed (r, z) profile turned a full 360 deg about Z."""
    def __init__(self, label, profile, seg=144):
        self.kind, self.label, self.profile, self.seg = 'revolve', label, profile, seg

class Polar(Prim):
    """A solid swept round the axis from angle a0 to a1 (deg, CCW). At each angle a it spans
    radius r_in(a)..r_out(a) and height z0(a, r)..z1(a, r). Built as a closed grid mesh:
    one column every `step` degrees, `rows` columns across the radius."""
    def __init__(self, label, a0, a1, r_in, r_out, z0, z1, step=1.0, rows=None):
        self.kind, self.label = 'polar', label
        self.a0, self.a1, self.r_in, self.r_out, self.z0, self.z1 = a0, a1, r_in, r_out, z0, z1
        self.step = step
        radial = getattr(z0, 'args', '') == 'ar' or getattr(z1, 'args', '') == 'ar'
        self.rows = rows or ([i / 14 for i in range(15)] if radial else [0.0, 1.0])

class Prism(Prim):
    """A flat polygon (x, y points, CCW) extruded from z0 to z1."""
    def __init__(self, label, pts, z0, z1):
        self.kind, self.label, self.pts, self.z0, self.z1 = 'prism', label, pts, z0, z1

class Silhouette(Prim):
    """A flat outline with holes (lists of (x, y) loops: the first is the outside), extruded z0..z1."""
    def __init__(self, label, loops, z0, z1):
        self.kind, self.label, self.loops, self.z0, self.z1 = 'silhouette', label, loops, z0, z1

class Sphere(Prim):
    """A ball of radius r centred at c = (x, y, z)."""
    def __init__(self, label, c, r, seg=24):
        self.kind, self.label, self.c, self.r, self.seg = 'sphere', label, c, r, seg

def ring(label, r0, r1, z0, z1, seg=144):
    return Revolve(label, [(r0, z0), (r1, z0), (r1, z1), (r0, z1)], seg)

def circle_pts(cx, cy, r, n=32, a0=0.0):
    return [(cx + r * cos(a0 + 2 * pi * i / n), cy + r * sin(a0 + 2 * pi * i / n)) for i in range(n)]

def cyl(label, r_at, a_deg, rad, z0, z1, n=32):
    a = radians(a_deg)
    return Prism(label, circle_pts(r_at * cos(a), r_at * sin(a), rad, n), z0, z1)

def hexagon(label, r_at, a_deg, circ_r, z0, z1):
    a = radians(a_deg)
    return Prism(label, circle_pts(r_at * cos(a), r_at * sin(a), circ_r, 6, a), z0, z1)

def rbox(label, a_deg, r0, r1, width, z0, z1):
    """A box lying along the ray at angle a_deg: from radius r0 to r1, `width` wide."""
    a = radians(a_deg); c, s = cos(a), sin(a); px, py = -s * width / 2, c * width / 2
    return Prism(label, [(c * r0 - px, s * r0 - py), (c * r1 - px, s * r1 - py), (c * r1 + px, s * r1 + py), (c * r0 + px, s * r0 + py)], z0, z1)

def local_poly(label, a_deg, pts, z0, z1):
    """A polygon given in a frame whose +X axis points along angle a_deg."""
    a = radians(a_deg); c, s = cos(a), sin(a)
    return Prism(label, [(x * c - y * s, x * s + y * c) for x, y in pts], z0, z1)

def stadium(label, r_at, a_deg, length, width, tilt_deg, z0, z1, n=12):
    """A round-ended slot centred at (r_at, a_deg), its long axis tilted tilt_deg off the radius."""
    h = width / 2; L = length / 2 - h
    pts = [(L + h * cos(-pi / 2 + pi * i / n), h * sin(-pi / 2 + pi * i / n)) for i in range(n + 1)]
    pts += [(-L + h * cos(pi / 2 + pi * i / n), h * sin(pi / 2 + pi * i / n)) for i in range(n + 1)]
    t = radians(a_deg + tilt_deg); c, s = cos(t), sin(t)
    a = radians(a_deg); cx, cy = r_at * cos(a), r_at * sin(a)
    return Prism(label, [(cx + x * c - y * s, cy + x * s + y * c) for x, y in pts], z0, z1)

def tri_mark(label, a_deg, r0, r1, half_w, z0, z1):
    """An engraved index arrow: a triangle pointing outward along angle a_deg."""
    return local_poly(label, a_deg, [(r0, -half_w), (r1, 0.0), (r0, half_w)], z0, z1)

def polar_array(n, start, make):
    """n copies of make(angle) spaced 360/n apart, the first at `start` degrees."""
    return [make(start + k * 360.0 / n) for k in range(n)]

# ---------------------------------------------------------------------------------------
# Parts and assemblies
# ---------------------------------------------------------------------------------------
class Part:
    def __init__(self, id, name, mat, ops, bevel=0.25, mirror=False, notes=(), obj=None):
        self.id, self.name, self.mat, self.ops, self.bevel, self.mirror = id, name, mat, ops, bevel, mirror
        self.notes = list(notes)
        self.obj = obj or id  # the Blender object name

def add(p): return ('add', p)
def cut(p): return ('cut', p)
def keep(p): return ('and', p)   # keep only what lies inside p (boolean intersect)

class Place:
    def __init__(self, rot=0.0, flip=False, z=0.0, slide=0.0, slide_dir=0.0, hide=False):
        self.rot, self.flip, self.z, self.slide, self.slide_dir, self.hide = rot, flip, z, slide, slide_dir, hide

class Mode:
    def __init__(self, id, name, place, height, blurb, diameter=None, checks=True):
        self.id, self.name, self.place, self.height, self.blurb, self.diameter, self.checks = id, name, place, height, blurb, diameter, checks

class Assembly:
    def __init__(self, id, name, kind, parts, modes, spin=1, doc=None, summary='', notes=(), game=None, index=None, sheet_r=29.5, section_angle=0.0):
        self.id, self.name, self.kind, self.parts, self.modes, self.spin = id, name, kind, parts, modes, spin
        self.doc, self.summary, self.notes, self.game, self.index = doc or {}, summary, list(notes), game, index
        self.sheet_r = sheet_r  # half-width of the drawing views, mm
        self.section_angle = section_angle  # Section A-A runs along this angle through the axis

# ---------------------------------------------------------------------------------------
# The game's own outlines (src/shapes.js PROFILES): radius as a share of R at u in 0..1.
# For a right-spin wheel the radius at CCW angle a (deg) is PROFILE(frac(a * n / 360)) * R,
# so these can be used directly; build.py mirrors left-spin wheels at the end.
# ---------------------------------------------------------------------------------------
def P_fin(t):
    if t < 0 or t > 1: return 0.72
    return 0.88 + 0.12 * sin(min(1.0, t / 0.8) * pi / 2) ** 1.3 * (1 - ss(0.8, 1, t))

def P_hookCore(u):
    if u < 0.3: return 0.72
    if u < 0.8: return 0.72 + 0.28 * sin(((u - 0.3) / 0.5) * pi / 2)
    return 1 - 0.28 * ss(0.8, 0.86, u)

def P_padFrame(u):
    return 0.74 + 0.22 * ((0.5 - 0.5 * cos(((u - 0.29) / 0.42) * pi * 2)) if 0.29 < u < 0.71 else 0.0)

def P_triHead(u, bridged=True):
    d = min(u, 1 - u)
    head = 0.62 + 0.25 * (1 - ss(0.05, 0.085, d))
    wing = 0.62 + 0.12 * ss(0.17, 0.29, d) * (1.0 if bridged else (1 - ss(0.3, 0.33, d)))
    return max(head, wing)

def P_subWings(u):
    d = u * 120
    if d >= 102: return 0.72
    if d > 99: return 0.72 + 0.28 * (1 - ss(99, 102, d))
    if d < 28: return 0.72 + 0.18 * sin((d / 28) * pi / 2) ** 1.4
    k = min(3, int((d - 28) // 18)); t = (d - 28 - 18 * k) / 18
    peak = [0.93, 0.96, 0.985, 1][k]
    return 0.88 + (peak - 0.88) * sin(min(1, t / 0.85) * pi / 2) * (1 - ss(0.88, 1, t) * (1 if k < 3 else 0))

def P_dragonHead(u):
    d = u * 120
    if d > 104: return 0.7
    ramp = 0.7 + 0.24 * ss(0, 70, d)
    jaw = 0.06 * 2.718281828 ** (-(((d - 58) / 6) ** 2))
    head = 0.94 + 0.06 * sin(min(1, (d - 74) / 18) * pi / 2) if d > 74 else 0
    return max(ramp + jaw, head) * (1 - 0.3 * ss(98, 104, d) if d > 98 else 1)

def P_spikes(u):
    return 0.9 + 0.1 * (1 - abs(u * 2 - 1)) ** 1.5

def P_strixPoints(u):
    d = u * 120
    if d > 106: return 0.68
    if d > 99: return 0.68 + 0.32 * (1 - ss(99, 106, d))
    back = 0.68 + 0.27 * sin(min(1, d / 78) * pi / 2) ** 1.25
    head = 0.95 + 0.05 * sin(min(1, max(0, (d - 74) / 22)) * pi / 2)
    return back if d < 74 else head

def P_crossBalance(u):
    if u < 0.5:
        t = u / 0.5
        return 0.76 + 0.24 * (t / 0.8) ** 1.4 if t < 0.8 else 0.76 + 0.24 * (1 - ss(0.86, 0.93, t))
    t = (u - 0.5) / 0.5
    return 0.76 + 0.22 * sin(pi * min(1, max(0, (t - 0.08) / 0.84))) ** 0.5

def P_crestLobes(u):
    d = u * 120
    if d > 100: return 0.86
    return 0.86 + 0.13 * sin(min(1, d / 70) * pi / 2) ** 0.8 * (1 - ss(95, 100, d))

def P_triWingCore(u):
    d = min(u, 1 - u) * 120
    if d > 43: return 0.7
    flank = 1 - 0.12 * (d / 40) ** 0.65
    notch = sum(k * max(0.0, 1 - abs(d - c) / w) for c, w, k in ((11, 1.8, 0.016), (20, 2.6, 0.026), (29, 3.4, 0.038)))
    return 0.7 + (flank - 0.7) * (1 - ss(40, 43, d)) if d > 40 else flank - notch

def P_triPlastic(u):
    d = abs(u - 0.5) * 120
    return 0.7 + 0.27 * sqrt(max(0.0, 1 - (d / 21) ** 4)) if d < 21 else 0.7

def P_popBlade(u):
    e = abs(u - 0.5)
    v = 1 - 0.08 * (e / 0.32) ** 1.5 if e < 0.32 else 0.92 - 0.3 * ss(0.32, 0.36, e)
    return max(0.62, v)

def P_blade(u):
    return 0.68 + 0.32 * (u / 0.78) ** 1.7 if u < 0.78 else 0.68 + 0.32 * ((1 - u) / 0.22) ** 0.6

# ---------------------------------------------------------------------------------------
# Shared 4D interface
# ---------------------------------------------------------------------------------------
BORE_R = 11.0     # central bore of every wheel: diameter 22.0
COLLAR_R = 13.5   # the core's hub collar, outside radius
FRAME_IN = 13.7   # every frame's centre opening: 0.2 mm radial clearance on the collar

def underside(label, r0, r1, depth):
    return cut(ring(f'Underside recess: {label}', r0, r1, -0.1, depth))

def scoop(label, a0, a1, r0, r_out, rise, z0=0.0, lead=None, power=1.3):
    """Upper attack: the underside cut away so it rises toward the rim, reaching `rise` mm above
    z0 at the outline; with `lead` (the leading face's angle) it also rises toward that face, from
    nothing at the far end of a0..a1. A lower top's rim meets a ramp, not a floor, and is lifted."""
    ro = r_out if callable(r_out) else (lambda a, v=r_out: v)
    far = None if lead is None else (a0 if abs(lead - a1) < abs(lead - a0) else a1)
    def z1(a, r):
        q = max(0.0, min(1.0, (r - r0) / max(0.5, ro(a) - r0))) ** power
        g = 1.0 if lead is None else ss(far, lead, a)   # 0 at the far end, 1 at the face (either side)
        return z0 + 0.02 + rise * q * g
    desc = f'{rise:g} at rim' + (f', to face {lead:g} deg' if lead is not None else '')
    return cut(Polar(f'Scoop: {label} ({desc})', a0, a1, r0, Fn('outline + 0.6', lambda a: ro(a) + 0.6), z0 - 0.1, Fn(f'{z0:g} + {rise:g}*((r - {r0:g})/(outline - {r0:g}))^{power:g}' + (' x the rise toward the face' if lead is not None else ''), z1, 'ar'), step=0.5))

def hub_collar(top, chamfer=0.5):
    return Revolve('Hub collar (bore 22.0)', [(BORE_R, 0), (COLLAR_R, 0), (COLLAR_R, top - chamfer), (COLLAR_R - chamfer, top), (BORE_R, top)])

# The stepped seat used by Quetzal and Vortex: the core's deck carries shallow "upper" seat
# pockets (0.4 deep) at the mode-A angles and deep "lower" pockets (1.2 deep) at the mode-B
# angles; the frame has four tabs 1.2 tall. Mode A: tabs bottom out in the shallow pockets,
# the frame stands 0.8 higher. Mode B: tabs drop into the deep pockets, the frame body lands
# flat on the deck. Both ways the tabs sit in pockets, so the frame cannot turn.
SEAT_R0, SEAT_R1, SEAT_HALF = 14.4, 17.0, 4.0   # pockets: radius 14.4..17.0, +-4.0 deg
TAB_R0, TAB_R1, TAB_HALF = 14.6, 16.8, 3.6      # tabs:    radius 14.6..16.8, +-3.6 deg
TAB_H, DROP = 1.2, 0.8

def seat_pockets(deck, a_list, depth, label):
    return [cut(Polar(f'{label} seat pocket at {a:g} deg, {depth} deep', a - SEAT_HALF, a + SEAT_HALF, SEAT_R0, SEAT_R1, deck - depth, deck + 0.1)) for a in a_list]

def frame_tabs(a_list):
    return [add(Polar(f'Locating tab at {a:g} deg (1.2 tall)', a - TAB_HALF, a + TAB_HALF, TAB_R0, TAB_R1, 0.0, TAB_H + 0.1)) for a in a_list]

# Hub keys used by Tempest and Eclipse: lugs on the frame's inner edge drop into notches in the
# core; the core carries one notch per mode for every lug.
def pads_owner(asm):
    """Which part a 4D wheel's rubber is bonded to: the frame (it turns with it), unless its
    object is named CorePads (Eclipse: a rubber wheel on the base, under a metal upper)."""
    p = asm.parts.get('pads')
    return 'core' if p is not None and p.obj == 'CorePads' else 'frame'

def key_notches(r0, r1, width, z0, z1, angles, label='Key notch'):
    return [cut(rbox(f'{label} at {a:.1f} deg', a, r0, r1, width, z0, z1)) for a in angles]

# =======================================================================================
# 4D WHEELS
# =======================================================================================

# ---------------------------------------------------------------- QUETZAL 4D ----------
def quetzal():
    R, D = 25.0, 8.0
    blocks = [0, 90, 180, 270]
    def block_out(c):
        # flat-faced block, its outer corners chamfered 1.2 mm in plan
        return Fn(f'min(25.0, 23.8 + arc distance from the nearer end), block {c-20:g}..{c+20:g} deg',
                  lambda a, c=c: min(R, 23.8 + min(a - (c - 20), (c + 20) - a) * pi / 180 * R))
    core_ops = [
        add(hub_collar(11.8)),
        add(Revolve('Base plate (valley floor Z 3.6)', [(11.2, 0), (20.7, 0), (21.5, 0.8), (21.5, 3.6), (11.2, 3.6)])),
        add(ring('Seat deck (Z 8.0)', 11.2, 18.0, 0.0, D)),
    ]
    core_ops += [add(Polar(f'Smash block at {c} deg', c - 20, c + 20, 17.0, block_out(c), 0.0, D, step=0.5)) for c in blocks]
    core_ops += [cut(Polar(f'Weight pocket in block {c}', c - 12, c + 12, 19.0, 23.5, 3.6, D + 0.1)) for c in blocks]
    core_ops += [underside('under the deck', 14.2, 20.6, 2.4), underside('deep, under the seat pockets', 14.2, 17.6, 5.6)]
    core_ops += [scoop(f'block {c}', c, c + 20, 19.0, block_out(c), 2.8, lead=c + 20) for c in blocks]
    core_ops += [cut(Polar(f'Valley window at {a}', a - 16, a + 16, 18.6, 21.0, -0.1, 3.7)) for a in (45, 135, 225, 315)]
    core_ops += seat_pockets(D, blocks, 0.4, 'Mode A (upper)')
    core_ops += seat_pockets(D, [45, 135, 225, 315], 1.2, 'Mode B (lower)')
    core = Part('core', 'Quetzal 4D core: 4-block structural core', 'zamak', core_ops, obj='Core')

    def wing_top(c):
        return Fn(f'5.4 at the leading end ({c-19:g} deg) rising linearly to 7.8 at the trailing end ({c+19:g} deg)',
                  lambda a, c=c: 5.4 + 2.4 * lin(c - 19, c + 19, a))
    def wing_out(c):
        return Fn(f'min(25.0, 23.6 + arc distance from the leading end)', lambda a, c=c: min(R, 23.6 + (a - (c - 19)) * pi / 180 * R))
    frame_ops = [add(ring('Frame ring (open centre)', FRAME_IN, 21.0, TAB_H, TAB_H + 2.6))]
    for c in blocks:
        frame_ops.append(add(Polar(f'Sloped wing at {c}', c - 19, c + 19, 18.0, wing_out(c), TAB_H, wing_top(c), step=0.5)))
        frame_ops.append(add(Polar(f'Wing skirt at {c} (hangs 0.8 below the ring)', c - 19, c + 19, 18.6, wing_out(c), TAB_H - DROP, TAB_H + 0.1, step=0.5)))
    frame_ops += frame_tabs(blocks)
    frame_ops += [cut(Polar(f'Ring window at {a}', a - 18, a + 18, 14.8, 19.8, TAB_H - 0.1, TAB_H + 2.7)) for a in (45, 135, 225, 315)]
    frame_ops += [cut(Polar(f'Wing underside hollow at {c} (inside the skirt)', c - 14, c + 15, 19.4, 24.0, 0.3, 3.8)) for c in blocks]
    frame_ops.append(cut(tri_mark('Index arrow (frame 0 deg)', 0, 14.6, 16.6, 0.8, TAB_H + 2.2, TAB_H + 2.7)))
    frame = Part('frame', 'Quetzal 4D frame: 4-wing sloped frame', 'zamak_frame', frame_ops, obj='Frame')

    modes = [
        Mode('attack', 'Mode A: Attack (0 deg, stacked)', {'core': Place(), 'frame': Place(rot=0, z=D - 0.4)}, 15.4,
             'Wings stand on the four blocks: four solid 15.4 mm smash walls with open valleys between them.'),
        Mode('defense', 'Mode B: Defense (45 deg, dropped seat)', {'core': Place(), 'frame': Place(rot=45, z=D - 1.2)}, 14.6,
             'Frame turned 45 deg: its wings drop 0.8 mm into the valleys between the blocks, giving an unbroken 8-segment rim.'),
    ]
    return Assembly('quetzal4d', 'Quetzal 4D', '4d', {'core': core, 'frame': frame}, modes, spin=1,
        summary='Over-under stacked 4D wheel: a 4-block core and an open-centre frame with 4 sloped wings, re-seated by a stepped seat.',
        doc={'diameter': 50.0, 'heights': {'attack': 15.4, 'defense': 14.6}, 'mass': 43.8},
        index=[('Frame tabs (4)', [0, 90, 180, 270]), ('Core upper seat pockets, 0.4 deep', [0, 90, 180, 270]),
               ('Core lower seat pockets, 1.2 deep', [45, 135, 225, 315]), ('Core blocks', [0, 90, 180, 270]), ('Frame wings', [0, 90, 180, 270])],
        notes=['The mode change is a pure 45 deg turn of the frame. The 0.8 mm height change comes from which pockets the four tabs drop into, not from a different frame.'])

# ---------------------------------------------------------------- VORTEX 4D -----------
def vortex():
    R, D = 25.0, 7.6
    def blade_out(c, rmin):
        a0 = c - 20
        def f(a):
            t = (a - a0) / 40.0
            v = 18.0 + 7.0 * (t / 0.82) ** 1.5 if t < 0.82 else 25.0 - 7.0 * ss(0.82, 0.9, t)
            return max(rmin, v)
        return Fn(f'swept blade {a0:g}..{c+20:g} deg: t=(a-{a0:g})/40; r = 18.0 + 7.0*(t/0.82)^1.5 for t<0.82, then 25.0 - 7.0*smoothstep(0.82, 0.90, t) (sheer hooked trailing face); never below {rmin}', f)
    blades = [0, 90, 180, 270]
    core_ops = [
        add(hub_collar(11.4)),
        add(Revolve('Base plate', [(11.2, 0), (18.8, 0), (19.5, 0.7), (19.5, 3.4), (11.2, 3.4)])),
        add(ring('Seat deck (Z 7.6)', 11.2, 18.0, 0.0, D)),
    ]
    core_ops += [add(Polar(f'Swept blade at {c}', c - 20, c + 20, 16.5, blade_out(c, 16.6), 0.0, D, step=0.5)) for c in blades]
    core_ops += [scoop(f'blade {c}', c - 6, c + 15, 18.0, blade_out(c, 16.6), 2.8, lead=c + 15) for c in blades]
    core_ops += [underside('under the deck', 14.2, 17.6, 1.6)]
    core_ops += seat_pockets(D, blades, 0.4, 'Mode A (upper)')
    core_ops += seat_pockets(D, [45, 135, 225, 315], 1.2, 'Mode B (lower)')
    core = Part('core', 'Vortex 4D core: 4-blade stepped-shelf core', 'zamak', core_ops, obj='Core')

    frame_ops = [add(ring('Frame ring (open centre)', FRAME_IN, 20.0, TAB_H, TAB_H + 3.2))]
    for c in blades:
        frame_ops.append(add(Polar(f'Swept blade at {c}', c - 20, c + 20, 18.0, blade_out(c, 18.1), TAB_H, 8.0, step=0.5)))
        frame_ops.append(add(Polar(f'Blade skirt at {c} (hangs 0.8 below)', c - 13, c + 16.5, 18.6, blade_out(c, 18.7), TAB_H - DROP, TAB_H + 0.1, step=0.5)))
    frame_ops += frame_tabs(blades)
    frame_ops += [cut(Polar(f'Ring window at {a}', a - 12, a + 12, 14.6, 17.6, TAB_H - 0.1, TAB_H + 3.3)) for a in (45, 135, 225, 315)]
    frame_ops.append(cut(tri_mark('Index arrow (frame 0 deg)', 0, 15.0, 16.6, 0.8, TAB_H + 2.8, TAB_H + 3.3)))
    frame = Part('frame', 'Vortex 4D frame: 4-blade swept open-centre frame', 'zamak_frame', frame_ops, obj='Frame')
    modes = [
        Mode('smash', 'Mode A: Smash (0 deg, stacked)', {'core': Place(), 'frame': Place(rot=0, z=D - 0.4)}, 15.2,
             'Frame blades stand exactly on the core blades: four double-thick (15.2 mm) swept smash wings.'),
        Mode('barrage', 'Mode B: Barrage (45 deg, dropped seat)', {'core': Place(), 'frame': Place(rot=45, z=D - 1.2)}, 14.4,
             'Frame turned 45 deg: its four blades drop 0.8 mm between the core blades, 8 blades in all, alternating high and low.'),
    ]
    return Assembly('vortex4d', 'Vortex 4D', '4d', {'core': core, 'frame': frame}, modes, spin=1,
        summary='Over-under 4D wheel: a 4-blade stepped-shelf core and a matching 4-blade open-centre frame.',
        doc={'diameter': 50.0, 'heights': {'smash': 15.2, 'barrage': 14.4}},
        index=[('Frame tabs (4)', [0, 90, 180, 270]), ('Core upper seat pockets, 0.4 deep', [0, 90, 180, 270]),
               ('Core lower seat pockets, 1.2 deep', [45, 135, 225, 315]), ('Core blades', [0, 90, 180, 270]), ('Frame blades', [0, 90, 180, 270])],
        notes=['Core and frame blades share one outline, so in Smash mode they stack into one double-height blade.',
               'Barrage is the same frame turned 45 deg: 4 + 4 = 8 blades. The source sheet showed 8 new thin blades, which no turn of these parts can make.'])

# ---------------------------------------------------------------- AEGIS 4D ------------
def aegis():
    R, DECK, T = 25.6, 6.0, 8.5
    PEG_R, PEG_H = 17.5, 2.5
    def block_out(c):
        a0 = c - 26
        def f(a):
            t = (a - a0) / 52.0
            if t < 0.8:
                return 21.5 + 4.1 * ss(0.0, 0.55, t)
            k = (t - 0.8) / 0.1  # two serration teeth, each rising slowly and dropping sheer toward the trailing end
            return R - 1.2 + 1.2 * frac(min(k, 1.999))
        return Fn(f'block {a0:g}..{c+26:g} deg, t=(a-{a0:g})/52: ramp 21.5 + 4.1*smoothstep(0, 0.55, t) for t<0.8; then two sawtooth fangs 24.4 + 1.2*frac((t-0.8)/0.1), sheer faces trailing', f)
    def block_top(c):
        return Fn('8.5 - 2.6*((r - 21.5)/4.1)^1.6 for r > 21.5 (rounded armour edge on side A: turned over in Counter, the fangs\' upper-attack scoop), else 8.5',
                  lambda a, r: T - 2.6 * max(0.0, (r - 21.5) / 4.1) ** 1.6, args='ar')
    core_ops = [
        add(hub_collar(11.0)),
        add(Revolve('Base plate (deck Z 6.0)', [(11.2, 0), (21.0, 0), (22.0, 1.0), (22.0, DECK), (11.2, DECK)])),
    ]
    core_ops += [cut(Polar(f'Weight pocket at {a}', a - 12, a + 12, 14.6, 20.4, 2.0, DECK + 0.1)) for a in (30, 90, 150, 210, 270, 330)]
    core_ops += [underside('under the deck', 14.2, 20.8, 3.0)]
    core_ops += [add(cyl(f'Peg at {a} deg (dia 3.0, 2.5 tall)', PEG_R, a, 1.5, DECK - 0.1, DECK + PEG_H)) for a in (0, 60, 120, 180, 240, 300)]
    core = Part('core', 'Aegis 4D core: 6-peg structural core', 'zamak', core_ops, obj='Core')

    frame_ops = [add(ring('Frame ring (side B face at Z 0)', FRAME_IN, 19.5, 0.0, 3.0))]
    frame_ops += [add(Polar(f'Armour block at {c} (ramp leads, fangs trail)', c - 26, c + 26, 19.0, block_out(c), 0.0, block_top(c), step=0.25)) for c in (30, 90, 150, 210, 270, 330)]
    frame_ops += [add(cyl(f'Socket boss at {a}', PEG_R, a, 2.6, 0.0, T)) for a in (0, 60, 120, 180, 240, 300)]
    frame_ops += [cut(cyl(f'Peg socket at {a} (side B, 2.6 deep)', PEG_R, a, 1.6, -0.1, 2.6)) for a in (0, 60, 120, 180, 240, 300)]
    frame_ops += [cut(cyl(f'Index dimple at {a} (side A, 1.4 deep)', PEG_R, a, 1.6, T - 1.4, T + 0.1)) for a in (0, 60, 120, 180, 240, 300)]
    frame_ops += [cut(Polar(f'Lightening window at {a}', a - 17, a + 17, 14.6, 18.6, -0.1, 3.1)) for a in (30, 90, 150, 210, 270, 330)]
    frame_ops += [cut(Polar(f'Block hollow at {c} (open on side B)', c - 23, c + 22, 19.9, 24.4, -0.1, 6.0)) for c in (30, 90, 150, 210, 270, 330)]
    frame_ops.append(cut(tri_mark('Index arrow, side A', 30, 22.0, 24.0, 1.0, T - 0.6, T + 0.1)))
    frame_ops.append(cut(tri_mark('Index arrow, side B', 30, 22.0, 24.0, 1.0, -0.1, 0.4)))
    frame = Part('frame', 'Aegis 4D frame: reversible armour / fang frame', 'zamak_frame', frame_ops, obj='Frame')
    modes = [
        Mode('defense', 'Mode A: Defense (side A up)', {'core': Place(), 'frame': Place(z=DECK)}, 14.5,
             'Pegs sit fully in the side-B sockets, the frame lies flat on the deck. Each block meets the opponent with its long ramp: a near-closed deflection wall.'),
        Mode('counter', 'Mode B: Counter (frame turned over)', {'core': Place(), 'frame': Place(flip=True, z=DECK + PEG_H - 1.4)}, 15.6,
             'Frame turned over: the side-A dimples ride on the peg tops, 1.1 mm higher. Turning it over mirrors it, so the serrated fangs now lead.'),
    ]
    return Assembly('aegis4d', 'Aegis 4D', '4d', {'core': core, 'frame': frame}, modes, spin=1,
        summary='Over-under reversible 4D wheel: a 6-peg core and a frame of six asymmetric armour blocks, worn either face up.',
        doc={'diameter': 51.2, 'heights': {'defense': 14.5, 'counter': 15.6}},
        index=[('Core pegs (6)', [0, 60, 120, 180, 240, 300]), ('Frame sockets (side B) / dimples (side A)', [0, 60, 120, 180, 240, 300]),
               ('Frame armour blocks', [30, 90, 150, 210, 270, 330])],
        notes=['Sockets and dimples are at 0, 60 ... 300 deg, a set that maps onto itself when mirrored, so the frame seats on the same six pegs either way up.',
               'The source sheet gave 6 pegs but 8 sockets (cannot seat) and a different diameter per mode (a rigid part keeps its diameter when turned over). Both are corrected here: 6 sockets, 51.2 mm both ways.'])

# ---------------------------------------------------------------- CYCLONE 4D ----------
def cyclone():
    R, DECK, F, RIM = 24.5, 7.0, 2.5, 9.5
    core_ops = [
        add(hub_collar(RIM)),
        add(Revolve('Discus body with flywheel rim', [(11.2, 0), (23.0, 0), (R, 1.5), (R, 8.5), (23.8, RIM), (21.6, RIM), (21.6, DECK), (11.2, DECK)])),
    ]
    core_ops += [cut(Polar(f'Through vent at {a}', a - 20, a + 20, 15.2, 20.4, -0.1, DECK + 0.1)) for a in (0, 120, 240)]
    core_ops += [add(Polar(f'Stabiliser fin at {a} (top flush at Z 9.5)', a - 11.5, a + 11.5, 15.2, 20.4, DECK - 0.1, RIM)) for a in (60, 180, 300)]
    core_ops += [underside('under the deck (deck 3.4 thick)', 14.4, 21.0, 3.6)]
    core_ops += [underside('inside the flywheel rim', 22.2, 23.8, 5.5)]
    core = Part('core', 'Cyclone 4D core: 3-vent discus core with 3 fins', 'zamak', core_ops, obj='Core')
    frame_ops = [add(ring('Shutter plate', FRAME_IN, 21.3, 0.0, F))]
    frame_ops += [cut(Polar(f'Fin window at {a}', a - 12.5, a + 12.5, 14.9, 20.7, -0.1, F + 0.1)) for a in (60, 180, 300)]
    frame_ops += [cut(Polar(f'Underside key groove at {a} (0.6 deep)', a - 12.0, a + 12.0, 14.9, 20.7, -0.1, 0.6)) for a in (0, 120, 240)]
    frame_ops.append(cut(tri_mark('Index arrow (frame 0 deg)', 0, 17.0, 19.0, 1.0, F - 0.4, F + 0.1)))
    frame = Part('frame', 'Cyclone 4D frame: 3-shutter open-centre plate', 'zamak_frame', frame_ops, obj='Frame')
    modes = [
        Mode('stamina', 'Mode A: Stamina (0 deg, shutters closed)', {'core': Place(), 'frame': Place(z=DECK)}, RIM,
             'Shutters lie over the three vents and the three fins fill the frame windows flush: one smooth, closed discus.'),
        Mode('balance', 'Mode B: Balance (60 deg, shutters open)', {'core': Place(), 'frame': Place(rot=60, z=RIM - 0.6)}, RIM - 0.6 + F,
             'Frame turned 60 deg: the shutters ride on the fin tops (their 0.6 mm grooves key onto the fins), the windows open over the vents, and the frame stands 1.9 mm higher.'),
    ]
    return Assembly('cyclone4d', 'Cyclone 4D', '4d', {'core': core, 'frame': frame}, modes, spin=1,
        summary='Stamina/balance 4D wheel: a vented discus core with three fins, and a three-shutter frame that closes or opens the vents.',
        doc={'diameter': 49.0},
        index=[('Core vents', [0, 120, 240]), ('Core fins', [60, 180, 300]), ('Frame shutters (key grooves underneath)', [0, 120, 240]),
               ('Frame windows', [60, 180, 300])],
        notes=['Both modes keep the round 49.0 mm rim: a turned part cannot grow scoops beyond the core. What changes is airflow (vents shut or open) and the height of the frame.'])

# ---------------------------------------------------------------- TEMPEST 4D ----------
def tempest():
    # Matches the game: src/shapes.js pairCore + ringFrame, src/content/wheels.js tempest4d
    # (assault turn 25/120 of a segment = 25 deg, barrage 75/120 = 75 deg).
    R, H, FLOOR = 25.0, 9.0, 2.7
    def crown(r_in):
        def f(a, r, r_in=r_in):
            ro = R * P_fin(0.5)  # crown follows the radius, not the exact tip
            rho = lin(r_in, R, r)
            c = sqrt(max(0.0, 1 - ((rho - 0.42) / 0.62) ** 2))
            return H * (0.7 + 0.3 * c)
        return Fn(f'H*(0.7 + 0.3*sqrt(1 - ((rho - 0.42)/0.62)^2)), rho = (r - {r_in})/(25.0 - {r_in}), H = 9.0: a crowned fin', f, args='ar')
    def fin_out(a0, span=26.0):
        return Fn(f'25.0 * fin((a - {a0:g})/{span:g}); fin(t) = 0.88 + 0.12*sin(min(1, t/0.8)*pi/2)^1.3*(1 - smoothstep(0.8, 1, t))  [shapes.js fin]',
                  lambda a, a0=a0, span=span: R * P_fin((a - a0) / span))
    core_ops = [
        add(hub_collar(8.0)),
        add(Revolve('Outer band with a step for the frame ring', [(15.5, 0), (18.0, 0), (18.0, FLOOR), (16.4, FLOOR), (16.4, H - 0.4), (16.0, H), (15.5, H)])),
    ]
    core_ops += [add(ring('Web plate, collar to band (Z 0..6.0)', 13.0, 15.8, 0.0, 6.0))]
    core_ops += [add(rbox(f'Spoke at {a}', a, 13.0, 15.8, 4.0, 0.0, 5.0)) for a in (60, 180, 300)]
    fins = []
    for k in range(3):
        for a0 in (0.0, 50.0):
            s = a0 + 120 * k
            fins.append(add(Polar(f'Fin {"A" if a0 == 0 else "B"} at {s:g}..{s+26:g} deg', s, s + 26, 18.05, fin_out(s), 0.0, crown(18.05), step=0.25)))
            fins.append(add(Polar(f'Fin root at {s:g}', s, s + 26, 17.6, 18.3, 0.0, FLOOR)))
            fins.append(scoop(f'fin at {s:g}', s + 8, s + 26, 19.4, fin_out(s), 2.4, lead=s + 26))
    core_ops += fins
    LUG = 13.0
    core_ops += key_notches(15.75, 16.5, 2.3, FLOOR - 0.1, H + 0.1, [LUG + d + 120 * k for d in (25, 75) for k in range(3)], 'Frame key notch')
    core = Part('core', 'Tempest 4D core: open ring core with three pairs of fins', 'zamak', core_ops, bevel=0.2, obj='Core')

    frame_ops = [add(Revolve('Frame ring (sits in the core band step)', [(16.5, 0), (17.95, 0), (17.95, H - FLOOR - 0.5), (17.75, H - FLOOR), (16.7, H - FLOOR), (16.5, H - FLOOR - 0.2)]))]
    for k in range(3):
        s = 120 * k
        frame_ops.append(add(Polar(f'Frame fin at {s+1.5:g}..{s+24.5:g} deg (upper)', s + 1.5, s + 24.5, 17.6, fin_out(s), 0.0,
                                   Fn('crown - 2.7 (same crown as the core fins, in frame coordinates)', lambda a, r: crown(18.05)(a, r) - FLOOR, 'ar'), step=0.25)))
        frame_ops.append(add(Polar(f'Frame fin at {s+1.5:g} (lower, below the seat)', s + 1.5, s + 24.5, 18.1, fin_out(s), -FLOOR, 0.1, step=0.25)))
        frame_ops.append(add(rbox(f'Key lug at {s + LUG:g}', s + LUG, 15.95, 16.6, 2.0, 0.0, H - FLOOR - 0.3)))
    frame_ops.append(cut(tri_mark('Index arrow (frame 13 deg)', LUG, 21.0, 23.0, 0.9, crown(18.05)(0, 22.0) - FLOOR - 0.4, H)))
    frame = Part('frame', 'Tempest 4D frame: ring frame with three fins', 'zamak_frame', frame_ops, bevel=0.2, obj='Frame')
    modes = [
        Mode('assault', 'Mode A: Assault (frame at 25 deg)', {'core': Place(), 'frame': Place(rot=25, z=FLOOR)}, H,
             'Each frame fin fills the 24 deg gap inside a core pair: three long unbroken wings of three fins, wide gaps between (smash).'),
        Mode('barrage', 'Mode B: Barrage (frame at 75 deg)', {'core': Place(), 'frame': Place(rot=75, z=FLOOR)}, H,
             'Frame turned 50 deg on: each frame fin closes up behind fin B of a pair: 1-2-1-2-1-2, six wings long and short (barrage).'),
    ]
    return Assembly('tempest4d', 'Tempest 4D', '4d', {'core': core, 'frame': frame}, modes, spin=1, section_angle=12.0,
        summary='In-plane 4D wheel (as in the game): an open ring core with three pairs of fins and a ring frame whose three fins drop into the gaps.',
        doc={'diameter': 50.0, 'mass': 43.72, 'mass_core': 31.07, 'mass_frame': 12.65},
        game={'id': 'tempest4d', 'radius': 0.58, 'core': 'pairCore', 'frame': 'ringFrame', 'turns': {'assault': '25/120', 'barrage': '75/120'}},
        index=[('Core fin A (per pair)', [0, 120, 240]), ('Core fin B', [50, 170, 290]), ('Frame fins (frame 0 deg)', [1.5, 121.5, 241.5]),
               ('Frame key lugs', [13, 133, 253]), ('Core key notches (assault)', [38, 158, 278]), ('Core key notches (barrage)', [88, 208, 328])],
        notes=['Core fin A spans 0..26 deg and fin B 50..76 deg of every 120. The frame fin spans 1.5..24.5 deg of its own 120: 23 deg, filling the 24 deg gap with 0.5 deg to spare each side.',
               'The source sheet asked for a 60 deg shift; that leaves nine separate fins. The 1-2-1-2 pattern needs the frame fin to close up behind fin B, which is 50 deg on (25 -> 75), as the game does.',
               'Fin outlines are the game\'s own (src/shapes.js fin / pairCore / ringFrame), so the model fights the way it looks.'])

# ---------------------------------------------------------------- ECLIPSE 4D ----------
def eclipse():
    # Matches the game: hookCore + padFrame (rubber), left spin. Smash turn 0.33 of a 120 deg
    # segment, absorb -0.05 (right-spin terms: frame at +39.6 / -6.0 deg; mirrored for left spin).
    R, ZC, ZF = 24.75, 7.6, 7.6
    RUB = 2.2
    SMASH, ABSORB = 0.33 * 120, -0.05 * 120
    core_out = Fn('24.75 * hookCore(frac(a/120)); hookCore(u) = 0.72 (u<0.3); 0.72 + 0.28*sin((u-0.3)/0.5*pi/2) (u<0.8); 1 - 0.28*smoothstep(0.8, 0.86, u)  [shapes.js]',
                  lambda a: R * P_hookCore(frac(a / 120)))
    pad_out = lambda a: R * P_padFrame(frac(a / 120))
    core_ops = [
        add(hub_collar(11.6)),
        add(Polar('Hooked body (3 hooks)', 0, 360, 11.2, core_out, 0.0, ZC, step=0.5)),
    ]
    core_ops += [cut(Polar(f'Recessed pocket at {s+45:g}', s + 45, s + 80, 15.6, 19.6, 3.5, ZC + 0.1)) for s in (0, 120, 240)]
    core_ops += [underside('under the body', 13.9, 17.2, 1.6)]
    core_ops += [scoop(f'hook {s + 98:g}', s + 70, s + 101, 19.0, core_out, 3.0, lead=s + 99) for s in (0, 120, 240)]
    LUG = 60.0
    core_ops += key_notches(12.9, 13.6, 2.3, ZC - 0.1, 11.7, [LUG + d + 120 * k for d in (SMASH, ABSORB) for k in range(3)], 'Frame key notch')
    core = Part('core', 'Eclipse 4D core: 3-hook core', 'zamak', core_ops, mirror=True, obj='Core')
    carrier_out = Fn('max(18.3, 24.75*padFrame(u) - 2.2)', lambda a: max(18.3, pad_out(a) - RUB))
    frame_ops = [add(ring('Frame ring', FRAME_IN, 18.3, 0.0, 4.0))]
    for s in (0, 120, 240):
        frame_ops.append(add(Polar(f'Pad carrier at {s+60:g}', s + 34.8, s + 85.2, 17.6, carrier_out, 0.0, ZF, step=0.5)))
        frame_ops.append(add(rbox(f'Key lug at {s + LUG:g}', s + LUG, 13.05, 13.9, 2.0, 0.0, 4.0)))
    frame_ops.append(cut(tri_mark('Index arrow (frame 60 deg)', LUG, 15.0, 17.0, 0.9, 3.6, 4.1)))
    frame = Part('frame', 'Eclipse 4D frame: metal frame carrying 3 rubber pads', 'zamak_frame', frame_ops, mirror=True, obj='Frame')
    # the rubber, where it stands at least 0.4 mm proud of its carrier
    pads_ops = []
    half = 60 - next(x / 20 for x in range(0, 1200) if pad_out(x / 20) >= 18.7)   # where the rubber stands 0.4 proud
    for s in (0, 120, 240):
        pads_ops.append(add(Polar(f'Rubber pad at {s+60:g} (up to 2.2 thick, full frame height)', s + 60 - half, s + 60 + half, carrier_out,
                                  Fn('24.75 * padFrame(frac(a/120)); padFrame(u) = 0.74 + 0.22*(0.5 - 0.5*cos((u-0.29)/0.42*2*pi)) on 0.29<u<0.71  [shapes.js]', pad_out), 0.0, ZF, step=0.5)))
    pads = Part('pads', 'Eclipse 4D rubber pads (overmoulded on the frame)', 'rubber', pads_ops, bevel=0.3, mirror=True, obj='FramePads')
    modes = [
        Mode('smash', 'Mode A: Smash (pads behind the hooks)', {'core': Place(), 'frame': Place(rot=-SMASH, z=ZC), 'pads': Place(rot=-SMASH, z=ZC)}, ZC + ZF,
             'Rubber pads tucked behind the hook tips, so the metal hooks meet the other top first.'),
        Mode('absorb', 'Mode B: Absorb (pads in front)', {'core': Place(), 'frame': Place(rot=-ABSORB, z=ZC), 'pads': Place(rot=-ABSORB, z=ZC)}, ZC + ZF,
             'Frame turned 45.6 deg: the rubber pads now stand out ahead of each hook ramp and meet the other top first, gripping its spin away.'),
    ]
    return Assembly('eclipse4d', 'Eclipse 4D', '4d', {'core': core, 'frame': frame, 'pads': pads}, modes, spin=-1,
        summary='Left-spin 4D wheel (as in the game): a 3-hook core with a stacked frame carrying three full-height rubber pads.',
        doc={'diameter': 49.5, 'heights': {'smash': 15.2, 'absorb': 15.2}, 'mass': 43.8},
        game={'id': 'eclipse4d', 'radius': 0.58, 'core': 'hookCore', 'frame': 'padFrame (rubber)', 'turns': {'smash': '0.33', 'absorb': '-0.05'}},
        index=[('Core hook tips (sheer face)', [-96, -216, -336]), ('Frame key lugs / pad centres (frame 0 deg)', [-60, -180, -300]),
               ('Core notches (smash)', [-99.6, -219.6, -339.6]), ('Core notches (absorb)', [-54.0, -174.0, -294.0])],
        notes=['Built right-spin, then mirrored (y -> -y) because Eclipse spins left. All angles on the sheets are after the mirror.',
               'Both modes are one rigid frame turned 45.6 deg (the game\'s turns 0.33 and -0.05 of a 120 deg segment). The source sheet\'s 60 deg and its full rubber ring in Absorb mode cannot come from these parts.',
               'The pads ride on top of the core (stacked), so they never clip the hooks whichever way the frame is turned.'])

# ---------------------------------------------------------------- PHALANX / VARI-ARES -
def slide_wheel(id, name, R, head_out, blade_outer, blade_doc, top_extra, summary, doc, notes, game=None, height=15.2, heads_hex=True, CAV=17, CAV_Z=9.2):
    """A dual-spin core with three heads and three blades that slide out along their own lines
    (60, 180, 300 deg) when spin is low. Blades are drawn out; 'tucked' slides them 6.0 mm in."""
    SLIDE = 6.0
    CH = 11.2           # channel half-width
    Z0, Z1 = 3.6, 10.4  # channel floor / roof
    core_ops = [
        add(hub_collar(14.5)),
        add(Polar('Lower plate', 0, 360, 11.2, head_out, 0.0, Z0 + 0.05, step=0.5)),
        add(Polar('Middle (blade channels cut through it)', 0, 360, 11.2, head_out, Z0 - 0.05, Z1 + 0.05, step=0.5)),
        add(Polar('Upper plate', 0, 360, 11.2, head_out, Z1 - 0.05, 13.5, step=0.5)),
        add(Polar('Raised inner tier', 0, 360, 11.2, Fn('0.84 * outline', lambda a: 0.84 * head_out(a)), 13.4, 14.5, step=0.5)),
    ]
    for c in (60, 180, 300):
        core_ops.append(cut(local_poly(f'Blade channel along {c} deg (22.4 wide)', c, [(13.7, -CH), (32.0, -CH), (32.0, CH), (13.7, CH)], Z0, Z1)))
    core_ops += [underside('under the hub', 13.8, 17.4, 2.4)]
    core_ops += [cut(Polar(f'Pocket over channel {c}', c - 18, c + 18, 14.5, 19.5, Z1 + 1.2, 14.6)) for c in (60, 180, 300)]
    core_ops += [cut(Polar(f'Pocket under channel {c}', c - 18, c + 18, 13.8, 20.0, -0.1, Z0 - 1.2)) for c in (60, 180, 300)]
    core_ops += [cut(Polar(f'Head cavity under {a} (open below)', a - CAV, a + CAV, 15.0, Fn('outline - 1.8', lambda x: head_out(x) - 1.8), -0.1, CAV_Z)) for a in (0, 120, 240)]
    core_ops += [cut(Polar(f'Weight pocket in the top of head {a}', a - CAV + 6, a + CAV - 6, 15.0, 18.8, Z1 + 0.5, 14.6)) for a in (0, 120, 240) if CAV > 17]
    core_ops += top_extra
    core = Part('core', f'{name} core: three heads, three blade channels', 'zamak', core_ops, obj='Core')
    parts = {'core': core}
    for k, c in enumerate((60, 180, 300)):
        pts = blade_outer()
        body = [(22.25, pts[0][1])] + [(x, y) for x, y in pts] + [(22.25, pts[-1][1])]
        ops = [add(local_poly('Blade body', c, body, Z0 + 0.2, Z1 - 0.2)),
               add(local_poly('Slide tongue', c, [(19.8, -3.0), (22.6, -3.0), (22.6, 3.0), (19.8, 3.0)], Z0 + 0.2, Z1 - 0.2))]
        parts[f'blade{k}'] = Part(f'blade{k}', f'{name} blade {k} (along {c} deg)', 'zamak_frame', ops, bevel=0.25, obj=f'Blade{k}')
    blades = {f'blade{k}': (k, c) for k, c in enumerate((60, 180, 300))}
    tuck = {'core': Place(), **{b: Place(slide=-SLIDE, slide_dir=c) for b, (k, c) in blades.items()}}
    out = {'core': Place(), **{b: Place(slide=0.0, slide_dir=c) for b, (k, c) in blades.items()}}
    modes = [
        Mode('tucked', 'High spin (above 40%): blades tucked', tuck, height, 'Blades slid 6.0 mm in along their channels: only the three heavy heads reach the rim (smash), either spin direction.'),
        Mode('out', 'Low spin (40% and below): blades out', out, height, 'Blades slid out to the full radius, bridging the gaps between the heads: a wider, steadier six-lobe rim.'),
    ]
    return Assembly(id, name, 'slide', parts, modes, spin=0, summary=summary, doc=doc, notes=notes, game=game, sheet_r=32.5,
        index=[('Heads', [0, 120, 240]), ('Blade channels / blades', [60, 180, 300])])

def phalanx():
    # As in the game since Version 1.2 (src/shapes.js triWingCore + triPlastic, wheels.js phalanx4d):
    # a metal core of three broad wings, each tapering to a sharp point with three V-notches down
    # both flanks (dual spin), and three yellow polycarbonate bumpers in the gaps between them, in
    # the core's mid-plane. Spinning fast the bumpers are held in and the bare metal smashes; at 40%
    # spin they spring out into smooth bumpers reaching nearly as far as the wing points.
    R = 0.64 / 0.58 * 25.0          # 27.59 mm: the game's radius 0.64 against 0.58 for a 50 mm wheel
    SLIDE = 4.2                     # bumper travel: out 0.97 R; held in 0.82 R, peeking from the gaps
    Z0, Z1, TOP = 3.0, 6.6, 8.2     # mid-plane slot floor and roof; wing deck
    LIP = 9.6                       # raised rim lip round each wing
    core_out = Fn(f'{R:.2f} * triWingCore(frac(a/120)): wing points at 0/120/240, flanks with V-notches at 11, 20, 29 deg either side, 0.70 R in the gaps  [shapes.js]',
                  lambda a: R * P_triWingCore(frac(a / 120)))
    wing = lambda a: core_out(a) > 0.705 * R
    def deck(a, r):   # a dished wing face inside a raised lip that follows the outline
        o = core_out(a)
        lipz = LIP if (o - r) < 1.6 and o > 0.72 * R else TOP
        return lipz if o > 0.72 * R else TOP
    core_ops = [
        add(hub_collar(10.2)),
        add(Polar('Core: hub disc and three wings (full height)', 0, 360, 11.2, core_out, 0.0, TOP, step=0.25)),
        add(Polar('Raised lip round each wing (1.6 wide)', 0, 360, Fn('outline - 1.6', lambda a: max(11.3, core_out(a) - 1.6)), core_out, TOP - 0.1,
                  Fn('9.6 on the wings, 8.2 in the gaps', lambda a, r: LIP if core_out(a) > 0.72 * R else TOP, 'ar'), step=0.25)),
    ]
    for a in (0, 120, 240):
        core_ops.append(cut(Polar(f'Dished face of wing {a}', a - 30, a + 30, 15.0, Fn('outline - 2.4', lambda x: max(15.2, core_out(x) - 2.4)), 7.0, TOP + 0.1, step=0.25)))
        core_ops.append(scoop(f'wing {a}', a - 34, a + 34, 18.0, core_out, 2.6))
        core_ops.append(add(hexagon(f'Hex boss on wing {a}', 0.74 * R, a, 1.7, TOP - 1.1, TOP + 0.6)))
        core_ops.append(cut(hexagon(f'Hex recess in boss {a}', 0.74 * R, a, 0.95, TOP, TOP + 0.7)))
    core_ops.append(underside('under the hub disc', 13.8, 18.4, Z0 - 0.9))
    # the bumper as drawn out, in its own frame (x along its line from the centre)
    head = []
    for i in range(-24, 25):
        d = i * 0.8; r = R * P_triPlastic(0.5 + d / 120)
        x, y = r * cos(radians(d)), r * sin(radians(d))
        if x >= 22.0:
            head.append((x, y))
    head = [(22.0, head[0][1])] + head + [(22.0, head[-1][1])]
    stem = [(18.6, -2.4), (22.2, -2.4), (22.2, 2.4), (18.6, 2.4)]
    tstop = [(18.1, -4.6), (18.7, -4.6), (18.7, 4.6), (18.1, 4.6)]
    grow = lambda pts, g: [(x + (g if x > 22.1 else -g if x < 18.2 else 0), y + (g if y > 0 else -g)) for x, y in pts]
    for c in (60, 180, 300):
        for k in range(7):
            sx = -SLIDE * k / 6
            core_ops.append(cut(local_poly(f'Bumper sweep {k} along {c} deg', c, [(x + sx, y) for x, y in grow(head, 0.25)], Z0, Z1)))
        core_ops.append(cut(local_poly(f'Stem slot along {c}', c, [(13.9, -2.65), (24.0, -2.65), (24.0, 2.65), (13.9, 2.65)], Z0, Z1)))
        core_ops.append(cut(local_poly(f'T-stop pocket along {c}', c, [(13.85, -4.85), (18.8, -4.85), (18.8, 4.85), (13.85, 4.85)], Z0, Z1)))
    core = Part('core', 'Phalanx 4D core: three serrated scoop wings, three bumper slots', 'zamak', core_ops, obj='Core')
    parts = {'core': core}
    for k, c in enumerate((60, 180, 300)):
        ops = [add(local_poly('Rounded bumper head (PC)', c, head, Z0 + 0.2, Z1 - 0.2)),
               add(local_poly('Stem', c, stem, Z0 + 0.5, Z1 - 0.5)),
               add(local_poly('T-stop (holds it in the core)', c, tstop, Z0 + 0.5, Z1 - 0.5))]
        parts[f'blade{k}'] = Part(f'blade{k}', f'Phalanx 4D bumper {k} (along {c} deg)', 'pc_yellow', ops, bevel=0.3, obj=f'Bumper{k}')
    tuck = {'core': Place(), **{f'blade{k}': Place(slide=-SLIDE, slide_dir=c) for k, c in enumerate((60, 180, 300))}}
    out = {'core': Place(), **{f'blade{k}': Place(slide=0.0, slide_dir=c) for k, c in enumerate((60, 180, 300))}}
    modes = [
        Mode('tucked', 'Above 40% spin: bumpers held in', tuck, 10.2, 'Bumpers drawn 4.2 mm into their slots: they only peek from the gaps (0.82 R) and the three metal wing points (1.0 R) take every hit. Smash attack, either spin.'),
        Mode('out', '40% spin and below: bumpers out', out, 10.2, 'Bumpers sprung out to 0.97 R, filling the gaps nearly as far as the wing points: blows glide off the plastic and recoil falls away.'),
    ]
    return Assembly('phalanx4d', 'Phalanx 4D', 'slide', parts, modes, spin=0, sheet_r=31.5,
        summary='Dual-spin 4D wheel (as in the game since Version 1.2): three serrated metal scoop wings and three yellow PC bumpers that spring out between them at 40% spin.',
        doc={'diameter': 2 * R, 'height': 10.2, 'game_weight': 45},
        game={'id': 'phalanx4d', 'radius': 0.64, 'core': 'triWingCore', 'frame': 'triPlastic (PC, slides)', 'pop': 'at 40%, tucked 0.68'},
        index=[('Wing points', [0, 120, 240]), ('Bumper slots / bumpers', [60, 180, 300])],
        notes=['Wings and bumpers are symmetric about their own centre lines, so it fights the same in either spin direction.',
               'The core keeps the game outline exactly (0.70 R in the gaps). Each bumper rides on a stem through a slot in the core\'s mid-plane; a T-stop in a pocket inside the hub disc stops it at full reach.',
               'The game draws tucked bumpers at 0.68 of their size; a rigid bumper slides instead, 4.2 mm, the most the 22 mm bore leaves room for, so held in it still peeks from the gaps at 0.82 R, as the game draws it.',
               'A compression spring (wire 0.4, coil dia 3.0) behind each T-stop pushes the bumper out; optional detail, not needed for the game model.'])

def vari_ares():
    R, HEAD = 28.25, 24.5
    def head_f(a):
        d = abs(((a + 60) % 120) - 60)
        if d < 6: return HEAD
        if d < 16: return HEAD - (d - 6) / 10 * (HEAD - 20.9)
        return 20.9
    head = Fn('d = angle to the nearest head (0/120/240); 24.5 for d<6; falls straight to 20.9 at d=16; 20.9 beyond (a symmetric trapezoid point)', head_f)
    def outer():
        pts = []
        for i in range(-22, 23):
            phi = float(i)
            r = R - (R - 25.6) * abs(phi) / 22.0   # a chevron: straight edges from the tip
            pts.append((r * cos(radians(phi)), r * sin(radians(phi))))
        return pts
    extra = [scoop(f'head {a}', a - 16, a + 16, 19.0, head, 3.0) for a in (0, 120, 240)]
    for a in (0, 120, 240):
        extra.append(add(local_poly(f'Double-bevel cap on head {a}', a, [(19.0, -3.2), (21.8, -4.4), (23.6, -2.2), (23.6, 2.2), (21.8, 4.4), (19.0, 3.2)], 13.4, 15.0)))
        extra.append(cut(local_poly(f'Cap recess {a}', a, [(19.9, -1.8), (21.6, -2.6), (22.7, -1.2), (22.7, 1.2), (21.6, 2.6), (19.9, 1.8)], 14.5, 15.1)))
    return slide_wheel('variares4d', 'Vari-Ares 4D', R, head, outer, 'chevron', extra,
        'Dual-spin tri-collapsible 4D wheel: three trapezoid smash points; three chevron blades slide out between them at low spin.',
        {'diameter_compact': 49.0, 'diameter_out': 56.5, 'height': 15.0},
        ['Same slide mechanism as Phalanx 4D (6.0 mm travel along parallel-walled channels). The difference is the shapes: trapezoid points with double-bevel caps, and chevron blades with straight edges.'],
        height=15.0, CAV=25, CAV_Z=10.2)

# =======================================================================================
# SINGLE-PIECE METAL WHEELS
# =======================================================================================
def single(id, name, R, ops, height, summary, doc, notes=()):
    p = Part('wheel', f'{name} fusion wheel', 'zamak', ops, obj='Wheel')
    return Assembly(id, name, 'single', {'wheel': p}, [Mode('as_built', 'As built', {'wheel': Place()}, height, '')], spin=1,
                    summary=summary, doc=doc, notes=notes)

def aerostrike():
    R, H = 24.75, 14.8
    out = Fn('24.75 * blade(frac(a/120)); blade(u) = 0.68 + 0.32*(u/0.78)^1.7 (u<0.78), 0.68 + 0.32*((1-u)/0.22)^0.6  [shapes.js blade]', lambda a: R * P_blade(frac(a / 120)))
    def top(a, r):
        k = (out(a) / R - 0.68) / 0.32
        return 8.4 + 6.4 * k ** 1.3 * ss(14.5, 21.5, r) - 1.6 * lin(out(a) - 1.4, out(a), r) ** 2
    ops = [add(hub_collar(11.0)),
           add(Polar('Body with 3 swept blades and dorsal ramps', 0, 360, 11.2, out, 0.0, Fn('8.4 + 6.4*k^1.3*smoothstep(14.5, 21.5, r) - 1.6*edge^2, k = how far the blade stands out (0..1)', top, 'ar'), step=0.5)),
           underside('under the body', 13.8, 18.4, 4.6)]
    ops += [cut(Polar(f'Blade underside hollow at {s+80:g}', s + 62, s + 98, 18.8, Fn('outline - 1.8', lambda a: out(a) - 1.8), -0.1, 7.0)) for s in (0, 120, 240)]
    for s in (0, 120, 240):
        ops.append(cut(local_poly(f'Triangular pocket at {s+86:g}', s + 86, [(14.6, -2.4), (14.6, 2.4), (19.2, 0.0)], -0.1, H + 0.1)))
        ops.append(cut(Polar(f'Window between blades at {s+20:g}', s + 8, s + 34, 14.2, 15.6, -0.1, H + 0.1)))
    return single('aerostrike', 'Aerostrike', R, ops, H, 'Attack: three swept blades, long curved backs leading, dorsal ramps up to each tip.',
                  {'diameter': 49.5, 'height': 14.8})

def bastion():
    R, H = 25.0, 15.2
    def out(a):
        b = 0.5 + 0.5 * cos(radians(a) * 6)
        rib = 0.35 * (0.5 + 0.5 * cos(radians(a) * 72)) * ss(0.35, 0.7, b)
        return 23.4 + 1.6 * b ** 0.6 - rib
    o = Fn('23.4 + 1.6*bulge^0.6 - 0.35*rib*smoothstep(0.35, 0.7, bulge); bulge = 0.5 + 0.5*cos(6a); rib = 0.5 + 0.5*cos(72a) (vertical grip ribs on the bulges)', out)
    ops = [add(hub_collar(12.0)),
           add(Revolve('Inner web', [(11.2, 3.0), (20.5, 3.0), (20.5, 9.0), (11.2, 9.0)])),
           add(Polar('Armour rim with 6 bulges and ribs', 0, 360, 20.0, o, 0.0, Fn('15.2 - 1.4*((r-23)/2)^2 outside r=23 (rounded crown)', lambda a, r: H - 1.4 * max(0, (r - 23.0) / 2.0) ** 2, 'ar'), step=0.25))]
    ops.append(underside('inside the armour rim', 21.0, 23.0, 12.0))
    for k in range(6):
        ops.append(cut(stadium(f'Oval pocket at {30+60*k}', 17.0, 30 + 60 * k, 6.0, 2.6, 90, 4.0, 9.1)))
        ops.append(cut(Polar(f'Rim relief at {60*k}', 60 * k - 9, 60 * k + 9, 20.8, 22.6, 6.0, H + 0.1)))
    return single('bastion', 'Bastion', R, ops, H, 'Defense: a heavy armour rim with six rounded, ribbed bulges.', {'diameter': 50.0, 'height': 15.2})

def gyrodisc():
    R, H = 24.5, 14.0
    ops = [add(Revolve('Lens-section flywheel disc', [(11.2, 0), (22.2, 0), (R, 1.4), (R, 5.2), (22.6, 7.4), (14.6, 11.8), (13.5, H), (11.2, H)])),
           cut(Revolve('Underside recess', [(13.9, -0.1), (21.8, -0.1), (21.8, 4.4), (14.5, 8.2), (13.9, 8.2)]))]
    for k in range(6):
        ops.append(cut(stadium(f'Aero slot at {30+60*k}', 18.2, 30 + 60 * k, 7.6, 1.8, 35, -0.2, H)))
    return single('gyrodisc', 'Gyrodisc', R, ops, H, 'Stamina: a smooth flywheel disc, weight at the rim, six angled aero slots.', {'diameter': 49.0, 'height': 14.0})

def equinox():
    R, H = 24.9, 14.6
    def out(a):
        u = frac(a / 180)
        if u < 0.5:  # smash wing: ramp, then sheer face
            t = u / 0.5
            return R * (0.74 + 0.26 * (t / 0.8) ** 1.4 if t < 0.8 else 0.74 + 0.26 * (1 - ss(0.86, 0.92, t)))
        t = (u - 0.5) / 0.5  # deflect arc: a rounded bump
        return R * (0.74 + 0.25 * sin(pi * min(1, max(0, (t - 0.1) / 0.8))) ** 0.5)
    o = Fn('per 180 deg: 0..90 a smash wing (ramp to 24.9, sheer face at 72..77 deg); 90..180 a rounded deflect arc', out)
    def top(a, r):
        u = frac(a / 180)
        k = (out(a) / R - 0.74) / 0.26
        if u < 0.5:
            return 8.0 + 6.6 * k * ss(15, 21, r)
        return 8.0 + 4.0 * k * ss(15, 21, r) - 1.5 * lin(out(a) - 2.0, out(a), r) ** 2
    ops = [add(hub_collar(11.0)), add(Polar('Body: 2 smash wings + 2 deflect arcs', 0, 360, 11.2, o, 0.0, Fn('wings rise to 14.6, arcs to 12.0 with a rounded edge', top, 'ar'), step=0.5)),
           underside('under the body, deep enough to bring it to the Pro range (44 g)', 13.8, 20.65, 6.5)]
    for a in (135, 315):
        for j, r in enumerate((19.2, 21.0)):
            ops.append(cut(Polar(f'Engraved groove {j} on arc {a}', a - 30, a + 30, r, r + 0.6, 11.2, 13.0)))
    for a in (45, 225):
        ops.append(cut(Polar(f'Wing window at {a}', a - 22, a + 8, 14.4, 18.0, -0.1, H + 0.1)))
    return single('equinox', 'Equinox', R, ops, H, 'Balance: two smash wings and two deflect arcs in cross symmetry.', {'diameter': 49.8, 'height': 14.6})

# =======================================================================================
# THE GAME'S OWN SINGLE WHEELS (src/content/wheels.js), from the game's outlines (src/shapes.js),
# at a real wheel's thickness (about 0.16 of the diameter). `upper` is drawn as it plays: each
# protrusion's outer edge is cut back underneath into an upturned lip, more toward its tip.
# =======================================================================================
def game_single(id, name, gid, prof, n, R, weight, upper, spin, summary, period=None):
    per = period or 360.0 / n
    def out_f(a):
        return R * prof(frac(a / per))
    out = Fn(f'{R:.2f} * shapes.js {gid}(frac(a/{per:g}))  (game outline, {n} repeats)', out_f)
    rmin = min(out_f(i * per / 400) for i in range(400)); rmax = R
    k = lambda a: max(0.0, (out_f(a) - rmin) / max(0.01, rmax - rmin))
    H, BASE = 8.0, 5.6
    def top(a, r):   # a raised ridge climbing toward each protrusion's tip, the outer edge rounded
        o = out_f(a)
        return BASE + (H - BASE) * k(a) * ss(0.6 * R, 0.9 * R, r) - 0.8 * lin(o - 1.2, o, r) ** 2
    def bot(a, r):   # the upturned lip: the underside cut back under the outer edge
        return upper * 4.0 * k(a) ** 1.5 * ss(0.78 * R, R, r)
    HUB = BASE + 0.8   # the energy ring's seat, lower than the tips
    ops = [add(Revolve('Hub ring (energy ring seat)', [(BORE_R, 0), (COLLAR_R, 0), (COLLAR_R, HUB - 0.4), (COLLAR_R - 0.4, HUB), (BORE_R, HUB)])),
           add(Revolve('Inner ring', [(15.0, 0), (17.2, 0), (17.2, BASE), (15.0, BASE)]))]
    ops += [add(rbox(f'Spoke at {a:g}', a, COLLAR_R - 0.3, 15.3, 3.2, 0.0, BASE * 0.85)) for a in (30, 90, 150, 210, 270, 330)]
    ops += [add(Polar('Rim band with the game outline' + (', its faces ramped up (upper)' if upper else ''), 0, 360, 16.8, out,
                      Fn(f'upturned lip: {upper:g} x 4.0 x (how far the rim stands out)^1.5, under the outer 22%', bot, 'ar') if upper else 0.0,
                      Fn('5.6 base, rising to 8.0 toward each tip, outer edge rounded', top, 'ar'), step=0.4))]
    p = Part('wheel', f'{name} fusion wheel (game)', 'zamak', ops, bevel=0.2, mirror=spin < 0, obj='Wheel')
    return Assembly(id, name, 'single', {'wheel': p}, [Mode('as_built', 'As built', {'wheel': Place()}, H, '')], spin=spin,
                    summary=summary, doc={'game_weight': weight, 'upper': upper}, game={'id': gid, 'shape': gid},
                    notes=['Outline from the game (src/shapes.js), so the model fights the way it looks.'] + (['Left spin: built right-spin, then mirrored.'] if spin < 0 else []))

def game_wheels():
    R = 0.57 / 0.58 * 25.0
    return [
        game_single('g_talon', 'Talon', 'blade', P_blade, 3, 0.56 / 0.58 * 25.0, 44, 0.4, 1, 'Attack: three heavy hooked blades, faces swept slightly up.'),
        game_single('g_strix', 'Strix', 'strixPoints', P_strixPoints, 3, R, 46, 0.5, 1, 'Attack: three exposed heads on long curved backs, open gaps in front, faces ramped up (new).'),
        game_single('g_zephyr', 'Zephyr', 'subWings', P_subWings, 3, R, 37, 0.55, 1, 'Upper attack: three wings of four sub-wings curving up.'),
        game_single('g_wyrm', 'Wyrm', 'dragonHead', P_dragonHead, 3, R, 44, 0.4, -1, 'Left-spin attack: three heavy heads on long ramps.'),
        game_single('g_hornet', 'Hornet', 'spikes', P_spikes, 12, R, 42, 0.3, 1, 'Barrage: twelve short spikes, faces sloping up.'),
        game_single('g_equinox', 'Equinox', 'crossBalance', P_crossBalance, 2, R, 44, 0.2, 1, 'Balance: two smash wings and two rounded deflect arcs (new).'),
        game_single('g_crest', 'Crest', 'crestLobes', P_crestLobes, 3, 0.58 / 0.58 * 25.0, 45, 0.0, 1, 'Balance: three heavy rounded lobes, each with a short sheer step (new).'),
    ]

# =======================================================================================
# SPIN TRACKS (polycarbonate). Height = the track's overall height (T85 = 8.5 mm).
# Bore: M10 x 1.25 internal thread, modelled as its 8.65 mm minor diameter (see guide).
# Bottom: a 10.6 mm bayonet socket, 3.0 deep, with two L-slots for the tip's lugs.
# =======================================================================================
SHAFT_R, COLLAR_TR, BAY_R, BAY_D = 6.8, 7.8, 5.3, 3.0

def track_ops(h, waist=False, flutes=0):
    body_h = h - 1.2
    if waist:
        outer = [(SHAFT_R, 0), (SHAFT_R, 3.0), (5.9, body_h * 0.5), (SHAFT_R, body_h - 4.5)]
    else:
        outer = [(SHAFT_R, 0)]
    ops = [add(Revolve('Shaft', [(4.0, 0)] + outer + [(SHAFT_R, body_h - 3.0), (4.0, body_h - 3.0)])),
           add(Revolve('Chamfered grip collar (dia 15.6)', [(4.0, body_h - 3.05), (COLLAR_TR - 0.6, body_h - 3.05), (COLLAR_TR, body_h - 2.45), (COLLAR_TR, body_h - 0.6), (COLLAR_TR - 0.6, body_h), (4.0, body_h)]))]
    ops += [add(rbox(f'Anti-rotation tab at {a}', a, 5.0, 6.8, 2.4, body_h - 0.1, h)) for a in (0, 180)]
    ops += [cut(rbox(f'Collar grip rib groove at {a}', a, 7.4, 8.4, 1.0, body_h - 2.6, body_h - 0.4)) for a in range(0, 360, 45)]
    if flutes:
        ops += [cut(rbox(f'Truss flute at {a}', a, 6.35, 7.2, 1.2, 1.2, body_h - 3.4)) for a in range(22, 382, 360 // flutes)]
    ops += [cut(Revolve('M10 x 1.25 bore (minor dia 8.65)', [(0, BAY_D - 0.1), (4.325, BAY_D - 0.1), (4.325, h + 0.1), (0, h + 0.1)])),
            cut(Revolve('Bayonet socket (dia 10.6, 3.0 deep)', [(0, -0.1), (BAY_R, -0.1), (BAY_R, BAY_D), (0, BAY_D)]))]
    for a in (90, 270):
        ops.append(cut(rbox(f'Bayonet entry slot at {a}', a, 5.0, 6.0, 2.0, -0.1, 2.1)))
        ops.append(cut(Polar(f'Bayonet locking slot from {a}', a, a + 30, 5.0, 6.0, 1.0, 2.1)))
    return ops

def track(id, name, h, extras=(), waist=False, flutes=0, summary='', doc=None):
    ops = track_ops(h, waist, flutes) + list(extras)
    p = Part('track', f'{name} spin track', 'pc', ops, bevel=0.12, obj='Track')
    return Assembly(id, name, 'track', {'track': p}, [Mode('as_built', 'As built', {'track': Place()}, h, '')], summary=summary, doc=doc or {}, sheet_r=12.5 if not extras else 20)

def tracks():
    out = [
        track('t85', 'T85', 8.5, summary='Low-profile track, 8.5 mm.'),
        track('t105', 'T105', 10.5, summary='Standard low track, 10.5 mm.'),
        track('t125', 'T125', 12.5, flutes=6, summary='Mid-height fluted track, 12.5 mm.'),
        track('t145', 'T145', 14.5, flutes=6, summary='High-clearance 6-flute column, 14.5 mm.'),
        track('t230', 'T230', 23.0, waist=True, flutes=6, summary='Hourglass truss tower, 23.0 mm.'),
    ]
    # W105: three swept airfoil wings, dia 22.5
    w = []
    for a in (0, 120, 240):
        w.append(add(Polar(f'Airfoil wing at {a}', a, a + 40, 6.6, Fn('6.6 + 4.65*sin(pi*t)^0.7 (t across the wing): swept to dia 22.5', lambda x, a=a: 6.8 + 4.45 * sin(pi * min(1, max(0, (x - a) / 40))) ** 0.7), 5.4,
                           Fn('7.4 falling to 6.4 at the trailing end (airfoil)', lambda x, r, a=a: 7.4 - 1.0 * lin(a + 10, a + 40, x), 'ar'), step=0.5)))
        w.append(cut(Polar(f'Wing window at {a}', a + 12, a + 26, 8.2, 10.0, 5.3, 7.5)))
    out.append(track('w105', 'W105', 10.5, w, summary='Wing track: three swept downforce airfoils, dia 22.5.'))
    d = [add(Revolve('Defense saucer (dia 24.0, 25 deg bevel underneath)', [(6.5, 3.0), (9.6, 3.0), (12.0, 4.12), (12.0, 5.2), (11.4, 5.8), (6.5, 5.8)]))]
    d += [cut(Polar(f'Saucer slot at {a}', a - 22, a + 22, 8.6, 10.2, 2.9, 5.9)) for a in (30, 120, 210, 300)]
    out.append(track('d125', 'D125', 12.5, d, flutes=6, summary='Defense track: a 25 deg bevelled saucer, dia 24.0.'))
    c = []
    for a in (0, 120, 240):
        c.append(add(Polar(f'Counter-claw at {a}', a - 11, a + 11, 6.5, 13.25, 7.0, 11.8)))
        c.append(add(Polar(f'Claw tooth at {a} (hooks down)', a - 11, a + 11, 11.6, 13.25, 4.4, 7.1)))
        c.append(cut(cyl(f'Claw hole at {a}', 10.0, a, 1.1, 6.9, 11.9, 20)))
    out.append(track('c145', 'C145', 14.5, c, summary='Claw track: three bidirectional counter-claws, dia 26.5.'))
    b = [add(Revolve('Boost disc rim and hub', [(6.5, 3.0), (17.0, 3.0), (17.0, 6.4), (16.3, 7.0), (15.0, 7.0), (15.0, 5.0), (8.4, 5.0), (8.4, 7.0), (6.5, 7.0)]))]
    b += [cut(Polar(f'Disc window at {a}', a - 24, a + 24, 9.4, 14.2, 2.9, 5.1)) for a in range(30, 390, 60)]
    out.append(track('bd145', 'BD145', 14.5, b, summary='Boost disc track: a 6-spoke perimeter flywheel, dia 34.0.'))
    return out

# =======================================================================================
# PERFORMANCE TIPS (POM; needle in steel). Z = 0 at the floor contact.
# Top: a 10.2 mm boss with two bayonet lugs that turn into the track's socket.
# =======================================================================================
def tip_top(h, hollow=4.2):
    return [add(Revolve('Bayonet boss (dia 10.2)', [(3.6, h - 2.8), (5.1, h - 2.8), (5.1, h - 0.3), (4.8, h), (3.6, h)])),
            add(rbox('Bayonet lug at 90', 90, 4.9, 5.85, 1.8, h - 1.75, h - 0.95)), add(rbox('Bayonet lug at 270', 270, 4.9, 5.85, 1.8, h - 1.75, h - 0.95)),
            cut(Revolve('Hollow core', [(0, h - hollow), (3.6, h - hollow), (3.6, h + 0.1), (0, h + 0.1)]))]

def tip_defense():
    h = 8.8
    ops = [add(Revolve('45 deg needle cone and ribbed body', [(0, 0), (4.4, 4.4), (7.25, 4.4), (7.25, 6.4), (6.4, 6.9), (5.0, 6.9), (5.0, h - 2.7), (0, h - 2.7)], 96))]
    ops += [cut(rbox(f'Grip rib groove at {a}', a, 6.9, 7.6, 0.8, 4.6, 6.6)) for a in range(0, 360, 360 // 16)]
    ops += tip_top(h)
    return Assembly('tip_d', 'Defense (D)', 'tip', {'tip': Part('tip', 'Defense tip', 'pom', ops, bevel=0.1, obj='Tip')},
                    [Mode('as_built', 'As built', {'tip': Place()}, h, '')], summary='A compact 45 deg needle point under a 16-rib body, dia 14.5.', doc={'diameter': 14.5, 'height': 8.8}, sheet_r=13)

def tip_wide_defense():
    h = 8.9
    def edge(a):
        return 10.9 - 0.45 * (0.5 + 0.5 * cos(radians(a) * 20)) ** 2
    ops = [add(Revolve('30 deg needle cone', [(0, 0), (4.6, 2.66), (6.0, 3.4), (6.0, 5.0), (0, 5.0)], 96)),
           add(Polar('Scalloped saucer (dia 21.8)', 0, 360, 5.6, Fn('10.9 - 0.45*(0.5+0.5*cos(20a))^2 (20 scallops)', edge),
                     Fn('3.0 + 1.0*((r-5.6)/5.3): the saucer underside rises outward', lambda a, r: 3.0 + 1.0 * lin(5.6, 10.9, r), 'ar'),
                     Fn('5.5 - 0.6*((r-8.4)/2.5)^2 outside r=8.4 (rounded edge)', lambda a, r: 5.5 - 0.6 * max(0, (r - 8.4) / 2.5) ** 2, 'ar'), step=0.5)),
           add(Revolve('Body', [(4.0, 4.9), (7.25, 4.9), (7.25, 6.4), (6.4, 6.9), (5.0, 6.9), (5.0, h - 2.7), (4.0, h - 2.7)]))]
    ops += [cut(Polar(f'Curved balance slot at {a}', a - 45, a + 45, 8.2, 9.6, 2.5, 6.0)) for a in (0, 180)]
    ops += tip_top(h)
    return Assembly('tip_wd', 'Wide Defense (WD)', 'tip', {'tip': Part('tip', 'Wide Defense tip', 'pom', ops, bevel=0.1, obj='Tip')},
                    [Mode('as_built', 'As built', {'tip': Place()}, h, '')], summary='A shallow 30 deg needle under a scalloped saucer, dia 21.8, with two curved balance slots.', doc={'diameter': 21.8, 'height': 8.9}, sheet_r=13)

def tip_shift_drop():
    # Body and its steel needle are one fixed unit; the flat ring sleeve slides 1.9 mm inside the body.
    h, TRAVEL = 10.6, 1.9
    body = [add(Revolve('Body shell with retaining lip, ribbed band and top deck', [(6.0, 1.0), (6.9, 1.0), (6.9, 7.4), (7.25, 7.4), (7.25, 8.0), (1.25, 8.0), (1.25, 6.6), (6.4, 6.6), (6.4, 1.5), (6.0, 1.5)], 96))]
    body += [cut(rbox(f'Grip rib groove at {a}', a, 6.95, 7.6, 0.8, 7.45, 7.95)) for a in range(0, 360, 360 // 16)]
    body += tip_top(h, hollow=h - 8.0)
    needle = [add(Revolve('Steel needle, 90 deg included point', [(0, 0.0), (1.2, 1.2), (1.2, 7.9), (0, 7.9)], 48))]
    sleeve = [add(Revolve('Flat ring sleeve (flat face r 3.0..5.7) with a top flange the lip retains', [(3.0, 0.0), (5.7, 0.0), (5.9, 0.2), (5.9, 3.6), (6.35, 3.6), (6.35, 4.2), (3.0, 4.2)], 96))]
    sleeve += [cut(Polar(f'Sleeve vent slot at {a}', a - 10, a + 10, 2.9, 6.0, 2.2, 3.4)) for a in (0, 120, 240)]
    parts = {'body': Part('body', 'Shift/Drop body', 'pom', body, bevel=0.1, obj='Body'),
             'needle': Part('needle', 'Needle', 'steel', needle, bevel=0.05, obj='Needle'),
             'sleeve': Part('sleeve', 'Flat ring sleeve', 'pom', sleeve, bevel=0.1, obj='Sleeve')}
    modes = [
        Mode('sharp', 'Sharp state: sleeve up', {'body': Place(z=0.0), 'needle': Place(z=0.0), 'sleeve': Place(z=TRAVEL)}, h,
             'Sleeve held up inside the body: the needle point (Z 0) is lowest. Drop 4D starts here; Shift 4D ends here.'),
        Mode('flat', 'Flat state: sleeve down', {'body': Place(z=TRAVEL), 'needle': Place(z=TRAVEL), 'sleeve': Place(z=0.0)}, h + TRAVEL,
             'Sleeve dropped 1.9 mm: its flat ring face (Z 0) is lowest and the needle point sits 1.9 mm up inside it. Shift 4D starts here; Drop 4D ends here.'),
    ]
    return Assembly('tip_sd', '4D Shift / Drop (SD)', 'tip', parts, modes, summary='One telescoping mechanism in two states: a steel needle fixed in the body and a flat ring sleeve that slides 1.9 mm.',
                    doc={'game': 'shift4d (flat -> sharp at 40%), drop4d (sharp -> flat at 48%)'}, sheet_r=13,
                    notes=['Shift 4D and Drop 4D are the same three parts. Shift 4D is assembled in the Flat state and Drop 4D in the Sharp state; each changes to the other.',
                           'The shell\'s bottom lip (r 6.0..6.4) catches the sleeve\'s top flange (r 6.35), so the sleeve stays captive in the Flat state; in the Sharp state the flange sits 0.5 mm under the deck.',
                           'The spring (wire 0.4, coil dia 8.0, 5 turns, between the sleeve flange and the deck) is optional detail and is not needed for the game model.'])

# =======================================================================================
def all_assemblies():
    import series3, series4, series5, series6
    pool = ([quetzal(), vortex(), aegis(), cyclone(), tempest(), eclipse(), phalanx(), vari_ares()] +
            [aerostrike(), gyrodisc(), equinox()] + tracks() + [tip_defense(), tip_wide_defense(), tip_shift_drop()] +
            series3.assemblies() + series4.assemblies() + series5.assemblies() + series6.assemblies())
    # a later part replaces an earlier one of the same id (Series 4 redraws some), in its place
    last = {a.id: a for a in pool}
    seen, out = set(), []
    for a in pool:
        if a.id not in seen:
            seen.add(a.id); out.append(last[a.id])
    return out

def get(id):
    pool = all_assemblies() + game_wheels()
    if id.startswith('ref_'):
        import reference
        pool = reference.reference_assemblies()
    for a in pool:
        if a.id == id: return a
    raise KeyError(id)
