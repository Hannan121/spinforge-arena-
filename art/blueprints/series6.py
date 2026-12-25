# Spinforge Arena blueprints, Series 6: the regular wheels redrawn with hooks that bite.
# The owner: smash attacks should ring tops out too, not only upper attacks; stamina wheels
# should have a chance of being rung out, attackers should smash each other out, defenders
# rarely. The game now gives a hook a bite (HOOK_BITE, lesson 67): where an attacker's sheer
# face meets a wheel's own sheer face, far more of the rims' speed becomes a shove. So each
# wheel's hooks are sized by its role, and drawn as part of its motif (the Series 3.1 hooks
# were thin flaps on a tall plain wall and looked torn off).
#
# Every wheel here: the Series 5 deck and cup (fw_base), a continuous rim band so the gaps
# between heads stay shallow (only the hook bites, not a deep gap), sculpted heads (atk_block)
# with a clean sheer face, a rounded back and a bite lip stepping in under the head.
#
# Spin direction (lesson 64): drawn with the rim moving toward +a, then mirrored (y -> -y), so
# on the built wheel the sheer faces lead in right spin.
from math import pi, sin, cos, radians
from spec import *  # noqa: F401,F403
from series3 import fw_base, FW_DECK, FW_CUP
from series4 import atk_block, grooves, ring_on
from series5 import single5

def rim_band(label, r_out, top, r_in=19.9):
    """The continuous band under the heads: the wheel's weight at the rim, and the floor of every gap."""
    return add(Revolve(label, [(r_in, 0.0), (r_out - 0.6, 0.0), (r_out, 0.6), (r_out, top - 0.6), (r_out - 0.6, top), (r_in, top)]))

def channel(r0, r1, h):
    """Hollow under the band: weight trimmed from the inside, so what is left is out at the rim."""
    return cut(Revolve(f'Underside channel (r {r0:g}..{r1:g}, {h:g} deep): weight trimmed, the rest stays at the rim', [(r0, -0.1), (r1, -0.1), (r1, h - 0.4), (r1 - 0.4, h), (r0, h)]))

def claw_line(label, c, d0, d1, out, top, inset=1.5, w=0.55, depth=0.5, curl=0.9):
    """An incised line running along the head's outer edge, inset from it, out to the hook's tip:
    it draws the head as a claw curling to a point (in place of a block stuck on top)."""
    return cut(Polar(label, c + d0, c + d1, Fn(f'outline - {inset:g}', lambda a: out(a - c) - inset - w / 2 + curl * lin(d0, d1, a - c)),
                     Fn(f'outline - {inset:g} + {w:g}', lambda a: out(a - c) - inset + w / 2 + curl * lin(d0, d1, a - c)),
                     Fn(f'top - {depth:g}', lambda a, r: top(a - c) - 0.7 - depth, 'ar'), 40.0, step=0.3, rows=[0.0, 0.5, 1.0]))

# ---- Granite (pro, defense): four stone crags, small hooks ------------------------------
# Defense: rung out rarely, alike in either spin (the owner: defense wheels symmetric). Each crag
# rises from both ends to a peak in the middle and stands on a short hook (1.3 mm) at each end,
# so a blade bites it the same, and as rarely, from either side.
G_BAND, G_SPAN = 23.0, 80.0

def granite_out(d):
    t = d / G_SPAN
    ends = min(ss(0.0, 2.5, d), ss(G_SPAN, G_SPAN - 2.5, d))
    return G_BAND + ends * (1.3 + 0.6 * sin(pi * min(1.0, max(0.0, t))))

def granite_top(d):
    return 6.0 + 1.8 * sin(pi * min(1.0, max(0.0, d / G_SPAN))) ** 0.9

def granite():
    R, H = 25.0, 7.8
    ops = fw_base('Granite', [(c + 45, 18) for c in (0, 90, 180, 270)])
    ops.append(rim_band(f'Rim band (r 19.9..{G_BAND:g}, Z 0..4.6): the weight at the rim and the floor of the gaps', G_BAND, 4.6))
    for c in (0, 90, 180, 270):
        c0 = c + 5
        ops.append(atk_block(f'Crag {c0:g}..{c0 + G_SPAN:g}: symmetric, rising to a peak at {c0 + 40:g}, a 1.3 mm hook at each end', c0, G_SPAN, granite_out, granite_top, ridge=1.1))
        ops.append(claw_line(f'Crag edge line, {c0 + 4:g}..{c0 + G_SPAN - 4:g}', c0, 4, G_SPAN - 4, granite_out, granite_top, curl=0.0))
        # strata: cracks across the crag, placed symmetrically, like layers in the stone
        ops += grooves('Stratum crack', c0, (22, 40, 58), granite_top, r0=21.2, r1=25.3, w=0.7, depth=0.55)
    ops.append(channel(20.4, 22.3, 3.3))
    return single5('granite', 'Granite', R, ops, H,
                   'Pro defense, symmetric: four stone crags on a heavy rim band. Each rises from both ends to a peak in the middle, with stratum cracks across it, and stands on a short hook at each end. Blows slide over the crags in either spin; only a blade meeting a hook square can bite, so it is rung out rarely.',
                   {'diameter': 2 * R, 'height': H, 'game_weight': 44, 'lip': 1.05},
                   ['Symmetric (the owner: defense wheels symmetric): a 1.3 mm hook at both ends of every crag, so it bites, rarely, the same in either spin (HOOK_BITE). The band under the gaps keeps them shallow.',
                    'Catch lip 1.05 (was 1.3): no scooped underside, so an upper attack rarely lifts it (lesson 67: Updraft rang the old Granite out 9 times in 10).'])

