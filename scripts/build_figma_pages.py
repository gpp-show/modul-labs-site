"""Generate a self-contained HTML document with every site page (desktop 1440 + mobile 390)
for html_to_figma. Usage: python3 build_figma_pages.py <assets_dir> <out.html>"""
import base64, pathlib, sys

A = pathlib.Path(sys.argv[1])
OUT = pathlib.Path(sys.argv[2])


def uri(name, mime="image/jpeg"):
    return f"data:{mime};base64," + base64.b64encode((A / name).read_bytes()).decode()


def font(name):
    return "data:font/woff2;base64," + base64.b64encode((A / name).read_bytes()).decode()


def ttf(name):
    return "data:font/ttf;base64," + base64.b64encode((A / name).read_bytes()).decode()


IMG = {k: uri(v) for k, v in {
    "hero": "hero_DressingRoom.jpg", "s1": "stage1_frames.jpg", "s2": "stage2_skins.jpg", "s3": "stage3_furnished.jpg",
    "connector": "connector.jpg",
    "expo1": "photo_Modul_Expo_Stand_1.jpg", "expo2": "photo_Modul_Expo_Stand_2.jpg", "expo3": "photo_Modul_Expo_Stand_3.jpg",
    "green": "photo_Modul_Green_Rooms_1.jpg", "arch": "photo_Modul_Archway_1.jpg", "bar": "photo_Modul_Bar_Set_Up_1_.jpg",
    "plant": "photo_Modul_Plant_Arch_Way_1.jpg", "brick": "photo_Modul_Brickwall_1.jpg",
}.items()}
WORDMARK = (A / "White-Wordmark1.svg").read_text().split("?>", 1)[-1]

CHEV_L = '<svg width="20" height="20" viewBox="0 0 20 20" fill="none"><path d="m12 4-6 6 6 6" stroke="#EDEDEA" stroke-width="1.5"/></svg>'
CHEV_R = '<svg width="20" height="20" viewBox="0 0 20 20" fill="none"><path d="m8 4 6 6-6 6" stroke="#EDEDEA" stroke-width="1.5"/></svg>'
BURGER = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none"><path d="M3 8h18M3 16h18" stroke="#EDEDEA" stroke-width="1.5"/></svg>'

