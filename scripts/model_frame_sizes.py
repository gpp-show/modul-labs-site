"""Build the shorter Modul frames from the real extrusion parts and export them for the site.

Run headless:  Blender -b --factory-startup --python scripts/model_frame_sizes.py -- <models_dir>

A frame is two uprights, two rails and four corner brackets, all the same 65 x 62 mm profile.
The 1240-wide rail is 1109 mm and the 620-wide rail is 489 mm (8 holes), so any frame whose
sides are 1240 or 620 can be built from those two rail lengths: uprights are rails stood on end
and turned so their holes face sideways, the way neighbouring frames clip on.

Writes, for each new size WxH: modul_parts_WxH.glb (named parts the hero animates) and
modul_skin_WxH.glb (the fabric skin, scaled from the full-height skin so its UVs still span 0-1).
Blender is Z-up; the glTF exporter turns it Y-up. Origins sit at the bottom centre like the originals.
"""
import bpy, math, os, sys

models = sys.argv[sys.argv.index("--") + 1]
SIZES = [(1240, 1240), (620, 1240), (1240, 620), (620, 620)]
PROFILE = 0.0655                       # extrusion depth across the frame face
BRACKET = 0.0953                       # bracket centre in from each corner

bpy.ops.wm.read_factory_settings(use_empty=True)
src = {}
for w in (1240, 620):
    bpy.ops.import_scene.gltf(filepath=os.path.join(models, f"modul_parts_{w}x2480.glb"))
    for o in bpy.context.selected_objects:
        src[o.name] = o
    bpy.ops.import_scene.gltf(filepath=os.path.join(models, f"modul_skin_{w}x2480.glb"))
    for o in bpy.context.selected_objects:
        if o.type == "MESH": src[f"skin{w}"] = o
for o in src.values(): o.hide_set(True); o.hide_render = True


def copy(obj, name, loc, rot_y=0.0):
    c = obj.copy()
    c.data = obj.data.copy()
    c.name = name
    bpy.context.collection.objects.link(c)
    c.hide_set(False); c.hide_render = False
    c.location = loc
    c.rotation_mode = "XYZ"                 # the glTF importer leaves objects in quaternion mode
    c.rotation_euler = (0, rot_y, 0)
    return c


def rail(len_mm):
    return src[f"P{len_mm}_rail_2"]


def export(objs, path):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", use_selection=True, export_apply=True,
                              export_draco_mesh_compression_enable=False, export_image_format="NONE")


for w, h in SIZES:
    W, H = w / 1000, h / 1000
    tag = f"P{w}x{h}"
    ux = W / 2 - PROFILE / 2                # upright centre line
    parts = [
        # uprights: a rail of the frame's height stood on end, holes turned to face sideways
        copy(rail(h), f"{tag}_upright_0", (ux, 0, H / 2), math.pi / 2),
        copy(rail(h), f"{tag}_upright_4", (-ux, 0, H / 2), math.pi / 2),
        # rails along the bottom and top
        copy(rail(w), f"{tag}_rail_2", (0, 0, PROFILE / 2)),
        copy(rail(w), f"{tag}_rail_6", (0, 0, H - PROFILE / 2)),
    ]
    # corner brackets: reuse the originals' meshes, bottom pair and top pair
    bx = W / 2 - BRACKET
    for i, (name, z) in enumerate([("bracket_1", BRACKET), ("bracket_3", BRACKET), ("bracket_5", H - BRACKET), ("bracket_7", H - BRACKET)]):
        ref = src[f"P{w}_{name}"]
        x = bx if name in ("bracket_1", "bracket_7") else -bx
        parts.append(copy(ref, f"{tag}_{name}", (x, 0, z)))
    export(parts, os.path.join(models, f"modul_parts_{w}x{h}.glb"))
    for o in parts: bpy.data.objects.remove(o)

    # skin: the full-height skin squashed to this height (UVs still run 0-1 over the panel)
    s = copy(src[f"skin{w}"], f"skin_{w}x{h}", (0, 0, 0))
    s.scale = (1, 1, H / 2.48)
    export([s], os.path.join(models, f"modul_skin_{w}x{h}.glb"))
    bpy.data.objects.remove(s)