# ---- Pyre (pro, stamina): six flame tongues, alternate ones turned round, arrows between ----
# Symmetric (the owner): every other tongue is mirrored, so the tongues pair up face to face.
# Between each pair's two sheer faces stands a small arrowhead pointing straight out; between
# the swept tails a narrow gap 2.2 mm deep parts the rim (the owner: not a continuous wheel; a
# blade can hook it). The arrows give an attacker something hard to recoil from. Mirror-symmetric about each arrow, so three hooks (2.1 mm)
# lead in either spin, and it is rung out the same either way round.
P_BAND, P_SPAN, P_PITCH = 22.4, 52.5, 60.0

def pyre_out(d):
    if d <= 46: return P_BAND + 2.1 * sin(min(1.0, d / 46) * pi / 2) ** 2
    if d <= 50: return 24.5
    return 24.5 - 2.1 * lin(50, 52.5, d)

def pyre_top(d):
    return 7.0 + 2.6 * min(1.0, d / 50) ** 1.6

def pyre():
    R, H = 24.6, 9.6
    ops = fw_base('Pyre', [(k * P_PITCH + 116.25 - 60 * (k % 2), 4) for k in range(0, 6, 2)] + [(k * P_PITCH + 56.25, 3) for k in range(0, 6, 2)])
    ops.append(rim_band(f'Rim band (r 19.9..{P_BAND:g}, Z 0..5.8): a flywheel ring, the weight out at the rim', P_BAND, 5.8))
    for k in range(6):
        c = k * P_PITCH
        if k % 2 == 0:   # tail at c, face at c + 52.5
            out, top, d_of = pyre_out, pyre_top, (lambda a, c=c: a - c)
            ops.append(atk_block(f'Flame tongue {k + 1} from {c:g}: rising to its tip and curling into a 2.1 mm hook at {c + 50:g}..{c + P_SPAN:g}', c, P_SPAN, out, top, ramp=(1.5, 34, 52.5), rin=21.0, ridge=0.7, ch_out=1.6))
        else:            # turned round: face at c, tail at c + 52.5
            out, top = (lambda d: pyre_out(P_SPAN - d)), (lambda d: pyre_top(P_SPAN - d))
            d_of = lambda a, c=c: P_SPAN - (a - c)
            ops.append(atk_block(f'Flame tongue {k + 1}, turned round: a 2.1 mm hook at {c:g}..{c + 2.5:g}, its tail at {c + P_SPAN:g}', c, P_SPAN, out, top, ramp=(1.5, 18.5, 0.0), rin=21.0, ridge=0.7, ch_out=1.6))
    for k in range(0, 6, 2):
        m = k * P_PITCH + (P_SPAN + P_PITCH) / 2      # between the two sheer faces
        ops.append(add(local_poly(f'Arrow at {m:g}, pointing straight out between two hooks', m,
                                  [(20.6, -0.5), (22.7, -0.5), (22.7, -1.25), (24.2, 0.0), (22.7, 1.25), (22.7, 0.5), (20.6, 0.5)], 0.0, 6.6)))
    for k in range(1, 6, 2):
        g = k * P_PITCH + (P_SPAN + P_PITCH) / 2      # where two swept tails meet
        ops.append(cut(Polar(f'Gap between the tails at {g:g}: 1 mm wide, 2.2 mm deep, through the rim to r 20.2', g - 1.2, g + 1.2, 20.2, 26.0, -0.1, 20.0)))
    ops.append(channel(20.4, 21.9, 3.4))
    return single5('pyre', 'Pyre', R, ops, H,
                   'Pro stamina, symmetric: six smooth, rounded tongues of flame on a heavy flywheel band, every other one turned round, so they pair up face to face. A small arrowhead points straight out between each pair of hooks; the swept tails meet across a narrow gap 2.2 mm deep, where a blade can hook it. Three hooks lead in either spin: an attacker can bite it out either way round, and its weight stays at the rim.',
                   {'diameter': 2 * R, 'height': H, 'game_weight': 42, 'lip': 1.25},
                   ['Smooth, rounded tongues standing on the outer rim only (r 21.0 out), the inside hollowed under the band: little drag and the weight carried out at the rim, for a long spin.',
                    'Mirror-symmetric about each arrow: three 2.1 mm hooks lead in either spin (was six, all one way).',
                    'Arrows: 2.5 mm wide, tip at r 24.2 (0.3 inside the hooks\' tips), 6.6 high.',
                    'Gaps between the tails: 1 mm wide, 2.2 mm deep (to r 20.2), through the full height: the rim is three pairs, not one ring, and a blade can hook a gap.',
                    'Bite lip under each hook: the underside rises 1.5 mm over the 18 deg before it (catch lip 1.25).'])

# ---- Paradox (pro, balance): five rounded lobes, each ending in a hook ------------------
# Balance: average to good at everything. Five round lobes deflect most blows and keep the
# weight out; each ends in a hook deep enough (2.3 mm) that an attacker beats it sometimes.
X_BAND = 22.9

def paradox_out(d):
    if d <= 62: return X_BAND + 2.0 * sin(min(1.0, d / 40) * pi / 2) ** 0.7
    return 24.9 - 2.3 * lin(62, 65, d)

def paradox_top(d):
    return 6.8 + 1.6 * sin(min(1.0, d / 40) * pi / 2) ** 0.7

