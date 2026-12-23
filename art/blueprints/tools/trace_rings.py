# Traces the ten energy rings from the owner's reference sheet (reference/rings/er_master_10.webp):
# each top view's silhouette (outside and windows), its drawn lines (cut in as grooves) and its
# second-colour inlays (cut in as shallow panels), scaled to the diameter the sheet gives.
# Writes reference/rings/trace_<id>.json (loops in mm, x right, y up, centred on the bore) and an
# overlay PNG per ring to check the trace by eye.
#   python art/blueprints/tools/trace_rings.py
import os, json, math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
import contourpy
from shapely.geometry import Polygon, MultiPolygon
from shapely.ops import unary_union

HERE = os.path.dirname(os.path.abspath(__file__))
REF = os.path.join(os.path.dirname(HERE), 'reference', 'rings')
UP = 4  # upscale before tracing
LINE_DARK = 0.10   # a drawn line: this much darker than the ring's local mean
INLAY_CLOSE = 3    # px (upscaled) to close an inlay's gaps

# id, crop box in the sheet (px), diameter (mm), thickness (mm), how the ring separates from the paper
def box(cx, cy, h=74):
    return (cx - h, cy - h, cx + h, cy + h)

RINGS = [
    ('er_narwhal',   box(154, 192, 70), 36.8, 5.8, 'sat'),
    ('er_plume',     box(413, 193),     36.5, 5.4, 'sat'),
    ('er_mane',      box(672, 192),     37.0, 6.2, 'sat'),
    ('er_wyrmscale', box(931, 193),     36.9, 6.0, 'sat'),
    ('er_rampage',   box(1191, 194, 76), 37.2, 6.4, 'sat'),
    ('er_aquila',    box(154, 510, 72), 36.6, 5.5, 'sat'),
    ('er_warden',    box(413, 508),     37.1, 6.3, 'sat'),
    ('er_tide',      box(672, 508),     36.7, 5.6, 'sat'),
    ('er_swanwing',  box(932, 508),     36.6, 5.5, 'light'),
    ('er_nova',      box(1191, 508),    36.4, 5.3, 'dark'),
]

def hsv(a):
    mx, mn = a.max(-1), a.min(-1)
    s = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-6), 0)
    return s, mx

def shift_or(m, r):
    out = m.copy()
    for dy in range(-r, r + 1):
        for dx in range(-r, r + 1):
            if dx * dx + dy * dy <= r * r:
                out |= np.roll(np.roll(m, dy, 0), dx, 1)
    return out

def erode(m, r):
    return ~shift_or(~m, r)

def components(m):
    """label 4-connected components of a bool mask (small images: a plain flood fill)"""
    lab = np.zeros(m.shape, np.int32); n = 0
    H, W = m.shape
    for y0 in range(H):
        for x0 in range(W):
            if m[y0, x0] and not lab[y0, x0]:
                n += 1; st = [(y0, x0)]; lab[y0, x0] = n
                while st:
                    y, x = st.pop()
                    for yy, xx in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
                        if 0 <= yy < H and 0 <= xx < W and m[yy, xx] and not lab[yy, xx]:
                            lab[yy, xx] = n; st.append((yy, xx))
    return lab, n

