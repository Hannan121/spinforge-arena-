# Spinforge Arena blueprints, Series 5: more parts for the lower tiers and their gimmicks.
# Original designs on the archetypes the owner named (a bird-winged upper attacker, a heavy
# crowned balance wheel, a ring of fire for stamina, a fanged serpent), a 4D wheel with steel
# balls in its core (balance), and spin tracks and tips that each do something.
#
# Spin direction (lesson 64): right spin turns CLOCKWISE seen from above, so a leading face is
# on the LOW-angle side. The blocks here are written with the rim moving toward +a (as in
# series4's atk_block) and every wheel part is then mirrored (y -> -y): on the built wheel the
# sheer faces lead. Angles on the sheets are after the mirror.
from math import pi, sin, cos, sqrt, radians, degrees, atan2
from spec import *  # noqa: F401,F403
from spec import Sphere, Silhouette
from series3 import fw_base, fw_block, FW_DECK, FW_CUP, FW_CUP_H, tri
from series4 import atk_block, grooves, eyes, ring_on, dist_to, disc_polar, pslot, nest_deck, cup_wall, ring_seat_clear, WO, groove_along

def single5(id, name, R, ops, H, summary, doc, notes=()):
    p = Part('wheel', f'{name} fusion wheel', 'zamak', ops, mirror=True, obj='Wheel')
    return Assembly(id, name, 'single', {'wheel': p}, [Mode('as_built', 'As built', {'wheel': Place()}, H, '')], spin=1,
                    summary=summary, doc=doc, notes=['Drawn with the rim moving toward +a, then mirrored (y -> -y): right spin turns clockwise, so on the wheel the sheer faces lead.'] + list(notes))

# ---- Forgewing (pro, attack): three spread wings, heads curling up --------------------
def fw_out(d):
    if d <= 78: return 20.8 + 4.2 * (d / 78) ** 1.4
    if d <= 92: return 25.0
    return 25.0 - 4.8 * lin(92, 96, d)

def fw_top(d):
    return 6.7 + 3.5 * min(1.0, d / 90) ** 1.2

def forgewing():
    R, H = 25.0, 10.2
    ops = fw_base('Forgewing', [(c + 108, 7) for c in (0, 120, 240)])
    for c in (0, 120, 240):
        ops.append(atk_block(f'Wing from {c}: a feathered back sweeping out into a broad head, sheer face at {c + 92:g}..{c + 96:g}', c, 96, fw_out, fw_top, ramp=(3.2, 66, 96)))
        # the crest: a raised ridge along the head's top, like a bird's brow over the face
        ops.append(add(local_poly(f'Crest over the head at {c + 90:g}', c + 90.5, [(21.8, -1.4), (24.6, -1.0), (24.6, 0.4), (21.8, 0.9)], 9.0, 10.2)))
        ops += grooves('Feather groove', c, (34, 46, 58, 70, 82), fw_top, r0=21.6, r1=25.3, w=0.7, depth=0.6)
    return single5('forgewing', 'Forgewing', R, ops, H,
                   'Pro attack (upper): three spread wings. Each is a feathered back that sweeps out into a broad head with a sheer face, its underside scooped steeply up, a crest along its brow. Open gaps in front of the heads.',
                   {'diameter': 2 * R, 'height': H, 'game_weight': 44, 'upper': 0.6},
                   ['Each face drops 4.8 mm in 4 deg; the underside rises 3.2 mm over the last 30 deg before it: a steep upward scoop (upper 0.6) for a low track.',
                    'Five feather grooves run across each back.'])

# ---- Regent (pro, balance/defense): a heavy crowned band ----------------------------
def sym_head(d, c, flat, slope):
    """0..1: a rounded head centred at c, flat for +-flat deg, sloping down over slope deg on
    BOTH sides (the owner: defense parts slope both ways, so blows glance off from either side)."""
    t = 1.0 - lin(flat, flat + slope, abs(d - c))
    return t * t * (3 - 2 * t)

def regent_out(a):
    return 23.0 + 1.8 * sym_head(a % 60, 30.0, 4.0, 15.0)

def regent_top(a, r):
    d = a % 60
    # three crown points on each head, the middle tallest, symmetric about its centre
    crown = max(tri((d - 30) / 3.5), 0.7 * tri((d - 24) / 3.0), 0.7 * tri((d - 36) / 3.0))
    base = 6.1 + 0.6 * sym_head(d, 30.0, 4.0, 15.0)
    ro = regent_out(a)
    return base + 2.4 * crown - 1.2 * lin(ro - 1.4, ro, r) ** 1.5 - 0.7 * (1 - lin(19.9, 20.8, r))