def paradox():
    R, H = 25.0, 8.4
    ops = fw_base('Paradox', [(c + 68.5, 3) for c in range(0, 360, 72)] + [(c + 30, 16) for c in range(0, 360, 72)])
    ops.append(rim_band(f'Rim band (r 19.9..{X_BAND:g}, Z 0..4.6)', X_BAND, 4.6))
    for c in range(0, 360, 72):
        ops.append(atk_block(f'Lobe from {c}: a rounded lobe 2.0 mm proud, a 2.3 mm hook at {c + 62:g}..{c + 65:g}', c, 65, paradox_out, paradox_top, ramp=(1.2, 48, 65), ridge=1.0))
        ops.append(cut(local_poly(f'Keystone sunk 0.5 into lobe {c}', c + 34, [(21.4, -2.0), (23.8, -1.5), (23.8, 1.5), (21.4, 2.0)], paradox_top(34) - 1.6, 20.0)))
        ops.append(claw_line(f'Claw line curling out to the hook at {c + 62:g}', c, 44, 62.5, paradox_out, paradox_top))
    ops.append(channel(20.4, 22.3, 3.4))
    return single5('paradox', 'Paradox', R, ops, H,
                   'Pro balance: five rounded lobes on a heavy band, each with a keystone sunk in its crown and a claw line curling out to a hook. Round enough to defend and last; a hook deep enough that a good attacker can bite it.',
                   {'diameter': 2 * R, 'height': H, 'game_weight': 46, 'lip': 1.1},
                   ['Five is odd: no two hooks meet a blade at once. Hooks 2.3 mm: between Granite (1.8, rarely rung out) and Pyre (2.1, six of them).'])

# ---- shapes shared by the rest --------------------------------------------------------
def sym_out(band, step, rise, span, edge=2.5, pw=1.0):
    """A symmetric head over d = 0..span: a sheer step of `step` at both ends, rising `rise` more
    to a crown in the middle. It bites (rarely, for a small step) the same in either spin."""
    def f(d):
        ends = min(ss(0.0, edge, d), ss(span, span - edge, d))
        return band + ends * (step + rise * sin(pi * min(1.0, max(0.0, d / span))) ** pw)
    return f

def sym_top(base, rise, span, pw=0.9):
    return lambda d: base + rise * sin(pi * min(1.0, max(0.0, d / span))) ** pw

def one_out(band, peak, span, face=2.6, crown=None, pw=2.0):
    """A one-way head: a back rising from the band to `peak`, a crown, then a sheer face (the hook)
    dropping back to the band over its last `face` deg."""
    crown = crown if crown is not None else span - face - 6
    def f(d):
        if d <= crown: return band + (peak - band) * sin(min(1.0, d / crown) * pi / 2) ** pw
        if d <= span - face: return peak
        return peak - (peak - band) * lin(span - face, span, d)
    return f

def sym_wheel(id, name, R, n, span, band, out, top, band_top, windows, details, ch, H, summary, doc, notes, blk=None):
    ops = fw_base(name, windows)
    ops.append(rim_band(f'Rim band (r 19.9..{band:g}, Z 0..{band_top:g})', band, band_top))
    for k in range(n):
        c0 = k * 360.0 / n + (360.0 / n - span) / 2
        ops.append(atk_block(f'Head {k + 1} at {c0:g}..{c0 + span:g}: symmetric, a sheer step at both ends', c0, span, out, top, **(blk or {'ridge': 1.0})))
        ops += details(c0)
    if ch: ops.append(channel(*ch))
    return single5(id, name, R, ops, H, summary, doc, notes)

def one_wheel(id, name, R, n, span, band, out, top, band_top, windows, details, ch, H, summary, doc, notes, ramp=None):
    ops = fw_base(name, windows)
    ops.append(rim_band(f'Rim band (r 19.9..{band:g}, Z 0..{band_top:g})', band, band_top))
    for k in range(n):
        c0 = k * 360.0 / n
        ops.append(atk_block(f'Head {k + 1} from {c0:g}: a back rising to a crown, a hook at {c0 + span:g}', c0, span, out, top, ramp=ramp, ridge=1.1))
        ops += details(c0)
    ops.append(channel(*ch))
    return single5(id, name, R, ops, H, summary, doc, notes)

def crenels(c0, ds, top, r0=21.6, w=2.2, depth=0.8):
    """Square notches across a head's top: battlements."""
    return [cut(Polar(f'Crenel at {c0 + d:g}', c0 + d - w / 2, c0 + d + w / 2, r0, 26.0, Fn(f'top - {depth:g}', lambda a, r, d=d: top(d) - depth - 1.0, 'ar'), 40.0, step=0.3)) for d in ds]

# ---- Rampart (pro, defense): the wall ----------------------------------------------------
# The hardest to ring out: a heavy ring with four low battlements, each on a step of only 0.9 mm
# at both ends. Beaten by stamina, rarely by a blade.
RA_SPAN, RA_BAND = 56.0, 23.6
ra_out = sym_out(RA_BAND, 0.9, 0.4, RA_SPAN)
ra_top = sym_top(6.0, 0.6, RA_SPAN)

def rampart():
    return sym_wheel('rampart', 'Rampart', 25.0, 4, RA_SPAN, RA_BAND, ra_out, ra_top, 5.0, [(c, 16) for c in (0, 90, 180, 270)],
                     lambda c0: crenels(c0, (14, 28, 42), ra_top),
                     (20.4, 22.9, 0.6), 6.6,
                     'Pro defense, symmetric: the wall. A heavy ring with four low battlements, crenellated on top, each standing on a step of only 0.9 mm at both ends. Almost round: blows slide off in either spin, and a blade bites a battlement only now and then.',
                     {'diameter': 50.0, 'height': 6.6, 'game_weight': 44, 'lip': 1.0},
                     ['Steps 0.9 mm at both ends: the smallest hooks of all, so it is rung out rarely (HOOK_BITE); beaten mainly by stamina.', 'Catch lip 1.0 (was 1.4): nothing under the rim for an upper attack.'])

# ---- Bastion (pro, defense): armour bulges, ribbed like a tyre ----------------------------
BA_SPAN, BA_BAND = 50.0, 23.2
ba_out = sym_out(BA_BAND, 1.1, 0.6, BA_SPAN)
ba_top = sym_top(6.2, 1.0, BA_SPAN)

