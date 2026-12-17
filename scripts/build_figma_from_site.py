"""Turn the live site page (web/index.html) into a self-contained HTML document for html_to_figma.

Same CSS and copy as the site. The 3D canvas becomes a still render, images and fonts are inlined,
media queries become container queries, and the page is laid out twice: 1440 desktop and 390 mobile.

Usage: python3 build_figma_from_site.py <web_dir> <hero_still.jpg> <ArchivoNarrow-700.woff2> <out.html>
"""
import base64, pathlib, re, sys

web, hero, narrow, out = (pathlib.Path(a) for a in sys.argv[1:5])
src = (web / "index.html").read_text()


def b64(path, mime):
    return f"data:{mime};base64," + base64.b64encode(path.read_bytes()).decode()


css = re.search(r"<style>(.*?)</style>", src, re.S).group(1)
body = src[src.index("</svg>", src.index('<symbol id="mark"')) + len("</svg>"):]
body = re.sub(r"<script.*?</script>", "", body, flags=re.S)

# ---- fonts: inline everything the importer needs to measure text
css = re.sub(r'url\((fonts/[^)]+\.ttf)\)', lambda m: f"url({b64(web / m.group(1), 'font/ttf')})", css)
css = f'@font-face {{ font-family: "Archivo Narrow"; src: url({b64(narrow, "font/woff2")}) format("woff2"); font-weight: 700; }}\n' + css

# ---- layout: static page, no viewport units, breakpoints keyed to the page width
css = css.replace("position: fixed; z-index: 20;", "position: absolute; z-index: 20;")
css = re.sub(r"\.hero \{ position: relative; height: 100svh; min-height: 620px; max-height: 1100px;",
             ".hero { position: relative; height: 900px;", css)
css = css.replace("top: 15vh", "top: 46%")
css = css.replace("@media (max-width: 900px) {", "@container page (max-width: 900px) {\n    .hero { height: 780px; }")
css = css.replace("@media (max-width: 560px)", "@container page (max-width: 560px)")
css = css.replace(":root { --gut: max(20px", ".pi { --gut: max(20px")
css = re.sub(r"(\d)vw\b", r"\1cqw", css)          # size type to the page frame, not the capture window
css = css.replace("top: 44%", "top: 42%")
css += """
  html, body { background: #0f0f10; }
  body { display: flex; gap: 120px; align-items: flex-start; padding: 80px; }
  .page { flex: none; width: 1440px; container-type: inline-size; container-name: page; background: var(--bg); position: relative; overflow: hidden; }
  .page.m { width: 390px; }
  .pi { position: relative; }
  .nav { top: 16px; }
  .hero { background: #0e0e0f url(HERO) center 42% / cover no-repeat; }
  .hero::before { content: ""; position: absolute; inset: 0; background: radial-gradient(ellipse 72% 64% at 50% 56%, rgba(14,14,15,0) 40%, rgba(14,14,15,.92) 100%); }
  .menu { display: none; }
""".replace("HERO", b64(hero, "image/jpeg"))

# ---- markup: still hero, typed word filled in, real SVGs instead of <use>
mark = '<svg width="15" height="10" viewBox="0 0 99.3 66.88" fill="currentColor"><polygon points="82.58 50.16 82.58 0 99.3 0 99.3 66.88 32.42 66.88 32.42 50.16"/><polygon points="16.72 16.72 16.72 66.88 0 66.88 0 0 66.88 0 66.88 16.72"/></svg>'
body = body.replace('<svg><use href="#mark"/></svg>', mark)
body = body.replace('<canvas id="stage" aria-hidden="true"></canvas>', "")
body = body.replace('<span id="typed"></span>', '<span id="typed">dressing room</span>')
wordmark = (web / "logo/White-Wordmark1.svg").read_text().split("?>", 1)[-1]
wm = lambda w, h: re.sub(r"<svg ", f'<svg width="{w}" height="{h}" ', wordmark, count=1)
body = body.replace('<img src="logo/White-Wordmark1.svg" alt="Modul">', wm(148, 18), 1)
body = body.replace('<img src="logo/White-Wordmark1.svg" alt="Modul">', wm(92, 11), 1)
body = re.sub(r'src="(img/[^"]+\.jpg)"', lambda m: f'src="{b64(web / m.group(1), "image/jpeg")}"', body)
body = body.replace(' loading="lazy"', "")

page = lambda cls, name: f'<div class="page{cls}" data-name="{name}"><div class="pi">{body}</div></div>'
html = (f'<!doctype html><html><head><meta charset="utf-8"><title>Modul Labs v4</title><style>{css}</style></head>'
        f'<body>{page("", "Home desktop")}{page(" m", "Home mobile")}</body></html>')
out.write_text(html)
print(out, round(out.stat().st_size / 1e6, 2), "MB")