CSS = f"""
@font-face {{ font-family:"BDO Grotesk"; src:url({ttf('BDOGrotesk-Regular.ttf')}) format("truetype"); font-weight:400; }}
@font-face {{ font-family:"BDO Grotesk"; src:url({ttf('BDOGrotesk-Medium.ttf')}) format("truetype"); font-weight:500; }}
@font-face {{ font-family:"Inter"; src:url({font('Inter-400.woff2')}) format("woff2"); font-weight:100 900; }}
:root {{ --bg:#0B0B0C; --fg:#EDEDEA; --muted:#A3A3A0; --line:rgba(237,237,234,.16); }}
* {{ box-sizing:border-box; margin:0; padding:0; }}
body {{ background:#1d1d20; font-family:"BDO Grotesk", sans-serif; color:var(--fg); display:flex; gap:120px; align-items:flex-start; padding:80px; }}
.page {{ flex:none; background:var(--bg); width:1440px; container-type:inline-size; container-name:page; overflow:hidden; }}
.page.m {{ width:390px; }}
h1, h2, h3 {{ font-family:Inter, sans-serif; font-weight:600; letter-spacing:-.04em; line-height:.95; }}
.label {{ font-size:14px; color:var(--muted); }}
.muted {{ color:var(--muted); }}
.sec {{ padding:128px 48px 0; }}
/* bracket button: the two corners of the Modul mark */
.bk {{ position:relative; display:inline-flex; align-items:center; padding:13px 20px; font-size:15px; font-weight:500; color:var(--fg); white-space:nowrap; }}
.bk i {{ position:absolute; width:12px; height:12px; border-color:var(--fg); border-style:solid; }}
.bk i.a {{ left:0; top:0; border-width:1.5px 0 0 1.5px; }}
.bk i.b {{ right:0; bottom:0; border-width:0 1.5px 1.5px 0; }}
.bk.fill {{ background:var(--fg); color:var(--bg); }}
.bk.fill i {{ display:none; }}
/* nav */
.nav {{ display:flex; justify-content:space-between; align-items:center; padding:24px 48px; position:relative; z-index:2; }}
.nav .logo svg {{ width:148px; height:18px; display:block; }}
.nav .right {{ display:flex; align-items:center; gap:40px; }}
.nav .links {{ display:flex; gap:28px; font-size:15px; }}
.nav .links span {{ color:var(--muted); }}
.nav .links span.on {{ color:var(--fg); }}
.nav .burger {{ display:none; }}
/* hero */
.hero {{ position:relative; height:900px; background:#050506 url({IMG['hero']}) center bottom/cover no-repeat; }}
.hero .nav {{ position:absolute; top:0; left:0; right:0; }}
.hero .head {{ position:absolute; top:150px; left:0; right:0; display:flex; justify-content:center; align-items:center; gap:56px; }}
.hero h1 {{ font-size:96px; text-align:center; }}
.hero h1 .caret {{ display:inline-block; width:4px; height:72px; background:var(--fg); margin-left:8px; vertical-align:-6px; }}
.sq {{ width:48px; height:48px; border:1px solid var(--line); display:flex; align-items:center; justify-content:center; flex:none; }}
.hero .foot {{ position:absolute; left:48px; right:48px; bottom:40px; display:flex; justify-content:space-between; align-items:flex-end; gap:24px; }}
.hero .foot p {{ font-size:17px; color:var(--fg); }}
.hero .count {{ font-size:14px; color:var(--muted); margin-bottom:8px; }}
/* intro */
.intro {{ display:grid; grid-template-columns:240px 1fr; gap:48px; }}
.intro .lede {{ font-size:19px; line-height:1.55; color:#cfcfcc; max-width:640px; margin-top:24px; }}
.intro .big {{ font-family:Inter; font-size:48px; line-height:1.1; letter-spacing:-.03em; font-weight:500; max-width:980px; }}
.facts {{ display:grid; grid-template-columns:repeat(4,1fr); gap:32px; margin-top:64px; }}
.facts div {{ border-top:1px solid var(--line); padding-top:18px; }}
.facts b {{ display:block; font-family:Inter; font-weight:600; font-size:28px; letter-spacing:-.02em; margin-bottom:8px; }}
.facts p {{ color:var(--muted); font-size:16px; line-height:1.5; }}
.head2 {{ display:flex; justify-content:space-between; align-items:flex-end; gap:24px; margin-bottom:40px; }}
.head2 h2 {{ font-size:72px; }}
.head2 p {{ font-size:17px; color:var(--muted); max-width:380px; line-height:1.5; }}
.stages {{ display:grid; grid-template-columns:repeat(3,1fr); gap:16px; }}
.stage .img {{ aspect-ratio:7/5; background-size:cover; background-position:center; }}
.stage h3 {{ font-size:24px; margin-top:18px; display:flex; gap:10px; }}
.stage h3 span {{ color:var(--muted); font-weight:500; }}
.stage p {{ color:var(--muted); font-size:16px; line-height:1.5; margin-top:6px; }}
.svcs {{ display:grid; grid-template-columns:repeat(3,1fr); border-top:1px solid var(--line); }}
.svc {{ padding:32px 32px 36px 0; border-bottom:1px solid var(--line); }}
.svc:not(:nth-child(3n)) {{ border-right:1px solid var(--line); }}
.svc:not(:nth-child(3n+1)) {{ padding-left:32px; }}
.svc h3 {{ font-size:30px; margin-bottom:12px; }}
.svc p {{ font-size:17px; line-height:1.55; color:#cfcfcc; max-width:460px; }}
.work {{ display:grid; grid-template-columns:repeat(2,1fr); gap:16px; }}
.work .img {{ aspect-ratio:4/3; background-size:cover; background-position:center; }}
.work .cap {{ display:flex; justify-content:space-between; padding-top:12px; font-size:16px; }}
.work .cap span {{ color:var(--muted); }}
.split {{ display:grid; grid-template-columns:1.25fr 1fr; gap:64px; align-items:end; }}
.split .img {{ aspect-ratio:7/5; background-size:cover; background-position:center; }}
.split h2 {{ font-size:72px; margin-bottom:20px; }}
.split p {{ color:#cfcfcc; font-size:17px; line-height:1.6; margin-bottom:28px; max-width:440px; }}
/* footer */
.footer {{ margin-top:128px; padding:56px 48px 32px; border-top:1px solid var(--line); }}
.footer .top {{ display:flex; justify-content:space-between; align-items:flex-start; gap:32px; }}
.footer .tag {{ font-size:56px; max-width:640px; }}
.footer .cols {{ display:grid; grid-template-columns:repeat(4,auto); gap:56px; }}
.footer .cols p {{ font-size:15px; line-height:1.6; }}
.footer .cols .label {{ margin-bottom:6px; }}
.footer .base {{ display:flex; justify-content:space-between; margin-top:72px; font-size:13px; color:var(--muted); }}
/* page heads */
.phead {{ padding:72px 48px 0; }}
.phead h1 {{ font-size:160px; }}
.phead .row {{ display:flex; justify-content:space-between; align-items:flex-end; gap:32px; margin-top:32px; }}
.phead .row p {{ font-size:19px; line-height:1.5; color:#cfcfcc; max-width:540px; }}
.tabs {{ display:flex; gap:28px; font-size:15px; }}
.tabs span {{ color:var(--muted); padding-bottom:6px; }}
.tabs span.on {{ color:var(--fg); border-bottom:1.5px solid var(--fg); }}
.feature {{ display:grid; grid-template-columns:2fr 1fr; gap:16px; }}
.feature .stack {{ display:grid; gap:16px; }}
.feature .img {{ background-size:cover; background-position:center; }}
.ftable {{ display:grid; grid-template-columns:repeat(4,1fr); gap:24px; margin-top:24px; }}
.ftable div {{ border-top:1px solid var(--line); padding-top:12px; font-size:16px; }}
.ftable .label {{ display:block; margin-bottom:4px; }}
.sd {{ display:grid; grid-template-columns:1fr 1fr; gap:48px; padding:56px 0; border-top:1px solid var(--line); }}
.sd .n {{ font-size:15px; color:var(--muted); }}
.sd h3 {{ font-size:48px; margin-bottom:16px; }}
.sd p {{ font-size:18px; line-height:1.6; color:#cfcfcc; }}
.rows div {{ display:flex; justify-content:space-between; padding:14px 0; border-bottom:1px solid var(--line); font-size:16px; }}
.rows div:first-child {{ border-top:1px solid var(--line); }}
.rows div span {{ color:var(--muted); }}
.wide {{ aspect-ratio:2.3/1; background-size:cover; background-position:center 60%; }}
.caption {{ margin-top:12px; font-size:14px; color:var(--muted); }}
.cols2 {{ display:grid; grid-template-columns:240px 1fr; gap:48px; }}
.cols2 p {{ font-size:22px; line-height:1.55; margin-bottom:20px; max-width:820px; }}
.gpp {{ display:grid; grid-template-columns:240px 1fr auto; gap:48px; align-items:start; border-top:1px solid var(--line); padding-top:28px; }}
.gpp p {{ font-size:22px; line-height:1.5; max-width:720px; }}
/* contact */
.contact {{ display:grid; grid-template-columns:1.5fr 1fr; gap:96px; padding:72px 48px 0; }}
.contact h1 {{ font-size:120px; margin-bottom:56px; }}
.field {{ border-bottom:1px solid rgba(237,237,234,.35); padding:22px 0 12px; font-size:17px; color:var(--muted); }}
.f2 {{ display:grid; grid-template-columns:1fr 1fr; gap:0 32px; }}
.q {{ margin:44px 0 6px; font-size:15px; }}
.checks {{ display:grid; grid-template-columns:repeat(3,1fr); gap:0 24px; }}
.checks span {{ display:flex; align-items:center; gap:12px; padding:12px 0; font-size:16px; border-bottom:1px solid var(--line); }}
.checks span i {{ width:14px; height:14px; border:1.5px solid var(--muted); flex:none; }}
.checks span.on i {{ background:var(--fg); border-color:var(--fg); }}
.side .block {{ border-top:1px solid var(--line); padding:20px 0; }}
.side .block .label {{ margin-bottom:6px; }}
.side .block b {{ font-family:Inter; font-size:26px; font-weight:600; letter-spacing:-.02em; }}
.side .plan {{ margin-top:24px; }}
.side .plan .img {{ aspect-ratio:7/5; background-size:cover; background-position:center; margin-bottom:16px; }}
.side .plan p {{ color:var(--muted); font-size:16px; line-height:1.5; margin:6px 0 16px; }}

/* ---------- mobile (390) ---------- */
@container page (max-width: 600px) {{
  .sec, .phead, .footer, .contact {{ padding-left:20px; padding-right:20px; }}
  .nav {{ padding:18px 20px; }} .nav .right {{ display:none; }} .nav .burger {{ display:block; }}
  .hero {{ height:740px; background-size:auto 92%; background-position:50% 100%; }}
  .hero .head {{ top:100px; gap:8px; padding:0 12px; }} .hero h1 {{ font-size:46px; }} .hero h1 .caret {{ height:34px; width:3px; vertical-align:-3px; }}
  .sq {{ width:38px; height:38px; }}
  .hero .foot {{ left:20px; right:20px; bottom:24px; flex-direction:column; align-items:flex-start; gap:16px; }}
  .sec {{ padding-top:80px; }}
  .intro {{ grid-template-columns:1fr; gap:16px; }} .intro .big {{ font-size:28px; }}
  .facts, .stages, .work, .split, .feature, .gpp, .contact, .f2, .svcs {{ grid-template-columns:1fr; }}
  .facts {{ margin-top:36px; gap:20px; }}
  .head2 {{ flex-direction:column; align-items:flex-start; }} .head2 h2, .split h2 {{ font-size:44px; }}
  .svc, .svc:not(:nth-child(3n+1)) {{ padding:28px 0; border-right:none; }} .svc h3 {{ font-size:28px; }}
  .facts {{ grid-template-columns:1fr; }}
  .split {{ gap:28px; }}
  .footer {{ margin-top:80px; }} .footer .top {{ flex-direction:column; gap:40px; }} .footer .tag {{ font-size:36px; }}
  .footer .cols {{ grid-template-columns:1fr 1fr; gap:28px; }} .footer .base {{ flex-direction:column; gap:6px; margin-top:48px; }}
  .phead {{ padding-top:48px; }} .phead h1 {{ font-size:64px; }} .phead .row {{ flex-direction:column; align-items:flex-start; }} .phead .row p {{ font-size:17px; }}
  .tabs {{ flex-wrap:wrap; gap:16px; }}
  .ftable {{ grid-template-columns:1fr 1fr; }}
  .feature .stack {{ grid-template-columns:1fr 1fr; }}
  .sd {{ grid-template-columns:1fr; gap:12px; padding:40px 0; }} .sd h3 {{ font-size:34px; }}
  .wide {{ aspect-ratio:4/3; }}
  .cols2 {{ grid-template-columns:1fr; gap:16px; }} .cols2 p {{ font-size:18px; }} .gpp {{ gap:16px; }} .gpp p {{ font-size:18px; }}
  .contact {{ gap:56px; padding-top:48px; }} .contact h1 {{ font-size:64px; margin-bottom:28px; }}
  .checks {{ grid-template-columns:1fr 1fr; }}
}}
"""