def bastion():
    return sym_wheel('bastion', 'Bastion', 25.0, 6, BA_SPAN, BA_BAND, ba_out, ba_top, 5.0, [(c, 12) for c in range(0, 360, 60)],
                     lambda c0: grooves('Tyre rib', c0, (13, 21, 29, 37), ba_top, r0=21.4, r1=25.3, w=0.7, depth=0.55),
                     (20.4, 22.6, 1.5), 7.2,
                     'Pro defense, symmetric: a heavy armour rim with six bulges ribbed like a tyre, each standing on a 1.1 mm step at both ends. Blows glance off the bulges in either spin; a blade square on a step bites, so it can be rung out, but rarely.',
                     {'diameter': 50.0, 'height': 7.2, 'game_weight': 45, 'lip': 1.1},
                     ['Six steps of 1.1 mm at both ends: more to bite than Rampart, less than Granite\'s crags.', 'Catch lip 1.1 (was 1.4: Aerostrike rang the old Bastion out 6 times in 10).'])

# ---- Regent (pro, balance/defense): six crowned heads ---------------------------------
# The Series 5 crown, now on a small step at each foot: the heads still slope down both sides.
RE_SPAN, RE_BAND = 38.0, 23.0
re_out = sym_out(RE_BAND, 1.0, 0.8, RE_SPAN)

def re_top(d):
    from series5 import tri
    m = RE_SPAN / 2
    crown = max(tri((d - m) / 3.5), 0.7 * tri((d - m + 6) / 3.0), 0.7 * tri((d - m - 6) / 3.0))
    return 6.0 + 0.6 * sin(pi * min(1.0, max(0.0, d / RE_SPAN))) + 2.2 * crown

def regent():
    def det(c0):
        return [cut(ring_on(f'Jewel ring on head {c0 + RE_SPAN / 2:g}', 23.1, c0 + RE_SPAN / 2, 0.7, 1.05, 7.0, 9.6))]
    return sym_wheel('regent', 'Regent', 24.8, 6, RE_SPAN, RE_BAND, re_out, re_top, 5.3, [(c + 30, 10) for c in range(0, 360, 60)], det,
                     None, 8.7,
                     'Pro balance (defense), symmetric: a heavy band with six crowned heads. Each slopes down on both sides to a 1.0 mm step at its feet, three crown points and a jewel on top. Blows glance off either way; a blade square on a foot bites now and then.',
                     {'diameter': 49.6, 'height': 8.7, 'game_weight': 46, 'lip': 1.05},
                     ['Rev 3.6: the Series 5 crowned heads, now standing on a 1.0 mm step at both feet (HOOK_BITE), still sloping both ways above it.'])

# ---- Kindle (pro, stamina): three flame blocks, symmetric ---------------------------------
KI_SPAN, KI_BAND = 106.0, 22.8
ki_out = sym_out(KI_BAND, 1.6, 0.5, KI_SPAN)

def ki_top(d):
    from series5 import tri
    m = KI_SPAN / 2
    tongues = max(tri((d - m) / 9.0), 0.7 * tri((d - m + 24) / 8.0), 0.7 * tri((d - m - 24) / 8.0))
    return 5.4 + 0.8 * sin(pi * min(1.0, max(0.0, d / KI_SPAN))) + 2.6 * tongues

def kindle():
    return sym_wheel('kindle', 'Kindle', 25.0, 3, KI_SPAN, KI_BAND, ki_out, ki_top, 4.6, [(c, 14) for c in (0, 120, 240)],
                     lambda c0: grooves('Flame facet', c0, (KI_SPAN / 2 - 12, KI_SPAN / 2 + 12), ki_top, r0=21.4, r1=25.3, w=0.6, depth=0.5),
                     (20.4, 22.2, 3.7), 8.7,
                     'Pro stamina, symmetric: three flame blocks on a flywheel band, each with three tongues of flame (the middle one tallest) and a 1.6 mm step at both ends. The weight stays at the rim; three hooks either way give an attacker something to bite, so it can be rung out.',
                     {'diameter': 50.0, 'height': 8.7, 'game_weight': 42, 'lip': 1.2},
                     ['Steps 1.6 mm at both ends of each block: stamina is meant to be beaten by attack (HOOK_BITE), the same in either spin.'])

# ---- Cinder (rookie, stamina): two big and two small flames, swept at both ends -----------
# The owner: more swept, rounded, four flames (two big ones opposite each other, two smaller
# between them), symmetric, the ends swept, with tiny deep gaps between them. Each flame is
# mirror-symmetric: a rounded crest in its middle (1.8 mm proud on the big flames, 1.2 on the
# small) sweeping down both ways to a thin tail at each end; the tails meet across tiny gaps
# (1 mm) cut deep through the band, which is where a blade can catch it. Low and smooth, the
# weight in a tall band at the rim (lesson 70), about 40 g.
CI_BAND = 23.3
CI_GAP = 2.4     # a tiny gap (1 mm) between neighbouring tails, cut deep through the band
CI_FLAMES = [(-56.0, 112.0, 1.8, 1.9), (58.4, 63.2, 1.2, 1.1), (124.0, 112.0, 1.8, 1.9), (238.4, 63.2, 1.2, 1.1)]   # start, span, crest, rise

CI_TIP = 0.9    # the tails stay this proud of the band right to the end, where they come to a point
def ci_flame(span, crest, rise):
    def x(d): return min(1.0, max(0.0, d / span))
    def out(d): return CI_BAND + CI_TIP + (crest - CI_TIP) * sin(pi * x(d)) ** 1.1
    def top(d): return 5.5 + 0.5 + (rise - 0.5) * sin(pi * x(d)) ** 1.1
    return out, top

def ci_point(label, tip, length, sign, out_at):
    # a V-slot under a tail: narrow where it starts, opening to the tip, so the tail is left a
    # thin swept point standing free (0.6 mm at its end)
    a0, a1 = (tip - length, tip) if sign > 0 else (tip, tip + length)
    def r1(a):
        t = (a - a0) / length if sign > 0 else (a1 - a) / length
        return 21.1 + (out_at - 0.6 - 21.1) * max(0.0, min(1.0, t)) ** 1.3
    return cut(Polar(label, a0, a1, 21.0, Fn('opening toward the tip', r1), -0.1, 20.0, step=0.3))

