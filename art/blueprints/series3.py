# Spinforge Arena, Series 3: the parts kept from the December 2026 image-model sheets, redrawn so
# they can be built (see REVIEW_SERIES3.md for what was wrong and why these were kept). Same
# conventions and primitives as spec.py; spec.all_assemblies() includes these.
from spec import *  # noqa: F401,F403  (primitives, helpers, conventions)
from spec import Sphere

# =======================================================================================
# SINGLE-PIECE WHEELS
# =======================================================================================
def P_paradox(u):
    """Five heavy rounded lobes, each ending in a short sheer step: 72 deg a repeat."""
    d = u * 72
    if d > 62: return 0.9
    return 0.9 + 0.1 * sin(min(1.0, d / 44) * pi / 2) ** 0.7 * (1 - ss(57, 62, d))

def paradox():
    R, H = 24.9, 14.6
    out = Fn('24.9 * paradox(frac(a/72)); paradox: d = 72u; 0.9 + 0.1*sin(min(1, d/44)*90deg)^0.7*(1 - smoothstep(57, 62, d)) for d <= 62, else 0.9',
             lambda a: R * P_paradox(frac(a / 72)))
    def top(a, r):
        k = (out(a) / R - 0.9) / 0.1
        return 12.4 + 2.2 * k * ss(19.5, 22.5, r) - 1.2 * lin(out(a) - 1.5, out(a), r) ** 2
    ops = [add(hub_collar(11.0)),
           add(Revolve('Inner web', [(11.2, 4.0), (20.0, 4.0), (20.0, 7.2), (11.2, 7.2)])),
           add(Polar('Heavy rim: five lobes, each ending in a sheer step', 0, 360, 19.4, out, 0.0,
                     Fn('12.4 + 2.2*k*smoothstep(19.5, 22.5, r) - 1.2*edge^2, k = how far the lobe stands out (0..1)', top, 'ar'), step=0.4)),
           cut(Revolve('Underside channel inside the rim', [(19.9, -0.1), (23.3, -0.1), (23.3, 10.2), (21.6, 11.4), (19.9, 10.2)]))]
    for k in range(5):
        c = 72 * k
        ops.append(cut(Polar(f'Web window at {c + 36:g}', c + 16, c + 56, 14.2, 19.0, -0.1, 8.0)))
        ops.append(add(local_poly(f'Keystone on lobe {c:g}', c + 52, [(19.6, -2.6), (23.6, -1.8), (23.6, 1.6), (19.6, 1.8)], 12.0, 14.0)))
        ops.append(cut(Polar(f'Step groove on lobe {c:g}', c + 30, c + 50, 20.6, 21.2, 13.0, 15.0)))
    return single('paradox', 'Paradox', R, ops, H, 'Balance: a heavy rim of five rounded lobes, each ending in a short sheer step. Round enough to defend and last, with five steps to hit with.',
                  {'diameter': 49.8, 'height': 14.6},
                  ['From "Paradox" on sheet WF-02: its open four-lobe cross is in the game already (Equinox), so it is redrawn as five heavy lobes.',
                   'Five is odd: no two steps hit at once, and the rim is never more than 2.5 mm off round.'])

def P_seraph(u):
    d = u * 120
    if d > 97 or d < 18: return 0.8
    if d > 92: return 0.8 + 0.2 * (1 - ss(92, 97, d))
    return 0.8 + 0.2 * sin(min(1.0, (d - 18) / 44) * pi / 2) ** 0.9

def seraph():
    R, H = 24.9, 15.2
    TAN = 0.78  # tan 38 deg: the launch wedge under each head
    out = Fn('24.9 * seraph(frac(a/120)); seraph: d = 120u; 0.8 outside 18..97; 0.8 + 0.2*sin(min(1, (d-18)/44)*90deg)^0.9 up to 92; sheer step 92..97',
             lambda a: R * P_seraph(frac(a / 120)))
    k = lambda a: (out(a) / R - 0.8) / 0.2
    def top(a, r):
        return 7.6 + 6.6 * k(a) ** 1.2 * ss(15.5, 21.5, r) - 1.4 * lin(out(a) - 1.4, out(a), r) ** 2
    def bot(a, r):  # the launch wedge: the underside rises 38 deg toward the outer edge
        return TAN * max(0.0, r - 20.4) * k(a)
    ops = [add(hub_collar(11.4)),
           add(Polar('Body with three launch heads', 0, 360, 11.2, out, Fn('0.78*(r - 20.4)*k: the 38 deg launch wedge under each head (k = how far the head stands out)', bot, 'ar'),
                     Fn('7.6 + 6.6*k^1.2*smoothstep(15.5, 21.5, r) - 1.4*edge^2', top, 'ar'), step=0.5)),
           underside('under the body', 13.8, 19.4, 5.6)]
    for s in (0, 120, 240):
        ops.append(add(local_poly(f'Dorsal fin on head {s + 60:g}', s + 62, [(14.0, -1.6), (22.6, -0.4), (22.6, 0.4), (14.0, 1.6)], 13.0, H)))
        ops.append(cut(Polar(f'Head underside hollow at {s + 55:g}', s + 26, s + 90, 14.6, Fn('outline - 2.0', lambda a: out(a) - 2.0), -0.1, 7.4)))
        ops.append(cut(Polar(f'Window between heads at {s + 108:g}', s + 98, s + 140, 14.2, 18.6, -0.1, H + 0.1)))
    return single('seraph', 'Seraph', R, ops, H, 'Upper attack: three launch heads whose undersides rise 38 deg toward the edge, scooping under the other top and lifting it.',
                  {'diameter': 49.8, 'height': 15.2},
                  ['From "Valkyrie" on sheet 32, under an original name. The 38 deg is the wedge under each head (the sheet put it on the top face, where it can\'t reach under anything).'])

# =======================================================================================
# KRAKEN 4D: centrifugal claws. Three metal claws ride out along slots in the core's mid-plane.
# Spinning fast, the pull of the spin holds them out against their springs: hooked claws reach
# 27.7 mm. As spin fades below 35% the springs draw them in 3.4 mm, flush with the core's rim:
# a compact, nearly round wheel for the finish. The reverse of Phalanx and Vari-Ares.
# =======================================================================================
def kraken():
    RC, S = 23.6, 3.4
    Z0, Z1, TOP = 3.0, 8.0, 10.2
    def hook(y):  # in the claw's own frame: y across it, +y the leading side
        if y < 4.6: return 0.75 * ((y + 6.4) / 11.0) ** 1.5
        return 0.75 - 1.4 * (y - 4.6) / 1.8
    head = [(22.3, -6.4)] + [(sqrt(RC * RC - y * y) + S + hook(y), y) for y in [-6.4 + 0.5 * i for i in range(23)] + [4.6, 5.2, 5.8, 6.4]] + [(22.3, 6.4)]
    stem = [(17.9, -2.2), (22.5, -2.2), (22.5, 2.2), (17.9, 2.2)]
    tstop = [(17.35, -4.2), (17.95, -4.2), (17.95, 4.2), (17.35, 4.2)]
    core_out = RC
    core_ops = [
        add(hub_collar(12.2)),
        add(Revolve('Core disc (rim r 23.6, edge rounded)', [(11.2, 0.0), (22.8, 0.0), (RC, 0.8), (RC, TOP - 0.8), (22.8, TOP), (11.2, TOP)])),
        underside('under the hub', 13.8, 17.0, Z0 - 1.0),
    ]
    for c in (0, 120, 240):
        core_ops.append(cut(local_poly(f'Claw slot along {c} (13.3 wide, open at the rim)', c, [(18.75, -6.65), (30.0, -6.65), (30.0, 6.65), (18.75, 6.65)], Z0, Z1)))
        core_ops.append(cut(local_poly(f'Stem slot along {c}', c, [(13.9, -2.45), (22.6, -2.45), (22.6, 2.45), (13.9, 2.45)], Z0, Z1)))
        core_ops.append(cut(local_poly(f'Stop pocket along {c} (the claw\'s 3.4 mm of travel)', c, [(13.9, -4.45), (18.0, -4.45), (18.0, 4.45), (13.9, 4.45)], Z0, Z1)))
        core_ops.append(cut(Polar(f'Pocket over slot {c}', c - 16, c + 16, 14.0, 22.4, Z1 + 0.8, TOP + 0.1)))
        core_ops.append(cut(Polar(f'Pocket under slot {c}', c - 16, c + 16, 14.0, 22.8, -0.1, Z0 - 1.0)))
    for k, c in enumerate((60, 180, 300)):
        core_ops.append(cut(Polar(f'Underside pocket at {c}', c - 38, c + 38, 14.0, 22.8, -0.1, 5.0)))
        core_ops.append(cut(Polar(f'Top pocket at {c}', c - 38, c + 38, 14.0, 22.4, 8.8, TOP + 0.1)))
    for c in (60, 180, 300):
        def sp(a, c=c, off=0.0):
            t = (a - (c - 40)) / 80.0
            return 14.6 + 7.8 * t + off
        core_ops.append(add(Polar(f'Tentacle ridge swirling from {c - 40} to {c + 40}', c - 40, c + 40, Fn('14.6 + 7.8*(a - a0)/80', sp), Fn('15.9 + 7.8*(a - a0)/80', lambda a, c=c: sp(a, c, 1.3)),
                                  TOP - 0.1, Fn('12.2 - 1.2*((a - a0)/80)^2', lambda a, c=c: 12.2 - 1.2 * ((a - (c - 40)) / 80.0) ** 2), step=1.0)))
    core_ops.append(cut(tri_mark('Index arrow', 0, 14.8, 16.8, 0.9, TOP - 0.5, TOP + 0.1)))
    core = Part('core', 'Kraken 4D core: a round disc with three claw slots in its mid-plane', 'zamak', core_ops, obj='Core')
    parts = {'core': core}
    for k, c in enumerate((0, 120, 240)):
        ops = [add(local_poly('Hooked claw head', c, head, Z0 + 0.2, Z1 - 0.2)),
               add(local_poly('Stem', c, stem, Z0 + 0.5, Z1 - 0.5)),
               add(local_poly('T-stop (holds it in the core)', c, tstop, Z0 + 0.5, Z1 - 0.5)),
               scoop(f'claw {c}', c - 14, c + 16, 23.0, Fn('claw tip', lambda a: 28.0), 2.6, z0=Z0 + 0.2, lead=c + 12)]
        parts[f'blade{k}'] = Part(f'blade{k}', f'Kraken 4D claw {k} (along {c} deg)', 'zamak_frame', ops, bevel=0.25, obj=f'Claw{k}')
    out = {'core': Place(), **{f'blade{k}': Place(slide=0.0, slide_dir=c) for k, c in enumerate((0, 120, 240))}}
    tin = {'core': Place(), **{f'blade{k}': Place(slide=-S, slide_dir=c) for k, c in enumerate((0, 120, 240))}}
    modes = [
        Mode('out', 'Above 35% spin: claws flung out', out, 12.2, 'The pull of the spin holds each claw out against its spring, T-stop on the pocket wall: three hooked claws reach 27.7 mm, sheer faces leading. Smash attack.'),
        Mode('tucked', '35% spin and below: claws drawn in', tin, 12.2, 'The springs win as spin fades and draw the claws in 3.4 mm, flush with the 23.6 mm rim: a compact, nearly round wheel that keeps spinning.'),
    ]
    return Assembly('kraken4d', 'Kraken 4D', 'slide', parts, modes, spin=1, sheet_r=31.0,
        summary='Centrifugal-claw 4D wheel: three hooked metal claws fling out while it spins fast and draw back in, flush with the rim, as spin fades.',
        doc={'diameter_out': 55.4, 'diameter_in': 48.7, 'height': 12.2, 'travel': S},
        game={'id': 'kraken4d', 'retract': 'at 35%'},
        index=[('Claw slots / claws', [0, 120, 240]), ('Weight pockets', [60, 180, 300])],
        notes=['The reverse of Phalanx and Vari-Ares, and the way the parts really move: the pull of the spin throws the claws out, and only springs can bring them back. The sheet\'s Kraken had them out at low spin, with nothing to hold them in at speed.',
               'Each claw rides on a stem through a slot in the 0.75 mm wall between its stop pocket and its slot; its T-stop stops it at full reach. A spring (wire 0.4, coil dia 3.0) in the stop pocket pulls it in.'])

