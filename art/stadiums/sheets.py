# Stadium drawing sheets for the owner's approval: plan (pockets, rails, the Classic Bowl's size
# dashed) and half profile h(r) against the Classic Bowl, with the draft's notes. Reads
# drafts.json (node art/stadiums/drafts.mjs); writes art/stadiums/sheets/*.png and a PDF.
import json, os, math, textwrap
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.patches import Circle, Wedge
from matplotlib.backends.backend_pdf import PdfPages

HERE = os.path.dirname(os.path.abspath(__file__))
D = json.load(open(os.path.join(HERE, 'drafts.json'), encoding='utf-8'))
os.makedirs(os.path.join(HERE, 'sheets'), exist_ok=True)
pdf = PdfPages(os.path.join(HERE, 'sheets', 'Spinforge_Stadiums.pdf'))
INK = '#14181f'

for i, s in enumerate(D):
    fig = plt.figure(figsize=(16.5, 9.3), dpi=110)
    fig.patch.set_facecolor('#fbfcfe')
    fig.text(0.03, 0.94, f"STADIUM DRAFT  ·  {s['name'].upper()}", fontsize=22, weight='bold', color=INK)
    fig.text(0.03, 0.905, f"R {s['R']:g}  ·  wall {s['wallH']:g} high  ·  hop {s['hop']:g}  ·  {len(s['pockets']) or 'no'} pocket(s)"
             + (f"  ·  grip ×{s['grip']:g}" if s.get('grip') else '') + (f"  ·  wall bounce {s['wallBounce']:g}" if s.get('wallBounce') else '')
             + ('  ·  gear rail' if s.get('gearRail') else ''), fontsize=12, color='#445')
    fig.text(0.03, 0.875, textwrap.fill(s['desc'], 190), fontsize=11, color=INK, va='top')
    # plan
    ax = fig.add_axes([0.03, 0.08, 0.42, 0.74]); ax.set_aspect('equal'); ax.axis('off')
    R = s['R']
    ax.add_patch(Circle((0, 0), R, facecolor=s['floor'], edgecolor=s['wall'], lw=10, zorder=1))
    for k in range(1, int(R) + 1):
        ax.add_patch(Circle((0, 0), k, fill=False, edgecolor=s['line'], lw=0.6, alpha=0.6, zorder=2))
    for p in s['pockets']:
        a0, w = math.degrees(p['a']), math.degrees(p['w'])
        ax.add_patch(Wedge((0, 0), R + 0.5, a0 - w / 2, a0 + w / 2, width=0.9, facecolor='#fbfcfe', edgecolor='none', zorder=3))
    for r in s.get('rails', []):
        ax.add_patch(Circle((0, 0), r, fill=False, edgecolor=s['accent'], lw=2.4, zorder=4))
    if s.get('gearRail'):
        n = 90
        for k in range(n):
            a = 2 * math.pi * k / n
            ax.plot([5.55 * math.cos(a), 5.85 * math.cos(a)], [5.55 * math.sin(a), 5.85 * math.sin(a)], color=s['accent'], lw=1.2, zorder=5)
    ax.add_patch(Circle((0, 0), 6, fill=False, edgecolor='#e05050', lw=1.2, ls='--', zorder=6))
    ax.text(0, -6.3 if R > 6.5 else -R - 1.0, 'red dashed: Classic Bowl (R 6)', ha='center', fontsize=9, color='#e05050')
    ax.add_patch(Circle((0, 0), 0.6, facecolor='none', edgecolor='#fff', lw=0.8, zorder=6))
    ax.text(0.7, 0.7, 'top, to scale\n(~1.2 across)', fontsize=8, color='#fff', zorder=7)
    m = max(R, 6) + 1.2; ax.set_xlim(-m, m); ax.set_ylim(-m, m)
    ax.set_title('PLAN', fontsize=13, weight='bold', color=INK)
    # profile
    bx = fig.add_axes([0.52, 0.42, 0.45, 0.38])
    pr, cl = s['prof'], s['classic']
    bx.fill_between([p[0] for p in pr], [p[1] for p in pr], -0.2, color=s['floor'], alpha=0.85)
    bx.plot([p[0] for p in pr], [p[1] for p in pr], color=s['accent'], lw=2.2, label=s['name'])
    bx.plot([p[0] for p in cl], [p[1] for p in cl], color='#e05050', lw=1.2, ls='--', label='Classic Bowl')
    top = pr[-1][1]
    bx.plot([R, R], [top, top + s['wallH']], color=s['wall'], lw=6, solid_capstyle='butt')
    bx.set_xlim(0, max(R, 6) + 0.3); bx.set_ylim(-0.2, max(top + s['wallH'], 2.0) + 0.2)
    bx.set_xlabel('distance from the centre (world units; tops are ~1.2 across)'); bx.set_ylabel('floor height')
    bx.set_title('HALF PROFILE h(r)  (height exaggerated)', fontsize=13, weight='bold', color=INK)
    bx.grid(alpha=0.3); bx.legend(loc='upper left')
    fig.text(0.52, 0.33, 'Notes', fontsize=13, weight='bold', color=INK)
    for j, n in enumerate(s['notes']):
        fig.text(0.53, 0.29 - j * 0.06, textwrap.fill('• ' + n, 88, subsequent_indent='   '), fontsize=10.5, color=INK, va='top')
    fig.text(0.97, 0.03, f"Spinforge Arena · stadium draft {i + 1} / {len(D)} · from art/stadiums/drafts.mjs", ha='right', fontsize=9, color='#667')
    path = os.path.join(HERE, 'sheets', f"{i + 1:02d}_{s['id']}.png")
    fig.savefig(path, facecolor=fig.get_facecolor()); pdf.savefig(fig, facecolor=fig.get_facecolor()); plt.close(fig)
    print('sheet', path)
pdf.close()
