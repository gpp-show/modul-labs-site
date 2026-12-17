"""Replace the Office room in web/data/rooms.json with a Stage: a Modul backdrop on a stage deck.

A 0.6 m stage deck lands first (phase 0). On it: a printed backdrop of six 1240 x 2480 frames (one layer), an LED
screen in front of it, angled wings either side (masking, like stage legs), a lectern
and two lounge chairs for a panel, and stage lights: moving heads on the front lip washing the backdrop in colour,
plus a warm key from out front. Positions are glTF: x right, y up, z towards the viewer.

Usage: python3 scripts/stage_room.py web/data/rooms.json
"""
import json, math, sys

DECK_H, BACK_Z = 0.6, -2.95
pieces = []


def add(kind, phase, pos, rotY=0.0, model=None, scale=1.0, **extra):
    p = {"kind": kind, "phase": phase, "pos": [round(v, 3) for v in pos], "rotY": round(rotY, 4), "scale": scale, **extra}
    if model: p["model"] = model
    pieces.append(p)


def panel(size, pos, rotY=0.0, skin=None):
    add(f"frame_{size}", 1, pos, rotY, model=f"modul_frame_{size}")
    if skin: add(f"skin_{size}", 2, pos, rotY, model=f"modul_skin_{size}", **skin)


PRINT = {"texture": "skins/skin_flower.webp"}
WING = {"texture": "skins/tex_velvet.webp", "tile": 0.8, "rough": 0.9}   # velvet legs, like stage curtains

add("P_stageDeck", 0, (0, 0, -1.6), opts={"w": 8.0, "d": 3.2, "h": DECK_H})
for x in (-3.1, -1.86, -0.62, 0.62, 1.86, 3.1):
    panel("1240x2480", (x, DECK_H, BACK_Z), skin=PRINT)
for s in (-1, 1):                                             # the wings, turned in towards the audience
    panel("1240x2480", (s * 3.42, DECK_H, -1.3), rotY=-s * 0.95, skin=WING)
add("C_LEDScreen", 3, (0, DECK_H, -2.62), model="C_LEDScreen")
add("P_lectern", 3, (2.05, DECK_H, -1.35), rotY=-0.35)
for x, r in ((-1.75, 0.55), (-0.55, -0.15)):
    add("P_armchair", 3, (x, DECK_H, -1.45), rotY=r, opts={"color": 0xb9aa96})
add("P_sideTable", 3, (-1.15, DECK_H, -1.95), opts={"plant": False})
for x in (-3.65, 3.65):
    add("PH_potted_plant_02", 3, (x, 0, 0.45), model="PH_potted_plant_02", scale=1.15)
lip = -0.15
add("P_stageLights", 4, (0, 0, 0), opts={
    "fixtures": [[-2.9, DECK_H, lip, -2.4, 2.4, BACK_Z, 0xff2d8a], [-1.0, DECK_H, lip, -1.9, 3.0, BACK_Z, 0x3d6bff],
                 [1.0, DECK_H, lip, 1.9, 3.0, BACK_Z, 0x3d6bff], [2.9, DECK_H, lip, 2.4, 2.4, BACK_Z, 0xff2d8a]],
    "key": [0.4, 5.5, 3.2, 0.2, 1.3, -1.6], "power": 90, "keyPower": 40})
for i, p in enumerate(pieces): p["order"] = i

path = sys.argv[1]
rooms = json.load(open(path))
rooms.pop("Office", None)
rooms["Stage"] = pieces
json.dump(rooms, open(path, "w"))
print(len(pieces), "pieces;", list(rooms))
