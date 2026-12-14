# Reference wheels: real attack wheels, reconstructed for study from photos on the Beyblade wiki
# (beyblade.fandom.com). The rim's outline is traced from a top-view photo (reference/trace_*.json,
# tools/trace_outline.py) and smoothed; the hub ring, spokes and inner ring are modelled from
# proportions read off the same photos; heights come from side and angled photos, as shares of
# the diameter (Ray's edge-on photo: rim 0.156 of the diameter thick). All are drawn at our 50 mm
# wheel size so they compare with ours directly. They are study models of depth, slopes and
# contact points, not exact replicas and not parts of the game, whose wheels stay its own designs.
import os, json
from math import pi, sin, cos, sqrt, radians
import spec
from spec import Fn, Polar, Revolve, Part, Place, Mode, Assembly, add, cut, ring, ss, lin, frac, rbox

HERE = os.path.dirname(os.path.abspath(__file__))
R = 25.0

def trace(name):
    t = json.load(open(os.path.join(HERE, 'reference', f'trace_{name}.json')))
    r = t['r']; n = len(r)
    # smooth again: a circular median (4.5 deg) then a mean (3.5 deg), keeping sheer drops sharp-ish
    med = [sorted(r[(i + k) % n] for k in range(-4, 5))[4] for i in range(n)]
    sm = [sum(med[(i + k) % n] for k in range(-3, 4)) / 7 for i in range(n)]
    top = max(sm); sm = [x / top for x in sm]
    def f(a):
        x = (a % 360) / 360 * n; i = int(x) % n; g = x - int(x)
        return R * (sm[i] * (1 - g) + sm[(i + 1) % n] * g)
    return Fn(f'25.0 x the outline traced from {t["source"]} ({t["note"]}), smoothed', f), min(sm) * R

def stand(out, rmin):
    """how far the rim stands out at angle a: 0 at the deepest gap, 1 at the outermost points"""
    return lambda a: max(0.0, (out(a) - rmin) / (R - rmin))

def frame(hub, ring_, spokes, z_hub, z_web):
    """The inside every real wheel shares: a hub ring round the bore, spokes, an inner ring."""
    (h0, h1), (r0, r1), (n, w, a0) = hub, ring_, spokes
    ops = [add(Revolve('Hub ring', [(h0, 0), (h1, 0), (h1, z_hub - 0.4), (h1 - 0.4, z_hub), (h0, z_hub)])),
           add(Revolve('Inner ring', [(r0, 0), (r1, 0), (r1, z_web), (r0, z_web)]))]
    ops += [add(rbox(f'Spoke at {a0 + k * 360 / n:g}', a0 + k * 360 / n, h1 - 0.3, r0 + 0.3, w, 0.0, z_web * 0.85)) for k in range(n)]
    return ops

def ref(id, name, note, ops, H, weight, verdict, lesson, sheet_r=29.5):
    p = Part('wheel', f'{name} (study model)', 'zamak', ops, bevel=0.2, obj='Wheel')
    return Assembly('ref_' + id, f'{name} (real)', 'reference', {'wheel': p}, [Mode('as_built', 'As built', {'wheel': Place()}, H, '')],
                    summary=note, doc={'weight_real': weight}, notes=[verdict, lesson], sheet_r=sheet_r)

def galaxy():
    out, rmin = trace('galaxy'); k = stand(out, rmin)
    def top(a, r):   # four sub-wings per wing, each curving up toward its tip
        sub = frac(frac(a / 120) * 4.4)
        return 5.0 + 3.0 * ss(0.1, 1.0, sub) * k(a) * ss(17.5, 23.5, r)
    ops = frame((5.2, 8.0), (14.0, 16.0), (4, 3.4, 45), 7.6, 5.0)
    ops += [add(Polar('Wing band: 3 wings of 4 upturned sub-wings', 0, 360, 15.6, out, 0.0, Fn('5.0 + 3.0 x rise within each sub-wing, toward the rim', top, 'ar'), step=0.5)),
            cut(Polar('Hollow wings, open underneath', 0, 360, 17.2, Fn('outline - 1.4', lambda a: out(a) - 1.4), -0.1, 3.8, step=0.5))]
    return ref('galaxy', 'Galaxy', 'Three main wings, each split into four sub-wings that curve up; wings hollow underneath; 29.4 g.', ops, 8.0, 29.4,
               'Weak attack (wiki): the wings curve in over their own gaps, covering the smash points, and the hollow wings leave it light, so it recoils.',
               'Lesson: never let a wing cover the face that should strike; keep mass in the wings, not hollow shells.')

def storm():
    out, rmin = trace('storm'); k = stand(out, rmin)
    top = lambda a, r: 6.6 - 0.9 * lin(23.4, 25, r) ** 2
    ops = frame((5.2, 7.6), (13.4, 15.4), (6, 2.6, 30), 7.2, 5.2)
    ops += [add(Polar('Outer band: 3 flat wings with jagged ends', 0, 360, 16.4, out, 0.0, Fn('flat 6.6, rounded outer edge', top, 'ar'), step=0.5))]
    return ref('storm', 'Storm', 'Three flat, nearly round wings with slightly jagged ends and short gaps; 30.4 g.', ops, 7.2, 30.4,
               'Mediocre attack (wiki): flat, nearly round wings give smooth contact points that catch little; the gaps are short.',
               'Lesson: a near-round rim deflects; depth between wings and a sheer face are what catch.')