def cinder():
    ops = fw_base('Cinder', [(c, 14) for c in (45, 135, 225, 315)])
    ops.append(rim_band(f'Rim band (r 19.9..{CI_BAND:g}, Z 0..5.5): a tall flywheel ring, the weight out at the rim', CI_BAND, 5.5))
    for c, span, crest, rise in CI_FLAMES:
        half = span / 2
        out, top = ci_flame(span, crest, rise)
        size = 'Big' if span > 80 else 'Small'
        ops.append(atk_block(f'{size} flame {c:g}..{c + span:g}: a rounded crest {crest:g} mm proud in its middle, swept down both ways to a thin tail', c, span, out, top, rin=21.0, ridge=0.5, ch_out=1.4))
        ops.append(cut(ring_on(f'Ember on the crest of flame {c + half:g}', 23.6, c + half, 0.5, 0.8, top(half) - 0.5, 9.0)))
        ops.append(claw_line(f'Flame line {c:g}, one way', c, half + 4, span - 6, out, top, curl=0.6))
        ops.append(claw_line(f'Flame line {c:g}, the other way', c, 6, half - 4, out, top, curl=-0.6))
        L = 9.0 if span > 80 else 6.5
        ops.append(ci_point(f'Point at the leading tail of flame {c:g}', c, L, -1, out(0)))
        ops.append(ci_point(f'Point at the trailing tail of flame {c:g}', c + span, L, 1, out(span)))
    for g in (57.2, 122.8, 237.2, 302.8):
        ops.append(cut(Polar(f'Gap between two tails at {g:g}: 1 mm wide, cut deep through the rim to r 20.2', g - CI_GAP / 2, g + CI_GAP / 2, 20.2, 26.0, -0.1, 20.0)))
    ops.append(channel(20.4, 22.35, 5.0))
    return single5('cinder', 'Cinder', 25.1, ops, 7.4,
                   'Rookie stamina, symmetric: a ring of fire. Two big flames opposite each other and two small ones between them, each a rounded crest with an ember at its heart, swept out both ways to sharp swept-back points that face each other across tiny deep gaps. Smooth and low, its weight out at the rim, so it spins on; a blade can catch it in the gaps, the same in either spin.',
                   {'diameter': 50.2, 'height': 7.4, 'game_weight': 40, 'lip': 1.2},
                   ['Mirror-symmetric about the middle of every flame and every gap: crests 1.8 mm proud on the big flames, 1.2 mm on the small, swept out to a point at both ends: each tail stays 0.9 mm proud and a V-slot under it leaves a free point 0.6 mm thick; no hook faces, only the points and the 1 mm gaps for a blade to catch.',
                    'Flames stand on the outer rim only (r 21.0 out); the band is tall and the inside hollowed under it: little drag and the weight at the rim (lesson 70).'])

# ---- Orbit (rookie, stamina): four rails, symmetric ---------------------------------------
OR_SPAN, OR_BAND = 80.0, 24.2
or_out = sym_out(OR_BAND, 1.4, 0.2, OR_SPAN)
or_top = sym_top(4.2, 0.6, OR_SPAN)

def orbit():
    return sym_wheel('orbit', 'Orbit', 25.8, 4, OR_SPAN, OR_BAND, or_out, or_top, 3.6, [(c + 45, 22) for c in (0, 90, 180, 270)],
                     lambda c0: [cut(ring_on(f'Moon on rail {c0 + OR_SPAN / 2:g}', 24.2, c0 + OR_SPAN / 2, 0.6, 1.0, 3.6, 6.0))],
                     (20.4, 23.4, 2.9), 6.6,
                     'Rookie stamina, symmetric: a thin flywheel with four orbit rails, each with a moon set in it, standing on a 1.4 mm step at both ends. Light, its weight right out at the rim; four hooks either way, so a blade can bite it out.',
                     {'diameter': 51.6, 'height': 6.6, 'game_weight': 36, 'lip': 1.15},
                     ['Rev 3.6: four 1.4 mm steps at the rails\' ends replace the slits and fins.'])

# ---- Crest (pro, balance): three heavy lobes, one way -------------------------------------
CR_SPAN, CR_BAND = 112.0, 22.8
cr_out = one_out(CR_BAND, 24.9, CR_SPAN, face=3.0, crown=60, pw=0.7)
cr_top = lambda d: 6.0 + 1.6 * sin(min(1.0, d / 60) * pi / 2) ** 0.7

def crest():
    return one_wheel('crest', 'Crest', 25.0, 3, CR_SPAN, CR_BAND, cr_out, cr_top, 4.6, [(c + 116, 4) for c in (0, 120, 240)] + [(c + 50, 18) for c in (0, 120, 240)],
                     lambda c0: [claw_line(f'Crest line on lobe {c0}', c0, 50, CR_SPAN - 2.6, cr_out, cr_top)]
                                + [cut(local_poly(f'Crest plate sunk into lobe {c0}', c0 + 70, [(21.4, -3.0), (23.8, -2.4), (23.8, 2.4), (21.4, 3.0)], cr_top(70) - 1.5, 20.0))],
                     (20.4, 22.2, 3.8), 7.6,
                     'Pro balance: three heavy rounded lobes on a band, each with a crest plate sunk in it and a crest line curling out to a 2.1 mm hook. Mostly round, so it defends and lasts; three hooks a good attacker can bite.',
                     {'diameter': 50.0, 'height': 7.6, 'game_weight': 45, 'lip': 1.1},
                     ['Three hooks 2.1 mm, leading: average against attack, good at defense and stamina.'], ramp=(1.0, 96, 112))

