# Spinforge Arena blueprints, Series 4: the overhaul. Every wheel built the way a real fusion
# wheel is (series3.fw_base / fw_block: a deck plate, a cup wall the ring nests in, rim blocks
# with flat chamfered facets), and energy rings sculpted in relief (faces, horns, scales).
# Batch 1, for approval: attack wheels Talon, Strix, Hornet and the new Arbalest; rings
# Wyrmscale, Rampage and Mane. A part here replaces one of the same id built earlier.
from math import pi, sin, cos, sqrt, radians
from spec import *  # noqa: F401,F403
from spec import Sphere, Silhouette
from series3 import fw_base, fw_block, FW_DECK, FW_CUP, ring_part, tri

# ---------------------------------------------------------------------------------------
# Attack wheels. Angles CCW. CAUTION (Rev 3.4, lesson 64): right spin turns CLOCKWISE seen from
# above (spec.py, and the game: physics edgeAt and render spinAngle), so the rim moves toward -a
# and a leading face is on the LOW-angle side. These four drafts were drawn as if the rim moved
# toward +a: their sheer faces (high-angle ends) trail. Mirror them (y -> -y) before they go in.
# Each block: a long back rising into a head, then a sheer face and an open gap in front of it.
# ---------------------------------------------------------------------------------------

def per_d(a, c, period):
    """degrees past the block's start c, in 0..period"""
    return (a - c) % period

def atk_block(label, c, span, out, zb, ramp=None, rin=18.75, ridge=1.3, ch_out=1.3):
    """A rim block from a = c to c + span: out(d), top zb(d) (d = a - c) roofed and chamfered;
    ramp = (rise, d0, d1): the underside lifts toward the face, an upward scoop (upper attack)."""
    def z1(a, r):
        d = a - c; ro = out(d)
        mid, hw = (rin + ro) / 2, max(0.2, (ro - rin) / 2)
        return max(FW_DECK - 0.3, zb(d) - ridge * min(1.0, abs(r - mid) / hw) - ch_out * lin(ro - 1.3, ro, r) - 0.8 * (1 - lin(rin, rin + 0.9, r)))
    def z0(a, r):
        d = a - c; ro = out(d)
        z = min(FW_DECK - 0.6, 0.8 * lin(ro - 1.1, ro, r))
        if ramp:
            rise, d0, d1 = ramp
            z = max(z, rise * lin(d0, d1, d) ** 1.3 * lin(rin + 1.2, rin + 3.0, r))
        return min(z, z1(a, r) - 1.6)
    ztext = f'ramp: underside rising {ramp[0]:g} over d {ramp[1]:g}..{ramp[2]:g} (upward scoop)' if ramp else 'underside chamfer 0.8 at the outer edge'
    return add(Polar(label, c, c + span, rin, Fn('outline out(d)', lambda a: out(a - c)), Fn(ztext, z0, 'ar'),
                     Fn(f'zb(d) roofed ({ridge:g}) and chamfered', z1, 'ar'), step=0.4))

def grooves(label, c, ds, z_of, r0=21.0, r1=25.3, w=0.8, depth=0.7):
    return [cut(Polar(f'{label} {i + 1} at {c + d:g}', c + d - w / 2, c + d + w / 2, r0, r1, Fn(f'top - {depth:g}', lambda a, r, d=d: z_of(d) - depth - 1.3, 'ar'), 40.0, step=0.4))
            for i, d in enumerate(ds)]

def single_r(id, name, R, ops, height, summary, doc, notes=()):
    """spec.single, mirrored for right spin (lesson 64): drawn with the rim moving toward +a, then
    mirrored (y -> -y), so on the built wheel the sheer faces lead when it turns clockwise."""
    p = Part('wheel', f'{name} fusion wheel', 'zamak', ops, mirror=True, obj='Wheel')
    return Assembly(id, name, 'single', {'wheel': p}, [Mode('as_built', 'As built', {'wheel': Place()}, height, '')], spin=1,
                    summary=summary, doc=doc, notes=['Mirrored for right spin (y -> -y): the sheer faces lead.'] + list(notes))

# ---- Talon: three hooked claws --------------------------------------------------------
def talon_out(d):
    if d <= 84: return 21.4 + 3.6 * (d / 84) ** 1.3
    if d <= 88: return 25.0
    return 25.0 - 5.0 * lin(88, 91.5, d)

def talon_top(d):
    return 6.5 + 4.6 * min(1.0, d / 86) ** 1.25

def talon():
    R, H = 25.0, 11.1
    ops = fw_base('Talon', [(c + 106, 13) for c in (0, 120, 240)])
    for c in (0, 120, 240):
        ops.append(atk_block(f'Claw from {c}: a long back sweeping out and up into a hooked claw, sheer face at {c + 88:g}..{c + 91.5:g}', c, 91.5, talon_out, talon_top, ramp=(2.6, 72, 91.5)))
        # the hook: the claw's top curls forward over its face
        ops.append(add(local_poly(f'Hook curling over the face at {c + 88:g}', c + 88.6, [(22.6, -0.9), (24.9, -0.9), (24.9, 0.45), (23.6, 1.15), (22.6, 0.6)], 9.1, 11.1)))
        ops += grooves('Knuckle groove', c, (58, 66, 74), talon_top)
    return single_r('talon', 'Talon', R, ops, H, 'Attack: three hooked claws, each a long back sweeping out and up into a claw whose top curls forward over a sheer face, its underside scooped upward. Open gaps in front of the claws.',
                  {'diameter': 50.0, 'height': H, 'game_weight': 44, 'upper': 0.4},
                  ['Each face drops 4.8 mm in 3.5 deg (about 76 deg to the rim): the other rim meets a head, not a slope.',
                   'The underside rises 2.6 mm over the last 20 deg before each face: the faces sweep slightly up (upper 0.4).'])

# ---- Strix: three owl heads on long curved backs -------------------------------------
def strix_out(d):
    if d <= 76: return 21.4 + 2.2 * (d / 76) ** 1.2
    if d <= 95: return 23.6 + 1.4 * sin(pi / 2 * min(1.0, (d - 76) / 10))
    return 25.0 - 4.8 * lin(95, 98.5, d)

def strix_top(d):
    return 7.1 + 1.4 * min(1.0, d / 76) + 3.2 * ss(76, 86, d)

def strix():
    R, H = 25.0, 12.7
    ops = fw_base('Strix', [(c + 110, 9) for c in (0, 120, 240)])
    for c in (0, 120, 240):
        ops.append(atk_block(f'Owl head and back from {c}: the back curves out over 76 deg, the head bulges to the rim, sheer face at {c + 95:g}', c, 98.5, strix_out, strix_top, ramp=(3.4, 80, 98.5), ridge=1.0))
        ops.append(cut(stadium(f'Slot along the back at {c + 40:g}', 21.6, c + 40, 7.0, 1.0, 90, -0.1, 12.0)))
        # the face: two ear tufts standing up at the front corners, two eyes, a beak between
        ops.append(add(local_poly(f'Ear tuft (outer) at {c + 92:g}', c + 92, [(23.0, -1.0), (24.6, -0.2), (24.0, 1.0)], 10.7, 12.7)))
        ops.append(add(local_poly(f'Ear tuft (inner) at {c + 92:g}', c + 92, [(20.6, -1.0), (22.2, -0.2), (21.6, 1.0)], 10.7, 12.7)))
        for rr in (21.6, 23.6):
            a_e = radians(c + 88)
            ops.append(cut(cyl(f'Eye at r {rr:g}, {c + 88:g}', rr, c + 88, 0.9, 11.0, 12.1)))
            ops.append(add(Sphere(f'Pupil at r {rr:g}', (rr * cos(a_e), rr * sin(a_e), 10.7), 0.55)))
        ops.append(add(local_poly(f'Beak at {c + 93:g}', c + 93.2, [(22.0, -0.5), (23.4, -0.5), (22.7, 0.9)], 10.5, 12.0)))
    return single_r('strix', 'Strix', R, ops, H, 'Attack: three owl heads at the front of long curved backs, open gaps before them. Each head has two ear tufts, two eyes and a beak on top; its face is sheer and its underside scoops upward.',
                  {'diameter': 50.0, 'height': H, 'game_weight': 46, 'upper': 0.5},
                  ['The backs stay low (4.4 to 6.2) and slotted; the heads stand 10.4, so the weight that hits sits in the heads.',
                   'Underside rising 3.4 mm into each face (upper 0.5): from a low track it gets under the other top.'])

# ---- Hornet: twelve stingers on a striped band ----------------------------------------
def hornet_out(d):
    if d <= 18: return 22.3 + 2.7 * (d / 18) ** 1.3
    if d <= 19: return 25.0
    if d <= 21: return 25.0 - 2.7 * lin(19, 21, d)
    return 22.3

def hornet_top(d):
    return 6.3 + 3.4 * lin(0, 19, d) ** 1.2 if d <= 21 else 6.3