# =======================================================================================
# SOLARIS 4D: dual height. One core, one frame, worn two ways up. Side A up, the frame's
# shallow dimples ride on the core's four peg tops: four wings stand high above the deck, sheer
# faces leading. Turned over, its deep sockets drop right over the pegs and the frame lands on
# the deck 2.4 mm lower, mirrored, so the long sloped backs lead: a low, round discus.
# =======================================================================================
def solaris():
    DECK, PEG_R, PEG_H, T = 6.0, 17.0, 3.2, 5.0
    PEGS = (0, 90, 180, 270)
    def anvil_out(c):
        return Fn(f'24.0 - 1.0*((a - {c})/13)^2 (a rounded anvil face)', lambda a: 24.0 - 1.0 * ((a - c) / 13.0) ** 2)
    core_ops = [add(hub_collar(11.0)),
                add(Revolve('Base disc (deck Z 6.0)', [(11.2, 0), (21.2, 0), (22.0, 0.8), (22.0, DECK), (11.2, DECK)])),
                underside('under the deck', 14.0, 20.8, 2.6)]
    for c in (45, 135, 225, 315):
        core_ops.append(add(Polar(f'Anvil at {c}', c - 13, c + 13, 18.6, anvil_out(c), 0.0, Fn('10.4 - 0.9*((r - 22.4)/1.6)^2 outside r=22.4', lambda a, r: 10.4 - 0.9 * max(0.0, (r - 22.4) / 1.6) ** 2, 'ar'), step=0.5)))
        core_ops.append(cut(Polar(f'Anvil hollow at {c}', c - 10, c + 10, 19.2, 22.8, -0.1, 5.0)))
    core_ops += [add(cyl(f'Peg at {a} (dia 3.0, 3.2 tall)', PEG_R, a, 1.5, DECK - 0.1, DECK + PEG_H)) for a in PEGS]
    core = Part('core', 'Solaris 4D core: four anvils, four pegs', 'zamak', core_ops, obj='Core')

    def wing_out(c):
        def f(a):
            t = a - c
            if t > 12: return 25.4 - 7.0 * ss(12, 18, t)
            return 19.0 + 6.4 * sin(min(1.0, (t + 24) / 36) * pi / 2) ** 0.8
        return Fn(f'wing {c - 24}..{c + 18}: 19.0 + 6.4*sin(min(1, (a - {c - 24})/36)*90deg)^0.8 (the long back), then a sheer step down from 25.4 at {c + 12}..{c + 18}', f)
    def wing_top(c):
        return Fn(f'1.8 + 3.2*smoothstep({c - 24}, {c + 6}, a): the wing top ramps up toward the sheer face', lambda a, r: 1.8 + (T - 1.8) * ss(c - 24, c + 6, a), 'ar')
    frame_ops = [add(ring('Frame ring', FRAME_IN, 18.4, 0.0, 2.4))]
    for c in PEGS:
        frame_ops.append(add(Polar(f'Wing at {c} (sheer face leads on side A)', c - 24, c + 18, 18.0, wing_out(c), 0.0, wing_top(c), step=0.25)))
        frame_ops.append(add(cyl(f'Socket boss at {c}', PEG_R, c, 3.0, 0.0, T)))
        frame_ops.append(cut(cyl(f'Deep socket at {c} (side A, 3.3 deep)', PEG_R, c, 1.6, T - 3.3, T + 0.1)))
        frame_ops.append(cut(cyl(f'Dimple at {c} (side B, 0.8 deep)', PEG_R, c, 1.6, -0.1, 0.8)))
        frame_ops.append(scoop(f'wing {c}, side B', c - 6, c + 15, 20.0, wing_out(c), 1.6, lead=c + 14))
    frame_ops += [cut(Polar(f'Ring window at {a}', a - 16, a + 16, 14.4, 17.6, -0.1, 2.5)) for a in (45, 135, 225, 315)]
    frame_ops.append(cut(tri_mark('Index arrow, side A', 0, 21.0, 23.4, 1.0, T - 0.5, T + 0.1)))
    frame_ops.append(cut(tri_mark('Index arrow, side B', 0, 21.0, 23.4, 1.0, -0.1, 0.4)))
    frame = Part('frame', 'Solaris 4D frame: four wings on a ring, worn either way up', 'zamak_frame', frame_ops, obj='Frame')
    hi, lo = DECK + PEG_H - 0.8, DECK
    modes = [
        Mode('high', 'Mode A: High Smash (side A up)', {'core': Place(), 'frame': Place(z=hi)}, round(hi + T, 2),
             'The side-B dimples ride on the four peg tops: the frame stands 2.4 mm clear of the deck, wings high over the anvils, each sheer face leading. Big, high smash hits.'),
        Mode('low', 'Mode B: Low Discus (frame turned over)', {'core': Place(), 'frame': Place(flip=True, z=lo)}, 11.0,
             'Turned over, the deep side-A sockets drop right over the pegs and the frame lands on the deck, 2.4 mm lower. Mirrored, the long sloped backs lead: blows glance off a low, round discus.'),
    ]
    return Assembly('solaris4d', 'Solaris 4D', '4d', {'core': core, 'frame': frame}, modes, spin=1,
        summary='Dual-height 4D wheel: one frame of four wings on four pegs, high and sheer-faced one way up, low and sloped the other.',
        doc={'diameter': 50.8, 'heights': {'high': round(hi + T, 2), 'low': 11.0}},
        index=[('Core pegs / frame wings', list(PEGS)), ('Core anvils / frame ring windows', [45, 135, 225, 315])],
        notes=['Pegs and wings sit at 0, 90, 180 and 270 deg, a set that maps onto itself when the frame is turned over, so it seats on the same pegs either way up.',
               'Hyperion 4D (sheet 31) and Solaris 4D (sheet 4D-04) were the same idea twice, with heights that did not add up. Here: dimple 0.8 deep, peg 3.2 tall, so the frame rides 2.4 mm higher side A up.'])

# =======================================================================================
# SPIN TRACKS
# =======================================================================================
def r145():
    # Mk II (Series 3.2): the band moved out from dia 22.6 to dia 39.8, right under the wheel's rim,
    # where an upper attack's ramp lands from below. Its first version sat where only a wheel
    # passing right under (9 mm lower) could reach it, and no build is that low (lesson 30).
    h = 14.5
    carrier = [add(Revolve('Skirt carrier disc with a groove for the band', [(6.5, 9.0), (17.6, 9.0), (17.6, 10.0), (16.8, 10.0), (16.8, 11.6), (17.6, 11.6), (17.6, 12.3), (6.5, 12.3)]))]
    carrier += [cut(Polar(f'Carrier window at {a}', a - 20, a + 20, 9.6, 15.2, 8.9, 12.4)) for a in (30, 90, 150, 210, 270, 330)]
    track_p = Part('track', 'R145 spin track', 'pc', track_ops(h, flutes=6) + carrier, bevel=0.12, obj='Track')
    band = Part('band', 'R145 rubber skirt', 'rubber', [add(Revolve('NBR skirt band, rounded outside (dia 39.8)', [(16.85, 10.05), (17.7, 10.05), (17.7, 9.4), (19.3, 9.4), (19.9, 10.0), (19.9, 11.7), (19.3, 12.3), (17.7, 12.3), (17.7, 11.55), (16.85, 11.55)], 128))], bevel=0.0, obj='Band')
    return Assembly('r145', 'R145', 'track', {'track': track_p, 'band': band}, [Mode('as_built', 'As built', {'track': Place(), 'band': Place()}, h, '')],
                    summary='Rubber-skirt track, Mk II: an NBR band dia 39.8 round a carrier disc, right under the wheel\'s rim. An upper attack\'s ramp lands on rubber and lifts the top only half as much.',
                    doc={'height': h, 'diameter': 39.8, 'game': 'r145, band r 0.46'}, sheet_r=21,
                    notes=['Mk II: the band was dia 22.6, under the middle of the wheel, where only a wheel 9 mm lower could reach it. At dia 39.8 it sits 2.2 mm under the rim of a 50 mm wheel.'])

def gb145():
    h = 14.5
    housing = [add(Revolve('Race housing', [(6.5, 6.4), (12.6, 6.4), (13.2, 7.0), (13.2, 10.0), (12.6, 10.6), (6.5, 10.6)])),
               cut(Revolve('Ball race (channel 3.0 x 3.0)', [(9.0, 7.0), (12.0, 7.0), (12.0, 10.0), (9.0, 10.0)]))]
    housing += [cut(Polar(f'Sight window over the race at {a}', a - 14, a + 14, 9.6, 11.4, 9.9, 10.7)) for a in (0, 90, 180, 270)]
    track_p = Part('track', 'GB145 spin track', 'pc', track_ops(h, flutes=6) + housing, bevel=0.12, obj='Track')
    balls = Part('balls', 'GB145 steel balls (4, dia 2.8)', 'steel', [add(Sphere(f'Ball at {a}', (10.5 * cos(radians(a)), 10.5 * sin(radians(a)), 8.5), 1.4)) for a in (0, 90, 180, 270)], bevel=0.0, obj='Balls')
    return Assembly('gb145', 'GB145', 'track', {'track': track_p, 'balls': balls}, [Mode('as_built', 'As built', {'track': Place(), 'balls': Place()}, h, '')],
                    summary='Gravity-ball track: four steel balls free in a closed race, dia 26.4. Spinning, they roll to whichever side cancels a wobble, an automatic balancer.',
                    doc={'height': h, 'diameter': 26.4}, sheet_r=14.5,
                    notes=['The sheet put the balls in round pockets, where they cannot move. They run in a race here: 3.0 x 3.0 channel, balls dia 2.8, free to roll all the way round.'])

