"""Give the rooms a mix of skins: printed feature walls plus plain fabric colours.

Runs on web/data/rooms.json after a Blender export (the export writes one print per room).
A plain skin carries "color" instead of "texture". Positions are glTF: x right, y up, z towards the viewer,
so Blender's depth into the room is -z.

Usage: python3 mix_skins.py <rooms.json>
"""
import json, sys

PLAIN = {"teal": "#1F4A46", "bone": "#D6CFC0", "oxblood": "#4E1719", "navy": "#1B2740", "moss": "#2E3B26"}
PRINT = {"fibre": "skins/skin_fibre.webp", "flower": "skins/skin_flower.webp"}
# warm material textures (Poly Haven, CC0) that tile every N metres rather than stretching like artwork
MATERIAL = {"terracotta": ("skins/tex_terracotta.webp", 1.24), "clay": ("skins/tex_clay.webp", 1.24),
            "rosewood": ("skins/tex_rosewood.webp", 1.24), "velvet": ("skins/tex_velvet.webp", 0.62)}


def side(p):            # wall turned 90°, running into the room
    return abs(p["rotY"]) > 0.7


def depth(p):           # metres back from the room's front edge
    return -p["pos"][2]


RULES = {
    "DressingRoom": lambda p: "oxblood" if side(p) else None,                  # printed back wall, oxblood sides and booth
    "MeetingSpace": lambda p: "navy" if side(p) else None,                     # printed back wall, navy sides
    "EventWall":    lambda p: "moss" if side(p) else None,                     # fern front, moss returns
    "Entrance":     lambda p: ("bone" if side(p) and depth(p) < 2.0           # bone forecourt returns
                               else "clay" if side(p) or depth(p) > 3.0       # clay-plaster vestibule
                               else "terracotta"),                             # terracotta plaster facade and header
    "Suite":        lambda p: ("bone" if abs(p["pos"][0]) <= 0.7              # bone corridor and header
                               else "rosewood" if p["pos"][0] < 0             # rosewood-panelled lounge
                               else "velvet"),                                 # red velvet dressing room
}

path = sys.argv[1]
rooms = json.load(open(path))
counts = {}
for name, pieces in rooms.items():
    rule = RULES.get(name)
    for p in pieces:
        if not p["kind"].startswith("skin") or not rule:
            continue
        pick = rule(p)
        if pick in PLAIN:
            p.pop("texture", None); p.pop("tile", None); p["color"] = PLAIN[pick]
        elif pick in PRINT:
            p.pop("color", None); p.pop("tile", None); p["texture"] = PRINT[pick]
        elif pick in MATERIAL:
            p.pop("color", None); p["texture"], p["tile"] = MATERIAL[pick]
        key = pick or "print"
        counts.setdefault(name, {}).setdefault(key, 0)
        counts[name][key] += 1
# Blender exports point at .jpg; the site ships WebP
for pieces in rooms.values():
    for p in pieces:
        if p.get("texture", "").endswith(".jpg"):
            p["texture"] = p["texture"][:-4] + ".webp"
json.dump(rooms, open(path, "w"), indent=1)
print(json.dumps(counts))
