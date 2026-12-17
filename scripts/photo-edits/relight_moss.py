"""Even out the moss wall: the teal shadow bands beside the tube lights (and the pink smear) get the colour and
brightness of the lit moss around them, row by row, keeping the moss texture."""
import sys
from PIL import Image, ImageFilter

src, dst = sys.argv[1], sys.argv[2]
im = Image.open(src).convert("RGB"); px = im.load(); W, H = im.size
X0, X1, Y0, Y1 = 885, 1418, 75, 578          # the moss panel, above the counter
TUBES = [964, 1037, 1114, 1191, 1286]          # tube centres (x): the tubes themselves are left alone
L = lambda c: sum(c) / 3
def is_tube(x): return any(abs(x - t) <= 9 for t in TUBES)
# the moss panel's slanted top edge (it's seen in perspective): only pixels below it are moss
moss_top = lambda x: 160 - (x - 875) * (90 / 545)
def in_moss(x, y): return y > moss_top(x) + 8 and X0 + 6 <= x <= X1 - 8
def lit_moss(c): return c[0] >= c[2] + 18 and L(c) > 55          # yellow-green, reasonably lit

# per row: the average colour of the lit moss, smoothed over neighbouring rows
ref = {}
for y in range(Y0, Y1):
    acc = [0, 0, 0]; n = 0
    for x in range(X0 + 10, X1 - 10, 2):
        c = px[x, y]
        if in_moss(x, y) and not is_tube(x) and lit_moss(c): acc = [a + b for a, b in zip(acc, c)]; n += 1
    ref[y] = [a / n for a in acc] if n else None
sm = {}
for y in ref:
    vals = [ref[k] for k in range(y - 12, y + 13) if ref.get(k)]
    sm[y] = [sum(v[i] for v in vals) / len(vals) for i in range(3)]

# a soft mask of how "off" each pixel is: more blue than the lit moss, or green over red (the teal shadows), or red
# well over green (the pink smear); away from the tubes
mask = Image.new("L", (W, H), 0); mp = mask.load()
for y in range(Y0, Y1):
    t = sm[y]; rg = t[0] / max(1.0, t[1])
    for x in range(X0, X1):
        if is_tube(x): continue
        c = px[x, y]
        crg = c[0] / max(1.0, c[1])
        if not in_moss(x, y): continue
        off = max(0, c[2] - (t[2] + 8)) * 16 + max(0, rg - crg - 0.06) * 900 + max(0, crg - rg - 0.25) * 700
        mp[x, y] = int(max(0, min(255, off)))
mask = mask.filter(ImageFilter.GaussianBlur(5))
mp = mask.load()

# local average of each pixel (to keep the moss texture: new = pixel * target / local mean)
blur = im.filter(ImageFilter.GaussianBlur(9)); bp = blur.load()
out = im.copy(); op = out.load()
for y in range(Y0, Y1):
    t = sm[y]
    for x in range(X0, X1):
        k = mp[x, y] / 255.0
        if k <= 0.02 or is_tube(x) or not in_moss(x, y): continue
        c = px[x, y]; m = bp[x, y]
        tl = sum(t) / 3; cl = sum(c) / 3; ml = sum(m) / 3
        lift = max(1.0, min(2.2, tl / max(8.0, ml)))           # shadowed areas come up to the lit moss's brightness
        fixed = tuple(min(255, t[i] / max(1.0, tl) * cl * lift) for i in range(3))   # the lit moss's colour, this pixel's texture
        op[x, y] = tuple(round(c[i] + (fixed[i] - c[i]) * k) for i in range(3))
out.save(dst, quality=95)
print("saved", dst)