def hornet():
    R, H = 25.0, 9.7
    ops = fw_base('Hornet', [(c, 16) for c in range(30, 390, 60)])
    ops.append(add(Polar('Striped band round the cup', 0, 360, 19.9, 22.6, Fn('0.7*lin(21.6, 22.6, r)', lambda a, r: 0.7 * lin(21.6, 22.6, r), 'ar'),
                         Fn('6.0 - 0.9*lin(21.6, 22.6, r)', lambda a, r: 6.0 - 0.9 * lin(21.6, 22.6, r), 'ar'), step=1.0)))
    ops += [cut(ring(f'Stripe {i + 1}', r0, r0 + 0.35, 5.5, 6.2)) for i, r0 in enumerate((20.5, 21.2))]
    for k in range(12):
        c = 30 * k
        ops.append(atk_block(f'Stinger at {c + 19:g}: rises over 18 deg to a point, sheer 2 deg face', c, 21, hornet_out, hornet_top, rin=22.0, ridge=0.8, ch_out=0.9, ramp=(1.6, 10, 21)))
    return single_r('hornet', 'Hornet', R, ops, H, 'Barrage attack: twelve short stingers on a striped band, each rising to a point with a sheer face and an underside that slopes up: rapid small hits that grind spin away.',
                  {'diameter': 50.0, 'height': H, 'game_weight': 42, 'upper': 0.3},
                  ['Twelve faces 2.7 mm deep: many small touches (barrage), none deep enough to recoil hard.'])

# ---- Arbalest: four arrowheads, sheer flat faces, built to recoil ---------------------
def arb_out(d):
    if d < 8: return 21.0
    if d <= 30: return 21.6 + 3.4 * sin(pi / 2 * (d - 8) / 22)
    if d <= 70: return 25.0
    if d <= 72.5: return 25.0 - 4.8 * lin(70, 72.5, d)
    return 20.2

def arb_top(d):
    return 5.4 + 4.2 * lin(8, 70, d) ** 0.8

def arbalest():
    R, H = 25.0, 9.6
    ops = fw_base('Arbalest', [(c + 82, 9) for c in (0, 90, 180, 270)])
    for c in (0, 90, 180, 270):
        ops.append(atk_block(f'Arrowhead at {c}: shoulders 8..30 deg, broad flat rim 30..70, flat sheer face {c + 70:g}..{c + 72.5:g}', c + 8, 64.5, lambda d, c=c: arb_out(d + 8), lambda d: arb_top(d + 8), ridge=1.8, ch_out=1.0))
        # the arrow's point: a raised chevron on top, pointing into the spin
        ops.append(add(local_poly(f'Arrow chevron at {c + 60:g}', c + 60, [(21.6, -4.6), (23.0, 1.4), (24.3, -4.6), (23.5, -4.6), (23.0, -1.6), (22.4, -4.6)], 7.6, 9.6)))
        # fletching: three slanted grooves near the tail
        for j, d in enumerate((22, 28, 34)):
            ops.append(cut(stadium(f'Fletching groove {j + 1} at {c + d:g}', 23.2, c + d, 3.6, 0.6, 50, 7.2, 12.0)))
    return single_r('arbalest', 'Arbalest', R, ops, H, 'Recoil smash attack: four heavy arrowheads, each a broad flat rim ending in a flat, square, sheer face with nothing to slide on. Every hit lands square: it throws the other top hard and is thrown hard itself.',
                  {'diameter': 50.0, 'height': H, 'game_weight': 46, 'recoil': 1.0},
                  ['Flat sheer faces 4.8 mm deep and 8 mm tall, square to the rim: no ramp (upper 0), so all of a hit goes sideways.',
                   'Heavy (48 g), so it survives its own recoil more often than a light wheel would; still the easiest attacker to knock out with a well-placed defender.'])

# ---------------------------------------------------------------------------------------
# Energy rings, sculpted: a face at 90 deg, built up in relief (a head plate, brow, eyes,
# muzzle), and the theme carried round the ring (horns, scales, locks). Every feature stays
# inside r 18.6, so the ring still nests in any wheel's cup (inside 18.7).
# ---------------------------------------------------------------------------------------
def at(a_deg, x, y):
    """a point given radially x out and y across, in the frame of angle a_deg"""
    a = radians(a_deg); return (x * cos(a) - y * sin(a), x * sin(a) + y * cos(a))

def horn(label, a0, a1, r0, r1, w0, z_root, z_tip, lift=1.0, step=0.5):
    """A horn lying along the ring from a0 (root) to a1 (tip), either way round: its centre line
    drifts from r0 to r1, its width tapers from w0 to a point, and it rises from z_root to z_tip
    (its underside lifting off the ring toward the tip by `lift`)."""
    lo, hi = min(a0, a1), max(a0, a1)
    t = lambda a: abs(a - a0) / abs(a1 - a0)
    rc = lambda a: r0 + (r1 - r0) * t(a) ** 1.4
    hw = lambda a: 0.12 + w0 / 2 * (1 - t(a)) ** 0.75
    return add(Polar(label, lo, hi, Fn(f'centre {r0:g}->{r1:g} minus half-width {w0 / 2:g}->0', lambda a: rc(a) - hw(a)), Fn('centre plus half-width', lambda a: rc(a) + hw(a)),
                     Fn(f'underside lifting {lift:g} toward the tip', lambda a, r: z_root - 1.4 + lift * t(a) ** 1.5, 'ar'),
                     Fn(f'{z_root:g} rising to {z_tip:g}, rounded across', lambda a, r: z_root + (z_tip - z_root) * t(a) ** 1.2 - 0.6 * min(1.0, abs(r - rc(a)) / hw(a)) ** 2, 'ar'), step=step))

def tube(label, a_deg, pts, r0, r1, seg=20):
    """A tapered horn in 3D: a chain of balls along a smooth path through pts (x out along a_deg,
    y across, z up), their radius tapering from r0 at the root to r1 at the tip."""
    def cr(p0, p1, p2, p3, t):
        return tuple(0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t ** 3) for a, b, c, d in zip(p0, p1, p2, p3))
    P = [pts[0]] + list(pts) + [pts[-1]]
    path = [cr(P[i], P[i + 1], P[i + 2], P[i + 3], j / 8) for i in range(len(pts) - 1) for j in range(8)] + [pts[-1]]
    L = [0.0]
    for q0, q1 in zip(path, path[1:]):
        L.append(L[-1] + sqrt(sum((u - v) ** 2 for u, v in zip(q0, q1))))
    ops, s_ = [], 0.0
    while s_ <= L[-1] + 1e-6:
        i = max(0, min(len(L) - 2, next((k for k in range(len(L) - 1) if L[k + 1] >= s_), len(L) - 2)))
        f = (s_ - L[i]) / max(1e-9, L[i + 1] - L[i]); q = [u + (v - u) * f for u, v in zip(path[i], path[i + 1])]
        rad = r0 + (r1 - r0) * (s_ / L[-1]) ** 0.9
        x, y = at(a_deg, q[0], q[1])
        ops.append(add(Sphere(f'{label}: ball at {s_:.1f} of {L[-1]:.1f} mm, r {rad:.2f}', (x, y, q[2]), rad, seg)))
        s_ += max(0.18, 0.45 * rad)
    return ops

def scale(label, c, half, r0, h, z0, lift):
    """One scale: rounded outward, rising toward its edge so the next row seems to tuck under it."""
    return add(Polar(label, c - half, c + half, r0, Fn('r0 + h*sqrt(1 - ((a - c)/half)^2)', lambda a: r0 + h * sqrt(max(0.02, 1 - ((a - c) / half) ** 2))),
                     z0, Fn(f'{z0 + 0.3:g} + {lift:g}*(r - r0)/h', lambda a, r: z0 + 0.3 + lift * (r - r0) / h, 'ar'), step=0.5))

def eyes(a, r, across, z, size, label='Eye'):
    ops = []
    for s in (-1, 1):
        x, y = at(a, r, s * across)
        ops.append(cut(Prism(f'{label} socket {"left" if s < 0 else "right"}', [(x + size * 1.3 * cos(2 * pi * i / 20), y + size * 1.3 * sin(2 * pi * i / 20)) for i in range(20)], z - 0.5, z + 2.0)))
        ops.append(add(Sphere(f'{label} {"left" if s < 0 else "right"}', (x, y, z - 0.2), size)))
    return ops

def mirror_poly(a, pts):
    """a polygon given for the left half (y <= 0), mirrored to the right: (x, y) in the frame of a"""
    return pts + [(x, -y) for x, y in reversed(pts)]

def ring_sculpt(id, name, mat, out, T, extras, summary, theme, H, spin=1, holes=3, hole_a0=60.0):
    asm = ring_part(id, name, mat, out, T, extras, summary, spin=spin, holes=holes, hole_a0=hole_a0, theme=theme)
    asm.modes[0].height = H   # the sculpted features stand above the ring's face
    return asm

# ---- Energy rings traced from the owner's reference sheet --------------------------------
# reference/rings/er_master_10.webp: ten rings drawn by the owner. tools/trace_rings.py traces each
# one's outline, drawn lines and second-colour inlays (reference/rings/trace_<id>.json, mm, scaled to
# the diameter the sheet gives); every ring is built on the same hub the sheet draws: a bore with two
# keys, a hub annulus, and two windows left and right bridged above and below. The creature is the
# ring: its outline is the traced one, its lines are cut 0.45 into the face, its inlays are a second
# colour set flush. Nothing stands proud of the ring.
import json as _json, os as _os
from shapely.geometry import Polygon as _Poly, Point as _Pt
from shapely.geometry.polygon import orient as _orient

