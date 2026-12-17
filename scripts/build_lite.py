"""Cut-down Modul site: the 3D hero, the "What is Modul" statement below it, and Try a layout. Nothing else.

Builds a trimmed copy of web/index.html into a scratch web folder, then runs build_artifact.py on it.
Usage: python3 build_lite.py <web_dir> <scratch_web_dir> <out_dir>
"""
import pathlib, re, shutil, subprocess, sys

web, tmp, out = (pathlib.Path(a) for a in sys.argv[1:4])
if tmp.exists(): shutil.rmtree(tmp)
shutil.copytree(web, tmp, ignore=shutil.ignore_patterns("*.jpg", "renders", "hero-mockup.html"))

page = (web / "index.html").read_text()
def cut(old, new, count=1):
    global page
    assert page.count(old) >= count, old[:60]
    page = page.replace(old, new)

# keep the hero and the "What is Modul" statement under it; drop How it works and everything after
start = page.index("  <!-- How it works: one screen")
end = page.index("</main>")
page = page[:start] + page[end:]
# the statement's "See how it works" pointed at the section that's gone
cut('    <div class="see"><a class="discover" href="#how">See how it works<i aria-hidden="true"></i></a></div>\n', "")
# the menu's Work and Services links point at sections this page doesn't have
cut('<nav class="nav-links" aria-label="Sections"><a href="#work">Work</a><a href="#add-ons">Services</a></nav>', "")
# scripts: drop the How it works build; guard the bits that look for removed sections
cut('<script type="module" src="js/assembly.js"></script>\n', "")
cut('const work = document.getElementById("work");\n', 'const work = document.getElementById("work");\n      if (!work) return null;\n')
(tmp / "index.html").write_text(page)

if out.exists(): shutil.rmtree(out)
subprocess.run([sys.executable, str(pathlib.Path(__file__).with_name("build_artifact.py")), str(tmp), str(out)], check=True, stdout=subprocess.DEVNULL)
(out / "modul-hero.html").rename(out / "index.html")
# drop photos nothing on these pages uses (the work and how-we-work images went with their sections)
pages = "".join(f.read_text() for f in [*out.glob("*.html"), *out.glob("js/*.js"), *out.glob("data/*.json")])
for img in list((out / "img").glob("*")):
    if img.is_dir(): shutil.rmtree(img)   # img/people: the visitors in How it works
    elif img.name not in pages: img.unlink()
(out / "js" / "assembly.js").unlink(missing_ok=True)   # How it works isn't on this page
if not any((out / "img").iterdir()): (out / "img").rmdir()
print("built", out)