def bk(text, fill=False):
    return f'<span class="bk{" fill" if fill else ""}"><i class="a"></i>{text}<i class="b"></i></span>'


def nav(active):
    items = "".join(f'<span class="{"on" if n == active else ""}">{n}</span>' for n in ("Work", "Services", "About", "Contact"))
    return f'<div class="nav"><div class="logo">{WORDMARK}</div><div class="right"><div class="links">{items}</div>{bk("Start a build")}</div><div class="burger">{BURGER}</div></div>'


def footer(tagline=True):
    tag = '<h2 class="tag">Any form, any feeling, one system.</h2>' if tagline else "<div></div>"
    return f'''<div class="footer"><div class="top">{tag}
<div class="cols"><div><p class="label">Enquiries</p><p>Email TBC</p></div><div><p class="label">Instagram</p><p>@modul.labsnz</p></div>
<div><p class="label">Studio</p><p>Aotearoa<br>New Zealand</p></div><div><p class="label">With</p><p>Global Production<br>Partners</p></div></div></div>
<div class="base"><span>© 2026 Modul Labs</span><span>modul-labs.co.nz</span></div></div>'''


def img(key, cls="img", style=""):
    return f'<div class="{cls}" style="background-image:url({IMG[key]});{style}"></div>'


def checks(items, on):
    return '<div class="checks">' + "".join(f'<span class="{"on" if t == on else ""}"><i></i>{t}</span>' for t in items) + "</div>"


