"""Bundle web/ into a folder ready to publish as a Claude artifact.

The artifact host serves .json/.js/.jpg/.svg but not .glb, blocks data: fetches, and only loads
fonts from Google Fonts or inline data URIs. So: models ship as <name>.glb.json, and the
BDO Grotesk faces are inlined into the page.

Usage: python3 build_artifact.py <web_dir> <out_dir>
"""
import base64, json, pathlib, re, shutil, sys

web, out = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
out.mkdir(parents=True, exist_ok=True)

def inline_fonts(page):
    # the @font-face rules move to the end of the page with the font data inlined: ~320 KB of fonts in the head would
    # hold up the first paint (the header, the hero); with font-display: swap the text shows at once and swaps over
    rules = re.findall(r"[ \t]*@font-face \{[^}]*url\(fonts/[^)]+\.(?:ttf|woff2)\)[^}]*\}\n?", page)
    page = re.sub(r'<link rel="preload" href="fonts/[^"]+" as="font"[^>]*>\n?', "", page)   # the fonts ride inline instead
    for r in rules: page = page.replace(r, "", 1)
    block = "".join(rules)
    for font in sorted(set(re.findall(r"url\((fonts/[^)]+\.(?:ttf|woff2))\)", block))):
        data = base64.b64encode((web / font).read_bytes()).decode()
        block = block.replace(f"url({font})", f"url(data:font/{font.rsplit('.', 1)[1]};base64,{data})")
    if block:
        style = f"<style>\n{block}</style>\n"
        page = page.replace("</body>", style + "</body>", 1) if "</body>" in page else page + style
    return page


(out / "modul-hero.html").write_text(inline_fonts((web / "index.html").read_text()))
for extra in ("layouts.html", "builder.html", "privacy.html", "data-retention.html", "hero-video.html"):   # further pages, served as-is
    if (web / extra).exists(): (out / extra).write_text(inline_fonts((web / extra).read_text()))

for sub in ("js", "data", "logo", "skins", "img", "textures", "video"):   # textures: furniture maps; video: the pre-rendered hero
    if not (web / sub).exists(): continue
    if (out / sub).exists(): shutil.rmtree(out / sub)
    shutil.copytree(web / sub, out / sub, ignore=shutil.ignore_patterns("*.jpg"))   # the page uses WebP

rooms = json.loads((web / "data/rooms.json").read_text())
needed = {p["model"] for room in rooms.values() for p in room if not p["kind"].startswith(("frame", "P_")) and p.get("model")}   # P_ props are built in code (js/props.js)
needed |= {f"modul_parts_{p['kind'][6:]}" for room in rooms.values() for p in room if p["kind"].startswith("frame")}
(out / "models").mkdir(exist_ok=True)
needed |= {"modul_frame_1240x2480", "modul_frame_620x2480", "modul_skin_1240x2480", "modul_skin_620x2480", "modul_skin_arch_1240x2480"}   # Try a layout (2.4 m frames only)
needed |= {"C_Counter", "C_Stanchions", "C_WallTV", "F_potted_plant_04", "modul_parts_1240x2480"}   # How it works (js/assembly.js)
missing = []
for m in sorted(needed):
    src = web / "models" / f"{m}.glb.json"
    if src.exists(): shutil.copy(src, out / "models" / src.name)
    else: missing.append(m)

files = sorted(str(p.relative_to(out)) for p in out.rglob("*") if p.is_file() and p.name != "modul-hero.html")
print(json.dumps({"files": files, "missing": missing}))