REF_RINGS = _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), 'reference', 'rings')
HUB_BORE = 5.3          # the bore, as the sheet draws it (14.2 less the keys' depth, read at 5.3)
HUB_WIN = (8.1, 10.6)   # the two windows' inner and outer radius
HUB_WIN_SPAN = 96.0     # each window's span, centred on 0 and 180
KEY_W, KEY_R = 2.4, 6.5 # the bore's two keys (at 90 and 270): width, and how far out they reach
RELIEF = [(0.0, 0.7), (0.06, 0.42), (0.2, 0.2), (0.38, 0.06), (0.6, 0.0)]  # (inset from lines and edge, depth below the top)

def _loops(g):
    """shapely polygon(s) -> list of Silhouette loop lists (outside CCW, holes CW). Pinch points
    (a hole touching the outside, two pieces meeting at a corner) are split apart and slivers
    dropped, so every loop set meshes watertight."""
    gs = list(g.geoms) if hasattr(g, 'geoms') else [g]
    out = []
    for p in gs:
        if p.is_empty or p.geom_type != 'Polygon' or p.area < 0.02: continue
        q = p.buffer(-0.02, 2).buffer(0.02, 2)
        for r in (list(q.geoms) if hasattr(q, 'geoms') else [q]):
            if r.is_empty or r.geom_type != 'Polygon' or r.area < 0.02: continue
            r = _Poly(r.exterior, [h for h in r.interiors if _Poly(h).area > 0.03]).simplify(0.01, preserve_topology=True)
            if r.is_empty or not r.is_valid: continue
            r = _orient(r, 1.0)
            def clean(coords):
                pts = []
                for c in coords[:-1]:
                    if not pts or (abs(c[0] - pts[-1][0]) > 1e-4 or abs(c[1] - pts[-1][1]) > 1e-4): pts.append((c[0], c[1]))
                return pts
            out.append([clean(r.exterior.coords)] + [clean(h.coords) for h in r.interiors])
    return out

def _mp(polys):
    from shapely.ops import unary_union
    return unary_union([_Poly(pl[0], pl[1:]).buffer(0) for pl in polys]) if polys else _Poly()

def hub_window(c):
    """one hub window: an annular sector, its corners rounded 0.5"""
    a0, a1 = radians(c - HUB_WIN_SPAN / 2), radians(c + HUB_WIN_SPAN / 2)
    n = 48
    pts = [(HUB_WIN[1] * cos(a0 + (a1 - a0) * i / n), HUB_WIN[1] * sin(a0 + (a1 - a0) * i / n)) for i in range(n + 1)]
    pts += [(HUB_WIN[0] * cos(a1 - (a1 - a0) * i / n), HUB_WIN[0] * sin(a1 - (a1 - a0) * i / n)) for i in range(n + 1)]
    return _Poly(pts).buffer(-0.5, 16).buffer(0.5, 16)

def ring_traced(id, name, mat, summary, theme, spin=1, inlay_mat=None, rot=0.0):
    t = _json.load(open(_os.path.join(REF_RINGS, f'trace_{id}.json')))
    T = t['thickness']
    body = _mp(t['body'])
    if rot:
        from shapely import affinity
        body = affinity.rotate(body, rot, origin=(0, 0))
    hub = _Pt(0, 0).buffer(HUB_BORE, 96)
    keys = _Poly([(-KEY_W / 2, 0), (KEY_W / 2, 0), (KEY_W / 2, KEY_R), (-KEY_W / 2, KEY_R)])
    keys = keys.union(_Poly([(x, -y) for x, y in keys.exterior.coords]))
    bore = hub.union(keys)
    face = body.difference(bore)
    lines = _mp(t['grooves'])
    inl = _mp(t['inlays']).intersection(face.buffer(-0.5))
    if rot:
        from shapely import affinity
        lines = affinity.rotate(lines, rot, origin=(0, 0)); inl = affinity.rotate(inl, rot, origin=(0, 0))
    # relief: each region between the drawn lines is domed, stepping down to the lines and the
    # edge, so a drawn line is a valley between two rounded forms, as the sheet shades them
    cells = face.difference(lines.buffer(0.06, 6))
    ops = [add(Revolve('Boss into the wheel bore (dia 21.6)', [(HUB_BORE, 0.0), (10.8, 0.0), (10.8, 1.7), (HUB_BORE, 1.7)])),
           add(Silhouette('Ring body: the traced outline', _loops(face)[0], 1.6, T - RELIEF[0][1]))]
    for j, (inset, dz) in enumerate(RELIEF[1:]):
        for k, L in enumerate(_loops(cells.buffer(-inset, 6))):
            ops.append(add(Silhouette(f'Relief step {j + 1}, {inset:g} in from the lines ({k + 1})', L, T - RELIEF[j][1] - 0.05, T - dz)))
    ops += [cut(Prism('Bore keys', [(-KEY_W / 2, -KEY_R), (KEY_W / 2, -KEY_R), (KEY_W / 2, KEY_R), (-KEY_W / 2, KEY_R)], -0.1, T + 0.1)),
            cut(Revolve('Hub face, 0.3 below the creature', [(0.0, T - 0.3), (HUB_WIN[1], T - 0.3), (HUB_WIN[1], T + 0.1), (0.0, T + 0.1)])),
            cut(ring('Line round the hub annulus', HUB_WIN[0] - 0.95, HUB_WIN[0] - 0.75, T - 0.6, T + 0.1))]
    ops += [cut(Silhouette(f'Hub window at {c}', _loops(hub_window(c))[0], -0.1, T + 0.1)) for c in (0, 180)]
    parts = {}
    if inlay_mat and not inl.is_empty:
        for k, L in enumerate(_loops(inl)):
            ops.append(cut(Silhouette(f'Inlay seat {k + 1}', L, T - 0.4, T + 0.1)))
        on = _mp(t.get('inlay_grooves', []))
        if rot:
            from shapely import affinity
            on = affinity.rotate(on, rot, origin=(0, 0))
        iops = [add(Silhouette(f'Inlay {k + 1}', L, T - 0.4, T)) for k, L in enumerate(_loops(inl))]
        iops += [cut(Silhouette(f'Line drawn over the inlay {k + 1}', L, T - 0.25, T + 0.1)) for k, L in enumerate(_loops(on.intersection(inl)))]
        parts['inlay'] = Part('inlay', f'{name} inlay', inlay_mat, iops, bevel=0.05, obj='Inlay')
    parts = {'ring': Part('ring', f'{name} energy ring', mat, ops, bevel=0.12, obj='Ring'), **parts}
    return Assembly(id, name, 'ring', parts, [Mode('as_built', 'As built', {k: Place() for k in parts}, T, '')], spin=spin, summary=summary, sheet_r=20.5,
                    doc={'theme': theme, 'thickness': T, 'source': 'traced from reference/rings/er_master_10.webp'},
                    notes=['Outline, lines and inlays traced from the owner\'s reference sheet (tools/trace_rings.py).'] + (['Left spin: drawn as it turns, not mirrored.'] if spin < 0 else []))

def traced_rings():
    return [
        ring_traced('er_narwhal', 'Narwhal', 'pc_cyan', 'Attack: a unicorn horn at the crown, four swept blades round the rim with violet edges.', 'unicorn horn', inlay_mat='pc_violet'),
        ring_traced('er_plume', 'Plume', 'pc_sapphire', 'Stamina: a sweep of feathered wings, each feather drawn in.', 'feathered wing'),
        ring_traced('er_mane', 'Mane', 'pc_emerald', 'Defense: twelve mane blocks round the hub, each with a gold inlaid panel.', 'lion mane', inlay_mat='pc_amber'),
        ring_traced('er_wyrmscale', 'Wyrmscale', 'pc_violet', 'Left spin: a coiled dragon whose body is the ring, a braid of scales down its back, head at the crown and tail below.', 'coiled dragon', spin=-1, inlay_mat='pc_orange'),
        ring_traced('er_rampage', 'Rampage', 'pc_crimson', 'Heavy smash: a charging bull. Two great horns sweep out and up from the crown, two more curl down to the base; the face at the crown.', 'bull horns'),
        ring_traced('er_aquila', 'Aquila', 'pc_amber', 'Aero stamina: an eagle at the crown, wings swept round both sides, tail feathers at the base.', 'soaring eagle'),
        ring_traced('er_warden', 'Warden', 'pc_orange', 'Barrage: three hound heads on a chain that runs round the ring.', 'three heads on a chain'),
        ring_traced('er_tide', 'Tide', 'pc_aqua', 'Wave defense: braided waves flowing round the ring, crests curling over.', 'flowing waves'),
        ring_traced('er_swanwing', 'Swanwing', 'pc_ice', 'Deflection: a swan, its neck curled at the crown, its wings swept round the ring.', 'swan wing'),
        ring_traced('er_nova', 'Nova', 'pc_smoke', 'Ultra stamina: a plain heavy ring, a gold star at each quarter and an orbit line round it.', 'celestial ring', inlay_mat='pc_amber'),
    ]