PILLARS = '''<div class="facts">
 <div><b>Customisable</b><p>Any layout, printed on textured fabric, with finishes like neon, acrylic and live florals.</p></div>
 <div><b>Sustainable</b><p>The fabric cladding is 100% recyclable, and we store skins for reuse.</p></div>
 <div><b>Fast</b><p>Tool-free, pre-assembled offsite and flat-packed. Quick in, quick out.</p></div>
 <div><b>Premium</b><p>Clean lines, crisp print and tight joins. It looks built in.</p></div></div>'''

PILLARS_FULL = '''<div class="facts">
 <div><b>Customisable</b><p>Configure it any way the space needs. Skins print on a range of textured fabrics, from your artwork or designed with us and our print partner. Add 3D acrylic details, neon signage, live florals, lighting or screens.</p></div>
 <div><b>Sustainable</b><p>The fabric cladding is 100% recyclable and gets a second life as products like sound baffling. Running the same design again? We'll store your skins between events.</p></div>
 <div><b>Fast</b><p>Frames go together without tools, can be pre-assembled offsite, and travel flat. Install and pack-out are quick and predictable.</p></div>
 <div><b>Premium</b><p>Clean lines, crisp print and tight joins. It looks permanent, even when it's only up for a weekend.</p></div></div>'''