def ed145():
    # Mk II (Series 3.2): the free disc widened from dia 33.0 to dia 43.2, out under the wheel's rim,
    # so an upper attack's ramp catches it and it turns away with the ramp.
    h = 14.5
    flange = [add(Revolve('Support flange under the disc', [(6.5, 6.4), (9.0, 6.4), (9.0, 7.2), (6.5, 7.2)]))]
    track_p = Part('track', 'ED145 spin track', 'pc', track_ops(h, flutes=6) + flange, bevel=0.12, obj='Track')
    def edge(a):
        return 21.6 - 0.5 * (0.5 + 0.5 * cos(radians(a) * 16)) ** 2
    disc_ops = [add(Polar('Free disc (bore 14.4, 16 scallops, dia 43.2)', 0, 360, 7.2, Fn('21.6 - 0.5*(0.5 + 0.5*cos(16a))^2 (16 scallops)', edge),
                          Fn('7.3 + 1.0*((r - 12)/9.6), outside r=12: the underside rises outward', lambda a, r: 7.3 + 1.0 * lin(12.0, 21.6, r), 'ar'),
                          Fn('9.0 - 0.5*((r - 19.6)/2)^2 outside r=19.6 (rounded edge)', lambda a, r: 9.0 - 0.5 * max(0.0, (r - 19.6) / 2.0) ** 2, 'ar'), step=0.5))]
    disc_ops += [cut(Polar(f'Disc slot at {a}', a - 20, a + 20, 11.0, 12.8, 7.0, 9.2)) for a in (0, 120, 240)]
    disc_ops += [cut(Polar(f'Lightening window at {a}', a - 16, a + 16, 14.4, 18.4, 7.0, 9.2)) for a in (60, 180, 300)]
    disc = Part('disc', 'ED145 free-spinning disc', 'pom', disc_ops, bevel=0.1, obj='Disc')
    return Assembly('ed145', 'ED145', 'track', {'track': track_p, 'disc': disc}, [Mode('as_built', 'As built', {'track': Place(), 'disc': Place()}, h, '')],
                    summary='Free-disc track, Mk II: a dia 43.2 POM disc turns freely on the track, out under the wheel\'s rim. An upper attack\'s ramp catches the disc, which turns away with it: the top is lifted less.',
                    doc={'height': h, 'diameter': 43.2, 'game': 'ed145, freedisc r 0.5'}, sheet_r=23,
                    notes=['Retained between the support flange (r 9.0) and the grip collar (r 7.8), 0.4 mm clear of the shaft: it turns on its own.',
                           'Mk II: dia 33.0 reached only a wheel passing right under. Three windows keep the wider disc light.'])