def regent():
    R, H = 24.8, 9.1
    ops = fw_base('Regent', [(c + 45, 12) for c in range(0, 360, 90)])
    ops.append(add(Polar('Crowned band: six heads on a heavy round band', 0, 360, 19.9, Fn('23.0 .. 24.8 per 60 deg: a rounded head at d 30, sloping down 15 deg on both sides', regent_out),
                         Fn('catch lip: 1.2 under the outer edge (the band\'s underside steps in)', lambda a, r: 1.2 * lin(regent_out(a) - 1.0, regent_out(a), r), 'ar'),
                         Fn('6.1 + 0.6 head(d) + 2.4 crown(d), edges chamfered: three crown points per head', regent_top, 'ar'), step=0.3, rows=[i / 14 for i in range(15)])))
    for k in range(6):
        c = 60 * k + 30
        ops.append(cut(ring_on(f'Jewel ring on head {k + 1}', 23.2, c, 0.7, 1.05, 7.4, 9.8)))
    return single5('regent', 'Regent', R, ops, H,
                   'Pro balance (defense): a heavy round band with six low crowned heads, each 1.8 mm proud and sloping down on both sides, with three crown points on top and a jewel on each. Blows glance off whichever way they come, from either spin.',
                   {'diameter': 2 * R, 'height': H, 'game_weight': 46, 'lip': 1.2},
                   ['Heads 1.8 mm proud, rounded and symmetric (Rev 3.5, the owner: defense slopes both ways), so Regent works the same in either spin; a catch lip under the band (lip 1.2).'])

# ---- Cinder (rookie, stamina): a ring of fire --------------------------------------
def cinder():
    R, H = 24.4, 7.4
    RI = 21.2
    def flame(a):
        d = a % 60
        return max(tri((d - 30) / 13), 0.6 * tri((d - 12) / 8), 0.6 * tri((d - 48) / 8))
    def top(a, r):
        m = (RI + R) / 2
        return 3.6 + 3.8 * flame(a) ** 0.8 - 1.4 * ((r - m) / ((R - RI) / 2)) ** 2
    out = Fn('24.4 + 0.35*flame(a): six flame tongues barely proud', lambda a: R - 0.35 + 0.35 * flame(a) ** 2)
    ops = fw_base('Cinder', [(c, 16) for c in range(30, 390, 60)])
    ops.append(add(Revolve('Thin web from the cup to the flame ring (Z 0..1.8)', [(FW_CUP[1] - 0.2, 0.0), (RI + 0.4, 0.0), (RI + 0.4, 1.8), (FW_CUP[1] - 0.2, 1.8)])))
    ops.append(add(Polar('Flame ring: six tongues of flame round the rim, symmetric', 0, 360, RI, out, Fn('0.5 under both edges', lambda a, r: 0.5 * max(lin(RI + 0.6, RI, r), lin(R - 0.7, R, r)), 'ar'),
                         Fn('3.6 + 3.8*flame(a)^0.8, rounded across', top, 'ar'), step=0.4, rows=[i / 14 for i in range(15)])))
    for k in range(6):
        c = 60 * k
        ops.append(cut(stadium(f'Ember window at {c:g} through the web', 20.65, c, 7.0, 1.0, 90, -0.1, 2.0)))
        ops.append(cut(ring_on(f'Ember on tongue {c + 30:g}', 22.8, c + 30, 0.5, 0.8, 6.6, 7.6)))
    return single5('cinder', 'Cinder', R, ops, H,
                   'Rookie stamina: a light ring of fire. Six tongues of flame rise and fall round a thin rim held out on a web, mirror-symmetric, barely proud of the circle: the weight is at the rim and there is little to catch.',
                   {'diameter': 2 * R, 'height': H, 'game_weight': 38},
                   ['Light on purpose (rookie, 36-40 g): a 1.8 mm web with six ember windows carries the flame ring out at r 21.2-24.4.'])

# ---- Viper (rookie, attack/balance): two serpents -----------------------------------
def viper_out(d):
    if d <= 140: return 21.0 + 2.8 * (d / 140) ** 1.1
    if d <= 150: return 23.8 + 1.0 * ss(140, 150, d)
    if d <= 166: return 24.8
    return 24.8 - 4.4 * lin(166, 169, d)

def viper_top(d):
    return 4.8 + 2.2 * min(1.0, d / 140) + 1.6 * ss(142, 158, d)

