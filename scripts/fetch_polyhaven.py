"""Download Poly Haven (CC0) glTF models at 1k into assets/polyhaven/<id>/."""
import json, os, sys, urllib.request

ASSETS = ["Ottoman_01", "side_table_tall_01", "potted_plant_04", "dining_table",
          "dining_chair_02", "modern_ceiling_lamp_01", "sofa_03", "mid_century_lounge_chair",
          "modern_coffee_table_01", "bar_chair_round_01", "wooden_display_shelves_01",
          "hanging_industrial_lamp"]
OUT = sys.argv[1]
UA = {"User-Agent": "modul-labs-site"}

def get(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers=UA)).read()

for a in ASSETS:
    g = json.loads(get(f"https://api.polyhaven.com/files/{a}"))["gltf"]["1k"]["gltf"]
    d = os.path.join(OUT, a)
    files = {os.path.basename(g["url"]): g["url"], **{k: v["url"] for k, v in g.get("include", {}).items()}}
    for rel, url in files.items():
        p = os.path.realpath(os.path.join(d, rel))
        if not p.startswith(os.path.realpath(d) + os.sep):
            raise SystemExit(f"unsafe path {rel}")
        os.makedirs(os.path.dirname(p), exist_ok=True)
        if not os.path.exists(p):
            open(p, "wb").write(get(url))
    print(a, "ok", len(files), "files")
