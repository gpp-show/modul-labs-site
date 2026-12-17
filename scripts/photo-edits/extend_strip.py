"""Extend the white strip light on the green booth's right edge to the booth's full height, and clear the cable below it."""
import sys
from PIL import Image

src, dst = sys.argv[1], sys.argv[2]
im = Image.open(src).convert("RGB")
W, H = im.size
px = im.load()
orig = im.copy(); op = orig.load()

TOP0, BOT0 = 241, 736          # where the strip starts and ends now
TOP, BOT = 212, 828            # booth panel top edge and where the booth meets the floor
cx = lambda y: 687.566 + 0.00961 * y   # the strip's centre line, fitted to its bright pixels (it leans slightly in perspective)
L, R = -16, 18                 # columns either side of the centre that carry the tube and its glow

# the strip's light alone: the tube rows minus the same columns just past the tube's end (wall and booth, no light)
def band(rows):
    out = {}
    for o in range(L, R + 1):
        acc = [0, 0, 0]
        for y in rows:
            c = op[int(round(cx(y) + o)), y]
            acc = [a + b for a, b in zip(acc, c)]
        out[o] = [a / len(rows) for a in acc]
    return out
lit, dark = band(range(660, 720)), band(range(748, 768))
raw = {o: [a - b for a, b in zip(lit[o], dark[o])] for o in lit}
# the tube's own columns: where the added light is strongest
core = max(raw, key=lambda o: sum(raw[o]))
far = [raw[o] for o in raw if abs(o - core) >= 10]
base = [sorted(v[i] for v in far)[len(far) // 2] for i in range(3)]     # ambient drift between the two bands
import math
def weight(o):
    d = abs(o - core)
    return 1.0 if d <= 2 else math.exp(-((d - 2) / 2.2) ** 2)   # the tube is about 4-5 px wide
light = {o: [max(0.0, v - b) * weight(o) for v, b in zip(raw[o], base)] for o in raw}

# 1) clear the cable hanging below the strip: copy the plain dark wall from 45 px higher
# (only right of the strip, where the cable hangs; feathered so the patch has no edge)
X0, X1, Y0, Y1 = 697, 718, 776, 822
for y in range(Y0, Y1):
    for x in range(X0, X1):
        f = min(1.0, (x - X0 + 1) / 4.0, (X1 - x) / 4.0, (y - Y0 + 1) / 4.0, (Y1 - y) / 4.0)
        a, b = op[x, y], op[x, y - 45]
        px[x, y] = tuple(int(round(u + (v - u) * f)) for u, v in zip(a, b))

# 2) add the light (tube and glow) onto the plain wall and booth, with soft 4 px ends
def lay(y, strength):
    c0 = cx(y)
    for o in range(L, R + 1):
        x = int(round(c0 + o))
        if not (0 <= x < W): continue
        base = px[x, y]
        px[x, y] = tuple(min(255, int(round(b + l * strength))) for b, l in zip(base, light[o]))

for y in range(TOP, BOT + 1):
    if TOP0 + 3 <= y <= BOT0 - 3: continue          # the original tube stays as it is (its ends are re-lit)
    edge = min(y - TOP, BOT - y)
    lay(y, min(1.0, (edge + 1) / 4.0))

im.save(dst, quality=95)
print("saved", dst, im.size)