def viper():
    R, H = 24.8, 8.6
    ops = fw_base('Viper', [(c + 175, 6) for c in (0, 180)] + [(c + 70, 18) for c in (0, 180)])
    for c in (0, 180):
        ops.append(atk_block(f'Serpent from {c}: a scaled body coiling out to a head with two fangs, sheer face at {c + 166:g}..{c + 169:g}', c, 169, viper_out, viper_top, ramp=(1.6, 150, 169), ridge=1.0))
        # two fangs: notches part the face into two points
        ops.append(cut(local_poly(f'Notch between the fangs at {c + 167.5:g}', c + 167.8, [(22.6, -1.6), (25.4, -1.6), (25.4, 1.6), (22.6, 1.6)], 4.6, 6.2)))
        ops += eyes(c + 159, 23.0, 1.1, viper_top(159) - 0.9, 0.5, label=f'Serpent {c} eye')
        ops += grooves('Scale groove', c, (30, 52, 74, 96, 118), viper_top, r0=21.4, r1=25.3, w=0.6, depth=0.5)
    return single5('viper', 'Viper', R, ops, H,
                   'Rookie balance (attack): two serpents. Each body coils smoothly out round half the wheel to a head with two fangs and a sheer face: two hard strikes a turn, and a long smooth body that lets blows slide.',
                   {'diameter': 2 * R, 'height': H, 'game_weight': 38},
                   ['Two heads only, on long smooth bodies: half the outline catches, half deflects (balance).'])

# ---- Gimbal 4D (champion, balance): steel balls in the core -------------------------
# Four radial slots in the core, a steel ball (dia 6.0) in each. The frame has four gates under
# it. Lock: the frame is turned so its gates drop into the slots' inner ends, keeping each ball in
# the outer cell: the balls are rim weight. Free: the frame is turned 45 deg, its gates in shallow
# sockets between the slots, and the balls roll the whole slot: they balance a wobble and take
# up part of a blow.
G_R, G_CORE_H, G_PIN = 26.6, 7.0, 2.6
G_PIN_R = 16.4                  # pins and sockets: radius from the axis
G_SLOT = (14.6, 23.9, 3.2)       # slot r0, r1, half-width (mm)
G_BALL_R = 3.0
G_SOCK = 1.0                     # Free-mode socket depth

def gimbal_lobe_out(a):
    return 25.4 + 1.2 * sym_head(a % 90, 45.0, 7.0, 22.0)

GR_D, GR_P, GR_N = 0.6, 5.0, 5     # lobe ribs: groove depth, rib pitch (deg), ribs per lobe

def gimbal_groove(a):
    """0..GR_D: how far the rib grooves cut into the lobe at angle a. Five ribs per lobe, centred
    on d 45 at GR_P apart, each with a flat crown 2.5 deg wide and rounded shoulders; past the
    outer grooves the plain lobe slope comes back."""
    x = (a % 90 - 45.0) / GR_P
    half = GR_N / 2.0
    if abs(x) > half:
        return GR_D * (1 - ss(half, half + 0.25, abs(x)))
    p = abs((x + 0.5) % 1.0 - 0.5)          # 0 at a rib's centre, 0.5 at a groove
    return GR_D * ss(0.25, 0.5, p)