# ---- Fulcrum (rookie, balance): six square teeth ------------------------------------------
FU_SPAN, FU_BAND = 30.0, 22.8
fu_out = sym_out(FU_BAND, 1.6, 0.2, FU_SPAN, edge=2.0)
fu_top = sym_top(6.0, 0.4, FU_SPAN)

def fulcrum():
    return sym_wheel('fulcrum', 'Fulcrum', 24.6, 6, FU_SPAN, FU_BAND, fu_out, fu_top, 4.4, [(c, 14) for c in range(0, 360, 60)],
                     lambda c0: [cut(local_poly(f'Square sunk in tooth {c0 + 15:g}', c0 + 15, [(21.6, -1.8), (23.6, -1.8), (23.6, 1.8), (21.6, 1.8)], fu_top(15) - 1.4, 20.0))],
                     None, 6.6,
                     'Rookie balance, symmetric: six square teeth on a band, each 1.6 mm proud with sheer sides and a square sunk in its top. Good at everything, best at nothing: six faces to strike with, and six for a blade to bite.',
                     {'diameter': 49.2, 'height': 6.6, 'game_weight': 40, 'lip': 1.1},
                     ['Six symmetric teeth, sheer both sides (barrage): it bites in either spin and is bitten often; light, so a good hit moves it.'])

# ---- left spin -------------------------------------------------------------------------
# Drawn with the rim moving toward +a and NOT mirrored: seen from above that is anticlockwise,
# left spin, so the sheer faces lead when it spins left.
def single6L(id, name, R, ops, H, summary, doc, notes=(), pads=None):
    parts = {'wheel': Part('wheel', f'{name} fusion wheel', 'zamak', ops, mirror=False, obj='Wheel')}
    place = {'wheel': Place()}
    if pads:
        parts['pads'] = Part('pads', f'{name} rubber hook linings', 'rubber', pads, mirror=False, bevel=0.1, obj='CorePads')
        place['pads'] = Place()
    return Assembly(id, name, 'single', parts, [Mode('as_built', 'As built', place, H, '')], spin=-1,
                    summary=summary, doc=doc, notes=['LEFT SPIN: drawn with the rim moving toward +a and not mirrored, so the sheer faces lead in left spin (anticlockwise from above).'] + list(notes))

# ---- Wyrm (pro, attack, LEFT spin): three dragon heads with open jaws ---------------------
# Smash (the owner: more smash, no spin stealing): three heavy heads on long scaled backs, deep
# sheer faces leading in left spin, only a small scoop under them (upper 0.2), no rubber.
WY_BAND = 21.2

def wy_out(d):
    if d <= 92: return 21.4 + 2.8 * (d / 92) ** 1.3
    if d <= 112: return 24.2 + 0.8 * sin(pi / 2 * (d - 92) / 20)
    return 25.0 - 3.8 * lin(112, 116, d)

def wy_top(d):
    return 5.8 + 4.2 * min(1.0, d / 100) ** 1.3

def wyrm():
    ops = fw_base('Wyrm', [(c + 60, 14) for c in (0, 120, 240)])
    ops.append(rim_band(f'Rim band (r 19.9..{WY_BAND:g}, Z 0..4.0)', WY_BAND, 4.0))
    for c in (0, 120, 240):
        ops.append(atk_block(f'Dragon {c}: a scaled back climbing into the spin to a head, sheer face at {c + 112:g}..{c + 116:g}', c, 116, wy_out, wy_top, ramp=(1.2, 90, 116), ridge=1.1))
        ops += grooves('Back scale', c, (22, 34, 46, 58, 70, 82), wy_top, r0=21.6, r1=25.3, w=0.6, depth=0.5)
        # the jaws: the lower jaw stops 4 deg short of the face, so the upper jaw overhangs an open mouth
        ops.append(cut(Polar(f'Open mouth under the upper jaw at {c + 111:g}..{c + 117:g}', c + 111, c + 117, 22.6, 26.0, -0.1, Fn('upper jaw above', lambda a, r, c=c: wy_top(a - c) - 3.4, 'ar'), step=0.3)))
        ops.append(cut(ring_on(f'Eye on head {c}', 23.4, c + 103, 0.0, 0.9, wy_top(103) - 0.6, 20.0)))
        ops.append(claw_line(f'Brow line {c}', c, 88, 112.5, wy_out, wy_top))
    return single6L('wyrm', 'Wyrm', 25.0, ops, 10.0,
                    'Pro attack, LEFT spin: three dragons. Each scaled back climbs into the spin to a heavy head with an eye and a brow, its sheer face leading; the lower jaw stops short of the face, so the upper jaw overhangs an open mouth. All smash: three deep faces meet right-spinners head-on and throw them, with no rubber, so it steals no spin.',
                    {'diameter': 50.0, 'height': 10.0, 'game_weight': 44, 'upper': 0.2, 'steal': 0},
                    ['Faces 3.8 mm over 4 deg (a deep hook: it bites, HOOK_BITE); the open mouth is a second catch under the upper jaw.'])

# ---- Serpent (rookie, attack, LEFT spin): three serpents ribbed with rubber ridges --------
# Barrage (the owner: barrage, rubber ridges, low smash, some spin stealing): each serpent's smooth
# scaled body carries four narrow rubber ridges set into it, twelve in all, standing 1 mm proud of
# the metal like a tyre's tread. They are what touches: often, lightly (rubber soaks the blow,
# RIM_E x (1 - 0.7 steal), so little smash), and each grips a right-spinner's rim and drags a
# little spin across (steal 0.35).
SE_BAND, SE_RIDGES, SE_RW, SE_PROUD = 21.6, (14.0, 42.0, 70.0, 98.0), 2.4, 1.0
# a 2 mm gap between the bodies (4.7 deg at the rim): each body runs SE_GAP/2 .. 120 - SE_GAP/2
SE_GAP = 4.7
SE_SPAN = 120.0 - SE_GAP

