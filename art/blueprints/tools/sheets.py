# Composes the technical drawing sheets from the renders and data written by analyse.py.
#   python art/blueprints/tools/sheets.py      -> art/blueprints/sheets/*.png + Spinforge_Blueprints.pdf
# Every view is placed at a known scale in millimetres, so dimensions, section hatching, plan
# outlines and index rays are drawn in the same coordinates as the model.
import os, sys, json, math, textwrap, datetime
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.patches import PathPatch, FancyArrowPatch, Arc, Rectangle
from matplotlib.path import Path
from matplotlib.backends.backend_pdf import PdfPages
import matplotlib.image as mpimg

HERE = os.path.dirname(os.path.abspath(__file__))
BP = os.path.dirname(HERE)
sys.path.insert(0, BP)
import spec  # noqa: E402

WORK = os.path.join(BP, 'out', 'work')
SHEETS = os.path.join(BP, 'sheets')
FIG = (18, 10.125)
DPI = 170
INK = '#14181f'
BLUE = '#1d64c8'
RED = '#c62828'
GRID = '#dfe6ee'
PAPER = '#fbfcfd'
REV = 'Rev 3.6'
DATE = '2026-12-22'
plt.rcParams.update({'font.family': 'DejaVu Sans', 'font.size': 7.5, 'axes.linewidth': 0.6})

# ------------------------------------------------------------------ primitives ----------
def poly_path(polys, sx=1.0):
    verts, codes = [], []
    for p in polys:
        for ring in [p['ext']] + p['holes']:
            pts = [(x * sx, y) for x, y in ring]
            verts += pts; codes += [Path.MOVETO] + [Path.LINETO] * (len(pts) - 2) + [Path.CLOSEPOLY]
    return Path(verts, codes) if verts else None

def draw_polys(ax, polys, color=INK, hatch=None, lw=0.7, fill='white', ls='-', alpha=1.0, z=3):
    pa = poly_path(polys)
    if pa is None:
        return
    ax.add_patch(PathPatch(pa, facecolor=fill, edgecolor=color, lw=lw, hatch=hatch, ls=ls, alpha=alpha, zorder=z))