def gimbal4d():
    r0, r1, hw = G_SLOT
    slot_a = [0, 90, 180, 270]
    PL = 1.6                     # core plate thickness
    core = [add(hub_collar(G_CORE_H + 2.0, 0.6)),
            add(Revolve(f'Core plate (r 11.2..24.2, Z 0..{PL:g}), chamfered under its edge', [(11.2, 0.0), (23.6, 0.0), (24.2, 0.6), (24.2, PL), (11.2, PL)])),
            add(Revolve('Core rim wall (r 24.0..25.0, full height): the balls\' weight is carried out here', [(24.0, 0.0), (24.4, 0.0), (25.0, 0.6), (25.0, G_CORE_H - 0.5), (24.5, G_CORE_H), (24.0, G_CORE_H)]))]
    for a in slot_a:
        core.append(add(rbox(f'Ball housing at {a} (walls 1.0 round the slot)', a, r0 - 1.0, r1 - hw, 2 * hw + 2.0, 0.0, G_CORE_H)))
        core.append(add(cyl(f'Ball housing end at {a}', r1 - hw, a, hw + 1.0, 0.0, G_CORE_H, 40)))
        core.append(cut(rbox(f'Ball slot at {a}: square inner end at r {r0:g}, {2 * hw:g} wide, floor Z 0.8', a, r0, r1 - hw, 2 * hw, 0.8, G_CORE_H + 0.1)))
        core.append(cut(cyl(f'Ball slot round outer end at {a} (to r {r1:g})', r1 - hw, a, hw, 0.8, G_CORE_H + 0.1, 40)))
        core.append(cut(Prism(f'Sight hole under the ball at {a}', circle_pts((r1 - 3.1) * cos(radians(a)), (r1 - 3.1) * sin(radians(a)), 1.4, 24), -0.1, 1.0)))
        b = a + 45
        core.append(add(rbox(f'Socket post at {b}', b, 14.0, 17.2, 8.8, 0.0, G_CORE_H)))
        core.append(cut(rbox(f'Free-mode socket at {b} ({G_SOCK:g} deep)', b, 14.5, 16.7, 6.5, G_CORE_H - G_SOCK, G_CORE_H + 0.1)))
    balls = [add(Sphere(f'Steel ball in slot {a} (dia 6.0)', ((r1 - G_BALL_R - 0.1) * cos(radians(a)), (r1 - G_BALL_R - 0.1) * sin(radians(a)), 0.8 + G_BALL_R + 0.05), G_BALL_R)) for a in slot_a]
    # frame: a ring plate over the core, the cup wall, four lobes; four pins under it
    FT = 1.6                     # (1.8 before Rev 3.5: the two-way lobes added weight)
    frame = [add(Revolve(f'Frame plate over the core (r 13.7..25.2, {FT:g} thick)', [(13.7, 0.0), (25.2, 0.0), (25.2, FT), (13.7, FT)])),
             add(Revolve('Cup wall the ring sinks into', [(18.7, FT - 0.1), (19.9, FT - 0.1), (19.9, FT + 4.2), (19.3, FT + 4.8), (18.7, FT + 4.2)]))]
    # Five fat straight ridges across each lobe (Rev 3.6, the owner): five grooves 0.6 deep part
    # the lobe's crown into five rounded ribs, 5 deg apart, running straight up the skirt.
    # Waves on the skirt's top and underside (Rev 3.6, the owner): eight a turn, 0.4 high, the
    # underside a mirror of the top (it dips where the top rises), crests on the lobes and between.
    WV, WN = 0.4, 8
    wave = lambda a: cos(radians(WN * a))
    skirt_top = lambda a: FT + 1.2 * sym_head(a % 90, 45.0, 7.0, 22.0) + WV * wave(a)
    skirt_bot = lambda a: -3.6 - WV * wave(a)
    skirt_out = lambda a: gimbal_lobe_out(a) - gimbal_groove(a)
    frame.append(add(Polar('Rim skirt with four rounded lobes, each sloping down on both sides and parted into five fat straight ribs (outline per 90 deg); it hangs 3.6 down round the core', 0, 360, 25.15,
                           Fn(f'25.4 .. 26.6: a rounded lobe at d 45, sloping down 22 deg on both sides, less {GR_D:g}-deep grooves at d 45 +- 2.5, 7.5, 12.5', skirt_out),
                           Fn(f'-3.6 - {WV:g}*cos({WN}a): the underside waves, a mirror of the top; chamfered under the edge', lambda a, r: skirt_bot(a) + 0.8 * lin(skirt_out(a) - 1.0, skirt_out(a), r), 'ar'),
                           Fn(f'{FT:g} + 1.2 at the heads + {WV:g}*cos({WN}a) (waves), chamfered', lambda a, r: skirt_top(a) - 0.8 * lin(skirt_out(a) - 1.0, skirt_out(a), r), 'ar'), step=0.25)))
    for k in range(8):
        frame.append(cut(Prism(f'Sight window over a ball at {45 * k}', circle_pts(20.9 * cos(radians(45 * k)), 20.9 * sin(radians(45 * k)), 2.4, 28), -0.1, FT + 0.1)))
    for a in (0, 90, 180, 270):
        frame.append(add(rbox(f'Locking gate under the frame at {a + 45} (6.3 wide: it fills a slot\'s width)', a + 45, 14.8, 16.4, 6.3, -G_PIN, 0.05)))
    frame.append(cut(tri_mark('Index arrow (frame 0 deg)', 0, 22.4, 24.0, 0.8, FT - 0.3, FT + 0.1)))
    parts = {'core': Part('core', 'Gimbal 4D core: heavy disc with four ball slots', 'zamak', core, bevel=0.2, mirror=True, obj='Core'),
             'balls': Part('balls', 'Gimbal 4D steel balls (4, dia 6.0)', 'steel', balls, bevel=0.0, obj='Balls'),
             'frame': Part('frame', 'Gimbal 4D frame: plate, cup wall, four lobes, four pins', 'zamak_frame', frame, bevel=0.2, mirror=True, obj='Frame')}
    H = G_CORE_H + FT + 4.8
    modes = [Mode('lock', 'Lock Mode', {'core': Place(), 'balls': Place(), 'frame': Place(rot=45, z=G_CORE_H)}, H,
                  'Frame turned so its pins sit over the slots; it drops onto the core and the pins close each ball in the outer cell (r 19.6..23.9): the balls are rim weight.'),
             Mode('free', 'Free Mode', {'core': Place(), 'balls': Place(), 'frame': Place(rot=0, z=G_CORE_H + G_PIN - G_SOCK)}, H + G_PIN - G_SOCK,
                  'Frame turned 45 deg: its pins rest in shallow sockets between the slots, 1.6 mm higher, and the balls roll the whole slot: they settle against a wobble and soak up part of a blow.')]
    return Assembly('gimbal4d', 'Gimbal 4D', '4d', parts, modes, spin=1,
                    summary='Champion balance: a heavy zinc core with four radial slots, a 6.0 mm steel ball in each, under a frame with four lobes and four pins. Lock pins the balls at the rim for weight and spin; Free lets them roll, to steady the top and soak up blows.',
                    doc={'diameter': 2 * G_R, 'heights': {'lock': H, 'free': H + G_PIN - G_SOCK}, 'ring_seat': {'lock': G_CORE_H + FT, 'free': G_CORE_H + FT + G_PIN - G_SOCK}},
                    notes=['Lessons from a real gravity-ball wheel: it was light and left open holes, and lost to heavier defense wheels. This one is a solid 60 g class core with the balls inside it, and the frame\'s skirt closes the rim in both modes.',
                           'Lock: the frame\'s gates (6.3 wide, 0.05 clear of each slot wall) drop 2.6 mm into the slots\' square inner ends, r 14.8..16.4: each ball is kept in the outer cell, its centre r 19.6..20.8, the rim weight of a fixed ring, and the gates lock the frame\'s turn. Free: the gates sit in 1.0 deep sockets and the balls roll the whole slot, centre r 17.6..20.8.',
                           'Free: the gates sit in 1.0 deep sockets in posts at 45 deg between the slots; the frame stands 1.6 mm higher.',
                           'The lobes are rounded and slope down on both sides (Rev 3.5, the owner: defense slopes both ways): a blow glances off whichever side it meets, in either spin.',
                           'Rev 3.6: five fat straight ribs on each lobe (grooves 0.6 deep, 5 deg apart); the rounded outline is kept. The skirt\'s top and underside wave 0.4 up and down, eight a turn, mirror-symmetric.'],
                    index=[('Ball slots', [0, -90, -180, -270]), ('Frame pins (frame 0 deg)', [-45, -135, -225, -315]), ('Free sockets', [-45, -135, -225, -315])])

