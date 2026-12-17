"""Shrink the site's models: drop stored vertex normals from every web/models/*.glb.json.

About 40% of each model was normals stored as 32-bit floats. The pages rebuild them on load with
geometry.computeVertexNormals() (js/hero.js, js/assembly.js, js/layouts.js), which takes a few milliseconds.
The binary buffer is repacked so only the data still in use is kept. Files with morph targets are left alone.

Usage: python3 strip_normals.py <models_dir>
"""
import base64, json, pathlib, struct, sys

def pad4(b, fill=b"\0"):
    return b + fill * (-len(b) % 4)

def strip(raw):
    jlen = struct.unpack_from("<I", raw, 12)[0]
    gj = json.loads(raw[20:20 + jlen])
    off = 20 + jlen
    blen = struct.unpack_from("<I", raw, off)[0]
    binchunk = raw[off + 8: off + 8 + blen]
    removed = 0
    for me in gj.get("meshes", []):
        for pr in me["primitives"]:
            if pr.get("targets"): return None
            if "NORMAL" in pr["attributes"]:
                del pr["attributes"]["NORMAL"]; removed += 1
    if not removed: return None
    # accessors still in use
    used = set()
    for me in gj["meshes"]:
        for pr in me["primitives"]:
            used.update(pr["attributes"].values())
            if "indices" in pr: used.add(pr["indices"])
    for sk in gj.get("skins", []):
        if "inverseBindMatrices" in sk: used.add(sk["inverseBindMatrices"])
    for an in gj.get("animations", []):
        for smp in an["samplers"]: used.update([smp["input"], smp["output"]])
    amap, accessors = {}, []
    for i, a in enumerate(gj["accessors"]):
        if i in used: amap[i] = len(accessors); accessors.append(a)
    # buffer views still in use (accessors and embedded images)
    views_used = {a["bufferView"] for a in accessors if "bufferView" in a}
    views_used |= {im["bufferView"] for im in gj.get("images", []) if "bufferView" in im}
    vmap, views, data = {}, [], b""
    for i, v in enumerate(gj["bufferViews"]):
        if i not in views_used: continue
        chunk = binchunk[v.get("byteOffset", 0): v.get("byteOffset", 0) + v["byteLength"]]
        data = pad4(data)
        nv = dict(v); nv["byteOffset"] = len(data); nv["buffer"] = 0
        data += chunk
        vmap[i] = len(views); views.append(nv)
    for a in accessors:
        if "bufferView" in a: a["bufferView"] = vmap[a["bufferView"]]
    for im in gj.get("images", []):
        if "bufferView" in im: im["bufferView"] = vmap[im["bufferView"]]
    for me in gj["meshes"]:
        for pr in me["primitives"]:
            pr["attributes"] = {k: amap[v] for k, v in pr["attributes"].items()}
            if "indices" in pr: pr["indices"] = amap[pr["indices"]]
    for sk in gj.get("skins", []):
        if "inverseBindMatrices" in sk: sk["inverseBindMatrices"] = amap[sk["inverseBindMatrices"]]
    for an in gj.get("animations", []):
        for smp in an["samplers"]: smp["input"] = amap[smp["input"]]; smp["output"] = amap[smp["output"]]
    gj["accessors"], gj["bufferViews"] = accessors, views
    data = pad4(data)
    gj["buffers"] = [{"byteLength": len(data)}]
    js = pad4(json.dumps(gj, separators=(",", ":")).encode(), b" ")
    body = struct.pack("<II", len(js), 0x4E4F534A) + js + struct.pack("<II", len(data), 0x004E4942) + data
    return struct.pack("<III", 0x46546C67, 2, 12 + len(body)) + body

total0 = total1 = 0
for f in sorted(pathlib.Path(sys.argv[1]).glob("*.glb.json")):
    doc = json.loads(f.read_text())
    raw = base64.b64decode(doc["b64"])
    out = strip(raw)
    total0 += f.stat().st_size
    if out is not None:
        doc["b64"] = base64.b64encode(out).decode()
        f.write_text(json.dumps(doc, separators=(",", ":")))
    total1 += f.stat().st_size
print(f"models: {total0 // 1024} KB -> {total1 // 1024} KB")