# ---- Bulwark 4D: three square teeth on the core, three fanged blocks on a frame worn either way up ----
# Drawn from the game's own outlines (src/shapes.js teethCore and fangFrame, wheels.js bulwark4d):
# both modes turn the frame 30 deg (a quarter of a 120 deg segment); Defense turns it over too. The
# frame seats on three pegs through three plain holes, so it sits at the same height either way up.
def P_teethCore(u):
    return 0.72 + 0.23 * ss(0.25, 0.3, u) * (1 - ss(0.7, 0.75, u))

def P_fangFrame(u):
    v = (u + 0.25) % 1
    return 0.72 + 0.28 * ss(0.1, 0.3, v) * (1 - ss(0.82, 0.86, v))

def bulwark():
    R, DECK, T = 25.0, 6.4, 6.0
    PEG_R, PEG_H = 16.4, 2.2
    PEGS = (30, 150, 270)          # = the frame's holes (0, 120, 240) turned 30 deg, either way up
    core_out = Fn('25.0 * teethCore(frac(a/120)); teethCore(u) = 0.72 + 0.23*smoothstep(0.25, 0.3, u)*(1 - smoothstep(0.7, 0.75, u))  [shapes.js]',
                  lambda a: R * P_teethCore(frac(a / 120)))
    core_ops = [add(hub_collar(DECK + 2.6)),
                add(Polar('Core: deck and three square teeth (full height)', 0, 360, 11.2, core_out, 0.0, DECK, step=0.25)),
                underside('under the deck', 14.2, 17.4, 2.6)]
    for s in (0, 120, 240):
        core_ops.append(cut(Polar(f'Tooth underside hollow at {s + 60}', s + 36, s + 84, 19.4, Fn('tooth outline - 1.8', lambda a: core_out(a) - 1.8), -0.1, 3.4)))
        core_ops.append(cut(Polar(f'Valley window at {s}', s - 22, s + 22, 14.8, 17.0, -0.1, DECK + 0.1)))
    core_ops += [add(cyl(f'Peg at {a} (dia 3.0, {PEG_H} tall)', PEG_R, a, 1.5, DECK - 0.1, DECK + PEG_H)) for a in PEGS]
    core_ops.append(cut(tri_mark('Index arrow (core 30 deg)', 30, 19.2, 21.6, 1.0, DECK - 0.4, DECK + 0.1)))
    core = Part('core', 'Bulwark 4D core: deck with three square teeth and three pegs', 'zamak', core_ops, obj='Core')

    frame_out = Fn('25.0 * fangFrame(frac(a/120)); fangFrame(u): v = (u + 0.25) mod 1; 0.72 + 0.28*smoothstep(0.1, 0.3, v)*(1 - smoothstep(0.82, 0.86, v))  [shapes.js]: a ramp, a flat top, a sheer fang',
                   lambda a: R * P_fangFrame(frac(a / 120)))
    frame_ops = [add(ring('Frame ring', FRAME_IN, 19.0, 0.0, 3.4)),
                 add(Polar('Three fanged blocks (ramp, flat top, sheer fang)', 0, 360, 18.4, frame_out, 0.0, T, step=0.25))]
    for s in (0, 120, 240):
        frame_ops.append(add(cyl(f'Socket boss at {s} (full height, so it seats either way up)', PEG_R, s, 2.8, 0.0, T)))
        frame_ops.append(cut(cyl(f'Peg hole at {s} (through, dia 3.2)', PEG_R, s, 1.6, -0.1, T + 0.1)))
        # the fang's underside scoop: as built (Counter) it is underneath, ahead of the sheer face
        frame_ops.append(scoop(f'fang {s + 70:g}', s + 38, s + 72, 19.5, frame_out, 2.4, lead=s + 71))
        frame_ops.append(cut(Polar(f'Block hollow at {s + 25:g} (from the top)', s + 2, s + 52, 19.6, Fn('block outline - 1.8', lambda a: frame_out(a) - 1.8), T - 2.6, T + 0.1)))
    frame_ops.append(cut(tri_mark('Index arrow (frame 0 deg)', 0, 21.0, 23.4, 1.0, T - 0.5, T + 0.1)))
    frame = Part('frame', 'Bulwark 4D frame: three fanged blocks on a ring, worn either way up', 'zamak_frame', frame_ops, obj='Frame')
    modes = [
        Mode('defense', 'Defense (frame turned over, 30 deg)', {'core': Place(), 'frame': Place(rot=30, flip=True, z=DECK)}, DECK + T,
             'Turned over, the frame\'s blocks fill the gaps between the core\'s teeth, their ramps leading: a near-round wall that smash attacks slide off.'),
        Mode('counter', 'Counter (frame as built, 30 deg)', {'core': Place(), 'frame': Place(rot=30, z=DECK)}, DECK + T,
             'As built, the blocks sit over the teeth with their sheer fangs bared and scooped underneath: gaps to strike back from, and a ramp to lift a taller top.'),
    ]
    return Assembly('bulwark4d', 'Bulwark 4D', '4d', {'core': core, 'frame': frame}, modes, spin=1,
        summary='Reversible 4D wheel (as in the game): a core of three square teeth and a frame of three fanged blocks, worn either way up on three pegs.',
        doc={'diameter': 50.0, 'heights': {'defense': DECK + T, 'counter': DECK + T}},
        game={'id': 'bulwark4d', 'radius': 0.58, 'core': 'teethCore', 'frame': 'fangFrame', 'turns': {'defense': '0.25, flipped', 'counter': '0.25'}},
        index=[('Core teeth', [60, 180, 300]), ('Core pegs', list(PEGS)), ('Frame peg holes (frame 0 deg)', [0, 120, 240])],
        notes=['The holes at 0, 120 and 240 deg map onto themselves when the frame is turned over, so turned 30 deg either way up they drop over the same three pegs, and it sits at the same height.',
               'Outlines are the game\'s own (src/shapes.js teethCore and fangFrame), so the model fights the way it looks.'])

# =======================================================================================
# Rev 3.2: the nested-ring construction, measured from the owner's reference wheel (an STL,
# not kept here) and photos. A thin deck the ring rests on, flush with the hub; a cup wall the
# ring sinks about 6 mm into, its top just below the ring's; blades outside the wall whose tops
# fall away from the wall and whose undersides rise toward the rim (the reference: deck 0.6,
# wall 5.5, blade 6.5 at the root to 4 at the tip, underside 0.3 rising to 2.4, at 38 mm).
# Surfaces are sculpted (height a function of angle and radius) and finely meshed.
# =======================================================================================
from math import degrees, asin
NB = BORE_R
CUP0 = 18.7            # the ring's outline stays inside r 18.6

def pslot(label, c, r0, r1, half, z0, z1, step=0.4):
    """A window along an arc, round at both ends: r0..r1, centred at c, +-half deg."""
    rc, hw = (r0 + r1) / 2, (r1 - r0) / 2
    e = degrees(hw / rc)
    def w(a):
        d = max(0.0, abs(a - c) - (half - e))
        return max(0.04, hw * sqrt(max(0.0, 1 - (d / e) ** 2)))
    return Polar(label, c - half, c + half, Fn(f'{rc:g} - w(a): round-ended, {r1 - r0:g} wide', lambda a: rc - w(a)),
                 Fn(f'{rc:g} + w(a)', lambda a: rc + w(a)), z0, z1, step=step)

def disc_polar(label, D, c, rho, z0, z1, rmin=None, step=0.25, rows=None):
    """A round shape, centre D mm out at angle c, radius rho, as a polar solid (so its top
    and bottom can be sculpted as functions of angle and radius)."""
    hs = degrees(asin(min(0.999, rho / D))) - 0.02
    def half(a):
        p = D * sin(radians(a - c))
        return sqrt(max(0.0, rho * rho - p * p))
    def rin(a):
        v = D * cos(radians(a - c)) - half(a)
        return max(rmin, v) if rmin is not None else v
    def rout(a):
        return max(D * cos(radians(a - c)) + half(a), rin(a) + 0.02)
    return Polar(label, c - hs, c + hs, Fn(f'circle ({D:g} mm out at {c:g} deg, radius {rho:g}): near side' + (f', not inside {rmin:g}' if rmin else ''), rin),
                 Fn('circle: far side', rout), z0, z1, step=step, rows=rows)

def dist_to(D, c):
    cx, cy = D * cos(radians(c)), D * sin(radians(c))
    return lambda a, r: sqrt((r * cos(radians(a)) - cx) ** 2 + (r * sin(radians(a)) - cy) ** 2)

def nest_deck(label, deck, r_out, windows=6, rot=30.0, win=(13.9, 17.9), half=16.0):
    """Hub and deck in one plate, flush on top: the ring rests on it, its hub boss drops into
    the 22 mm bore. Round-ended windows in a star round the bore; an engraved hub line."""
    ops = [add(Revolve(f'{label} hub and deck plate (the ring rests on it, Z {deck:g})',
                       [(NB, 0.5), (NB + 0.5, 0.0), (r_out - 0.6, 0.0), (r_out, 0.6), (r_out, deck), (NB + 0.5, deck), (NB, deck - 0.5)])),
           cut(ring(f'{label} engraved hub line (r 13.4..13.8, 0.3 deep)', 13.4, 13.8, deck - 0.3, deck + 0.1))]
    ops += [cut(pslot(f'{label} deck window at {rot + 360 / windows * k:g}', rot + 360 / windows * k, win[0], win[1], half, -0.1, deck + 0.1)) for k in range(windows)]
    return ops