def se_out(d):
    # d from the body's tail; its head (d = SE_SPAN) leads in left spin
    return 22.8 + 1.4 * sin(pi * min(1.0, max(0.0, (d + 6) / (SE_SPAN + 12)))) ** 0.8

def se_top(d):
    return 5.6 + 1.0 * sin(pi * min(1.0, max(0.0, d / SE_SPAN)))

def serpent():
    ops = fw_base('Serpent', [(c + 60, 16) for c in (0, 120, 240)])
    ops.append(rim_band(f'Rim band (r 19.9..{SE_BAND:g}, Z 0..3.8)', SE_BAND, 3.8))
    pads = []
    for c in (0, 120, 240):
        b0 = c + SE_GAP / 2
        ops.append(atk_block(f'Serpent {c}: a smooth scaled body over {b0:g}..{b0 + SE_SPAN:g}, a 2 mm gap at each end, its head scooped up underneath', b0, SE_SPAN, se_out, se_top, ramp=(1.6, SE_SPAN - 40, SE_SPAN), ridge=0.9))
        ops += grooves('Body scale', b0, (28, 56, 84), se_top, r0=22.2, r1=25.3, w=0.5, depth=0.4)
        ops.append(cut(ring_on(f'Eye of serpent {c}', 23.4, b0 + 104, 0.0, 0.7, se_top(104) - 0.5, 20.0)))
        for t in SE_RIDGES:
            a0, a1 = b0 + t - SE_RW / 2, b0 + t + SE_RW / 2
            ops.append(cut(Polar(f'Slot for rubber ridge {c + t:g}', a0, a1, 22.4, 26.5, 1.0, Fn('top - 0.6', lambda a, r, b0=b0: se_top(a - b0) - 0.6, 'ar'), step=0.2)))
            pads.append(add(Polar(f'Rubber ridge {c + t:g}, {SE_PROUD:g} mm proud', a0, a1, 22.4, Fn(f'outline + {SE_PROUD:g}', lambda a, b0=b0: se_out(a - b0) + SE_PROUD), 1.0,
                                  Fn('top - 0.6', lambda a, r, b0=b0: se_top(a - b0) - 0.6, 'ar'), step=0.2)))
    ops.append(channel(20.4, 21.8, 3.0))
    return single6L('serpent', 'Serpent', 25.2, ops, 6.6,
                    'Rookie attack (barrage), LEFT spin: three serpents, parted by 2 mm gaps, whose smooth scaled bodies are ribbed with twelve rubber ridges standing 1 mm proud, like a tyre\'s tread. The ridges touch first, often and lightly: the rubber soaks each blow (little smash) and grips a right-spinner\'s rim, dragging a little spin across. Each head is scooped up underneath, a little upper attack.',
                    {'diameter': 50.4, 'height': 6.6, 'game_weight': 39, 'steal': 0.35, 'upper': 0.2},
                    ['Twelve rubber ridges 2.4 deg wide, 1.0 mm proud: barrage, low smash (rubber soaks the hit), steal 0.35 (was 0.6). 2 mm gaps between the bodies; underside rising 1.6 mm over the last 40 deg before each head (upper 0.2).'],
                    pads=pads)

# ---- Nocturne (pro, balance): a saw of sickle claws and faceted blocks -------------------
# Five faceted blocks, symmetric on 2.0 mm steps (they hold and turn blows aside either way),
# alternating with five curved sickle claws that rise to a sharp tip and a 2.6 mm hook (they
# strike), the claws a little lower and scooped under their tips. Five is odd: no two hit at once.
NO_BAND, NO_BLOCK, NO_CLAW = 22.4, 30.0, 38.0
no_block = sym_out(NO_BAND, 2.0, 0.3, NO_BLOCK, edge=1.5)
no_block_top = sym_top(7.6, 0.3, NO_BLOCK)
no_claw = one_out(NO_BAND, 25.0, NO_CLAW, face=2.0, crown=36.0, pw=2.2)
no_claw_top = lambda d: 5.4 + 1.6 * min(1.0, d / 36) ** 1.5

def nocturne():
    ops = fw_base('Nocturne', [(k * 72 + 51, 11) for k in range(5)])
    ops.append(rim_band(f'Rim band (r 19.9..{NO_BAND:g}, Z 0..4.4)', NO_BAND, 4.4))
    for k in range(5):
        b = k * 72.0
        ops.append(atk_block(f'Block {k + 1} at {b:g}..{b + NO_BLOCK:g}: flat-topped, its outer edge cut to a broad facet, a 2.0 mm step at both ends', b, NO_BLOCK, no_block, no_block_top, ridge=0.3, ch_out=2.4))
        ops += grooves('Facet break', b, (NO_BLOCK / 2,), no_block_top, r0=21.0, r1=25.3, w=0.5, depth=0.4)
        c = b + 32.0
        ops.append(atk_block(f'Sickle claw {k + 1} from {c:g}: curving out to a sharp tip, a 2.6 mm hook at {c + NO_CLAW:g}', c, NO_CLAW, no_claw, no_claw_top, ramp=(1.4, 18, 38), ridge=1.2))
        ops.append(claw_line(f'Sickle edge {k + 1}', c, 5, 35.5, no_claw, no_claw_top, curl=1.2))
    ops.append(channel(20.4, 22.0, 1.8))
    return single5('nocturne', 'Nocturne', 25.0, ops, 8.0,
                   'Pro balance: a saw of five faceted blocks and five curved sickle claws, alternating. The blocks are flat-topped, symmetric on 2.0 mm steps, and turn blows aside either way; the claws sweep out to a sharp tip with a 2.6 mm hook and a small scoop under it, and strike. Good at attack and defense, average at stamina.',
                   {'diameter': 50.0, 'height': 8.0, 'game_weight': 44, 'upper': 0.15, 'lip': 1.1},
                   ['Claws: hooks 2.6 mm (bite, HOOK_BITE_POW 3), underside rising 1.4 mm under the tip (upper 0.15). Blocks: 2.0 mm steps, symmetric.'])

