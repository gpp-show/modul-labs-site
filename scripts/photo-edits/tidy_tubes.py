"""Tidy the five tube lights on the moss wall: the same crisp white core and the same soft glow on each, in place."""
import math, sys
from PIL import Image

src, dst = sys.argv[1], sys.argv[2]
im = Image.open(src).convert("RGB"); px = im.load(); W, H = im.size
L = lambda c: sum(c) / 3
TUBES = [(945, 985), (1018, 1058), (1092, 1132), (1170, 1212), (1265, 1305)]   # search windows (x)
CORE = (232, 244, 246)     # one clean cool white for every tube
HALF = 4.6                 # half the tube's width, in px
GLOW = (70, 120, 115)      # the glow's colour and strength at the tube's edge (added light)
REACH = 7.0                # how far the glow fades out, in px

for x0, x1 in TUBES:
    rows = []
    for y in range(150, 600):
        xs = [x for x in range(x0, x1) if L(px[x, y]) > 200]
        if xs: rows.append((y, (min(xs) + max(xs)) / 2))
    y0, y1 = rows[0][0], rows[-1][0]
    # straight centre line through the tube (least squares), so every tube is perfectly straight
    n = len(rows); sy = sum(r[0] for r in rows); sx = sum(r[1] for r in rows)
    syy = sum(r[0] ** 2 for r in rows); sxy = sum(r[0] * r[1] for r in rows)
    b = (n * sxy - sy * sx) / (n * syy - sy ** 2); a = (sx - b * sy) / n
    orig = {}
    for y in range(y0 + 7, y1 - 6):                     # leave the end caps as they are
        c = a + b * y
        ramp = min(1.0, (y - y0 - 6) / 6.0, (y1 - 6 - y) / 6.0)   # ease in and out near the caps
        for x in range(int(c - HALF - REACH * 2.5), int(c + HALF + REACH * 2.5) + 1):
            d = abs(x + 0.5 - c)
            p = px[x, y]
            if d <= HALF + 0.8:
                k = max(0.0, min(1.0, HALF + 0.8 - d)) * ramp      # 1 px soft edge on the core
                px[x, y] = tuple(round(u + (t - u) * k) for u, t in zip(p, CORE))
            else:
                g = math.exp(-(d - HALF) / REACH) * 0.55 * ramp
                px[x, y] = tuple(min(255, round(u + gl * g)) for u, gl in zip(p, GLOW))
im.save(dst, quality=95)
print("saved", dst)