def cup_wall(label, r0, r1, z0, z1, groove=True):
    """The wall the ring sinks into: both top edges chamfered, an engraved line round its top."""
    ops = [add(Revolve(label, [(r0, z0), (r1, z0), (r1, z1 - 0.6), (r1 - 0.6, z1), (r0 + 0.5, z1), (r0, z1 - 0.5)]))]
    if groove:
        m = (r0 + r1) / 2 + 0.1
        ops.append(cut(ring(f'{label}: engraved line round its top', m - 0.18, m + 0.18, z1 - 0.3, z1 + 0.1)))
    return ops

def blade(label, a0, a1, r_in, out, top, bot, rows=22):
    return add(Polar(label, a0, a1, r_in, out, bot, top, step=0.25, rows=[i / rows for i in range(rows + 1)]))

def groove_along(label, a0, a1, rline, top, depth=0.35, w=0.45):
    """An engraved line following the curve r = rline(a) over a sculpted top."""
    return cut(Polar(label, a0, a1, rline, Fn(f'line + {w:g}', lambda a: rline(a) + w), Fn(f'top - {depth:g}', lambda a, r: top(a, r) - depth, 'ar'),
                     Fn('top + 0.2', lambda a, r: top(a, r) + 0.2, 'ar'), step=0.25, rows=[0.0, 0.5, 1.0]))

def ring_seat_clear(deck, top):
    """Keeps the cup empty above the deck: nothing may stand where the ring goes."""
    return cut(ring('The cup: clear above the deck, inside r 18.7', NB - 0.2, CUP0, deck, top + 1.0))

def lean(label, a_t, w, r0, r1, f0, s, top, bot, rows=18, step=0.25, op=add):
    """A slab between two parallel leaning edges: at radius r (r0..r1) it spans angles
    a_t + f(r) .. a_t + w + f(r), f(r) = f0 + s*(r - r0) deg. Its top and bottom are given in
    terms of u (0 at the trailing edge, 1 at the leading edge) and r."""
    s = s if abs(s) > 1e-6 else 1e-6
    def span(a):
        lo, hi = (a - a_t - w - f0) / s, (a - a_t - f0) / s
        if s < 0: lo, hi = hi, lo
        ri, ro = max(r0, r0 + lo), min(r1, r0 + hi)
        return ri, max(ro, ri + 0.02)
    fs = (f0, f0 + s * (r1 - r0))
    U = lambda a, r: (a - a_t - (f0 + s * (r - r0))) / w
    return op(Polar(label, a_t + min(fs) + 0.01, a_t + w + max(fs) - 0.01,
                    Fn(f'leaning edges: a = {a_t:g} + {f0:g} + {s:g}*(r - {r0:g}) and {w:g} deg ahead; r {r0:g}..{r1:g}', lambda a: span(a)[0]),
                    Fn('the far side of the slab', lambda a: span(a)[1]),
                    Fn('bottom(u, r)', lambda a, r: bot(U(a, r), r), 'ar'), Fn('top(u, r), u = 0 trailing edge .. 1 leading edge', lambda a, r: top(U(a, r), r), 'ar'),
                    step=step, rows=[i / rows for i in range(rows + 1)]))

def bent(label, a_t, w, segs, top, bot, op=add, rref=20.0, rows=18):
    """A slab bent at the joins of `segs` [(r0, r1, slope), ...]: its edges lean by each slope
    in turn, so it hooks (slopes of one sign) or zigzags (alternating). The lean is counted
    from r = rref, so slabs that start at different radii still run parallel."""
    out, f = [], segs[0][2] * (segs[0][0] - rref)
    for i, (r0, r1, s) in enumerate(segs):
        out.append(lean(f'{label}, part {i + 1}', a_t, w, r0 - (0.05 if i else 0), r1, f - (0.05 * s if i else 0), s, top, bot, rows=rows, op=op))
        f += s * (r1 - r0)
    return out

def roof(root, tip, r0, R, ridge=0.5, fall=1.2, lead_ch=0.9, trail_ch=0.6):
    """A faceted blade top: root..tip along the radius, a ridge at u = ridge falling `fall` to
    each edge, chamfers along the leading and trailing top edges."""
    def f(u, r):
        q = lin(r0, R, r)
        h = root - (root - tip) * q ** 1.15
        h -= fall * (abs(u - ridge) / max(ridge, 1 - ridge))
        h -= lead_ch * lin(0.88, 1.0, u) + trail_ch * lin(0.12, 0.0, u)
        return h
    return f

WT = 1.2          # cup wall thickness (Rev 3.2b): 18.7 .. 19.9
WO = CUP0 + WT

# ---------------------------------------------------------------- VORTEX 4D (Rev 3.2) --
# Eight hooked talons round a nested ring: four on the core, four on a frame that is the thin
# cup wall itself, turned in the plane of the core: closed up behind the core's (smash: four
# double talons) or midway between them (barrage: eight even talons).
def vortex5():
    R, DECK, WTOP, BASE = 26.2, 4.6, 9.6, 3.6
    RC = WO + 0.3                 # core talons start here, clear of the frame wall
    W = 35.0                      # each talon's width, deg; it leans 15.7 deg forward over its length
    SEGS = lambda r0: [(r0, 23.0, 1.4), (23.0, R, 3.6)]
    SMASH, BARRAGE = -(W + 0.9), 45.0
    TR, TT = 11.2, 8.0
    top = roof(TR, TT, WO, R, ridge=0.55)
    core_bot = lambda u, r: 2.6 * lin(22.6, R, r) ** 1.3
    core_ops = nest_deck('Core:', DECK, WO - 0.05)
    core_ops.append(add(Revolve('Core base ring (r to 21.6, Z 0..3.6), chamfered', [(WO - 0.1, 0.0), (21.0, 0.0), (21.6, 0.6), (21.6, BASE), (WO - 0.1, BASE)])))
    for c in (0, 90, 180, 270):
        core_ops += bent(f'Core talon at {c}', c - W / 2, W, SEGS(RC), top, core_bot)
        core_ops += bent(f'Ridge line on talon {c}', c - W / 2 + 0.53 * W, 0.05 * W, SEGS(RC), lambda u, r: top(0.55, r) + 0.2, lambda u, r: top(0.55, r) - 0.35, op=cut)
    LUG = 22.5
    core_ops += key_notches(18.95, 19.75, 2.5, DECK - 1.0, DECK + 0.1, [LUG + m + 180 * k for m in (SMASH, BARRAGE) for k in range(2)], 'Frame key notch')
    core_ops.append(ring_seat_clear(DECK, WTOP))
    core = Part('core', 'Vortex 4D core: deck, base plate and four hooked talons', 'zamak', core_ops, bevel=0.2, mirror=True, obj='Core')
    fz = lambda zw: zw - DECK
    frame_ops = cup_wall('Frame: the thin cup wall the ring sinks into', CUP0 + 0.05, WO, 0.0, fz(WTOP))
    ftop = lambda u, r: top(u, r) - DECK
    # over the base ring the frame's blades stand on it; past it they reach down nearly to the floor, scooped like the core's
    fbot = lambda u, r: 0.0 if r < WO + 0.1 else fz(BASE + 0.05) if r < 21.75 else fz(0.6) + 2.4 * lin(22.6, R, r) ** 1.3
    for c in (0, 90, 180, 270):
        frame_ops += bent(f'Frame talon at {c}', c - W / 2, W, SEGS(WO - 0.15), ftop, fbot)
        frame_ops += bent(f'Ridge line on frame talon {c}', c - W / 2 + 0.53 * W, 0.05 * W, SEGS(WO - 0.15), lambda u, r: ftop(0.55, r) + 0.2, lambda u, r: ftop(0.55, r) - 0.35, op=cut)
    frame_ops += [add(rbox(f'Key lug at {LUG + 180 * k:g} (under the wall)', LUG + 180 * k, 19.1, 19.6, 2.0, -0.9, 0.1)) for k in range(2)]
    frame_ops.append(cut(tri_mark('Index arrow (frame 0 deg)', 0, 18.9, 19.7, 0.5, fz(WTOP) - 0.3, fz(WTOP) + 0.1)))
    frame = Part('frame', 'Vortex 4D frame: the cup wall with four hooked talons', 'zamak_frame', frame_ops, bevel=0.2, mirror=True, obj='Frame')
    modes = [
        Mode('smash', f'Mode A: Smash (frame at {SMASH:g} deg)', {'core': Place(), 'frame': Place(rot=-SMASH, z=DECK)}, TR,
             'Each frame talon closes up right behind a core talon: four long double talons, wide gaps between, two sheer hooked faces on each. Big single hits.'),
        Mode('barrage', f'Mode B: Barrage (frame at {BARRAGE:g} deg)', {'core': Place(), 'frame': Place(rot=-BARRAGE, z=DECK)}, TR,
             'Frame turned so its talons sit midway between the core\'s: eight even hooked talons. Many quick hits.'),
    ]
    return Assembly('vortex4d', 'Vortex 4D', '4d', {'core': core, 'frame': frame}, modes, spin=1, sheet_r=29.0,
        summary='In-plane 4D wheel with a nested ring: four hooked talons on the core and four on a frame that is the thin cup wall, turned to pair them (smash) or space them (barrage).',
        doc={'diameter': 2 * R, 'heights': {'smash': TR, 'barrage': TR}, 'ring_seat': DECK},
        index=[('Core talons', [0, 90, 180, 270]), ('Frame talons (frame 0 deg)', [0, 90, 180, 270]), ('Frame key lugs', [-LUG, -LUG - 180]),
               ('Core notches (smash)', [-(LUG + SMASH), -(LUG + SMASH + 180)]), ('Core notches (barrage)', [-(LUG + BARRAGE), -(LUG + BARRAGE + 180)])],
        notes=['Drawn with the hooks leading at the high angle, then mirrored (y -> -y): right spin turns clockwise, so on the wheel the sheer, scooped faces lead. Angles on the sheets are after the mirror.',
               'Construction measured from the owner\'s reference wheel: the ring rests on a thin deck flush with the hub and sinks into a thin cup wall; the talons rise over the wall at their roots, fall away to the rim and are scooped underneath.',
               'Each talon is a slab between two parallel edges that lean forward, 1.4 deg/mm to r 23 then 3.6 deg/mm: a hook. Neighbours lean alike, so every gap runs parallel.',
               'Two key lugs, not four: with four, the smash and barrage notches would fall 6 deg apart and run into each other.'])