STAGES = f'''<div class="stages">
 <div class="stage">{img("s1")}<h3><span>1</span> Frame</h3><p>Panels lock together on the 1240 mm grid.</p></div>
 <div class="stage">{img("s2")}<h3><span>2</span> Skin</h3><p>Printed fabric pulls over every face.</p></div>
 <div class="stage">{img("s3")}<h3><span>3</span> Furnish</h3><p>Furniture, mirrors and screens make it a room.</p></div></div>'''

HOME = lambda: f'''
<div class="hero">{nav("")}
 <div class="head"><div class="sq">{CHEV_L}</div><h1>Your next<br>dressing room<span class="caret"></span></h1><div class="sq">{CHEV_R}</div></div>
 <div class="foot"><div><p class="count">1 / 3</p><p>Modular aluminium walls, printed to brief and built in hours.</p></div>{bk("Build yours")}</div></div>
<div class="sec"><div class="intro"><p class="label">Modul Labs</p>
 <div><p class="big">We design and build event spaces on our own modular aluminium wall system. It's tool-free, packs flat, and takes a printed fabric skin in whatever finish the brief calls for.</p>
 <p class="lede">Behind it sits decades of experience in technical production, event management and custom builds.</p>
 {PILLARS}</div></div></div>
<div class="sec"><div class="head2"><h2>How it builds</h2><p>One dressing room, three stages.</p></div>{STAGES}</div>
<div class="sec"><div class="head2"><h2>Services</h2>{bk("All services")}</div><div class="svcs">
 <div class="svc"><h3>Hire</h3><p>Standard walls from 3 × 3 m to 6 × 6 m, one or two sided.</p></div>
 <div class="svc"><h3>Custom builds</h3><p>Archways, openings, shelving, counters and screen walls designed around your space.</p></div>
 <div class="svc"><h3>Print and artwork</h3><p>Textured fabric skins printed from your files, or designed with us.</p></div>
 <div class="svc"><h3>Finishes</h3><p>3D acrylic details, neon signage, live florals, integrated lighting and screens.</p></div>
 <div class="svc"><h3>Install and pack-out</h3><p>Pre-assembled where possible, flat-packed, and installed fast.</p></div>
 <div class="svc"><h3>Storage</h3><p>We keep your skins between events so the same design can go again.</p></div></div></div>
<div class="sec"><div class="head2"><h2>Recent work</h2>{bk("All work")}</div><div class="work">
 <div>{img("expo1")}<div class="cap">Expo stand<span>Exhibition</span></div></div>
 <div>{img("green")}<div class="cap">Green room<span>Hospitality</span></div></div>
 <div>{img("arch")}<div class="cap">Archway entrance<span>Entrances</span></div></div>
 <div>{img("bar")}<div class="cap">Bar and planter wall<span>Hospitality</span></div></div></div></div>
<div class="sec"><div class="split">{img("s1")}<div><p class="label" style="margin-bottom:16px">Builder</p><h2>Plan it on the grid</h2>
 <p>Lay out frames on the Modul grid, choose a print, add furniture, and send the plan to us for a quote.</p>{bk("Open the builder", True)}</div></div></div>
{footer()}'''