# =======================================================================================
# PERFORMANCE TIPS
# =======================================================================================
def tip_coat_sharp():
    h = 9.0
    needle = Part('needle', 'Steel needle', 'steel', [add(Revolve('Steel needle, 90 deg included point', [(0, 0.0), (1.1, 1.1), (1.1, 4.7), (0, 4.7)], 48))], bevel=0.05, obj='Needle')
    coat = Part('coat', 'NBR rubber coat', 'rubber', [add(Revolve('Rubber coat round the needle: its edge 0.78 mm up at r 3.0', [(1.2, 1.25), (3.0, 0.78), (3.5, 0.85), (3.6, 1.2), (3.6, 2.4), (1.2, 2.4)], 96))], bevel=0.0, obj='Coat')
    body = [add(Revolve('Body: shoulder cone, ribbed band, neck', [(1.2, 2.45), (3.7, 2.45), (5.6, 4.4), (7.25, 4.4), (7.25, 6.4), (6.4, 6.9), (5.0, 6.9), (5.0, h - 2.7), (1.2, h - 2.7)], 96))]
    body += [cut(rbox(f'Grip rib groove at {a}', a, 6.9, 7.6, 0.8, 4.6, 6.6)) for a in range(0, 360, 360 // 16)]
    body += tip_top(h)
    parts = {'body': Part('body', 'Coat Sharp body', 'pom', body, bevel=0.1, obj='Body'), 'needle': needle, 'coat': coat}
    return Assembly('tip_cs', 'Coat Sharp (CS)', 'tip', parts, [Mode('as_built', 'As built', {k: Place() for k in parts}, h, '')],
                    summary='A steel sharp in a rubber coat. Upright, only the point touches. Leaning 12 deg, the coat\'s edge grips the floor and pulls the top back upright.',
                    doc={'diameter': 14.5, 'height': h, 'lean_to_grip_deg': 12.4}, sheet_r=13,
                    notes=['The coat\'s lowest edge is 0.78 mm above the point at r 3.0, so it reaches the floor at a lean of atan(0.78/3.0) = 14.6 deg at its inner edge, 12.4 deg at r 3.5.',
                           'The sheet recessed its rubber ring 6.4 mm up inside the body, where it could never touch the floor.'])

def tip_eternal_wide_defense():
    h = 9.1
    def edge(a):
        return 11.0 - 0.45 * (0.5 + 0.5 * cos(radians(a) * 20)) ** 2
    body = [add(Revolve('Body: 30 deg cone to the point, flange, spindle, ribbed band, neck',
                        [(0, 0), (3.4, 1.96), (4.8, 1.96), (4.8, 2.4), (3.6, 2.4), (3.6, 5.5), (7.25, 5.5), (7.25, 7.0), (6.4, 7.5), (5.0, 7.5), (5.0, h - 2.7), (0, h - 2.7)], 96))]
    body += [cut(rbox(f'Grip rib groove at {a}', a, 6.9, 7.6, 0.8, 5.7, 6.9)) for a in range(0, 360, 360 // 16)]
    body += tip_top(h)
    saucer = [add(Polar('Free saucer (bore 7.6, dia 22.0, 20 scallops)', 0, 360, 3.8, Fn('11.0 - 0.45*(0.5 + 0.5*cos(20a))^2', edge),
                        Fn('2.5 + 1.0*((r - 5)/6) outside r=5: the underside rises outward', lambda a, r: 2.5 + 1.0 * lin(5.0, 11.0, r), 'ar'),
                        Fn('5.3 - 0.6*((r - 8.5)/2.5)^2 outside r=8.5 (rounded edge)', lambda a, r: 5.3 - 0.6 * max(0.0, (r - 8.5) / 2.5) ** 2, 'ar'), step=0.5))]
    saucer += [cut(Polar(f'Curved slot at {a}', a - 45, a + 45, 8.2, 9.6, 2.4, 6.0)) for a in (0, 180)]
    parts = {'body': Part('body', 'EWD body', 'pom', body, bevel=0.1, obj='Body'), 'saucer': Part('saucer', 'EWD free saucer', 'pom', saucer, bevel=0.1, obj='Saucer')}
    return Assembly('tip_ewd', 'Eternal Wide Defense (EWD)', 'tip', parts, [Mode('as_built', 'As built', {k: Place() for k in parts}, h, '')],
                    summary='Wide Defense whose saucer turns freely on a spindle: leaning onto it costs almost no spin.',
                    doc={'diameter': 22.0, 'height': h, 'lean_to_saucer_deg': 17.6}, sheet_r=13,
                    notes=['The saucer rests on the flange (r 4.8) with 0.1 mm clear, 0.2 mm clear of the spindle and 0.2 mm under the ribbed band, so it turns on its own.',
                           'The sheet drew it as one solid part, with no gap for it to turn in.'])

# =======================================================================================
# ENERGY RINGS (polycarbonate). Z = 0 at the underside of the boss. The boss (dia 21.6) drops
# into the wheel's 22.0 bore; the face bolt (M10) passes through the dia 10.2 hole and its head
# seats on the raised bolt seat.
# =======================================================================================
def ring_part(id, name, mat, out, T, extras, summary, spin=1, holes=3, hole_a0=60.0, theme=''):
    if not callable(out):
        out = Fn(f'{out:g} (round)', lambda a, v=out: v)
    ops = [add(Revolve('Boss into the wheel bore (dia 21.6) and bolt seat', [(5.1, 0.0), (10.8, 0.0), (10.8, 1.6), (7.8, T - 0.4), (5.1, T - 0.4)])),
           add(Polar('Ring body', 0, 360, 10.6, out, 1.6, Fn(f'{T:g} - 0.7*((r - (outline - 1.2))/1.2)^2 near the edge (rounded)', lambda a, r: T - 0.7 * lin(out(a) - 1.2, out(a), r) ** 2, 'ar'), step=0.5)),
           cut(Revolve('Underside recess', [(11.4, 1.5), (14.6, 1.5), (15.2, 3.0), (11.4, 3.0)])),
           cut(Revolve('Bolt-head recess', [(0.0, T - 0.9), (7.2, T - 0.9), (7.2, T + 0.1), (0.0, T + 0.1)]))]
    ops += [cut(Polar(f'Window at {hole_a0 + k * 360 / holes:g}', hole_a0 + k * 360 / holes - 90 / holes, hole_a0 + k * 360 / holes + 90 / holes, 11.6, 14.2, -0.1, T + 0.1)) for k in range(holes)]
    ops += extras
    p = Part('ring', f'{name} energy ring', mat, ops, bevel=0.15, mirror=spin < 0, obj='Ring')
    height = max([T] + [q.z1 for k, q in extras if k == 'add' and not callable(getattr(q, 'z1', None)) and getattr(q, 'z1', None) is not None])
    return Assembly(id, name, 'ring', {'ring': p}, [Mode('as_built', 'As built', {'ring': Place()}, height, '')], spin=spin, summary=summary, sheet_r=20.5,
                    doc={'theme': theme, 'thickness': T}, notes=(['Left spin: built right-spin, then mirrored.'] if spin < 0 else []))

def rings():
    L = []
    # 01 Narwhal: three swept points and a horn crest
    o = Fn('18.4*(0.84 + 0.5*(blade(frac(a/120)) - 0.68)): three swept points [shapes.js blade]', lambda a: 18.4 * (0.84 + 0.5 * (P_blade(frac(a / 120)) - 0.68)))
    L.append(ring_part('er_narwhal', 'Narwhal', 'pc_cyan', o, 5.8, [add(local_poly('Horn crest at 90', 90, [(8.0, -1.6), (17.2, -0.3), (17.6, 0.0), (17.2, 0.3), (8.0, 1.6)], 5.0, 7.0)),
                                                                    cut(Polar('Horn groove', 86, 94, 10.0, 15.0, 6.6, 7.1))],
                       'Attack: three swept points, a horn crest standing 1.2 above the ring.', theme='horn crest'))
    # 02 Plume: 24 swept feather serrations
    o = Fn('17.3 + 0.95*frac(a/15)^1.6 (24 swept feathers, each ending in a step)', lambda a: 17.3 + 0.95 * frac(a / 15) ** 1.6)
    ex = [cut(stadium(f'Feather barb at {a}', 15.8, a + 6, 3.8, 0.7, 35, 5.0, 5.6)) for a in range(0, 360, 15)]
    L.append(ring_part('er_plume', 'Plume', 'pc_sapphire', o, 5.4, ex, 'Stamina: 24 swept feathers round a light ring.', holes=6, hole_a0=0, theme='swept feathers'))
    # 03 Mane: 12 blocks
    def mane(a):
        d = frac(a / 30) * 30
        return 18.5 - 0.8 * (1 - ss(0, 2.5, d)) - 0.8 * ss(27.5, 30, d)
    ex = [add(Polar(f'Mane block at {a + 15}', a + 4, a + 26, 14.8, 17.6, 4.6, 6.3)) for a in range(0, 360, 30)]
    L.append(ring_part('er_mane', 'Mane', 'pc_emerald', Fn('18.5 with a 0.8 deep notch every 30 deg (12 blocks)', mane), 5.8, ex, 'Defense: twelve raised blocks, a thick even ring.', holes=6, hole_a0=0, theme='mane blocks'))
    # 04 Wyrmscale: 16 scales, left spin
    o = Fn('17.6 + 0.85*frac(a/22.5)^0.8 (16 scales)', lambda a: 17.6 + 0.85 * frac(a / 22.5) ** 0.8)
    ex = [cut(local_poly(f'Scale chevron at {a:g}', a + 11, [(14.6, -2.6), (16.6, 0.0), (14.6, 2.6), (15.2, 2.6), (17.2, 0.0), (15.2, -2.6)], 5.4, 6.1)) for a in [22.5 * i for i in range(16)]]
    L.append(ring_part('er_wyrmscale', 'Wyrmscale', 'pc_violet', o, 6.0, ex, 'Left spin: sixteen overlapping scales.', spin=-1, holes=4, hole_a0=45, theme='serpent scales'))
    # 05 Rampage: two horns
    def ramp(a):
        d = frac(a / 180) * 180
        if d < 70: return 16.2 + 2.4 * ss(10, 60, d)
        if d < 76: return 18.6 - 2.4 * ss(70, 76, d)
        return 16.2 + 1.2 * sin(pi * lin(100, 160, d)) ** 2
    ex = [add(Polar(f'Horn ridge {k}', 180 * k + 20, 180 * k + 68, Fn('outline - 2.4', lambda a: ramp(a) - 2.4), Fn('outline - 0.9', lambda a: ramp(a) - 0.9), 5.6, 7.0, step=0.5)) for k in (0, 1)]
    L.append(ring_part('er_rampage', 'Rampage', 'pc_crimson', Fn('per 180: a horn rising 16.2 -> 18.6 over 10..60 deg, hooked step 70..76, then a low head bump', ramp), 6.4, ex,
                       'Heavy smash: two great hooked horns.', holes=2, hole_a0=90, theme='two horns'))
    # 06 Aquila: two serrated wings
    def aq(a):
        d = frac(a / 180) * 180
        if d < 20 or d > 150: return 16.0
        t = (d - 20) / 130
        return 16.0 + 2.5 * sin(pi * t) ** 0.6 - 0.5 * frac(5 * t) * (t > 0.2)
    ex = [cut(stadium(f'Wing feather slot {k}.{j}', 15.6, 180 * k + 45 + 22 * j, 3.4, 0.8, 30, 4.9, 5.6)) for k in (0, 1) for j in range(4)]
    L.append(ring_part('er_aquila', 'Aquila', 'pc_amber', Fn('per 180: two wings 20..150 deg, 16.0 + 2.5*sin(pi t)^0.6 with five feather steps', aq), 5.5, ex,
                       'Aero stamina: two spread wings, five feathers each.', holes=2, hole_a0=0, theme='spread wings'))
    # 07 Warden: three heads, chain links between
    def wd(a):
        d = abs(((a + 60) % 120) - 60)
        return 16.4 + 2.15 * (1 - ss(10, 18, d))
    ex = [cut(stadium(f'Chain link at {a + 60 + j * 14:g}', 16.4, a + 46 + j * 14, 4.0, 1.6, 90, 5.6, 6.4)) for a in (0, 120, 240) for j in range(3)]
    ex += [add(Polar(f'Head crest at {a}', a - 8, a + 8, 14.6, 17.4, 5.8, 7.0)) for a in (0, 120, 240)]
    L.append(ring_part('er_warden', 'Warden', 'pc_orange', Fn('16.4, rising to 18.55 within 10..18 deg of each head (0/120/240)', wd), 6.3, ex,
                       'Barrage: three heads on a chain.', holes=3, hole_a0=60, theme='three heads'))
    # 08 Tide: six waves
    o = Fn('17.35 + 1.0*sin(pi*frac(a/60))^1.5 shifted (six waves, steep fronts)', lambda a: 17.35 + 1.0 * sin(pi * frac(a / 60) ** 1.4) ** 1.5)
    ex = []
    for k in range(6):
        c = 60 * k
        ex.append(cut(Polar(f'Swirl groove from {c}', c, c + 46, Fn('14.8 + 2.4*(a - a0)/46', lambda a, c=c: 14.8 + 2.4 * (a - c) / 46), Fn('15.5 + 2.4*(a - a0)/46', lambda a, c=c: 15.5 + 2.4 * (a - c) / 46), 5.0, 5.8, step=1.0)))
    L.append(ring_part('er_tide', 'Tide', 'pc_aqua', o, 5.6, ex, 'Wave defense: six rolling waves with swirl grooves.', holes=6, hole_a0=30, theme='waves'))
    # 09 Swanwing: two long swept wings of fine feathers
    def sw(a):
        d = frac(a / 180) * 180
        base = 16.6 + 1.7 * sin(pi * lin(0, 160, d)) ** 0.5
        return base - 0.35 * frac(d / 13) * (d < 160)
    L.append(ring_part('er_swanwing', 'Swanwing', 'pc_ice', Fn('per 180: 16.6 + 1.7*sin(pi*d/160)^0.5, fine feathers every 13 deg', sw), 5.5,
                       [cut(stadium(f'Wing sweep {k}', 15.4, 180 * k + 80, 10.0, 0.7, 70, 5.0, 5.6)) for k in (0, 1)],
                       'Deflection: two long swept wings of fine feathers.', holes=4, hole_a0=45, theme='swan wings'))
    # 10 Nova: round, four stars
    def star(cx, cy, r1, r0):
        return [(cx + (r1 if i % 2 == 0 else r0) * cos(i * pi / 4), cy + (r1 if i % 2 == 0 else r0) * sin(i * pi / 4)) for i in range(8)]
    ex = [add(Prism(f'Star at {a}', star(16.0 * cos(radians(a)), 16.0 * sin(radians(a)), 1.7, 0.6), 5.0, 5.8)) for a in (45, 135, 225, 315)]
    ex += [cut(ring('Fine groove', 17.0, 17.4, 4.9, 5.4))]
    L.append(ring_part('er_nova', 'Nova', 'pc_smoke', 18.2, 5.3, ex, 'Ultra stamina: a smooth round ring with four star marks.', holes=4, hole_a0=0, theme='four stars'))
    return L

def assemblies():
    return [paradox(), seraph(), kraken(), solaris(), r145(), gb145(), ed145(), tip_coat_sharp(), tip_eternal_wide_defense()] + rings() + latch_assemblies() + ringout_assemblies() + series33_assemblies()

# =======================================================================================
# SERIES 3.1: LATCH POINTS. The smoothest defense and stamina wheels give an attacker nothing
# to catch, so they are redrawn with small catch points, as the real Earth, Flame and Thermal
# wheels have: low heads or hooks, each with one sheer face (smash attack can bite), and a
# catch lip, the lowest 1.4 mm of the rim standing 0.5 mm proud of the wall above it with a
# square underside (an upturned face catches it from below: the wheel's `lip` in the game).
# Gyrodisc and Cyclone stay smooth. Several are made lighter, so a good hit can ring them out.
# =======================================================================================
LIP_H, LIP_OUT = 1.4, 0.5

def latch_wheel(id, name, R, n, prof, prof_text, H, rim_in, base_top, head_top, web, collar, extras, summary, doc, notes, windows=0, win_r=(14.4, 18.6), win_span=30, channel=None):
    per = 360.0 / n
    out = Fn(f'{R:g} * ({prof_text}), u = frac(a/{per:g})  ({n} repeats)', lambda a: R * prof(frac(a / per)))
    base = min(prof(i / 720) for i in range(720))
    k = lambda a: max(0.0, (out(a) / R - base) / max(1e-6, 1 - base))
    def top(a, r):
        o = out(a) - LIP_OUT
        return base_top + (head_top - base_top) * k(a) * ss(rim_in + 0.5, rim_in + 2.5, r) - 1.0 * lin(o - 1.3, o, r) ** 2
    wall = Fn(f'outline - {LIP_OUT} (the wall stands back from the catch lip)', lambda a: out(a) - LIP_OUT)
    ops = [add(hub_collar(collar)),
           add(Revolve('Inner web', [(11.2, web[0]), (rim_in + 0.6, web[0]), (rim_in + 0.6, web[1]), (11.2, web[1])])),
           add(Polar('Rim wall with the catch heads', 0, 360, rim_in, wall, LIP_H - 0.05,
                     Fn(f'{base_top:g} rising to {head_top:g} on the heads (k = how far a head stands out), outer edge rounded', top, 'ar'), step=0.4)),
           add(Polar(f'Catch lip: the lowest {LIP_H} mm, {LIP_OUT} mm proud of the wall, square underside', 0, 360, rim_in, out, 0.0, LIP_H, step=0.4))]
    if channel:
        ops.append(cut(Revolve('Underside channel inside the rim', [(channel[0], -0.1), (channel[1], -0.1), (channel[1], channel[2]), (channel[0], channel[2])])))
    for j in range(windows):
        c = j * 360.0 / windows + 180.0 / windows
        ops.append(cut(Polar(f'Web window at {c:g}', c - win_span / 2, c + win_span / 2, win_r[0], win_r[1], -0.1, web[1] + 0.1)))
    ops += extras(out, k)
    a = single(id, name, R, ops, H, summary, doc, notes)
    return a

def P_rampart2(u):
    d = u * 90
    head = ss(50, 78, d) * (1 - ss(80, 83, d))
    return 0.952 + 0.048 * head

def rampart2():
    R = 0.57 / 0.58 * 25.0
    def extras(out, k):
        ex = []
        for j in range(4):
            c = 90 * j
            ex.append(add(local_poly(f'Beak on head {c + 70:g}', c + 72, [(19.4, -1.6), (23.0, -0.9), (23.6, 0.0), (23.0, 0.9), (19.4, 1.6)], 12.6, 14.6)))
            ex.append(cut(stadium(f'Oval pocket at {c + 25:g}', 16.6, c + 25, 6.4, 2.6, 90, 3.6, 8.1)))
        return ex
    return latch_wheel('rampart', 'Rampart', R, 4, P_rampart2, '0.952 + 0.048*smoothstep(50, 78, d)*(1 - smoothstep(80, 83, d)), d = 90u: a smooth wall, then a head climbing 1.2 mm to a sheer face',
                       14.6, 19.6, 12.4, 13.6, (4.2, 7.6), 11.4, extras,
                       'Defense, Mk II: a heavy smooth wall with four low Earth-style heads (1.2 mm proud, one sheer face each, a beak on top) and a catch lip. Lighter: 44 g.',
                       {'diameter': 2 * R, 'height': 14.6, 'game_weight': 44, 'lip': 1.4},
                       ['Before: a plain ring, nothing to catch. Now four heads give a smash attack a sheer face to bite, and the catch lip gives an upper attack an edge to lift.',
                        'Lighter (47 to 44 g) and a lower defense rating, so a clean hit can ring it out.'],
                       channel=(20.2, 22.9, 10.6))

def P_granite2(u):
    d = u * 90
    if d > 87: return 0.89 / 1.035
    wing = 0.89 + 0.11 * (d / 84) ** 0.8 * (1 - ss(84, 87, d))
    knuckle = 0.035 * ss(74, 81, d) * (1 - ss(84, 86.5, d))
    return min(1.0, (wing + knuckle) / 1.035)

def granite2():
    R = 25.0
    def extras(out, k):
        ex = []
        for j in range(4):
            c = 90 * j
            for m in range(3):
                ex.append(cut(Polar(f'Wing rib groove {m} on wing {c:g}', c + 20 + 18 * m, c + 23 + 18 * m, 20.4, Fn('outline - 1.4', lambda a: out(a) - 1.4), 12.0, 15.0)))
        return ex
    return latch_wheel('granite', 'Granite', R, 4, P_granite2, 'slopeQuad with a knuckle: (0.89 + 0.11*(d/84)^0.8 + 0.035*smoothstep(74, 81, d)) / 1.035, sheer at 84..87, d = 90u',
                       14.4, 19.2, 11.8, 14.4, (4.0, 7.6), 11.2, extras,
                       'Defense, Mk II: four broad sloped wings, each ending in a Thermal-style knuckle and hook (a sheer face 2.8 mm deep), ribbed tops and a catch lip. Lighter: 44 g.',
                       {'diameter': 2 * R, 'height': 14.4, 'game_weight': 44, 'lip': 1.3},
                       ['Before: the wings sloped into tiny gaps and blows slid off. Now each crest ends in a knuckle with a sheer hook face for an attacker to catch.'],
                       windows=4, win_span=22, channel=(19.8, 22.6, 9.4))

def P_pyre2(u):
    if u > 0.87: return 0.91
    if u > 0.83: return 0.91 + 0.09 * (1 - ss(0.83, 0.87, u))
    return 0.91 + 0.09 * sin(min(1.0, u / 0.8) * pi / 2) ** 2

def pyre2():
    R = 0.57 / 0.58 * 25.0
    def extras(out, k):
        ex = []
        for j in range(6):
            c = 60 * j
            ex.append(cut(stadium(f'Flame slot on tip {c:g}', 20.6, c + 32, 5.6, 1.1, 62, 11.0, 14.0)))
        return ex
    return latch_wheel('pyre', 'Pyre', R, 6, P_pyre2, '0.91 + 0.09*sin(min(1, u/0.8)*90deg)^2, then a sheer hook 0.83..0.87: six flame tips each curling into a small hook',
                       13.0, 19.4, 11.4, 13.0, (3.8, 7.2), 11.0, extras,
                       'Stamina, Mk II: six Flame-style tips, each curling into a small hook with a sheer face (2.2 mm), flame slots on top, a catch lip. Weight still out at the rim.',
                       {'diameter': 2 * R, 'height': 13.0, 'game_weight': 42, 'lip': 1.2},
                       ['Before: soft flame tips that fell away smoothly. Now each ends in a sheer hook face, the way the real Flame wheel\'s points do.'],
                       windows=6, win_span=22, channel=(20.0, 22.6, 9.2))

def P_orbit2(u):
    d = u * 90
    return 0.96 + 0.04 * ss(58, 80, d) * (1 - ss(82, 84, d))

def orbit2():
    R = 0.60 / 0.58 * 25.0
    def extras(out, k):
        return [add(local_poly(f'Fin rib on fin {90 * j + 70:g}', 90 * j + 74, [(20.0, -0.7), (24.4, -0.5), (24.4, 0.5), (20.0, 0.7)], 10.6, 12.2)) for j in range(4)]
    return latch_wheel('orbit', 'Orbit', R, 4, P_orbit2, '0.96 + 0.04*smoothstep(58, 80, d)*(1 - smoothstep(82, 84, d)), d = 90u: a flywheel rim with four Thermal-style fins',
                       12.2, 20.6, 10.0, 11.2, (3.0, 6.8), 10.6, extras,
                       'Stamina, Mk II: a thin flywheel with its weight at the rim, four low Thermal-style fins (1.0 mm, one sheer face each) and a catch lip. Light: 36 g, easy to push.',
                       {'diameter': 2 * R, 'height': 12.2, 'game_weight': 36, 'lip': 1.15},
                       ['Before: a plain round rim. Now four low fins give an attacker something to catch, without costing it much stamina.'],
                       windows=4, win_span=50, win_r=(13.6, 19.8), channel=(21.2, 24.4, 8.0))

def bastion2():
    R, H = 25.0, 15.2
    def bulge(a):
        return 0.5 + 0.5 * cos(radians(a) * 6)
    def out(a):
        b = bulge(a)
        rib = 0.35 * (0.5 + 0.5 * cos(radians(a) * 72)) * ss(0.35, 0.7, b)
        # each bulge ends in a sheer step on its leading side: 1.2 mm
        u = frac(a / 60)
        step = 1.2 * ss(0.62, 0.8, u) * (1 - ss(0.82, 0.85, u))
        return 22.6 + 1.6 * b ** 0.6 - rib + step
    o = Fn('22.6 + 1.6*bulge^0.6 - 0.35*rib + 1.2*smoothstep(0.62, 0.8, u)*(1 - smoothstep(0.82, 0.85, u)), bulge = 0.5 + 0.5*cos(6a), u = frac(a/60): ribbed bulges, each ending in a 1.2 mm sheer step', out)
    wall = Fn(f'outline - {LIP_OUT}', lambda a: out(a) - LIP_OUT)
    ops = [add(hub_collar(12.0)),
           add(Revolve('Inner web', [(11.2, 4.2), (20.5, 4.2), (20.5, 7.4), (11.2, 7.4)])),
           add(Polar('Armour rim with 6 stepped bulges and ribs', 0, 360, 20.0, wall, LIP_H - 0.05, Fn('15.2 - 1.4*((r-22.5)/2)^2 outside r=22.5 (rounded crown)', lambda a, r: H - 1.4 * max(0, (r - 22.5) / 2.0) ** 2, 'ar'), step=0.25)),
           add(Polar(f'Catch lip: the lowest {LIP_H} mm, {LIP_OUT} mm proud of the wall', 0, 360, 20.0, o, 0.0, LIP_H, step=0.25))]
    ops.append(underside('inside the armour rim', 20.8, 23.0, 12.6))
    for k in range(6):
        ops.append(cut(Polar(f'Web window at {30+60*k}', 30 + 60 * k - 16, 30 + 60 * k + 16, 14.2, 19.4, -0.1, 7.5)))
        ops.append(cut(Polar(f'Rim relief at {60*k}', 60 * k - 11, 60 * k + 11, 20.6, 22.4, 5.6, H + 0.1)))
    return single('bastion', 'Bastion', R, ops, H, 'Defense, Mk II: a heavy armour rim with six ribbed bulges, each now ending in a 1.2 mm sheer step (Earth-style heads), and a catch lip. Lighter: 45 g.',
                  {'diameter': 50.0, 'height': 15.2, 'game_weight': 45, 'lip': 1.4},
                  ['Before: rounded bulges with nothing to catch. Each now ends in a small sheer step for a smash attack, and the catch lip gives an upper attack an edge to lift.'])

def latch_assemblies():
    return [rampart2(), granite2(), pyre2(), orbit2(), bastion2()]

# =======================================================================================
# SERIES 3.2: THE RING-OUT KIT. Low defenders on T100 could not be rung out: an attacker on T85
# is only 1.5 mm lower, so its upturned faces get barely under their rims (lesson 36). T70 puts
# the attacker's wheel 3 mm under a T100 rim, and Updraft's faces are built to do nothing but
# get under it: four long, low wings whose undersides rise 45 deg to a thin scooping edge.
# Measured (scripts/ringoutbench.mjs, 16 rounds each against Monolith, Bastion, Sable, Lumen,
# Citadel): a scoop this strong on T70 won 48% (43% by ring-out); on T85 or T100, 23%.
# =======================================================================================
def t70():
    return track('t70', 'T70', 7.0, summary='The lowest track, 7.0 mm: its wheel sits 3 mm under a T100 rim, where an upturned face gets fully under it.',
                 doc={'height': 7.0, 'game': 't70'})

def P_updraft(u):
    """Four long wings: a ramp from the root to a sheer tip, then open space to the next."""
    d = u * 90
    if d < 10 or d > 80: return 0.8
    if d > 75: return 0.8 + 0.2 * (1 - ss(75, 80, d))
    return 0.8 + 0.2 * sin(min(1.0, (d - 10) / 62) * pi / 2) ** 1.1

def updraft():
    R, H = 24.6, 11.0
    TAN = 1.0  # tan 45 deg: the scoop under each wing
    out = Fn('24.6 * updraft(frac(a/90)); updraft: d = 90u; 0.8 outside 10..80; 0.8 + 0.2*sin(min(1, (d-10)/62)*90deg)^1.1 up to 75; sheer tip 75..80',
             lambda a: R * P_updraft(frac(a / 90)))
    k = lambda a: (out(a) / R - 0.8) / 0.2
    def bot(a, r):  # the scoop: the underside rises 45 deg toward the edge
        return TAN * max(0.0, r - 18.0) * k(a)
    def top(a, r):
        return 6.2 + 4.8 * k(a) ** 1.2 * ss(14.0, 19.5, r) - 1.6 * lin(out(a) - 1.6, out(a), r) ** 2
    ops = [add(hub_collar(10.6)),
           add(Polar('Low body with four scoop wings', 0, 360, 11.2, out, Fn('1.0*(r - 18.0)*k: the 45 deg scoop under each wing (k = how far the wing stands out)', bot, 'ar'),
                     Fn('6.2 + 4.8*k^1.2*smoothstep(14.0, 19.5, r) - 1.6*edge^2', top, 'ar'), step=0.5)),
           underside('under the body', 13.6, 17.4, 3.6)]
    for s in (0, 90, 180, 270):
        ops.append(cut(Polar(f'Wing underside hollow at {s + 45:g}', s + 22, s + 70, 14.4, Fn('outline - 2.4', lambda a: out(a) - 2.4), -0.1, 4.6)))
        ops.append(cut(Polar(f'Window between wings at {s + 85:g}', s + 79, s + 98, 13.8, 18.2, -0.1, H + 0.1)))
        ops.append(add(local_poly(f'Spine on wing {s + 45:g}', s + 52, [(14.6, -1.2), (22.2, -0.4), (22.2, 0.4), (14.6, 1.2)], 9.6, H)))
    return single('updraft', 'Updraft', R, ops, H, 'Upper attack, ring-out: four long, low wings whose undersides rise 45 deg to a thin scooping edge. On T70 it gets fully under a T100 rim and lifts the top off its tip.',
                  {'diameter': 49.2, 'height': H, 'game_weight': 44, 'upper': 0.85},
                  ['Low and thin (11.0 mm), so its scooping edges reach under the catch lips of the Series 3.1 defenders.',
                   'Built for nothing but the lift: little smash between the wings, and its open wings cost it spin in the air.'])

def ringout_assemblies():
    return [t70(), updraft()] + skid_assemblies()

# =======================================================================================
# SERIES 3.2: PARTS THE PHYSICS COULD USE BUT THE GAME DIDN'T HAVE (open problem 10).
# Metal Flat: a steel face that skates and holds a speed. FR100 and DS85: a ring or disc low on
# the track that touches the floor when the top leans, before the wheel's rim (the physics'
# skid contact, extras { kind: 'skid' }): FR100's ring turns freely, DS85's disc is fixed.
# Game sizes: 1 world unit = 25/0.58 mm across, so skid r 0.33 = 14.2 mm, 0.36 = 15.5 mm.
# =======================================================================================
def tip_metal_flat():
    h = 8.8
    face = Part('face', 'Steel flat face', 'steel', [add(Revolve('Steel face insert (dia 6.0 face, 0.2 chamfer)', [(0, 0.0), (2.8, 0.0), (3.0, 0.2), (3.0, 1.7), (0, 1.7)], 64))], bevel=0.05, obj='Face')
    body = [add(Revolve('Body: collet round the insert, shoulder cone, ribbed band, neck',
                        [(0, 1.6), (3.05, 1.6), (3.6, 1.6), (3.9, 1.9), (3.9, 3.4), (5.6, 4.4), (7.25, 4.4), (7.25, 6.4), (6.4, 6.9), (5.0, 6.9), (5.0, h - 2.7), (0, h - 2.7)], 96)),
            cut(Revolve('Pocket for the insert', [(0, 1.5), (3.05, 1.5), (3.05, 3.0), (0, 3.0)]))]
    body += [cut(rbox(f'Grip rib groove at {a}', a, 6.9, 7.6, 0.8, 4.6, 6.6)) for a in range(0, 360, 360 // 16)]
    body += tip_top(h)
    parts = {'body': Part('body', 'Metal Flat body', 'pom', body, bevel=0.1, obj='Body'), 'face': face}
    return Assembly('tip_mf', 'Metal Flat (MF)', 'tip', parts, [Mode('as_built', 'As built', {k: Place() for k in parts}, h, '')],
                    summary='A dia 6.0 steel flat face pressed into a POM collet. Steel grips the floor far less than plastic: it skates and holds a speed.',
                    doc={'diameter': 14.5, 'height': h, 'face_diameter': 6.0, 'game': 'mf'}, sheet_r=13,
                    notes=['The insert stands 0.1 mm below the collet\'s lip, so only steel touches the floor, upright or riding its edge.'])

def fr100():
    h = 10.0
    stops = [add(Revolve('Lower stop flange', [(6.5, 1.0), (8.2, 1.0), (8.2, 1.8), (6.5, 1.8)])),
             add(Revolve('Upper retaining bead', [(6.5, 3.6), (7.7, 3.6), (7.7, 4.2), (6.5, 4.2)]))]
    track_p = Part('track', 'FR100 spin track', 'pc', track_ops(h) + stops, bevel=0.12, obj='Track')
    ring_ops = [add(Revolve('Free skid ring (bore 14.4, dia 28.4, edge rounded where it meets the floor)',
                            [(7.2, 1.9), (13.4, 1.9), (14.2, 2.4), (14.2, 3.0), (13.6, 3.5), (7.2, 3.5)], 128))]
    ring_ops += [cut(Polar(f'Ring window at {a}', a - 22, a + 22, 9.0, 12.2, 1.8, 3.6)) for a in (45, 135, 225, 315)]
    ring_p = Part('ring', 'FR100 free skid ring', 'pom', ring_ops, bevel=0.1, obj='Ring')
    return Assembly('fr100', 'FR100', 'track', {'track': track_p, 'ring': ring_p}, [Mode('as_built', 'As built', {'track': Place(), 'ring': Place()}, h, '')],
                    summary='Free-ring track: a dia 28.4 POM ring turns freely low on a 10.0 mm track. Leaning about 32 deg, the top lands on the ring before its wheel\'s rim, and the ring rolls with the floor.',
                    doc={'height': h, 'diameter': 28.4, 'game': 'fr100, skid r 0.33 at 0.28, free'}, sheet_r=16,
                    notes=['Held between the lower stop flange (r 8.2) and the upper bead (r 7.7), 0.1 mm clear of each and 0.4 mm clear of the shaft: it turns on its own.',
                           'Its edge sits 2.8 mm up the track, 14.2 mm out: it meets a flat floor at a lean of about 32 deg, before a 50 mm wheel on this track (37 deg).'])

def ds85():
    h = 8.5
    def top(a, r):
        return 1.8 - 0.5 * max(0.0, (r - 13.5) / 2.0) ** 2
    disc = [add(Polar('Skid disc (dia 31.0), rounded rim underneath where it scrapes', 0, 360, 6.5, 15.5,
                      Fn('0.4 + 0.6*((r - 13.5)/2)^2 outside r=13.5 (the rim rounds up)', lambda a, r: 0.4 + 0.6 * max(0.0, (r - 13.5) / 2.0) ** 2, 'ar'),
                      Fn('1.8 - 0.5*((r - 13.5)/2)^2 outside r=13.5', top, 'ar'), step=1.0))]
    disc += [cut(Polar(f'Disc window at {a}', a - 18, a + 18, 8.6, 11.2, 0.3, 1.9)) for a in range(0, 360, 60)]
    disc += [add(rbox(f'Gusset at {a}', a, 6.6, 9.0, 1.0, 1.7, 3.6)) for a in range(30, 390, 60)]
    p = Part('track', 'DS85 spin track', 'pc', track_ops(h) + disc, bevel=0.12, obj='Track')
    return Assembly('ds85', 'DS85', 'track', {'track': p}, [Mode('as_built', 'As built', {'track': Place()}, h, '')],
                    summary='Skid-disc track: a fixed dia 31.0 disc moulded just above the tip on an 8.5 mm track. Knocked or banked over about 23 deg, the disc scrapes the floor before the wheel\'s rim can.',
                    doc={'height': h, 'diameter': 31.0, 'game': 'ds85, skid r 0.36 at 0.14'}, sheet_r=17,
                    notes=['The disc\'s rim is rounded underneath, so it scrapes rather than digs in; six gussets tie it to the shaft.'])

def skid_assemblies():
    return [tip_metal_flat(), fr100(), ds85()]

# =======================================================================================
# SERIES 3.3: METAL TIPS, A TRACK YOU SET, ARMOUR, SYMMETRIC STAMINA WHEELS, NEW RINGS.
# Game sizes: 1 world unit = 25/0.58 mm across (43.1 mm), so a game r of 0.47 is 20.3 mm.
# =======================================================================================
def tip_metal_ball():
    h = 8.8
    ball = Part('ball', 'Steel ball (dia 6.4)', 'steel', [add(Sphere('Hardened steel ball, dia 6.4', (0.0, 0.0, 3.2), 3.2, 48))], bevel=0.0, obj='Ball')
    body = [add(Revolve('Body: collet over the ball, shoulder cone, ribbed band, neck',
                        [(0, 2.0), (3.0, 2.0), (3.9, 2.8), (3.9, 3.6), (5.6, 4.4), (7.25, 4.4), (7.25, 6.4), (6.4, 6.9), (5.0, 6.9), (5.0, h - 2.7), (0, h - 2.7)], 96)),
            cut(Sphere('Ball seat (dia 6.5: 0.05 clear all round)', (0.0, 0.0, 3.2), 3.25, 48))]
    body += [cut(rbox(f'Grip rib groove at {a}', a, 6.9, 7.6, 0.8, 4.6, 6.6)) for a in range(0, 360, 360 // 16)]
    body += tip_top(h)
    parts = {'body': Part('body', 'Metal Ball body', 'pom', body, bevel=0.1, obj='Body'), 'ball': ball}
    return Assembly('tip_mb', 'Metal Ball (MB)', 'tip', parts, [Mode('as_built', 'As built', {k: Place() for k in parts}, h, '')],
                    summary='A dia 6.4 hardened steel ball held in a POM collet. Twice a plastic ball\'s weight, low down, and steel grips the stadium far less: it rolls in wide, slow loops and scrubs off little spin.',
                    doc={'diameter': 14.5, 'height': h, 'ball_diameter': 6.4, 'game': 'mb, 3.2 g'}, sheet_r=13,
                    notes=['The collet closes to dia 6.0 at z 2.0, below the ball\'s equator (z 3.2): the ball is held, and turns in its seat.',
                           'Steel ball 1.07 g of the tip\'s 3.2 g in the game; the rest is the collet and the weight the game gives a steel-cored tip.'])

def tip_metal_sharp():
    h = 9.0
    needle = Part('needle', 'Steel point', 'steel', [add(Revolve('Hardened steel point, 77 deg included, tip radius 0.1', [(0, 0.0), (0.1, 0.02), (1.6, 2.0), (1.6, 4.6), (0, 4.6)], 48))], bevel=0.0, obj='Point')
    body = [add(Revolve('Body round the point: shoulder cone, ribbed band, neck',
                        [(1.65, 2.05), (3.0, 2.05), (5.6, 4.4), (7.25, 4.4), (7.25, 6.4), (6.4, 6.9), (5.0, 6.9), (5.0, h - 2.7), (0, h - 2.7), (0, 4.65), (1.65, 4.65)], 96))]
    body += [cut(rbox(f'Grip rib groove at {a}', a, 6.9, 7.6, 0.8, 4.6, 6.6)) for a in range(0, 360, 360 // 16)]
    body += tip_top(h, hollow=3.6)
    parts = {'body': Part('body', 'Metal Sharp body', 'pom', body, bevel=0.1, obj='Body'), 'needle': needle}
    return Assembly('tip_ms', 'Metal Sharp (MS)', 'tip', parts, [Mode('as_built', 'As built', {k: Place() for k in parts}, h, '')],
                    summary='A hardened steel point pressed into a POM body: nearly twice a plastic sharp\'s weight and far smoother on the floor, so it settles in the centre and spins on longer.',
                    doc={'diameter': 14.5, 'height': h, 'point_included_deg': 77, 'game': 'ms, 2.8 g'}, sheet_r=13,
                    notes=['Only the steel touches: the body\'s cone starts 2.05 mm up, so it meets the floor at a lean of atan(2.05/3.0) = 34 deg, past where the wheel would.'])

def tip_hollow_flat():
    h = 8.8
    body = [add(Revolve('Body: hollow flat face (dia 6.6, centre recess dia 3.6), shoulder cone, ribbed band, neck',
                        [(1.8, 0.0), (3.1, 0.0), (3.3, 0.2), (3.3, 1.9), (3.9, 2.6), (5.6, 4.4), (7.25, 4.4), (7.25, 6.4), (6.4, 6.9), (5.0, 6.9), (5.0, h - 2.7), (0, h - 2.7), (0, 1.2), (1.8, 1.2)], 96))]
    body += [cut(rbox(f'Grip rib groove at {a}', a, 6.9, 7.6, 0.8, 4.6, 6.6)) for a in range(0, 360, 360 // 16)]
    body += tip_top(h, hollow=3.6)
    return Assembly('tip_hf', 'Hollow Flat (HF)', 'tip', {'tip': Part('tip', 'Hollow Flat tip', 'pom', body, bevel=0.1, obj='Tip')},
                    [Mode('as_built', 'As built', {'tip': Place()}, h, '')],
                    summary='A flat face with a hollow centre: only a ring 1.5 mm wide touches the floor. It drives on its edge like a flat, but upright there is no patch in the middle to scrub, so it keeps more spin.',
                    doc={'diameter': 14.5, 'height': h, 'face_diameter': 6.6, 'recess_diameter': 3.6, 'game': 'hf'}, sheet_r=13,
                    notes=['The recess is 1.2 deep, so the floor never reaches into it, even riding the 0.2 chamfer.'])

def vh():
    # A base track 10.0 high and four risers 2.0 high that lock between it and the wheel. A screw
    # jack that telescopes 8 mm cannot fit in a 10 mm track: the space it slides in is shorter than
    # its travel. Risers stack the height instead, each keyed like the track's own top.
    base_h = 10.0
    base = Part('track', 'VH base track (10.0)', 'pc', track_ops(base_h), bevel=0.12, obj='Track')
    seat = base_h - 1.2  # the collar's top, where the first riser (or the wheel) sits
    def riser(i):
        ops = [add(Revolve(f'Riser {i + 1}: ring 2.0 high (bore 9.2, dia 15.6), chamfered', [(4.6, 0.0), (7.2, 0.0), (7.8, 0.4), (7.8, 1.6), (7.2, 2.0), (4.6, 2.0)], 96))]
        ops += [add(rbox(f'Riser {i + 1} tab at {a}', a, 5.0, 6.8, 2.4, 1.9, 3.2)) for a in (0, 180)]
        ops += [cut(rbox(f'Riser {i + 1} tab socket at {a}', a, 4.9, 6.9, 2.6, -0.1, 1.3)) for a in (0, 180)]
        ops += [cut(rbox(f'Riser {i + 1} grip groove at {a}', a, 7.4, 8.4, 0.9, 0.5, 1.5)) for a in range(22, 382, 45)]
        return Part(f'riser{i + 1}', f'VH riser {i + 1}', 'pc', ops, bevel=0.1, obj=f'Riser{i + 1}')
    parts = {'track': base, **{f'riser{i + 1}': riser(i) for i in range(4)}}
    modes = []
    for n in range(5):
        place = {'track': Place()}
        for i in range(4):
            place[f'riser{i + 1}'] = Place(z=seat + 2.0 * i) if i < n else Place(hide=True)
        modes.append(Mode(f'vh{100 + 20 * n}', f'VH{100 + 20 * n}', place, base_h + 2.0 * n, f'{n} riser{"s" if n != 1 else ""}'))
    return Assembly('vh', 'VH', 'track', parts, modes,
                    summary='A track you set: a 10.0 base and four 2.0 risers. Each riser keys onto the tabs below it and carries the same tabs on top, so the wheel locks on whatever the stack: VH100 to VH180.',
                    doc={'height': '10.0 to 18.0', 'diameter': 15.6, 'game': 'vh, settings 100/120/140/160/180'}, sheet_r=12.5,
                    notes=['Each riser\'s sockets (2.6 wide, 1.3 deep) take the 2.4 x 1.2 tabs below it, 0.1 clear all round, so the stack cannot turn.',
                           'With risers the face bolt reaches less of the track\'s M10 bore: use the long face bolt for VH160 and VH180 (5.0 mm of thread left at VH180).',
                           'Why not a screw jack: 8.0 mm of travel needs a slide longer than the 5.8 mm a 10.0 track has under its collar.'])

def ar145():
    h = 14.5
    carrier = [add(Revolve('Armour carrier disc under the collar', [(6.5, 8.4), (13.6, 8.4), (14.0, 8.8), (14.0, 9.8), (13.6, 10.2), (6.5, 10.2)], 96))]
    carrier += [cut(Polar(f'Carrier window at {a}', a - 18, a + 18, 8.6, 12.4, 8.3, 10.3)) for a in range(30, 390, 60)]
    track_p = Part('track', 'AR145 spin track', 'pc', track_ops(h, flutes=6) + carrier, bevel=0.12, obj='Track')
    def z1(a, r):
        return 10.2 - 0.45 * (r - 14.05)
    plates = []
    for k in range(6):
        c = 60 * k
        plates.append(add(Polar(f'Armour plate at {c}: slopes down and out, 0.45 (24 deg)', c - 27, c + 27, 14.05, 20.3,
                                Fn('top - 1.4', lambda a, r: z1(a, r) - 1.4, 'ar'), Fn('10.2 - 0.45*(r - 14.05) (24 deg down and out)', z1, 'ar'), step=1.0)))
        plates.append(cut(Polar(f'Plate rib groove at {c}', c - 3, c + 3, 15.5, 19.6, Fn('top - 0.4', lambda a, r: z1(a, r) - 0.4, 'ar'), Fn('top + 0.1', lambda a, r: z1(a, r) + 0.1, 'ar'), step=1.0)))
    armor = Part('armor', 'AR145 armour plates (6)', 'pa_gf', plates, bevel=0.15, obj='Armor')
    return Assembly('ar145', 'AR145', 'track', {'track': track_p, 'armor': armor}, [Mode('as_built', 'As built', {'track': Place(), 'armor': Place()}, h, '')],
                    summary='Armoured track: six glass-filled nylon plates round a carrier disc just under the wheel, each sloping down and out at 24 deg to dia 40.6. A low attacker\'s ramp meets a down-slope, so it barely lifts the top, and bounces off.',
                    doc={'height': h, 'diameter': 40.6, 'game': 'ar145, armor r 0.47 n 6 at 0.72'}, sheet_r=22,
                    notes=['Each plate hangs 0.05 clear of the carrier\'s rim and is screwed to it from below (two M1.4 at 40% and 60% of its arc, not modelled).',
                           'The plates\' outer edge, 7.4 mm up, is 6 mm under a wheel\'s rim on this track: a ramp reaching under the rim lands on them.'])

# --- Fusion-wheel construction, from real wheels (a measured STL, 40.0 dia x 6.9, and photos):
# a flat deck plate round the hub, a raised cup wall the energy ring nests in, and the rim's
# blocks standing on the deck, their tops cut in flat facets with crisp chamfers, not smoothed.
# Real wheels stand about 0.17 of their diameter tall; at our 50.0 that is 8.6 to 9.2.
FW_DECK = 3.2           # deck plate thickness
FW_CUP = (18.7, 20.1)   # cup wall: inside 18.7 (rings reach 18.5), outside 20.1
FW_CUP_H = 6.6          # cup wall top
FW_COLLAR = 6.4         # hub collar top

def fw_base(label, windows):
    """Hub collar, deck plate and cup wall, with the deck's windows (centre angle, half-angle)."""
    r0, r1 = FW_CUP
    ops = [add(hub_collar(FW_COLLAR, 0.6)),
           add(Revolve(f'{label} deck plate, its outer underside chamfered', [(11.2, 0.0), (r0 + 0.2, 0.0), (r0 + 0.2, FW_DECK), (11.2, FW_DECK)])),
           add(Revolve(f'{label} cup wall the ring nests in, chamfered both top edges', [(r0, 0.0), (r1, 0.0), (r1, FW_CUP_H - 0.5), (r1 - 0.5, FW_CUP_H), (r0 + 0.6, FW_CUP_H), (r0, FW_CUP_H - 0.6)]))]
    for c, h in windows:
        w = lambda a, c=c, h=h: sin(pi * min(1.0, max(0.0, (a - c + h) / (2 * h))))
        ops.append(cut(Polar(f'Deck window at {c:g}: a lens, pointed both ways', c - h, c + h, Fn('16.1 - 1.9*sin(pi*t)', lambda a, w=w: 16.1 - 1.9 * w(a)),
                             Fn('16.1 + 1.9*sin(pi*t)', lambda a, w=w: 16.1 + 1.9 * w(a)), -0.1, FW_DECK + 0.1, step=0.5)))
    return ops

def fw_block(label, c, half, out, rin, zb, ridge=1.2, ch_out=1.6, ch_in=0.9, ch_dn=0.9):
    """A rim block centred at c, +-half deg: from rin(a) out to out(a). Its top zb(a) is cut into
    a roof (ridge along the middle, falling `ridge` to each side) and flat chamfers at both
    edges; a chamfer under the outer edge too. Every term is linear in r: flat facets."""
    def z1(a, r):
        ri, ro = rin(a), out(a)
        mid, hw = (ri + ro) / 2, max(0.2, (ro - ri) / 2)
        roof = ridge * min(1.0, abs(r - mid) / hw)
        return max(FW_DECK - 0.4, zb(a) - roof - ch_out * lin(ro - 1.4, ro, r) - ch_in * (1 - lin(ri, ri + 0.9, r)))
    def z0(a, r):
        ro = out(a)
        return min(FW_DECK - 0.6, ch_dn * lin(ro - 1.2, ro, r))
    return add(Polar(label, c - half, c + half, rin, out, Fn(f'{ch_dn:g}*lin(out - 1.2, out, r): chamfer under the edge', z0, 'ar'),
                     Fn(f'zb(a) - {ridge:g}*|r - mid|/halfwidth (roof) - {ch_out:g}*outer chamfer - {ch_in:g}*inner chamfer', z1, 'ar'), step=0.5))

def tri(x):
    return max(0.0, 1.0 - abs(x))

def P_kindle(u):
    # one flame block's outline (u = 0..1 over 120 deg): out to 25.0 at its middle, back to the
    # 22.4 saddle at both ends: symmetric
    t = min(1.0, max(0.0, (u - 0.5) / 0.42 + 0.5))
    return (22.4 + 2.6 * sin(pi * t) ** 0.55) / 25.0

def kindle():
    R, H = 25.0, 9.2
    out = Fn('25.0 * kindle(frac(a/120)); kindle(u) = (22.4 + 2.6*sin(pi*t)^0.55)/25, t = clamp((u - 0.5)/0.42 + 0.5): three flame blocks on a 22.4 saddle',
             lambda a: R * P_kindle(frac(a / 120)))
    ops = fw_base('Kindle', [(s, 22) for s in (0, 120, 240)])
    ops.append(add(Polar('Saddle round the cup: 22.4, chamfered over and under', 0, 360, FW_CUP[1] - 0.2, 22.4, Fn('0.7*lin(21.4, 22.4, r)', lambda a, r: 0.7 * lin(21.4, 22.4, r), 'ar'),
                         Fn('4.2 - 0.9*lin(21.2, 22.4, r)', lambda a, r: 4.2 - 0.9 * lin(21.2, 22.4, r), 'ar'), step=1.0)))
    for c in (60, 180, 300):
        w = lambda a, c=c: sin(pi * min(1.0, max(0.0, (a - c + 50.4) / 100.8)))
        # three tongues of flame, the middle one tallest: the top is the highest of three
        # triangles, so V notches part them; mirror-symmetric about c
        g = lambda a, c=c: max(tri((a - c) / 19), 0.74 * tri((a - c - 26) / 15), 0.74 * tri((a - c + 26) / 15))
        zb = lambda a, w=w, g=g: 3.6 + 5.6 * w(a) ** 0.5 * (0.35 + 0.65 * g(a))
        rin = Fn('20.0', lambda a: 20.0)
        ops.append(fw_block(f'Flame block at {c}: three tongues, the middle tallest, notched between, symmetric', c, 50, out, rin, zb, ridge=1.3))
        ops.append(cut(stadium(f'Oval window through the saddle at {c + 60:g} (0.85 wall outside it)', 20.95, c + 60, 6.0, 1.2, 90, -0.1, H)))
    return single('kindle', 'Kindle', R, ops, H, 'Stamina: three flame blocks on a low saddle, each with three faceted tongues of flame, the middle one tallest, mirror-symmetric so it meets the air and other tops the same in either spin.',
                  {'diameter': 50.0, 'height': H, 'game_weight': 42},
                  ['Built like a real fusion wheel: a 3.2 deck, a cup wall the energy ring nests in, and blocks with flat faceted tops (proportions from a measured wheel, 0.17 of its diameter tall).',
                   'Each tongue is a straight-sided triangle in elevation and every block edge is chamfered: the outline still rises and falls the same both ways round, so a blow slides along it.'])

ISO_SPAN = 200.0   # each crescent runs 200 deg: its last 20 deg overlap the next one's head

def iso_band(t):
    """Crescent at t = 0 (head) .. 1 (tail): (inner, outer) radius. Its centre line drifts in from
    24.4 to 20.8, its half-width is 2.5*sin(pi t)^0.7: a point at both ends."""
    if t < 0.0 or t > 1.0:
        return None
    rc = 24.4 - 3.6 * t
    hw = 2.5 * sin(pi * t) ** 0.7
    return max(19.9, rc - hw), min(25.0, rc + hw)

def iso_outer(u):
    """Outline at u = (a - head)/200 for the crescent whose head is at u = 0 (u in 0..0.9)."""
    b = iso_band(u)
    tail = iso_band(u + 0.9)   # the crescent before: 180 deg back is 0.9 of its span
    return max(b[1] if b else 0.0, tail[1] if tail else 0.0)

def slant_window(label, s, r0=14.1, r1=18.3, da=34.0, wmax=2.3, n=20):
    """A slanted lens through the deck: its centre line runs from (r0, s - da/2) to (r1, s + da/2),
    pointed at both ends. Four of them make the inside a pinwheel."""
    pts_l, pts_r = [], []
    for i in range(n + 1):
        t = i / n
        r = r0 + (r1 - r0) * t; a = radians(s - da / 2 + da * t)
        x, y = r * cos(a), r * sin(a)
        # the centre line's direction, then its normal
        r2 = r0 + (r1 - r0) * min(1, t + 0.01); a2 = radians(s - da / 2 + da * min(1, t + 0.01))
        r1_ = r0 + (r1 - r0) * max(0, t - 0.01); a1 = radians(s - da / 2 + da * max(0, t - 0.01))
        dx, dy = r2 * cos(a2) - r1_ * cos(a1), r2 * sin(a2) - r1_ * sin(a1)
        L = sqrt(dx * dx + dy * dy); nx, ny = -dy / L, dx / L
        w = wmax * sin(pi * t) ** 0.8
        pts_l.append((x + nx * w, y + ny * w)); pts_r.append((x - nx * w, y - ny * w))
    return Prism(label, pts_r + pts_l[::-1][1:-1], -0.1, FW_DECK + 0.1)

def isotherm():
    R, H = 25.0, 9.0
    ops = fw_base('Isotherm', [])
    ops += [cut(slant_window(f'Slanted window at {s}: a lens, pointed both ends', s)) for s in (45, 135, 225, 315)]
    for k, head in enumerate((0.0, 180.0)):
        T = lambda a, head=head: (a - head) / ISO_SPAN
        w = lambda a, T=T: sin(pi * min(1.0, max(0.0, T(a))))
        rin = Fn('inner edge: 24.4 - 3.6t - 2.5*sin(pi t)^0.7 (not under 19.9)', lambda a, T=T: iso_band(min(1.0, max(0.0, T(a))))[0])
        rout = Fn('outer edge: 24.4 - 3.6t + 2.5*sin(pi t)^0.7 (not over 25.0)', lambda a, T=T: iso_band(min(1.0, max(0.0, T(a))))[1])
        zb = lambda a, w=w: 3.6 + 5.4 * w(a) ** 0.6
        ops.append(fw_block(f'Crescent {k + 1} from {head:g} deg: head out at the rim, tail in, pointed both ends', head + ISO_SPAN / 2, ISO_SPAN / 2 - 0.5, rout, rin, zb, ridge=1.3))
        ops.append(cut(Polar(f'Pocket under crescent {k + 1}', head + 0.3 * ISO_SPAN, head + 0.7 * ISO_SPAN, Fn('inner + 0.9', lambda a, rin=rin: rin(a) + 0.9),
                             Fn('outer - 1.5', lambda a, rout=rout: rout(a) - 1.5), -0.1, 2.6, step=0.5)))
        for j, d in enumerate((0.16, 0.2, 0.24)):
            a = head + d * ISO_SPAN
            ops.append(cut(Polar(f'Fin groove {j + 1} at {a:g}', a - 1.0, a + 1.0, 21.0, 25.2, Fn('zb - 2.0 (0.7 under the roof at the edges)', lambda a_, r, zb=zb: zb(a_) - 2.0, 'ar'), H + 0.1, step=0.5)))
    return single('isotherm', 'Isotherm', R, ops, H, 'Stamina: two long crescents, each pointed at both ends: its head out at the rim, its tail running on inside the next one\'s head. Roofed and chamfered, with fin grooves behind each head and four slanted windows inside.',
                  {'diameter': 50.0, 'height': H, 'game_weight': 40},
                  ['Built like a real fusion wheel: a 3.2 deck, a cup wall the energy ring nests in, and two crescents with flat faceted tops (0.18 of the diameter tall).',
                   'Where a tail runs inside the next head the outline never drops under 22.4: no gap for a blow to catch, and both ends of each crescent taper in plan and in height, so it meets the air the same either way.'])

def rings_s33():
    L = []
    # Corona: twelve sun rays, symmetric
    def cor(a):
        d = abs(frac(a / 30) - 0.5) * 2
        return 17.1 + 1.4 * max(0.0, 1 - d / 0.55) ** 2.2
    ex = [add(local_poly(f'Sun ray at {a}', a + 15, [(11.8, -1.1), (17.6, -0.25), (18.2, 0.0), (17.6, 0.25), (11.8, 1.1)], 5.2, 6.1)) for a in range(0, 360, 30)]
    ex += [add(ring('Inner halo', 9.4, 10.4, 5.2, 6.1))]
    L.append(ring_part('er_corona', 'Corona', 'pc_amber', Fn('17.1 + 1.4*max(0, 1 - d/0.55)^2.2, d = |frac(a/30) - 0.5|*2: twelve symmetric points', cor), 5.6, ex,
                       'Twelve sun rays round a raised halo, the same both ways round: it suits any wheel.', holes=6, hole_a0=0, theme='sun rays'))
    # Helix: three raised ribs spiralling out round a round ring
    ex = []
    for k in range(3):
        c = 120 * k
        ex.append(add(Polar(f'Helix rib from {c}', c, c + 100, Fn('11.6 + 5.4*(a - a0)/100', lambda a, c=c: 11.6 + 5.4 * (a - c) / 100), Fn('12.6 + 5.4*(a - a0)/100', lambda a, c=c: 12.6 + 5.4 * (a - c) / 100), 5.0, 6.2, step=1.0)))
        ex.append(cut(Polar(f'Helix groove from {c + 14}', c + 14, c + 104, Fn('11.0 + 5.4*(a - a0)/90', lambda a, c=c: 11.0 + 5.4 * (a - c - 14) / 90), Fn('11.5 + 5.4*(a - a0)/90', lambda a, c=c: 11.5 + 5.4 * (a - c - 14) / 90), 4.9, 5.6, step=1.0)))
    L.append(ring_part('er_helix', 'Helix', 'pc_violet', 18.0, 5.4, ex, 'Three ribs spiral out round a smooth, round ring.', holes=3, hole_a0=60, theme='spiral'))
    # Facet: an octagon cut like a gem
    Rc = 17.8
    def fac(a):
        dev = radians(frac(a / 45) * 45 - 22.5)
        return Rc * cos(radians(22.5)) / cos(dev)
    def crown(a, r):
        dev = radians(frac(a / 45) * 45 - 22.5)
        return 6.3 - 1.5 * lin(12.0, Rc * cos(radians(22.5)), r * cos(dev))
    ex = [add(Polar('Faceted crown: eight flat facets sloping out', 0, 360, 11.6, Fn('outline - 0.4', lambda a: fac(a) - 0.4), 3.0, Fn('6.3 - 1.5*(distance to the side - 12)/(16.44 - 12)', crown, 'ar'), step=0.5))]
    ex += [cut(local_poly(f'Diamond at {a + 22.5:g}', a + 22.5, [(12.4, 0.0), (14.0, -1.0), (15.6, 0.0), (14.0, 1.0)], 5.6, 6.5)) for a in range(0, 360, 45)]
    f = ring_part('er_facet', 'Facet', 'pc_ice', Fn('17.8*cos(22.5)/cos(dev): an octagon, flat sides 16.44 out', fac), 4.9, ex,
                  'An octagon cut like a gem: eight flat facets and eight diamond marks.', holes=4, hole_a0=0, theme='cut gem')
    f.modes[0].height = 6.3  # the crown's peak, at its inner edge
    L.append(f)
    # Circuit: traces and nodes
    ex = []
    for k in range(6):
        c = 60 * k
        ex.append(cut(rbox(f'Trace out at {c}', c, 11.6, 15.0, 0.6, 5.0, 5.6)))
        ex.append(cut(Polar(f'Trace round from {c}', c, c + 22, 14.7, 15.3, 5.0, 5.6, step=0.5)))
        ex.append(add(cyl(f'Node at {c + 22}', 15.0, c + 22, 0.95, 5.0, 6.2, 20)))
        ex.append(add(cyl(f'Pad at {c + 40}', 16.8, c + 40, 0.6, 5.0, 5.9, 16)))
    ex += [cut(ring('Outer trace', 17.0, 17.4, 5.0, 5.6))]
    L.append(ring_part('er_circuit', 'Circuit', 'pc_emerald', 17.9, 5.5, ex, 'A round ring etched with circuit traces, raised nodes where they end.', holes=6, hole_a0=30, theme='circuit'))
    return L

def series33_assemblies():
    return [tip_metal_ball(), tip_metal_sharp(), tip_hollow_flat(), vh(), ar145(), kindle(), isotherm()] + rings_s33()