# ---------------------------------------------------------------- TEMPEST 4D (Rev 3.5) -
# Blitz-style wings (the owner: "more wing-like protrusions of Blitz and more upper attack"):
# three broad swept wings on the core and three smaller ones on a frame that is the thin cup
# wall. Assault: each frame wing closes up behind a core wing, three long wings with wide open
# gaps (smash). Barrage: the frame wings sit in the gaps, six wings big and small. Every wing
# sweeps forward, has a raised leading lip, and its underside scoops steeply up toward its
# leading edge (upper attack).
def tempest5():
    R, DECK, WTOP, BASE = 26.0, 4.6, 9.6, 4.4
    RC = WO + 0.3
    SEGS = lambda r0: [(r0, 23.0, 1.0), (23.0, R, 3.0)]     # swept forward, harder toward the tip
    WA, WF = 46.0, 28.0                                      # core wing and frame wing widths, deg
    ASSAULT, BARRAGE = -(WF + 0.5), 69.0                     # the frame wing's start, drawn, relative to a core wing
    TR, TT = 11.2, 10.5        # Rev 3.6: wings 0.5 thicker (into the champion range, 58 g)
    top = roof(TR, TT, WO, R, ridge=0.78, fall=1.3, lead_ch=0.5, trail_ch=0.8)
    scoop = lambda u, r: 2.6 * min(1.0, max(0.0, u)) ** 1.6 * lin(21.8, R, r)
    core_bot = lambda u, r: 1.9 * lin(22.6, R, r) ** 1.3 + scoop(u, r)
    core_ops = nest_deck('Core:', DECK, WO - 0.05)
    core_ops.append(add(Revolve(f'Core base ring (r to 21.6, Z 0..{BASE:g}), chamfered', [(WO - 0.1, 0.0), (21.0, 0.0), (21.6, 0.6), (21.6, BASE), (WO - 0.1, BASE)])))
    for k in range(3):
        c = 120 * k
        core_ops += bent(f'Core wing at {c:g}: {WA:g} deg, swept, its lip raised and its underside scooped up toward the leading edge', c, WA, SEGS(RC), top, core_bot, rows=22)
        for uu in (0.34, 0.6):
            core_ops += bent(f'Feather line on core wing {c:g} at {uu:g}', c + uu * WA, 0.9, SEGS(RC), lambda u, r, uu=uu: top(uu, r) + 0.2, lambda u, r, uu=uu: top(uu, r) - 0.35, op=cut)
    LUG = 12.0
    core_ops += key_notches(18.95, 19.75, 2.5, DECK - 1.0, DECK + 0.1, [LUG + d + 120 * k for d in (ASSAULT, BARRAGE) for k in range(3)], 'Frame key notch')
    core_ops.append(ring_seat_clear(DECK, WTOP))
    core = Part('core', 'Tempest 4D core: deck, base plate and three broad swept wings', 'zamak', core_ops, bevel=0.2, mirror=True, obj='Core')
    fz = lambda zw: zw - DECK
    frame_ops = cup_wall('Frame: the thin cup wall the ring sinks into', CUP0 + 0.05, WO, 0.0, fz(WTOP))
    ftop = lambda u, r: top(u, r) - DECK
    # over the base ring the frame's wings stand on it; past it they reach down nearly to the floor, scooped like the core's
    fbot = lambda u, r: 0.0 if r < WO + 0.1 else fz(BASE + 0.05) if r < 21.75 else fz(0.6) + 1.9 * lin(22.6, R, r) ** 1.3 + scoop(u, r)
    for k in range(3):
        c = 120 * k
        frame_ops += bent(f'Frame wing at {c:g}: {WF:g} deg, swept and scooped like the core\'s', c, WF, SEGS(WO - 0.15), ftop, fbot, rows=22)
        frame_ops += bent(f'Feather line on frame wing {c:g}', c + 0.5 * WF, 0.9, SEGS(WO - 0.15), lambda u, r: ftop(0.5, r) + 0.2, lambda u, r: ftop(0.5, r) - 0.35, op=cut)
        frame_ops.append(add(rbox(f'Key lug at {c + LUG:g} (under the wall)', c + LUG, 19.1, 19.6, 2.0, -0.9, 0.1)))
    frame_ops.append(cut(tri_mark(f'Index arrow (frame {LUG:g} deg)', LUG, 18.9, 19.7, 0.5, fz(WTOP) - 0.3, fz(WTOP) + 0.1)))
    frame = Part('frame', 'Tempest 4D frame: the cup wall with three swept wings', 'zamak_frame', frame_ops, bevel=0.2, mirror=True, obj='Frame')
    modes = [
        Mode('assault', f'Mode A: Assault (frame at {-ASSAULT:g} deg)', {'core': Place(), 'frame': Place(rot=-ASSAULT, z=DECK)}, TR,
             'Each frame wing closes up behind a core wing: three long wings of 74.5 deg, wide open gaps in front of them, every leading edge scooped up (smash and upper attack).'),
        Mode('barrage', f'Mode B: Barrage (frame at {-BARRAGE:g} deg)', {'core': Place(), 'frame': Place(rot=-BARRAGE, z=DECK)}, TR,
             'Frame turned so its wings sit in the gaps: six wings, big and small in turn, each scooped up at its leading edge (barrage).'),
    ]
    return Assembly('tempest4d', 'Tempest 4D', '4d', {'core': core, 'frame': frame}, modes, spin=1, sheet_r=29.0,
        summary='In-plane 4D wheel with a nested ring and Blitz-style wings: three broad swept wings on the core and three smaller ones on the cup-wall frame, joined into three long wings (Assault) or spread into six (Barrage). Every wing scoops up toward its leading edge.',
        doc={'diameter': 2 * R, 'heights': {'assault': TR, 'barrage': TR}, 'ring_seat': DECK},
        index=[('Core wings', [0, -120, -240]), ('Frame wings (frame 0 deg)', [0, -120, -240]), ('Frame key lugs', [-LUG, -LUG - 120, -LUG - 240]),
               ('Core notches (assault)', [-(LUG + ASSAULT + 120 * k) for k in range(3)]), ('Core notches (barrage)', [-(LUG + BARRAGE + 120 * k) for k in range(3)])],
        notes=['Drawn with the rim moving toward +a, then mirrored (y -> -y): right spin turns clockwise, so on the wheel each wing\'s scooped leading edge leads. Angles on the sheets are after the mirror.',
               'Wings in the manner of the owner\'s Blitz reference (traced, Assault: a long wing and a short one each 120 deg, open gaps between), drawn as the game\'s own.',
               'Each wing\'s underside rises 2.6 mm toward its leading edge over the outer 4 mm, and its top peaks near that edge (a raised lip): upper attack. Each wing sweeps forward 1.0 deg/mm to r 23, then 3.0 deg/mm.'])

# ---------------------------------------------------------------- ECLIPSE 4D (Rev 3.3) -
# Two layers, as the owner drew it: a heavy metal upper wheel with three swept dragon-claw
# blades sits on a rubber base wheel with three rubber claws. Turned one way, each rubber claw
# hides under a blade and the whole metal claw leads: a sheer face for side smash and a lip
# scooped up underneath for upper attack (Smash). Turned 60 deg on, the rubber claws stand in
# the gaps between the blades, bared, and meet the other top first: spin stealing, with the
# metal still striking behind them (Barrage).
def bend_f(segs, r, rref=20.0):
    """How far (deg) a `bent` slab's edge has leaned at radius r."""
    f = segs[0][2] * (segs[0][0] - rref)
    for r0, r1, s in segs:
        if r <= r1:
            return f + s * (max(r, r0) - r0)
        f += s * (r1 - r0)
    return f

