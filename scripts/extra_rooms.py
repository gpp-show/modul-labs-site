"""Add the hand-placed rooms (DJ riser, bar, production office) to web/data/rooms.json.

These aren't in the Blender file, so run this after any Blender export (and after mix_skins.py).
It replaces its own rooms each time, so running it twice is safe.

Positions are glTF: x right, y up, z towards the viewer. Frames and skins have their origin at the
bottom centre of the panel. A frame laid on its side carries a quaternion [x, y, z, w]:
  SIDE    long edge runs +x from pos, the 1240 short edge is the height (centre at pos.y)
  SIDE_Z  the same, turned so the long edge runs +z, face outwards to -x (left-hand wall)
  SIDE_ZR the same, long edge runs -z, face outwards to +x (right-hand wall)
  FLAT    lying face up, long edge runs -z from pos (a deck)

Usage: python3 extra_rooms.py <rooms.json>
"""
import json, math, sys


def qmul(a, b):
    ax, ay, az, aw = a; bx, by, bz, bw = b
    return [aw * bx + ax * bw + ay * bz - az * by,
            aw * by - ax * bz + ay * bw + az * bx,
            aw * bz + ax * by - ay * bx + az * bw,
            aw * bw - ax * bx - ay * by - az * bz]


def axis(x, y, z, deg):
    s, c = math.sin(math.radians(deg) / 2), math.cos(math.radians(deg) / 2)
    return [x * s, y * s, z * s, c]


r5 = lambda q: [round(v, 5) for v in q]
SIDE = r5(axis(0, 0, 1, -90))
SIDE_Z = r5(qmul(axis(0, 1, 0, -90), axis(0, 0, 1, -90)))
SIDE_ZR = r5(qmul(axis(0, 1, 0, 90), axis(0, 0, 1, -90)))
FLAT = r5(axis(1, 0, 0, -90))

PRINT = lambda name: {"texture": f"skins/skin_{name}.webp"}
PLAIN = {"teal": "#1F4A46", "bone": "#D6CFC0", "oxblood": "#4E1719", "navy": "#1B2740", "charcoal": "#2A2A2E"}


class Room:
    def __init__(self): self.pieces = []

    def add(self, model, kind, phase, pos, rotY=0.0, scale=1.0, quat=None, **extra):
        p = {"model": model, "kind": kind, "phase": phase, "pos": [round(v, 3) for v in pos],
             "rotY": round(rotY, 4), "scale": scale, **extra}
        if quat: p["quat"] = quat
        self.pieces.append(p)

    def panel(self, size, pos, rotY=0.0, quat=None, skin=None):
        """A frame and, if given, the skin that pulls over it."""
        self.add(f"modul_frame_{size}", f"frame_{size}", 1, pos, rotY, quat=quat)
        if skin: self.add(f"modul_skin_{size}", f"skin_{size}", 2, pos, rotY, quat=quat, **skin)

    def furniture(self, model, pos, rotY=0.0, scale=1.0, phase=3):
        self.add(model, model, phase, pos, rotY, scale)

    def done(self):
        for i, p in enumerate(self.pieces): p["order"] = i
        return self.pieces


def walls(room, back_z, xs, depth_frames, back_skin, side_skin):
    """A back wall of 1240 frames centred on xs, with returns running forward on both ends."""
    for x in xs: room.panel("1240x2480", (x, 0, back_z), skin=back_skin)
    edge = max(xs) + 0.62
    for i in range(depth_frames):
        z = back_z + 0.589 + 1.24 * i
        room.panel("1240x2480", (-edge - 0.031, 0, z), math.pi / 2, skin=side_skin)
        room.panel("1240x2480", (edge + 0.031, 0, z), math.pi / 2, skin=side_skin)