# ---- Spin tracks ---------------------------------------------------------------------
def blade_pts(a0, r0, r1, sweep, w0, w1, n=24):
    """A curved blade in plan: its centre line runs from (r0, a0) to (r1, a0 + sweep), its width
    w0 at the root and w1 at the tip, the tip rounded."""
    L, R_ = [], []
    for i in range(n + 1):
        t = i / n
        r = r0 + (r1 - r0) * t; a = radians(a0 + sweep * t ** 1.3)
        tt = min(1.0, t + 0.01); r2 = r0 + (r1 - r0) * tt; a2 = radians(a0 + sweep * tt ** 1.3)
        tb = max(0.0, t - 0.01); rb = r0 + (r1 - r0) * tb; ab = radians(a0 + sweep * tb ** 1.3)
        dx, dy = r2 * cos(a2) - rb * cos(ab), r2 * sin(a2) - rb * sin(ab)
        l = sqrt(dx * dx + dy * dy); nx, ny = -dy / l, dx / l
        w = (w0 + (w1 - w0) * t) / 2 * (sqrt(max(0.0, 1 - ((t - 0.85) / 0.15) ** 2)) if t > 0.85 else 1.0)
        x, y = r * cos(a), r * sin(a)
        L.append((x + nx * w, y + ny * w)); R_.append((x - nx * w, y - ny * w))
    return R_ + L[::-1]