def eclipse5():
    R = 26.6                                    # the metal claws' reach (their scales reach 27.2)
    RZ = 4.0                                    # Smash: the upper's own Z0 (it stands on the merlons, over the rubber)
    DK, WT_ = 2.4, 10.8                         # world (Smash): deck top RZ + DK, cup wall top
    DECK = RZ + DK                              # the ring rests here
    PL = 2.3                                    # the base's metal plate (hidden under the upper)
    RB, RT, RL = 0.6, 6.0, 1.85                 # rubber wedge: bottom, top at its tall (trailing) end, top at its thin (leading) tail
    D = RL + 0.15 - RB                          # Barrage drop: the metal's tip comes down from just over the rubber's tail to the rubber's base
    M = RZ - D                                  # top of the base's three merlons
    TT0, TT1 = 11.4, 8.6                        # metal claw top (Smash): at its trailing end, at its leading tip (Rev 3.6: 1.2 thicker, into the champion range)
    W, WR = 58.0, 44.0                          # metal claw and rubber wedge widths, deg
    SEGS = lambda r0, r1=R: [(r0, 23.2, 1.6), (23.2, r1, 3.6)]   # swept: leaning harder toward the tip
    RR = 26.1                                   # rubber reach (the metal reaches R)
    RM = 22.25                                  # outside this radius the metal's underside follows the rubber (the mask)
    SMASH = W / 2 - WR / 2 - 1.0                # metal from 1 deg behind the rubber's tall end to 13 deg past its tail
    BARRAGE = SMASH + 60.0
    fz = lambda z: z - RZ                       # world (Smash) -> the upper's own Z

    prof = lambda v: RL + (RT - RL) * (1 - min(1.0, max(0.0, v))) ** 1.8      # the rubber's top along the wedge, v 0 (tall end) .. 1 (tail)

    # ---- the base: a castle round the hub and a plate (core); the rubber wedges (pads) ----
    # Three merlons (60 deg each) and three open crenels: the upper's three teeth stand on the
    # merlons (Smash, raised) or drop into the crenels (Barrage, D lower). A nub on each merlon
    # keys the upper either way: into a tooth (Smash) or into the deck between teeth (Barrage).
    core_ops = [add(Revolve(f'Base plate (r 14.6..22.2, Z 0..{PL:g}), hidden under the upper', [(14.6, 0.0), (21.6, 0.0), (22.2, 0.6), (22.2, PL), (14.6, PL)]))]
    for k in range(3):
        m = SMASH + 120 * k
        core_ops.append(add(Polar(f'Merlon at {m:g} (r {NB:g}..14.8, Z 0..{M:g})', m - 29.5, m + 29.5, NB, 14.8, 0.0, M, step=0.5)))
        core_ops.append(add(rbox(f'Key nub on merlon {m:g}', m, 11.9, 12.9, 1.4, M - 0.1, M + 0.7)))
    core = Part('core', 'Eclipse 4D base: a castle round the hub and a plate', 'zamak', core_ops, bevel=0.2, obj='Core')

    ctop = lambda u, r: prof(u) - 0.5 * lin(RR - 1.0, RR, r) ** 2 - 0.5 * lin(0.06, 0.0, u)
    cbot = lambda u, r: RB + 0.6 * lin(RR - 0.8, RR, r)
    pads_ops = []
    for c in (0, 120, 240):
        a_r = c - WR / 2
        pads_ops += bent(f'Rubber root at {c} (on the plate edge, r 21.4..22.3, under the upper)', a_r, WR, [(21.4, 22.3, 1.6)], lambda u, r: M - 0.05, lambda u, r: PL + 0.01)
        pads_ops += bent(f'Rubber wedge at {c}: {RT:g} tall at its trailing end, tapering to a {RL - RB:g} mm tail', a_r, WR, SEGS(22.3, RR), ctop, cbot)
        for j, rr in enumerate((23.9, 25.0)):
            g = WR + 2.0
            pads_ops += bent(f'Grip groove {j + 1} along rubber wedge {c}', a_r - 1.0 + bend_f(SEGS(21.0), rr) - 3.6 * (rr - 20.0), g, [(rr, rr + 0.35, 3.6)],
                             lambda u, r, g=g: prof((u * g - 1.0) / WR) + 0.3, lambda u, r, g=g: prof((u * g - 1.0) / WR) - 0.45, op=cut)
        for t in (0.12, 0.34, 0.56):    # slots in the rubber's rim face: teeth that grip
            pads_ops.append(cut(rbox(f'Grip slot in wedge {c} at {t:g}', a_r + bend_f(SEGS(21.0), RR) + WR * t, RR - 1.2, RR + 0.5, 0.7, RB - 0.1, RT + 0.1)))
    pads = Part('pads', 'Eclipse 4D rubber wedges: three, bonded to the base plate', 'rubber', pads_ops, bevel=0.3, obj='CorePads')

    # ---- the upper: deck, cup wall and three sloped metal claws (frame) ------------------
    def spikes(u, r):
        """Five spikes on the claw's back (Rev 3.5: spikier), each sheer at its trailing side and
        sloping up from the front: they lean back like scales on a dragon's spine."""
        h = 0.0
        for u0, hh in ((0.06, 2.6), (0.18, 2.4), (0.30, 2.2), (0.42, 1.9), (0.54, 1.6)):
            s = (u - u0) / 0.11
            if 0.0 <= s <= 1.0:
                h = max(h, hh * (1 - s) ** 1.3 * lin(0.0, 0.05, s))
        return h * max(0.0, 1 - ((r - 24.2) / 2.6) ** 4)
    NOSE = 3.6                                  # Rev 3.5: the tip's top falls this much over its last 16%: a wedge nose that slips under and lifts
    top_w = lambda u, r: (TT1 + (TT0 - TT1) * (1 - min(1.0, max(0.0, u))) ** 1.5 - 0.5 * lin(R - 1.0, R, r) ** 2 - 0.5 * lin(0.05, 0.0, u) + spikes(u, r)
                          - NOSE * lin(0.84, 1.0, u) ** 1.3)
    vv = lambda u: (u * W - (W / 2 - WR / 2 - SMASH)) / WR      # the rubber's v under the claw's u, in Smash
    bot_w = lambda u, r: prof(vv(u)) + 0.15 if r > RM else RZ
    top = lambda u, r: fz(top_w(u, r))
    bot = lambda u, r: fz(bot_w(u, r))
    frame_ops = nest_deck('Upper:', DK, WO - 0.05, windows=6, rot=0.0)
    frame_ops += cup_wall('Upper: the cup wall the ring sinks into', CUP0, WO, 0.0, fz(WT_))
    frame_ops.append(add(Revolve(f'Upper: base ring round the wall (r to 22.2, Z {RZ:g}..{RZ + 6.0:g})', [(WO - 0.1, 0.0), (21.6, 0.0), (22.2, 0.6), (22.2, 6.0), (WO - 0.1, 6.0)])))
    for c in (0, 120, 240):
        a_t = c - W / 2
        frame_ops += bent(f'Metal claw at {c}: {TT0:g} back to {TT1:g} tip, laid on the rubber', a_t, W, SEGS(WO - 0.15), top, bot, rows=24)
        for uu, r0, r1 in ((0.74, 22.6, 25.8), (0.86, 23.2, 25.2)):
            frame_ops += bent(f'Flame line on claw {c} at {uu:g}', a_t + uu * W, 0.9, [(r0, 23.2, 1.6), (23.2, r1, 3.6)] if r0 < 23.2 else [(r0, r1, 3.6)],
                              lambda u, r, uu=uu: top(uu, r) + 0.2, lambda u, r, uu=uu: top(uu, r) - 0.3, op=cut)
    # Rev 3.5: scales along each claw's rim edge, a saw of five: each rises 1.1 mm (to r 27.2) toward
    # its leading end and drops sheer there (side smash), its underside scooping up 0.9 toward that
    # face (upper attack). Left spin moves the rim toward +a: the sheer drop is at each scale's
    # high-angle end, so it leads.
    segs_c = SEGS(WO - 0.15)
    SC_LO, SC_HI = R - 0.5, R + 0.6
    for c in (0, 120, 240):
        a_t = c - W / 2
        uu = lambda a, r, a_t=a_t: (a - a_t - bend_f(segs_c, min(r, R))) / W
        for j in range(5):
            u0, du = 0.20 + 0.15 * j, 0.15
            a0 = a_t + bend_f(segs_c, R) + u0 * W
            a1 = a0 + du * W
            t = lambda a, a0=a0, a1=a1: min(1.0, max(0.0, (a - a0) / (a1 - a0)))
            zb = lambda a, r, t=t, uu=uu: fz(bot_w(min(1.0, uu(a, r)), R)) + 0.9 * t(a) ** 1.5
            zt = lambda a, r, t=t, uu=uu, zb=zb: max(zb(a, r) + 0.8, top(min(1.0, uu(a, r)), R) - 0.5 * lin(R, SC_HI, r))
            frame_ops.append(add(Polar(f'Scale {j + 1} on claw {c}: rises to r {SC_HI:g}, sheer at its leading end, scooped up underneath',
                                       a0, a1, R - 1.0, Fn(f'{SC_LO:g} + 1.1*t^1.3: a saw tooth', lambda a, t=t: SC_LO + (SC_HI - SC_LO) * t(a) ** 1.3),
                                       Fn('claw underside + 0.9*t^1.5 (scoops up toward the face)', zb, 'ar'), Fn('claw top at the rim, chamfered outward', zt, 'ar'), step=0.25)))
    for k in range(3):
        frame_ops.append(add(Polar(f'Tooth under the hub at {120 * k} (r {NB:g}..14.6, {D:g} deep)', 120 * k - 29, 120 * k + 29, NB, 14.6, -D, 0.05, step=0.5)))
    for k in range(6):
        z0 = -D - 0.1 if k % 2 == 0 else -0.1
        frame_ops.append(cut(rbox(f'Nub socket at {60 * k} ({"in a tooth: Smash" if k % 2 == 0 else "in the deck: Barrage"})', 60 * k, 11.8, 13.0, 1.6, z0, z0 + 0.9)))
    frame_ops.append(cut(tri_mark('Index arrow (upper 0 deg)', 0, 18.9, 19.7, 0.5, fz(WT_) - 0.3, fz(WT_) + 0.1)))
    frame = Part('frame', 'Eclipse 4D upper: metal wheel with three sloped, spiked, scaled claws', 'zamak_frame', frame_ops, bevel=0.2, obj='Frame')

    H = 13.5                                    # Rev 3.6: claws 1.2 thicker (58.7 g); Rev 3.5: the taller spikes
    modes = [
        Mode('smash', f'Mode A: Smash (upper at {SMASH:g} deg, on the rubber)', {'core': Place(), 'pads': Place(), 'frame': Place(rot=SMASH, z=RZ)}, H,
             'Each metal claw lies along its rubber wedge like a mask and runs past its thin tail to a low tip: the metal leads, its top rising behind the tip (upper attack) above a sheer face (side smash).'),
        Mode('barrage', f'Mode B: Barrage (upper at {BARRAGE:g} deg, dropped {D:g})', {'core': Place(), 'pads': Place(), 'frame': Place(rot=BARRAGE, z=RZ - D)}, H - D,
             f'Upper turned 60 deg and dropped {D:g} mm, its teeth into the crenels: each metal claw now stands beside a rubber wedge on the same base line. The rubber meets the other top and grips its spin away, the metal strikes between: six hits a turn, lower and steadier.'),
    ]
    return Assembly('eclipse4d', 'Eclipse 4D', '4d', {'core': core, 'pads': pads, 'frame': frame}, modes, spin=-1, sheet_r=29.0,
        summary='Left-spin, two layers: three sloped metal claws over three rubber wedges. Smash: the metal lies on the rubber and leads. Barrage: turned 60 deg and dropped, metal and rubber side by side.',
        doc={'diameter': 2 * R, 'heights': {'smash': H, 'barrage': H - D}, 'ring_seat': {'smash': DECK, 'barrage': DECK - D}},
        index=[('Metal claws (upper 0 deg)', [0, 120, 240]), ('Rubber wedges', [0, 120, 240]), ('Upper teeth (upper 0 deg)', [0, 120, 240]),
               ('Base merlons and nubs', [SMASH, SMASH + 120, SMASH + 240])],
        notes=['Drawn as it spins: left spin turns counter-clockwise, so each claw\'s low metal tip (its high-angle end) leads and the rubber wedge\'s tall end trails. Not mirrored.',
               f'Seen from the side (the owner\'s sketch): each rubber wedge is {RT:g} tall at its trailing end and tapers to a thin tail; the metal claw\'s underside follows its slope 0.15 above it, runs on past the tail to a low tip, and its top rises from {TT1:g} at the tip to {TT0:g} at the back, with three spikes leaning back.',
               f'Smash: the upper\'s teeth stand on the base\'s merlons (Z {RZ:g}). Barrage: turned 60 deg, the teeth drop into the crenels and the upper comes down {D:g} mm, so the metal tips sit on the rubber\'s base line, beside the wedges. A nub on each merlon keys it either way.'])