def loops_of(mask, blur=1.2):
    img = Image.fromarray((mask * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(blur))
    z = np.asarray(img, float) / 255.0
    gen = contourpy.contour_generator(z=z)
    return [np.asarray(L) for L in gen.lines(0.5) if len(L) > 8]

def to_poly(loops, cx, cy, s, min_area):
    """loops to one shape by the even-odd rule: a loop inside another is a hole in it"""
    g = Polygon()
    for L in loops:
        pts = [((x - cx) * s, -(y - cy) * s) for x, y in L]
        p = Polygon(pts).buffer(0)
        if p.area > min_area:
            g = g.symmetric_difference(p)
    return [g]

def trace(id, box, dia, T, how):
    im = Image.open(os.path.join(REF, 'er_master_10.webp')).convert('RGB').crop(box)
    im = im.resize((im.width * UP, im.height * UP), Image.LANCZOS)
    a = np.asarray(im, float) / 255.0
    s, v = hsv(a)
    bg = np.median(np.concatenate([a[:6].reshape(-1, 3), a[-6:].reshape(-1, 3)]), 0)
    dist = np.sqrt(((a - bg) ** 2).sum(-1))
    hue = np.arctan2(np.sqrt(3) * (a[..., 1] - a[..., 2]), 2 * a[..., 0] - a[..., 1] - a[..., 2])
    if how == 'sat':
        m = (s > 0.28) & (v > 0.15)
    elif how == 'dark':
        m = (v < 0.55) | ((s > 0.25) & (v < 0.85))
    else:  # light: anything off the paper's colour
        m = (dist > 0.10) & (s > 0.06)
    # the core: opened hard, so dimension lines and the grid drop out; the largest piece is the ring
    core = shift_or(erode(shift_or(m, 3), 3), 0)
    core = shift_or(erode(core, 4), 4)
    lab, n = components(core)
    H, W = m.shape
    sizes = np.bincount(lab.ravel())[1:]
    ring0 = np.isin(lab, 1 + np.nonzero(sizes > 0.12 * sizes.max())[0])   # every big piece (blocks split by inlays)
    # ...then grown back to everything of the ring's own colour, paler parts too (hub rings, light
    # bands), as long as it touches the core
    h0 = np.median(hue[ring0])
    dh = np.abs(np.angle(np.exp(1j * (hue - h0))))
    if how == 'dark':
        like = (dist > 0.16) & (v < 0.80)
    elif how == 'light':
        like = (dist > 0.08) & (s > 0.05)
    else:
        like = m | ((dist > 0.12) & (s > 0.10) & (dh < 0.45))
    like = shift_or(erode(shift_or(like, 2), 2), 0)
    ring = ring0.copy()
    for _ in range(40):
        grown = shift_or(ring, 2) & like
        grown |= ring0
        if (grown == ring).all(): break
        ring = grown
    ring = shift_or(erode(ring, 2), 2) | ring0
    # holes: paper regions not reaching the border; small ones are noise, filled
    hl, hn = components(~ring)
    border = set(np.unique(np.concatenate([hl[0], hl[-1], hl[:, 0], hl[:, -1]]))) - {0}
    holes = []
    for k in range(1, hn + 1):
        if k in border: continue
        area = (hl == k).sum()
        if area < 0.0012 * H * W:
            ring |= hl == k
        else:
            holes.append(k)
    # centre: first the middle of the filled outer silhouette, then the bore: the round hole
    # nearest it (its centroid), if one is close
    filled = ring.copy()
    for k in holes: filled |= hl == k
    fy, fx = np.nonzero(filled)
    gx, gy = fx.mean(), fy.mean()
    Rg = math.sqrt(filled.sum() / math.pi)
    best = (0.0, (gx, gy), None)
    for k in holes:
        ys, xs = np.nonzero(hl == k)
        c = (xs.mean(), ys.mean()); d = math.hypot(c[0] - gx, c[1] - gy)
        if d < 0.12 * Rg and (best[2] is None or d < best[0]): best = (d, c, k)
    cx, cy = best[1]
    # the outline: the outside of the largest traced piece, in px about the bore
    from shapely.geometry import Point
    px = unary_union(to_poly(loops_of(ring), cx, cy, 1.0, 20.0))
    px = max(px.geoms, key=lambda g: Polygon(g.exterior).area) if hasattr(px, 'geoms') else px
    outer = Polygon(px.exterior)
    # its radius: per degree the farthest point, then a high share of those (a dimension line
    # or label touching the ring reaches out over only a few degrees, so it is clipped off)
    xy = np.asarray(outer.exterior.coords)
    ang = (np.degrees(np.arctan2(xy[:, 1], xy[:, 0])) % 360).astype(int)
    rr = np.hypot(xy[:, 0], xy[:, 1])
    per = np.zeros(360)
    np.maximum.at(per, ang, rr)
    R = np.percentile(per[per > 0], 92)
    outer = outer.intersection(Point(0, 0).buffer(R * 1.015, 256))
    sc = (dia / 2) / outer.exterior.distance(Point(0, 0)) if False else (dia / 2) / max(np.hypot(*np.asarray(outer.exterior.coords).T))
    from shapely import affinity
    body = affinity.scale(outer, sc, sc, origin=(0, 0))
    body = body.buffer(-0.3, 32).buffer(0.3, 32)          # opening: drops whiskers thinner than 0.6 mm
    body = max(body.geoms, key=lambda g: g.area) if hasattr(body, 'geoms') else body
    body = Polygon(body.exterior).simplify(0.04)
    # windows: paper regions enclosed by the ring, away from the bore
    wins = []
    for k in holes:
        if k == best[2]: continue
        ys, xs = np.nonzero(hl == k)
        if math.hypot(xs.mean() - cx, ys.mean() - cy) < 0.25 * R: continue
        m_ = hl == k
        g = unary_union(to_poly(loops_of(m_, 1.0), cx, cy, 1.0, 10.0))
        wins.append(affinity.scale(g, sc, sc, origin=(0, 0)))
    window = unary_union(wins).buffer(0.15).buffer(-0.15) if wins else Polygon()
    bore_r = None
    if best[2] is not None:
        bore_r = math.sqrt((hl == best[2]).sum() / math.pi) * sc
    band = body.difference(Point(0, 0).buffer(11.2, 128))   # the creature: outside the common hub
    # drawn lines inside: darker than the ring just round them (local contrast, so shading and
    # pale highlights are not read as lines), kept only where they form strokes
    inner = erode(ring, 3)
    vb = np.asarray(Image.fromarray((v * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(3 * UP)), float) / 255
    hue0 = np.median(hue[inner])
    if np.median(s[inner]) < 0.15:     # a grey ring: any colour at all is the second colour
        other = s > 0.22
    else:
        other = (np.abs(np.angle(np.exp(1j * (hue - hue0)))) > 0.6) & (s > 0.18)
    lines = inner & (v < vb - LINE_DARK) & ~other
    # lines drawn over an inlay: darker than the inlay's own colour round them
    def mblur(x, m, r):
        bx = np.asarray(Image.fromarray(((x * m) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r)), float)
        bm = np.asarray(Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r)), float)
        return bx / np.maximum(bm, 1)
    vo = mblur(v, other.astype(float), 3 * UP)
    lines_on = inner & shift_or(other, 2) & (v < vo - LINE_DARK) & (v < vb - 0.3 * LINE_DARK)
    def mm(g):
        g = g if not hasattr(g, 'geoms') else unary_union([q for q in g.geoms])
        return affinity.scale(g, sc, sc, origin=(0, 0))
    def clean(g, amin):
        gs = list(g.geoms) if hasattr(g, 'geoms') else [g]
        return unary_union([q for q in gs if q.geom_type == 'Polygon' and q.area >= amin])
    def strokes(g, amin, lmin):
        """only pieces with some length to them: a stroke of the pen, not a speck of shading"""
        gs = list(g.geoms) if hasattr(g, 'geoms') else [g]
        keep = []
        for q in gs:
            if q.geom_type != 'Polygon' or q.area < amin: continue
            mrr = q.minimum_rotated_rectangle
            xy = list(mrr.exterior.coords)
            L = max(math.dist(xy[0], xy[1]), math.dist(xy[1], xy[2]))
            if L >= lmin: keep.append(q)
        return unary_union(keep)
    groove = mm(unary_union(to_poly(loops_of(lines, 0.8), cx, cy, 1.0, 1.0)))
    groove = groove.buffer(0.06, 8).buffer(-0.06, 8)                    # smooth, join hairline breaks
    groove = strokes(groove.intersection(band.buffer(-0.6)), 0.06, 1.1)
    # inlays: a second colour (hue far from the ring's own), closed into whole shapes
    h0 = np.median(hue[inner & ~lines])
    dh = np.abs(np.angle(np.exp(1j * (hue - h0))))
    inl = inner & other
    inl = erode(shift_or(inl, INLAY_CLOSE), INLAY_CLOSE)                 # close: braid strands, frame corners
    inl = shift_or(erode(inl, 1), 1)
    inlay = mm(unary_union(to_poly(loops_of(inl, 1.0), cx, cy, 1.0, 4.0)))
    inlay = clean(inlay.buffer(0.08, 8).buffer(-0.08, 8).intersection(band.buffer(-0.45)), 0.3)
    on = mm(unary_union(to_poly(loops_of(lines_on, 0.8), cx, cy, 1.0, 1.0))).buffer(0.06, 8).buffer(-0.06, 8)
    groove_on = strokes(on.intersection(inlay.buffer(-0.1)), 0.05, 0.8)
    groove = clean(groove, 0.06)
    sc = sc  # mm per upscaled px
    def dump(g):
        if g.is_empty: return []
        gs = list(g.geoms) if hasattr(g, 'geoms') else [g]
        out = []
        for p in gs:
            if p.geom_type != 'Polygon' or p.area < 0.05: continue
            p = p.simplify(0.03)
            out.append([list(map(lambda q: [round(q[0], 3), round(q[1], 3)], p.exterior.coords[:-1]))] +
                       [list(map(lambda q: [round(q[0], 3), round(q[1], 3)], h.coords[:-1])) for h in p.interiors])
        return out
    data = {'id': id, 'diameter': dia, 'thickness': T, 'source': 'reference/rings/er_master_10.webp', 'scale_mm_per_px': sc * UP,
            'body': dump(body), 'windows': dump(window), 'bore_r_mm': bore_r, 'R_px': float(R), 'grooves': dump(groove), 'inlays': dump(inlay), 'inlay_grooves': dump(groove_on)}
    json.dump(data, open(os.path.join(REF, f'trace_{id}.json'), 'w'))
    # overlay
    ov = im.copy(); d = ImageDraw.Draw(ov)
    P = lambda x, y: (cx + x / sc, cy - y / sc)
    for g, col in ((body, (255, 0, 0)), (window, (255, 0, 255)), (groove, (0, 0, 255)), (inlay, (0, 160, 0))):
        if g.is_empty: continue
        for p in (g.geoms if hasattr(g, 'geoms') else [g]):
            if p.geom_type != 'Polygon': continue
            for ring_ in [p.exterior] + list(p.interiors):
                d.line([P(x, y) for x, y in ring_.coords], fill=col, width=2)
    ov.save(os.path.join(REF, f'trace_{id}.png'))
    print(f'{id}: body {body.area:.0f} mm2, {len(wins)} windows {window.area:.0f} mm2, bore r {bore_r or 0:.2f}, grooves {groove.area:.1f} mm2, inlays {inlay.area:.1f} mm2 (lines on them {groove_on.area:.1f}), centre px ({cx / UP:.1f}, {cy / UP:.1f})')

if __name__ == '__main__':
    import sys
    want = sys.argv[1:]
    for r in RINGS:
        if not want or r[0] in want:
            trace(*r)