def tw105():
    h = 10.5
    hubz = (2.0, 3.6)
    ops = track_ops(h, flutes=3)
    ops.append(add(Revolve('Turbine hub ring on the shaft', [(6.4, hubz[0]), (8.4, hubz[0]), (8.4, hubz[1]), (6.4, hubz[1])])))
    ops += [add(Prism(f'Turbine wing at {a}: swept back 38 deg, r 8.0..16.4', blade_pts(a, 8.0, 16.4, -38, 3.2, 2.0), hubz[0] + 0.2, hubz[1])) for a in (0, 120, 240)]
    ops.append(cut(ring('Wing ends taken off past r 14.4: the rubber tips go there', 14.4, 17.0, hubz[0] - 0.5, hubz[1] + 0.5)))
    track_p = Part('track', 'TW105 spin track', 'pc', ops, bevel=0.12, obj='Track')
    pads = Part('pads', 'TW105 rubber wing tips', 'rubber', [add(Prism(f'Rubber tip on wing {a}', blade_pts(a, 8.0, 16.4, -38, 3.2, 2.0), hubz[0] + 0.2, hubz[1])) for a in (0, 120, 240)]
                + [keep(ring('Only past r 14.45: the wing\'s last 2 mm, in rubber', 14.45, 17.0, hubz[0], hubz[1] + 0.1))], bevel=0.05, obj='Pads')
    return Assembly('tw105', 'TW105', 'track', {'track': track_p, 'pads': pads}, [Mode('as_built', 'As built', {'track': Place(), 'pads': Place()}, h, '')],
                    summary='Turbine-wing track: three wings swept back off a hub ring low on a 10.5 mm track, each tipped in rubber, dia 32.8. Banked hard, a rubber tip touches the floor and kicks the top forward: a rush for attackers.',
                    doc={'height': h, 'diameter': 32.8, 'game': 'tw105, skid r 0.38 at 0.2, rubber (drive)'}, sheet_r=18,
                    notes=['The rubber tips sit 1.8-3.5 mm up, 16.4 mm out: they meet a flat floor at a lean of about 24 deg, well before the wheel\'s rim.'])

def sk130():
    h = 13.0
    z0, z1 = 6.2, 7.6
    ops = track_ops(h, flutes=6)
    ops.append(add(Revolve('Spoke hub', [(6.4, z0), (8.6, z0), (8.6, z1), (6.4, z1)])))
    ops += [add(Prism(f'Curved spoke at {a}', blade_pts(a, 8.2, 16.2, 22, 2.2, 1.8, 16), z0 + 0.1, z1 - 0.1)) for a in range(0, 360, 60)]
    def edge(a):
        return 18.2 - 0.6 * (0.5 + 0.5 * cos(radians(a) * 12)) ** 3
    ops.append(add(Polar('Weight rim, twelve scallops (dia 36.4)', 0, 360, 15.6, Fn('18.2 - 0.6*(0.5+0.5cos(12a))^3', edge),
                         Fn(f'{z0:g} + 0.4*lin(17.2, 18.2, r)', lambda a, r: z0 + 0.4 * lin(17.2, 18.2, r), 'ar'),
                         Fn(f'{z1:g} - 0.4*lin(17.2, 18.2, r)', lambda a, r: z1 - 0.4 * lin(17.2, 18.2, r), 'ar'), step=0.5)))
    p = Part('track', 'SK130 spin track', 'pc', ops, bevel=0.12, obj='Track')
    return Assembly('sk130', 'SK130', 'track', {'track': p}, [Mode('as_built', 'As built', {'track': Place()}, h, '')],
                    summary='Spoke-disc track: six curved spokes carry a scalloped weight rim, dia 36.4, at mid height on a 13.0 mm track. It adds weight out at r 17 without standing in the way of the wheel\'s contact points, and a top passing under meets it.',
                    doc={'height': h, 'diameter': 36.4, 'game': 'sk130, disc r 0.42'}, sheet_r=20)

