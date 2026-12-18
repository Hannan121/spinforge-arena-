"""Track spinning tops in a fixed-camera battle video, for calibrating the physics.

How it works (docs/physics/02-video-measurements.md):
  1. Extract frames first, e.g. 30 fps scaled to 640 wide:
       ffmpeg -ss 33.8 -t 6 -i battle.mp4 -vf scale=640:-1 frames/%04d.png
  2. python3 -I scripts/physics/track_video.py frames/ 33.8 29.97 [--red]
     (frames dir, the clip's start time in seconds, the frame rate)
  3. It splits the clip at cuts (big jumps in mean colour), takes each cut's median frame as
     the empty stadium, and finds the tops as blobs that differ from it. With --red, a blob
     holding strongly red pixels (a red face bolt, say) is top B and the other top A;
     without it, the two largest blobs are A and B in size order.
  4. It writes frames/track.npy (rows: time, segment start, ax, ay, bx, by in pixels of a
     320x180 copy) and prints per-segment speed and separation.

Needs numpy and Pillow, not scipy. Positions are blob centroids: motion blur and shadows
make single-frame speeds jumpy, so read speeds over several frames, and prefer separations,
radii from the stadium centre and lap timings read off the frames themselves.
"""
import glob
import sys

import numpy as np
from PIL import Image


def blobs(mask):
    """Connected regions of a boolean mask (4-neighbour), as arrays of (y, x)."""
    H, W = mask.shape
    lab = np.zeros((H, W), int)
    out, n = [], 0
    for y in range(H):
        for x in range(W):
            if mask[y, x] and not lab[y, x]:
                n += 1
                st, pts = [(y, x)], []
                lab[y, x] = n
                while st:
                    cy, cx = st.pop()
                    pts.append((cy, cx))
                    for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                        ny, nx = cy + dy, cx + dx
                        if 0 <= ny < H and 0 <= nx < W and mask[ny, nx] and not lab[ny, nx]:
                            lab[ny, nx] = n
                            st.append((ny, nx))
                out.append(np.array(pts))
    return out


def main():
    d, t0, fps = sys.argv[1], float(sys.argv[2]), float(sys.argv[3])
    use_red = '--red' in sys.argv
    files = sorted(glob.glob(d + '/*.png'))
    F = np.stack([np.asarray(Image.open(f).convert('RGB').resize((320, 180))).astype(np.int16) for f in files])
    m = F.reshape(len(F), -1).mean(1)
    cuts = [0] + [i for i in range(1, len(F)) if abs(m[i] - m[i - 1]) > 6] + [len(F)]
    rows = []
    for s, e in zip(cuts[:-1], cuts[1:]):
        if e - s < 15:
            continue
        bg = np.median(F[s:e], axis=0)
        for i in range(s, e):
            diff = np.abs(F[i] - bg).sum(2)
            found = sorted([b for b in blobs(diff > 70) if len(b) > 25], key=len, reverse=True)[:3]
            fr = F[i]
            red = (fr[..., 0] > 170) & (fr[..., 1] < 90)
            a = b = None
            for blob in found:
                c = blob.mean(0)[::-1]  # (x, y)
                is_b = red[blob[:, 0], blob[:, 1]].sum() > 3 if use_red else (a is not None)
                if is_b and b is None:
                    b = c
                elif not is_b and a is None:
                    a = c
            nan = (np.nan, np.nan)
            rows.append((t0 + i / fps, s, *(a if a is not None else nan), *(b if b is not None else nan)))
    R = np.array(rows)
    np.save(d + '/track.npy', R)
    print('cuts', cuts, 'frames', len(R), 'A found', int(np.isfinite(R[:, 2]).sum()), 'B found', int(np.isfinite(R[:, 4]).sum()))
    for s in sorted(set(R[:, 1])):
        seg = R[R[:, 1] == s]
        t, ax, ay, bx, by = seg[:, 0], seg[:, 2], seg[:, 3], seg[:, 4], seg[:, 5]
        print(f'segment from {t[0]:.2f}s')
        for i in range(2, len(t) - 2, 3):
            va = np.hypot(ax[i + 2] - ax[i - 2], ay[i + 2] - ay[i - 2]) / (t[i + 2] - t[i - 2])
            sep = np.hypot(ax[i] - bx[i], ay[i] - by[i])
            print(f'  {t[i]:.2f}s  A speed {va:6.0f} px/s  separation {sep:5.0f} px' + ('  <contact' if sep < 22 else ''))


if __name__ == '__main__':
    main()