def dj_riser():
    """Square 1240 frames make a 2.48 m riser, 1.24 m high; low 1240 x 620 frames front the decks."""
    r = Room()
    front, back = -0.36, -2.84
    side = {"color": PLAIN["navy"]}
    for x in (-0.62, 0.62):
        r.panel("1240x1240", (x, 0, front), skin=PRINT("water"))
        r.panel("1240x1240", (x, 0, back))
    for z in (back + 0.589, back + 0.589 + 1.24):               # returns butt against the front and back
        for x in (-1.271, 1.271): r.panel("1240x1240", (x, 0, z), math.pi / 2, skin=side)
    for x in (-0.62, 0.62):                                    # the deck the DJ stands on
        r.add("modul_skin_1240x2480", "skin_1240x2480", 2, (x, 1.25, front), quat=FLAT, color=PLAIN["charcoal"])
    for x in (-0.62, 0.62): r.panel("1240x620", (x, 1.24, -0.8), skin=PRINT("flower"))   # booth front over the decks
    r.furniture("C_Counter", (0, 1.24, -1.3), scale=0.85)                       # deck table behind it
    r.furniture("C_LEDScreen", (0, 0, -3.3))                                    # screen wall behind the riser
    for x in (-2.1, 2.1): r.furniture("PH_potted_plant_02", (x, 0, -0.9), scale=1.15)
    for x in (-1.3, 1.3): r.furniture("C_Stanchions", (x, 0, 0.6))
    return r.done()


def bar():
    """A printed back bar with shelving, and a bar front of square 1240 frames."""
    r = Room()
    walls(r, -3.0, (-1.86, -0.62, 0.62, 1.86), 1, PRINT("cracked"), {"color": PLAIN["oxblood"]})
    for x in (-1.86, -0.62, 0.62, 1.86): r.panel("1240x1240", (x, 0, -1.4), skin=PRINT("fern"))   # bar front, 1.24 m high
    for x in (-1.24, 1.24): r.furniture("C_Counter", (x, 0, -1.78), scale=1.25)   # bar top behind the front
    for x in (-1.5, 1.5): r.furniture("F_wooden_display_shelves_01", (x, 0, -2.75), math.pi / 2)
    r.furniture("C_WallTV", (0, 0.35, -2.95))
    for x in (-1.6, -0.55, 0.55, 1.6): r.furniture("F_bar_chair_round_01", (x, 0, -0.85), scale=1.2)
    for x in (-1.2, 0.0, 1.2): r.furniture("F_hanging_industrial_lamp", (x, 3.3, -1.6), phase=4)
    return r.done()


def prod_office():
    """A closed office: bone walls, a big shared desk, a screen and storage."""
    r = Room()
    walls(r, -3.2, (-1.86, -0.62, 0.62, 1.86), 2, {"color": PLAIN["bone"]}, {"color": PLAIN["teal"]})
    r.furniture("PH_metal_office_desk", (0, 0, -2.2))
    for x in (-0.5, 0.5): r.furniture("PH_modern_arm_chair_01", (x, 0, -1.45), math.pi)
    r.furniture("C_WallTV", (0, 0.25, -3.15))
    r.furniture("PH_steel_frame_shelves_03", (-2.15, 0, -1.9), math.pi / 2)
    r.furniture("PH_potted_plant_02", (2.0, 0, -2.75), scale=1.15)
    r.furniture("F_hanging_industrial_lamp", (0, 2.75, -1.95), phase=4)
    return r.done()


def upgrade(pieces):
    """Swap stand-in furniture in the Blender rooms for the better Poly Haven models."""
    for p in pieces:
        if p["model"] == "F_potted_plant_04" and p["scale"] > 2:   # a tiny succulent blown up to floor-plant size
            p.update(model="PH_potted_plant_02", kind="PH_potted_plant_02", scale=1.15)


path = sys.argv[1]
rooms = json.load(open(path))
for pieces in rooms.values(): upgrade(pieces)
rooms.update({"DJRiser": dj_riser(), "Bar": bar(), "ProdOffice": prod_office()})
json.dump(rooms, open(path, "w"), indent=1)
print({k: len(rooms[k]) for k in ("DJRiser", "Bar", "ProdOffice")})