# ---- Counter (rookie, defense): six broad chamfered blocks ------------------------------
# The owner's reference (25 Dec): six wide blocks round the rim, each a flat-topped slab with
# its outer edge chamfered, parted by deep open gaps with a small square notch in the floor of
# each. The rookie defense wheel (no rookie tier had one), and a counter-attacker (the owner: the
# gaps give it hooks and some smash): a sheer 3.2 mm step at both ends of every block, so it
# strikes back the same in either spin, while the chamfered tops turn glancing blows aside.
CO_SPAN, CO_BAND, CO_STEP = 44.0, 21.6, 3.2
co_out = sym_out(CO_BAND, CO_STEP, 0.2, CO_SPAN, edge=2.2, pw=0.4)
co_top = sym_top(6.0, 0.15, CO_SPAN)

def counter():
    R, H = 25.0, 6.6
    ops = fw_base('Counter', [(k * 60.0, 12) for k in range(6)])
    ops.append(rim_band(f'Rim band (r 19.9..{CO_BAND:g}, Z 0..3.6): the floor of the deep gaps', CO_BAND, 3.6))
    for k in range(6):
        c0 = k * 60.0 + (60.0 - CO_SPAN) / 2
        ops.append(atk_block(f'Block {k + 1} at {c0:g}..{c0 + CO_SPAN:g}: a flat-topped slab, its outer edge chamfered, a bevelled {CO_STEP:g} mm step at both ends', c0, CO_SPAN, co_out, co_top, ridge=0.3, ch_out=1.6))
        ops.append(claw_line(f'Chamfer line along block {k + 1}', c0, 5, CO_SPAN - 5, co_out, co_top, inset=2.0, curl=0.0))
        g = k * 60.0
        ops.append(cut(Polar(f'Square notch in the gap at {g:g}', g - 2.4, g + 2.4, 20.6, 22.2, 2.5, 6.0, step=0.3)))
    ops.append(channel(20.4, 22.45, 3.3))
    return single5('counter', 'Counter', R, ops, H,
                   'Rookie defense, counter-attack, symmetric: six broad blocks round a low rim band, each a flat-topped slab with its outer edge chamfered, parted by deep open gaps with a square notch in each. Each block ends in a sheer 3.2 mm hook at both ends: it strikes back hard in either spin, and the chamfered tops turn glancing blows aside. A blade can bite those hooks too.',
                   {'diameter': 2 * R, 'height': H, 'game_weight': 38, 'lip': 1.05},
                   ['From the owner\'s reference (25 Dec): six chamfered blocks, open gaps, a notch in each gap floor; drawn in the Series 5 construction (deck, cup, keyed hub).',
                    f'Hooks {CO_STEP:g} mm deep at both ends, sheer (over 2.2 deg): the owner wants smash from the gaps. It bites back (HOOK_BITE, STRIKE_FACE), and can be bitten.'])

# ---- Zephyr (rookie, upper attack): three wings of four feathers ------------------------
# Light, with three wings, each four feathered sub-wings in a row that grow toward the front:
# the lead feather is the tallest and widest, ending in a sheer 2.4 mm hook, and every feather's
# underside curves up toward its tip (an upward scoop: from a low track it gets under a taller
# top and lifts it). Drawn with the rim moving toward +a, mirrored for right spin.
ZE_BAND, ZE_FEATHER = 21.4, 23.0

def ze_out(k):
    peak = 23.4 + 0.53 * k
    return one_out(ZE_BAND, peak, ZE_FEATHER, face=2.2, crown=ZE_FEATHER - 5.0, pw=1.6)

def ze_top(k):
    return lambda d: 4.8 + 0.55 * k + 1.4 * min(1.0, d / (ZE_FEATHER - 3)) ** 1.4

def zephyr():
    R, H = 25.0, 7.85
    ops = fw_base('Zephyr', [(c + 108, 10) for c in (0, 120, 240)])
    ops.append(rim_band(f'Rim band (r 19.9..{ZE_BAND:g}, Z 0..3.8)', ZE_BAND, 3.8))
    for c in (0, 120, 240):
        for k in range(4):
            f0 = c + 2 + k * 24.0
            ops.append(atk_block(f'Wing {c // 120 + 1}, feather {k + 1} from {f0:g}: rising to a tip, a hook at {f0 + ZE_FEATHER:g}, its underside curving up', f0, ZE_FEATHER, ze_out(k), ze_top(k), ramp=(1.6 + 0.4 * k, 8, ZE_FEATHER), ridge=0.9, ch_out=1.0))
            ops.append(claw_line(f'Feather vane {k + 1}', f0, 4, ZE_FEATHER - 3, ze_out(k), ze_top(k), inset=1.4, w=0.45, depth=0.4, curl=0.8))
    return single5('zephyr', 'Zephyr', R, ops, H,
                   'Rookie attack (upper): light, with three wings of four feathered sub-wings each, growing toward the front: the lead feather is the tallest, ending in a sheer hook. Every feather\'s underside curves up toward its tip, so from a low track it reaches under taller tops and lifts them.',
                   {'diameter': 2 * R, 'height': H, 'game_weight': 37, 'upper': 0.55},
                   ['Lead feather hook 2.4 mm (bites, HOOK_BITE); the three behind it 0.8-1.9 mm: smaller touches.', 'Undersides rising 1.6-2.8 mm toward each feather tip: an upward scoop (upper 0.55).'])

# Isotherm and Equinox keep their earlier designs (series3.isotherm, spec.equinox): the owner preferred their looks.
def assemblies():
    return [granite(), pyre(), paradox(), rampart(), bastion(), regent(), kindle(), cinder(), orbit(), crest(), fulcrum(), wyrm(), serpent(), nocturne(), counter(), zephyr()]