def ring_on(label, D, c, r0, r1, z0, z1):
    """An engraved ring round a point D mm out at angle c (as a cut)."""
    cx, cy = D * cos(radians(c)), D * sin(radians(c))
    n = 48
    outer = [(cx + r1 * cos(2 * pi * i / n), cy + r1 * sin(2 * pi * i / n)) for i in range(n)]
    inner = [(cx + r0 * cos(2 * pi * i / n), cy + r0 * sin(2 * pi * i / n)) for i in range(n)][::-1]
    return Silhouette(label, [outer, inner], z0, z1)

# ---------------------------------------------------------------- ORBIT (Rev 3.2) ------
# Stamina, symmetric: four rounded orbit rails stand apart from the cup, parted by two slits
# and joined at two moons; four big lens windows behind them; the weight at the rim.
def orbit5():
    R, DECK, WTOP = 25.6, 2.6, 7.8
    RI = 22.4
    def rail_top(a, r):
        m = (RI + R) / 2
        swell = sin(radians(2 * (a % 90))) ** 0.6          # 0 at the slits and moons, 1 mid-rail
        return 5.9 + 1.3 * swell - 2.0 * ((r - m) / ((R - RI) / 2)) ** 2 - 0.5 * lin(m, R, r) * swell
    rtop = Fn(f'5.9 + 1.3*sin(2*(a mod 90))^0.6 - 2.0*((r - {(RI + R) / 2:g})/{(R - RI) / 2:g})^2, outer half bevelled: each rail swells mid-way and tapers to its ends', rail_top, 'ar')
    rbot = Fn('chamfered under both edges', lambda a, r: 0.7 * max(lin(RI + 0.8, RI, r), lin(R - 0.8, R, r)), 'ar')
    ops = nest_deck('Orbit', DECK, CUP0 + 0.3)
    ops += cup_wall('Cup wall the ring sinks into', CUP0, WO, 0.0, WTOP)
    ops.append(add(Revolve('Web from the wall to the rails (Z 0..2.8)', [(WO - 0.2, 0.4), (WO + 0.2, 0.0), (RI + 0.4, 0.0), (RI + 0.4, 2.8), (WO - 0.2, 2.8)])))
    ops.append(add(Polar('Four orbit rails round the rim, rounded on top', 0, 360, RI, R, rbot, rtop, step=0.5, rows=[i / 16 for i in range(17)])))
    for a in (90, 270):
        ops.append(cut(local_poly(f'Slanted slit parting the rails at {a} (30 deg off the radius)', a, [(RI - 0.2, -1.4), (R + 0.6, 0.6), (R + 0.6, 1.5), (RI - 0.2, -0.5)], -0.1, 8.0)))
    for a in (0, 180):
        d = dist_to(23.9, a)
        ops.append(add(disc_polar(f'Moon at {a} (joins the rails, 0.6 proud)', 23.9, a, 2.3, 0.0, Fn('7.6 - 1.6*(d/2.3)^2', lambda x, r, d=d: 7.6 - 1.6 * min(1.0, d(x, r) / 2.3) ** 2, 'ar'))))
        ops.append(cut(ring_on(f'Moon ring at {a}', 23.9, a, 1.0, 1.35, 7.0, 7.8)))
    for c in (45, 135, 225, 315):   # four lens windows, pointed at both ends, between the spokes at 0, 90, 180, 270
        w = lambda a, c=c: sin(pi * min(1.0, max(0.0, (a - c + 34) / 68)))
        ops.append(cut(Polar(f'Lens window at {c}', c - 34, c + 34, Fn('21.2 - 1.0*sin(pi*t)', lambda a, w=w: 21.15 - 1.0 * w(a) ** 0.7),
                             Fn('21.2 + 1.1*sin(pi*t)', lambda a, w=w: 21.15 + 1.1 * w(a) ** 0.7), -0.1, 3.0, step=0.4)))
    ops += [groove_along(f'Orbit line along rail {a0:g}', a0, a0 + 76, Fn('23.6 + 0.5*sin(2*(a mod 90)): bowing out mid-rail', lambda a: 23.6 + 0.5 * sin(radians(2 * (a % 90)))), rtop, depth=0.3, w=0.4) for a0 in (7, 97, 187, 277)]
    ops.append(ring_seat_clear(DECK, WTOP))
    return single('orbit', 'Orbit', R, ops, WTOP,
                  'Stamina, symmetric: four rounded orbit rails stand apart from the cup, parted by two slits and joined at two moons, with four lens windows behind them. Weight at the rim; the ring sits deep in the cup.',
                  {'diameter': 2 * R, 'height': WTOP, 'ring_seat': DECK, 'game_weight': 36},
                  ['Open rim in the style of the owner\'s reference: rails parted by slits, big windows behind them, symmetric front to back, so it meets other tops the same in either spin.',
                   'The two moons stand 0.6 mm proud of the rails: the only catch points, small on purpose.'])


def assemblies():
    return [talon(), strix(), hornet(), arbalest(), bulwark(), vortex5(), tempest5(), eclipse5(), orbit5()] + traced_rings()
