# Traces a wheel's outline from a top-view photo: masks the wheel, finds its centre, and marches
# rays outward to read the rim's radius every half degree. Writes the outline (radius as a share of
# the largest, at CCW angles seen from above) and an overlay to check the trace by eye.
# Reference study only: these outlines measure what makes real attack wheels work; the game's
# wheels stay its own designs.
#   python trace_outline.py <images dir> <out dir>
import os, sys, json, math
import numpy as np
from PIL import Image, ImageDraw

def hsv(a):
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    mx, mn = a.max(-1), a.min(-1)
    s = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-6), 0)
    return s, mx

MASKS = {
    # name: (file, mask(rgb float 0..1) -> bool, notes)
    # name: (file, mask, note), folded over its own symmetry (SYM: copies, and median or min)
    'galaxy': ('galaxy_top.jpg', lambda a: (hsv(a)[0] > 0.28) & (a[..., 2] > a[..., 1] + 0.05), 'Takara Tomy photo, top view'),
    'storm': ('storm_04.jpg', lambda a: a.mean(-1) < 0.70, 'photo, top view'),
    'ray': ('ray_green.jpg', lambda a: (a[..., 1] - np.maximum(a[..., 0], a[..., 2])) > 0.12, 'WBBA green release, photo (slightly oblique)'),
    'blitz': ('blitz3.png', lambda a: a.mean(-1) < 0.93, 'render, Assault mode'),
    'variares': ('variares_attack.jpg', lambda a: a.mean(-1) < 0.90, 'official image, Attack mode'),
    'cyclone': ('cyclone_official.jpg', lambda a: a.mean(-1) > 0.22, 'official image (low resolution)'),
}

SYM = {'galaxy': (3, 'median'), 'storm': (3, 'min'), 'ray': (3, 'median'), 'blitz': (3, 'median'), 'variares': (3, 'median'), 'cyclone': (5, 'median')}

def crop_panel(im):
    """The small official images sit in a black panel with a label: keep the left 70%."""
    w, h = im.size
    return im.crop((int(w * 0.02), int(h * 0.04), int(w * 0.70), int(h * 0.96)))

def largest_blob(mask):
    # label 4-connected components (simple BFS on a downsampled grid is enough)
    H, W = mask.shape
    lab = np.zeros((H, W), np.int32); best, best_n, cur = 0, 0, 0
    for y0 in range(0, H, 3):
        for x0 in range(0, W, 3):
            if mask[y0, x0] and lab[y0, x0] == 0:
                cur += 1; n = 0; st = [(y0, x0)]; lab[y0, x0] = cur
                while st:
                    y, x = st.pop(); n += 1
                    for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                        yy, xx = y + dy, x + dx
                        if 0 <= yy < H and 0 <= xx < W and mask[yy, xx] and lab[yy, xx] == 0:
                            lab[yy, xx] = cur; st.append((yy, xx))
                if n > best_n:
                    best, best_n = cur, n
    return lab == best

def fill_holes(mask):
    H, W = mask.shape
    out = np.zeros((H, W), bool); st = []
    for x in range(W):
        for y in (0, H - 1):
            if not mask[y, x]: st.append((y, x))
    for y in range(H):
        for x in (0, W - 1):
            if not mask[y, x]: st.append((y, x))
    for p in st: out[p] = True
    while st:
        y, x = st.pop()
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            yy, xx = y + dy, x + dx
            if 0 <= yy < H and 0 <= xx < W and not mask[yy, xx] and not out[yy, xx]:
                out[yy, xx] = True; st.append((yy, xx))
    return ~out