def sw170():
    h = 17.0
    stops = [add(Revolve('Lower stop flange', [(6.5, 1.4), (8.2, 1.4), (8.2, 2.2), (6.5, 2.2)])),
             add(Revolve('Upper retaining bead', [(6.5, 4.0), (7.7, 4.0), (7.7, 4.6), (6.5, 4.6)]))]
    track_p = Part('track', 'SW170 spin track', 'pc', track_ops(h, flutes=6) + stops, bevel=0.12, obj='Track')
    ring_ops = [add(Revolve('Free wing ring (bore 14.4)', [(7.2, 2.3), (9.8, 2.3), (9.8, 3.9), (7.2, 3.9)], 96))]
    ring_ops += [add(Prism(f'Swept wing at {a}, its tip rounded underneath', blade_pts(a, 9.4, 16.0, 30, 4.0, 2.6, 20), 2.4, 3.8)) for a in (0, 120, 240)]
    ring_p = Part('ring', 'SW170 free wing ring', 'pom', ring_ops, bevel=0.1, obj='Ring')
    return Assembly('sw170', 'SW170', 'track', {'track': track_p, 'ring': ring_p}, [Mode('as_built', 'As built', {'track': Place(), 'ring': Place()}, h, '')],
                    summary='Sky-wing track: a tall 17.0 mm track with a free ring of three swept wings low on it, dia 32. Late in the spin, leaning, a wing tip lands first and the ring rolls with the floor: the top keeps turning on it.',
                    doc={'height': h, 'diameter': 32.0, 'game': 'sw170, skid r 0.37 at 0.15, free'}, sheet_r=18,
                    notes=['Held between the lower flange (r 8.2) and the bead (r 7.7), 0.1 mm clear of each: it turns on its own.'])