def view_axes(fig, rect, ext, title=None, grid=True):
    ax = fig.add_axes(rect)
    ax.set_xlim(ext[0], ext[1]); ax.set_ylim(ext[2], ext[3]); ax.set_aspect('equal', anchor='C')
    ax.set_xticks([]); ax.set_yticks([])
    for s in ax.spines.values():
        s.set_visible(False)
    ax.set_facecolor('none')
    if grid:
        step = 5
        for x in range(int(ext[0] // step) * step, int(ext[1]) + 1, step):
            ax.axvline(x, color=GRID, lw=0.35, zorder=0)
        for y in range(int(ext[2] // step) * step, int(ext[3]) + 1, step):
            ax.axhline(y, color=GRID, lw=0.35, zorder=0)
    if title:
        ax.set_title(title, fontsize=8.5, fontweight='bold', color=INK, pad=3)
    return ax

def image(ax, path, ext):
    if os.path.exists(path):
        ax.imshow(mpimg.imread(path), extent=ext, zorder=2, interpolation='antialiased')

def iso_axes(fig, rect, path, title=None):
    ax = fig.add_axes(rect); ax.axis('off')
    if os.path.exists(path):
        ax.imshow(mpimg.imread(path))
    if title:
        ax.set_title(title, fontsize=8.5, fontweight='bold', color=INK, pad=2)
    return ax

def arrow(ax, p0, p1, color=INK, lw=0.6, both=True, z=6):
    ax.add_patch(FancyArrowPatch(p0, p1, arrowstyle='<|-|>' if both else '-|>', mutation_scale=7, lw=lw, color=color, zorder=z, shrinkA=0, shrinkB=0))

def dia_dim(ax, r, ang_deg, label=None, color=INK, off=0.0):
    a = math.radians(ang_deg)
    c, s = math.cos(a), math.sin(a)
    arrow(ax, (-r * c, -r * s), (r * c, r * s), color)
    t = label or f'Ø {2 * r:.1f}'
    ax.text(r * 0.55 * c + off, r * 0.55 * s + off, t, fontsize=7.5, color=color, ha='center', va='center', rotation=ang_deg if abs(ang_deg) < 90 else ang_deg - 180,
            bbox=dict(fc='white', ec='none', pad=0.6), zorder=7)

def vdim(ax, x, z0, z1, label, color=INK, side=1, ext_from=None):
    arrow(ax, (x, z0), (x, z1), color)
    if ext_from is not None:
        for z in (z0, z1):
            ax.plot([ext_from, x + 0.6 * side], [z, z], color=color, lw=0.4, zorder=6)
    ax.text(x + 0.9 * side, (z0 + z1) / 2, label, fontsize=7.5, color=color, rotation=90, ha='left' if side > 0 else 'right', va='center', zorder=7,
            bbox=dict(fc='white', ec='none', pad=0.5))

def hdim(ax, z, x0, x1, label, color=INK):
    arrow(ax, (x0, z), (x1, z), color)
    ax.text((x0 + x1) / 2, z, label, fontsize=7, color=color, ha='center', va='center', zorder=7, bbox=dict(fc=PAPER, ec='none', pad=0.6))

def ray(ax, ang, r0, r1, label=None, color=RED, lw=0.8, ls='-', fs=6.8, lab_r=None):
    a = math.radians(ang)
    ax.plot([r0 * math.cos(a), r1 * math.cos(a)], [r0 * math.sin(a), r1 * math.sin(a)], color=color, lw=lw, ls=ls, zorder=8)
    if label:
        lr = lab_r or r1 + 1.2
        ax.text(lr * math.cos(a), lr * math.sin(a), label, fontsize=fs, color=color, ha='center', va='center', zorder=9,
                bbox=dict(fc='white', ec='none', pad=0.3, alpha=0.85))

def angle_arc(ax, r, a0, a1, label, color=RED):
    ax.add_patch(Arc((0, 0), 2 * r, 2 * r, theta1=min(a0, a1), theta2=max(a0, a1), color=color, lw=0.9, zorder=8))
    am = math.radians((a0 + a1) / 2)
    ax.text((r + 1.6) * math.cos(am), (r + 1.6) * math.sin(am), label, fontsize=7.5, color=color, ha='center', va='center', fontweight='bold', zorder=9,
            bbox=dict(fc='white', ec='none', pad=0.4))

def section_line(ax, ang, W, label='A'):
    a = math.radians(ang); c, s = math.cos(a), math.sin(a)
    ax.plot([-W * 0.97 * c, W * 0.97 * c], [-W * 0.97 * s, W * 0.97 * s], color=INK, lw=0.6, ls=(0, (8, 2, 1.5, 2)), zorder=8)
    for sg in (-1, 1):
        x, y = sg * W * 0.95 * c, sg * W * 0.95 * s
        # view direction: from -normal (the elevation looks along +Y for angle 0)
        nx, ny = -(-s), -(c)
        ax.annotate('', xy=(x + nx * 2.4, y + ny * 2.4), xytext=(x, y), arrowprops=dict(arrowstyle='-|>', color=INK, lw=0.7), zorder=9)
        ax.text(x + nx * 3.6, y + ny * 3.6, label, fontsize=8, fontweight='bold', ha='center', va='center', zorder=9)

def ladders(ax, polys, ext, max_n=9):
    """Z levels and radii read off a section: ticks to the right (Z) and below (r)."""
    hz, vr = {}, {}
    for p in polys:
        for ring in [p['ext']] + p['holes']:
            for (x0, z0), (x1, z1) in zip(ring, ring[1:]):
                if abs(z1 - z0) < 1e-3 and abs(x1 - x0) > 0.5:
                    k = round(z0, 1); hz[k] = hz.get(k, 0) + abs(x1 - x0)
                if abs(x1 - x0) < 1e-3 and abs(z1 - z0) > 0.5 and x0 > 0.3:
                    k = round(x0, 2); vr[k] = vr.get(k, 0) + abs(z1 - z0)
    zs = sorted(sorted(hz, key=lambda k: -hz[k])[:max_n])
    rs = sorted(sorted(vr, key=lambda k: -vr[k])[:max_n])
    xr = ext[1] - 0.3
    span = ext[3] - ext[2]
    lastz = -99
    for z in zs:
        ax.plot([xr - 1.2, xr], [z, z], color=BLUE, lw=0.5, zorder=8)
        if z - lastz > span * 0.045:
            ax.text(xr + 0.3, z, f'{z:g}', fontsize=6.2, color=BLUE, va='center', ha='left', zorder=8)
            lastz = z
    zb = ext[2] + 0.2
    last = -99
    for r in rs:
        ax.plot([r, r], [zb, zb + 1.0], color=BLUE, lw=0.5, zorder=8)
        if r - last > (ext[1] - ext[0]) * 0.03:
            ax.text(r, zb - 0.3, f'{r:g}', fontsize=5.8, color=BLUE, va='top', ha='center', rotation=90, zorder=8)
            last = r
    return zs, rs

# ------------------------------------------------------------------ sheet frame ---------
def new_sheet(title, subtitle, sheet_no, total, material='', mass='', note=''):
    fig = plt.figure(figsize=FIG, facecolor=PAPER)
    bg = fig.add_axes([0, 0, 1, 1]); bg.axis('off'); bg.set_xlim(0, 1); bg.set_ylim(0, 1)
    bg.add_patch(Rectangle((0.006, 0.01), 0.988, 0.98, fill=False, lw=1.4, ec=INK))
    bg.add_patch(Rectangle((0.011, 0.018), 0.978, 0.964, fill=False, lw=0.5, ec=INK))
    for i in range(1, 8):
        x = 0.011 + 0.978 * i / 8
        for y0, y1 in ((0.982, 0.99), (0.01, 0.018)):
            bg.plot([x, x], [y0, y1], color=INK, lw=0.5)
        bg.text(x - 0.978 / 16, 0.986, str(8 - i + 1), fontsize=6, ha='center', va='center')
    bg.text(0.019, 0.955, title, fontsize=17, fontweight='bold', color=INK, va='center')
    bg.text(0.019, 0.928, subtitle, fontsize=9, color='#36404d', va='center')
    # title block
    x0, y0, w, h = 0.66, 0.018, 0.329, 0.058
    bg.add_patch(Rectangle((x0, y0), w, h, fill=True, fc='white', lw=0.8, ec=INK, zorder=1))
    cells = [('PROJECT', 'SPINFORGE ARENA'), ('SHEET', f'{sheet_no} / {total}'), ('REV', REV), ('DATE', DATE),
             ('UNITS', 'mm, deg CCW from +X (top view)'), ('SCALE', 'views true to scale, 5 mm grid'), ('MATERIAL', material or '-'), ('MASS (computed)', mass or '-')]
    for i, (k, v) in enumerate(cells):
        cx = x0 + (i % 4) * w / 4; cy = y0 + (1 - i // 4) * h / 2
        bg.add_patch(Rectangle((cx, cy), w / 4, h / 2, fill=False, lw=0.4, ec=INK, zorder=2))
        bg.text(cx + 0.003, cy + h / 2 - 0.006, k, fontsize=5.2, color='#5a6573', va='top', zorder=3)
        bg.text(cx + 0.003, cy + 0.008, v, fontsize=6.6 if len(v) < 30 else 5.6, color=INK, va='bottom', fontweight='bold', zorder=3)
    bg.text(0.019, 0.026, note or 'Generated from art/blueprints/spec.py: the same numbers build the Blender model (build.py). Third-angle projection: top view above, elevation from the front (-Y), underside view shows the part turned over about X.',
            fontsize=6.2, color='#5a6573', va='bottom')
    return fig, bg

def text_block(bg, x, y, w, lines, size=7.2, title=None, color=INK, lh=0.0165):
    if title:
        bg.text(x, y, title, fontsize=8.5, fontweight='bold', color=INK, va='top'); y -= lh * 1.25
    cpl = max(20, int(w * 18 * 72 / (size * 0.56)))
    for ln in lines:
        bullet = ln.startswith('- ')
        body = ln[2:] if bullet else ln
        wrapped = textwrap.wrap(body, cpl - 2) or ['']
        for i, t in enumerate(wrapped):
            bg.text(x + (0.008 if bullet else 0), y, ('• ' if bullet and i == 0 else '  ' if bullet else '') + t, fontsize=size, color=color, va='top')
            y -= lh * size / 7.2
    return y

# ------------------------------------------------------------------ view panels ---------
def plan_view(fig, rect, d, png, ext, title, outline=None, dims=True, rmax=None, index=None, sec=True):
    ax = view_axes(fig, rect, ext, title)
    image(ax, png, ext)
    W = ext[1]
    if outline:
        for polys, color, ls in outline:
            draw_polys(ax, polys, color=color, fill='none', lw=1.0, ls=ls, z=5)
    if dims and rmax:
        dia_dim(ax, rmax, -32)
        dia_dim(ax, spec.BORE_R if d['kind'] in ('4d', 'slide', 'single') else rmax, 58, label=None) if d['kind'] in ('4d', 'slide', 'single') else None
    if index:
        for lab, angs, color in index:
            for a in angs:
                ray(ax, a, 0, W * 0.98, color=color, lw=0.5, ls=(0, (3, 2)))
    if sec:
        section_line(ax, d.get('section_angle', 0.0), W)
    ax.plot([0], [0], marker='+', color=INK, ms=8, mew=0.6, zorder=8)
    return ax

def elev_view(fig, rect, png, ext, title, height=None, rmax=None, z0=0.0, color=INK):
    ax = view_axes(fig, rect, ext, title)
    image(ax, png, ext)
    if height is not None:
        x = min(ext[1] - 2.2, (rmax or 0) + 1.3)
        vdim(ax, x, z0, z0 + height, f'{height:.1f}', color=color, side=1, ext_from=(rmax or 0) * 0.6)
    if rmax:
        hdim(ax, z0 - 1.9, -rmax, rmax, f'Ø {2 * rmax:.1f}')
        for sx in (-rmax, rmax):
            ax.plot([sx, sx], [z0 - 2.3, z0 - 0.2], color=INK, lw=0.4, zorder=6)
    ax.axhline(0, color=INK, lw=0.4, ls=(0, (6, 2, 1, 2)), zorder=1)
    return ax

def section_view(fig, rect, polys_list, ext, title, styles, ladder_polys=None):
    ax = view_axes(fig, rect, ext, title)
    for polys, (color, hatch) in zip(polys_list, styles):
        draw_polys(ax, polys, color=color, hatch=hatch, lw=0.7)
    ax.axvline(0, color=INK, lw=0.5, ls=(0, (8, 2, 1.5, 2)), zorder=1)
    if ladder_polys is not None:
        ladders(ax, ladder_polys, ext)
    return ax

def sec_ext(d, z0, z1):
    W = d['W']
    return [-W, W, z0 - 2.4, max(z1 + 1.6, z0 + 2 * W * 0.30)]

def fmt_angles(a):
    return ', '.join(f'{x:g}' for x in a)

# ------------------------------------------------------------------ sheets: 4D ---------
def mass_str(d, asm):
    m = f"{d['mass_total']:.1f} g"
    if asm.doc.get('mass'):
        m += f" (source {asm.doc['mass']} g)"
    return m

def parts_sheet(asm, d, no, total):
    W = d['W']
    pids = [p for p in d['views']]
    fig, bg = new_sheet(f'{asm.name.upper()}  ·  PART DRAWINGS', asm.summary, no, total,
                        material=' / '.join(sorted({spec.MATERIALS[asm.parts[p].mat]['name'].split(' (')[0].split(',')[0] for p in asm.parts})), mass=mass_str(d, asm))
    cols = [(0.012, pids[0]), (0.504, pids[1])] if len(pids) > 1 else [(0.012, pids[0])]
    for x0, pid in cols:
        v = d['views'][pid]
        part = asm.parts[pid]
        p = d['parts'][pid]
        label = 'PART 1 · CORE' if pid == 'core' else 'PART 2 · ' + ('FRAME' if pid == 'frame' else (('BUMPER' if 'Bumper' in asm.parts[pid].obj else 'CLAW' if 'Claw' in asm.parts[pid].obj else 'BLADE') + ' (x3, one per channel)') if pid.startswith('blade') else pid.upper())
        bg.add_patch(Rectangle((x0, 0.085), 0.484, 0.82, fill=False, lw=0.6, ec='#9aa6b4'))
        bg.text(x0 + 0.006, 0.895, label, fontsize=11, fontweight='bold', color=BLUE if pid != 'core' else INK, va='top')
        bg.text(x0 + 0.006, 0.874, f"{part.name}  ·  object '{part.obj}'  ·  {spec.MATERIALS[part.mat]['name']}  ·  {p['mass']:.2f} g  ·  Z {p['z'][0]:g} .. {p['z'][1]:g}",
                fontsize=7.2, color='#36404d', va='top')
        rmax = max(dd['rmax'] for k, dd in d['parts'].items() if k == pid or (k == 'pads' and pid == spec.pads_owner(asm)))
        z0, z1 = v['z']
        idx = [(lab, angs, RED if 'rame' in lab or 'lade' in lab or 'ug' in lab else '#6b7785') for lab, angs in (asm.index or [])
               if ((pid == 'core') == ('ore' in lab or 'Head' in lab))]
        plan_view(fig, [x0 + 0.004, 0.43, 0.238, 0.42], d, os.path.join(WORK, asm.id, v['top']['png']), v['top']['ext'], 'TOP VIEW', rmax=rmax, index=idx)
        bx = view_axes(fig, [x0 + 0.244, 0.43, 0.238, 0.42], v['bottom']['ext'], 'UNDERSIDE (turned over about X)')
        image(bx, os.path.join(WORK, asm.id, v['bottom']['png']), v['bottom']['ext'])
        bx.plot([0], [0], marker='+', color=INK, ms=8, mew=0.6, zorder=8)
        e = v['elev']['ext']
        elev_view(fig, [x0 + 0.004, 0.27, 0.238, 0.15], os.path.join(WORK, asm.id, v['elev']['png']), e, 'ELEVATION (from -Y)', height=z1 - z0, rmax=rmax, z0=z0)
        polys = [pp for pp in v['section']]
        se = sec_ext(d, z0, z1)
        section_view(fig, [x0 + 0.244, 0.25, 0.238, 0.17], polys, se, f"SECTION A-A (through the axis along {d['section_angle']:g} / {d['section_angle']+180:g} deg)",
                     [(INK, '////'), (BLUE, '\\\\\\\\')], ladder_polys=polys[0])
        iso_axes(fig, [x0 + 0.004, 0.09, 0.16, 0.16], os.path.join(WORK, asm.id, v['iso']['png']), 'ISOMETRIC')
        # the operation list: what the guide tells the Blender agent to do, in order
        ops = []
        for k, (kind, prim) in enumerate(part.ops):
            ops.append(f"{k + 1:>2}. {'+' if kind == 'add' else '-'} {prim.label}")
        n = len(ops)
        colw = 0.16
        per = 13
        for c in range(0, min(n, per * 2), per):
            bg.text(x0 + 0.17 + (c // per) * colw, 0.235, '\n'.join(ops[c:c + per]), fontsize=5.6, family='DejaVu Sans Mono', va='top', color=INK)
        if n > per * 2:
            bg.text(x0 + 0.17 + colw, 0.235 - 0.0105 * per, f'... {n - per * 2} more: see the guide', fontsize=5.6, va='top', color='#5a6573')
        bg.text(x0 + 0.17, 0.25, 'BUILD ORDER (+ add / - cut, see guide)', fontsize=7.2, fontweight='bold', va='top')
    return fig

def modes_sheet(asm, d, no, total):
    W = d['W']
    fig, bg = new_sheet(f'{asm.name.upper()}  ·  MODES: ONE CORE, ONE FRAME, PLACED TWO WAYS', asm.summary, no, total,
                        material=spec.MATERIALS['zamak']['name'].split(' (')[0], mass=mass_str(d, asm))
    mids = list(d['modes'])
    movers = [k for k in d['parts'] if k != 'core']
    for i, mid in enumerate(mids[:2]):
        x0 = 0.012 + i * 0.492
        md = d['modes'][mid]
        mode = asm.modes[i]
        bg.add_patch(Rectangle((x0, 0.30), 0.484, 0.605, fill=False, lw=0.6, ec='#9aa6b4'))
        bg.text(x0 + 0.006, 0.895, mode.name.upper(), fontsize=11, fontweight='bold', color=INK, va='top')
        okc = '#1b7f3a' if md.get('ok') else RED
        bg.text(x0 + 0.478, 0.895, ('VERIFIED' if md.get('ok') else 'CHECK FAILED'), fontsize=9, fontweight='bold', color=okc, va='top', ha='right')
        # transform statement
        bg.text(x0 + 0.006, 0.874, place_text(asm, mode), fontsize=7.2, color=BLUE, va='top')
        outline = [(md['plan']['core'], '#6b7785', (0, (4, 2)))] + [(md['plan'][k], BLUE, '-') for k in movers if k in md['plan']]
        ax = plan_view(fig, [x0 + 0.004, 0.33, 0.27, 0.52], d, os.path.join(WORK, asm.id, md['top']['png']), md['top']['ext'],
                       'TOP VIEW  (frame outline in blue, core dashed)', outline=outline, rmax=md['diameter'] / 2)
        mark_frame_zero(ax, asm, mode, W)
        e = md['elev']['ext']
        elev_view(fig, [x0 + 0.278, 0.70, 0.205, 0.15], os.path.join(WORK, asm.id, md['elev']['png']), e, 'ELEVATION', height=md['height'], rmax=md['diameter'] / 2, z0=md['zmin'])
        polys = [md['section']['core']] + [md['section'][k] for k in movers if k in md['section']]
        se = sec_ext(d, md['zmin'], md['zmin'] + md['height'])
        section_view(fig, [x0 + 0.278, 0.515, 0.205, 0.17], polys, se, 'SECTION A-A', [(INK, '////')] + [(BLUE, '\\\\\\\\')] * len(movers))
        iso_axes(fig, [x0 + 0.282, 0.31, 0.2, 0.2], os.path.join(WORK, asm.id, md['iso']['png']))
        # what it does + checks
        xb = 0.016 + i * 0.244
        y = text_block(bg, xb, 0.285, 0.235, [mode.blurb], size=7.0, title=('MODE A' if i == 0 else 'MODE B') + ' · WHAT IT DOES')
        chk = [f"- {k}: {v:g} mm³ {'✓' if (v < 0.5 if k.startswith('clear') else v > 0.02) else '✗'}" for k, v in md.get('checks', {}).items()]
        chk.append(f"- height {md['height']:.2f} (spec {md['height_spec']:g}) {'✓' if abs(md['height'] - md['height_spec']) < 0.05 else '✗'}; outer dia {md['diameter']:.2f}")
        text_block(bg, xb, y - 0.006, 0.235, chk, size=6.4, title='VERIFIED IN BLENDER', lh=0.0145)
    rows = [f'- {lab}: {fmt_angles(angs)}' for lab, angs in (asm.index or [])]
    text_block(bg, 0.508, 0.285, 0.235, rows, size=6.6, title='INDEX ANGLES (deg CCW from +X, as assembled)', lh=0.0145)
    text_block(bg, 0.752, 0.285, 0.235, ['- ' + n for n in asm.notes], size=6.6, title='DESIGN NOTES', lh=0.0145)
    return fig

def place_text(asm, mode):
    bits = []
    for k, p in mode.place.items():
        if k == 'core':
            continue
        if k == 'pads':
            continue
        name = asm.parts[k].obj
        if asm.kind == 'slide':
            bits.append(f"{name}: slide {p.slide:+.1f} mm along {p.slide_dir:g} deg")
        else:
            bits.append(f"{name}: rotate {p.rot:+.1f} deg about Z" + (', turned over (180 deg about X)' if p.flip else ', same face up') + f", local Z0 at {p.z:.2f}")
    if asm.kind == 'slide':
        return ' · '.join(bits[:1]) + ' (all three ' + ('bumpers' if 'Bumper' in bits[0] else 'claws' if 'Claw' in bits[0] else 'blades') + ' alike)'
    return 'PLACEMENT  ' + ' · '.join(bits) + (f'  · rubber moves with the {spec.pads_owner(asm)}' if 'pads' in mode.place else '')

def mark_frame_zero(ax, asm, mode, W):
    if asm.kind != '4d':
        return
    p = mode.place['frame']
    a = p.rot
    ray(ax, a, 0, W * 0.98, label=f'frame 0° → {a:+.1f}°' + (' (turned over)' if p.flip else ''), color=RED, lw=1.1, lab_r=W * 0.86, fs=7.2)
    if abs(a) > 0.05:
        ray(ax, 0, 0, W * 0.6, color='#6b7785', lw=0.6, ls=(0, (3, 2)))
        angle_arc(ax, W * 0.42, 0, a, f'{a:+.1f}°')

# ------------------------------------------------------------------ sheets: singles -----
def gallery_sheet(title, subtitle, items, no, total, views=('top', 'elev', 'section', 'iso'), note=''):
    fig, bg = new_sheet(title, subtitle, no, total, material=items[0][0].parts[list(items[0][0].parts)[0]].mat and spec.MATERIALS[items[0][0].parts[list(items[0][0].parts)[0]].mat]['name'].split(',')[0],
                        mass=' / '.join(f"{d['mass_total']:.2f}" for a, d in items) + ' g', note=note)
    n = len(items)
    cw = 0.976 / n
    for i, (asm, d) in enumerate(items):
        x0 = 0.012 + i * cw
        pid = list(d['views'])[0]
        v = d['views'][pid]
        md = list(d['modes'].values())[0]
        if len(d['parts']) > 1 and 'top' in md:   # several parts: draw them assembled
            v = {'top': md['top'], 'elev': md['elev'], 'iso': md['iso'], 'section': list(md['section'].values()), 'z': [md['zmin'], md['zmin'] + md['height']]}
        bg.add_patch(Rectangle((x0, 0.085), cw - 0.004, 0.82, fill=False, lw=0.6, ec='#9aa6b4'))
        bg.text(x0 + 0.005, 0.895, asm.name.upper(), fontsize=11, fontweight='bold', va='top')
        z0, z1 = v['z']
        rmax = max(pp['rmax'] for pp in d['parts'].values())
        bg.text(x0 + 0.005, 0.874, f"Ø {2 * rmax:.1f} · H {z1 - z0:.1f} · {d['mass_total']:.2f} g" + (f" (source {asm.doc['mass']} g)" if asm.doc.get('mass') else ''), fontsize=7.2, color='#36404d', va='top')
        yt = text_block(bg, x0 + 0.005, 0.856, cw - 0.012, [asm.summary], size=6.6, lh=0.0145)
        y = yt - 0.02
        hw = cw - 0.012
        # the top view, elevation and section share what height the column has (the
        # three-quarter view takes the rest): a wide column draws them smaller, centred
        e = v['elev']['ext']; se = sec_ext(d, z0, z1)
        k = 18 / 10.125
        need = lambda w: min(0.30, w * k) + w * k * (e[3] - e[2]) / (e[1] - e[0]) + w * k * (se[3] - se[2]) / (se[1] - se[0])
        avail = y - 0.092 - (0.28 if n <= 3 else 0.2) - 0.09   # (the section's radius ticks hang below it; wide columns get a bigger three-quarter view)
        hd = hw * min(1.0, avail / need(hw))
        xd = x0 + 0.004 + (hw - hd) / 2
        tv_h = min(0.30, hd * k)
        plan_view(fig, [xd, y - tv_h, hd, tv_h], d, os.path.join(WORK, asm.id, v['top']['png']), v['top']['ext'], 'TOP VIEW', rmax=rmax)
        y -= tv_h + 0.02
        eh = hd * k * (e[3] - e[2]) / (e[1] - e[0])
        elev_view(fig, [xd, y - eh, hd, eh], os.path.join(WORK, asm.id, v['elev']['png']), e, 'ELEVATION', height=z1 - z0, rmax=rmax, z0=z0)
        y -= eh + 0.022
        sh = hd * k * (se[3] - se[2]) / (se[1] - se[0])
        section_view(fig, [xd, y - sh, hd, sh], v['section'], se, 'SECTION A-A', [(INK, '////'), ('#555', 'xxxx'), (BLUE, '\\\\\\\\')][:len(v['section'])], ladder_polys=v['section'][0])
        y -= sh + 0.012
        ih = max(0.06, y - 0.092)
        iso_axes(fig, [x0 + 0.004, y - ih, hw, ih], os.path.join(WORK, asm.id, v['iso']['png']))
    return fig

def states_sheet(asm, d, no, total):
    fig, bg = new_sheet(f'{asm.name.upper()}  ·  TWO STATES OF ONE MECHANISM', asm.summary, no, total, material='POM body and sleeve, steel needle', mass=f"{d['mass_total']:.2f} g")
    mids = list(d['modes'])
    for i, mid in enumerate(mids):
        md = d['modes'][mid]; mode = asm.modes[i]
        x0 = 0.012 + i * 0.33
        bg.add_patch(Rectangle((x0, 0.085), 0.325, 0.82, fill=False, lw=0.6, ec='#9aa6b4'))
        bg.text(x0 + 0.006, 0.895, mode.name.upper(), fontsize=11, fontweight='bold', va='top')
        e = md['elev']['ext']
        elev_view(fig, [x0 + 0.004, 0.62, 0.315, 0.25], os.path.join(WORK, asm.id, md['elev']['png']), e, 'ELEVATION', height=md['height'], rmax=md['diameter'] / 2, z0=md['zmin'])
        polys = [md['section'][k] for k in md['section']]
        se = [-d['W'], d['W'], md['zmin'] - 1.5, md['zmin'] + md['height'] + 1.5]
        section_view(fig, [x0 + 0.004, 0.33, 0.315, 0.27], polys, se, 'SECTION A-A', [(INK, '////'), ('#555', 'xxxx'), (BLUE, '\\\\\\\\')], ladder_polys=None)
        iso_axes(fig, [x0 + 0.03, 0.17, 0.26, 0.16], os.path.join(WORK, asm.id, md['iso']['png']))
        chk = [f"- {k}: {v:g} {'mm³' if k.startswith('clear') else 'mm'}" for k, v in md.get('checks', {}).items()]
        y = text_block(bg, x0 + 0.006, 0.16, 0.31, [mode.blurb] + chk, size=6.6)
    x0 = 0.68
    bg.add_patch(Rectangle((x0, 0.085), 0.307, 0.82, fill=False, lw=0.6, ec='#9aa6b4'))
    bg.text(x0 + 0.006, 0.895, 'THE THREE PARTS', fontsize=11, fontweight='bold', va='top')
    y = 0.87
    for pid in d['views']:
        v = d['views'][pid]
        iso_axes(fig, [x0 + 0.01, y - 0.17, 0.13, 0.17], os.path.join(WORK, asm.id, v['iso']['png']))
        se = [-d['W'], d['W'], v['z'][0] - 1.0, v['z'][1] + 1.0]
        ax = section_view(fig, [x0 + 0.15, y - 0.17, 0.15, 0.17], v['section'], se, '', [(INK, '////')], ladder_polys=v['section'][0])
        p = d['parts'][pid]
        bg.text(x0 + 0.012, y - 0.005, f"{asm.parts[pid].name} ({asm.parts[pid].obj}) · {p['mass']:.2f} g", fontsize=7, va='top', fontweight='bold')
        y -= 0.205
    text_block(bg, x0 + 0.006, y + 0.01, 0.3, ['- ' + n for n in asm.notes], size=6.6, title='NOTES')
    return fig

def heights_sheet(asm, d, no, total):
    # one track at each of its heights (VH: a base and the risers stacked on it), then its parts
    fig, bg = new_sheet(f'{asm.name.upper()}  ·  ONE TRACK, {len(asm.modes)} HEIGHTS', asm.summary, no, total, material='Polycarbonate, smoky translucent', mass=f"{d['mass_total']:.2f} g with every riser")
    mids = list(d['modes'])
    w = 0.655 / len(mids)
    top = max(d['modes'][m]['zmin'] + d['modes'][m]['height'] for m in mids) + 1.5
    for i, mid in enumerate(mids):
        md = d['modes'][mid]; mode = asm.modes[i]
        x0 = 0.012 + i * w
        bg.add_patch(Rectangle((x0, 0.085), w - 0.004, 0.82, fill=False, lw=0.6, ec='#9aa6b4'))
        bg.text(x0 + 0.006, 0.895, mode.name.upper(), fontsize=11, fontweight='bold', va='top')
        polys = [md['section'][k] for k in md['section']]
        se = [-d['W'], d['W'], -1.5, top]
        section_view(fig, [x0 + 0.004, 0.36, w - 0.012, 0.5], polys, se, 'SECTION A-A', [(INK, '////'), (BLUE, '\\\\\\\\'), ('#555', 'xxxx'), (BLUE, '....'), (INK, '----')], ladder_polys=None)
        iso_axes(fig, [x0 + 0.006, 0.17, w - 0.016, 0.17], os.path.join(WORK, asm.id, md['iso']['png']))
        text_block(bg, x0 + 0.006, 0.16, w - 0.012, [mode.blurb, f"height {md['height']:g} mm"], size=6.6)
    x0 = 0.68
    bg.add_patch(Rectangle((x0, 0.085), 0.307, 0.82, fill=False, lw=0.6, ec='#9aa6b4'))
    bg.text(x0 + 0.006, 0.895, 'THE PARTS', fontsize=11, fontweight='bold', va='top')
    y = 0.87
    for pid in list(d['views'])[:2]:
        v = d['views'][pid]
        iso_axes(fig, [x0 + 0.01, y - 0.17, 0.13, 0.17], os.path.join(WORK, asm.id, v['iso']['png']))
        se = [-d['W'], d['W'], v['z'][0] - 1.0, v['z'][1] + 1.0]
        section_view(fig, [x0 + 0.15, y - 0.17, 0.15, 0.17], v['section'], se, '', [(INK, '////')], ladder_polys=v['section'][0])
        p = d['parts'][pid]
        n = ' (x4, all alike)' if pid.startswith('riser') else ''
        bg.text(x0 + 0.012, y - 0.005, f"{asm.parts[pid].name}{n} ({asm.parts[pid].obj}) · {p['mass']:.2f} g", fontsize=7, va='top', fontweight='bold')
        y -= 0.205
    text_block(bg, x0 + 0.006, y + 0.01, 0.3, ['- ' + n for n in asm.notes], size=6.6, title='NOTES')
    return fig

# ------------------------------------------------------------------ study sheets ---------
STUDY = os.path.join(BP, 'reference', 'study.json')

def study_sheet(title, subtitle, items, no, total, note=''):
    """Columns of wheels, each in top, side and three-quarter views, with what was measured."""
    info = json.load(open(STUDY)) if os.path.exists(STUDY) else {}
    fig, bg = new_sheet(title, subtitle, no, total, material='Zamak (die-cast zinc)', mass='see each column', note=note or
                        'Real wheels: study models rebuilt from photos on the Beyblade wiki (outline traced from a top view, heights from side views), drawn at our 50 mm size. Not parts of the game.')
    n = len(items); cw = 0.976 / n
    for i, (asm, d) in enumerate(items):
        x0 = 0.012 + i * cw; hw = cw - 0.012
        v = d['views'][list(d['views'])[0]]
        z0, z1 = v['z']
        rmax = max(p['rmax'] for p in d['parts'].values())
        bg.add_patch(Rectangle((x0, 0.085), cw - 0.004, 0.82, fill=False, lw=0.6, ec='#9aa6b4'))
        bg.text(x0 + 0.005, 0.895, asm.name.upper(), fontsize=11, fontweight='bold', va='top')
        meta = info.get(asm.id, {})
        sub = meta.get('sub') or asm.summary
        y = text_block(bg, x0 + 0.005, 0.872, hw, [sub], size=6.5, lh=0.0142) - 0.02
        tv = min(0.28, hw * 18 / 10.125)
        plan_view(fig, [x0 + 0.004, y - tv, hw, tv], d, os.path.join(WORK, asm.id, v['top']['png']), v['top']['ext'], 'TOP', rmax=rmax, sec=False)
        y -= tv + 0.016
        e = v['elev']['ext']
        eh = hw * 18 / 10.125 * (e[3] - e[2]) / (e[1] - e[0])
        elev_view(fig, [x0 + 0.004, y - eh, hw, eh], os.path.join(WORK, asm.id, v['elev']['png']), e, 'SIDE', height=z1 - z0, rmax=rmax, z0=z0)
        y -= eh + 0.006
        ih = 0.21
        y -= 0.012
        iso_axes(fig, [x0 + 0.004, y - ih, hw, ih], os.path.join(WORK, asm.id, v['iso']['png']), 'THREE-QUARTER')
        y -= ih + 0.012
        lines = [f'- {k}: {val}' for k, val in meta.get('facts', [])]
        y = text_block(bg, x0 + 0.005, y, hw, lines, size=6.3, lh=0.0136)
        for t in asm.notes[:2] if asm.kind == 'reference' else meta.get('notes', []):
            y = text_block(bg, x0 + 0.005, y - 0.003, hw, [t], size=6.3, lh=0.0136, color='#1d3f73' if 'Lesson' in t else INK)
    return fig

# ------------------------------------------------------------------ cover ----------------
def cover_sheet(entries, no, total, data):
    fig, bg = new_sheet('SPINFORGE ARENA  ·  PART BLUEPRINTS', 'Accurate drawings and Blender build data for every 4D wheel, single-piece wheel, spin track and performance tip.', no, total,
                        material='see each sheet', mass='see each sheet')
    y = text_block(bg, 0.02, 0.89, 0.46, [
        'HOW TO READ THESE SHEETS',
        '- Every part is defined once, in art/blueprints/spec.py. The Blender model (build.py), these drawings and the written guide (BUILD_GUIDE.md) all come from it, so they cannot disagree.',
        '- A 4D wheel is exactly two rigid parts, a core and a frame. A mode never redraws a part: it is a placement of the same frame on the same core: a turn about Z, an optional turn-over, and the height it seats at. The mode sheets state that placement and show the frame\'s outline (blue) and its 0° index arrow (red) in each mode.',
        '- Each mode was assembled in Blender and checked with boolean intersections of the actual meshes: core and frame share no volume (no clipping); lowered 0.05 mm the frame overlaps the core (it rests on it); turned ±1.5° it overlaps the core (it is locked against turning).',
        '- Units mm; angles in degrees counter-clockwise from +X on the top view; Z = 0 at the lowest face. Right spin turns clockwise seen from above, so the leading face of a protrusion is its low-angle side.',
        '- Section A-A cuts through the spin axis along the line marked on the top view. Blue ticks give the Z levels and radii read straight off the cut.',
        '',
        'WHAT CHANGED FROM THE SOURCE SHEETS',
        '- Modes that a rigid core and frame cannot produce were redesigned so they can: Vortex Barrage is the 4 frame blades between the 4 core blades (not 8 new blades); Aegis has 6 sockets for its 6 pegs and keeps one diameter; Cyclone keeps its round rim; Eclipse Absorb turns the pad frame 45.6° (no full rubber ring).',
        '- Tempest, Eclipse and Phalanx follow the game\'s own outlines (src/shapes.js) and mode turns, so a model built from these sheets fights the way it looks.',
        '- Phalanx and Vari-Ares blades slide 6.0 mm along parallel channels (a rigid blade cannot shrink).',
        '- Masses are computed from the model (Zamak-3 6.6 g/cm³, PC 1.2, POM 1.41). The source heights (14-15 mm) make wheels heavier than real ones; cores and frames are pocketed underneath to bring them down.',
        '',
        'SERIES 3 (December 2026)',
        '- Kraken 4D, Solaris 4D, Paradox, Seraph, tracks R145, GB145, ED145, tips Coat Sharp and Eternal Wide Defense, and ten energy rings: the designs kept from the Series 3 image-model sheets, redrawn so they can be built. REVIEW_SERIES3.md lists what was wrong with those sheets (heights and diameters that did not add up, duplicates of parts already in the game) and why these were kept.',
    ], size=7.6)
    # contents
    x = 0.52
    bg.text(x, 0.89, 'CONTENTS', fontsize=8.5, fontweight='bold', va='top')
    yy = 0.865
    for n, t, m in entries:
        bg.text(x, yy, f'{n:>2}', fontsize=7.4, va='top', family='DejaVu Sans Mono')
        bg.text(x + 0.02, yy, t, fontsize=7.4, va='top')
        bg.text(x + 0.4, yy, m, fontsize=7.0, va='top', color='#36404d', ha='left')
        yy -= 0.0285
    # a gallery strip of the 4D wheels
    ids = [a for a in ['quetzal4d', 'vortex4d', 'aegis4d', 'cyclone4d', 'tempest4d', 'eclipse4d', 'phalanx4d', 'variares4d', 'kraken4d', 'solaris4d', 'bulwark4d'] if a in data]
    for i, aid in enumerate(ids):
        md = list(data[aid]['modes'].values())[0]
        iso_axes(fig, [0.012 + i * 0.049, 0.09, 0.048, 0.1], os.path.join(WORK, aid, md['iso']['png']))
        bg.text(0.036 + i * 0.049, 0.085, spec.get(aid).name, fontsize=5.8, ha='center', va='top')
    return fig

# ------------------------------------------------------------------ latch points: before / after
def latch_compare_sheet(no, total):
    """Series 3.1: each smooth wheel's old outline against its new one, a magnified catch head
    with its numbers, and the catch lip in section."""
    import series3 as s3
    from math import cos, sin, radians, pi
    fig, bg = new_sheet('SERIES 3.1  ·  LATCH POINTS: BEFORE AND AFTER',
                        'Smooth defense and stamina wheels redrawn with small catch heads (Earth, Flame and Thermal style) and a catch lip, so attackers can bite in smash and in upper attack.',
                        no, total, material='Zamak-3 die-cast zinc', mass='see sheets 31-32')
    fr = spec.frac
    R57 = 0.57 / 0.58 * 25.0
    old_bastion = lambda a: 23.4 + 1.6 * (0.5 + 0.5 * cos(radians(a) * 6)) ** 0.6 - 0.35 * (0.5 + 0.5 * cos(radians(a) * 72)) * spec.ss(0.35, 0.7, 0.5 + 0.5 * cos(radians(a) * 6))
    rows = [
        ('RAMPART', 'Defense · 47 g → 44 g · lip 1.4', lambda a: R57 * (0.985 + 0.015 * cos(radians(a) * 12)), lambda a: R57 * s3.P_rampart2(fr(a / 90)), 90, '4 Earth-style heads, 1.2 mm proud, each dropping sheer within 3° of turn; a beak on top'),
        ('BASTION', 'Defense · 47 g → 45 g · lip 1.4', old_bastion, lambda a: s3.bastion2().parts['wheel'].ops[3][1].r_out(a), 60, '6 ribbed bulges, each ending in a 1.2 mm sheer step'),
        ('GRANITE', 'Defense · 46 g → 44 g · lip 1.3', lambda a: 25.0 * spec.P_fin(0) * 0 + 25.0 * (lambda d: 0.89 if d > 87 else 0.89 + 0.11 * (d / 84) ** 0.8 * (1 - spec.ss(84, 87, d)))(fr(a / 90) * 90), lambda a: 25.0 * s3.P_granite2(fr(a / 90)), 90, 'a knuckle at each wing crest: hook face 2.8 mm deep'),
        ('PYRE', 'Stamina · 42 g · lip 1.2', lambda a: R57 * (lambda u: 0.93 + 0.07 * (sin((u / 0.75) * pi / 2) ** 2 if u < 0.75 else 1 - spec.ss(0.75, 1, u)))(fr(a / 60)), lambda a: R57 * s3.P_pyre2(fr(a / 60)), 60, '6 Flame-style tips curling into 2.2 mm sheer hooks'),
        ('ORBIT', 'Stamina · 36 g · lip 1.15', lambda a: 0.6 / 0.58 * 25.0 * (0.965 + 0.035 * cos(radians(a) * 8)), lambda a: 0.6 / 0.58 * 25.0 * s3.P_orbit2(fr(a / 90)), 90, '4 Thermal-style fins, 1.0 mm proud'),
    ]
    n = len(rows); cw = 0.976 / n
    for i, (name, sub, old, new, per, what) in enumerate(rows):
        x0 = 0.012 + i * cw
        bg.add_patch(Rectangle((x0, 0.085), cw - 0.004, 0.82, fill=False, lw=0.6, ec='#9aa6b4'))
        bg.text(x0 + 0.006, 0.895, name, fontsize=11, fontweight='bold', va='top')
        bg.text(x0 + 0.006, 0.872, sub, fontsize=7.0, color='#36404d', va='top')
        text_block(bg, x0 + 0.006, 0.852, cw - 0.014, [what], size=6.6, lh=0.0142)
        # plan: old dashed, new blue
        ax = fig.add_axes([x0 + 0.01, 0.48, cw - 0.022, (cw - 0.022) * 16 / 9])
        A = [k * 0.25 for k in range(1441)]
        for f, st, c, lw in ((old, (0, (3, 2)), '#7b8594', 0.8), (new, '-', BLUE, 1.2)):
            xs = [f(a) * cos(radians(a)) for a in A]; ys = [f(a) * sin(radians(a)) for a in A]
            ax.plot(xs, ys, ls=st, color=c, lw=lw)
        ax.add_patch(plt.Circle((0, 0), 11.0, fill=False, lw=0.6, color=INK))
        ax.set_aspect('equal'); ax.set_xlim(-28, 28); ax.set_ylim(-28, 28); ax.axis('off')
        ax.text(0, -27.5, 'TOP: before (dashed) / after (blue)', ha='center', fontsize=6.2)
        # magnified head: the rim along one repeat, radius against angle
        ax2 = fig.add_axes([x0 + 0.03, 0.3, cw - 0.05, 0.14])
        aa = [per * k / 400 for k in range(401)]
        ax2.plot(aa, [old(a) for a in aa], ls=(0, (3, 2)), color='#7b8594', lw=0.8)
        ax2.plot(aa, [new(a) for a in aa], color=BLUE, lw=1.3)
        ax2.set_xlabel('deg CCW (one repeat)', fontsize=6); ax2.set_ylabel('rim radius, mm', fontsize=6)
        ax2.tick_params(labelsize=5.5); ax2.grid(lw=0.3, color='#d5dbe3')
        lo = min(new(a) for a in aa); hi = max(new(a) for a in aa)
        ax2.set_title(f'ONE REPEAT, MAGNIFIED  (head {hi - lo:.1f} mm)', fontsize=6.6, fontweight='bold')
        # catch lip section
        ax3 = fig.add_axes([x0 + 0.03, 0.095, cw - 0.06, 0.13])
        Rr = 10.0
        poly = [(Rr - 4, 0), (Rr, 0), (Rr, s3.LIP_H), (Rr - s3.LIP_OUT, s3.LIP_H), (Rr - s3.LIP_OUT, 9.0), (Rr - 1.2, 10.2), (Rr - 4, 10.2)]
        ax3.add_patch(plt.Polygon(poly, closed=True, fill=False, hatch='////', lw=0.8, ec=INK))
        ax3.annotate('', xy=(Rr + 0.6, 0), xytext=(Rr + 0.6, s3.LIP_H), arrowprops=dict(arrowstyle='<->', lw=0.6, color=BLUE))
        ax3.text(Rr + 0.9, s3.LIP_H / 2, f'{s3.LIP_H} tall, square underside', color=BLUE, fontsize=6, va='center')
        ax3.annotate('', xy=(Rr - s3.LIP_OUT, s3.LIP_H + 1.2), xytext=(Rr, s3.LIP_H + 1.2), arrowprops=dict(arrowstyle='<->', lw=0.6, color=BLUE))
        ax3.text(Rr + 0.4, s3.LIP_H + 2.6, f'lip {s3.LIP_OUT} proud of the wall', color=BLUE, fontsize=6, ha='left')
        ax3.set_xlim(Rr - 5, Rr + 7); ax3.set_ylim(-0.5, 11); ax3.set_aspect('equal'); ax3.axis('off')
        ax3.set_title('CATCH LIP, SECTION AT THE RIM', fontsize=6.4, fontweight='bold')
    return fig

# ------------------------------------------------------------------ main -----------------
def main():
    os.makedirs(SHEETS, exist_ok=True)
    asms = {a.id: a for a in spec.all_assemblies()}
    data = {}
    for aid in asms:
        p = os.path.join(WORK, aid, 'data.json')
        if os.path.exists(p):
            data[aid] = json.load(open(p))
    plan = []
    for aid in ['quetzal4d', 'vortex4d', 'aegis4d', 'cyclone4d', 'tempest4d', 'eclipse4d', 'phalanx4d', 'variares4d', 'kraken4d', 'solaris4d', 'bulwark4d']:
        if aid in data:
            plan.append((f'{asms[aid].name}: parts', lambda a=aid: parts_sheet(asms[a], data[a], *nos[a + 'p']), aid + 'p', mass_str(data[aid], asms[aid])))
            plan.append((f'{asms[aid].name}: modes', lambda a=aid: modes_sheet(asms[a], data[a], *nos[a + 'm']), aid + 'm', ''))
    groups = [('Single-piece wheels: Aerostrike, Gyrodisc, Equinox', ['aerostrike', 'gyrodisc', 'equinox'], 'wf1'),
              ('Spin tracks: height series T85-T230', ['t85', 't105', 't125', 't145', 't230'], 'tr1'), ('Spin tracks: W105, D125, C145, BD145', ['w105', 'd125', 'c145', 'bd145'], 'tr2'),
              ('Performance tips: Defense, Wide Defense', ['tip_d', 'tip_wd'], 'tp1'),
              ('Series 3 wheels: Paradox, Seraph', ['paradox', 'seraph'], 'wf3'),
              ('Series 3 spin tracks: R145, GB145, ED145', ['r145', 'gb145', 'ed145'], 'tr3'),
              ('Series 3 tips: Coat Sharp, Eternal Wide Defense', ['tip_cs', 'tip_ewd'], 'tp2'),
              ('Energy rings I (traced from the owner\'s sheet): Narwhal, Plume, Mane, Wyrmscale, Rampage', ['er_narwhal', 'er_plume', 'er_mane', 'er_wyrmscale', 'er_rampage'], 'er1'),
              ('Energy rings II (traced from the owner\'s sheet): Aquila, Warden, Tide, Swanwing, Nova', ['er_aquila', 'er_warden', 'er_tide', 'er_swanwing', 'er_nova'], 'er2'),
              ('Series 3.1 latch points I: Rampart, Bastion, Granite', ['rampart', 'bastion', 'granite'], 'lp1'),
              ('Series 3.1 latch points II: Pyre, Orbit', ['pyre', 'orbit'], 'lp2')]
    for t, ids, key in groups:
        if all(i in data for i in ids):
            plan.append((t, lambda ids=ids, t=t, key=key: gallery_sheet(t.upper().replace(':', '  ·'), '', [(asms[i], data[i]) for i in ids], *nos[key]), key, ''))
    plan.append(('Series 3.1 latch points: before and after', lambda: latch_compare_sheet(*nos['lpc']), 'lpc', ''))
    refs = ['ref_galaxy', 'ref_storm', 'ref_ray', 'ref_cyclone', 'ref_blitz', 'ref_variares']
    for k, ids in enumerate((refs[:3], refs[3:])):
        if all(os.path.exists(os.path.join(WORK, i, 'data.json')) for i in ids):
            for i in ids:
                data[i] = json.load(open(os.path.join(WORK, i, 'data.json')))
            t = 'Study: real attack wheels ' + ('(the four asked about)' if k == 0 else '(and the best ones)')
            plan.append((t, lambda ids=ids, t=t, key=f'st{k}': study_sheet(t.upper(), 'What the real wheels look like in top, side and three-quarter views, and why they hit the way they do.', [(spec.get(i), data[i]) for i in ids], *nos[key]), f'st{k}', ''))
    ours = ['g_talon', 'g_strix', 'g_zephyr', 'g_wyrm']
    bal = ['g_hornet', 'g_equinox', 'g_crest']
    for k, (ids, t) in enumerate(((ours, 'Our attack wheels after the study'), (bal, 'Barrage and the new balance wheels'))):
        if all(os.path.exists(os.path.join(WORK, i, 'data.json')) for i in ids):
            for i in ids:
                data[i] = json.load(open(os.path.join(WORK, i, 'data.json')))
            plan.append((t, lambda ids=ids, t=t, key=f'gw{k}': study_sheet(t.upper(), 'The game\'s wheels from their own outlines, at a real wheel\'s thickness, with the changes the study led to.', [(spec.get(i), data[i]) for i in ids], *nos[key],
                         note='Drawn from the game\'s outlines (src/shapes.js) at a real wheel\'s thickness; upward-ramped faces drawn as an undercut lip. Bench: Fang, Gale, the wheel, T85, Rubber Flat against the defense, stamina and balance rivals.'), f'gw{k}', ''))
    if 'tip_sd' in data:
        plan.append(('Performance tip: 4D Shift / Drop', lambda: states_sheet(asms['tip_sd'], data['tip_sd'], *nos['sd']), 'sd', ''))
    # Series 3.2, after every earlier sheet so their numbers stay as they were
    for t, ids, key in [('Series 3.2 ring-out kit: T70, Updraft', ['t70', 'updraft'], 'rk1'),
                        ('Series 3.2 skid parts: Metal Flat, FR100, DS85', ['tip_mf', 'fr100', 'ds85'], 'sk1'),
                        # Series 3.3
                        ('Series 3.3 tips: Metal Ball, Metal Sharp, Hollow Flat', ['tip_mb', 'tip_ms', 'tip_hf'], 'mt1'),
                        ('Series 3.3 stamina wheels: Kindle, Isotherm', ['kindle', 'isotherm'], 'sw1'),
                        ('Series 3.3 armoured track: AR145', ['ar145'], 'ar1'),
                        ('Energy rings III: Corona, Helix, Facet, Circuit', ['er_corona', 'er_helix', 'er_facet', 'er_circuit'], 'er3')]:
        if all(i in data for i in ids):
            plan.append((t, lambda ids=ids, t=t, key=key: gallery_sheet(t.upper().replace(':', '  ·'), '', [(asms[i], data[i]) for i in ids], *nos[key]), key, ''))
    if 'vh' in data:
        plan.append(('Series 3.3 spin track: VH, five heights', lambda: heights_sheet(asms['vh'], data['vh'], *nos['vh1']), 'vh1', ''))
    # Series 4, the overhaul (batch 1, for approval)
    for t, ids, key in [('Series 4 attack wheels I: Talon, Strix', ['talon', 'strix'], 's4a1'),
                        ('Series 4 attack wheels II: Hornet, Arbalest', ['hornet', 'arbalest'], 's4a2')]:
        if all(i in data for i in ids):
            plan.append((t, lambda ids=ids, t=t, key=key: gallery_sheet(t.upper().replace(':', '  ·'), '', [(asms[i], data[i]) for i in ids], *nos[key]), key, ''))
    # Series 5: lower-tier wheels, a ball 4D wheel, gimmick tracks and tips (for approval)
    for t, ids, key in [('Series 5 wheels I: Forgewing, Regent', ['forgewing', 'regent'], 's5w1'),
                        ('Series 5 wheels II: Cinder, Viper', ['cinder', 'viper'], 's5w2')]:
        if all(i in data for i in ids):
            plan.append((t, lambda ids=ids, t=t, key=key: gallery_sheet(t.upper().replace(':', '  ·'), '', [(asms[i], data[i]) for i in ids], *nos[key]), key, ''))
    if 'gimbal4d' in data:
        plan.append(('Gimbal 4D: parts', lambda: parts_sheet(asms['gimbal4d'], data['gimbal4d'], *nos['gimbal4dp']), 'gimbal4dp', mass_str(data['gimbal4d'], asms['gimbal4d'])))
        plan.append(('Gimbal 4D: modes', lambda: modes_sheet(asms['gimbal4d'], data['gimbal4d'], *nos['gimbal4dm']), 'gimbal4dm', ''))
    for t, ids, key in [('Series 5 spin tracks: TW105, SK130, SW170', ['tw105', 'sk130', 'sw170'], 's5t1'),
                        ('Series 5 tips: Free Ball, Gear Flat, Rubber Ball', ['tip_fb', 'tip_gf', 'tip_rb'], 's5p1')]:
        if all(i in data for i in ids):
            plan.append((t, lambda ids=ids, t=t, key=key: gallery_sheet(t.upper().replace(':', '  ·'), '', [(asms[i], data[i]) for i in ids], *nos[key]), key, ''))
    if 'tip_cf' in data:
        plan.append(('Series 5 tip: Clutch Flat, two states', lambda: states_sheet(asms['tip_cf'], data['tip_cf'], *nos['s5cf']), 's5cf', ''))
    # Series 6: the regular wheels redrawn with hooks that bite (for approval)
    for t, ids, key in [('Series 6 hooked wheels I: Granite, Pyre, Paradox', ['granite', 'pyre', 'paradox'], 's6w1'),
                        ('Series 6 hooked wheels II, defense: Rampart, Bastion, Regent', ['rampart', 'bastion', 'regent'], 's6w2'),
                        ('Series 6 hooked wheels III, stamina: Kindle, Cinder, Orbit', ['kindle', 'cinder', 'orbit'], 's6w3'),
                        ('Series 6 hooked wheels IV, balance: Crest, Fulcrum', ['crest', 'fulcrum'], 's6w4'),
                        ('Series 6 left spin: Wyrm, Serpent', ['wyrm', 'serpent'], 's6w5'),
                        ('Series 6 balance: Nocturne', ['nocturne'], 's6w6'),
                        ('Series 6 rookie defense: Counter', ['counter'], 's6w7'),
                        ('Series 6 rookie upper attack: Zephyr', ['zephyr'], 's6w8')]:
        if all(i in data for i in ids):
            plan.append((t, lambda ids=ids, t=t, key=key: gallery_sheet(t.upper().replace(':', '  ·'), '', [(asms[i], data[i]) for i in ids], *nos[key]), key, ''))
    total = len(plan) + 1
    nos = {'cover': (1, total)}
    for i, (t, f, key, m) in enumerate(plan):
        nos[key] = (i + 2, total)
    files = []
    with PdfPages(os.path.join(SHEETS, 'Spinforge_Blueprints.pdf')) as pdf:
        fig = cover_sheet([(1, 'Cover, conventions and contents', '')] + [(i + 2, t, m) for i, (t, f, key, m) in enumerate(plan)], 1, total, data)
        for k, fg in enumerate([fig] + [None] * len(plan)):
            if k > 0:
                fg = plan[k - 1][1]()
            name = f'{k + 1:02d}_' + ('cover' if k == 0 else plan[k - 1][2]) + '.png'
            fg.savefig(os.path.join(SHEETS, name), dpi=DPI, facecolor=PAPER)
            from PIL import Image
            im = Image.open(os.path.join(SHEETS, name)).convert('RGB')
            im.quantize(colors=256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE).save(os.path.join(SHEETS, name), optimize=True)
            pdf.savefig(fg, facecolor=PAPER)
            plt.close(fg)
            files.append(name)
            print('sheet', name)
    return files

if __name__ == '__main__':
    main()
