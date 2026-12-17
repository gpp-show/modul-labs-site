"""Write web/data/hero-timeline.json: when the hero headline changes, for each hero video.

The timelines come from recording the hero (see scripts/encode_hero_video.py). Only the frames where the headline
text changes are kept: [[frame, text], ...] for the wide videos and for the phone video.

Usage: python3 build_hero_timeline.py <web_dir> <wide-timeline.json> <phone-timeline.json>
"""
import json, pathlib, sys

web = pathlib.Path(sys.argv[1])
wide, phone = (json.loads(pathlib.Path(a).read_text()) for a in sys.argv[2:4])
assert wide["fps"] == phone["fps"]
changes = lambda texts: [[i, t] for i, t in enumerate(texts) if i == 0 or t != texts[i - 1]]
data = {"fps": wide["fps"], "frames": len(wide["texts"]), "wide": changes(wide["texts"]), "phone": changes(phone["texts"])}
(web / "data" / "hero-timeline.json").write_text(json.dumps(data, separators=(",", ":")))
print("wrote", web / "data" / "hero-timeline.json", len(json.dumps(data)) // 1024, "KB")