# ---- Performance tips ----------------------------------------------------------------
def tip_body(h, z0, label='Body'):
    ops = [add(Revolve(f'{label}: ribbed band and neck', [(4.0, z0), (7.25, z0), (7.25, 6.4), (6.4, 6.9), (5.0, 6.9), (5.0, h - 2.7), (4.0, h - 2.7)], 96))]
    ops += [cut(rbox(f'Grip rib groove at {a}', a, 6.9, 7.6, 0.8, max(z0 + 0.2, 4.6), 6.6)) for a in range(0, 360, 360 // 16)]
    return ops + tip_top(h)

def tip_clutch_flat():
    h, DROP = 9.6, 1.2
    body = tip_body(h, 3.0, 'Clutch body') + [add(Revolve('Clutch housing', [(2.2, 1.4), (6.2, 1.4), (6.2, 3.1), (2.2, 3.1)], 96)),
                                              cut(Revolve('Ball guide bore', [(0, 0.0), (2.25, 0.0), (2.25, 6.4), (0, 6.4)]))]
    body += [cut(Polar(f'Clutch weight pocket at {a}', a - 22, a + 22, 3.0, 5.8, 1.6, 3.2)) for a in (0, 120, 240)]
    flat = [add(Revolve('Rubber flat ring (face r 2.4..6.0)', [(2.4, 0.0), (5.8, 0.0), (6.1, 0.3), (6.1, 1.4), (2.4, 1.4)], 96))]
    ball = [add(Revolve('POM ball core on its stem (ball dia 4.4)', [(0, 0.0)] + [(2.2 * sin(radians(t)), 2.2 - 2.2 * cos(radians(t))) for t in range(10, 91, 10)] + [(1.6, 2.4), (1.6, 6.2), (0, 6.2)], 48))]
    parts = {'body': Part('body', 'Clutch Flat body', 'pom', body, bevel=0.1, obj='Body'), 'flat': Part('flat', 'Rubber flat ring', 'rubber', flat, bevel=0.05, obj='Flat'),
             'ball': Part('ball', 'Ball core', 'pom', ball, bevel=0.05, obj='Ball')}
    modes = [Mode('flat', 'Fast: rubber flat down', {'body': Place(), 'flat': Place(), 'ball': Place(z=0.3)}, h, 'Spinning fast, the three clutch weights fly out and hold the ball core up 0.3 inside the flat: the rubber flat rides the floor.'),
             Mode('ball', 'Slow: ball down', {'body': Place(z=DROP), 'flat': Place(z=DROP), 'ball': Place(z=0.0)}, h + DROP, 'Below the clutch speed the weights let go and the ball core drops 1.5 mm: the top stands on the ball and settles.')]
    return Assembly('tip_cf', 'Clutch Flat (CF)', 'tip', parts, modes,
                    summary='A rubber flat ring round a ball core on a centrifugal clutch: it attacks on the rubber while spinning fast, then drops onto the ball to settle and last.',
                    doc={'diameter': 14.5, 'height': h, 'game': 'cf: rubber flat -> ball at gauge 0.45 (shiftAt)'}, sheet_r=13)

def tip_free_ball():
    h = 9.4
    body = tip_body(h, 3.6, 'Bearing body') + [add(Revolve('Bearing cup: a ring round the ball, a ledge over the race', [(4.0, 1.6), (4.6, 1.6), (4.8, 1.8), (4.8, 3.7), (3.0, 3.7), (3.0, 3.6), (4.0, 3.6)], 96))]
    ball = [add(Sphere('Steel ball (dia 5.6)', (0, 0, 2.8), 2.8))]
    race = [add(Revolve('Bearing race ring with 8 needle rollers (shown as a ring)', [(2.95, 2.4), (3.9, 2.4), (3.9, 3.5), (2.95, 3.5)], 64))]
    parts = {'body': Part('body', 'Free Ball body', 'pom', body, bevel=0.1, obj='Body'), 'ball': Part('ball', 'Steel ball', 'steel', ball, bevel=0.0, obj='Ball'),
             'race': Part('race', 'Bearing race', 'steel', race, bevel=0.02, obj='Race')}
    return Assembly('tip_fb', 'Free Ball (FB)', 'tip', parts, [Mode('as_built', 'As built', {k: Place() for k in parts}, h, '')],
                    summary='A dia 5.6 steel ball turning on its own in a bearing cup: the floor barely touches the spin. It does not roll the top round the bowl; it parks and lasts.',
                    doc={'diameter': 14.5, 'height': h, 'game': 'fb: ball, free'}, sheet_r=13)

def tip_gear_flat():
    h = 9.0
    def edge(a):
        return 4.6 + 0.55 * (1 if (a % 22.5) < 11.25 else 0) * 1.0
    face = [add(Polar('Gear face: 16 teeth round a dia 9.2 flat', 0, 360, 0.0, Fn('4.6, teeth to 5.15 (16, square)', lambda a: 4.6 + 0.55 * ss(2, 4, a % 22.5) * (1 - ss(13, 15, a % 22.5))),
                      0.0, Fn('1.6 - 0.3 at the teeth\' tips', lambda a, r: 1.6 - 0.3 * lin(4.6, 5.15, r), 'ar'), step=0.25)),
            add(Revolve('Cone from the gear to the body', [(0, 1.5), (4.6, 1.5), (6.2, 3.2), (6.2, 3.8), (0, 3.8)], 96))]
    body = face + tip_body(h, 3.6, 'Body')
    return Assembly('tip_gf', 'Gear Flat (GF)', 'tip', {'tip': Part('tip', 'Gear Flat tip', 'pom', body, bevel=0.08, obj='Tip')}, [Mode('as_built', 'As built', {'tip': Place()}, h, '')],
                    summary='A dia 9.2 flat with sixteen square teeth round its edge. Riding its edge, the teeth bite and drive it hard; on a stadium\'s gear rail they mesh and it dashes.',
                    doc={'diameter': 14.5, 'height': h, 'game': 'gf: flat, high drive, meshes with gear rails'}, sheet_r=13)

def tip_rubber_ball():
    h = 9.8
    R_ = 6.2
    rub = [add(Revolve(f'Wide rubber ball (dia {2 * R_:g}), cut flat at the top', [(0, 0.0)] + [(R_ * sin(radians(t)), R_ - R_ * cos(radians(t))) for t in range(6, 72, 5)] + [(R_ * sin(radians(71.2)), 4.2), (0, 4.2)], 96))]
    body = tip_body(h, 4.25, 'Body') + [add(Revolve('Retaining lip over the rubber\'s rim', [(5.9, 4.25), (6.6, 4.25), (6.6, 4.9), (5.9, 4.9)], 96))]
    parts = {'body': Part('body', 'Rubber Ball body', 'pom', body, bevel=0.1, obj='Body'), 'ball': Part('ball', 'Rubber ball', 'rubber', rub, bevel=0.05, obj='Ball')}
    return Assembly('tip_rb', 'Rubber Ball (RB)', 'tip', parts, [Mode('as_built', 'As built', {k: Place() for k in parts}, h, '')],
                    summary='The widest rubber tip: a rubber ball dia 12.4, cut at dia 11.7 where it meets the body. It grips the floor to stand up to hits and wanders round the middle with a gripping, aggressive ball movement, but it costs stamina.',
                    doc={'diameter': 14.5, 'height': h, 'game': 'rb: ball r 0.144, mu high'}, sheet_r=13)

def assemblies():
    return [forgewing(), regent(), cinder(), viper(), gimbal4d(), tw105(), sk130(), sw170(),
            tip_clutch_flat(), tip_free_ball(), tip_gear_flat(), tip_rubber_ball()]
