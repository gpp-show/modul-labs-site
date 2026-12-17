"""Model the dressing-room clothing rail and export it as web/models/C_ClothingRail.glb.

Run headless:  Blender -b --factory-startup --python scripts/model_clothing_rail.py -- <out.glb>

Same footprint as the old rail so rooms.json placements still fit: uprights at x = -0.26 and 1.14,
feet 0.5 m deep (z), 1.65 m tall. Blender is Z-up; the glTF exporter turns it Y-up.
Garment materials are named M_Garment*, which the hero keeps in their own colours.
"""
import bpy, bmesh, math, random, sys

out = sys.argv[sys.argv.index("--") + 1]
random.seed(7)
bpy.ops.wm.read_factory_settings(use_empty=True)

X0, X1, TOP, R = -0.26, 1.14, 1.62, 0.013     # uprights, rail height, tube radius


def material(name, rgb, metal=0.0, rough=0.8):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*rgb, 1)
    b.inputs["Metallic"].default_value = metal
    b.inputs["Roughness"].default_value = rough
    return m


def hex_rgb(h):
    return tuple((int(h[i:i + 2], 16) / 255) ** 2.2 for i in (1, 3, 5))


def tube(name, pts, radius, mat):
    """A bevelled poly curve through pts, turned into a mesh."""
    cu = bpy.data.curves.new(name, "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth, cu.bevel_resolution, cu.use_fill_caps = radius, 3, True
    sp = cu.splines.new("POLY")
    sp.points.add(len(pts) - 1)
    for p, c in zip(sp.points, pts): p.co = (*c, 1)
    ob = bpy.data.objects.new(name, cu)
    bpy.context.collection.objects.link(ob)
    ob.data.materials.append(mat)
    return ob


def arc(cx, cz, r, a0, a1, n=6, y=0.0):
    return [(cx + r * math.cos(a), y, cz + r * math.sin(a)) for a in (a0 + (a1 - a0) * i / n for i in range(n + 1))]


chrome = material("M_Chrome", hex_rgb("#9a9ca2"), metal=0.9, rough=0.25)

# frame: one bent tube, up the left upright, across the top, down the right, with rounded corners
bend = 0.07
frame = [(X0, 0.0, 0.07)] + arc(X0 + bend, TOP - bend, bend, math.pi, math.pi / 2) \
      + arc(X1 - bend, TOP - bend, bend, math.pi / 2, 0) + [(X1, 0.0, 0.07)]
tube("rail", frame, R, chrome)

# base: a foot under each upright, a low stretcher between them, a castor at each end
for x in (X0, X1):
    tube(f"foot_{x}", [(x, -0.25, 0.07), (x, 0.25, 0.07)], R * 1.2, chrome)
    for y in (-0.23, 0.23):
        bpy.ops.mesh.primitive_cylinder_add(radius=0.03, depth=0.024, location=(x, y, 0.032), rotation=(0, math.pi / 2, 0))
        bpy.context.object.data.materials.append(material("M_Castor", hex_rgb("#1c1c1e"), rough=0.6))
tube("stretcher", [(X0, 0.0, 0.16), (X1, 0.0, 0.16)], R * 0.8, chrome)

# garments on wire hangers: shirts, jackets and a couple of long dresses in muted fabric colours
COLOURS = ["#1d1d20", "#d6cfc0", "#4e1719", "#2f3a46", "#8a8478", "#151517", "#5b5f4a", "#b9b1a2"]
shoulder_y = TOP - 0.1
xs = [-0.12 + i * 0.155 for i in range(8)]
for i, x in enumerate(xs):
    length = random.choice([0.62, 0.7, 0.78, 1.02, 1.1]) if i not in (2, 6) else 1.05
    hem = 0.23 if length > 1 else 0.19
    half, top = 0.2, shoulder_y
    outline = [(-0.06, top + 0.012), (-0.15, top - 0.012), (-half, top - 0.07), (-hem, top - length),
               (hem, top - length), (half, top - 0.07), (0.15, top - 0.012), (0.06, top + 0.012)]
    me = bpy.data.meshes.new(f"garment{i}")
    bm = bmesh.new()
    vs = [bm.verts.new((0.0, y, z)) for y, z in outline]
    bm.faces.new(vs)
    bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(f"garment{i}", me)
    bpy.context.collection.objects.link(ob)
    ob.location.x = x
    ob.rotation_euler.z = math.radians(random.uniform(-8, 8))      # hangers never sit perfectly square
    sol = ob.modifiers.new("thick", "SOLIDIFY"); sol.thickness, sol.offset = 0.045, 0
    bev = ob.modifiers.new("soft", "BEVEL"); bev.width, bev.segments = 0.012, 2
    ob.data.materials.append(material(f"M_Garment{i}", hex_rgb(COLOURS[i]), rough=0.92))
    # wire hanger: hook over the rail, then the shoulders
    tube(f"hook{i}", [(x, 0.0, top + 0.03), (x, 0.0, TOP + 0.035), (x, 0.022, TOP + 0.03), (x, 0.026, TOP + 0.01)], 0.003, chrome)
    tube(f"hanger{i}", [(x, -0.19, top - 0.05), (x, 0.0, top + 0.03), (x, 0.19, top - 0.05), (x, -0.19, top - 0.05)], 0.0035, chrome)

# bake modifiers and curves into plain meshes, then export
bpy.ops.object.select_all(action="SELECT")
bpy.context.view_layer.objects.active = bpy.context.selected_objects[0]
bpy.ops.object.convert(target="MESH")
bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", export_draco_mesh_compression_enable=False, export_apply=True)