def ray():
    out, rmin = trace('ray'); k = stand(out, rmin)
    def top(a, r):   # a bumpy wing top
        bump = 0.5 + 0.5 * cos(2 * pi * frac(frac(a / 120) * 3))
        return 6.2 + 0.9 * bump * ss(18, 23, r) * k(a)
    ops = frame((5.2, 7.8), (13.8, 15.8), (4, 3.6, 0), 7.4, 5.0)
    ops += [add(Polar('Outer band: 3 bumpy wings, blunt ends, two indents each', 0, 360, 15.4, out, 0.0, Fn('6.2 + 0.9 x a bump on each third of a wing', top, 'ar'), step=0.5))]
    return ref('ray', 'Ray', 'A thin, bumpy three-wing wheel: blunt wing ends behind small gaps, two indents along each wing; 29.4 g.', ops, 7.4, 29.4,
               'Small KO window (wiki): the blunt ends smash only at high spin, and it is thin and light.',
               'Lesson: indents add little hits, but blunt, shallow ends need weight behind them.')

def cyclone():
    out, rmin = trace('cyclone'); k = stand(out, rmin)
    def top(a, r):   # each blade climbs toward its tip
        return 5.4 + 3.0 * ss(0.1, 0.9, frac(a / 72)) * k(a) * ss(18, 24, r)
    def bot(a, r):   # and is cut away underneath it: an upturned lip
        return 2.6 * ss(0.4, 0.95, frac(a / 72)) * k(a) * ss(20, 24.5, r)
    ops = frame((5.2, 7.6), (14.0, 16.0), (4, 3.2, 45), 7.2, 5.0)
    ops += [add(Polar('Outer band: 5 jagged blades sloping up', 0, 360, 15.6, out, Fn('underside rising under each blade tip', bot, 'ar'),
                      Fn('top climbing toward each blade tip', top, 'ar'), step=0.5))]
    return ref('cyclone', 'Cyclone', 'Five small jagged blades that slope upward; 32.6 g.', ops, 8.4, 32.6,
               'Decent smash that reaches high (wiki): the upturned blades strike under taller tops; best on a low track (105 or lower).',
               'Lesson: upward slopes on a low track lift the other top off its tip, and a lifted top has no grip.')

def blitz():
    out, rmin = trace('blitz'); k = stand(out, rmin)
    def top(a, r):   # 7 mm core; contact points ramp up toward the front of each wing; 3 mm frame ring on top
        front = 1 - ss(0.72, 1.0, frac(a / 120 * 3))
        return 7.0 + 2.4 * k(a) * ss(19, 24, r) * front
    ops = frame((5.2, 8.0), (14.0, 17.6), (4, 3.8, 0), 10.0, 6.6)
    ops += [add(Revolve('Frame ring (on top of the core)', [(14.4, 6.6), (18.6, 6.6), (18.6, 9.6), (18.2, 10.0), (14.4, 10.0)])),
            add(Polar('Core band: six sloped contact points in three wings', 0, 360, 17.0, out, 0.0, Fn('7.0, rising 2.4 toward the front of each contact point', top, 'ar'), step=0.5))]
    return ref('blitz', 'Blitz (Assault)', '4D: a 31.1 g core with six contact points and a 12.6 g metal frame; 43.7 g in all.', ops, 10.0, 43.7,
               'Top-tier attack (wiki): heavy, its contact points fully exposed, the metal sloping down and outward into bumps at the front of each wing so contact lands on them.',
               'Lesson: about 44 g, exposed points with room in front, and a slight slope that turns hits upward.')

def variares():
    out, rmin = trace('variares'); k = stand(out, rmin)
    def top(a, r):
        d = abs(frac(a / 120 + 0.5) - 0.5) * 120   # from the nearest point
        return 8.2 + 1.8 * (1 - ss(6, 30, d)) * ss(19, 24, r)
    ops = frame((5.2, 8.4), (14.4, 17.4), (3, 5.0, 60), 10.4, 8.2)
    ops += [add(Polar('Thick body: 3 pointed wings with spike indents', 0, 360, 17.0, out, 0.0, Fn('8.2, raised 1.8 toward each point', top, 'ar'), step=0.5)),
            cut(Polar('Hollow under each wing', 0, 360, 18.6, Fn('outline - 1.6', lambda a: out(a) - 1.6), -0.1, 3.0, step=0.5))]
    return ref('variares', 'Variares (Attack)', '4D, dual spin: three thick pointed wings with spike indents and a PC frame between them; 43.6 g.', ops, 10.4, 43.6,
               'Top-tier attack despite being sold as defense (wiki): three sharp points smash in either spin, spike indents add hits, and its weight holds recoil down.',
               'Lesson: few, sharp, symmetric points plus weight; a plastic insert between them takes the sting out of recoil.')

def reference_assemblies():
    return [galaxy(), storm(), ray(), cyclone(), blitz(), variares()]