WORK = lambda: f'''{nav("Work")}
<div class="phead"><h1>Work</h1><div class="row"><p>Rooms, stands and feature walls, all built from the same frames.</p>
 <div class="tabs"><span class="on">All</span><span>Exhibition</span><span>Hospitality</span><span>Green rooms</span><span>Entrances</span><span>Feature walls</span></div></div></div>
<div class="sec" style="padding-top:56px"><div class="work">
 <div>{img("expo1")}<div class="cap">Expo stand<span>Exhibition</span></div></div>
 <div>{img("green")}<div class="cap">Green room<span>Green rooms</span></div></div>
 <div>{img("arch")}<div class="cap">Archway entrance<span>Entrances</span></div></div>
 <div>{img("plant")}<div class="cap">Planter arch wall<span>Feature walls</span></div></div>
 <div>{img("bar")}<div class="cap">Bar and planter wall<span>Hospitality</span></div></div>
 <div>{img("brick")}<div class="cap">Brick feature room<span>Feature walls</span></div></div></div></div>
<div class="sec"><div class="head2"><h2>Expo stand</h2><p>Featured build</p></div>
 <div class="feature">{img("expo2", style="height:640px")}<div class="stack">{img("expo3", style="height:312px")}{img("expo1", style="height:312px")}</div></div>
 <div class="ftable"><div><span class="label">Client</span>TBC</div><div><span class="label">Location</span>TBC</div><div><span class="label">Footprint</span>TBC</div><div><span class="label">Build time</span>TBC</div></div></div>
{footer()}'''

SERVICES = lambda: f'''{nav("Services")}
<div class="phead"><h1>Services</h1><div class="row"><p>Hire a standard wall or have us design something custom. It's the same system either way, printed, installed and packed out by us.</p>{bk("Start a build", True)}</div></div>
<div class="sec" style="padding-top:72px">
 <div class="sd"><div><h3>Hire</h3><p>Standard walls, ready to go. Pick a size, send artwork, and we handle the rest.</p></div>
  <div class="rows"><div>3 × 3 m wall<span>One or two sided</span></div><div>3 × 6 m wall<span>One or two sided</span></div><div>6 × 6 m wall<span>One or two sided</span></div><div>3 × 3 m TV wall<span>Screen ready</span></div><div>5 m standing frame<span>Freestanding</span></div></div></div>
 <div class="sd"><div><h3>Custom builds</h3><p>Modul can be configured any way the space needs. Bring us the complex idea.</p></div>
  <div class="rows"><div>Archways and openings<span>Arched or square</span></div><div>Canopies and returns<span>Overhead</span></div><div>Shelving<span>Display and retail</span></div><div>Screen walls<span>AV integrated</span></div><div>Counters and bars<span>Printed fronts</span></div></div></div>
 <div class="sd"><div><h3>Print and artwork</h3><p>Skins print on a range of textured fabrics. Send your own design, or create one with us and our print partner.</p></div>
  <div class="rows"><div>Textured fabrics<span>Choose the finish</span></div><div>Your artwork<span>Print-ready files</span></div><div>Designed with us<span>Custom artwork</span></div><div>Artwork guide<span>PDF</span></div></div></div>
 <div class="sd"><div><h3>Finishes</h3><p>Go outside the mould. We add the details that make a space feel built for you.</p></div>
  <div class="rows"><div>3D acrylic details</div><div>Neon signage</div><div>Live florals</div><div>Integrated lighting</div><div>Integrated screens</div></div></div>
 <div class="sd"><div><h3>Install and pack-out</h3><p>Streamlined from the truck to the last panel. Smooth setup, quick pack-out.</p></div>
  <div class="rows"><div>Tool-free frames<span>No fixings</span></div><div>Offsite pre-assembly<span>Where it helps</span></div><div>Flat-pack transport<span>Fewer trucks</span></div><div>Rapid install<span>On the day</span></div></div></div>
 <div class="sd" style="border-bottom:1px solid var(--line)"><div><h3>Storage</h3><p>Running the same design again? We store your skins between events so you get more out of them.</p></div>
  <div class="rows"><div>Skins stored between events</div><div>Ready for the next install</div></div></div></div>
<div class="sec"><div class="split">{img("s2")}<div><p class="label" style="margin-bottom:16px">Artwork</p><h2>Sending artwork?</h2>
 <p>The artwork guide covers bleed, panel joins and file setup for every panel size.</p>{bk("Download the guide")}</div></div></div>
{footer()}'''