def silhouette(m, filled, cx, cy, rpx):
    """The top-view silhouette as loops in units of the largest radius (y up): the outside and the
    real openings (windows, bore). Specular highlights that read as gaps are dropped by size."""
    from shapely.geometry import box, Polygon
    from shapely.ops import unary_union
    body = filled.copy()
    holes = filled & ~m
    # keep only big openings: label them, measure
    H, W = m.shape
    lab = np.zeros((H, W), np.int32); cur = 0; keep_mask = np.zeros((H, W), bool)
    area_min = 0.008 * filled.sum()
    for y0, x0 in zip(*np.nonzero(holes)):
        if lab[y0, x0]:
            continue
        cur += 1; st = [(y0, x0)]; lab[y0, x0] = cur; pts = []
        while st:
            y, x = st.pop(); pts.append((y, x))
            for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                yy, xx = y + dy, x + dx
                if 0 <= yy < H and 0 <= xx < W and holes[yy, xx] and not lab[yy, xx]:
                    lab[yy, xx] = cur; st.append((yy, xx))
        if len(pts) > area_min:
            ys, xs = zip(*pts); keep_mask[list(ys), list(xs)] = True
    solid = body & ~keep_mask
    boxes = []
    for y in range(H):
        row = solid[y]
        if not row.any():
            continue
        d = np.diff(np.concatenate([[0], row.astype(np.int8), [0]]))
        for x0, x1 in zip(np.nonzero(d == 1)[0], np.nonzero(d == -1)[0]):
            boxes.append(box(x0, y, x1, y + 1))
    g = unary_union(boxes).buffer(1.5).buffer(-1.5).simplify(0.8)
    if g.geom_type != 'Polygon':
        g = max(g.geoms, key=lambda p: p.area)
    k = 1.0 / rpx
    tf = lambda c: [[round((x - cx) * k, 4), round(-(y - cy) * k, 4)] for x, y in c]
    return [tf(g.exterior.coords)[:-1]] + [tf(h.coords)[:-1] for h in g.interiors if Polygon(h).area > area_min * 0.5]

def trace(name, src, dst):
    fn, mf, note = MASKS[name]
    im = Image.open(os.path.join(src, fn)).convert('RGB')
    if im.width <= 220:
        im = crop_panel(im)
    scale = 900 / max(im.size)
    im = im.resize((int(im.width * scale), int(im.height * scale)), Image.LANCZOS)
    a = np.asarray(im).astype(np.float32) / 255
    m = mf(a)
    m = largest_blob(m)
    filled = fill_holes(m)
    ys, xs = np.nonzero(filled)
    cy, cx = ys.mean(), xs.mean()
    R0 = math.sqrt(filled.sum() / math.pi)
    # centre on the bore: the hole nearest the middle, when there is one
    hole = filled & ~m
    hy, hx = np.nonzero(hole)
    if len(hy) and name != 'variares':  # Variares' bore is under its bolt
        near = (hy - cy) ** 2 + (hx - cx) ** 2 < (0.25 * R0) ** 2
        if near.sum() > 50:
            cy, cx = hy[near].mean(), hx[near].mean()
    rs = []
    for i in range(720):
        ang = math.radians(i * 0.5)
        c, s = math.cos(ang), -math.sin(ang)   # CCW seen from above: image y points down
        # the farthest wheel pixel along the ray: the rim's reach at this angle
        last = 0.0; r = 0.3 * R0
        while r < 1.6 * R0:
            x, y = int(round(cx + c * r)), int(round(cy + s * r))
            if 0 <= x < m.shape[1] and 0 <= y < m.shape[0] and filled[y, x]:
                last = r
            r += 0.5
        rs.append(last)
    rs = np.array(rs)
    n, how = SYM.get(name, (1, 'median'))
    if n > 1:
        stack = np.stack([np.roll(rs, -k * 720 // n) for k in range(n)])
        f = np.median(stack, 0) if how == 'median' else stack.min(0)
        rs = np.concatenate([f[:720 // n]] * n)[:720]
    # a light smoothing (3 samples) against pixel noise
    rs = (np.roll(rs, 1) + rs + np.roll(rs, -1)) / 3
    # a light extra smoothing (2.5 deg) against pixel jitter
    rs = sum(np.roll(rs, k) for k in range(-2, 3)) / 5
    rn = rs / rs.max()
    sil = silhouette(m, filled, cx, cy, rs.max())
    ov = im.copy(); d = ImageDraw.Draw(ov)
    pts = [(cx + rs[i] * math.cos(math.radians(i * 0.5)), cy - rs[i] * math.sin(math.radians(i * 0.5))) for i in range(720)]
    d.line(pts + [pts[0]], fill=(230, 30, 30), width=3)
    d.ellipse((cx - 4, cy - 4, cx + 4, cy + 4), fill=(230, 30, 30))
    ov.save(os.path.join(dst, f'trace_{name}.png'))
    json.dump({'name': name, 'source': fn, 'note': note, 'r': [round(float(x), 4) for x in rn], 'silhouette': sil}, open(os.path.join(dst, f'trace_{name}.json'), 'w'))
    print(name, 'centre', round(cx), round(cy), 'R', round(rs.max()), 'min/max', round(rn.min(), 3))

if __name__ == '__main__':
    src, dst = sys.argv[1], sys.argv[2]
    os.makedirs(dst, exist_ok=True)
    for n in (sys.argv[3:] or MASKS):
        trace(n, src, dst)
