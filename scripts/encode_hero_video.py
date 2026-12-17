"""Turn recorded hero frames into a seamlessly looping MP4 (plus a poster and the headline timeline).

Record first: serve web/, run a local upload sink on 127.0.0.1:5190 that saves POST /upload?name=... into a folder,
and open index.html?record (wide, 1920x1080 viewport) or index.html?record=2 (phone, 390x844 viewport).
(Encode the wide frames as "hero 1080 720" and the phone frames as "hero-phone".)
The page saves f00001.jpg ... and timeline.json there.

The last K frames crossfade into the first K and the video starts after them, so the loop point can't be seen.

Usage: python3 encode_hero_video.py <frames_dir> <out_dir> <name> [<height> ...]
  e.g. encode_hero_video.py rec-desktop web/video hero 1080 720   -> hero-1080.mp4, hero-720.mp4, hero-poster.webp
       encode_hero_video.py rec-phone web/video hero-phone          -> hero-phone.mp4, hero-phone-poster.webp
Writes <name>-timeline.json next to this script; then run build_hero_timeline.py to update web/data/hero-timeline.json.
"""
import json, pathlib, shutil, subprocess, sys, tempfile
from PIL import Image

src, out, name = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2]), sys.argv[3]
heights = [int(h) for h in sys.argv[4:]]
K = 24
t = json.loads((src / "timeline.json").read_text()); texts = t["texts"]; N = len(texts)
frame = lambda i: src / f"f{i:05d}.jpg"
tmp = pathlib.Path(tempfile.mkdtemp())
new_texts = []
for o, j in enumerate(range(K + 1, N + 1), 1):
    dst = tmp / f"o{o:05d}.jpg"
    if j <= N - K:
        shutil.copyfile(frame(j), dst); new_texts.append(texts[j - 1])
    else:
        k = j - (N - K); a = k / K
        Image.blend(Image.open(frame(j)), Image.open(frame(k)), a).save(dst, quality=95)
        new_texts.append(texts[k - 1] if a >= 0.5 else texts[j - 1])
t["texts"] = new_texts
(pathlib.Path(__file__).parent / f"{name}-timeline.json").write_text(json.dumps(t))
out.mkdir(parents=True, exist_ok=True)
enc = ["-c:v", "libx264", "-preset", "slow", "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-an"]
ff = lambda *a: subprocess.run(["ffmpeg", "-y", "-loglevel", "error", *a], check=True)
if heights:
    for h in heights:
        ff("-framerate", str(t["fps"]), "-i", str(tmp / "o%05d.jpg"), "-vf", f"scale=-2:{h}:flags=lanczos", *enc, "-crf", "22" if h >= 1080 else "23", str(out / f"{name}-{h}.mp4"))
else:
    ff("-framerate", str(t["fps"]), "-i", str(tmp / "o%05d.jpg"), *enc, "-crf", "24", str(out / f"{name}.mp4"))
poster = Image.open(tmp / "o00001.jpg"); poster.thumbnail((1280, 1280)); poster.save(out / f"{name}-poster.webp", "WEBP", quality=82)
shutil.rmtree(tmp)
print("frames", len(new_texts), "seconds", round(len(new_texts) / t["fps"], 1))