ABOUT = lambda: f'''{nav("About")}
<div class="phead"><h1>Built for impact.</h1><div class="row"><p>The only impact we want to leave is on your audience.</p></div></div>
<div class="sec" style="padding-top:72px">{img("connector", "wide")}<p class="caption">The aluminium frame edge. Every panel locks to the next one, no tools.</p></div>
<div class="sec"><div class="cols2"><p class="label">Modul Labs</p><div>
 <p>Modul Labs is an environmentally conscious event design company. Our modular aluminium walling system is engineered for adaptability, so one kit can become a dressing room, a meeting space, a stand or a feature wall.</p>
 <p class="muted">Behind it sits decades of experience across technical production, event management and custom builds. We know what it takes to make an event stand out.</p></div></div></div>
<div class="sec"><div class="head2"><h2>Why Modul</h2></div>{PILLARS_FULL}</div>
<div class="sec"><div class="head2"><h2>Frame, skin, furnish</h2></div>{STAGES}</div>
<div class="sec"><div class="gpp"><p class="label">Global Production Partners</p>
 <p>Modul Labs is connected to Global Production Partners, so walls, staging, lighting and AV can come from one team.</p>{bk("Visit GPP")}</div></div>
{footer()}'''

CONTACT = lambda: f'''{nav("Contact")}
<div class="contact"><div><h1>Start a build</h1>
 <div class="f2"><div class="field">Name</div><div class="field">Email</div><div class="field">Company</div><div class="field">Event date</div></div>
 <div class="field">Location</div>
 <p class="q">What are you building?</p>{checks(["Dressing room","Meeting space","Event wall","Expo stand","Green room","Something else"], "Dressing room")}
 <p class="q">Extras</p>{checks(["Custom artwork","3D acrylic","Neon","Live florals","Lighting or screens","Skin storage"], "")}
 <p class="q">Footprint</p>{checks(["3 × 3 m","3 × 6 m","6 × 6 m","Custom"], "3 × 6 m")}
 <div class="field" style="padding-bottom:80px;margin-top:24px">Tell us about the space</div>
 <div style="margin-top:32px">{bk("Send enquiry", True)}</div></div>
 <div class="side"><div class="block"><p class="label">Email</p><b>TBC</b></div><div class="block"><p class="label">Instagram</p><b>@modul.labsnz</b></div><div class="block"><p class="label">Studio</p><b>Aotearoa New Zealand</b></div>
 <div class="plan">{img("s1")}<b style="font-size:18px;font-weight:500">Rather plan it visually?</b><p>Lay it out on the Modul grid and attach the plan to your enquiry.</p>{bk("Open the builder")}</div></div></div>
{footer(tagline=False)}'''

PAGES = [("Home", HOME), ("Work", WORK), ("Services", SERVICES), ("About", ABOUT), ("Contact", CONTACT)]
body = "".join(f'<div class="page" data-name="{n} desktop">{f()}</div>' for n, f in PAGES)
body += "".join(f'<div class="page m" data-name="{n} mobile">{f()}</div>' for n, f in PAGES)
OUT.write_text(f'<!doctype html><html><head><meta charset="utf-8"><title>Modul Labs pages</title><style>{CSS}</style></head><body>{body}</body></html>')
print(OUT, round(OUT.stat().st_size / 1e6, 2), "MB")
